import { ITEMS } from "../../../shared/data/items";
import { ECHO, SLOTS, slotName } from "../../../shared/horizon/catalog";
import type { HorizonCommand } from "../../../shared/horizon/model";
import { DELAYS, EPOCH, lensTarget, reading, reference, trace } from "../../../shared/horizon/sim";
import { t as tr } from "../../../shared/i18n/t";
import type { Ctx, Page } from "./Console";
import { clock, line, meter, pct } from "./svg";

type Order = Omit<HorizonCommand, "t">;
const px = (v: number) => (20 + v * 260).toFixed(1);

/** Measurement 1: hold the observatory's lens on the lensed image of the disc, which drifts. */
export function lensPage(c: Ctx): Page {
  const { h } = c;
  const to = lensTarget(c.seed, c.t);
  const dx = to.az - h.az;
  const dy = to.el - h.el;
  const err = Math.hypot(dx, dy);
  const on = h.auto || err < ECHO.LOCK;
  const a = (Math.atan2(-dy, dx) * 180) / Math.PI;
  const seen = Math.max(0, 1 - err / 0.45);
  const x = px(h.auto ? to.az : h.az);
  const y = px(1 - (h.auto ? to.el : h.el));
  const svg = `<svg class="hz-lens${on ? " on" : ""}" viewBox="0 0 300 300"><rect x="20" y="20" width="260" height="260" rx="6"/>
<path class="hz-grid" d="M20 150H280M150 20V280M85 20V280M215 20V280M20 85H280M20 215H280"/>
<g opacity="${seen.toFixed(2)}"><ellipse class="hz-image" cx="${px(to.az)}" cy="${px(1 - to.el)}" rx="${(10 + err * 90).toFixed(1)}" ry="${(5 + err * 50).toFixed(1)}"/><circle class="hz-core" cx="${px(to.az)}" cy="${px(1 - to.el)}" r="3"/></g>
<circle class="hz-ring" cx="${x}" cy="${y}" r="${(9 + Math.min(1, err * 2.4) * 70).toFixed(1)}"/>
<path class="hz-cross" d="M${x} ${y}m-14 0h9m10 0h9m-14 -14v9m0 10v9"/>
${on ? "" : `<path class="hz-hint" transform="translate(${x} ${y}) rotate(${a.toFixed(0)})" d="M22 -5l9 5l-9 5"/>`}</svg>`;
  const side =
    meter(
      tr("deepUi.ecSignal"),
      seen,
      tr(on ? "deepUi.ecInView" : err < ECHO.NEAR ? "deepUi.ecClose" : "deepUi.ecWeak"),
      on ? "mint" : "cyan",
    ) +
    meter(tr("deepUi.ecAlign"), h.lens, h.lens >= 1 ? tr("deepUi.complete") : pct(h.lens), "amber") +
    `<p>${tr("deepUi.ecAz", { az: (h.az * 100).toFixed(1), alt: (h.el * 100).toFixed(1) })}</p>` +
    `<p>${tr("deepUi.ecHold", { s: ECHO.LENS_S })}</p>` +
    `<p class="${h.auto ? "ok" : ""}">${tr(h.auto ? "deepUi.ecServoOn" : h.servo ? "deepUi.ecServoManual" : h.lens >= 1 ? "deepUi.ecServoReady" : "deepUi.ecServoLocked")}</p>`;
  const actions: [string, Order][] = [];
  if (h.lens >= 1)
    actions.push([
      h.servo
        ? tr(h.auto ? "deepUi.ecToManual" : "deepUi.ecServoEnable")
        : tr("deepUi.ecServoInstall", { item: ITEMS.singular_sensor.name }),
      { op: "auto" },
    ]);
  return {
    title: tr("deepUi.ecLens"),
    body: `<div class="hz-cols"><div>${svg}</div><div class="hz-side">${side}</div></div>`,
    actions,
    tip: tr("deepUi.ecLensTip"),
  };
}

/** Measurement 2: a probe on each of the three bearings gives the network its baseline. */
export function probePage(c: Ctx, slot: number): Page {
  const { h } = c;
  const r = reading(c.seed, c.t);
  let rows = "";
  for (let i = 0; i < SLOTS; i++) {
    const p = h.probes.find((q) => q.slot === i);
    const far = i & 1;
    const state = !p
      ? tr("deepUi.ecFree")
      : p.health <= 0
        ? tr("deepUi.ecLost")
        : tr("deepUi.ecRate", { n: Math.round(60 / ECHO.DATA_S[far]!) });
    rows += `<div class="hz-row${i === slot ? " sel" : ""}${p && p.health <= 0 ? " bad" : ""}"><b>S${i + 1}</b><span>${slotName(i)}</span><span>${state}</span>${p ? meter("", p.health, pct(p.health), p.health < 0.3 ? "red" : "mint") : "<i></i>"}</div>`;
  }
  const here = h.probes.find((q) => q.slot === slot);
  const actions: [string, Order][] = [
    here
      ? [
          here.health > 0
            ? tr("deepUi.ecRecover", { n: slot + 1 })
            : tr("deepUi.ecWreck", { n: slot + 1, item: ITEMS.orbital_alloy.name }),
          { op: "recover", index: slot },
        ]
      : [tr("deepUi.ecDeploy", { slot: slotName(slot) }), { op: "probe", index: slot }],
  ];
  const wear = Math.round(ECHO.INNER_LIFE / (0.4 + 1.2 * r.distortion) / 60);
  const side =
    meter(tr("deepUi.ecCover"), h.net, h.net >= 1 ? tr("deepUi.complete") : pct(h.net), "cyan") +
    `<p>${tr("deepUi.ecStock", { n: c.stock.deep_probe ?? 0, m: c.stock.field_data ?? 0 })}</p>` +
    `<p>${tr("deepUi.ecNeed")}</p>` +
    `<p>${tr("deepUi.ecOrbits", { wear })}</p>` +
    `<p>${tr("deepUi.ecRecipe")}</p>`;
  return {
    title: tr("deepUi.ecProbes"),
    body: `<div class="hz-cols"><div class="hz-list">${rows}</div><div class="hz-side">${side}</div></div>`,
    actions,
    tip: tr("deepUi.ecProbesTip"),
  };
}

/** Measurement 3: find the delay at which the probe network's trace falls on the lens's. */
export function corrPage(c: Ctx): Page {
  const { h } = c;
  const epoch = Math.floor(h.clock / EPOCH) + h.salt;
  let svg = `<svg class="hz-corr" viewBox="0 0 520 300">`;
  for (let k = 0; k < DELAYS; k++) {
    const y = 8 + k * 73;
    svg += `<rect x="0" y="${y}" width="520" height="64" rx="4"/><text x="10" y="${y + 18}">${tr("deepUi.ecDelay", { n: k + 1 })}</text>
<path class="ref" d="${line((u) => 0.5 + reference(c.seed, epoch, u * 6) * 0.55, 90, 0, y + 4, 520, 56)}"/>
<path class="net" d="${line((u) => 0.5 + trace(c.seed, epoch, k, u * 6) * 0.55, 90, 0, y + 4, 520, 56)}"/>`;
  }
  svg += "</svg>";
  const ready = h.lens >= 1 && h.net >= 1;
  const side =
    meter(tr("deepUi.ecCorrMeter"), h.corr / ECHO.PICKS, `${Math.min(h.corr, ECHO.PICKS)} / ${ECHO.PICKS}`, "amber") +
    `<p><span class="hz-key ref"></span>${tr("deepUi.ecLens")}　<span class="hz-key net"></span>${tr("deepUi.ecNet")}</p>` +
    `<p>${tr("deepUi.ecPick", { hit: ECHO.PICK_DATA, miss: ECHO.MISS_DATA })}</p>` +
    `<p>${tr("deepUi.ecData", { n: c.stock.field_data ?? 0, t: clock(EPOCH - (h.clock % EPOCH)) })}</p>` +
    `<p class="${h.route ? "ok" : ready ? "" : "bad"}">${tr(h.route ? "deepUi.ecRoute" : ready ? "deepUi.ecReady" : "deepUi.ecNotReady")}</p>`;
  const actions: [string, Order][] = h.route
    ? []
    : Array.from(
        { length: DELAYS },
        (_, k) => [tr("deepUi.ecDelayAct", { n: k + 1 }), { op: "correlate", index: k }] as [string, Order],
      );
  return {
    title: tr("deepUi.ecCorrTitle"),
    body: `<div class="hz-cols"><div>${svg}</div><div class="hz-side">${side}</div></div>`,
    actions,
    tip: tr("deepUi.ecCorrTip"),
  };
}
