PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    max_players INTEGER NOT NULL DEFAULT 10,
    answer_time_seconds INTEGER NOT NULL DEFAULT 10,
    sound_enabled INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO app_settings (id, max_players, answer_time_seconds, updated_at)
VALUES (1, 10, 10, '2026-01-01T00:00:00Z');

CREATE TABLE IF NOT EXISTS question_bank_categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS question_bank_clues (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL,
    points INTEGER NOT NULL,
    question_text TEXT NOT NULL,
    answer_text TEXT NOT NULL,
    FOREIGN KEY (category_id) REFERENCES question_bank_categories(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS boards (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    board_id TEXT NOT NULL,
    name TEXT NOT NULL,
    position INTEGER NOT NULL,
    FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS clues (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL,
    points INTEGER NOT NULL,
    question_text TEXT NOT NULL,
    answer_text TEXT NOT NULL,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rooms (
    pin TEXT PRIMARY KEY,
    host_pin TEXT NOT NULL UNIQUE,
    display_token TEXT NOT NULL,
    board_id TEXT NOT NULL,
    max_players INTEGER NOT NULL,
    answer_time_seconds INTEGER NOT NULL,
    sound_enabled INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL,
    active_clue_id TEXT,
    active_buzzer_player_id TEXT,
    answer_deadline_epoch_ms INTEGER,
    attempted_player_ids_json TEXT NOT NULL DEFAULT '[]',
    last_event_note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (board_id) REFERENCES boards(id)
);

CREATE TABLE IF NOT EXISTS hosts (
    id TEXT PRIMARY KEY,
    room_pin TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    token TEXT NOT NULL,
    connected INTEGER NOT NULL DEFAULT 0,
    joined_at TEXT NOT NULL,
    disconnected_at TEXT,
    FOREIGN KEY (room_pin) REFERENCES rooms(pin) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    room_pin TEXT NOT NULL,
    display_name TEXT NOT NULL,
    token TEXT NOT NULL,
    score INTEGER NOT NULL DEFAULT 0,
    connected INTEGER NOT NULL DEFAULT 0,
    joined_at TEXT NOT NULL,
    FOREIGN KEY (room_pin) REFERENCES rooms(pin) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_players_room_name
    ON players (room_pin, lower(display_name));

CREATE TABLE IF NOT EXISTS room_clue_states (
    room_pin TEXT NOT NULL,
    clue_id TEXT NOT NULL,
    answered INTEGER NOT NULL DEFAULT 0,
    winner_player_id TEXT,
    PRIMARY KEY (room_pin, clue_id),
    FOREIGN KEY (room_pin) REFERENCES rooms(pin) ON DELETE CASCADE,
    FOREIGN KEY (clue_id) REFERENCES clues(id)
);
