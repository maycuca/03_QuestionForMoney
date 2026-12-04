package com.jeopardy.service;

import com.jeopardy.domain.GameException;
import com.jeopardy.domain.GameSettings;
import com.jeopardy.repository.SettingsRepository;
import java.time.Instant;
import org.springframework.stereotype.Service;

@Service
public class SettingsService {

    private final SettingsRepository settingsRepository;

    public SettingsService(SettingsRepository settingsRepository) {
        this.settingsRepository = settingsRepository;
    }

    public GameSettings getSettings() {
        return settingsRepository.getSettings();
    }

    public GameSettings updateSettings(int maxPlayers, int answerTimeSeconds, boolean soundEnabled) {
        if (maxPlayers < GameSettings.MIN_PLAYERS || maxPlayers > GameSettings.MAX_PLAYERS) {
            throw GameException.badRequest(
                    "VALIDATION_ERROR",
                    "El número de jugadores debe estar entre "
                            + GameSettings.MIN_PLAYERS + " y " + GameSettings.MAX_PLAYERS + "."
            );
        }
        if (!GameSettings.ALLOWED_ANSWER_TIMES.contains(answerTimeSeconds)) {
            throw GameException.badRequest(
                    "VALIDATION_ERROR",
                    "El tiempo de respuesta solo puede ser 5, 10 o 15 segundos."
            );
        }
        return settingsRepository.updateSettings(
                new GameSettings(maxPlayers, answerTimeSeconds, soundEnabled),
                Instant.now()
        );
    }
}
