import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { pipeRadius } from "../../shared/hydraulics/lines";
import type { Heightfield } from "../../shared/rules/beltCurve";

const white = 0xe6e5df,
  steel = 0x94a2ad,
  dark = 0x272d36,
  amber = 0xff9209;
const up = new T.Vector3(0, 1, 0);
const radius = pipeRadius(4);
const sides = [-1, 1];

/** Bake details into two indexed draws per span. Local Z follows the pipe, Y points toward the sky. */
export function superconducting(curve: T.CatmullRomCurve3, ground: Heightfield, hubs: { a: boolean; b: boolean }) {
  const length = curve.getLength(),
    steps = Math.max(12, Math.ceil(length * 4));
  const solid: T.BufferGeometry[] = [],
    lit: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, color?: number) {
    const n = g.getAttribute("position").count;
    const rgb = new T.Color(color);
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) rgb.toArray(colors, 3 * i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    (color === undefined ? lit : solid).push(g);
  }
  add(new T.TubeGeometry(curve, steps, radius, 24), white);
  function frame(d: number, level = false) {
    const u = d / length,
      p = curve.getPointAt(u),
      z = curve.getTangentAt(u);
    if (level) z.setY(0).normalize();
    const x = up.clone().cross(z);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    const basis = new T.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(p);
    function box(w: number, h: number, l: number, a: number, b: number, c: number, color?: number, roll = 0) {
      add(new T.BoxGeometry(w, h, l).rotateZ(roll).translate(a, b, c).applyMatrix4(basis), color);
    }
    function band(r: number, w: number, offset: number, color?: number) {
      add(
        new T.CylinderGeometry(r, r, w, 24)
          .rotateX(Math.PI / 2)
          .translate(0, 0, offset)
          .applyMatrix4(basis),
        color,
      );
    }
    return { box, band, p };
  }
  // The bypass tubes and side channels follow elbows as well as straight spans.
  for (const side of sides) {
    function channel(x: number, y: number, r: number, color: number) {
      const points = curve.getSpacedPoints(steps).map((p, i) => {
        const axis = up
          .clone()
          .cross(curve.getTangentAt(i / steps))
          .normalize();
        return p.addScaledVector(axis, side * x).addScaledVector(axis.clone().cross(curve.getTangentAt(i / steps)), y);
      });
      add(new T.TubeGeometry(new T.CatmullRomCurve3(points), steps, r, 8), color);
    }
    channel(0.495, 0.296, 0.037, steel);
    channel(0.443, 0.375, 0.026, steel);
    channel(0.463, 0.167, 0.1, dark);
    channel(0.476, -0.165, 0.079, dark);
  }
  const start = hubs.a ? 0.58 : 0.29,
    end = length - (hubs.b ? 0.58 : 0.29);
  const count = Math.max(1, Math.round((end - start) / 3.3));
  for (let i = 0; i <= count; i++) {
    const d = start + ((end - start) * i) / count;
    const { box, band } = frame(d);
    band(0.613, 0.41, 0, dark);
    band(0.635, 0.073, 0);
    for (const sign of sides) {
      band(0.644, 0.052, sign * 0.096, steel);
      band(0.586, 0.03, sign * 0.232, dark);
    }
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3,
        x = Math.cos(a),
        y = Math.sin(a);
      box(0.076, 0.15, 0.29, 0.642 * x, 0.642 * y, 0, amber, a);
      box(0.026, 0.068, 0.17, 0.68 * x, 0.68 * y, 0, dark, a);
    }
    if (i === 0 || i === count) {
      const sign = i === 0 ? -1 : 1;
      band(0.626, 0.04, sign * 0.135, amber);
      band(0.665, 0.091, sign * 0.213, steel);
      for (let k = 0; k < 12; k++) {
        const a = ((k + 0.5) * Math.PI) / 6;
        box(0.052, 0.052, 0.143, 0.608 * Math.cos(a), 0.608 * Math.sin(a), sign * 0.213, dark, a);
      }
    }
    if (!i) continue;
    const mid = d - (end - start) / count / 2;
    const { box: panel, band: seam } = frame(mid);
    seam(0.558, 0.026, 0, dark);
    if ((end - start) / count < 1.6) continue;
    for (const s of sides) {
      for (const sign of sides) {
        panel(0.075, 0.145, 0.076, s * 0.477, -0.335, sign * 0.59, amber, -s * 0.59);
        panel(0.074, 0.05, 0.06, s * 0.544, 0, sign * 0.474, steel);
        panel(0.03, 0.055, 0.14, s * 0.471, 0.295, sign * 0.46, amber, s * 0.56);
      }
      panel(0.056, 0.16, 0.85, s * 0.548, 0, 0, dark);
      panel(0.02, 0.046, 0.53, s * 0.581, 0, 0);
      for (let j = 0; j < 5; j++) panel(0.038, 0.1, 0.022, s * 0.465, 0.291, 0.23 - j * 0.056, dark, s * 0.56);
    }
    const { p, box: foot } = frame(mid, true);
    const h = p.y - ground.height(p.x, p.z);
    if (h < 0.84 || h > 4) continue;
    foot(1.27, 0.14, 0.56, 0, 0.07 - h, 0, dark);
    foot(0.26, h - 0.35, 0.25, 0, -h / 2 - 0.14, 0, steel);
    foot(0.34, 0.11, 0.32, 0, -h + 0.23, 0, amber);
    foot(1.14, 0.11, 0.39, 0, -0.52, 0, dark);
    for (const s of sides) {
      const dy = h - 0.6;
      foot(0.13, Math.hypot(dy, 0.18), 0.31, s * 0.448, -h / 2 - 0.17, 0, steel, s * Math.atan2(0.18, dy));
      foot(0.25, 0.18, 0.59, s * 0.51, 0.09 - h, 0, steel);
      for (let j = -1; j <= 1; j++) foot(0.09, 0.112, 0.018, j * 0.18, 0.074 - h, s * 0.284, amber, -0.41);
    }
  }
  const parts = [mergeGeometries(solid), mergeGeometries(lit)];
  const mesh = mergeGeometries(parts, true);
  for (const g of [...solid, ...lit, ...parts]) g.dispose();
  return mesh;
}
