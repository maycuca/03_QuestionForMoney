# 00 — Constitución del Proyecto (Spec-Driven Development)

## 1. Propósito

Este repositorio desarrolla una aplicación multijugador en tiempo real tipo **Jeopardy** con dos actores principales: **Presentador en pantalla principal / TV (`HOST`)** y **Jugadores en sus dispositivos (`PLAYER`)**.

El proyecto sigue la modalidad **Spec-Driven Development (SDD documental ligero)**: toda funcionalidad, regla de dominio, esquema de persistencia y contrato de comunicación se define primero en `/specs` antes de escribir o modificar código.

## 2. Principios de Ingeniería

1. **Especificación primero**: Ningún endpoint REST, evento WebSocket, tabla SQLite ni regla de juego puede existir sin estar documentado y trazado en `/specs`.
2. **Experiencia TV-First para el Presentador**: La pantalla inicial y la sala del Presentador se diseñan priorizando legibilidad a distancia en televisores/proyectores (16:9, tipografía grande, alto contraste, foco visible para teclado/control remoto).
3. **Autoridad del servidor**: El backend Java es la única fuente de verdad del estado de cada sala, de los ajustes globales, del arbitraje del buzzer, del temporizador de respuesta y del cálculo de puntajes. El cliente React solo envía intenciones (comandos) y renderiza snapshots enviados por el servidor.
4. **Privacidad de respuestas (anti-trampa)**: El campo `correctAnswer` de una pista activa **nunca** se incluye en los mensajes enviados a sesiones con rol `PLAYER` mientras la pista no esté en estado `CLUE_RESOLVED`.
5. **Concurrencia determinista**: El arbitraje del buzzer, el temporizador de respuesta y todas las transiciones de una sala se ejecutan bajo un lock dedicado por sala (`pin`) para garantizar consistencia absoluta.
6. **Persistencia simple y confiable**: Los ajustes globales, tableros, salas, jugadores, estado de casillas y puntajes se persisten en **SQLite** (modo `WAL`, claves foráneas activas) con SQL explícito (`schema.sql` + `JdbcClient`) para evitar fricciones de ORM y sobrevivir reinicios del servidor.
7. **Trazabilidad**: Cada prueba automatizada y tarea de implementación hace referencia explícita a los identificadores de requisito (`RF-xx`, `RNF-xx`) definidos en `01-jeopardy-mvp-spec.md`.

## 3. Stack Tecnológico Aprobado

| Capa | Tecnología | Versión objetivo |
| :--- | :--- | :--- |
| Backend Runtime | Java (OpenJDK / IBM Semeru) | **Java 27** |
| Backend Framework | Spring Boot (Maven Wrapper `mvnw`) | **4.2.0** (Spring Framework 7, Jackson 3) |
| Tiempo real | Spring WebSocket nativo (`TextWebSocketHandler`) | Incluido en Spring Boot 4.2.0 |
| Base de datos | SQLite (`org.xerial:sqlite-jdbc`) + Spring `JdbcClient` | **3.54.1.0** |
| Frontend | React + TypeScript estricto | **React 19** |
| Build Frontend | Vite | **Última estable** |
| Estilos | Tailwind CSS (`@tailwindcss/vite`) | **v4** |

## 4. Estructura del Monorepo

```text
/
├── specs/          # Fuente de verdad funcional, dominio, datos, contratos y tareas
├── backend/        # Servicio Java 27 + Spring Boot 4.2 + SQLite
├── frontend/       # Aplicación SPA React 19 + TypeScript + Vite + Tailwind v4
└── README.md       # Guía de ejecución y flujo de trabajo
```

## 5. Flujo de Cambio (SDD)

1. Actualizar o agregar requisito en `specs/01-*.md`, dominio/datos en `specs/02-*.md` y contratos en `specs/03-*.md`.
2. Desglosar la tarea en `specs/04-tasks.md`.
3. Implementar en `backend/` y/o `frontend/`.
4. Verificar mediante pruebas automatizadas y actualizar el estado en `specs/04-tasks.md`.
