package com.jeopardy.repository;

import com.jeopardy.domain.Board;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class QuestionBankRepository {

    public static final List<Integer> PESO_TIERS = List.of(1, 3, 5, 10, 15);

    public record BankCategory(String id, String name, List<BankClue> clues) {}

    public record BankClue(String id, int points, String questionText, String answerText) {}

    private final JdbcClient jdbcClient;
    private final SecureRandom random = new SecureRandom();

    public QuestionBankRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public int countCategories() {
        Integer count = jdbcClient.sql("SELECT COUNT(*) FROM question_bank_categories")
                .query(Integer.class)
                .single();
        return count != null ? count : 0;
    }

    public int countClues() {
        Integer count = jdbcClient.sql("SELECT COUNT(*) FROM question_bank_clues")
                .query(Integer.class)
                .single();
        return count != null ? count : 0;
    }

    public List<BankCategory> findAllCategoriesWithClues() {
        List<CategoryHeader> headers = jdbcClient.sql("""
                SELECT id, name FROM question_bank_categories ORDER BY name ASC
                """)
                .query((rs, rowNum) -> new CategoryHeader(rs.getString("id"), rs.getString("name")))
                .list();

        List<BankCategory> result = new ArrayList<>();
        for (CategoryHeader header : headers) {
            List<BankClue> clues = findCluesByCategoryId(header.id());
            result.add(new BankCategory(header.id(), header.name(), clues));
        }
        return result;
    }

    public void saveCategories(List<BankCategory> categories) {
        for (BankCategory category : categories) {
            jdbcClient.sql("""
                    INSERT OR REPLACE INTO question_bank_categories (id, name)
                    VALUES (:id, :name)
                    """)
                    .param("id", category.id())
                    .param("name", category.name())
                    .update();

            int index = 0;
            for (BankClue clue : category.clues()) {
                index++;
                String clueId = (clue.id() != null && !clue.id().isBlank())
                        ? clue.id()
                        : category.id() + "-q" + index;
                jdbcClient.sql("""
                        INSERT OR REPLACE INTO question_bank_clues (id, category_id, points, question_text, answer_text)
                        VALUES (:id, :categoryId, :points, :questionText, :answerText)
                        """)
                        .param("id", clueId)
                        .param("categoryId", category.id())
                        .param("points", clue.points())
                        .param("questionText", clue.questionText())
                        .param("answerText", clue.answerText())
                        .update();
            }
        }
    }

    public Board generateRandomBoard(String boardId, int categoryCount) {
        List<CategoryHeader> allCategories = new ArrayList<>(jdbcClient.sql("""
                SELECT id, name FROM question_bank_categories
                """)
                .query((rs, rowNum) -> new CategoryHeader(rs.getString("id"), rs.getString("name")))
                .list());

        if (allCategories.isEmpty()) {
            throw new IllegalStateException("El banco de preguntas está vacío.");
        }

        Collections.shuffle(allCategories, random);
        int selectedCount = Math.min(categoryCount, allCategories.size());
        List<CategoryHeader> chosenHeaders = allCategories.subList(0, selectedCount);

        List<Board.Category> boardCategories = new ArrayList<>();
        for (int pos = 0; pos < chosenHeaders.size(); pos++) {
            CategoryHeader header = chosenHeaders.get(pos);
            List<BankClue> pool = findCluesByCategoryId(header.id());
            List<Board.Clue> chosenClues = new ArrayList<>();

            for (int tier : PESO_TIERS) {
                List<BankClue> tierPool = new ArrayList<>(
                        pool.stream().filter(c -> c.points() == tier).toList()
                );
                if (tierPool.isEmpty()) {
                    continue;
                }
                Collections.shuffle(tierPool, random);
                BankClue picked = tierPool.getFirst();
                chosenClues.add(new Board.Clue(
                        boardId + "-" + picked.id(),
                        picked.points(),
                        picked.questionText(),
                        picked.answerText()
                ));
            }

            boardCategories.add(new Board.Category(
                    boardId + "-" + header.id(),
                    header.name(),
                    pos,
                    chosenClues
            ));
        }

        return new Board(
                boardId,
                "Tablero Aleatorio",
                "5 categorías y 25 preguntas seleccionadas al azar del banco de 500 preguntas.",
                boardCategories
        );
    }

    private List<BankClue> findCluesByCategoryId(String categoryId) {
        return jdbcClient.sql("""
                SELECT id, points, question_text, answer_text
                FROM question_bank_clues
                WHERE category_id = :categoryId
                ORDER BY points ASC, id ASC
                """)
                .param("categoryId", categoryId)
                .query((rs, rowNum) -> new BankClue(
                        rs.getString("id"),
                        rs.getInt("points"),
                        rs.getString("question_text"),
                        rs.getString("answer_text")
                ))
                .list();
    }

    private record CategoryHeader(String id, String name) {}
}
