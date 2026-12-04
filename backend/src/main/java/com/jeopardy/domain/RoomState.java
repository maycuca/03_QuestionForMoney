package com.jeopardy.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

public class RoomState {

    public static class ClueProgress {
        private boolean answered;
        private String winnerPlayerId;

        public ClueProgress(boolean answered, String winnerPlayerId) {
            this.answered = answered;
            this.winnerPlayerId = winnerPlayerId;
        }

        public boolean isAnswered() {
            return answered;
        }

        public void setAnswered(boolean answered) {
            this.answered = answered;
        }

        public String getWinnerPlayerId() {
            return winnerPlayerId;
        }

        public void setWinnerPlayerId(String winnerPlayerId) {
            this.winnerPlayerId = winnerPlayerId;
        }
    }

    private final String pin;
    private final String hostPin;
    private final String displayToken;
    private final Board board;
    private final int maxPlayers;
    private final int answerTimeSeconds;
    private final boolean soundEnabled;
    private RoomStatus status;
    private String activeClueId;
    private String activeBuzzerPlayerId;
    private Long answerDeadlineEpochMs;
    private final Set<String> attemptedPlayerIds;
    private String lastEventNote;
    private final Instant createdAt;
    private Instant updatedAt;
    private Host host;
    private final Map<String, Player> players;
    private final Map<String, ClueProgress> clueStates;

    public RoomState(
            String pin,
            String hostPin,
            String displayToken,
            Board board,
            int maxPlayers,
            int answerTimeSeconds,
            boolean soundEnabled,
            RoomStatus status,
            String activeClueId,
            String activeBuzzerPlayerId,
            Long answerDeadlineEpochMs,
            Set<String> attemptedPlayerIds,
            String lastEventNote,
            Instant createdAt,
            Instant updatedAt,
            Host host,
            Map<String, Player> players,
            Map<String, ClueProgress> clueStates
    ) {
        this.pin = pin;
        this.hostPin = hostPin;
        this.displayToken = displayToken;
        this.board = board;
        this.maxPlayers = maxPlayers;
        this.answerTimeSeconds = answerTimeSeconds;
        this.soundEnabled = soundEnabled;
        this.status = status;
        this.activeClueId = activeClueId;
        this.activeBuzzerPlayerId = activeBuzzerPlayerId;
        this.answerDeadlineEpochMs = answerDeadlineEpochMs;
        this.attemptedPlayerIds = new LinkedHashSet<>(attemptedPlayerIds);
        this.lastEventNote = lastEventNote;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.host = host;
        this.players = new LinkedHashMap<>(players);
        this.clueStates = new LinkedHashMap<>(clueStates);
    }

    public static RoomState createNew(
            String pin,
            String hostPin,
            String displayToken,
            Board board,
            int maxPlayers,
            int answerTimeSeconds,
            boolean soundEnabled,
            Instant now
    ) {
        Map<String, ClueProgress> initialClues = new LinkedHashMap<>();
        for (Board.Category category : board.categories()) {
            for (Board.Clue clue : category.clues()) {
                initialClues.put(clue.id(), new ClueProgress(false, null));
            }
        }
        return new RoomState(
                pin,
                hostPin,
                displayToken,
                board,
                maxPlayers,
                answerTimeSeconds,
                soundEnabled,
                RoomStatus.LOBBY,
                null,
                null,
                null,
                Set.of(),
                null,
                now,
                now,
                null,
                Map.of(),
                initialClues
        );
    }

    public String getPin() {
        return pin;
    }

    public String getHostPin() {
        return hostPin;
    }

    public String getDisplayToken() {
        return displayToken;
    }

    public Board getBoard() {
        return board;
    }

    public int getMaxPlayers() {
        return maxPlayers;
    }

    public int getAnswerTimeSeconds() {
        return answerTimeSeconds;
    }

    public boolean isSoundEnabled() {
        return soundEnabled;
    }

    public RoomStatus getStatus() {
        return status;
    }

    public void setStatus(RoomStatus status) {
        this.status = status;
    }

    public String getActiveClueId() {
        return activeClueId;
    }

    public void setActiveClueId(String activeClueId) {
        this.activeClueId = activeClueId;
    }

    public String getActiveBuzzerPlayerId() {
        return activeBuzzerPlayerId;
    }

    public void setActiveBuzzerPlayerId(String activeBuzzerPlayerId) {
        this.activeBuzzerPlayerId = activeBuzzerPlayerId;
    }

    public Long getAnswerDeadlineEpochMs() {
        return answerDeadlineEpochMs;
    }

    public void setAnswerDeadlineEpochMs(Long answerDeadlineEpochMs) {
        this.answerDeadlineEpochMs = answerDeadlineEpochMs;
    }

    public Set<String> getAttemptedPlayerIds() {
        return attemptedPlayerIds;
    }

    public String getLastEventNote() {
        return lastEventNote;
    }

    public void setLastEventNote(String lastEventNote) {
        this.lastEventNote = lastEventNote;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void touch(Instant now) {
        this.updatedAt = now;
    }

    public Host getHost() {
        return host;
    }

    public void setHost(Host host) {
        this.host = host;
    }

    public Map<String, Player> getPlayers() {
        return players;
    }

    public Map<String, ClueProgress> getClueStates() {
        return clueStates;
    }

    public Player findPlayerByToken(String token) {
        if (token == null || token.isBlank()) {
            return null;
        }
        return players.values().stream()
                .filter(p -> p.getToken().equals(token))
                .findFirst()
                .orElse(null);
    }

    public int countRemainingClues() {
        int remaining = 0;
        for (ClueProgress progress : clueStates.values()) {
            if (!progress.isAnswered()) {
                remaining++;
            }
        }
        return remaining;
    }

    public RoomSnapshot toSnapshot(ActorRole viewerRole, String viewerParticipantId, long serverTimeEpochMs) {
        List<RoomSnapshot.CategoryView> categoryViews = new ArrayList<>();
        for (Board.Category category : board.categories()) {
            List<RoomSnapshot.ClueCellView> clueViews = new ArrayList<>();
            for (Board.Clue clue : category.clues()) {
                ClueProgress progress = clueStates.getOrDefault(clue.id(), new ClueProgress(false, null));
                clueViews.add(new RoomSnapshot.ClueCellView(
                        clue.id(),
                        clue.points(),
                        progress.isAnswered(),
                        progress.getWinnerPlayerId()
                ));
            }
            categoryViews.add(new RoomSnapshot.CategoryView(
                    category.id(),
                    category.name(),
                    category.position(),
                    clueViews
            ));
        }

        RoomSnapshot.HostView hostView = host == null
                ? null
                : new RoomSnapshot.HostView(host.getId(), host.getDisplayName(), host.isConnected());

        List<RoomSnapshot.PlayerView> playerViews = players.values().stream()
                .map(p -> new RoomSnapshot.PlayerView(
                        p.getId(),
                        p.getDisplayName(),
                        p.getScore(),
                        p.isConnected()
                ))
                .toList();

        RoomSnapshot.ActiveClueView activeClueView = null;
        if (activeClueId != null) {
            Board.Clue clue = board.findClue(activeClueId);
            if (clue != null) {
                // RNF-02: Solo HOST ve la respuesta antes de CLUE_RESOLVED; DISPLAY (TV) y PLAYER nunca.
                boolean revealAnswer = viewerRole == ActorRole.HOST || status == RoomStatus.CLUE_RESOLVED;
                Player buzzerPlayer = activeBuzzerPlayerId != null ? players.get(activeBuzzerPlayerId) : null;
                ClueProgress progress = clueStates.get(activeClueId);
                activeClueView = new RoomSnapshot.ActiveClueView(
                        clue.id(),
                        board.findCategoryNameForClue(clue.id()),
                        clue.points(),
                        clue.questionText(),
                        revealAnswer ? clue.answerText() : null,
                        activeBuzzerPlayerId,
                        buzzerPlayer != null ? buzzerPlayer.getDisplayName() : null,
                        answerDeadlineEpochMs,
                        List.copyOf(attemptedPlayerIds),
                        progress != null ? progress.getWinnerPlayerId() : null
                );
            }
        }

        String visibleHostPin = viewerRole == ActorRole.PLAYER ? null : hostPin;

        return new RoomSnapshot(
                pin,
                visibleHostPin,
                status,
                viewerRole,
                viewerParticipantId,
                hostView,
                maxPlayers,
                answerTimeSeconds,
                soundEnabled,
                serverTimeEpochMs,
                lastEventNote,
                new RoomSnapshot.BoardView(board.id(), board.title(), board.description(), categoryViews),
                playerViews,
                activeClueView,
                countRemainingClues()
        );
    }
}
