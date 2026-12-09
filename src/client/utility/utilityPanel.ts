import { MACHINES } from "../../shared/data/machines";
import type { MachineState } from "../../shared/net/protocol";
import type { NetworkStats } from "../../shared/rules/network";
import { UTILITY } from "../../shared/utility/catalog";
import { C } from "../holo/HoloUI";
import { ORE_COLORS } from "../holo/map/mapLayers";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { powerBlock } from "../holo/pages/machine/common";
import { radarCounts } from "./utilityFaces";

const ORE_NAMES: Record<string, string> = {
  ferrite: "Ferrita",
  coal: "Carbón",
  copper: "Cobre",
  titanium: "Titanio",
  uranium: "Uranio",
};

const FLOOD =
  "Barra de focos de luz cálida a 11 m: alumbra el suelo por delante de la torre. Las 5 torres encendidas más cercanas proyectan luz real; todas brillan a lo lejos. PAUSAR la apaga y deja de consumir.";
const RADAR =
  "Mientras funciona, el mapa táctico (M) de todo el equipo muestra su alcance, cada yacimiento (titanio y uranio incluidos) y los núcleos estráticos sin recoger a su alrededor.";

/** Floodlight and radar tower, left column: what they do, their draw and (radar) range and finds; then the network. */
export function utilityPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const kw = MACHINES[m.type].drawKW;
  if (m.type === "floodlight") {
    label(ui, "ILUMINACIÓN", 36, 240);
    ui.wrap(FLOOD, 36, 270, 596, 24, { size: 16, color: C.dim });
    const [text, color] = m.working ? ["ENCENDIDA", C.ok] : m.standby ? ["APAGADA", C.amber] : ["SIN ENERGÍA", C.bad];
    ui.text(text, 36, 400, { size: 26, bold: true, color });
    ui.text(`Consumo ${kw} kW`, 632, 400, { size: 18, align: "right", color: C.dim });
    powerBlock(c, m, net, 552);
    return;
  }
  label(ui, `RADAR · ALCANCE ${UTILITY.RADAR_RADIUS} m · ${kw} kW`, 36, 240);
  ui.wrap(RADAR, 36, 270, 596, 24, { size: 16, color: C.dim });
  const n = radarCounts(m);
  if (!m.working) {
    ui.text(m.standby ? "EN PAUSA: el mapa no muestra su alcance" : "Sin energía: no barre", 36, 370, {
      ...{ size: 18, color: C.amber },
    });
  } else {
    ui.text(`${n.deposits} yacimientos · ${n.cores} núcleos sin recoger`, 36, 366, { size: 22, bold: true });
    [...n.byOre].forEach(([ore, count], i) => {
      const x = 36 + (i % 3) * 200;
      const y = 400 + Math.floor(i / 3) * 34;
      ui.fill(x, y - 12, 12, 12, ORE_COLORS[ore as keyof typeof ORE_COLORS] ?? C.dim);
      ui.text(`${ORE_NAMES[ore] ?? ore} ×${count}`, x + 20, y, { size: 17 });
    });
  }
  powerBlock(c, m, net, 552);
}
