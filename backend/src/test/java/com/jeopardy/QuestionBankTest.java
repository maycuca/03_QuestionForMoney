package com.jeopardy;

import static org.assertj.core.api.Assertions.assertThat;

import com.jeopardy.domain.Board;
import com.jeopardy.repository.QuestionBankRepository;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class QuestionBankTest {

    @Autowired
    private QuestionBankRepository questionBankRepository;

    @Test
    void seeds25CategoriesWith20QuestionsEachAndDirectAnswersOnly() {
        List<QuestionBankRepository.BankCategory> categories = questionBankRepository.findAllCategoriesWithClues();

        assertThat(categories).hasSize(25);
        assertThat(questionBankRepository.countClues()).isEqualTo(500);

        Set<String> names = categories.stream()
                .map(QuestionBankRepository.BankCategory::name)
                .collect(Collectors.toSet());

        assertThat(names).contains(
                "Historia de México",
                "Historia Mundial",
                "Capitales del Mundo",
                "Cine",
                "Música",
                "Videojuegos",
                "Fútbol Internacional",
                "Fútbol Mexicano",
                "Mundiales de Fútbol"
        );

        for (QuestionBankRepository.BankCategory category : categories) {
            assertThat(category.clues())
                    .as("Categoría %s debe tener 20 preguntas", category.name())
                    .hasSize(20);

            Map<Integer, Long> byTier = category.clues().stream()
                    .collect(Collectors.groupingBy(QuestionBankRepository.BankClue::points, Collectors.counting()));
            assertThat(byTier)
                    .as("Categoría %s debe tener 4 preguntas por cada nivel $1,$3,$5,$10,$15", category.name())
                    .containsOnlyKeys(1, 3, 5, 10, 15);
            for (int tier : QuestionBankRepository.PESO_TIERS) {
                assertThat(byTier.get(tier)).isEqualTo(4L);
            }

            for (QuestionBankRepository.BankClue clue : category.clues()) {
                assertThat(clue.questionText()).isNotBlank();
                assertThat(clue.answerText()).isNotBlank();
                assertThat(clue.answerText().trim())
                        .as("Respuesta en %s no debe estar en formato de pregunta: %s", category.name(), clue.answerText())
                        .doesNotStartWith("¿")
                        .doesNotEndWith("?");
            }
        }
    }

    @Test
    void generatesRandomized5x5BoardsWithDistinctCategoriesAndPesoTiers() {
        Set<String> seenCategorySignatures = new HashSet<>();
        for (int i = 0; i < 6; i++) {
            Board board = questionBankRepository.generateRandomBoard("rnd-" + i, 5);
            assertThat(board.categories()).hasSize(5);

            Set<String> categoryNames = new HashSet<>();
            for (Board.Category cat : board.categories()) {
                categoryNames.add(cat.name());
                assertThat(cat.clues().stream().map(Board.Clue::points).toList())
                        .containsExactly(1, 3, 5, 10, 15);
            }
            assertThat(categoryNames).hasSize(5);
            seenCategorySignatures.add(String.join("|", categoryNames));
        }
        assertThat(seenCategorySignatures.size()).isGreaterThan(1);
    }
}
