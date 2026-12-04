package com.jeopardy.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class GameEngineTest {

    private GameEngine engine;
    private Board board;
    private RoomState room;

    @BeforeEach
    void setUp() {
        engine = new GameEngine();
        board = new Board(
                "test-board",
                "Test Board",
                "Board for unit testing",
                List.of(new Board.Category(
                        "cat-1",
                        "Ciencia",
                        0,
                        List.of(
                                new Board.Clue("c1", 3, "¿Qué planeta es conocido como el planeta rojo?", "Marte"),
                                new Board.Clue("c2", 5, "¿Cuál es el símbolo químico del oro?", "Au")
                        )
                ))
        );
        room = RoomState.createNew("PLY123", "HST456", "disp-tok", board, 2, 15, true, Instant.now());
    }

    @Test
    void allowsOnlyOneHostAndEnforcesMaxPlayersAndUniqueNames() {
        Instant now = Instant.now();
        Host host = engine.joinHost(room, "Presentador Uno", now);
        assertThat(host.getDisplayName()).isEqualTo("Presentador Uno");

        assertThatThrownBy(() -> engine.joinHost(room, "Otro Presentador", now))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("HOST_ALREADY_JOINED");

        engine.joinPlayer(room, "Ana", now);

        assertThatThrownBy(() -> engine.joinPlayer(room, "ana", now))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("DUPLICATE_NAME");

        engine.joinPlayer(room, "Beto", now);

        assertThatThrownBy(() -> engine.joinPlayer(room, "Carlos", now))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("ROOM_FULL");
    }

    @Test
    void hidesCorrectAnswerFromBothTvDisplayAndPlayersUntilResolved() {
        Instant now = Instant.now();
        Host host = engine.joinHost(room, "Conductor", now);
        Player p1 = engine.joinPlayer(room, "Ana", now);
        engine.startGame(room, now);
        engine.selectClue(room, "c1", now);

        RoomSnapshot displaySnap = room.toSnapshot(ActorRole.DISPLAY, "DISPLAY", now.toEpochMilli());
        RoomSnapshot hostSnap = room.toSnapshot(ActorRole.HOST, host.getId(), now.toEpochMilli());
        RoomSnapshot playerSnap = room.toSnapshot(ActorRole.PLAYER, p1.getId(), now.toEpochMilli());

        assertThat(hostSnap.activeClue().correctAnswer()).isEqualTo("Marte");
        assertThat(displaySnap.activeClue().correctAnswer()).isNull();
        assertThat(playerSnap.activeClue().correctAnswer()).isNull();
        assertThat(displaySnap.hostPin()).isEqualTo("HST456");
        assertThat(playerSnap.hostPin()).isNull();

        engine.openBuzzer(room, now);
        engine.buzz(room, p1.getId(), now);
        engine.judgeAnswer(room, true, now);

        RoomSnapshot resolvedDisplaySnap = room.toSnapshot(ActorRole.DISPLAY, "DISPLAY", now.toEpochMilli());
        RoomSnapshot resolvedPlayerSnap = room.toSnapshot(ActorRole.PLAYER, p1.getId(), now.toEpochMilli());
        assertThat(resolvedDisplaySnap.activeClue().correctAnswer()).isEqualTo("Marte");
        assertThat(resolvedPlayerSnap.activeClue().correctAnswer()).isEqualTo("Marte");
        assertThat(p1.getScore()).isEqualTo(3);
    }

    @Test
    void handlesIncorrectReboundAndAutomaticTimeout() {
        Instant now = Instant.now();
        engine.joinHost(room, "Conductor", now);
        Player p1 = engine.joinPlayer(room, "Ana", now);
        Player p2 = engine.joinPlayer(room, "Beto", now);
        engine.startGame(room, now);
        engine.selectClue(room, "c1", now);
        engine.openBuzzer(room, now);

        GameEngine.BuzzOutcome buzz1 = engine.buzz(room, p1.getId(), now);
        assertThat(buzz1.won()).isTrue();
        assertThat(room.getStatus()).isEqualTo(RoomStatus.PLAYER_ANSWERING);
        assertThat(room.getAnswerDeadlineEpochMs()).isEqualTo(now.toEpochMilli() + 15_000L);

        GameEngine.TimeoutOutcome timeout = engine.handleAnswerTimeout(
                room, "c1", p1.getId(), buzz1.deadlineEpochMs(), now.plusSeconds(15)
        );
        assertThat(timeout.applied()).isTrue();
        assertThat(p1.getScore()).isEqualTo(-3);
        assertThat(room.getStatus()).isEqualTo(RoomStatus.BUZZER_OPEN);

        assertThat(engine.buzz(room, p1.getId(), now.plusSeconds(16)).won()).isFalse();

        GameEngine.BuzzOutcome buzz2 = engine.buzz(room, p2.getId(), now.plusSeconds(17));
        assertThat(buzz2.won()).isTrue();
        engine.judgeAnswer(room, false, now.plusSeconds(18));

        assertThat(p2.getScore()).isEqualTo(-3);
        assertThat(room.getStatus()).isEqualTo(RoomStatus.CLUE_RESOLVED);
        assertThat(room.getClueStates().get("c1").isAnswered()).isTrue();
    }

    @Test
    void transitionsToFinishedWhenLastClueResolved() {
        Instant now = Instant.now();
        engine.joinHost(room, "Conductor", now);
        Player p1 = engine.joinPlayer(room, "Ana", now);
        engine.startGame(room, now);

        engine.selectClue(room, "c1", now);
        engine.closeClue(room, now);
        engine.returnToBoard(room, now);
        assertThat(room.getStatus()).isEqualTo(RoomStatus.BOARD_SELECTION);

        engine.selectClue(room, "c2", now);
        engine.openBuzzer(room, now);
        engine.buzz(room, p1.getId(), now);
        engine.judgeAnswer(room, true, now);
        engine.returnToBoard(room, now);

        assertThat(room.getStatus()).isEqualTo(RoomStatus.FINISHED);
        assertThat(room.countRemainingClues()).isZero();
    }
}
