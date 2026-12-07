# syntax=docker/dockerfile:1

# ---------- 1) Build do frontend (React + Vite + Tailwind) ----------
FROM node:24-bookworm-slim AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

# ---------- 2) Dependências de produção do backend ----------
# better-sqlite3 é nativo: usa o binário pré-compilado ou compila com as ferramentas abaixo.
FROM node:24-bookworm-slim AS deps
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# ---------- 3) Imagem final ----------
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production \
    TZ=America/Campo_Grande \
    APP_TZ=America/Campo_Grande \
    PORT=3005 \
    DATA_DIR=/app/data \
    PUBLIC_DIR=/app/public
RUN apt-get update \
 && apt-get install -y --no-install-recommends tzdata \
 && ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY server/package.json ./
COPY server/src ./src
COPY --from=web /web/dist ./public
RUN mkdir -p /app/data
EXPOSE 3005
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3005/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/index.js"]
