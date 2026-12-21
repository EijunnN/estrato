# Estrato game server: one Bun process serves the client, the models, /api and the WebSocket on :3000.
# Build: docker build -t estrato .   Run: docker compose up -d (see docker-compose.yml and README → Desplegar).
ARG BUN_VERSION=1.5

FROM oven/bun:${BUN_VERSION}-slim AS build
WORKDIR /app
COPY package.json bun.lock tsconfig.json ./
# Every dependency, types included: --aot type-checks the program before it compiles it.
RUN bun install --frozen-lockfile
COPY src ./src
# Compile the server for the target CPU (Bun 1.5 AOT). It cannot cross-compile,
# so it is built here, on the platform that runs it.
RUN bun build --compile --aot src/server/index.ts --outfile /app/estrato

COPY tools/web ./tools/web
COPY assets ./assets
RUN bun tools/web/build.ts

FROM oven/bun:${BUN_VERSION}-slim
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    ESTRATO_WEB=/app/site \
    TRUST_PROXY=1 \
    ESTRATO_DB=/app/data/estrato.sqlite
COPY --from=build /app/estrato ./estrato
COPY --from=build /app/dist/site ./site
# Models are read from disk at run time, relative to the working directory.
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
CMD ["./estrato"]
