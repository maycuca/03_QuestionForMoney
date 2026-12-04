package com.jeopardy.domain;

import java.util.List;

public record RoomSnapshot(
        String pin,
        String hostPin,
        RoomStatus status,
        ActorRole viewerRole,
        String viewerParticipantId,
        HostView host,
        int maxPlayers,
        int answerTimeSeconds,
        boolean soundEnabled,
        long serverTimeEpochMs,
        String lastEventNote,
        BoardView board,
        List<PlayerView> players,
        ActiveClueView activeClue,
        int remainingClues
) {
    public record HostView(
            String id,
            String displayName,
            boolean connected
    ) {}

    public record BoardView(
            String id,
            String title,
            String description,
            List<CategoryView> categories
    ) {}

    public record CategoryView(
            String id,
            String name,
            int position,
            List<ClueCellView> clues
    ) {}

    public record ClueCellView(
            String id,
            int points,
            boolean answered,
            String winnerPlayerId
    ) {}

    public record PlayerView(
            String id,
            String displayName,
            int score,
            boolean connected
    ) {}

    public record ActiveClueView(
            String id,
            String categoryName,
            int points,
            String questionText,
            String correctAnswer,
            String activeBuzzerPlayerId,
            String activeBuzzerPlayerName,
            Long answerDeadlineEpochMs,
            List<String> attemptedPlayerIds,
            String winnerPlayerId
    ) {}
}
