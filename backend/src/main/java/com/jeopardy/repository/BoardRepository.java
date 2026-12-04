package com.jeopardy.repository;

import com.jeopardy.domain.Board;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class BoardRepository {

    private final JdbcClient jdbcClient;

    public BoardRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public boolean existsAny() {
        Integer count = jdbcClient.sql("SELECT COUNT(*) FROM boards")
                .query(Integer.class)
                .single();
        return count != null && count > 0;
    }

    public List<Board.Summary> findAllSummaries() {
        return jdbcClient.sql("""
                SELECT b.id, b.title, b.description,
                       COUNT(DISTINCT c.id) AS category_count,
                       COUNT(cl.id) AS clue_count
                FROM boards b
                LEFT JOIN categories c ON c.board_id = b.id
                LEFT JOIN clues cl ON cl.category_id = c.id
                GROUP BY b.id, b.title, b.description
                ORDER BY b.created_at ASC
                """)
                .query((rs, rowNum) -> new Board.Summary(
                        rs.getString("id"),
                        rs.getString("title"),
                        rs.getString("description"),
                        rs.getInt("category_count"),
                        rs.getInt("clue_count")
                ))
                .list();
    }

    public Optional<Board> findById(String boardId) {
        Optional<BoardHeader> headerOpt = jdbcClient.sql("""
                SELECT id, title, description FROM boards WHERE id = :id
                """)
                .param("id", boardId)
                .query((rs, rowNum) -> new BoardHeader(
                        rs.getString("id"),
                        rs.getString("title"),
                        rs.getString("description")
                ))
                .optional();

        if (headerOpt.isEmpty()) {
            return Optional.empty();
        }
        BoardHeader header = headerOpt.get();

        List<CategoryRow> categoryRows = jdbcClient.sql("""
                SELECT id, name, position FROM categories WHERE board_id = :boardId ORDER BY position ASC
                """)
                .param("boardId", boardId)
                .query((rs, rowNum) -> new CategoryRow(
                        rs.getString("id"),
                        rs.getString("name"),
                        rs.getInt("position")
                ))
                .list();

        List<Board.Category> categories = new ArrayList<>();
        for (CategoryRow catRow : categoryRows) {
            List<Board.Clue> clues = jdbcClient.sql("""
                    SELECT id, points, question_text, answer_text
                    FROM clues
                    WHERE category_id = :categoryId
                    ORDER BY points ASC
                    """)
                    .param("categoryId", catRow.id())
                    .query((rs, rowNum) -> new Board.Clue(
                            rs.getString("id"),
                            rs.getInt("points"),
                            rs.getString("question_text"),
                            rs.getString("answer_text")
                    ))
                    .list();
            categories.add(new Board.Category(catRow.id(), catRow.name(), catRow.position(), clues));
        }

        return Optional.of(new Board(header.id(), header.title(), header.description(), categories));
    }

    public Optional<Board> findDefaultBoard() {
        return jdbcClient.sql("SELECT id FROM boards ORDER BY created_at ASC LIMIT 1")
                .query(String.class)
                .optional()
                .flatMap(this::findById);
    }

    public void saveBoard(Board board, Instant now) {
        jdbcClient.sql("""
                INSERT OR REPLACE INTO boards (id, title, description, created_at)
                VALUES (:id, :title, :description, :createdAt)
                """)
                .param("id", board.id())
                .param("title", board.title())
                .param("description", board.description())
                .param("createdAt", now.toString())
                .update();

        for (Board.Category category : board.categories()) {
            jdbcClient.sql("""
                    INSERT OR REPLACE INTO categories (id, board_id, name, position)
                    VALUES (:id, :boardId, :name, :position)
                    """)
                    .param("id", category.id())
                    .param("boardId", board.id())
                    .param("name", category.name())
                    .param("position", category.position())
                    .update();

            for (Board.Clue clue : category.clues()) {
                jdbcClient.sql("""
                        INSERT OR REPLACE INTO clues (id, category_id, points, question_text, answer_text)
                        VALUES (:id, :categoryId, :points, :questionText, :answerText)
                        """)
                        .param("id", clue.id())
                        .param("categoryId", category.id())
                        .param("points", clue.points())
                        .param("questionText", clue.questionText())
                        .param("answerText", clue.answerText())
                        .update();
            }
        }
    }

    private record BoardHeader(String id, String title, String description) {}
    private record CategoryRow(String id, String name, int position) {}
}
