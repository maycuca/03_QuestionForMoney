package com.jeopardy.domain;

import java.time.Instant;

public class Player {

    private final String id;
    private final String roomPin;
    private final String displayName;
    private final String token;
    private int score;
    private boolean connected;
    private final Instant joinedAt;

    public Player(
            String id,
            String roomPin,
            String displayName,
            String token,
            int score,
            boolean connected,
            Instant joinedAt
    ) {
        this.id = id;
        this.roomPin = roomPin;
        this.displayName = displayName;
        this.token = token;
        this.score = score;
        this.connected = connected;
        this.joinedAt = joinedAt;
    }

    public String getId() {
        return id;
    }

    public String getRoomPin() {
        return roomPin;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getToken() {
        return token;
    }

    public int getScore() {
        return score;
    }

    public void addScore(int delta) {
        this.score += delta;
    }

    public boolean isConnected() {
        return connected;
    }

    public void setConnected(boolean connected) {
        this.connected = connected;
    }

    public Instant getJoinedAt() {
        return joinedAt;
    }
}
