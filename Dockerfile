# Etapa 1: Compilar Frontend React 19 + Vite bajo /questionsForMoney/
FROM node:24-alpine AS frontend-builder
WORKDIR /app/frontend
ARG APP_CONTEXT_PATH=/questionsForMoney
ENV VITE_BASE_PATH=${APP_CONTEXT_PATH}/

COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# Etapa 2: Empaquetar Backend Spring Boot 4.2 + Java 27 con el Frontend embebido
FROM ibm-semeru-runtimes:open-27-jdk-jammy AS backend-builder
WORKDIR /app/backend

COPY backend/mvnw ./
COPY backend/.mvn ./.mvn
COPY backend/pom.xml ./
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B

COPY backend/src ./src
COPY --from=frontend-builder /app/frontend/dist ./src/main/resources/static
RUN ./mvnw package -DskipTests -B

# Etapa 3: Imagen ligera de ejecución con volumen persistente SQLite
FROM ibm-semeru-runtimes:open-27-jre-jammy AS runtime
WORKDIR /app

ENV PORT=8081
ENV APP_CONTEXT_PATH=/questionsForMoney
ENV SQLITE_URL=jdbc:sqlite:/app/data/jeopardy.db?busy_timeout=5000

RUN mkdir -p /app/data
COPY --from=backend-builder /app/backend/target/jeopardy-backend-0.0.1-SNAPSHOT.jar /app/app.jar

VOLUME ["/app/data"]
EXPOSE 8081

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
