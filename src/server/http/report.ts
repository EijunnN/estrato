import { type Locale, withLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import { sanitizeRoom } from "../../shared/util/math";
import type { ReportInput, ReportStore } from "../persist/ReportStore";
import { requestLang } from "./lang";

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
  if (!raw || typeof raw !== "object") return t("files.badReport");
  const r = raw as Record<string, unknown>;
  const kind = typeof r.kind === "string" && KINDS.has(r.kind) ? (r.kind as ReportInput["kind"]) : null;
  if (!kind) return t("files.pickKind");
  const message = typeof r.message === "string" ? r.message.trim() : "";
  if (message.length < REPORT.MIN) return t("files.tooShort", { min: REPORT.MIN });
  if (message.length > REPORT.MAX) return t("files.tooLong", { max: REPORT.MAX });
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

/** An error body written in the language of the request (`?lang=`). */
const fail = (lang: Locale, status: number, error: () => string) =>
  Response.json({ error: withLocale(lang, error) }, { status });

/**
 * POST /api/report: the Reportar button. `ip` is who sent it (the proxy's X-Forwarded-For when TRUST_PROXY=1,
 * else the socket's address); it is only used for the rate limit and is not stored.
 */
export function reportHandler(store: ReportStore | null, limiter = new RateLimiter(REPORT.PER_IP, REPORT.WINDOW_MS)) {
  return async (req: Request, ip: string): Promise<Response> => {
    const lang = requestLang(req);
    if (!store) return fail(lang, 503, () => t("files.reportsDown"));
    if (Number(req.headers.get("content-length") ?? 0) > REPORT.BODY)
      return fail(lang, 413, () => t("files.reportBig"));
    const text = await req.text();
    if (text.length > REPORT.BODY) return fail(lang, 413, () => t("files.reportBig"));
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return fail(lang, 400, () => t("files.badReport"));
    }
    const report = withLocale(lang, () => parseReport(body));
    if (typeof report === "string") return fail(lang, 400, () => report);
    if (store.countSince(Date.now() - 3_600_000) >= REPORT.PER_HOUR || !limiter.take(ip))
      return fail(lang, 429, () => t("files.tooMany"));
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
