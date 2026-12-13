import * as T from "three";
import type { Piece } from "../../../shared/orbit/model";
import { black, gold, Hull, ice, ochre, steel, white } from "../../campaign/finale/model";
import { alloy, deck } from "./finish";
import { doorTrim, Screen } from "./instruments";
export function sign(title: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#081726";
  ctx.fillRect(0, 0, 1024, 128);
  ctx.font = "600 64px sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#96faff";
  ctx.fillText(title, 512, 86, 966);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(5, 0.625), new T.MeshBasicMaterial({ map }));
}
export function station() {
  const h = new Hull(),
    root = new T.Group(),
    doors = [],
    panels: Screen[] = [];
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      h.box(0x354963, i * 6, -0.24, j * 6, 5.94, 0.48, 5.94);
      h.box(steel, i * 6, -0.046, j * 6, 5.66, 0.1, 5.66);
      for (const s of [-1, 1]) {
        h.box(black, i * 6 + s * 2.52, 0.013, j * 6, 0.14, 0.02, 5.87);
        h.box(i === 0 ? ice : ochre, i * 6 + s * 2.52, 0.026, j * 6, 0.09, 0.01, 0.75);
      }
    }
  for (let i = 0; i < 4; i++) {
    const side = new T.Group(),
      b = new Hull();
    for (const x of [-14, -11, -8, -5, -2, 2, 5, 8, 11, 14]) {
      b.box(black, x, 2.5, 0, 0.27, 5, 0.52);
      b.box(white, x, 2.4, 0.3, 0.18, 4.8, 0.14);
      b.box(ice, x, 1, 0.39, 0.08, 1.52, 0.06);
    }
    for (const s of [-1, 1]) {
      b.box(steel, 8.5 * s, 0.24, 0, 13, 0.48, 0.6);
      b.box(black, 8.5 * s, 4.6, 0, 13, 0.8, 0.72);
      b.box(ice, 8.5 * s, 4.15, 0, 13, 0.07, 0.55);
      const door = new T.Mesh(new T.BoxGeometry(2, 3.6, 0.21), new T.MeshStandardMaterial({ color: 0xc78438 }));
      door.position.set(s, 1.8, 0);
      door.add(doorTrim(s));
      side.add(door);
      doors.push({ door, s, i });
    }
    const title = sign(["01   /   OBSERVATORIO", "02   /   LABORATORIO", "03   /   HANGAR", "04   /   ENERGÍA"][i]!);
    title.position.set(0, 4, 0.43);
    side.add(alloy(b), title);
    side.rotation.y = (i * Math.PI) / 2;
    side.translateZ(-15);
    root.add(side);
  }
  for (const x of [-10, 10])
    for (const z of [-10, 10]) {
      h.box(black, x, 0.53, z, 5, 1, 2.1);
      for (let j = 0; j < 6; j++) {
        h.box(white, x - 2 + j * 0.8, 1.05, z, 0.73, 0.1, 1.88);
        h.box(j % 2 ? ice : gold, x - 2 + j * 0.8, 1.14, z, 0.51, 0.09, 1.1);
      }
      const label = sign(
        x > 0
          ? z > 0
            ? "SOPORTE VITAL   /   O₂"
            : "LAB   /   MICROGRAVEDAD"
          : z > 0
            ? "ALMACÉN   /   O"
            : "MANDO   /   RED",
      );
      label.position.set(x, 2.61, z);
      const screen = new Screen();
      screen.mesh.position.set(x, 1.74, z);
      if (z > 0) screen.mesh.rotation.y = Math.PI;
      root.add(screen.mesh);
      panels.push(screen);
      if (z > 0) label.rotation.y = Math.PI;
      root.add(label);
    }
  h.box(black, 0, 5.16, 0, 30, 0.32, 30);
  for (let i = -2; i <= 2; i++) {
    h.box(white, i * 6, 4.91, 0, 0.38, 0.26, 30);
    h.box(ice, i * 6, 4.76, 0, 0.21, 0.06, 29);
  }
  for (const s of [-1, 1]) {
    h.box(steel, 27 * s, -2, 0, 26, 0.65, 1);
    for (let i = 0; i < 6; i++) {
      const x = (18 + i * 4) * s;
      h.box(0x244073, x, -1.6, 0, 3.84, 0.19, 19);
      for (let j = -9; j <= 9; j += 2) h.box(ochre, x, -1.48, j, 3.82, 0.04, 0.08);
    }
  }
  h.add(new T.TorusGeometry(26, 0.7, 8, 84).rotateX(Math.PI / 2), white, 0, -4);
  h.add(new T.TorusGeometry(26.7, 0.13, 8, 84).rotateX(Math.PI / 2), ice, 0, -4);
  deck(h);
  root.add(alloy(h));
  return { root, doors, panels };
}
export function extension(p: Piece) {
  const h = new Hull(),
    k = p.kind;
  h.box(steel, 0, -0.22, 0, 5.96, 0.44, 5.96);
  for (const x of [-2.85, 2.85]) h.box(ice, x, 0, 0, 0.055, 0.05, 6);
  if (k === "ring" || k === "scope" || k === "dock") {
    for (let j = 0; j < 3; j++)
      h.add(new T.TorusGeometry(2 - j * 0.18, 0.12, 8, 36), j === 1 ? ice : white, 0, 2.2, j * 0.36);
  } else if (["hull", "glass", "hab", "tube", "lock"].includes(k)) {
    for (const x of [-2.7, 2.7]) h.box(white, x, 2, 0, 0.28, 4, 5.8);
    h.box(steel, 0, 4, 0, 5.7, 0.18, 6);
    h.box(ice, 0, 3.86, 0, 4, 0.06, 0.18);
    if (k === "hull") h.box(white, 0, 2, -2.87, 5.6, 4, 0.26);
  } else if (k === "solar" || k === "radiator") {
    for (let j = -3; j <= 3; j++) h.box(k === "solar" ? 0x295ca4 : steel, j * 0.74, 2, 0, 0.65, 3, 0.21);
  } else if (k !== "deck") {
    h.tube(black, 0.64, 1.72, 1.28);
    h.tube(ochre, 1.35, 1.7, 0.2);
    const height = k === "antenna" ? 6 : 2;
    h.tube(steel, height / 2 + 1.4, 0.4, height, 1.12);
    for (let j = 0; j < 5; j++) h.tube(k === "smelt" ? gold : ice, 1.6 + j * 0.32, 1.23, 0.076);
  }
  if (k === "scope") {
    for (const sign of [-1, 1]) {
      h.box(steel, sign * 2.22, 1.3, 0, 0.31, 2.67, 1.34);
      h.box(gold, sign * 2.22, 2.56, 0, 0.37, 0.15, 1.47);
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      h.box(ochre, Math.sin(a) * 1.97, 2.2 + Math.cos(a) * 1.97, 0, 0.26, 0.37, 1.6, -a);
    }
    h.add(new T.SphereGeometry(1.5, 24, 10).scale(1, 1, 0.22), 0x357dba, 0, 2.2, 0);
  }
  if (k === "lab")
    for (let j = 0; j < 3; j++)
      h.add(new T.TorusGeometry(2, 0.077, 8, 48).rotateY((j * Math.PI) / 3), j === 1 ? ice : white, 0, 3, 0);
  if (k === "smelt" || k === "refine" || k === "assemble" || k === "extractor") {
    for (const sign of [-1, 1]) {
      const x = sign * 1.74;
      if (k === "refine")
        for (let j = 0; j < 5; j++)
          h.add(new T.CylinderGeometry(0.45, 0.45, 0.94, 12), j === 2 ? ice : steel, x, 0.48 + j * 0.95, 0);
      else if (k === "smelt")
        for (let j = -2; j <= 2; j++) h.box(j === 0 ? gold : ochre, x, 1.52, j * 0.53, 0.24, 2.88, 0.43);
      else {
        h.box(white, x, 1.86, 0, 0.35, 3.72, 0.66);
        h.box(ochre, x * 0.79, 3.99, 0, 0.39, 1.89, 0.45, sign * 0.86);
        h.box(ice, x, 1.72, 0.37, 0.17, 2.83, 0.11);
      }
    }
  }
  const mesh = alloy(h);
  mesh.position.set(p.x, 0, p.z);
  mesh.rotation.y = (-p.rot * Math.PI) / 2;
  return mesh;
}
