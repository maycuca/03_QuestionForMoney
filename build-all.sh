#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONTEXT_PATH="${APP_CONTEXT_PATH:-/questionsForMoney}"
VITE_BASE="${CONTEXT_PATH%/}/"

echo "============================================================"
echo "  PREGUNTAS POR DINERO — Build Unificado (Frontend + Backend)"
echo "  Context Path: ${CONTEXT_PATH}"
echo "============================================================"

echo ""
echo "[1/3] Compilando Frontend (React 19 + Vite) con base=${VITE_BASE}..."
cd "${ROOT_DIR}/frontend"
npm ci --no-audit --no-fund
VITE_BASE_PATH="${VITE_BASE}" npm run build

echo ""
echo "[2/3] Copiando assets compilados a backend/src/main/resources/static..."
rm -rf "${ROOT_DIR}/backend/src/main/resources/static"
mkdir -p "${ROOT_DIR}/backend/src/main/resources/static"
cp -R "${ROOT_DIR}/frontend/dist/." "${ROOT_DIR}/backend/src/main/resources/static/"

echo ""
echo "[3/3] Empaquetando Backend Spring Boot 4.2 (JAR único)..."
cd "${ROOT_DIR}/backend"
./mvnw clean package

JAR_PATH="${ROOT_DIR}/backend/target/jeopardy-backend-0.0.1-SNAPSHOT.jar"
echo ""
echo "============================================================"
echo "  ¡Build completado con éxito!"
echo "  Ejecuta en cualquier servidor / AWS con:"
echo "  java -jar ${JAR_PATH}"
echo "  URL: http://<TU-IP>:8081${CONTEXT_PATH}/"
echo "============================================================"
