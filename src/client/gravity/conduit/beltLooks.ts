import * as THREE from "three";
import { type BeltTier, beltTier } from "../../../shared/data/ports";
import type { BeltState } from "../../../shared/net/protocol";
import { beltSpeed } from "../../../shared/rules/belts";
import { TILE } from "../../belts/beltGeometry";
import { receiveAo } from "../../render/post/receiveAo";
import { ConduitLook } from "./conduitLook";

/** Plain belts: rubber with amber chevrons. Mk2: a darker band with a cyan and a violet chevron. */
const LOOKS = {
  4: { band: "#242124", ribs: "#100f11", chevrons: ["#ff9027", "#ffeeaa"], rails: "#d78347" },
  5: { band: "#15191c", ribs: "#202326", chevrons: ["#35ff99", "#23c8c0"], rails: "#228e72" },
  6: { band: "#13132c", ribs: "#222044", chevrons: ["#ba73ff", "#ffdbff"], rails: "#9577cb" },
  1: { band: "#1c1e23", ribs: "#2a2d33", chevrons: ["rgba(217,164,65,0.75)"], rails: "#59606b" },
  2: {
    band: "#111318",
    ribs: "#1c2029",
    chevrons: ["rgba(108,232,255,0.9)", "rgba(184,140,255,0.85)"],
    rails: "#c9d3dc",
  },
} as const;

/** The band's texture: its chevrons point the way it runs (+v). */
function chevrons(look: (typeof LOOKS)[keyof typeof LOOKS]): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = look.band;
    g.fillRect(0, 0, 64, 128);
    g.fillStyle = look.ribs;
    for (let y = 0; y < 128; y += 8) g.fillRect(0, y, 64, 2);
    if (look === LOOKS[5] || look === LOOKS[6]) {
      g.fillStyle = look === LOOKS[5] ? "#00e4ed" : "#a495ff";
      for (const x of [3, 59]) g.fillRect(x, 0, 2, 128);
    }
    g.lineWidth = 7;
    const n = look.chevrons.length;
    look.chevrons.forEach((color, i) => {
      // Tip toward the top of the canvas: textures upload flipped (flipY), so the top is +v, the way the belt runs.
      const y = 88 - (n === 1 ? 0 : 64 * i - 22);
      if (look === LOOKS[6]) {
        if (i) return;
        g.strokeStyle = "#f3d9ff";
        for (const x of [16, 28, 40]) {
          g.beginPath();
          g.moveTo(x, 76);
          g.lineTo(x + 8, 49);
          g.stroke();
        }
        return;
      }
      g.strokeStyle = look === LOOKS[4] || look === LOOKS[5] ? look.chevrons[0] : color;
      g.beginPath();
      if (look === LOOKS[4] || look === LOOKS[5]) {
        g.moveTo(15, 86 - i * 21);
        g.lineTo(32, 69 - i * 21);
        g.lineTo(49, 86 - i * 21);
        g.stroke();
        return;
      }
      g.moveTo(10, y);
      g.lineTo(32, y - 48 / n);
      g.lineTo(54, y);
      g.stroke();
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Static metalwork in the existing rail pass. Longitudinal UVs follow bends and grades. */
function railSkin(tier: 4 | 5 | 6) {
  const c = document.createElement("canvas");
  c.width = 48;
  c.height = 256;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = LOOKS[tier].rails;
    g.fillRect(0, 0, 48, 256);
    g.fillStyle = "#292834";
    g.fillRect(7, 0, 34, 256);
    g.fillStyle = "#aca99e";
    for (const y of [0, 126]) g.fillRect(0, y, 48, 12);
    if (tier === 4) {
      g.strokeStyle = "#a49e97";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(7, 12);
      for (let i = 1; i <= 4; i++) g.lineTo(i % 2 ? 40 : 7, 12 + i * 58);
      g.stroke();
    } else if (tier === 5) {
      g.fillStyle = "#8d8a81";
      for (let x = 14; x < 39; x += 7) for (let y = 21; y < 113; y += 8) g.fillRect(x, y, 4, 5);
    } else {
      g.fillStyle = "#a7a5bc";
      for (let y = 19; y < 119; y += 9) g.fillRect(9, y, 30, 4);
    }
    g.fillStyle = LOOKS[tier].chevrons[1];
    g.fillRect(19, 162, 10, 61);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.y = 0.5;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/**
 * The materials of every belt tier, shared by all the belts of a kind: a scrolling band and its metal for a plain
 * belt and a Mk2, the glowing strip and dark frame of a gravitational conduit (conduitLook.ts).
 */
export class BeltLooks {
  /** Per band tier: the band's scrolling texture, and [band, metal] materials. */
  private readonly bands = ([1, 2, 4, 5, 6] as const).map((tier) => {
    const map = chevrons(LOOKS[tier]);
    const band = new THREE.MeshStandardMaterial({ map, roughness: tier === 2 ? 0.6 : 0.85 });
    band.onBeforeCompile = (s) => receiveAo(s);
    const metal = new THREE.MeshStandardMaterial({
      ...(tier === 4 || tier === 5 || tier === 6 ? { map: railSkin(tier) } : { color: LOOKS[tier].rails }),
      roughness: 0.4,
      metalness: 0.56,
    });
    metal.onBeforeCompile = (s) => receiveAo(s);
    const idle = band.clone();
    idle.onBeforeCompile = band.onBeforeCompile;
    idle.map = map.clone();
    return { tier: tier as BeltTier, map, materials: [band, metal], parked: [idle, metal] };
  });
  private readonly conduit = new ConduitLook();

  /** The materials of belt `s`, one per group of its geometry. */
  materials(s: Pick<BeltState, "tier" | "slow">, stopped = false): THREE.Material[] {
    const tier = beltTier(s.tier);
    if (tier === 3) return this.conduit.materials(!!s.slow);
    const look = this.bands.find((b) => b.tier === tier)!;
    return stopped ? look.parked : look.materials;
  }

  /** Scroll every band and pulse at the speed its belts run. */
  update(dt: number) {
    for (const look of this.bands) look.map.offset.y = (look.map.offset.y - (beltSpeed(look.tier) * dt) / TILE) % 1;
    this.conduit.update(dt);
  }
}
