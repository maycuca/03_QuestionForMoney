package com.jeopardy.service;

import com.jeopardy.domain.RoomState;

public interface RoomBroadcaster {

    void broadcastSnapshot(RoomState room);

    void broadcastBuzzWon(String pin, String playerId, String displayName, String clueId, long answerDeadlineEpochMs);

    void broadcastAnswerTimeout(String pin, String playerId, String displayName, String clueId);
}
