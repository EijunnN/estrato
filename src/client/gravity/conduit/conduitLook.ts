import * as THREE from "three";
import { BELT, beltSpeed } from "../../../shared/rules/belts";
import { TILE } from "../../belts/beltGeometry";
import { receiveAo } from "../../render/post/receiveAo";

/** The pulse repeats every this many meters, and how bright the strip glows with and without a powered anchor. */
const PULSE_M = 4;
const GLOW = { on: 2.6, slow: 0.35 };
const [BLUE, VIOLET] = [new THREE.Color("#7fb4ff"), new THREE.Color("#9d8bff")];

/** One pulse along v: a violet-blue crest fading to a dim trail, so the strip never goes dark between pulses. */
function pulse(): THREE.DataTexture {
  const n = 64;
  const px = new Uint8Array(n * 4);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    // The crest leads (top of v, the way the conduit runs) and trails off behind it.
    const k = (i / (n - 1)) ** 3;
    c.copy(VIOLET)
      .lerp(BLUE, k)
      .multiplyScalar(0.3 + 0.7 * k);
    px.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4);
  }
  const t = new THREE.DataTexture(px, 1, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.repeat.set(1, TILE / PULSE_M);
  t.needsUpdate = true;
  return t;
}

/**
 * How gravitational conduits look (conduitGeometry.ts): [glow, metal] materials shared by all of them. The glow is a
 * pulse running down the guide strip at the speed the items fly; a conduit with no powered anchor in range (`slow`)
 * gets a dim strip whose pulse crawls at plain belt speed.
 */
export class ConduitLook {
  private readonly strips = ([false, true] as const).map((slow) => {
    const map = pulse();
    const strip = new THREE.MeshStandardMaterial({ color: "#05060c", roughness: 0.35, emissive: "#ffffff" });
    strip.emissiveMap = map;
    strip.emissiveIntensity = slow ? GLOW.slow : GLOW.on;
    return { map, strip, speed: slow ? BELT.SPEED : beltSpeed(3) };
  });
  private readonly metal = new THREE.MeshStandardMaterial({ color: "#232638", roughness: 0.38, metalness: 0.85 });

  constructor() {
    this.metal.onBeforeCompile = (s) => receiveAo(s);
  }

  materials(slow: boolean): THREE.Material[] {
    return [this.strips[slow ? 1 : 0]!.strip, this.metal];
  }

  update(dt: number) {
    for (const s of this.strips) s.map.offset.y -= (s.speed * dt) / PULSE_M;
  }
}
