package com.jeopardy.repository;

import com.jeopardy.domain.GameSettings;
import java.time.Instant;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class SettingsRepository {

    private final JdbcClient jdbcClient;

    public SettingsRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public GameSettings getSettings() {
        return jdbcClient.sql("SELECT max_players, answer_time_seconds, sound_enabled FROM app_settings WHERE id = 1")
                .query((rs, rowNum) -> new GameSettings(
                        rs.getInt("max_players"),
                        rs.getInt("answer_time_seconds"),
                        rs.getInt("sound_enabled") != 0
                ))
                .optional()
                .orElse(new GameSettings(
                        GameSettings.DEFAULT_MAX_PLAYERS,
                        GameSettings.DEFAULT_ANSWER_TIME_SECONDS,
                        GameSettings.DEFAULT_SOUND_ENABLED
                ));
    }

    public GameSettings updateSettings(GameSettings settings, Instant now) {
        jdbcClient.sql("""
                INSERT INTO app_settings (id, max_players, answer_time_seconds, sound_enabled, updated_at)
                VALUES (1, :maxPlayers, :answerTimeSeconds, :soundEnabled, :updatedAt)
                ON CONFLICT(id) DO UPDATE SET
                    max_players = excluded.max_players,
                    answer_time_seconds = excluded.answer_time_seconds,
                    sound_enabled = excluded.sound_enabled,
                    updated_at = excluded.updated_at
                """)
                .param("maxPlayers", settings.maxPlayers())
                .param("answerTimeSeconds", settings.answerTimeSeconds())
                .param("soundEnabled", settings.soundEnabled() ? 1 : 0)
                .param("updatedAt", now.toString())
                .update();
        return settings;
    }
}
