import { sanitizeRoom } from "../../shared/util/math";
import type { ReportInput, ReportStore } from "../persist/ReportStore";

/** Limits of POST /api/report. */
export const REPORT = {
  MIN: 10,
  MAX: 2000,
  /** Largest request body accepted (bytes). */
  BODY: 8192,
  /** Per address: this many reports per window. */
  PER_IP: 5,
  WINDOW_MS: 10 * 60_000,
  /** Whole server: at most this many per hour, whoever sends them. */
  PER_HOUR: 300,
} as const;

const KINDS = new Set<string>(["bug", "idea", "other"]);
const CONTEXT_KEYS = ["x", "y", "z", "day", "quality", "screen", "ua", "lang", "url", "build"] as const;

/** A report from the request body, or why it is refused (shown to the player as it is). */
export function parseReport(raw: unknown): ReportInput | string {
  if (!raw || typeof raw !== "object") return "Reporte inválido.";
  const r = raw as Record<string, unknown>;
  const kind = typeof r.kind === "string" && KINDS.has(r.kind) ? (r.kind as ReportInput["kind"]) : null;
  if (!kind) return "Elige un tipo de reporte.";
  const message = typeof r.message === "string" ? r.message.trim() : "";
  if (message.length < REPORT.MIN) return `Escribe al menos ${REPORT.MIN} caracteres.`;
  if (message.length > REPORT.MAX) return `Máximo ${REPORT.MAX} caracteres.`;
  const player = (typeof r.player === "string" ? r.player.trim().slice(0, 20) : "") || "Anónimo";
  const room = sanitizeRoom(typeof r.room === "string" ? r.room : null);
  const context: Record<string, string | number> = {};
  const c = r.context && typeof r.context === "object" ? (r.context as Record<string, unknown>) : {};
  for (const k of CONTEXT_KEYS) {
    const v = c[k];
    if (typeof v === "number" && Number.isFinite(v)) context[k] = Math.round(v * 100) / 100;
    else if (typeof v === "string" && v) context[k] = v.slice(0, 240);
  }
  return { kind, message, player, room, context };
}

/** Sliding-window counter per key (an address), kept in memory. */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  /** Count one hit for `key`; false if it is over the limit (that hit is not counted). */
  take(key: string, now = Date.now()): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 5000)
      for (const [k, v] of this.hits) if (v.every((t) => now - t >= this.windowMs)) this.hits.delete(k);
    return true;
  }
}

const fail = (status: number, error: string) => Response.json({ error }, { status });

/**
 * POST /api/report: the Reportar button. `ip` is who sent it (the proxy's X-Forwarded-For when TRUST_PROXY=1,
 * else the socket's address); it is only used for the rate limit and is not stored.
 */
export function reportHandler(store: ReportStore | null, limiter = new RateLimiter(REPORT.PER_IP, REPORT.WINDOW_MS)) {
  return async (req: Request, ip: string): Promise<Response> => {
    if (!store) return fail(503, "Los reportes no están disponibles ahora.");
    if (Number(req.headers.get("content-length") ?? 0) > REPORT.BODY)
      return fail(413, "El reporte es demasiado largo.");
    const text = await req.text();
    if (text.length > REPORT.BODY) return fail(413, "El reporte es demasiado largo.");
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return fail(400, "Reporte inválido.");
    }
    const report = parseReport(body);
    if (typeof report === "string") return fail(400, report);
    if (store.countSince(Date.now() - 3_600_000) >= REPORT.PER_HOUR || !limiter.take(ip))
      return fail(429, "Has enviado muchos reportes seguidos; inténtalo en unos minutos.");
    return Response.json({ id: store.add(report) }, { status: 201 });
  };
}

/**
 * Who sent a request: behind a reverse proxy (TRUST_PROXY=1) Cloudflare's CF-Connecting-IP or else the first
 * X-Forwarded-For address; otherwise the socket's.
 */
export function clientIp(req: Request, socketIp: string | undefined, trustProxy = process.env.TRUST_PROXY === "1") {
  const h = req.headers;
  const fwd = trustProxy ? (h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0])?.trim() : undefined;
  return fwd || socketIp || "unknown";
}
