package com.jeopardy.domain;

import java.util.List;

public record Board(
        String id,
        String title,
        String description,
        List<Category> categories
) {
    public record Category(
            String id,
            String name,
            int position,
            List<Clue> clues
    ) {}

    public record Clue(
            String id,
            int points,
            String questionText,
            String answerText
    ) {}

    public record Summary(
            String id,
            String title,
            String description,
            int categoryCount,
            int clueCount
    ) {}

    public Clue findClue(String clueId) {
        for (Category category : categories) {
            for (Clue clue : category.clues()) {
                if (clue.id().equals(clueId)) {
                    return clue;
                }
            }
        }
        return null;
    }

    public String findCategoryNameForClue(String clueId) {
        for (Category category : categories) {
            for (Clue clue : category.clues()) {
                if (clue.id().equals(clueId)) {
                    return category.name();
                }
            }
        }
        return "";
    }
}
