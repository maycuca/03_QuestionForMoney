# 04 — Plan de Tareas (Checklist SDD)

## Fase 1 — Especificaciones (`/specs`)
- [x] `T-01` Redactar `specs/00-constitution.md` (principios SDD, TV-first y stack).
- [x] `T-02` Redactar `specs/01-jeopardy-mvp-spec.md` (`RF-00`, `RF-00B`, `RF-01` a `RF-10`, `RNF-01` a `RNF-04`, `CA-01` a `CA-07`).
- [x] `T-03` Redactar `specs/02-domain-and-data.md` (máquina de estados, temporizador y esquema SQLite con `app_settings`).
- [x] `T-04` Redactar `specs/03-api-and-realtime.md` (contratos REST de Settings/Boards/Rooms y eventos WebSocket).
- [x] `T-05` Redactar `specs/04-tasks.md` (este checklist).

## Fase 2 — Backend Java 27 + Spring Boot 4.2 + SQLite (`/backend`)
- [x] `T-06` Inicializar proyecto Maven (`pom.xml` con Spring Boot 4.2.0, Java 27, `sqlite-jdbc` 3.54.1.0) y Maven Wrapper (`mvnw`).
- [x] `T-07` Configurar SQLite (`application.yml`, `schema.sql` con `app_settings` + `rooms` + `players`, WAL mode) y tablero semilla `default-board.json` (`RF-00B`, `RF-10`).
- [x] `T-08` Implementar modelo de dominio y `GameEngine` con cupo `maxPlayers`, `answerDeadlineEpochMs`, rebote y timeout (`RF-02`, `RF-04` a `RF-09`).
- [x] `T-09` Implementar repositorios `JdbcClient` (`SettingsRepository`, `BoardRepository`, `RoomRepository`) y `BoardSeeder` (`RF-00B`, `RF-10`).
- [x] `T-10` Implementar `SettingsService` y `RoomService` con lock por sala, temporizador automático (`ScheduledExecutorService`) y persistencia write-through (`RF-00B`, `RF-01` a `RF-09`, `RNF-03`).
- [x] `T-11` Implementar API REST (`SettingsController`, `BoardController`, `RoomController`, `ApiExceptionHandler`).
- [x] `T-12` Implementar `GameWebSocketHandler` con sesiones autenticadas, eventos `BUZZ_WON`/`ANSWER_TIMEOUT` y proyección por rol (`RNF-02`).
- [x] `T-13` Escribir y ejecutar pruebas backend (`SettingsPersistenceTest`, `GameEngineTest`, `RoomServiceAndPersistenceTest`, `GameWebSocketIntegrationTest`).

## Fase 3 — Frontend React 19 + TypeScript + Vite + Tailwind v4 (`/frontend`)
- [x] `T-14` Inicializar proyecto Vite 8 + React 19.3 + TypeScript 7 + Tailwind CSS v4 + Vitest 5.
- [x] `T-15` Implementar tipos estrictos (`src/types/game.ts`), cliente REST (`src/services/api.ts`) y cliente WebSocket con reconexión (`src/services/wsClient.ts`).
- [x] `T-16` Implementar hook `useGameRoom` con persistencia de sesión en `sessionStorage` (`RF-03`).
- [x] `T-17` Implementar Pantalla de Inicio TV (`HomePage`) con botones **Comenzar** y **Ajustes**, panel **`SettingsModal`** (solo Número de jugadores y Tiempo de respuesta) y pantalla **`JoinPage`** (`/join`) (`RF-00`, `RF-00B`, `RF-01`, `RF-02`).
- [x] `T-18` Implementar vista Presentador TV (`HostRoomPage`: lobby con PIN y cupo `X / maxPlayers`, tablero 5×5, pista con respuesta privada, buzzer, `CountdownTimer`, evaluación, rebote, ajuste de puntaje y podio) (`RF-04` a `RF-09`).
- [x] `T-19` Implementar vista Jugador (`PlayerRoomPage`: lobby, tablero lectura, `CountdownTimer`, buzzer gigante en tiempo real, marcador y podio) (`RF-02`, `RF-06`, `RNF-04`).
- [x] `T-20` Escribir y ejecutar pruebas frontend (`typecheck`, Vitest, `vite build`).

## Fase 4 — Cierre y Verificación
- [x] `T-21` Crear `README.md` raíz con instrucciones claras.
- [x] `T-22` Verificar pruebas integradas end-to-end (WebSocket real, SQLite, timer automático y build de producción).
- [x] `T-23` Actualizar este checklist y generar artefacto `walkthrough.md`.

## Iteración 1.1 — Código QR para Unir Jugadores (`RF-02B`, `CA-08`)
- [x] `T-24` Actualizar `/specs` con `RF-02B`, `CA-08` y endpoint `GET /api/v1/network`.
- [x] `T-25` Implementar `NetworkController` en backend y prueba automatizada.
- [x] `T-26` Instalar `qrcode.react`, crear `JoinQrCard`, integrarlo en `HostRoomPage` (lobby + modal rápido) y mejorar `JoinPage` con autofoco al llegar por QR.
- [x] `T-27` Ejecutar tests backend/frontend, build y actualizar servidores en vivo.

## Iteración 1.2 — 2 Entidades (`Host` y `Player`), Lobby TV con 2 QR y 2 Códigos
- [x] `T-28` Actualizar `/specs` (`01`, `02`, `03`, `04`) para el modelo `DISPLAY` (TV) + entidad `Host` (máx. 1) + entidad `Player` (máx. `maxPlayers`) con `hostPin` y `pin` independientes.
- [x] `T-29` Actualizar backend: tabla `hosts`, columnas `host_pin`/`display_token` en `rooms`, entidad `Host`, `ActorRole.DISPLAY`, endpoint `POST /api/v1/rooms/{hostPin}/join-host` y proyección anti-trampa en `DISPLAY`.
- [x] `T-30` Actualizar frontend: pantalla TV `/tv/:pin` con lobby de 2 QR (Presentador + Jugadores) y escenario solo lectura, `/join/host` para el Presentador, y `/host/:pin` como control privado desde el que el Presentador inicia la partida.
- [x] `T-31` Actualizar pruebas backend/frontend, reiniciar SQLite dev + servidores en vivo y verificar todo end-to-end.

## Iteración 1.3 — Reconexión Resiliente del Presentador (`RF-03`, `CA-08`)
- [x] `T-32` Actualizar `/specs` con reglas de reconexión del Presentador (`reconnectToken`, `disconnectedAt`, rescate QR en TV).
- [x] `T-33` Implementar soporte de `disconnectedAt` y reconexión en `Host`, `GameEngine`, `RoomRepository`, `RoomService` y `RoomController` + pruebas.
- [x] `T-34` Persistir sesión de Presentador en `localStorage`, auto-restaurar en `HostRoomPage`, agregar botón de rescate en `HomePage` y aviso + modal QR de reconexión en `TvRoomPage`.
- [x] `T-35` Ejecutar pruebas completas, build y reiniciar backend en vivo.

## Iteración 1.4 — Sonidos del Juego (`soundEnabled`) y Optimización Móvil para Presentador y Jugadores
- [x] `T-36` Actualizar `/specs` con ajuste `soundEnabled` (defecto `true`), efectos de sonido y diseño móvil-first.
- [x] `T-37` Agregar `sound_enabled` en SQLite (`app_settings` y `rooms`), `GameSettings`, `SettingsController`, `RoomSnapshot` y pruebas backend.
- [x] `T-38` Crear motor de sonidos Web Audio (`src/utils/sound.ts`), control de sonido en `SettingsModal` e integración en `useGameRoom` y `CountdownTimer`.
- [x] `T-39` Optimizar vistas móviles (`GameBoard`, `HostRoomPage`, `PlayerRoomPage`, `BuzzerButton`, `Scoreboard`, `JoinPage`, `HostJoinPage`) y ejecutar pruebas + build + reinicio en vivo.

## Iteración 1.5 — Banco de 25 Categorías × 20 Preguntas (500), Respuestas Directas y Selección Aleatoria
- [x] `T-40` Actualizar `/specs` con el banco de 25 categorías × 20 preguntas, respuestas directas y generación aleatoria por sala.
- [x] `T-41` Crear los 5 archivos JSON del banco (`25 categorías × 20 preguntas = 500 preguntas`, 4 por nivel `$1/$3/$5/$10/$15`, respuestas directas).
- [x] `T-42` Implementar tablas `question_bank_categories` y `question_bank_clues` en SQLite, `QuestionBankRepository`, carga en `BoardSeeder` y generación aleatoria del tablero 5×5 en `RoomService`.
- [x] `T-43` Agregar pruebas automatizadas de integridad del banco (25 categorías, 500 preguntas, respuestas directas, aleatoriedad) y reiniciar backend en vivo.

## Fase 2 — Despliegue Unificado AWS (`/questionsForMoney`) y Documentación GitHub
- [x] `T-44` Actualizar `/specs` con contexto `/questionsForMoney` y despliegue empaquetado.
- [x] `T-45` Configurar `server.servlet.context-path=/questionsForMoney` + `SpaForwardController` en backend y `base: '/questionsForMoney/'` + `basePath.ts` en frontend.
- [x] `T-46` Crear `build-all.sh`, `Dockerfile`, `docker-compose.yml`, `deploy/nginx-aws.conf` y `.gitignore` raíz; compilar JAR único y verificar en vivo.
- [x] `T-47` Capturar pantallas reales (TV y móvil) en `docs/screenshots/` y crear `README.md` completo para GitHub.
