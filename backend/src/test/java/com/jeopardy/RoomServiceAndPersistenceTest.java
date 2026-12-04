package com.jeopardy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.jeopardy.domain.ActorRole;
import com.jeopardy.domain.GameException;
import com.jeopardy.domain.RoomSnapshot;
import com.jeopardy.domain.RoomStatus;
import com.jeopardy.service.RoomService;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class RoomServiceAndPersistenceTest {

    @Autowired
    private RoomService roomService;

    @Test
    void enforcesDualCodesSingleHostAndDisplayCannotStartGame() {
        RoomService.RoomAuthResult tv = roomService.createRoomWithOptions(null, 3, 20);
        assertThat(tv.role()).isEqualTo(ActorRole.DISPLAY);
        assertThat(tv.pin()).isNotEqualTo(tv.hostPin());

        // Cross-code errors
        assertThatThrownBy(() -> roomService.joinHost(tv.pin(), "Ana"))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("WRONG_CODE_TYPE");

        assertThatThrownBy(() -> roomService.joinRoom(tv.hostPin(), "Beto"))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("WRONG_CODE_TYPE");

        // Join 1 Host -> second Host rejected
        RoomService.RoomAuthResult hostAuth = roomService.joinHost(tv.hostPin(), "Ana");
        assertThat(hostAuth.role()).isEqualTo(ActorRole.HOST);

        assertThatThrownBy(() -> roomService.joinHost(tv.hostPin(), "SegundoHost"))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("HOST_ALREADY_JOINED");

        roomService.joinRoom(tv.pin(), "Carlos");

        // TV (DISPLAY) cannot start game; only HOST can
        assertThatThrownBy(() -> roomService.startGame(
                tv.pin(),
                new RoomService.ParticipantIdentity(ActorRole.DISPLAY, "DISPLAY")
        ))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("FORBIDDEN");

        roomService.startGame(tv.pin(), new RoomService.ParticipantIdentity(ActorRole.HOST, hostAuth.participantId()));
        assertThat(roomService.getSnapshot(tv.pin(), tv.token()).status()).isEqualTo(RoomStatus.BOARD_SELECTION);
    }

    @Test
    void allowsHostReconnectionAfterDisconnectOrWithReconnectToken() {
        RoomService.RoomAuthResult tv = roomService.createRoomWithOptions(null, 4, 20);
        RoomService.RoomAuthResult firstHost = roomService.joinHost(tv.hostPin(), "Ana");
        roomService.setHostConnected(tv.pin(), true);
        roomService.joinRoom(tv.pin(), "Luis");
        roomService.startGame(tv.pin(), new RoomService.ParticipantIdentity(ActorRole.HOST, firstHost.participantId()));

        // While connected, an intruder without reconnectToken is rejected
        assertThatThrownBy(() -> roomService.joinHost(tv.hostPin(), "Intruso"))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("HOST_ALREADY_JOINED");

        // Same host with saved reconnectToken can reconnect even while still connected
        RoomService.RoomAuthResult tokenReconnect = roomService.joinHost(tv.hostPin(), "Ana", firstHost.token());
        assertThat(tokenReconnect.participantId()).isEqualTo(firstHost.participantId());
        assertThat(tokenReconnect.token()).isEqualTo(firstHost.token());
        assertThat(tokenReconnect.room().status()).isEqualTo(RoomStatus.BOARD_SELECTION);

        // Host accidentally closes tab -> WebSocket disconnects -> can reclaim without token
        roomService.setHostConnected(tv.pin(), false);
        RoomService.RoomAuthResult afterDisconnect = roomService.joinHost(tv.hostPin(), "Ana");
        assertThat(afterDisconnect.participantId()).isEqualTo(firstHost.participantId());
        assertThat(afterDisconnect.token()).isEqualTo(firstHost.token());
        assertThat(afterDisconnect.room().status()).isEqualTo(RoomStatus.BOARD_SELECTION);
    }

    @Test
    void concurrentBuzzerAllowsExactlyOneWinner() throws Exception {
        RoomService.RoomAuthResult tv = roomService.createRoomWithOptions(null, 10, 20);
        RoomService.RoomAuthResult hostAuth = roomService.joinHost(tv.hostPin(), "Conductor");
        RoomService.ParticipantIdentity host = new RoomService.ParticipantIdentity(ActorRole.HOST, hostAuth.participantId());

        List<RoomService.RoomAuthResult> players = new ArrayList<>();
        for (int i = 1; i <= 10; i++) {
            players.add(roomService.joinRoom(tv.pin(), "Jugador" + i));
        }

        roomService.startGame(tv.pin(), host);
        String firstClueId = tv.room().board().categories().getFirst().clues().getFirst().id();
        roomService.selectClue(tv.pin(), host, firstClueId);
        roomService.openBuzzer(tv.pin(), host);

        CountDownLatch ready = new CountDownLatch(10);
        CountDownLatch go = new CountDownLatch(1);
        try (ExecutorService pool = Executors.newFixedThreadPool(10)) {
            List<Future<Boolean>> futures = new ArrayList<>();
            for (RoomService.RoomAuthResult player : players) {
                futures.add(pool.submit(() -> {
                    ready.countDown();
                    go.await(5, TimeUnit.SECONDS);
                    return roomService.buzz(
                            tv.pin(),
                            new RoomService.ParticipantIdentity(ActorRole.PLAYER, player.participantId())
                    );
                }));
            }
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            go.countDown();

            int wins = 0;
            for (Future<Boolean> future : futures) {
                if (future.get(5, TimeUnit.SECONDS)) {
                    wins++;
                }
            }
            assertThat(wins).isEqualTo(1);
        }

        RoomSnapshot snap = roomService.getSnapshot(tv.pin(), hostAuth.token());
        assertThat(snap.status()).isEqualTo(RoomStatus.PLAYER_ANSWERING);
        assertThat(snap.activeClue().activeBuzzerPlayerId()).isNotNull();
    }

    @Test
    void automaticTimeoutDeductsPointsAndReopensBuzzerForOtherPlayers() throws Exception {
        RoomService.RoomAuthResult tv = roomService.createRoomWithOptions(null, 2, 1);
        RoomService.RoomAuthResult hostAuth = roomService.joinHost(tv.hostPin(), "Conductor");
        RoomService.ParticipantIdentity host = new RoomService.ParticipantIdentity(ActorRole.HOST, hostAuth.participantId());

        RoomService.RoomAuthResult p1 = roomService.joinRoom(tv.pin(), "Laura");
        RoomService.RoomAuthResult p2 = roomService.joinRoom(tv.pin(), "Diego");

        assertThatThrownBy(() -> roomService.joinRoom(tv.pin(), "Extra"))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("ROOM_FULL");

        roomService.startGame(tv.pin(), host);
        String firstClueId = tv.room().board().categories().getFirst().clues().getFirst().id();
        roomService.selectClue(tv.pin(), host, firstClueId);
        roomService.openBuzzer(tv.pin(), host);

        boolean won = roomService.buzz(
                tv.pin(),
                new RoomService.ParticipantIdentity(ActorRole.PLAYER, p1.participantId())
        );
        assertThat(won).isTrue();

        long deadline = System.currentTimeMillis() + 2500;
        RoomSnapshot snap = roomService.getSnapshot(tv.pin(), hostAuth.token());
        while (snap.status() == RoomStatus.PLAYER_ANSWERING && System.currentTimeMillis() < deadline) {
            Thread.sleep(100);
            snap = roomService.getSnapshot(tv.pin(), hostAuth.token());
        }

        assertThat(snap.status()).isEqualTo(RoomStatus.BUZZER_OPEN);
        assertThat(snap.players().stream().filter(p -> p.id().equals(p1.participantId())).findFirst().orElseThrow().score())
                .isEqualTo(-1);
        assertThat(snap.activeClue().attemptedPlayerIds()).containsExactly(p1.participantId());

        boolean p2Won = roomService.buzz(
                tv.pin(),
                new RoomService.ParticipantIdentity(ActorRole.PLAYER, p2.participantId())
        );
        assertThat(p2Won).isTrue();
    }

    @Test
    void rehydratesFullRoomHostAndPlayersFromSqliteAfterCacheEviction() {
        RoomService.RoomAuthResult tv = roomService.createRoomWithOptions(null, 4, 20);
        RoomService.RoomAuthResult hostAuth = roomService.joinHost(tv.hostPin(), "PresentadoraTV");
        RoomService.ParticipantIdentity host = new RoomService.ParticipantIdentity(ActorRole.HOST, hostAuth.participantId());
        RoomService.RoomAuthResult p1 = roomService.joinRoom(tv.pin(), "Sofia");

        roomService.startGame(tv.pin(), host);
        String firstClueId = tv.room().board().categories().getFirst().clues().getFirst().id();
        roomService.selectClue(tv.pin(), host, firstClueId);
        roomService.openBuzzer(tv.pin(), host);
        roomService.buzz(tv.pin(), new RoomService.ParticipantIdentity(ActorRole.PLAYER, p1.participantId()));
        roomService.judgeAnswer(tv.pin(), host, true);
        roomService.returnToBoard(tv.pin(), host);

        roomService.evictCacheForPin(tv.pin());

        RoomSnapshot reloaded = roomService.getSnapshot(tv.pin(), hostAuth.token());
        assertThat(reloaded.status()).isEqualTo(RoomStatus.BOARD_SELECTION);
        assertThat(reloaded.hostPin()).isEqualTo(tv.hostPin());
        assertThat(reloaded.host()).isNotNull();
        assertThat(reloaded.host().displayName()).isEqualTo("PresentadoraTV");
        assertThat(reloaded.maxPlayers()).isEqualTo(4);
        assertThat(reloaded.answerTimeSeconds()).isEqualTo(20);
        assertThat(reloaded.remainingClues()).isEqualTo(24);
        assertThat(reloaded.players()).hasSize(1);
        assertThat(reloaded.players().getFirst().displayName()).isEqualTo("Sofia");
        assertThat(reloaded.players().getFirst().score()).isEqualTo(1);
    }
}
