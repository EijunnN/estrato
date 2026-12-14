/** Small SVG pieces the science consoles share. All take numbers already in 0..1 unless noted. */
export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const clock = (s: number) =>
  s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.ceil(s)} s`;
const f = (v: number) => v.toFixed(1);

/** A labelled meter: `tone` picks the colour (amber energy, cyan instrument, red alarm). */
export function meter(label: string, v: number, text = pct(v), tone: "amber" | "cyan" | "red" | "mint" = "cyan") {
  const w = Math.round(Math.min(1, Math.max(0, v)) * 100);
  return `<div class="hz-meter ${tone}"><span>${label}</span><i><u style="width:${w}%"></u></i><em>${text}</em></div>`;
}

/** A polyline through `n` samples of `fn` (0..1) inside a w×h box whose top-left is (x, y). */
export function line(fn: (k: number) => number, n: number, x: number, y: number, w: number, h: number) {
  let d = "";
  for (let i = 0; i < n; i++) d += `${i ? "L" : "M"}${f(x + (w * i) / (n - 1))} ${f(y + h - h * fn(i / (n - 1)))}`;
  return d;
}

/** Shaded spans of a w-wide strip where `on(k)` holds, k in 0..1. */
export function spans(on: (k: number) => boolean, n: number, x: number, y: number, w: number, h: number, cls: string) {
  let out = "";
  let from = -1;
  for (let i = 0; i <= n; i++) {
    const yes = i < n && on(i / (n - 1));
    if (yes && from < 0) from = i;
    if (!yes && from >= 0) {
      out += `<rect class="${cls}" x="${f(x + (w * from) / n)}" y="${y}" width="${f((w * (i - from)) / n)}" height="${h}"/>`;
      from = -1;
    }
  }
  return out;
}

/** A point on an ellipse seen edge-on-ish: angle in radians, radii in px around (cx, cy). */
export const orbit = (a: number, rx: number, ry: number, cx = 260, cy = 150) =>
  [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const;

export function dot(p: readonly [number, number], r: number, cls: string, label = "") {
  const text = label ? `<text x="${f(p[0] + r + 4)}" y="${f(p[1] + 3)}">${label}</text>` : "";
  return `<g class="${cls}"><circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}"/>${text}</g>`;
}
