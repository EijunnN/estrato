import { LAST_EXPANSION } from "../../shared/campaign/expansions";
import { cargoFraction, cargoNeeds, phaseDef, phaseReady } from "../../shared/campaign/phases";
import { ITEMS, type ItemId, isItemId } from "../../shared/data/items";
import { producerName } from "../../shared/data/production/itemSource";
import { itemLink } from "../holo/codex/links";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloAction, HoloContext } from "../holo/pages/context";
import { COMPLETE_LINE, cargoPct, objectiveCount } from "./campaignText";

/**
 * One material of a delivery in a compact chip (half the panel wide): icon, name, what the player carries, delivered
 * out of needed, and a button handing over what is missing (`id`). Shared by the research and the phase cargo.
 */
export function chip(c: HoloContext, item: ItemId, need: number, got: number, x: number, y: number, id: string) {
  const { ui } = c;
  const have = c.inventory[item] ?? 0;
  const give = Math.min(have, need - got);
  ui.fill(x, y, 290, 34, "rgba(79,224,255,0.05)");
  itemLink(ui, item, x, y, 218, 34, 134);
  ui.itemIcon(item, x + 6, y + 6, 22);
  ui.text(ITEMS[item].short, x + 36, y + 11, { size: 13, bold: true });
  // Carrying none of a missing material: say which machine makes it instead ("en Refinería").
  const where = have === 0 && got < need ? producerName(item) : null;
  ui.text(where ? `en ${where}` : `llevas ${have}`, x + 36, y + 26, {
    size: 11,
    color: where ? C.amber : have > 0 ? C.dim : C.bad,
    maxW: 80,
  });
  ui.text(`${got}/${need}`, x + 214, y + 18, {
    size: 14,
    bold: true,
    align: "right",
    color: got >= need ? C.ok : C.text,
  });
  ui.bar(x + 120, y + 29, 94, 3, got / need, got >= need ? C.ok : C.cyan);
  ui.button(id, got >= need ? "✓" : give > 0 ? `+${give}` : "—", x + 222, y + 3, 64, 28, give > 0, C.ok);
}

/**
 * The phase cargo block of a nexus page (from `top`): the phase, its objectives met, the cargo by material with
 * ENTREGAR FASE, and — once every objective is met and the cargo is full — the big SELLAR Y LANZAR button.
 */
export function cargoPanel(c: HoloContext, top: number) {
  const { ui, campaign: s } = c;
  if (s.completed) {
    label(ui, "PROYECTO ESTRATO · CAMPAÑA COMPLETADA", 36, top);
    ui.text(`★ ${COMPLETE_LINE}`, 36, top + 46, { size: 24, bold: true, color: C.ok });
    ui.wrap(
      s.phase === 4
        ? "El umbral cuántico · Investiga la singularidad desde la estación orbital."
        : s.phase === 5
          ? "Núcleos recibidos · Inicia la revolución energética."
          : s.phase === 6
            ? "Reservas orbitales recibidas · Investigación gravitatoria autorizada."
            : s.phase === 7
              ? "Motores recibidos · Inicia la fase 8 y pulsa O junto a un poste."
              : "AURA · Proyecto Horizonte de Sucesos autorizado.",
      36,
      top + 84,
      596,
      22,
      {
        size: 15,
        color: C.dim,
      },
    );
    if (s.phase < LAST_EXPANSION)
      ui.button("phase:begin", `INICIAR FASE ${s.phase + 1}`, 36, top + 140, 254, 52, true, C.ok);
    ui.button(
      "phase:replay",
      "VER LANZAMIENTO ORBITAL",
      s.phase < LAST_EXPANSION ? 300 : 36,
      top + 140,
      s.phase < LAST_EXPANSION ? 332 : 596,
      52,
      true,
      C.amber,
    );
    return;
  }
  label(ui, `CARGAMENTO DE FASE ${s.phase} · ${phaseDef(s).name.toUpperCase()}`, 36, top);
  const met = phaseDef(s).objectives.every((o) => s.done.includes(o.id));
  ui.text(`Objetivos ${objectiveCount(s)}`, 36, top + 30, { size: 15, bold: true, color: met ? C.ok : C.amber });
  ui.text(cargoPct(s), 632, top + 30, { size: 17, bold: true, align: "right", color: C.ok });
  ui.bar(220, top + 26, 340, 8, cargoFraction(s), C.amber);
  let any = false;
  cargoNeeds(s).forEach(([item, need, got], i) => {
    const x = 36 + (i % 2) * 306;
    const y = top + 46 + Math.floor(i / 2) * 38;
    any ||= got < need && (c.inventory[item] ?? 0) > 0;
    chip(c, item, need, got, x, y, `phase:deliver:${item}`);
  });
  const y = top + 128;
  if (phaseReady(s)) {
    const pulse = 0.55 + 0.45 * Math.sin(c.time * 5);
    ui.fill(30, y - 6, 608, 76, `rgba(255,192,74,${0.12 * pulse})`);
    ui.button("phase:launch", `SELLAR Y LANZAR FASE ${s.phase} A ÓRBITA`, 36, y, 596, 64, true, C.amber);
    return;
  }
  ui.button("phase:deliver", "ENTREGAR FASE", 36, y, 280, 40, any, C.ok);
  const why = met ? "Completa el cargamento para lanzar" : "Faltan objetivos operativos (tarjeta del HUD)";
  ui.wrap(why, 332, y + 12, 300, 18, { size: 13, color: met ? C.amber : C.dim });
  ui.wrap(
    "También por cinta: sus dos bocas toman lo que falte de la investigación y del cargamento.",
    36,
    y + 58,
    596,
    18,
    {
      size: 13,
      color: C.dim,
    },
  );
}

/** A click on the cargo block of nexus `id`. */
export function cargoClick(id: string, nexusId: number): HoloAction {
  if (id === "phase:begin") return { t: "phase_begin", nexusId };
  if (id === "phase:replay") return { t: "replay", nexusId };
  if (id === "phase:launch") return { t: "phase_launch", nexusId };
  if (id === "phase:deliver") return { t: "phase_deliver", nexusId };
  const item = id.slice("phase:deliver:".length);
  return id.startsWith("phase:deliver:") && isItemId(item) ? { t: "phase_deliver", nexusId, item } : null;
}
