package com.jeopardy.domain;

import java.util.Set;

public record GameSettings(int maxPlayers, int answerTimeSeconds, boolean soundEnabled) {
    public static final int MIN_PLAYERS = 2;
    public static final int MAX_PLAYERS = 20;
    public static final int DEFAULT_MAX_PLAYERS = 10;

    public static final Set<Integer> ALLOWED_ANSWER_TIMES = Set.of(5, 10, 15);
    public static final int MIN_ANSWER_TIME_SECONDS = 5;
    public static final int MAX_ANSWER_TIME_SECONDS = 15;
    public static final int DEFAULT_ANSWER_TIME_SECONDS = 10;
    public static final boolean DEFAULT_SOUND_ENABLED = true;
}
