package com.jeopardy;

import static org.assertj.core.api.Assertions.assertThat;

import com.jeopardy.service.RoomService;
import java.net.URI;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class GameWebSocketIntegrationTest {

    @LocalServerPort
    private int port;

    @Value("${server.servlet.context-path:}")
    private String contextPath;

    @Autowired
    private RoomService roomService;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void hostReceivesAnswerPrivatelyWhileTvDisplayAndPlayersDoNotUntilResolved() throws Exception {
        RoomService.RoomAuthResult tvRoom = roomService.createRoomWithOptions(null, 4, 20);
        RoomService.RoomAuthResult hostRoom = roomService.joinHost(tvRoom.hostPin(), "AnaHost");
        RoomService.RoomAuthResult playerRoom = roomService.joinRoom(tvRoom.pin(), "Mateo");
        String clueId = tvRoom.room().board().categories().getFirst().clues().getFirst().id();

        BlockingQueue<JsonNode> tvQueue = new LinkedBlockingQueue<>();
        BlockingQueue<JsonNode> hostQueue = new LinkedBlockingQueue<>();
        BlockingQueue<JsonNode> playerQueue = new LinkedBlockingQueue<>();

        StandardWebSocketClient client = new StandardWebSocketClient();
        WebSocketSession tvSession = connect(client, tvRoom.pin(), tvRoom.token(), tvQueue);
        WebSocketSession hostSession = connect(client, tvRoom.pin(), hostRoom.token(), hostQueue);
        WebSocketSession playerSession = connect(client, tvRoom.pin(), playerRoom.token(), playerQueue);

        try {
            awaitStatus(tvQueue, "LOBBY");
            awaitStatus(hostQueue, "LOBBY");
            awaitStatus(playerQueue, "LOBBY");

            send(hostSession, "START_GAME", Map.of());
            awaitStatus(tvQueue, "BOARD_SELECTION");
            awaitStatus(hostQueue, "BOARD_SELECTION");
            awaitStatus(playerQueue, "BOARD_SELECTION");

            send(hostSession, "SELECT_CLUE", Map.of("clueId", clueId));
            JsonNode tvRevealed = awaitStatus(tvQueue, "CLUE_REVEALED");
            JsonNode hostRevealed = awaitStatus(hostQueue, "CLUE_REVEALED");
            JsonNode playerRevealed = awaitStatus(playerQueue, "CLUE_REVEALED");

            assertThat(hostRevealed.path("activeClue").path("correctAnswer").asString()).isNotBlank();
            assertThat(tvRevealed.path("activeClue").path("correctAnswer").isNull()).isTrue();
            assertThat(playerRevealed.path("activeClue").path("correctAnswer").isNull()).isTrue();

            send(hostSession, "OPEN_BUZZER", Map.of());
            awaitStatus(playerQueue, "BUZZER_OPEN");

            send(playerSession, "BUZZ", Map.of());
            JsonNode playerAnswering = awaitStatus(playerQueue, "PLAYER_ANSWERING");
            assertThat(playerAnswering.path("activeClue").path("correctAnswer").isNull()).isTrue();
            assertThat(playerAnswering.path("activeClue").path("answerDeadlineEpochMs").asLong()).isGreaterThan(0L);

            send(hostSession, "JUDGE_ANSWER", Map.of("correct", true));
            JsonNode tvResolved = awaitStatus(tvQueue, "CLUE_RESOLVED");
            JsonNode playerResolved = awaitStatus(playerQueue, "CLUE_RESOLVED");
            assertThat(tvResolved.path("activeClue").path("correctAnswer").asString()).isNotBlank();
            assertThat(playerResolved.path("activeClue").path("correctAnswer").asString()).isNotBlank();
            assertThat(playerResolved.path("players").get(0).path("score").asInt()).isEqualTo(1);
        } finally {
            tvSession.close();
            hostSession.close();
            playerSession.close();
        }
    }

    private WebSocketSession connect(
            StandardWebSocketClient client,
            String pin,
            String token,
            BlockingQueue<JsonNode> queue
    ) throws Exception {
        URI uri = URI.create("ws://localhost:" + port + contextPath + "/ws/rooms/" + pin + "?token=" + token);
        return client.execute(new TextWebSocketHandler() {
            @Override
            protected void handleTextMessage(WebSocketSession session, TextMessage message) {
                queue.add(objectMapper.readTree(message.getPayload()));
            }
        }, uri.toString()).get(5, TimeUnit.SECONDS);
    }

    private void send(WebSocketSession session, String type, Map<String, Object> payload) throws Exception {
        String json = objectMapper.writeValueAsString(Map.of("type", type, "payload", payload));
        session.sendMessage(new TextMessage(json));
    }

    private JsonNode awaitStatus(BlockingQueue<JsonNode> queue, String expectedStatus) throws Exception {
        long deadline = System.currentTimeMillis() + 5000;
        while (System.currentTimeMillis() < deadline) {
            JsonNode msg = queue.poll(200, TimeUnit.MILLISECONDS);
            if (msg != null && "ROOM_SNAPSHOT".equals(msg.path("type").asString())) {
                JsonNode payload = msg.path("payload");
                if (expectedStatus.equals(payload.path("status").asString())) {
                    return payload;
                }
            }
        }
        throw new AssertionError("Timeout esperando ROOM_SNAPSHOT con status=" + expectedStatus);
    }
}
