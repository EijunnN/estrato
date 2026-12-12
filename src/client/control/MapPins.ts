import { colors, MAX_PINS, type Pin, type PinMsg } from "../../shared/control/pins";
import type { MapSource } from "../holo/map/MapSource";
import type { HoloContext } from "../holo/pages/context";
export class MapPins {
  list: Pin[] = [];
  draft?: { x: number; z: number; name: string; color: number; id?: string };
  key(e: KeyboardEvent, map: MapSource, send: (m: PinMsg) => void) {
    const d = this.draft;
    if (!d) {
      if (e.code !== "KeyP" || !map.cursor) return false;
      const { x, y } = map.view.toWorld(map.cursor.x, map.cursor.y);
      const near = this.list.find((p) => Math.hypot(p.x - x, p.z - y) * map.view.scale < 14);
      this.draft = near ? { ...near } : { x, z: y, name: "", color: 0 };
    } else if (e.key === "Escape" || e.key === "Tab") this.draft = undefined;
    else if (d.id) {
      if (e.key === "Delete") {
        send({ t: "pin_remove", id: d.id });
        this.draft = undefined;
      }
    } else if (e.key === "Enter" && d.name.trim() && this.list.length < MAX_PINS) {
      send({ t: "pin_add", ...d });
      this.draft = undefined;
    } else if (e.key === "Backspace") d.name = d.name.slice(0, -1);
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft")
      d.color = (d.color + (e.key === "ArrowLeft" ? -1 : 1) + colors.length) % colors.length;
    else if (e.key.length === 1 && d.name.length < 22) d.name += e.key;
    return true;
  }
  draw({ ui, map }: HoloContext) {
    for (const pin of this.list) {
      const p = map.view.toScreen(pin.x, pin.z),
        color = colors[pin.color]!;
      ui.fill(p.x - 7, p.y - 7, 14, 14, "#001923");
      ui.stroke(p.x - 7, p.y - 7, 14, 14, color, 3);
      const w = Math.min(190, pin.name.length * 10 + 18),
        x = p.x > 920 - w ? p.x - w - 11 : p.x + 11;
      ui.fill(x, p.y - 13, w, 26, "#001923ee");
      ui.text(pin.name, x + 6, p.y, { size: 15, bold: true, color, maxW: w - 12 });
    }
    const d = this.draft;
    if (!d) return;
    const p = map.view.toScreen(d.x, d.z),
      tone = colors[d.color]!;
    ui.stroke(p.x - 10, p.y - 10, 20, 20, tone, 3);
    const y = p.y > 500 ? 128 : 526;
    ui.fill(161, y, 634, 102, "#031823fa");
    ui.stroke(161, y, 634, 102, tone, 2);
    ui.text(`◆   ${d.name || "Nombre del marcador"}${d.id ? "" : " ▏"}`, 184, y + 32, {
      size: 22,
      bold: true,
      color: tone,
    });
    ui.text(
      d.id
        ? "SUPR eliminar para todos    ·    TAB cancelar"
        : this.list.length >= MAX_PINS
          ? "Límite de marcadores alcanzado · TAB salir"
          : "← → color    ·    ENTER compartir    ·    TAB cancelar",
      184,
      y + 74,
      { size: 16 },
    );
  }
}
