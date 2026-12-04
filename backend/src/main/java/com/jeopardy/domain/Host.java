package com.jeopardy.domain;

import java.time.Instant;

public class Host {

    private final String id;
    private final String roomPin;
    private String displayName;
    private final String token;
    private boolean connected;
    private final Instant joinedAt;
    private Instant disconnectedAt;

    public Host(
            String id,
            String roomPin,
            String displayName,
            String token,
            boolean connected,
            Instant joinedAt,
            Instant disconnectedAt
    ) {
        this.id = id;
        this.roomPin = roomPin;
        this.displayName = displayName;
        this.token = token;
        this.connected = connected;
        this.joinedAt = joinedAt;
        this.disconnectedAt = disconnectedAt;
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

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getToken() {
        return token;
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

    public Instant getDisconnectedAt() {
        return disconnectedAt;
    }

    public void setDisconnectedAt(Instant disconnectedAt) {
        this.disconnectedAt = disconnectedAt;
    }
}
