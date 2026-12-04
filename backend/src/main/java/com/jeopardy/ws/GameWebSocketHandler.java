package com.jeopardy.ws;

import com.jeopardy.domain.ActorRole;
import com.jeopardy.domain.GameException;
import com.jeopardy.service.RoomService;
import java.net.URI;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.MultiValueMap;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Component
public class GameWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(GameWebSocketHandler.class);
    private static final CloseStatus UNAUTHORIZED_CLOSE = new CloseStatus(4001, "Unauthorized");

    private final RoomService roomService;
    private final RoomSessionRegistry registry;
    private final ObjectMapper objectMapper;

    public GameWebSocketHandler(
            RoomService roomService,
            RoomSessionRegistry registry,
            ObjectMapper objectMapper
    ) {
        this.roomService = roomService;
        this.registry = registry;
        this.objectMapper = objectMapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        URI uri = session.getUri();
        if (uri == null) {
            session.close(UNAUTHORIZED_CLOSE);
            return;
        }
        String pin = extractPin(uri.getPath());
        MultiValueMap<String, String> params = UriComponentsBuilder.fromUri(uri).build().getQueryParams();
        String token = params.getFirst("token");

        try {
            RoomService.ParticipantIdentity identity = roomService.authenticate(pin, token);
            String normalizedPin = pin.trim().toUpperCase();
            RoomSessionRegistry.SessionMeta meta = new RoomSessionRegistry.SessionMeta(
                    normalizedPin,
                    identity.role(),
                    identity.participantId(),
                    session
            );
            registry.register(meta);

            if (identity.role() == ActorRole.PLAYER) {
                roomService.setPlayerConnected(normalizedPin, identity.participantId(), true);
            } else if (identity.role() == ActorRole.HOST) {
                roomService.setHostConnected(normalizedPin, true);
            } else {
                roomService.sendCurrentSnapshot(normalizedPin);
            }
        } catch (GameException ex) {
            log.debug("Conexión WS rechazada para sala {}: {}", pin, ex.getMessage());
            session.close(UNAUTHORIZED_CLOSE);
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        RoomSessionRegistry.SessionMeta meta = registry.get(session.getId());
        if (meta == null) {
            return;
        }

        try {
            JsonNode root = objectMapper.readTree(message.getPayload());
            String type = root.path("type").asString("");
            JsonNode payload = root.path("payload");
            RoomService.ParticipantIdentity actor =
                    new RoomService.ParticipantIdentity(meta.role(), meta.participantId());

            switch (type) {
                case "START_GAME" -> roomService.startGame(meta.pin(), actor);
                case "SELECT_CLUE" -> roomService.selectClue(meta.pin(), actor, payload.path("clueId").asString(""));
                case "OPEN_BUZZER" -> roomService.openBuzzer(meta.pin(), actor);
                case "BUZZ" -> roomService.buzz(meta.pin(), actor);
                case "JUDGE_ANSWER" -> roomService.judgeAnswer(meta.pin(), actor, payload.path("correct").asBoolean(false));
                case "CLOSE_CLUE" -> roomService.closeClue(meta.pin(), actor);
                case "RETURN_TO_BOARD" -> roomService.returnToBoard(meta.pin(), actor);
                case "ADJUST_SCORE" -> roomService.adjustScore(
                        meta.pin(),
                        actor,
                        payload.path("playerId").asString(""),
                        payload.path("delta").asInt(0)
                );
                case "END_GAME" -> roomService.endGame(meta.pin(), actor);
                default -> registry.sendError(session, "UNKNOWN_COMMAND", "Comando desconocido: " + type);
            }
        } catch (GameException ex) {
            registry.sendError(session, ex.getCode(), ex.getMessage());
        } catch (Exception ex) {
            log.warn("Error procesando mensaje WS: {}", ex.getMessage());
            registry.sendError(session, "BAD_MESSAGE", "Mensaje WebSocket inválido.");
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        RoomSessionRegistry.SessionMeta meta = registry.unregister(session.getId());
        if (meta == null) {
            return;
        }
        boolean stillConnected = registry.hasActiveSessionForParticipant(meta.pin(), meta.participantId());
        if (stillConnected) {
            return;
        }
        try {
            if (meta.role() == ActorRole.PLAYER) {
                roomService.setPlayerConnected(meta.pin(), meta.participantId(), false);
            } else if (meta.role() == ActorRole.HOST) {
                roomService.setHostConnected(meta.pin(), false);
            }
        } catch (Exception ex) {
            log.debug("No se pudo actualizar desconexión en sala {}: {}", meta.pin(), ex.getMessage());
        }
    }

    private String extractPin(String path) {
        if (path == null) {
            return "";
        }
        String[] parts = path.split("/");
        return parts.length > 0 ? parts[parts.length - 1] : "";
    }
}
