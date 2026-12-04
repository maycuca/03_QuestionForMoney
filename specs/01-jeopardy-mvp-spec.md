# 01 — Especificación Funcional: Preguntas Por Dinero (MVP — 8-Bit TV + 2 Entidades)

## 1. Visión General

**Preguntas Por Dinero** es un juego multijugador festivo con estética **arcade 8-bit** pensado para proyectarse en una **TV** (`DISPLAY`), con **dos entidades de participantes independientes**: **Presentador (`Host`, máximo 1)** y **Jugadores (`Player`, máximo configurable hasta 20)**. Al pulsar **Comenzar** en la TV se abre el **Lobby TV** con **dos códigos y dos códigos QR separados**: uno exclusivo para el Presentador y otro para los Jugadores.

## 2. Actores y Pantalla TV

| Rol técnico | Entidad / Pantalla | Límite por sala | Responsabilidades |
| :--- | :--- | :--- | :--- |
| **`DISPLAY`** | Pantalla Principal / TV (`/tv/:pin`) | Pantalla pública | Muestra pantalla de inicio (**Comenzar** / **Ajustes**), proyecta el **Lobby TV con los 2 códigos QR** (Presentador y Jugadores) y durante la partida muestra el tablero 5×5, pistas, cuenta regresiva, marcador y podio. Solo lectura: **nunca** muestra `correctAnswer` antes de `CLUE_RESOLVED`. |
| **`HOST`** | Entidad **Presentador** (`/join/host` → `/host/:pin`) | **Exactamente 1** | Escanea el **QR de Presentador** (o ingresa el código `hostPin` + su nombre). **Es el único que puede iniciar la partida** desde su dispositivo, seleccionar casillas, ver la respuesta correcta en privado, abrir el buzzer, evaluar respuestas, ajustar el dinero y finalizar la partida. |
| **`PLAYER`** | Entidad **Jugador** (`/join` → `/play/:pin`) | **Hasta `maxPlayers`** (2..8) | Escanea el **QR de Jugadores** (o ingresa el código `pin` + su apodo). Observa el tablero, cuenta regresiva y presiona el buzzer en tiempo real. Nunca recibe `correctAnswer` antes de `CLUE_RESOLVED`. |

## 3. Requisitos Funcionales

### RF-00: Pantalla de Inicio TV
- En `/` se presenta una portada panorámica limpia diseñada exclusivamente para TV con el título del juego, resumen de ajustes actuales y únicamente dos botones principales: **Comenzar** y **Ajustes** (sin pie de página ni botones manuales de acceso, ya que Presentador y Jugadores ingresan mediante los códigos QR proyectados en el Lobby TV).

### RF-00B: Panel de Ajustes (Fase 1)
- Habilita exclusivamente tres parámetros persistidos en SQLite:
  1. **Número de jugadores (`maxPlayers`)**: entero entre `2` y `20` (defecto `10`).
  2. **Tiempo de respuesta (`answerTimeSeconds`)**: únicamente 3 opciones: `5s`, `10s` o `15s` (defecto `10s`).
  3. **Sonido (`soundEnabled`)**: booleano para activar o silenciar los efectos de sonido del juego (defecto `true` — activado).

### RF-01: Creación de sala y Lobby TV con 2 Códigos y 2 QR
- Al pulsar **Comenzar** en la TV, se crea una sala en estado `LOBBY` heredando `maxPlayers` y `answerTimeSeconds` de `app_settings`.
- Se generan **dos códigos distintos de 6 caracteres**:
  - `hostPin`: código exclusivo del Presentador (nunca se envía a sesiones `PLAYER`).
  - `pin`: código para los Jugadores.
- Se genera un `displayToken` para que la TV (`/tv/:pin`) reciba actualizaciones en vivo como `DISPLAY`.
- El **Lobby TV** muestra lado a lado:
  1. **QR y código del Presentador** (`/join/host?code=<hostPin>`), con indicador `0 / 1` o `1 / 1` y el nombre del Presentador cuando se conecta.
  2. **QR y código de los Jugadores** (`/join?pin=<pin>`), con contador `X / maxPlayers` y la lista en vivo.
- Ambos QR resuelven automáticamente la IP LAN del equipo (`GET /api/v1/network`) cuando la TV se abre en `localhost`.

### RF-02: Unión del Presentador (máximo 1)
- El Presentador se une vía `POST /api/v1/rooms/{hostPin}/join-host` con su nombre (2..24 caracteres).
- Validaciones: sala existente (`404 ROOM_NOT_FOUND`), no finalizada (`409 ROOM_FINISHED`), y **sin presentador ya asignado** (`409 HOST_ALREADY_JOINED`).
- Se crea la entidad `Host` en SQLite (`hosts`) con su `token` y se difunde `ROOM_SNAPSHOT` a la TV y jugadores.

### RF-02B: Unión de Jugadores (máximo `maxPlayers`)
- Un Jugador se une vía `POST /api/v1/rooms/{pin}/join` con su apodo (2..24 caracteres).
- Validaciones: sala existente (`404 ROOM_NOT_FOUND`), no finalizada (`409 ROOM_FINISHED`), cupo disponible `players.size() < maxPlayers` (`409 ROOM_FULL`) y apodo único (`409 DUPLICATE_NAME`).

### RF-03: Reconexión sin pérdida de sesión (Presentador y Jugadores)
- `DISPLAY` y `PLAYER` conservan sus credenciales en `sessionStorage`; el **`HOST` (Presentador)** las conserva además en `localStorage` para sobrevivir al cierre accidental de la pestaña o del navegador.
- Si el Presentador se desconecta (cierra pantalla/navegador o pierde conexión), el servidor marca `host.connected = false` y registra `disconnectedAt`:
  - Desde el mismo navegador puede retomar automáticamente la sala o pulsar **"Retomar control de sala"** desde `/`.
  - Escaneando nuevamente el **QR de Presentador** o ingresando `hostPin`, el servidor permite reconectar al Presentador mientras esté desconectado (o si envía su `reconnectToken` válido), recuperando el estado exacto de la partida sin perder puntajes ni pistas.
  - Si otro usuario intenta entrar con `hostPin` mientras el Presentador actual está conectado activamente (sin `reconnectToken`), sigue devolviendo `409 HOST_ALREADY_JOINED`.
- Si el Presentador se desconecta en medio de una partida activa, la **Pantalla TV (`/tv/:pin`)** muestra un aviso visible con acceso inmediato al **QR de reconexión del Presentador**.

### RF-04: Inicio de partida exclusivo del Presentador
- **Solo el Presentador (`HOST`)** puede enviar `START_GAME` desde su dispositivo cuando la sala está en `LOBBY`, existe un `Host` registrado y al menos **1 jugador**.
- La pantalla TV (`DISPLAY`) no puede enviar comandos de juego (`403 FORBIDDEN`).

### RF-05 a RF-10: Ciclo de Juego, Dinero en Pesos, Banco Aleatorio de 500 Preguntas y SQLite
- **Banco de preguntas en SQLite**: 25 categorías de conocimiento general y cultura popular (incluyendo Historia de México, Historia Mundial, Capitales del Mundo, Cine, Música, Videojuegos, Fútbol Internacional, Fútbol Mexicano, Mundiales de Fútbol y 16 categorías complementarias), con **20 preguntas por categoría (500 en total)** repartidas en 4 preguntas por nivel (`$1`, `$3`, `$5`, `$10`, `$15` pesos).
- **Respuestas directas**: todas las respuestas son directas (no en formato de pregunta tipo *"¿Qué es...?"*).
- **Aleatoriedad por partida**: cada vez que se crea una nueva sala, el servidor selecciona **5 categorías al azar** de las 25 disponibles y, para cada categoría, selecciona al azar **1 pregunta por cada nivel (`$1`, `$3`, `$5`, `$10`, `$15`)**, persistiendo ese tablero específico en SQLite para la sala.
- Selección de casilla (`CLUE_REVEALED`), apertura de buzzer (`BUZZER_OPEN`), arbitraje atómico del buzzer (`PLAYER_ANSWERING`) con cuenta regresiva sincronizada (`answerTimeSeconds`), evaluación **Correcta / Incorrecta** y **tiempo agotado automático** con rebote (sumando o restando el monto en pesos), cierre manual (`CLOSE_CLUE`), retorno al tablero (`RETURN_TO_BOARD`), ajuste manual de dinero en pasos de `$1 peso` (`ADJUST_SCORE`), cierre anticipado (`END_GAME` → podio final en pesos) y persistencia completa en SQLite (`backend/data/jeopardy.db`).

## 4. Requisitos No Funcionales

- **RNF-01 (Latencia)**: Arbitraje del buzzer < 100 ms en red local.
- **RNF-02 (Privacidad anti-trampa)**: `activeClue.correctAnswer` solo se envía a `HOST` mientras la pista no está resuelta. Tanto `PLAYER` como `DISPLAY` (la TV pública) reciben `correctAnswer = null` hasta `CLUE_RESOLVED`. Además, `hostPin` nunca se expone a `PLAYER`.
- **RNF-03 (Unicidad y concurrencia)**: Solo 1 `Host` por sala (garantizado por lock + restricción `UNIQUE(room_pin)` en SQLite) y arbitraje atómico de buzzer.
- **RNF-04 (Usabilidad TV + Móvil)**: Lobby TV y escenario optimizados para lectura a distancia en TV; pantallas del **Presentador** y de los **Jugadores** diseñadas *mobile-first* para teléfonos (sin scroll horizontal en el tablero móvil, botones ergonómicos de ancho completo, prevención de zoom por doble toque en el buzzer).
- **RNF-05 (Efectos de sonido)**: Sonidos sintetizados vía Web Audio API sin latencia de red para inicio de partida, pista revelada, apertura de buzzer, buzzer ganado, últimos 3 segundos del reloj, respuesta correcta, incorrecta, tiempo agotado y fin de partida; respetan `soundEnabled` configurado en Ajustes.

## 5. Criterios de Aceptación (Given / When / Then)

- **CA-01 (Lobby TV con 2 QR y 2 códigos)**: *Dado* que se pulsa **Comenzar** en `/`, *entonces* la TV navega a `/tv/:pin` y muestra dos códigos distintos (`hostPin` y `pin`) con sus respectivos códigos QR (`/join/host?code=<hostPin>` y `/join?pin=<pin>`).
- **CA-02 (Presentador único)**: *Dado* una sala donde ya se unió un Presentador con `hostPin`, *cuando* una segunda persona intenta unirse con el mismo `hostPin`, *entonces* recibe `409 HOST_ALREADY_JOINED`.
- **CA-03 (Límite de jugadores)**: *Dado* una sala con `maxPlayers = 2` y 2 jugadores unidos, *cuando* un tercero intenta unirse con `pin`, *entonces* recibe `409 ROOM_FULL`.
- **CA-04 (Privacidad en TV y Jugadores)**: *Dado* una pista en `CLUE_REVEALED`, *cuando* se difunde `ROOM_SNAPSHOT`, *entonces* `HOST` recibe `correctAnswer`, mientras que tanto `DISPLAY` (TV) como `PLAYER` reciben `correctAnswer = null`.
- **CA-05 (Solo el Presentador inicia)**: *Dado* que `DISPLAY` o `PLAYER` intenta enviar `START_GAME`, *entonces* es rechazado con `FORBIDDEN`; cuando el `HOST` lo envía con al menos 1 jugador, la sala pasa a `BOARD_SELECTION`.
- **CA-06 (Buzzer concurrente y timeout automático)**: 10 hilos compitiendo producen exactamente 1 ganador; al vencer `answerTimeSeconds` el servidor resta puntos y rebota automáticamente.
- **CA-07 (Persistencia SQLite)**: Ajustes (`app_settings`), salas (`rooms`), entidad `Host` (`hosts`), entidad `Player` (`players`) y casillas (`room_clue_states`) se rehidratan íntegros tras limpiar la caché.
- **CA-08 (Reconexión del Presentador)**: *Dado* una partida en curso cuyo Presentador cerró su pantalla (`host.connected == false` y `disconnectedAt != null`), *cuando* el Presentador escanea el QR dorado o envía `POST /api/v1/rooms/{hostPin}/join-host`, *entonces* recupera el control de la sala en su estado actual sin perder pistas ni puntajes; mientras que si está conectado activamente, un tercero sin `reconnectToken` recibe `409 HOST_ALREADY_JOINED`.
