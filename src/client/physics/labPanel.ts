import { ITEMS } from "../../shared/data/items";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { LABS, type Science } from "../../shared/physics/catalog";
import { cycles, efficiency } from "../../shared/physics/cycles";
import { C } from "../holo/HoloUI";
import type { HoloContext } from "../holo/pages/context";
import { pipeBlock } from "../holo/pages/machine/water";

export function labPanel(c: HoloContext, m: MachineState, type: Science) {
  const ui = c.ui,
    def = LABS[type],
    r = cycles[type],
    temp = m.temperature ?? 20;
  const tower = type === "cooling_tower";
  const color = temp >= 85 ? C.bad : temp > 60 ? C.amber : C.cyan;
  const cooling = m.cooling ?? 0;
  const water = type === "cryostat" ? t("codex.fluidGas") : t("codex.fluidWater");
  const line = tower
    ? t("gravUi.thermalGrid", { n: cooling })
    : t("gravUi.thermalPct", { temp: Math.round(temp), pct: Math.round((m.tripped ? 0 : efficiency(temp)) * 100) });
  ui.text(line, 36, 255, { size: 20, bold: true, color });
  ui.text(`${def.drawKW} kW   ·   ${water} ${Math.floor(m.water)} / 40 L`, 630, 255, { size: 16, align: "right" });
  ui.bar(36, 274, 596, 9, tower ? m.water / 40 : temp / 100, color);
  const note = tower
    ? t("gravUi.towerNote")
    : type === "cryostat"
      ? t("gravUi.cryoNote")
      : m.tripped
        ? t("gravUi.trippedNote")
        : cooling > 0
          ? t("gravUi.dissipating", { rate: cooling.toFixed(1) })
          : temp <= 44
            ? t("gravUi.coolWait")
            : t("gravUi.coolNone");
  ui.text(note, 36, 304, { size: 15, color: C.dim });
  r.uses.forEach(([id, count], i) => {
    const y = 337 + i * 42,
      held = m.input[id] ?? 0,
      have = c.inventory[id] ?? 0;
    ui.region(`codex:${id}`, 36, y - 14, 280, 32);
    ui.text(`${count} × ${ITEMS[id].short}  ?`, 36, y, { size: 17, color: held >= count ? C.ok : C.amber });
    ui.text(`${held} / ${def.capacity}`, 338, y, { size: 16 });
    ui.button(
      `op:load:${id}`,
      t("gravUi.load", { have }),
      452,
      y - 16,
      180,
      33,
      have > 0 && held < def.capacity,
      C.cyan,
    );
  });
  if (type === "deep_drill") ui.wrap(t("gravUi.drillNote"), 36, 346, 580, 22, { size: 17 });
  if (tower) ui.wrap(t("gravUi.towerHint"), 36, 385, 576, 21, { size: 16 });
  const out = tower
    ? t("gravUi.regen")
    : [r.makes, ...(r.extra ? [r.extra] : [])]
        .map(([id, n]) => `${n} × ${ITEMS[id].short} (${m.output[id] ?? 0})`)
        .join("  ·  ");
  ui.text(out, 36, 466, { size: 16, bold: true });
  if (!tower)
    ui.button(
      "op:take",
      t("gravUi.take"),
      474,
      448,
      158,
      36,
      Object.values(m.output).some((n) => n > 0),
      C.ok,
    );
  ui.bar(36, 492, 596, 7, m.progress, C.ok);
  ui.text(t("gravUi.cycle", { s: r.seconds }), 628, 517, { size: 14, align: "right", color: C.dim });
  pipeBlock(c, m, 36, 523, 392);
}
