package com.jeopardy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.jeopardy.domain.GameException;
import com.jeopardy.domain.GameSettings;
import com.jeopardy.service.SettingsService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class SettingsPersistenceTest {

    @Autowired
    private SettingsService settingsService;

    @Test
    void persistsUpdatedSettingsIncludingSoundInSqliteAndValidatesBounds() {
        GameSettings updated = settingsService.updateSettings(20, 15, false);
        assertThat(updated.maxPlayers()).isEqualTo(20);
        assertThat(updated.answerTimeSeconds()).isEqualTo(15);
        assertThat(updated.soundEnabled()).isFalse();

        GameSettings reloaded = settingsService.getSettings();
        assertThat(reloaded.maxPlayers()).isEqualTo(20);
        assertThat(reloaded.answerTimeSeconds()).isEqualTo(15);
        assertThat(reloaded.soundEnabled()).isFalse();

        assertThatThrownBy(() -> settingsService.updateSettings(1, 10, true))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("VALIDATION_ERROR");

        assertThatThrownBy(() -> settingsService.updateSettings(21, 10, true))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("VALIDATION_ERROR");

        assertThatThrownBy(() -> settingsService.updateSettings(10, 12, true))
                .isInstanceOf(GameException.class)
                .extracting("code")
                .isEqualTo("VALIDATION_ERROR");

        settingsService.updateSettings(
                GameSettings.DEFAULT_MAX_PLAYERS,
                GameSettings.DEFAULT_ANSWER_TIME_SECONDS,
                GameSettings.DEFAULT_SOUND_ENABLED
        );
    }
}
