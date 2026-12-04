package com.jeopardy.repository;

import com.jeopardy.domain.Board;
import com.jeopardy.domain.Host;
import com.jeopardy.domain.Player;
import com.jeopardy.domain.RoomState;
import com.jeopardy.domain.RoomStatus;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Repository
public class RoomRepository {

    private final JdbcClient jdbcClient;
    private final BoardRepository boardRepository;
    private final ObjectMapper objectMapper;

    public RoomRepository(
            JdbcClient jdbcClient,
            BoardRepository boardRepository,
            ObjectMapper objectMapper
    ) {
        this.jdbcClient = jdbcClient;
        this.boardRepository = boardRepository;
        this.objectMapper = objectMapper;
    }

    public boolean existsByAnyCode(String code) {
        Integer count = jdbcClient.sql("SELECT COUNT(*) FROM rooms WHERE pin = :code OR host_pin = :code")
                .param("code", code)
                .query(Integer.class)
                .single();
        return count != null && count > 0;
    }

    public Optional<String> findPinByHostPin(String hostPin) {
        return jdbcClient.sql("SELECT pin FROM rooms WHERE host_pin = :hostPin")
                .param("hostPin", hostPin)
                .query(String.class)
                .optional();
    }

    public void save(RoomState room) {
        String attemptedJson = serializeAttempted(room.getAttemptedPlayerIds());

        jdbcClient.sql("""
                INSERT INTO rooms (
                    pin, host_pin, display_token, board_id, max_players, answer_time_seconds, sound_enabled,
                    status, active_clue_id, active_buzzer_player_id, answer_deadline_epoch_ms,
                    attempted_player_ids_json, last_event_note, created_at, updated_at
                ) VALUES (
                    :pin, :hostPin, :displayToken, :boardId, :maxPlayers, :answerTimeSeconds, :soundEnabled,
                    :status, :activeClueId, :activeBuzzerPlayerId, :answerDeadlineEpochMs,
                    :attemptedJson, :lastEventNote, :createdAt, :updatedAt
                )
                ON CONFLICT(pin) DO UPDATE SET
                    status = excluded.status,
                    active_clue_id = excluded.active_clue_id,
                    active_buzzer_player_id = excluded.active_buzzer_player_id,
                    answer_deadline_epoch_ms = excluded.answer_deadline_epoch_ms,
                    attempted_player_ids_json = excluded.attempted_player_ids_json,
                    last_event_note = excluded.last_event_note,
                    updated_at = excluded.updated_at
                """)
                .param("pin", room.getPin())
                .param("hostPin", room.getHostPin())
                .param("displayToken", room.getDisplayToken())
                .param("boardId", room.getBoard().id())
                .param("maxPlayers", room.getMaxPlayers())
                .param("answerTimeSeconds", room.getAnswerTimeSeconds())
                .param("soundEnabled", room.isSoundEnabled() ? 1 : 0)
                .param("status", room.getStatus().name())
                .param("activeClueId", room.getActiveClueId())
                .param("activeBuzzerPlayerId", room.getActiveBuzzerPlayerId())
                .param("answerDeadlineEpochMs", room.getAnswerDeadlineEpochMs())
                .param("attemptedJson", attemptedJson)
                .param("lastEventNote", room.getLastEventNote())
                .param("createdAt", room.getCreatedAt().toString())
                .param("updatedAt", room.getUpdatedAt().toString())
                .update();

        Host host = room.getHost();
        if (host != null) {
            jdbcClient.sql("""
                    INSERT INTO hosts (id, room_pin, display_name, token, connected, joined_at, disconnected_at)
                    VALUES (:id, :roomPin, :displayName, :token, :connected, :joinedAt, :disconnectedAt)
                    ON CONFLICT(id) DO UPDATE SET
                        display_name = excluded.display_name,
                        connected = excluded.connected,
                        disconnected_at = excluded.disconnected_at
                    """)
                    .param("id", host.getId())
                    .param("roomPin", room.getPin())
                    .param("displayName", host.getDisplayName())
                    .param("token", host.getToken())
                    .param("connected", host.isConnected() ? 1 : 0)
                    .param("joinedAt", host.getJoinedAt().toString())
                    .param("disconnectedAt", host.getDisconnectedAt() != null ? host.getDisconnectedAt().toString() : null)
                    .update();
        }

        for (Player player : room.getPlayers().values()) {
            jdbcClient.sql("""
                    INSERT INTO players (id, room_pin, display_name, token, score, connected, joined_at)
                    VALUES (:id, :roomPin, :displayName, :token, :score, :connected, :joinedAt)
                    ON CONFLICT(id) DO UPDATE SET
                        score = excluded.score,
                        connected = excluded.connected
                    """)
                    .param("id", player.getId())
                    .param("roomPin", room.getPin())
                    .param("displayName", player.getDisplayName())
                    .param("token", player.getToken())
                    .param("score", player.getScore())
                    .param("connected", player.isConnected() ? 1 : 0)
                    .param("joinedAt", player.getJoinedAt().toString())
                    .update();
        }

        for (Map.Entry<String, RoomState.ClueProgress> entry : room.getClueStates().entrySet()) {
            jdbcClient.sql("""
                    INSERT INTO room_clue_states (room_pin, clue_id, answered, winner_player_id)
                    VALUES (:roomPin, :clueId, :answered, :winnerPlayerId)
                    ON CONFLICT(room_pin, clue_id) DO UPDATE SET
                        answered = excluded.answered,
                        winner_player_id = excluded.winner_player_id
                    """)
                    .param("roomPin", room.getPin())
                    .param("clueId", entry.getKey())
                    .param("answered", entry.getValue().isAnswered() ? 1 : 0)
                    .param("winnerPlayerId", entry.getValue().getWinnerPlayerId())
                    .update();
        }
    }

    public Optional<RoomState> findByPin(String pin) {
        Optional<RoomRow> rowOpt = jdbcClient.sql("""
                SELECT pin, host_pin, display_token, board_id, max_players, answer_time_seconds, sound_enabled,
                       status, active_clue_id, active_buzzer_player_id, answer_deadline_epoch_ms,
                       attempted_player_ids_json, last_event_note, created_at, updated_at
                FROM rooms
                WHERE pin = :pin
                """)
                .param("pin", pin)
                .query((rs, rowNum) -> {
                    long deadlineVal = rs.getLong("answer_deadline_epoch_ms");
                    Long deadline = rs.wasNull() ? null : deadlineVal;
                    return new RoomRow(
                            rs.getString("pin"),
                            rs.getString("host_pin"),
                            rs.getString("display_token"),
                            rs.getString("board_id"),
                            rs.getInt("max_players"),
                            rs.getInt("answer_time_seconds"),
                            rs.getInt("sound_enabled") != 0,
                            RoomStatus.valueOf(rs.getString("status")),
                            rs.getString("active_clue_id"),
                            rs.getString("active_buzzer_player_id"),
                            deadline,
                            rs.getString("attempted_player_ids_json"),
                            rs.getString("last_event_note"),
                            Instant.parse(rs.getString("created_at")),
                            Instant.parse(rs.getString("updated_at"))
                    );
                })
                .optional();

        if (rowOpt.isEmpty()) {
            return Optional.empty();
        }

        RoomRow row = rowOpt.get();
        Board board = boardRepository.findById(row.boardId())
                .orElseThrow(() -> new IllegalStateException("Tablero no encontrado: " + row.boardId()));

        Host host = jdbcClient.sql("""
                SELECT id, room_pin, display_name, token, connected, joined_at, disconnected_at
                FROM hosts
                WHERE room_pin = :pin
                """)
                .param("pin", pin)
                .query((rs, rowNum) -> {
                    String disc = rs.getString("disconnected_at");
                    return new Host(
                            rs.getString("id"),
                            rs.getString("room_pin"),
                            rs.getString("display_name"),
                            rs.getString("token"),
                            rs.getInt("connected") == 1,
                            Instant.parse(rs.getString("joined_at")),
                            disc != null && !disc.isBlank() ? Instant.parse(disc) : null
                    );
                })
                .optional()
                .orElse(null);

        List<Player> playerList = jdbcClient.sql("""
                SELECT id, room_pin, display_name, token, score, connected, joined_at
                FROM players
                WHERE room_pin = :pin
                ORDER BY joined_at ASC
                """)
                .param("pin", pin)
                .query((rs, rowNum) -> new Player(
                        rs.getString("id"),
                        rs.getString("room_pin"),
                        rs.getString("display_name"),
                        rs.getString("token"),
                        rs.getInt("score"),
                        rs.getInt("connected") == 1,
                        Instant.parse(rs.getString("joined_at"))
                ))
                .list();

        Map<String, Player> players = new LinkedHashMap<>();
        for (Player p : playerList) {
            players.put(p.getId(), p);
        }

        Map<String, RoomState.ClueProgress> clueStates = new LinkedHashMap<>();
        for (Board.Category category : board.categories()) {
            for (Board.Clue clue : category.clues()) {
                clueStates.put(clue.id(), new RoomState.ClueProgress(false, null));
            }
        }
        jdbcClient.sql("""
                SELECT clue_id, answered, winner_player_id
                FROM room_clue_states
                WHERE room_pin = :pin
                """)
                .param("pin", pin)
                .query((rs, rowNum) -> new ClueStateRow(
                        rs.getString("clue_id"),
                        rs.getInt("answered") == 1,
                        rs.getString("winner_player_id")
                ))
                .list()
                .forEach(cs -> clueStates.put(cs.clueId(), new RoomState.ClueProgress(cs.answered(), cs.winnerPlayerId())));

        Set<String> attempted = deserializeAttempted(row.attemptedJson());

        return Optional.of(new RoomState(
                row.pin(),
                row.hostPin(),
                row.displayToken(),
                board,
                row.maxPlayers(),
                row.answerTimeSeconds(),
                row.soundEnabled(),
                row.status(),
                row.activeClueId(),
                row.activeBuzzerPlayerId(),
                row.answerDeadlineEpochMs(),
                attempted,
                row.lastEventNote(),
                row.createdAt(),
                row.updatedAt(),
                host,
                players,
                clueStates
        ));
    }

    private String serializeAttempted(Set<String> attemptedIds) {
        return objectMapper.writeValueAsString(attemptedIds);
    }

    private Set<String> deserializeAttempted(String json) {
        if (json == null || json.isBlank()) {
            return new LinkedHashSet<>();
        }
        List<String> list = objectMapper.readValue(json, new TypeReference<List<String>>() {});
        return new LinkedHashSet<>(list);
    }

    private record RoomRow(
            String pin,
            String hostPin,
            String displayToken,
            String boardId,
            int maxPlayers,
            int answerTimeSeconds,
            boolean soundEnabled,
            RoomStatus status,
            String activeClueId,
            String activeBuzzerPlayerId,
            Long answerDeadlineEpochMs,
            String attemptedJson,
            String lastEventNote,
            Instant createdAt,
            Instant updatedAt
    ) {}

    private record ClueStateRow(String clueId, boolean answered, String winnerPlayerId) {}
}
