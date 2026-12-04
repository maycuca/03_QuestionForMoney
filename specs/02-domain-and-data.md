# 02 — Modelo de Dominio, Máquina de Estados y Esquema SQLite

## 1. Modelo de Dominio (2 Entidades + Pantalla TV)

- **`GameSettings`**: Configuración global (`maxPlayers` [2..20, defecto 10], `answerTimeSeconds` ∈ `{5, 10, 15}`, defecto 10, `soundEnabled` booleano, defecto `true`).
- **`Board` / `Category` / `Clue`**: Plantilla de preguntas.
- **`Room`**: Sala con dos códigos de acceso (`pin` para jugadores, `hostPin` para presentador), `displayToken` (para la TV), `maxPlayers`, `answerTimeSeconds`, estado y estado temporal de la pista activa.
- **`Host` (Entidad 1 — Presentador)**: Relación `0..1` por sala (`id`, `roomPin`, `displayName`, `token`, `connected`, `joinedAt`).
- **`Player` (Entidad 2 — Jugador)**: Relación `0..maxPlayers` por sala (`id`, `roomPin`, `displayName`, `token`, `score`, `connected`, `joinedAt`).
- **`RoomClueState`**: Progreso por casilla (`roomPin`, `clueId`, `answered`, `winnerPlayerId`).

### Enumeraciones
- **`ActorRole`**: `DISPLAY` (TV), `HOST` (Presentador), `PLAYER` (Jugador)
- **`RoomStatus`**: `LOBBY`, `BOARD_SELECTION`, `CLUE_REVEALED`, `BUZZER_OPEN`, `PLAYER_ANSWERING`, `CLUE_RESOLVED`, `FINISHED`

## 2. Reglas de Autorización por Rol

| Comando / Acción | `DISPLAY` (TV) | `HOST` (Presentador) | `PLAYER` (Jugador) |
| :--- | :---: | :---: | :---: |
| Crear sala ("Comenzar") | Sí | — | — |
| Unirse con `hostPin` | — | Sí (máx. 1) | — |
| Unirse con `pin` | — | — | Sí (máx. `maxPlayers`) |
| `START_GAME` | No | **Sí** | No |
| `SELECT_CLUE`, `OPEN_BUZZER`, `JUDGE_ANSWER`, `CLOSE_CLUE`, `RETURN_TO_BOARD`, `ADJUST_SCORE`, `END_GAME` | No | **Sí** | No |
| `BUZZ` | No | No | **Sí** |
| Ver `correctAnswer` antes de `CLUE_RESOLVED` | **No** | **Sí** | **No** |
| Ver `hostPin` en snapshot | **Sí** | **Sí** | **No** |

## 3. Esquema SQLite (`backend/src/main/resources/schema.sql`)

```sql
CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    max_players INTEGER NOT NULL DEFAULT 4,
    answer_time_seconds INTEGER NOT NULL DEFAULT 20,
    updated_at TEXT NOT NULL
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
```
