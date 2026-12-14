import { ECHO, SLOTS } from "../../../shared/horizon/catalog";
import type { HState } from "../../../shared/horizon/model";
import { reading, STORM, stormAt, WINDOW, windowAt } from "../../../shared/horizon/sim";
import { t as tr } from "../../../shared/i18n/t";
import { clock, dot, line, meter, orbit, pct, spans } from "./svg";

/** Nominal power of the disc at the working orbit (MW): what the readings are scaled to. */
export const NOMINAL_MW = 432;
const TAU = Math.PI * 2;
/** Where probe slot `i` sits on the chart at time `t`: three bearings, inner and outer orbit. */
export function slotPoint(i: number, t: number) {
  const a = ((i >> 1) * TAU) / 3 + 0.6 + t / (i & 1 ? 240 : 150);
  return i & 1 ? orbit(a, 214, 84) : orbit(a, 150, 50);
}

/** The singularity as the observatory sees it now: disc, distortion ripples, working orbit, probes and the colony. */
export function discChart(h: HState, seed: number, t: number) {
  const r = reading(seed, t);
  let s = `<svg class="hz-disc" viewBox="0 0 520 300"><defs>
<radialGradient id="hzGlow"><stop offset="0" stop-color="#ffb05a" stop-opacity="${(0.2 + 0.5 * r.activity).toFixed(2)}"/><stop offset="1" stop-color="#ff6a1c" stop-opacity="0"/></radialGradient>
<linearGradient id="hzDisc" x1="0" x2="1"><stop offset="0" stop-color="#ff7a2e" stop-opacity=".15"/><stop offset=".35" stop-color="#ffd9a0"/><stop offset="1" stop-color="#ff7a2e" stop-opacity=".1"/></linearGradient></defs>
<ellipse cx="260" cy="150" rx="170" ry="120" fill="url(#hzGlow)"/>`;
  for (let i = 0; i < 6; i++) {
    const k = ((t / 9 + i / 6) % 1) * (0.35 + r.distortion);
    s += `<ellipse class="hz-ripple" cx="260" cy="150" rx="${(60 + k * 260).toFixed(1)}" ry="${(20 + k * 105).toFixed(1)}" opacity="${(r.distortion * (1 - Math.min(1, k)) * 0.8).toFixed(2)}"/>`;
  }
  s += `<ellipse class="hz-orbit${h.route ? " found" : ""}" cx="260" cy="150" rx="182" ry="66"/>
<path d="M150 150A110 30 0 0 1 370 150" stroke="url(#hzDisc)" stroke-width="${(7 + 9 * r.activity).toFixed(1)}" fill="none" opacity=".55"/>
<path d="M214 150A46 46 0 0 1 306 150" stroke="#ffd9a0" stroke-width="3" fill="none" opacity=".85"/>
<circle cx="260" cy="150" r="27" fill="#020308" stroke="#ffb05a" stroke-width="1.4"/>
<path d="M150 150A110 30 0 0 0 370 150" stroke="url(#hzDisc)" stroke-width="${(9 + 12 * r.activity).toFixed(1)}" fill="none"/>`;
  for (let i = 0; i < 3; i++) {
    const p = orbit(-t / 7 - i * 2.1, 96 - i * 14, 24 - i * 3);
    if (p[1] > 150)
      s += `<circle class="hz-flare" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${(2 + 4 * r.activity).toFixed(1)}"/>`;
  }
  s += `<text class="hz-cap" x="260" y="232" text-anchor="middle">${tr(h.route ? "deepUi.rdSet" : "deepUi.rdUnset")}</text>`;
  for (let i = 0; i < SLOTS; i++) {
    const p = h.probes.find((q) => q.slot === i);
    s += dot(
      slotPoint(i, t),
      p ? 4 : 2.5,
      p ? (p.health > 0 ? (p.health < 0.3 ? "hz-probe weak" : "hz-probe") : "hz-probe dead") : "hz-slot",
      p ? `S${i + 1}` : "",
    );
  }
  s += dot(orbit(2.5 + t / 900, 244, 128), 6, "hz-colony", tr("deepUi.rdColony"));
  return `${s}</svg>`;
}

/** Distortion over the next five minutes: open windows shaded, perturbations marked. */
export function forecast(seed: number, t: number) {
  const at = (k: number) => reading(seed, t + k * 300);
  return `<svg class="hz-strip" viewBox="0 0 520 74">${spans((k) => at(k).distortion < WINDOW, 100, 0, 6, 520, 52, "hz-open")}${spans((k) => at(k).activity > STORM, 100, 0, 6, 520, 52, "hz-storm")}
<path class="hz-limit" d="M0 ${(58 - 52 * WINDOW).toFixed(1)}H520"/><path class="hz-trace" d="${line((k) => at(k).distortion, 100, 0, 6, 520, 52)}"/>
<text x="2" y="72">${tr("deepUi.rdNow")}</text><text x="518" y="72" text-anchor="end">+5 MIN</text><text x="260" y="72" text-anchor="middle">${tr("deepUi.rdWindows")}</text></svg>`;
}

export function readingPage(h: HState, seed: number, t: number) {
  const r = reading(seed, t);
  const w = windowAt(seed, t);
  const st = stormAt(seed, t);
  const band = (i: number) => reading(seed, t + 24 - i * 12).activity;
  const side =
    meter(tr("deepUi.rdActivity"), r.activity, pct(r.activity), r.activity > STORM ? "red" : "amber") +
    meter(tr("deepUi.rdDistortion"), r.distortion, pct(r.distortion), r.distortion < WINDOW ? "mint" : "cyan") +
    meter(tr("deepUi.rdFlux"), r.flux, `${Math.round(r.flux * NOMINAL_MW)} MW`, "amber") +
    meter(tr("deepUi.rdStability"), r.stability, pct(r.stability), r.stability < 0.4 ? "red" : "mint") +
    `<h4>${tr("deepUi.rdBands")}</h4>${meter("GAMMA", band(0), "+24 s", "amber")}${meter(tr("deepUi.rdXray"), band(1), "+12 s", "amber")}${meter("RADIO", band(2), tr("deepUi.rdNowLow"), "amber")}` +
    `<p class="${w.open ? "ok" : ""}">${w.open ? tr("deepUi.rdWinOpen", { t: clock(w.left) }) : tr("deepUi.rdWinNext", { t: clock(w.wait) })}</p>` +
    `<p class="${st.on ? "bad" : ""}">${st.on ? tr("deepUi.rdStormOn", { t: clock(st.left) }) : st.wait >= 600 ? tr("deepUi.rdStormNone") : tr("deepUi.rdStormIn", { t: clock(st.wait) })}</p>`;
  const steps =
    meter(tr("deepUi.rdStepLens"), h.lens, h.lens >= 1 ? tr("deepUi.rdAligned") : pct(h.lens), "cyan") +
    meter(tr("deepUi.rdStepNet"), h.net, h.net >= 1 ? tr("deepUi.complete") : pct(h.net), "cyan") +
    meter(tr("deepUi.rdStepCorr"), h.corr / ECHO.PICKS, `${Math.min(h.corr, ECHO.PICKS)} / ${ECHO.PICKS}`, "cyan");
  return `<div class="hz-cols"><div>${discChart(h, seed, t)}${forecast(seed, t)}</div><div class="hz-side">${side}</div></div><div class="hz-steps">${steps}</div>`;
}
