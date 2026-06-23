# «МЫ» — супер-апп (Telegram Mini App)
# Многоэтапная сборка: фронт → один образ с API
# Деплой: Koyeb, Render, Railway, Fly.io — любая платформа с поддержкой Docker

# --- Этап 1: сборка фронта (Vite + React) ---
FROM node:24-alpine AS build-web
WORKDIR /build
COPY apps/web/package*.json apps/web/
RUN cd apps/web && npm ci --no-audit --no-fund
COPY apps/web/ apps/web/
RUN cd apps/web && npm run build

# --- Этап 2: продакшен-образ (только API + собранный фронт) ---
FROM node:24-alpine
WORKDIR /app

# Зависимости API (только production)
COPY apps/api/package*.json ./
RUN npm ci --production --no-audit --no-fund

# Исходники API
COPY apps/api/src/ ./src/

# Собранный фронт (из этапа 1)
COPY --from=build-web /build/apps/web/dist ./web/dist/

# Переменные окружения:
# PORT        — предоставляется платформой (Koyeb/Render/Fly)
# JWT_SECRET  — задай в дашборде платформы (по умолчанию dev-secret-change-me)
# BOT_TOKEN   — токен бота от @BotFather
ENV NODE_ENV=production

EXPOSE 3000

CMD ["node", "--no-warnings", "src/server.js"]
