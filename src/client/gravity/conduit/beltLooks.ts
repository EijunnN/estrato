import * as THREE from "three";
import { type BeltTier, beltTier } from "../../../shared/data/ports";
import type { BeltState } from "../../../shared/net/protocol";
import { beltSpeed } from "../../../shared/rules/belts";
import { TILE } from "../../belts/beltGeometry";
import { receiveAo } from "../../render/post/receiveAo";
import { ConduitLook } from "./conduitLook";

/** Plain belts: rubber with amber chevrons. Mk2: a darker band with a cyan and a violet chevron. */
const LOOKS = {
  1: { band: "#1c1e23", ribs: "#2a2d33", chevrons: ["rgba(217,164,65,0.75)"], rails: "#59606b" },
  2: {
    band: "#111318",
    ribs: "#1c2029",
    chevrons: ["rgba(108,232,255,0.9)", "rgba(184,140,255,0.85)"],
    rails: "#c9d3dc",
  },
} as const;

/** The band's texture: its chevrons point the way it runs (+v). */
function chevrons(look: (typeof LOOKS)[1 | 2]): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = look.band;
    g.fillRect(0, 0, 64, 128);
    g.fillStyle = look.ribs;
    for (let y = 0; y < 128; y += 8) g.fillRect(0, y, 64, 2);
    g.lineWidth = 7;
    const n = look.chevrons.length;
    look.chevrons.forEach((color, i) => {
      // Tip toward the top of the canvas: textures upload flipped (flipY), so the top is +v, the way the belt runs.
      const y = 88 - (n === 1 ? 0 : 64 * i - 22);
      g.strokeStyle = color;
      g.beginPath();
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

/**
 * The materials of every belt tier, shared by all the belts of a kind: a scrolling band and its metal for a plain
 * belt and a Mk2, the glowing strip and dark frame of a gravitational conduit (conduitLook.ts).
 */
export class BeltLooks {
  /** Per band tier: the band's scrolling texture, and [band, metal] materials. */
  private readonly bands = ([1, 2] as const).map((tier) => {
    const map = chevrons(LOOKS[tier]);
    const band = new THREE.MeshStandardMaterial({ map, roughness: tier === 2 ? 0.6 : 0.85 });
    band.onBeforeCompile = (s) => receiveAo(s);
    const metal = new THREE.MeshStandardMaterial({ color: LOOKS[tier].rails, roughness: 0.4, metalness: 0.7 });
    metal.onBeforeCompile = (s) => receiveAo(s);
    return { tier: tier as BeltTier, map, materials: [band, metal] };
  });
  private readonly conduit = new ConduitLook();

  /** The materials of belt `s`, one per group of its geometry. */
  materials(s: Pick<BeltState, "tier" | "slow">): THREE.Material[] {
    const tier = beltTier(s.tier);
    if (tier === 3) return this.conduit.materials(!!s.slow);
    return (this.bands[tier - 1] ?? this.bands[0])?.materials ?? [];
  }

  /** Scroll every band and pulse at the speed its belts run. */
  update(dt: number) {
    for (const look of this.bands) look.map.offset.y -= (beltSpeed(look.tier) * dt) / TILE;
    this.conduit.update(dt);
  }
}
