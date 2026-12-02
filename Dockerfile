# Єдиний образ для розгортання (етап 12): сервер Express роздає і REST API, і зібраний клієнт React.
# Один сервіс і один домен — без CORS і без окремого nginx. Використовується Render (render.yaml)
# і конфігурацією для власного сервера (docker-compose.prod.yml).
# Для локальної розробки й тестів лишається docker-compose.yml (окремі контейнери сервера й клієнта).

# 1. Збірка клієнта
FROM node:22-alpine AS client
WORKDIR /client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# 2. Збірка сервера (клієнт Prisma генерується під час npm ci і компілюється разом із кодом)
FROM node:22-alpine AS server
WORKDIR /app
RUN apk add --no-cache openssl
COPY server/package*.json server/prisma.config.ts ./
COPY server/prisma ./prisma
RUN npm ci
COPY server/tsconfig*.json ./
COPY server/src ./src
RUN npm run build

# 3. Робочий образ: лише залежності виконання, скомпільований сервер і статичні файли клієнта
FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache openssl
ENV NODE_ENV=production STATIC_DIR=/app/public CHECKPOINT_DISABLE=1 PRISMA_HIDE_UPDATE_MESSAGE=1
COPY server/package*.json server/prisma.config.ts ./
COPY server/prisma ./prisma
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=server /app/dist ./dist
COPY --from=client /client/dist ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s CMD wget -qO- http://127.0.0.1:${PORT:-3000}/api/health || exit 1
# Перед стартом застосовуються міграції бази; exec — щоб сигнал зупинки (SIGTERM) отримав сам Node.js
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/index.js"]
