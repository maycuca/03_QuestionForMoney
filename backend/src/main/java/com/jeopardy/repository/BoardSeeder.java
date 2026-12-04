package com.jeopardy.repository;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Component
public class BoardSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BoardSeeder.class);

    private final JdbcClient jdbcClient;
    private final QuestionBankRepository questionBankRepository;
    private final ObjectMapper objectMapper;

    public BoardSeeder(
            JdbcClient jdbcClient,
            QuestionBankRepository questionBankRepository,
            ObjectMapper objectMapper
    ) {
        this.jdbcClient = jdbcClient;
        this.questionBankRepository = questionBankRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        try {
            jdbcClient.sql("PRAGMA journal_mode = WAL").query(String.class).optional();
            jdbcClient.sql("PRAGMA foreign_keys = ON").update();
        } catch (Exception ex) {
            log.warn("No se pudieron aplicar PRAGMAs iniciales de SQLite: {}", ex.getMessage());
        }

        // Migraciones seguras para bases SQLite existentes
        try {
            jdbcClient.sql("ALTER TABLE hosts ADD COLUMN disconnected_at TEXT").update();
        } catch (Exception ignored) {
        }
        try {
            jdbcClient.sql("ALTER TABLE app_settings ADD COLUMN sound_enabled INTEGER NOT NULL DEFAULT 1").update();
        } catch (Exception ignored) {
        }
        try {
            jdbcClient.sql("ALTER TABLE rooms ADD COLUMN sound_enabled INTEGER NOT NULL DEFAULT 1").update();
        } catch (Exception ignored) {
        }

        if (questionBankRepository.countCategories() < 25 || questionBankRepository.countClues() < 500) {
            PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();
            Resource[] resources = resolver.getResources("classpath*:data/question-bank/*.json");
            List<QuestionBankRepository.BankCategory> allCategories = new ArrayList<>();
            for (Resource resource : resources) {
                try (InputStream is = resource.getInputStream()) {
                    List<QuestionBankRepository.BankCategory> batch = objectMapper.readValue(
                            is,
                            new TypeReference<List<QuestionBankRepository.BankCategory>>() {}
                    );
                    allCategories.addAll(batch);
                }
            }
            questionBankRepository.saveCategories(allCategories);
            log.info(
                    "Banco de preguntas cargado en SQLite: {} categorías y {} preguntas.",
                    questionBankRepository.countCategories(),
                    questionBankRepository.countClues()
            );
        }
    }
}
