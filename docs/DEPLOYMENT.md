# Deployment

One Bun process serves the client, the models, `/api` and the WebSocket. Put HTTPS in front of it and mount a volume for the saves.

**With Docker (recommended).** The `Dockerfile` compiles the server with Bun 1.5 (`bun build --compile --aot`) and bundles the client separately (`bun run build:web`) and starts that executable in production; saved rooms and reports live in the `estrato-data` volume (`/app/data`), so they survive every new image, and `docker compose stop` saves all rooms before exiting. The container only listens on `127.0.0.1:3000` of the VPS: HTTPS goes in front of it.

```bash
git clone https://github.com/EijunnN/estrato.git /opt/estrato && cd /opt/estrato
# If the VPS already has Caddy or nginx: just the game, and the host's proxy points to 127.0.0.1:3000 (deploy/Caddyfile or deploy/nginx.conf).
docker compose up -d --build
# If there is nothing in front: the game and a Caddy in the same compose (ports 80/443, automatic certificate).
DOMAIN=play.example.com docker compose --profile caddy up -d --build
# Update: pull the changes and rebuild (the volume with the rooms is kept).
git pull && docker compose up -d --build
docker compose logs -f estrato
```

**What players see during a deploy.** `docker compose up -d --build` stops the old container with `SIGTERM`, and the
server says goodbye on its own: it saves all rooms, stops accepting connections, answers `503` on `/api/health` and
`/api/rooms`, tells each player in their language that a new version is coming in, and closes their connection as a restart
(code `1012`); 250 ms later it exits. Each player's game shows a calm notice (“a new version is being deployed,
your progress is saved”), polls `/api/health` every few seconds and, when the **new**
server answers (its `boot` differs from the one the game was running on), reloads the page in the same room: it downloads the
updated game and the player appears where they were. A normal network drop and a session opened on another
device behave as before, and local mode does not query any server.

Optional advance warning: a few seconds before deploying, `SIGUSR2` announces in every room that an
update is coming (it opens no endpoint; the seconds it states are `ESTRATO_DEPLOY_WARN_SECS`, 30 by default).

```bash
docker compose kill -s USR2 estrato && sleep 30 && git pull && docker compose up -d --build
```

**Production web assets.** Run `bun run build:web` on each release before restarting the service. Docker and `bun start` do this automatically. Keep `dist/site` and the executable from the same revision. Set `ESTRATO_WEB` to that directory. The proxy should pass through Content-Encoding, Vary and Cache-Control. Revalidate the HTML on each visit and keep versioned files under `/web/` for a year. Development and Studio still use original assets.

`bun run bench:web` totals the generated response bodies at each stage using gzip or Brotli. The initial figure covers a fresh multiplayer room. Background prefetch, API traffic and the on-device simulation are separate. Browser User Timing marks include `estrato:menu`, `estrato:engine`, `estrato:world`, `estrato:play`, `estrato:models`, `estrato:joined` and `estrato:frame`. Inspect `performance.getEntriesByType("measure")` for click-to-join and click-to-frame timings.

**Without Docker.** A single Bun process serves the client, the models, `/api` and the WebSocket; an HTTPS proxy goes in front. `deploy/` contains the systemd unit (`estrato.service`: `NODE_ENV=production`, listens on `127.0.0.1:3000`, `TRUST_PROXY=1`, database at `/opt/estrato/data/estrato.sqlite`) and the site for Caddy (`Caddyfile`) or nginx (`nginx.conf`, with the WebSocket headers). On Cloudflare, the subdomain is an A record pointing to the VPS IP (proxied or not; WebSockets get through either way).

```bash
git clone https://github.com/EijunnN/estrato.git /opt/estrato && cd /opt/estrato && bun install --production && bun run build:web
sudo cp deploy/estrato.service /etc/systemd/system/ && sudo systemctl enable --now estrato
```

## Player reports

The **Report** button (main menu and pause) opens a form (Bug, Idea or Other, 10 to 2000 characters) that goes to `POST /api/report` and is stored in the `reports` table of the same SQLite database, with the player's name, the room and the context (position, time of day, quality, screen, browser and language). Each address can send 5 every 10 min and 20 per day, and the server accepts 300 per hour in total; the IP is not stored. The address is the one the proxy in front reports (`TRUST_PROXY=1`: the last `X-Forwarded-For` entry). Set `TRUST_PROXY=cloudflare` only if Cloudflare proxies the domain and nothing else can reach the server; then `CF-Connecting-IP` is used. They are read directly from the database:

```bash
sqlite3 /opt/estrato/data/estrato.sqlite "SELECT id, datetime(created_at/1000,'unixepoch'), kind, room, player, message FROM reports WHERE status = 'new' ORDER BY id DESC"
sqlite3 /opt/estrato/data/estrato.sqlite "UPDATE reports SET status = 'read' WHERE id <= 42"
```

With Docker, the database is inside the volume: query it from the container (sqlite3 is not needed) or copy it out.

```bash
docker compose exec estrato bun -e 'import { Database } from "bun:sqlite"; const db = new Database(process.env.ESTRATO_DB); console.table(db.query("SELECT id, datetime(created_at/1000,'"'"'unixepoch'"'"') AS fecha, kind, room, player, message FROM reports WHERE status = '"'"'new'"'"' ORDER BY id DESC").all())'
docker compose cp estrato:/app/data/estrato.sqlite ./estrato-copia.sqlite
```
