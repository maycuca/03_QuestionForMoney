# 03 — Contratos REST y Tiempo Real (WebSocket)

> **Contexto base de despliegue**: Todas las rutas HTTP, WebSocket y vistas SPA se sirven bajo el prefijo configurable `APP_CONTEXT_PATH` (por defecto **`/questionsForMoney`**), permitiendo desplegar en AWS como `http://<ip>:8081/questionsForMoney/` o detrás de Nginx en `http://<ip>/questionsForMoney/`.

## 1. API REST (`<context-path>/api/v1`)

### 1.1 Ajustes globales
- `GET /api/v1/settings` → `{ "maxPlayers": 10, "answerTimeSeconds": 10, "soundEnabled": true }`
- `PUT /api/v1/settings` → valida `maxPlayers` (`2..20`), `answerTimeSeconds` (`5`, `10` o `15`) y `soundEnabled` (`boolean`), persiste en SQLite.

### 1.2 Tableros y Red local
- `GET /api/v1/boards` → lista de tableros disponibles.
- `GET /api/v1/network` → `{ "lanIp": "192.168.x.x" | null }` para construir URLs escaneables en los códigos QR.

### 1.3 Crear sala desde la Pantalla TV ("Comenzar")
- **Endpoint**: `POST /api/v1/rooms`
- **Request** (opcional): `{ "boardId": "classic-es-v1" }`
- **Respuesta `201 Created`**:
```json
{
  "pin": "M7R2X8",
  "hostPin": "H4K9P2",
  "role": "DISPLAY",
  "participantId": "DISPLAY",
  "token": "uuid-display-token",
  "room": { "...RoomSnapshot (vista DISPLAY)..." }
}
```

### 1.4 Unirse o reconectar como Presentador (máximo 1)
- **Endpoint**: `POST /api/v1/rooms/{hostPin}/join-host`
- **Request**: `{ "displayName": "Ana", "reconnectToken": "optional-saved-token" }`
- **Comportamiento**:
  - Si aún no hay Presentador en la sala → crea la entidad `Host` y devuelve `201 Created`.
  - Si ya existe Presentador pero `reconnectToken` coincide **o** el Presentador se desconectó (`connected == false && disconnectedAt != null`) → reconecta devolviendo la sesión activa del `Host` (`201 Created` con el estado actual de la sala).
  - Si el Presentador está activo y no coincide `reconnectToken` → devuelve `409 HOST_ALREADY_JOINED`.
- **Respuesta `201 Created`**:
```json
{
  "pin": "M7R2X8",
  "hostPin": "H4K9P2",
  "role": "HOST",
  "participantId": "uuid-host-id",
  "token": "uuid-host-token",
  "room": { "...RoomSnapshot (vista HOST)..." }
}
```
- **Errores**:
  - `404 ROOM_NOT_FOUND` (si `hostPin` no existe; si corresponde a un código de jugadores informa que debe usar el código de Presentador).
  - `409 HOST_ALREADY_JOINED` (ya existe 1 presentador registrado en la sala).
  - `409 ROOM_FINISHED` (la partida ya terminó).

### 1.5 Unirse como Jugador (máximo `maxPlayers`)
- **Endpoint**: `POST /api/v1/rooms/{pin}/join`
- **Request**: `{ "displayName": "Carlos" }` (2..24 caracteres)
- **Respuesta `201 Created`**:
```json
{
  "pin": "M7R2X8",
  "hostPin": null,
  "role": "PLAYER",
  "participantId": "uuid-player-id",
  "token": "uuid-player-token",
  "room": { "...RoomSnapshot (vista PLAYER)..." }
}
```
- **Errores**: `404 ROOM_NOT_FOUND`, `409 DUPLICATE_NAME`, `409 ROOM_FULL`, `409 ROOM_FINISHED`.

### 1.6 Snapshot actual (Reconexión)
- **Endpoint**: `GET /api/v1/rooms/{pin}`
- **Header**: `X-Participant-Token: <token>` (acepta `displayToken`, `host.token` o `player.token`).

---

## 2. Protocolo WebSocket (`/ws/rooms/{pin}?token={token}`)

- Autentica sesiones `DISPLAY`, `HOST` o `PLAYER` mediante `token`.
- Al conectar/desconectar `HOST` o `PLAYER`, actualiza `connected` en la entidad correspondiente (`hosts` o `players`) y difunde `ROOM_SNAPSHOT`.
- Comandos Cliente → Servidor:
  - `HOST`: `START_GAME`, `SELECT_CLUE`, `OPEN_BUZZER`, `JUDGE_ANSWER`, `CLOSE_CLUE`, `RETURN_TO_BOARD`, `ADJUST_SCORE`, `END_GAME`.
  - `PLAYER`: `BUZZ`.
  - `DISPLAY`: solo lectura (cualquier comando devuelve `ERROR` `FORBIDDEN`).

### Estructura de `RoomSnapshot`

```json
{
  "pin": "M7R2X8",
  "hostPin": "H4K9P2",
  "status": "LOBBY",
  "viewerRole": "DISPLAY",
  "viewerParticipantId": "DISPLAY",
  "host": {
    "id": "host-uuid",
    "displayName": "Ana",
    "connected": true
  },
  "maxPlayers": 4,
  "answerTimeSeconds": 20,
  "serverTimeEpochMs": 1733328000000,
  "lastEventNote": null,
  "board": { "...BoardView..." },
  "players": [
    { "id": "p-1", "displayName": "Carlos", "score": 0, "connected": true }
  ],
  "activeClue": null,
  "remainingClues": 25
}
```

> **Reglas de proyección (`RNF-02`)**:
> - `hostPin` es `null` cuando `viewerRole == "PLAYER"`.
> - `activeClue.correctAnswer` solo contiene texto si `viewerRole == "HOST"` **o** `status == "CLUE_RESOLVED"`. Para `DISPLAY` (TV) y `PLAYER` es `null` mientras la pista esté abierta.
