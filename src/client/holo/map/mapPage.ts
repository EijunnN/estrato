import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import { drawFrontier } from "../../frontier/frontierMap";
import { drawTrains } from "../../trains/ui/mapTrains";
import { drawRadar } from "../../utility/radarMap";
import { C } from "../HoloUI";
import type { HoloContext, HoloPointer, Page, PointerResult } from "../pages/context";
import { MAP_RECT, type MapLayer, type MapSource } from "./MapSource";
import { TILE_M, tilePx } from "./MapTiles";
import { drawDrones } from "./mapDrones";
import { drawDeposits, drawMachines, drawNets, drawPings, drawPlayer, drawStructures } from "./mapLayers";
import { drawMapPanel } from "./mapPanel";

/** A press that moves less than this (px) is a click (a ping); more, a drag. */
const DRAG_PX = 6;
/** Scale bar lengths to choose from (m). */
const BARS = [10, 20, 25, 50, 100, 200, 250, 500, 1000];

/** Mapa (M): the world around the player as a terrain map with live factories, deposits, players and pings. */
export const mapPage: Page = {
  get hint() {
    return t("holoMap.hint");
  },
  draw(c) {
    const { ui, map } = c;
    const g = ui.ctx;
    const r = MAP_RECT;
    ui.region("map:area", r.x, r.y, r.w, r.h);
    g.save();
    g.beginPath();
    g.rect(r.x, r.y, r.w, r.h);
    g.clip();
    ui.fill(r.x, r.y, r.w, r.h, "#06141c");
    ground(g, map);
    const byId = new Map<number, MachineState>();
    for (const m of map.feeds.machines()) byId.set(m.id, m);
    const on = (l: MapLayer) => map.layers[l];
    if (on("deposits")) drawRadar(g, map.view, map, byId, c.time);
    if (on("deposits")) drawDeposits(g, map.view, map);
    drawFrontier(g, map.view, map.feeds.capsules?.(), byId, c.time, on("machines"), on("deposits"));
    if (on("machines")) drawStructures(g, map.view, map);
    if (on("nets")) drawNets(g, map.view, map, byId);
    if (on("machines")) drawMachines(g, map.view, byId);
    const target = map.targetId && byId.get(map.targetId);
    if (target && !map.follow) {
      const point = map.view.toScreen(target.x, target.z);
      g.beginPath();
      g.strokeStyle = C.amber;
      g.lineWidth = 3;
      g.arc(point.x, point.y, 16 + 3 * Math.sin(c.time * 4), 0, Math.PI * 2);
      g.stroke();
      ui.text(`#${target.id}`, point.x + 22, point.y - 18, { size: 16, bold: true, color: C.amber });
    } else map.targetId = undefined;
    if (on("nets")) drawTrains(g, map.view, map.feeds, byId, c.time);
    if (on("nets")) drawDrones(g, map.view, map, byId, c.time);
    if (on("players")) {
      drawPings(g, map.view, map, c.time);
      for (const o of map.feeds.players()) drawPlayer(g, map.view, o.info, o.x, o.z, o.yaw, false);
    }
    const { x, z, yaw } = c.player;
    drawPlayer(g, map.view, { id: 0, name: c.player.name, hue: c.player.hue }, x, z, yaw, true);
    for (const rover of map.feeds.rovers?.() ?? []) {
      const pt = map.view.toScreen(rover.x, rover.z, { x: 0, y: 0 });
      const tone = rover.kind ? "#b39bff" : C.amber;
      ui.stroke(pt.x - 8, pt.y - 8, 16, 16, tone, 2);
      ui.fill(pt.x + 10, pt.y + 10, 70, 23, "#082331");
      ui.text(t(rover.kind ? "holoMap.hover" : "holoMap.rover"), pt.x + 14, pt.y + 22, {
        color: tone,
        size: 15,
        bold: true,
      });
    }
    map.pins.draw(c);
    g.restore();
    ui.stroke(r.x, r.y, r.w, r.h, C.faint, 1);
    ui.brackets(r.x, r.y, r.w, r.h, C.cyan, 18, 2);
    scaleBar(c);
    drawMapPanel(c);
  },
  click(id, c) {
    const map = c.map;
    if (id === "map:center") recenter(c);
    else if (id === "map:colony") map.frameColony(c.player);
    else if (id === "map:panel:atlas") map.panel = "atlas";
    else if (id === "map:panel:layers" || id === "map:panel:colony")
      map.panel = id === "map:panel:layers" ? "layers" : "colony";
    else if (id.startsWith("map:layer:")) {
      const layer = id.slice(10);
      if (layer === "nets" || layer === "machines" || layer === "deposits" || layer === "players")
        map.layers[layer] = !map.layers[layer];
    }
    return null;
  },
  pointer(c, p) {
    return drive(c, p);
  },
};

function drive(c: HoloContext, p: HoloPointer): PointerResult {
  const { map } = c;
  const v = map.view;
  let redraw = v.update(p.dt) || map.tiles.pending > 0;
  if (map.pins.draft) return { redraw: true };
  const inside = v.contains(p.x, p.y);
  if (inside && (p.dx || p.dy || !map.cursor)) redraw = true;
  map.cursor = inside ? { x: p.x, y: p.y } : null;
  if (p.key("jump") || p.key("crouch")) {
    recenter(c);
    redraw = true;
  }
  if (p.wheel && inside) {
    v.zoomAt(p.wheel, p.x, p.y);
    redraw = true;
  }
  if (p.pressed && p.hover === "map:area") map.drag = { moved: 0 };
  if (!map.drag) return { redraw };
  if (p.down) {
    map.drag.moved += Math.abs(p.dx) + Math.abs(p.dy);
    if (map.drag.moved <= DRAG_PX) return { redraw };
    v.pan(p.dx, p.dy);
    map.follow = false;
    return { redraw: true, capture: true };
  }
  const click = map.drag.moved <= DRAG_PX;
  map.drag = null;
  if (!click || !inside) return { redraw };
  const w = v.toWorld(p.x, p.y);
  return { redraw: true, action: { t: "mark", x: w.x, y: map.world.height(w.x, w.y), z: w.y } };
}

function recenter(c: HoloContext) {
  c.map.follow = true;
  c.map.view.centerOn(c.player.x, c.player.z);
}

/** The terrain tiles under the view (a dark placeholder for the few not drawn yet). */
function ground(g: CanvasRenderingContext2D, map: MapSource) {
  const v = map.view;
  map.tiles.beginFrame();
  const size = Math.ceil(TILE_M * v.scale) + 1;
  const px = tilePx(v.width); // coarser far out: a whole region fills in fast
  g.imageSmoothingEnabled = true;
  for (const [tx, tz] of v.tiles(TILE_M)) {
    const tile = map.tiles.get(tx, tz, px);
    const p = v.toScreen(tx * TILE_M, tz * TILE_M);
    if (tile) g.drawImage(tile, Math.floor(p.x), Math.floor(p.y), size, size);
  }
}

function scaleBar({ ui, map }: HoloContext) {
  const want = map.view.width / 6;
  const m = BARS.reduce((best, b) => (Math.abs(b - want) < Math.abs(best - want) ? b : best), BARS[0]!);
  const w = m * map.view.scale;
  const x = MAP_RECT.x + 18;
  const y = MAP_RECT.y + MAP_RECT.h - 22;
  ui.fill(x, y, w, 3, C.text);
  ui.fill(x, y - 6, 2, 9, C.text);
  ui.fill(x + w - 2, y - 6, 2, 9, C.text);
  ui.text(m >= 1000 ? `${m / 1000} km` : `${m} m`, x + w + 10, y + 1, { size: 14, bold: true });
  ui.text("N ▲", MAP_RECT.x + MAP_RECT.w - 18, MAP_RECT.y + 22, { size: 15, bold: true, align: "right" });
}
