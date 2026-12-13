import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import type { Gravity } from "../../../shared/gravity/catalog";
import { FORGING, forgeRecipe, SYNTHESIS } from "../../../shared/gravity/forge";
import { ANCHOR, holdings } from "../../../shared/gravity/levitation";
import type { MachineState } from "../../../shared/net/protocol";
import type { NetworkStats } from "../../../shared/rules/network";
import type { Cycle } from "../../../shared/rules/production";
import { C } from "../../holo/HoloUI";
import { label } from "../../holo/pages/chrome";
import type { HoloContext } from "../../holo/pages/context";
import { netLine, rows } from "../../holo/pages/machine/common";
import { coupler, field, power, VIOLET } from "./gravityControls";

/** The left column of a G6 machine's page: each kind its own controls and readouts. */
export function gravityPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const type = m.type as Gravity;
  if (type === "graviton_synth") return maker(c, m, SYNTHESIS, 250, net);
  if (type === "field_forge") return forge(c, m, net);
  if (type === "gravity_field") return field(c, m, net);
  if (type === "grav_coupler") return coupler(c, m, net);
  const { ui } = c;
  if (type === "grav_anchor") {
    const pieces = [...(c.map.feeds.structures?.() ?? [])];
    const held = holdings(pieces, c.machines()).by.get(m.id) ?? 0;
    label(ui, "SUSTENTACIÓN", 36, 250);
    ui.text(`${held} / ${ANCHOR.PIECES} cimientos`, 36, 284, {
      size: 26,
      bold: true,
      color: m.working ? C.text : C.bad,
    });
    ui.text(m.working ? "SOSTENIENDO" : "BLOQUEO DE EMERGENCIA", 632, 284, {
      size: 17,
      align: "right",
      color: m.working ? C.ok : C.bad,
    });
    ui.bar(36, 296, 596, 10, m.span ?? 0, VIOLET);
    const note = m.working
      ? "Sostiene los cimientos antigravitacionales y acelera los conductos en 48 m."
      : "Sin energía nada cae: los cimientos quedan bloqueados, sus máquinas en pausa y los conductos a velocidad de cinta.";
    ui.wrap(note, 36, 330, 596, 22, { size: 16, color: m.working ? C.dim : C.amber });
    return rows(
      c,
      [
        ["Carga", `${Math.round((m.span ?? 0) * 100)} %`],
        ["Consumo", power(m)],
        ["Red", netLine(net)],
      ],
      410,
    );
  }
  const lift = type === "grav_lift";
  label(ui, lift ? "COLUMNA GRAVITACIONAL" : "ESTACIÓN DE RECARGA", 36, 250);
  const state = lift ? (m.working ? "COLUMNA ACTIVA · 48 m" : "SIN ENERGÍA") : m.working ? "CARGANDO HOVER" : "LIBRE";
  ui.text(state, 36, 284, { size: 26, bold: true, color: m.working ? C.ok : lift ? C.bad : C.dim });
  const how = lift
    ? "Entra en la plataforma y salta: ESPACIO sube, C baja, y al soltar te sostiene a esa altura. Sal de la columna para pisar una losa flotante."
    : "Aparca un Hover Explorer encima, parado: carga 4 MJ por segundo a plena potencia (unos 100 s de vacío a lleno).";
  ui.wrap(how, 36, 318, 596, 22, { size: 16, color: C.dim });
  rows(
    c,
    [
      ["Consumo", power(m)],
      ["Red", netLine(net)],
    ],
    420,
  );
}

/** Inputs with their fill and a button to load them, the cycle under way and what it made. */
function maker(c: HoloContext, m: MachineState, r: Cycle, y0: number, net: NetworkStats) {
  const { ui } = c;
  const cap = MACHINES[m.type].capacity;
  r.uses.forEach(([id, count], i) => {
    const y = y0 + 16 + i * 40;
    const held = m.input[id] ?? 0;
    const have = c.inventory[id] ?? 0;
    ui.region(`codex:${id}`, 36, y - 14, 280, 32);
    ui.text(`${count} × ${ITEMS[id].short}  ?`, 36, y, { size: 17, color: held >= count ? C.ok : C.amber });
    ui.text(`${held} / ${cap}`, 338, y, { size: 16 });
    ui.button(`op:load:${id}`, `CARGAR · ${have}`, 452, y - 16, 180, 33, have > 0 && held < cap, C.cyan);
  });
  const y = y0 + 30 + r.uses.length * 40;
  const [out, n] = r.makes;
  ui.text(`${n} × ${ITEMS[out].name} (${m.output[out] ?? 0})`, 36, y, {
    size: 16,
    bold: true,
    color: ITEMS[out].color,
  });
  ui.button("op:take", "RECOGER", 474, y - 18, 158, 36, (m.output[out] ?? 0) > 0, C.ok);
  ui.bar(36, y + 26, 596, 7, m.progress, m.working ? VIOLET : C.dim);
  ui.text(`${r.seconds} s / ciclo · ${power(m)}`, 632, y + 50, { size: 14, align: "right", color: C.dim });
  ui.text(netLine(net), 36, y + 50, { size: 14, color: C.dim });
}

function forge(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const r = m.recipe ? forgeRecipe(m.recipe) : undefined;
  label(ui, "PIEZA A FORJAR", 36, 240);
  FORGING.forEach((o, i) => {
    const x = 36 + i * 150;
    const item = ITEMS[o.id as ItemId];
    if (o.id === r?.id) {
      ui.fill(x, 252, 146, 36, `${item.color}40`);
      ui.stroke(x, 252, 146, 36, item.color, 2);
      ui.text(`● ${item.short.toUpperCase()}`, x + 73, 271, { size: 14, bold: true, align: "center", maxW: 136 });
    } else ui.button(`op:recipe:${o.id}`, item.short.toUpperCase(), x, 252, 146, 36, true, item.color, 14);
  });
  if (r) return maker(c, m, r, 310, net);
  FORGING.forEach((o, i) => {
    const uses = o.uses.map(([id, n]) => `${n} ${ITEMS[id].short}`).join(" + ");
    ui.text(`${ITEMS[o.id as ItemId].short.toUpperCase()} · ${uses} · ${o.seconds} s`, 36, 318 + i * 22, {
      size: 14,
      color: C.dim,
    });
  });
  ui.wrap("Elige qué forjar: los brazos ensamblan la pieza en suspensión, un pulso por ciclo.", 36, 424, 596, 24, {
    size: 17,
    color: C.amber,
  });
}
