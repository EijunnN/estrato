# Estrato game server: one Bun process serves the client, the models, /api and the WebSocket on :3000.
# Build: docker build -t estrato .   Run: docker compose up -d (see docker-compose.yml and README → Desplegar).
ARG BUN_VERSION=1.4

FROM oven/bun:${BUN_VERSION}-slim AS deps
WORKDIR /app
COPY package.json bun.lock ./
# Runtime dependencies only (three, postprocessing, fonts): the client is bundled by Bun at startup.
RUN bun install --frozen-lockfile --production

FROM oven/bun:${BUN_VERSION}-slim
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    TRUST_PROXY=1 \
    ESTRATO_DB=/app/data/estrato.sqlite
COPY --from=deps /app/node_modules ./node_modules
COPY package.json bun.lock tsconfig.json ./
COPY src ./src
COPY assets ./assets
# Saved rooms and player reports live here: mount a volume so they survive new images.
RUN mkdir -p /app/data && chown -R bun:bun /app/data
USER bun
VOLUME ["/app/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:3000/api/rooms').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# SIGTERM (docker stop) saves every room before exiting (src/server/index.ts).
STOPSIGNAL SIGTERM
CMD ["bun", "src/server/index.ts"]
