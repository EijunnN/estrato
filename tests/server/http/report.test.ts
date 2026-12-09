import { expect, test } from "bun:test";
import { apiRoutes } from "../../../src/server/http/api";
import { clientIp, parseReport, RateLimiter, REPORT, reportHandler } from "../../../src/server/http/report";
import { RoomStore } from "../../../src/server/persist/RoomStore";

const body = (more: object = {}) => ({
  kind: "bug",
  message: "La cinta se queda quieta al subirla a +6 m.",
  player: "Ana",
  room: "Mi Sala",
  context: { x: 12.345, z: -4, ua: "Chrome", day: 0.4, evil: "dropped", screen: "x".repeat(400) },
  ...more,
});
const post = (b: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/report", {
    method: "POST",
    body: typeof b === "string" ? b : JSON.stringify(b),
    headers,
  });

test("parseReport keeps a valid report, cleaned, and refuses the rest with a message for the player", () => {
  const r = parseReport(body());
  expect(r).toEqual({
    kind: "bug",
    message: "La cinta se queda quieta al subirla a +6 m.",
    player: "Ana",
    room: "misala",
    context: { x: 12.35, z: -4, ua: "Chrome", day: 0.4, screen: "x".repeat(240) },
  });
  expect(parseReport(body({ kind: "spam" }))).toBeString();
  expect(parseReport(body({ message: "   corto   " }))).toBeString();
  expect(parseReport(body({ message: "a".repeat(REPORT.MAX + 1) }))).toBeString();
  expect(parseReport(null)).toBeString();
  expect(parseReport(body({ player: "  ", room: 5 }))).toMatchObject({ player: "Anónimo", room: "default" });
});

test("reports are stored in the rooms database and read straight from it", async () => {
  const s = new RoomStore(":memory:");
  const send = reportHandler(s.reports);
  const res = await send(post(body()), "1.2.3.4");
  expect(res.status).toBe(201);
  const { id } = (await res.json()) as { id: number };
  const [row] = s.reports.latest();
  expect(row).toMatchObject({ id, kind: "bug", room: "misala", player: "Ana", status: "new" });
  expect(JSON.parse(row!.context)).toMatchObject({ x: 12.35, z: -4 });
  expect((await send(post("{nope"), "1.2.3.4")).status).toBe(400);
  expect((await send(post(body({ message: "hola" })), "1.2.3.4")).status).toBe(400);
  expect((await send(post("x".repeat(REPORT.BODY + 1)), "1.2.3.4")).status).toBe(413);
  expect(s.reports.latest().length).toBe(1);
  expect((await reportHandler(null)(post(body()), "1.2.3.4")).status).toBe(503);
  s.close();
});

test("each address may send a few reports per window; others still can", async () => {
  const s = new RoomStore(":memory:");
  const send = reportHandler(s.reports, new RateLimiter(2, 60_000));
  expect((await send(post(body()), "a")).status).toBe(201);
  expect((await send(post(body()), "a")).status).toBe(201);
  expect((await send(post(body()), "a")).status).toBe(429);
  expect((await send(post(body()), "b")).status).toBe(201);
  expect(s.reports.countSince(0)).toBe(3);
  const l = new RateLimiter(1, 1000);
  expect(l.take("k", 0)).toBe(true);
  expect(l.take("k", 500)).toBe(false);
  expect(l.take("k", 1500)).toBe(true);
  s.close();
});

test("the proxy's address is trusted only when told to", () => {
  const req = new Request("http://x", { headers: { "X-Forwarded-For": "9.9.9.9, 10.0.0.1" } });
  expect(clientIp(req, "127.0.0.1", true)).toBe("9.9.9.9");
  expect(clientIp(req, "127.0.0.1", false)).toBe("127.0.0.1");
  const cf = new Request("http://x", { headers: { "CF-Connecting-IP": "8.8.4.4", "X-Forwarded-For": "1.1.1.1" } });
  expect(clientIp(cf, "127.0.0.1", true)).toBe("8.8.4.4");
});

test("POST /api/report is served next to /api/rooms", async () => {
  const s = new RoomStore(":memory:");
  const server = Bun.serve({ port: 0, routes: apiRoutes({ stats: () => [] }, s) });
  try {
    const res = await fetch(new URL("/api/report", server.url), { method: "POST", body: JSON.stringify(body()) });
    expect(res.status).toBe(201);
    expect(s.reports.latest()[0]?.player).toBe("Ana");
    expect((await fetch(new URL("/api/report", server.url))).status).not.toBe(201);
  } finally {
    server.stop(true);
    s.close();
  }
});
