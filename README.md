# 🎮 PREGUNTAS POR DINERO — 8-Bit Arcade en Vivo

![Java 27](https://img.shields.io/badge/Java-27-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot 4.2](https://img.shields.io/badge/Spring_Boot-4.2.0-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![React 19](https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=14082b)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-WAL_Mode-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![Spec-Driven](https://img.shields.io/badge/Metodología-Spec--Driven-FF2E93?style=for-the-badge)

**Preguntas Por Dinero** es un juego de trivia multijugador en tiempo real con estética **arcade 8-bit festiva** y efectos de sonido **chiptune**, diseñado para jugarse en grupo usando una **TV o proyector** como pantalla principal y los **celulares** como controles del Presentador y buzzers de los Jugadores.

Desarrollado bajo la modalidad **Spec-Driven Development (SDD)** con todas las especificaciones funcionales, de dominio y contratos en [`/specs`](./specs).

![Pantalla de Inicio TV — Preguntas Por Dinero](docs/screenshots/01-inicio-tv.png)

---

## ✨ Características Principales

- **📺 Arquitectura de 3 Vistas / 2 Entidades**:
  - **Pantalla TV (`DISPLAY`)**: pantalla pública de solo lectura (nunca muestra respuestas antes de resolverse la pregunta).
  - **Presentador (`HOST`, máximo 1)**: escanea el **QR dorado**, toma el control desde su celular, ve las **respuestas correctas en privado**, inicia la partida, abre el buzzer, evalúa respuestas y puede **reconectarse** sin perder la partida si cierra la pantalla por error.
  - **Jugadores (`PLAYER`, de 2 hasta 20 configurables)**: escanean el **QR cian** y compiten con un **buzzer en tiempo real** con arbitraje atómico en servidor y rebote automático.
- **💵 Premios en Pesos**: tablero 5×5 con montos de **`$1 peso`, `$3 pesos`, `$5 pesos`, `$10 pesos` y `$15 pesos`** y ajuste manual de `±$1 peso`.
- **🎲 Banco Aleatorio de 500 Preguntas en SQLite**: **25 categorías × 20 preguntas** con respuestas directas. Cada nueva partida sortea **5 categorías distintas y 25 preguntas al azar** (4 por nivel en cada categoría).
- **⏱️ Temporizador Automático Sincronizado**: configurable en **`5s`, `10s` (default) o `15s`**. Al llegar a `0s`, el servidor aplica tiempo agotado automáticamente y habilita rebote al resto de jugadores.
- **🔊 Efectos de Sonido Chiptune 8-bit**: sintetizados con Web Audio API (sin archivos externos ni latencia) y controlables desde **Ajustes (ON/OFF)**.
- **☁️ Listo para AWS en 1 solo proceso**: contexto base `/questionsForMoney`, JAR único con el frontend embebido, `Dockerfile`, `docker-compose.yml` y configuración de Nginx con soporte WebSocket.

---

## 📸 Pantallas de la Aplicación

### 1. Panel de Ajustes (persistido en SQLite)
Configura el cupo máximo de jugadores (`2`–`20`, default `10`), el tiempo de respuesta (`5s`, `10s`, `15s`, default `10s`) y los efectos de sonido (`ON`/`OFF`).

![Panel de Ajustes 8-bit](docs/screenshots/02-ajustes.png)

### 2. Lobby TV con Doble Código QR (Presentador + Jugadores)
Dos códigos y dos QR independientes con detección automática de IP de red local/servidor para escanear directo desde celulares.

![Lobby TV con dos códigos QR](docs/screenshots/03-lobby-tv-qr.png)

### 3. Tablero TV 5×5 Aleatorio en Pesos
Cada partida genera 5 categorías nuevas al azar con premios de `$1`, `$3`, `$5`, `$10` y `$15` pesos y marcador en vivo.

![Tablero 5x5 8-bit en TV](docs/screenshots/04-tablero-tv.png)

### 4. Experiencia Móvil (Presentador y Jugador)

<table>
  <tr>
    <th width="50%">📱 Presentador (Control Privado)</th>
    <th width="50%">📱 Jugador (Buzzer en Vivo)</th>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/screenshots/05-presentador-movil.png" alt="Pantalla móvil del Presentador" width="340" />
      <br />
      <em>Ve la respuesta correcta en privado, controla el buzzer y evalúa respuestas con botones ergonómicos.</em>
    </td>
    <td align="center">
      <img src="docs/screenshots/06-jugador-buzzer-movil.png" alt="Pantalla móvil del Jugador con Buzzer" width="340" />
      <br />
      <em>Observa su dinero acumulado, la pregunta en vivo y presiona el botón ¡BUZZER! en tiempo real.</em>
    </td>
  </tr>
</table>

---

## 🏗️ Arquitectura

```mermaid
flowchart LR
    subgraph Dispositivos["Dispositivos en Vivo (React 19 + Tailwind v4)"]
        TV["Pantalla TV\n/questionsForMoney/tv/:pin\n(Rol DISPLAY — solo lectura)"]
        Host["Celular Presentador (Máx 1)\n/questionsForMoney/host/:pin\n(Rol HOST — respuesta privada)"]
        Players["Celulares Jugadores (2..20)\n/questionsForMoney/play/:pin\n(Rol PLAYER — Buzzer)"]
    end

    subgraph Backend["JAR Único Spring Boot 4.2 + Java 27 (/questionsForMoney)"]
        Static["SPA Embebida + SpaForwardController"]
        REST["REST API (/api/v1)"]
        WS["WebSockets Nativos (/ws/rooms/{pin})"]
        Engine["GameEngine + RoomService\n(Locks por sala + Timer automático)"]
        Bank["QuestionBankRepository\n(25 categorías × 20 preguntas)"]
    end

    DB[("SQLite WAL\n/app/data/jeopardy.db")]

    TV <-->|"REST + WS"| WS
    Host <-->|"REST + WS"| WS
    Players <-->|"REST + WS"| WS
    TV --> REST
    Host --> REST
    Players --> REST
    REST --> Engine
    WS --> Engine
    Engine --> Bank
    Engine --> DB
    Bank --> DB
```

---

## 🧠 Banco de 500 Preguntas (25 Categorías × 20 Preguntas)

Al arrancar por primera vez, el backend siembra automáticamente 500 preguntas con respuestas directas desde [`backend/src/main/resources/data/question-bank/`](./backend/src/main/resources/data/question-bank):

| Archivo | Categorías incluidas (20 preguntas c/u) |
| :--- | :--- |
| `01-historia-y-mundo.json` | Historia de México · Historia Mundial · Capitales del Mundo · Geografía Mundial · Cultura Mexicana |
| `02-entretenimiento.json` | Cine · Música · Videojuegos · Series de Televisión · Caricaturas y Animación |
| `03-deportes.json` | Fútbol Internacional · Fútbol Mexicano · Mundiales de Fútbol · Deportes (Otros) · Anime y Manga |
| `04-ciencia-y-conocimiento.json` | Ciencia y Tecnología · Espacio y Astronomía · Naturaleza y Animales · Inventos y Descubrimientos · Redes Sociales e Internet |
| `05-cultura-popular.json` | Superhéroes y Cómics · Gastronomía y Comida · Literatura y Libros · Arte y Pintura · Mitología y Leyendas |

---

## ☁️ Despliegue en AWS (`/questionsForMoney`)

La aplicación sirve el frontend compilado, la API REST y los WebSockets desde **un solo proceso** bajo el contexto **`/questionsForMoney`**.

### Requisitos en tu instancia AWS (EC2 / Lightsail)
- Abrir en el **Security Group** de AWS el puerto **`8081`** (acceso directo `http://<IP-AWS>:8081/questionsForMoney/`) y/o el puerto **`80`** si usas Nginx (`http://<IP-AWS>/questionsForMoney/`).

### Opción A — Docker Compose (Recomendada en 1 comando)
```bash
git clone https://github.com/maycuca/03_QuestionForMoney.git
cd 03_QuestionForMoney
docker compose up -d --build
```
- URL directa: **`http://<IP-PUBLICA-AWS>:8081/questionsForMoney/`**
- La base de datos SQLite persiste automáticamente en `./data/jeopardy.db`.
- Ver logs: `docker compose logs -f`

### Opción B — JAR Único sin Docker (Java 27 + Node 24)
```bash
./build-all.sh
java -jar backend/target/jeopardy-backend-0.0.1-SNAPSHOT.jar
```
Variables de entorno opcionales:
- `PORT` (default `8081`)
- `APP_CONTEXT_PATH` (default `/questionsForMoney`)
- `SQLITE_URL` (default `jdbc:sqlite:./data/jeopardy.db?busy_timeout=5000`)

### Opción C — Exponer en puerto 80 (`http://<IP-AWS>/questionsForMoney/`) con Nginx
Incluye soporte completo de WebSockets (`Upgrade` / `Connection`). Copia [`deploy/nginx-aws.conf`](./deploy/nginx-aws.conf) en tu instancia AWS:
```bash
sudo cp deploy/nginx-aws.conf /etc/nginx/sites-available/preguntas-por-dinero
sudo ln -sf /etc/nginx/sites-available/preguntas-por-dinero /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```
Luego abre **`http://<IP-PUBLICA-AWS>/questionsForMoney/`**. Los códigos QR generarán automáticamente enlaces apuntando a tu IP pública de AWS bajo `/questionsForMoney/...`.

---

## 💻 Desarrollo Local

### Modo Desarrollo (hot reload en 2 terminales)
```bash
# Terminal 1 — Backend (puerto 8081, contexto /questionsForMoney)
cd backend
./mvnw spring-boot:run

# Terminal 2 — Frontend Vite (puerto 5173, proxy a 8081)
cd frontend
npm install
npm run dev
```
Abre: `http://localhost:5173/questionsForMoney/`

### Pruebas Automatizadas
```bash
# Backend (15 pruebas: motor, concurrencia buzzer, timer, reconexión Host, SQLite, 500 preguntas, WebSockets)
cd backend && ./mvnw test

# Frontend (typecheck estricto, Vitest y build de producción)
cd frontend && npm run typecheck && npm test && npm run build
```

---

## 📄 Especificaciones SDD (`/specs`)

- [`specs/00-constitution.md`](./specs/00-constitution.md) — Principios de ingeniería SDD y stack.
- [`specs/01-jeopardy-mvp-spec.md`](./specs/01-jeopardy-mvp-spec.md) — Requisitos funcionales, no funcionales y criterios de aceptación.
- [`specs/02-domain-and-data.md`](./specs/02-domain-and-data.md) — Entidades (`Host`, `Player`), máquina de estados y esquema SQLite.
- [`specs/03-api-and-realtime.md`](./specs/03-api-and-realtime.md) — Contratos REST y WebSocket bajo `/questionsForMoney`.
- [`specs/04-tasks.md`](./specs/04-tasks.md) — Checklist completo de tareas por iteración y fase.
