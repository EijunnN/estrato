import type { Entry } from "../catalog";
export const states = ["Pendiente", "Aprobado", "Mejorable", "Remodelar", "Rehacer"];
export type Review = { status: string; notes: string };
export type View = {
  pose: number[];
  light: number;
  hue: number;
  state: number;
  lod: number;
  flags: string[];
  pins: string[];
  copies?: string;
};
export function parseView(raw: string | null): View | undefined {
  try {
    const v = JSON.parse(raw ?? "null");
    if (
      v &&
      (v.copies === undefined || ["1", "10", "100", "500", "1000"].includes(v.copies)) &&
      Array.isArray(v.pose) &&
      v.pose.length === 6 &&
      v.pose.every((x: unknown) => typeof x === "number" && Number.isFinite(x) && Math.abs(x) < 1e6) &&
      [v.light, v.state, v.lod, v.hue].every((x, i) => Number.isInteger(x) && x >= 0 && x <= [6, 2, 1, 359][i]) &&
      Array.isArray(v.pins) &&
      v.pins.length <= 3 &&
      [v.flags, v.pins].every((a) => Array.isArray(a) && a.length <= 4 && a.every((x) => typeof x === "string"))
    )
      return v;
  } catch {}
}
export const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
export function brief(e: Entry, r: Review, url: string) {
  return [
    "ESTRATO · REVISIÓN DE MODELO",
    `${e.name} · ${e.id}`,
    r.status,
    e.file,
    e.source,
    url,
    r.notes || "Revisar el acabado visual.",
    "Conservar escala, conexiones y comportamiento. Comparar desde la misma vista.",
  ]
    .filter(Boolean)
    .join("\n");
}
export function review(id: string): Review {
  try {
    const r = JSON.parse(localStorage.getItem(`studio:${id}`) ?? "null");
    if (r && states.includes(r.status) && typeof r.notes === "string") return r;
  } catch {}
  return { status: states[0], notes: "" };
}
export type ImageRecord = { src: string; view?: View };
export function image(key: string, record?: ImageRecord | null) {
  return new Promise<ImageRecord | undefined>((resolve, reject) => {
    const open = indexedDB.open("estrato-art", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("images");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result,
        t = db.transaction("images", record === undefined ? "readonly" : "readwrite"),
        s = t.objectStore("images");
      const q = record === undefined ? s.get(key) : record ? s.put(record, key) : s.delete(key);
      t.oncomplete = () => {
        db.close();
        resolve(record === undefined ? q.result : (record ?? undefined));
      };
      t.onabort = () => {
        db.close();
        reject(t.error);
      };
    };
  });
}
