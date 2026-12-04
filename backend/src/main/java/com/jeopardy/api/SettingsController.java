package com.jeopardy.api;

import com.jeopardy.domain.GameSettings;
import com.jeopardy.service.SettingsService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/settings")
public class SettingsController {

    public record UpdateSettingsRequest(
            @NotNull @Min(GameSettings.MIN_PLAYERS) @Max(GameSettings.MAX_PLAYERS) Integer maxPlayers,
            @NotNull @Min(GameSettings.MIN_ANSWER_TIME_SECONDS) @Max(GameSettings.MAX_ANSWER_TIME_SECONDS) Integer answerTimeSeconds,
            Boolean soundEnabled
    ) {}

    private final SettingsService settingsService;

    public SettingsController(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    @GetMapping
    public GameSettings getSettings() {
        return settingsService.getSettings();
    }

    @PutMapping
    public GameSettings updateSettings(@Valid @RequestBody UpdateSettingsRequest request) {
        boolean soundEnabled = request.soundEnabled() != null
                ? request.soundEnabled()
                : GameSettings.DEFAULT_SOUND_ENABLED;
        return settingsService.updateSettings(request.maxPlayers(), request.answerTimeSeconds(), soundEnabled);
    }
}
