package com.jeopardy.service;

import com.jeopardy.domain.ActorRole;
import com.jeopardy.domain.Board;
import com.jeopardy.domain.GameEngine;
import com.jeopardy.domain.GameException;
import com.jeopardy.domain.GameSettings;
import com.jeopardy.domain.Host;
import com.jeopardy.domain.Player;
import com.jeopardy.domain.RoomSnapshot;
import com.jeopardy.domain.RoomState;
import com.jeopardy.repository.BoardRepository;
import com.jeopardy.repository.QuestionBankRepository;
import com.jeopardy.repository.RoomRepository;
import jakarta.annotation.PreDestroy;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;
import org.springframework.stereotype.Service;

@Service
public class RoomService {

    private static final String PIN_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final int PIN_LENGTH = 6;
    private static final SecureRandom RANDOM = new SecureRandom();

    public record ParticipantIdentity(ActorRole role, String participantId) {}

    public record RoomAuthResult(
            String pin,
            String hostPin,
            ActorRole role,
            String participantId,
            String token,
            RoomSnapshot room
    ) {}

    private final BoardRepository boardRepository;
    private final QuestionBankRepository questionBankRepository;
    private final RoomRepository roomRepository;
    private final SettingsService settingsService;
    private final RoomBroadcaster broadcaster;
    private final GameEngine gameEngine = new GameEngine();

    private final Map<String, RoomState> roomCache = new ConcurrentHashMap<>();
    private final Map<String, String> hostPinToRoomPin = new ConcurrentHashMap<>();
    private final Map<String, ReentrantLock> roomLocks = new ConcurrentHashMap<>();
    private final Map<String, ScheduledFuture<?>> activeTimers = new ConcurrentHashMap<>();
    private final ScheduledExecutorService timerScheduler = Executors.newScheduledThreadPool(2);

    public RoomService(
            BoardRepository boardRepository,
            QuestionBankRepository questionBankRepository,
            RoomRepository roomRepository,
            SettingsService settingsService,
            RoomBroadcaster broadcaster
    ) {
        this.boardRepository = boardRepository;
        this.questionBankRepository = questionBankRepository;
        this.roomRepository = roomRepository;
        this.settingsService = settingsService;
        this.broadcaster = broadcaster;
    }

    @PreDestroy
    public void shutdown() {
        timerScheduler.shutdownNow();
    }

    public RoomAuthResult createRoom(String boardId) {
        GameSettings settings = settingsService.getSettings();
        return createRoomWithOptions(
                boardId,
                settings.maxPlayers(),
                settings.answerTimeSeconds(),
                settings.soundEnabled()
        );
    }

    public RoomAuthResult createRoomWithOptions(String boardId, int maxPlayers, int answerTimeSeconds) {
        return createRoomWithOptions(boardId, maxPlayers, answerTimeSeconds, GameSettings.DEFAULT_SOUND_ENABLED);
    }

    public RoomAuthResult createRoomWithOptions(
            String boardId,
            int maxPlayers,
            int answerTimeSeconds,
            boolean soundEnabled
    ) {
        String pin = generateUniqueCode(null);
        String hostPin = generateUniqueCode(pin);
        String displayToken = UUID.randomUUID().toString();
        Instant now = Instant.now();

        Board board;
        if (boardId == null || boardId.isBlank()) {
            board = questionBankRepository.generateRandomBoard("board-" + pin, 5);
            boardRepository.saveBoard(board, now);
        } else {
            board = boardRepository.findById(boardId)
                    .orElseThrow(() -> GameException.notFound("BOARD_NOT_FOUND", "Tablero no encontrado."));
        }

        RoomState room = RoomState.createNew(
                pin,
                hostPin,
                displayToken,
                board,
                maxPlayers,
                answerTimeSeconds,
                soundEnabled,
                now
        );
        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            roomRepository.save(room);
            roomCache.put(pin, room);
            hostPinToRoomPin.put(hostPin, pin);
            RoomSnapshot snapshot = room.toSnapshot(ActorRole.DISPLAY, "DISPLAY", now.toEpochMilli());
            return new RoomAuthResult(pin, hostPin, ActorRole.DISPLAY, "DISPLAY", displayToken, snapshot);
        } finally {
            lock.unlock();
        }
    }

    public RoomAuthResult joinHost(String rawHostPin, String displayName) {
        return joinHost(rawHostPin, displayName, null);
    }

    public RoomAuthResult joinHost(String rawHostPin, String displayName, String reconnectToken) {
        String hostPin = normalizePin(rawHostPin);
        String pin = resolvePinByHostPin(hostPin);
        if (pin == null) {
            if (roomCache.containsKey(hostPin) || roomRepository.findByPin(hostPin).isPresent()) {
                throw GameException.badRequest(
                        "WRONG_CODE_TYPE",
                        "Ese código corresponde a Jugadores. Usa el código exclusivo de Presentador."
                );
            }
            throw GameException.notFound("ROOM_NOT_FOUND", "No existe una sala con el código de presentador " + hostPin + ".");
        }

        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            RoomState room = loadRoomOrThrow(pin);
            Instant now = Instant.now();
            Host host = gameEngine.joinHost(room, displayName, reconnectToken, now);
            roomRepository.save(room);
            broadcaster.broadcastSnapshot(room);
            RoomSnapshot snapshot = room.toSnapshot(ActorRole.HOST, host.getId(), now.toEpochMilli());
            return new RoomAuthResult(pin, room.getHostPin(), ActorRole.HOST, host.getId(), host.getToken(), snapshot);
        } finally {
            lock.unlock();
        }
    }

    public RoomAuthResult joinRoom(String rawPin, String displayName) {
        String pin = normalizePin(rawPin);
        if (resolvePinByHostPin(pin) != null) {
            throw GameException.badRequest(
                    "WRONG_CODE_TYPE",
                    "Ese código es exclusivo del Presentador. Usa el código de Jugadores."
            );
        }
        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            RoomState room = loadRoomOrThrow(pin);
            Instant now = Instant.now();
            Player player = gameEngine.joinPlayer(room, displayName, now);
            roomRepository.save(room);
            broadcaster.broadcastSnapshot(room);
            RoomSnapshot snapshot = room.toSnapshot(ActorRole.PLAYER, player.getId(), now.toEpochMilli());
            return new RoomAuthResult(pin, null, ActorRole.PLAYER, player.getId(), player.getToken(), snapshot);
        } finally {
            lock.unlock();
        }
    }

    public ParticipantIdentity authenticate(String rawPin, String token) {
        if (token == null || token.isBlank()) {
            throw GameException.unauthorized("Token requerido.");
        }
        String pin = normalizePin(rawPin);
        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            RoomState room = loadRoomOrThrow(pin);
            return authenticateWithinLock(room, token);
        } finally {
            lock.unlock();
        }
    }

    public RoomSnapshot getSnapshot(String rawPin, String token) {
        String pin = normalizePin(rawPin);
        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            RoomState room = loadRoomOrThrow(pin);
            ParticipantIdentity id = authenticateWithinLock(room, token);
            return room.toSnapshot(id.role(), id.participantId(), System.currentTimeMillis());
        } finally {
            lock.unlock();
        }
    }

    public void setHostConnected(String rawPin, boolean connected) {
        String pin = normalizePin(rawPin);
        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            RoomState room = loadRoomOrThrow(pin);
            Host host = room.getHost();
            if (host != null) {
                Instant now = Instant.now();
                host.setConnected(connected);
                host.setDisconnectedAt(connected ? null : now);
                if (!connected && room.getStatus() != com.jeopardy.domain.RoomStatus.FINISHED) {
                    room.setLastEventNote("Presentador desconectado. Puede reconectarse con el código " + room.getHostPin() + ".");
                } else if (connected) {
                    room.setLastEventNote(null);
                }
                room.touch(now);
                roomRepository.save(room);
            }
            broadcaster.broadcastSnapshot(room);
        } finally {
            lock.unlock();
        }
    }

    public void setPlayerConnected(String rawPin, String playerId, boolean connected) {
        String pin = normalizePin(rawPin);
        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            RoomState room = loadRoomOrThrow(pin);
            Player player = room.getPlayers().get(playerId);
            if (player != null && player.isConnected() != connected) {
                player.setConnected(connected);
                roomRepository.save(room);
            }
            broadcaster.broadcastSnapshot(room);
        } finally {
            lock.unlock();
        }
    }

    public void sendCurrentSnapshot(String rawPin) {
        String pin = normalizePin(rawPin);
        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            RoomState room = loadRoomOrThrow(pin);
            broadcaster.broadcastSnapshot(room);
        } finally {
            lock.unlock();
        }
    }

    public void startGame(String rawPin, ParticipantIdentity actor) {
        requireHost(actor);
        mutateRoom(rawPin, room -> gameEngine.startGame(room, Instant.now()));
    }

    public void selectClue(String rawPin, ParticipantIdentity actor, String clueId) {
        requireHost(actor);
        mutateRoom(rawPin, room -> {
            cancelTimer(room.getPin());
            gameEngine.selectClue(room, clueId, Instant.now());
        });
    }

    public void openBuzzer(String rawPin, ParticipantIdentity actor) {
        requireHost(actor);
        mutateRoom(rawPin, room -> {
            cancelTimer(room.getPin());
            gameEngine.openBuzzer(room, Instant.now());
        });
    }

    public boolean buzz(String rawPin, ParticipantIdentity actor) {
        if (actor.role() != ActorRole.PLAYER) {
            throw GameException.forbidden("Solo los jugadores pueden presionar el buzzer.");
        }
        String pin = normalizePin(rawPin);
        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            RoomState room = loadRoomOrThrow(pin);
            Instant now = Instant.now();
            GameEngine.BuzzOutcome outcome = gameEngine.buzz(room, actor.participantId(), now);
            if (!outcome.won()) {
                return false;
            }
            roomRepository.save(room);
            scheduleAnswerTimeout(
                    pin,
                    outcome.clueId(),
                    outcome.winner().getId(),
                    outcome.deadlineEpochMs(),
                    room.getAnswerTimeSeconds() * 1000L
            );
            broadcaster.broadcastBuzzWon(
                    pin,
                    outcome.winner().getId(),
                    outcome.winner().getDisplayName(),
                    outcome.clueId(),
                    outcome.deadlineEpochMs()
            );
            broadcaster.broadcastSnapshot(room);
            return true;
        } finally {
            lock.unlock();
        }
    }

    public void judgeAnswer(String rawPin, ParticipantIdentity actor, boolean correct) {
        requireHost(actor);
        mutateRoom(rawPin, room -> {
            cancelTimer(room.getPin());
            gameEngine.judgeAnswer(room, correct, Instant.now());
        });
    }

    public void closeClue(String rawPin, ParticipantIdentity actor) {
        requireHost(actor);
        mutateRoom(rawPin, room -> {
            cancelTimer(room.getPin());
            gameEngine.closeClue(room, Instant.now());
        });
    }

    public void returnToBoard(String rawPin, ParticipantIdentity actor) {
        requireHost(actor);
        mutateRoom(rawPin, room -> {
            cancelTimer(room.getPin());
            gameEngine.returnToBoard(room, Instant.now());
        });
    }

    public void adjustScore(String rawPin, ParticipantIdentity actor, String playerId, int delta) {
        requireHost(actor);
        mutateRoom(rawPin, room -> gameEngine.adjustScore(room, playerId, delta, Instant.now()));
    }

    public void endGame(String rawPin, ParticipantIdentity actor) {
        requireHost(actor);
        mutateRoom(rawPin, room -> {
            cancelTimer(room.getPin());
            gameEngine.endGame(room, Instant.now());
        });
    }

    public void evictCacheForPin(String rawPin) {
        String pin = normalizePin(rawPin);
        cancelTimer(pin);
        RoomState removed = roomCache.remove(pin);
        if (removed != null) {
            hostPinToRoomPin.remove(removed.getHostPin());
        }
    }

    private String resolvePinByHostPin(String hostPin) {
        String cachedPin = hostPinToRoomPin.get(hostPin);
        if (cachedPin != null) {
            return cachedPin;
        }
        return roomRepository.findPinByHostPin(hostPin)
                .map(foundPin -> {
                    hostPinToRoomPin.put(hostPin, foundPin);
                    return foundPin;
                })
                .orElse(null);
    }

    private void scheduleAnswerTimeout(
            String pin,
            String clueId,
            String playerId,
            long deadlineEpochMs,
            long delayMs
    ) {
        cancelTimer(pin);
        ScheduledFuture<?> future = timerScheduler.schedule(
                () -> onAnswerTimerExpired(pin, clueId, playerId, deadlineEpochMs),
                Math.max(10L, delayMs),
                TimeUnit.MILLISECONDS
        );
        activeTimers.put(pin, future);
    }

    private void onAnswerTimerExpired(String pin, String clueId, String playerId, long deadlineEpochMs) {
        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            RoomState room = roomCache.get(pin);
            if (room == null) {
                return;
            }
            GameEngine.TimeoutOutcome outcome = gameEngine.handleAnswerTimeout(
                    room,
                    clueId,
                    playerId,
                    deadlineEpochMs,
                    Instant.now()
            );
            if (!outcome.applied()) {
                return;
            }
            roomRepository.save(room);
            broadcaster.broadcastAnswerTimeout(
                    pin,
                    outcome.timedOutPlayer().getId(),
                    outcome.timedOutPlayer().getDisplayName(),
                    outcome.clueId()
            );
            broadcaster.broadcastSnapshot(room);
        } finally {
            lock.unlock();
        }
    }

    private void cancelTimer(String pin) {
        ScheduledFuture<?> existing = activeTimers.remove(pin);
        if (existing != null) {
            existing.cancel(false);
        }
    }

    private void mutateRoom(String rawPin, java.util.function.Consumer<RoomState> action) {
        String pin = normalizePin(rawPin);
        ReentrantLock lock = lockFor(pin);
        lock.lock();
        try {
            RoomState room = loadRoomOrThrow(pin);
            action.accept(room);
            roomRepository.save(room);
            broadcaster.broadcastSnapshot(room);
        } finally {
            lock.unlock();
        }
    }

    private RoomState loadRoomOrThrow(String pin) {
        RoomState cached = roomCache.get(pin);
        if (cached != null) {
            return cached;
        }
        RoomState loaded = roomRepository.findByPin(pin)
                .orElseThrow(() -> GameException.notFound("ROOM_NOT_FOUND", "No existe una sala con el PIN " + pin + "."));
        roomCache.put(pin, loaded);
        hostPinToRoomPin.put(loaded.getHostPin(), loaded.getPin());
        return loaded;
    }

    private ParticipantIdentity authenticateWithinLock(RoomState room, String token) {
        if (token == null || token.isBlank()) {
            throw GameException.unauthorized("Token requerido.");
        }
        if (room.getDisplayToken().equals(token)) {
            return new ParticipantIdentity(ActorRole.DISPLAY, "DISPLAY");
        }
        Host host = room.getHost();
        if (host != null && host.getToken().equals(token)) {
            return new ParticipantIdentity(ActorRole.HOST, host.getId());
        }
        Player player = room.findPlayerByToken(token);
        if (player != null) {
            return new ParticipantIdentity(ActorRole.PLAYER, player.getId());
        }
        throw GameException.unauthorized("Token inválido para esta sala.");
    }

    private void requireHost(ParticipantIdentity actor) {
        if (actor.role() != ActorRole.HOST) {
            throw GameException.forbidden("Solo el presentador puede ejecutar esta acción.");
        }
    }

    private ReentrantLock lockFor(String pin) {
        return roomLocks.computeIfAbsent(pin, k -> new ReentrantLock());
    }

    private String normalizePin(String rawPin) {
        if (rawPin == null || rawPin.isBlank()) {
            throw GameException.badRequest("INVALID_PIN", "El código de sala es obligatorio.");
        }
        return rawPin.trim().toUpperCase(Locale.ROOT);
    }

    private String generateUniqueCode(String disallow) {
        for (int attempt = 0; attempt < 30; attempt++) {
            StringBuilder sb = new StringBuilder(PIN_LENGTH);
            for (int i = 0; i < PIN_LENGTH; i++) {
                sb.append(PIN_ALPHABET.charAt(RANDOM.nextInt(PIN_ALPHABET.length())));
            }
            String candidate = sb.toString();
            if (candidate.equals(disallow)) {
                continue;
            }
            if (!roomCache.containsKey(candidate)
                    && !hostPinToRoomPin.containsKey(candidate)
                    && !roomRepository.existsByAnyCode(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("No se pudo generar un código único.");
    }
}
