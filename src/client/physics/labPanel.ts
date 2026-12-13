import { ITEMS } from "../../shared/data/items";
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
  const water = type === "cryostat" ? "Gas" : "Agua";
  const line = tower
    ? `RED TÉRMICA · ${cooling} cargas`
    : `${Math.round(temp)} °C   ·   ${Math.round((m.tripped ? 0 : efficiency(temp)) * 100)} % térmico`;
  ui.text(line, 36, 255, { size: 20, bold: true, color });
  ui.text(`${def.drawKW} kW   ·   ${water} ${Math.floor(m.water)} / 40 L`, 630, 255, { size: 16, align: "right" });
  ui.bar(36, 274, 596, 9, tower ? m.water / 40 : temp / 100, color);
  const note = tower
    ? "2 cartuchos + 10 L cada 20 s · recupera 1 cartucho en el circuito"
    : type === "cryostat"
      ? "Consume 6 L de gas por ciclo · refrigeración interna"
      : m.tripped
        ? "Reinicio a 60 °C · conecta una bomba y una torre"
        : cooling > 0
          ? `Disipación activa · ${cooling.toFixed(1)} °C/s`
          : temp <= 44
            ? "Refrigeración en espera · la torre se activa a 44 °C"
            : "Sin refrigeración activa · conecta torre y bomba por tubería";
  ui.text(note, 36, 304, { size: 15, color: C.dim });
  r.uses.forEach(([id, count], i) => {
    const y = 337 + i * 42,
      held = m.input[id] ?? 0,
      have = c.inventory[id] ?? 0;
    ui.region(`codex:${id}`, 36, y - 14, 280, 32);
    ui.text(`${count} × ${ITEMS[id].short}  ?`, 36, y, { size: 17, color: held >= count ? C.ok : C.amber });
    ui.text(`${held} / ${def.capacity}`, 338, y, { size: 16 });
    ui.button(`op:load:${id}`, `CARGAR · ${have}`, 452, y - 16, 180, 33, have > 0 && held < def.capacity, C.cyan);
  });
  if (type === "deep_drill")
    ui.wrap(
      "Sondeo del estrato inferior · retira ambos productos. Usa un divisor inteligente para separar el helio del iridio.",
      36,
      346,
      580,
      22,
      { size: 17 },
    );
  if (tower)
    ui.wrap(
      "Une las máquinas a esta misma red de agua. La torre reparte 12 °C/s entre las cargas calientes.",
      36,
      385,
      576,
      21,
      { size: 16 },
    );
  const out = tower
    ? "Regeneración interna"
    : [r.makes, ...(r.extra ? [r.extra] : [])]
        .map(([id, n]) => `${n} × ${ITEMS[id].short} (${m.output[id] ?? 0})`)
        .join("  ·  ");
  ui.text(out, 36, 466, { size: 16, bold: true });
  if (!tower)
    ui.button(
      "op:take",
      "RECOGER",
      474,
      448,
      158,
      36,
      Object.values(m.output).some((n) => n > 0),
      C.ok,
    );
  ui.bar(36, 492, 596, 7, m.progress, C.ok);
  ui.text(`${r.seconds} s / ciclo`, 628, 517, { size: 14, align: "right", color: C.dim });
  pipeBlock(c, m, 36, 523, 392);
}
