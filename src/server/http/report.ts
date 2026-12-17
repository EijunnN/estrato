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
  /** Per address, over a whole day: someone patient cannot drip reports in all day long. */
  PER_DAY: 20,
  DAY_MS: 24 * 3_600_000,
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
 * POST /api/report: the Reportar button. `ip` is who sent it (see `clientIp`); it is only used for the rate
 * limits (a few per `WINDOW_MS`, and `PER_DAY` over a day) and is not stored.
 */
export function reportHandler(
  store: ReportStore | null,
  limiter = new RateLimiter(REPORT.PER_IP, REPORT.WINDOW_MS),
  daily = new RateLimiter(REPORT.PER_DAY, REPORT.DAY_MS),
) {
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
    if (store.countSince(Date.now() - 3_600_000) >= REPORT.PER_HOUR) return fail(lang, 429, () => t("files.tooMany"));
    if (!limiter.take(ip) || !daily.take(ip)) return fail(lang, 429, () => t("files.tooMany"));
    return Response.json({ id: store.add(report) }, { status: 201 });
  };
}

/** How far the forwarding headers are believed: not at all, the proxy in front, or Cloudflare in front of it. */
export type ProxyTrust = false | "proxy" | "cloudflare";
export const proxyTrust = (v = process.env.TRUST_PROXY): ProxyTrust =>
  v === "cloudflare" ? "cloudflare" : v === "1" ? "proxy" : false;

/**
 * Who sent a request. A browser can write any header it likes, so only what our own proxy added is believed:
 * with TRUST_PROXY=1 the LAST X-Forwarded-For address (the one the proxy in front appended; the ones before it
 * came from the client), and CF-Connecting-IP only with TRUST_PROXY=cloudflare, for a server that nothing but
 * Cloudflare can reach. Otherwise the socket's address.
 */
export function clientIp(req: Request, socketIp: string | undefined, trust: ProxyTrust = proxyTrust()) {
  const h = req.headers;
  const cf = trust === "cloudflare" ? h.get("cf-connecting-ip")?.trim() : undefined;
  const fwd = trust ? h.get("x-forwarded-for")?.split(",").at(-1)?.trim() : undefined;
  return cf || fwd || socketIp || "unknown";
}
