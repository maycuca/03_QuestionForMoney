package com.jeopardy.ws;

import com.jeopardy.domain.ActorRole;
import com.jeopardy.domain.RoomSnapshot;
import com.jeopardy.domain.RoomState;
import com.jeopardy.service.RoomBroadcaster;
import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import tools.jackson.databind.ObjectMapper;

@Component
public class RoomSessionRegistry implements RoomBroadcaster {

    private static final Logger log = LoggerFactory.getLogger(RoomSessionRegistry.class);

    public record SessionMeta(String pin, ActorRole role, String participantId, WebSocketSession session) {}

    private final Map<String, Set<SessionMeta>> roomSessions = new ConcurrentHashMap<>();
    private final Map<String, SessionMeta> bySessionId = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper;

    public RoomSessionRegistry(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public void register(SessionMeta meta) {
        bySessionId.put(meta.session().getId(), meta);
        roomSessions.computeIfAbsent(meta.pin(), k -> ConcurrentHashMap.newKeySet()).add(meta);
    }

    public SessionMeta unregister(String sessionId) {
        SessionMeta meta = bySessionId.remove(sessionId);
        if (meta != null) {
            Set<SessionMeta> set = roomSessions.get(meta.pin());
            if (set != null) {
                set.remove(meta);
                if (set.isEmpty()) {
                    roomSessions.remove(meta.pin());
                }
            }
        }
        return meta;
    }

    public SessionMeta get(String sessionId) {
        return bySessionId.get(sessionId);
    }

    public boolean hasActiveSessionForParticipant(String pin, String participantId) {
        Set<SessionMeta> set = roomSessions.get(pin);
        if (set == null) {
            return false;
        }
        return set.stream().anyMatch(m -> m.participantId().equals(participantId) && m.session().isOpen());
    }

    public void sendError(WebSocketSession session, String code, String message) {
        sendJson(session, Map.of(
                "type", "ERROR",
                "payload", Map.of("code", code, "message", message)
        ));
    }

    @Override
    public void broadcastSnapshot(RoomState room) {
        Set<SessionMeta> sessions = roomSessions.get(room.getPin());
        if (sessions == null || sessions.isEmpty()) {
            return;
        }
        long nowMs = System.currentTimeMillis();
        for (SessionMeta meta : sessions) {
            RoomSnapshot snapshot = room.toSnapshot(meta.role(), meta.participantId(), nowMs);
            sendJson(meta.session(), Map.of(
                    "type", "ROOM_SNAPSHOT",
                    "payload", snapshot
            ));
        }
    }

    @Override
    public void broadcastBuzzWon(
            String pin,
            String playerId,
            String displayName,
            String clueId,
            long answerDeadlineEpochMs
    ) {
        broadcastRawEvent(pin, "BUZZ_WON", Map.of(
                "playerId", playerId,
                "displayName", displayName,
                "clueId", clueId,
                "answerDeadlineEpochMs", answerDeadlineEpochMs
        ));
    }

    @Override
    public void broadcastAnswerTimeout(String pin, String playerId, String displayName, String clueId) {
        broadcastRawEvent(pin, "ANSWER_TIMEOUT", Map.of(
                "playerId", playerId,
                "displayName", displayName,
                "clueId", clueId
        ));
    }

    private void broadcastRawEvent(String pin, String type, Object payload) {
        Set<SessionMeta> sessions = roomSessions.get(pin);
        if (sessions == null || sessions.isEmpty()) {
            return;
        }
        Map<String, Object> envelope = Map.of("type", type, "payload", payload);
        for (SessionMeta meta : sessions) {
            sendJson(meta.session(), envelope);
        }
    }

    private void sendJson(WebSocketSession session, Object message) {
        if (session == null || !session.isOpen()) {
            return;
        }
        try {
            String json = objectMapper.writeValueAsString(message);
            synchronized (session) {
                if (session.isOpen()) {
                    session.sendMessage(new TextMessage(json));
                }
            }
        } catch (IOException ex) {
            log.debug("No se pudo enviar mensaje WS a sesión {}: {}", session.getId(), ex.getMessage());
        }
    }
}
