package com.jeopardy.domain;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

public class GameEngine {

    public record BuzzOutcome(boolean won, Player winner, String clueId, long deadlineEpochMs) {}

    public record TimeoutOutcome(boolean applied, Player timedOutPlayer, String clueId) {}

    public Host joinHost(RoomState room, String rawDisplayName, Instant now) {
        return joinHost(room, rawDisplayName, null, now);
    }

    public Host joinHost(RoomState room, String rawDisplayName, String reconnectToken, Instant now) {
        if (room.getStatus() == RoomStatus.FINISHED) {
            throw GameException.conflict("ROOM_FINISHED", "La partida ya finalizó.");
        }
        String displayName = rawDisplayName == null ? "" : rawDisplayName.trim();
        if (displayName.length() < 2 || displayName.length() > 24) {
            throw GameException.badRequest("INVALID_NAME", "El nombre del presentador debe tener entre 2 y 24 caracteres.");
        }

        Host existing = room.getHost();
        if (existing != null) {
            boolean tokenMatches = reconnectToken != null
                    && !reconnectToken.isBlank()
                    && existing.getToken().equals(reconnectToken);
            boolean hostDisconnected = !existing.isConnected() && existing.getDisconnectedAt() != null;

            if (tokenMatches || hostDisconnected) {
                existing.setDisplayName(displayName);
                existing.setDisconnectedAt(null);
                room.setLastEventNote("Presentador reconectado: " + displayName + ".");
                room.touch(now);
                return existing;
            }
            throw GameException.conflict("HOST_ALREADY_JOINED", "Esta sala ya tiene un presentador conectado activamente.");
        }

        Host host = new Host(
                UUID.randomUUID().toString(),
                room.getPin(),
                displayName,
                UUID.randomUUID().toString(),
                false,
                now,
                null
        );
        room.setHost(host);
        room.setLastEventNote("Presentador conectado: " + displayName + ".");
        room.touch(now);
        return host;
    }

    public Player joinPlayer(RoomState room, String rawDisplayName, Instant now) {
        if (room.getStatus() == RoomStatus.FINISHED) {
            throw GameException.conflict("ROOM_FINISHED", "La partida ya finalizó.");
        }
        String displayName = rawDisplayName == null ? "" : rawDisplayName.trim();
        if (displayName.length() < 2 || displayName.length() > 24) {
            throw GameException.badRequest("INVALID_NAME", "El apodo debe tener entre 2 y 24 caracteres.");
        }
        if (room.getPlayers().size() >= room.getMaxPlayers()) {
            throw GameException.conflict(
                    "ROOM_FULL",
                    "La sala ya alcanzó el máximo de " + room.getMaxPlayers() + " jugadores."
            );
        }
        String normalized = displayName.toLowerCase(Locale.ROOT);
        boolean duplicate = room.getPlayers().values().stream()
                .anyMatch(p -> p.getDisplayName().toLowerCase(Locale.ROOT).equals(normalized));
        if (duplicate) {
            throw GameException.conflict("DUPLICATE_NAME", "Ya existe un jugador con ese nombre en la sala.");
        }

        Player player = new Player(
                UUID.randomUUID().toString(),
                room.getPin(),
                displayName,
                UUID.randomUUID().toString(),
                0,
                false,
                now
        );
        room.getPlayers().put(player.getId(), player);
        room.setLastEventNote(displayName + " se unió a la sala.");
        room.touch(now);
        return player;
    }

    public void startGame(RoomState room, Instant now) {
        if (room.getStatus() != RoomStatus.LOBBY) {
            throw GameException.conflict("INVALID_STATE", "La partida solo puede iniciarse desde el lobby.");
        }
        if (room.getHost() == null) {
            throw GameException.conflict("NO_HOST", "Se necesita un presentador conectado para iniciar la partida.");
        }
        if (room.getPlayers().isEmpty()) {
            throw GameException.conflict("NO_PLAYERS", "Se necesita al menos 1 jugador para iniciar la partida.");
        }
        room.setStatus(RoomStatus.BOARD_SELECTION);
        room.setLastEventNote("¡Comienza la partida!");
        room.touch(now);
    }

    public void selectClue(RoomState room, String clueId, Instant now) {
        if (room.getStatus() != RoomStatus.BOARD_SELECTION) {
            throw GameException.conflict("INVALID_STATE", "Solo se puede seleccionar una pista desde el tablero.");
        }
        Board.Clue clue = room.getBoard().findClue(clueId);
        if (clue == null) {
            throw GameException.notFound("CLUE_NOT_FOUND", "La casilla seleccionada no existe.");
        }
        RoomState.ClueProgress progress = room.getClueStates().get(clueId);
        if (progress != null && progress.isAnswered()) {
            throw GameException.conflict("ALREADY_ANSWERED", "Esa casilla ya fue respondida.");
        }

        room.setActiveClueId(clueId);
        room.setActiveBuzzerPlayerId(null);
        room.setAnswerDeadlineEpochMs(null);
        room.getAttemptedPlayerIds().clear();
        room.setStatus(RoomStatus.CLUE_REVEALED);
        room.setLastEventNote(null);
        room.touch(now);
    }

    public void openBuzzer(RoomState room, Instant now) {
        if (room.getStatus() != RoomStatus.CLUE_REVEALED) {
            throw GameException.conflict("INVALID_STATE", "El buzzer solo puede abrirse cuando hay una pista revelada.");
        }
        if (room.getPlayers().isEmpty()) {
            throw GameException.conflict("NO_PLAYERS", "No hay jugadores en la sala.");
        }
        room.setStatus(RoomStatus.BUZZER_OPEN);
        room.setActiveBuzzerPlayerId(null);
        room.setAnswerDeadlineEpochMs(null);
        room.setLastEventNote("¡Buzzer abierto!");
        room.touch(now);
    }

    public BuzzOutcome buzz(RoomState room, String playerId, Instant now) {
        if (room.getStatus() != RoomStatus.BUZZER_OPEN) {
            return new BuzzOutcome(false, null, room.getActiveClueId(), 0L);
        }
        Player player = room.getPlayers().get(playerId);
        if (player == null) {
            throw GameException.forbidden("Jugador no encontrado en esta sala.");
        }
        if (room.getAttemptedPlayerIds().contains(playerId)) {
            return new BuzzOutcome(false, null, room.getActiveClueId(), 0L);
        }

        long deadline = now.toEpochMilli() + (room.getAnswerTimeSeconds() * 1000L);
        room.setStatus(RoomStatus.PLAYER_ANSWERING);
        room.setActiveBuzzerPlayerId(playerId);
        room.getAttemptedPlayerIds().add(playerId);
        room.setAnswerDeadlineEpochMs(deadline);
        room.setLastEventNote(player.getDisplayName() + " presionó el buzzer.");
        room.touch(now);
        return new BuzzOutcome(true, player, room.getActiveClueId(), deadline);
    }

    public void judgeAnswer(RoomState room, boolean correct, Instant now) {
        if (room.getStatus() != RoomStatus.PLAYER_ANSWERING) {
            throw GameException.conflict("INVALID_STATE", "No hay un jugador respondiendo actualmente.");
        }
        Board.Clue clue = requireActiveClue(room);
        Player answeringPlayer = room.getPlayers().get(room.getActiveBuzzerPlayerId());
        if (answeringPlayer == null) {
            throw GameException.conflict("INVALID_STATE", "Jugador activo no encontrado.");
        }

        if (correct) {
            answeringPlayer.addScore(clue.points());
            markClueAnswered(room, clue.id(), answeringPlayer.getId());
            room.setActiveBuzzerPlayerId(null);
            room.setAnswerDeadlineEpochMs(null);
            room.setStatus(RoomStatus.CLUE_RESOLVED);
            room.setLastEventNote("¡Correcto! +" + formatPesos(clue.points()) + " para " + answeringPlayer.getDisplayName() + ".");
            room.touch(now);
            return;
        }

        applyIncorrectOrTimeout(room, clue, answeringPlayer, false, now);
    }

    public TimeoutOutcome handleAnswerTimeout(
            RoomState room,
            String expectedClueId,
            String expectedPlayerId,
            long expectedDeadlineEpochMs,
            Instant now
    ) {
        if (room.getStatus() != RoomStatus.PLAYER_ANSWERING) {
            return new TimeoutOutcome(false, null, expectedClueId);
        }
        if (!expectedClueId.equals(room.getActiveClueId())
                || !expectedPlayerId.equals(room.getActiveBuzzerPlayerId())
                || room.getAnswerDeadlineEpochMs() == null
                || room.getAnswerDeadlineEpochMs() != expectedDeadlineEpochMs) {
            return new TimeoutOutcome(false, null, expectedClueId);
        }

        Board.Clue clue = requireActiveClue(room);
        Player answeringPlayer = room.getPlayers().get(expectedPlayerId);
        if (answeringPlayer == null) {
            return new TimeoutOutcome(false, null, expectedClueId);
        }

        applyIncorrectOrTimeout(room, clue, answeringPlayer, true, now);
        return new TimeoutOutcome(true, answeringPlayer, clue.id());
    }

    public void closeClue(RoomState room, Instant now) {
        if (room.getStatus() != RoomStatus.CLUE_REVEALED
                && room.getStatus() != RoomStatus.BUZZER_OPEN
                && room.getStatus() != RoomStatus.PLAYER_ANSWERING) {
            throw GameException.conflict("INVALID_STATE", "No hay una pista abierta para cerrar.");
        }
        Board.Clue clue = requireActiveClue(room);
        markClueAnswered(room, clue.id(), null);
        room.setActiveBuzzerPlayerId(null);
        room.setAnswerDeadlineEpochMs(null);
        room.setStatus(RoomStatus.CLUE_RESOLVED);
        room.setLastEventNote("Pista cerrada sin ganador.");
        room.touch(now);
    }

    public void returnToBoard(RoomState room, Instant now) {
        if (room.getStatus() != RoomStatus.CLUE_RESOLVED) {
            throw GameException.conflict("INVALID_STATE", "Primero debe resolverse la pista actual.");
        }
        room.setActiveClueId(null);
        room.setActiveBuzzerPlayerId(null);
        room.setAnswerDeadlineEpochMs(null);
        room.getAttemptedPlayerIds().clear();

        if (room.countRemainingClues() == 0) {
            room.setStatus(RoomStatus.FINISHED);
            room.setLastEventNote("¡Partida finalizada! Todas las pistas fueron jugadas.");
        } else {
            room.setStatus(RoomStatus.BOARD_SELECTION);
            room.setLastEventNote(null);
        }
        room.touch(now);
    }

    public void adjustScore(RoomState room, String playerId, int delta, Instant now) {
        if (room.getStatus() == RoomStatus.FINISHED) {
            throw GameException.conflict("INVALID_STATE", "No se puede ajustar el dinero en una partida finalizada.");
        }
        Player player = room.getPlayers().get(playerId);
        if (player == null) {
            throw GameException.notFound("PLAYER_NOT_FOUND", "Jugador no encontrado en la sala.");
        }
        player.addScore(delta);
        String sign = delta >= 0 ? "+" : "-";
        room.setLastEventNote("Ajuste manual: " + sign + formatPesos(Math.abs(delta)) + " para " + player.getDisplayName() + ".");
        room.touch(now);
    }

    public void endGame(RoomState room, Instant now) {
        if (room.getStatus() == RoomStatus.FINISHED) {
            return;
        }
        room.setActiveClueId(null);
        room.setActiveBuzzerPlayerId(null);
        room.setAnswerDeadlineEpochMs(null);
        room.getAttemptedPlayerIds().clear();
        room.setStatus(RoomStatus.FINISHED);
        room.setLastEventNote("El presentador finalizó la partida.");
        room.touch(now);
    }

    private void applyIncorrectOrTimeout(
            RoomState room,
            Board.Clue clue,
            Player answeringPlayer,
            boolean wasTimeout,
            Instant now
    ) {
        answeringPlayer.addScore(-clue.points());
        room.setActiveBuzzerPlayerId(null);
        room.setAnswerDeadlineEpochMs(null);

        boolean remainingEligiblePlayers = room.getPlayers().keySet().stream()
                .anyMatch(id -> !room.getAttemptedPlayerIds().contains(id));

        String prefix = wasTimeout
                ? "¡Tiempo agotado para " + answeringPlayer.getDisplayName() + "! (-" + formatPesos(clue.points()) + ")"
                : "Incorrecto para " + answeringPlayer.getDisplayName() + " (-" + formatPesos(clue.points()) + ")";

        if (remainingEligiblePlayers) {
            room.setStatus(RoomStatus.BUZZER_OPEN);
            room.setLastEventNote(prefix + " · Rebote abierto.");
        } else {
            markClueAnswered(room, clue.id(), null);
            room.setStatus(RoomStatus.CLUE_RESOLVED);
            room.setLastEventNote(prefix + " · Nadie más disponible.");
        }
        room.touch(now);
    }

    private Board.Clue requireActiveClue(RoomState room) {
        if (room.getActiveClueId() == null) {
            throw GameException.conflict("INVALID_STATE", "No hay pista activa.");
        }
        Board.Clue clue = room.getBoard().findClue(room.getActiveClueId());
        if (clue == null) {
            throw GameException.notFound("CLUE_NOT_FOUND", "La pista activa no existe.");
        }
        return clue;
    }

    private void markClueAnswered(RoomState room, String clueId, String winnerPlayerId) {
        room.getClueStates().put(clueId, new RoomState.ClueProgress(true, winnerPlayerId));
    }

    private String formatPesos(int amount) {
        return "$" + amount + (amount == 1 ? " peso" : " pesos");
    }
}
