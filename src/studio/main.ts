import { type Catalog, catalog, type Entry } from "./catalog";
import { libraries } from "./model";
import { parseView, type View } from "./review/data";
import { exitCompare, reviews } from "./review/panel";
import { checked, copy, el, input, notify, select } from "./ui";
import { gallery } from "./view/gallery";
import { frame, layout } from "./view/layout";
import { controls, fit, pose, restore } from "./view/scene";

const flags = ["ports", "collision", "human", "wire"];
async function start() {
  const data: Catalog = await (await fetch("/studio/catalog")).json();
  const rows = catalog(data);
  await libraries();
  const params = new URLSearchParams(location.search);
  let current = rows.find((e) => e.id === (params.get("model") ?? "pump3")) ?? rows[0],
    pins: Entry[] = [];
  function view(): View {
    return {
      pose: pose(),
      light: select("light").selectedIndex,
      hue: Number(input("hue").value),
      state: select("state").selectedIndex,
      lod: select("lod").selectedIndex,
      flags: flags.filter(checked),
      copies: select("copies").value,
      pins: pins.map((e) => e.id),
    };
  }
  function url() {
    const u = new URL(location.href);
    u.searchParams.set("model", current.id);
    u.searchParams.set("view", JSON.stringify(view()));
    return u.href;
  }
  function apply(v: View) {
    select("light").selectedIndex = v.light;
    input("hue").value = String(v.hue);
    select("state").selectedIndex = v.state;
    select("lod").selectedIndex = v.lod;
    for (const key of flags) input(key).checked = v.flags.includes(key);
    pins = v.pins.flatMap((id) => rows.filter((e) => e.id === id));
    select("copies").value = v.copies ?? "1";
    rebuild(false);
    restore(v.pose);
  }
  function rebuild(reset = true) {
    exitCompare();
    const stress = select("copies").value !== "1";
    const entries = stress ? [current] : [current, ...pins.filter((e) => e !== current)];
    el("pins").replaceChildren();
    for (const e of pins) {
      const b = document.createElement("button");
      b.textContent = `${e.name} ×`;
      b.onclick = () => {
        pins = pins.filter((row) => row !== e);
        rebuild();
      };
      el("pins").append(b);
    }
    el("title").textContent = entries.map((e) => e.name).join("  /  ");
    el("kind").textContent = `${current.category.toUpperCase()} · ${current.id}`;
    el("path").textContent = [
      current.file && `${current.file} · ${(current.size / 1048576).toFixed(2)} MiB por archivo`,
      current.source,
    ]
      .filter(Boolean)
      .join(" · ");
    for (const key of ["ports", "collision"])
      el<HTMLInputElement>(key).disabled = stress || !entries.some((e) => e.kind === "machine");
    select("state").disabled =
      stress ||
      !entries.some((e) => e.kind === "machine" || ["titan", "titan_x", "tanker", "condor", "mole"].includes(e.id));
    select("lod").disabled = !entries.some((e) => e.lod);
    if (select("lod").disabled) select("lod").selectedIndex = 0;
    if (stress) notify("Instancias estáticas del modelo activo. Sin simulación de fábrica.");
    layout(entries, reset);
  }
  function choose(e: Entry) {
    current = e;
    el("message").textContent = "";
    select("copies").value = "1";
    history.replaceState(null, "", `?model=${encodeURIComponent(e.id)}`);
    rebuild();
    void load();
  }
  const list = gallery(rows, () => current, choose);
  const load = reviews(() => current, view, apply, url, list);
  el("pin").onclick = () => {
    if (pins.includes(current)) return notify("Elige otro modelo en la galería");
    if (pins.length >= 3) return notify("Hasta tres modelos fijados");
    pins.push(current);
    rebuild();
    notify("Selecciona otro modelo para comparar");
  };
  el("clear").onclick = () => {
    pins = [];
    rebuild();
  };
  el("center").onclick = () => {
    exitCompare();
    fit();
  };
  el("spin").onclick = () => {
    exitCompare();
    controls.autoRotate = !controls.autoRotate;
    el("spin").classList.toggle("active", controls.autoRotate);
  };
  el("refresh").onclick = () => location.replace(url());
  el("link").onclick = () => copy(url());
  for (const key of [...flags, "hue", "state", "copies", "light", "lod"])
    el(key).onchange = () => rebuild(["human", "copies"].includes(key));
  el("message").textContent = "";
  list();
  const active = document.querySelector<HTMLElement>("nav .active");
  if (active) active.parentElement!.scrollTop = active.offsetTop - active.parentElement!.offsetTop - 80;
  const v = parseView(params.get("view"));
  if (v) apply(v);
  else rebuild();
  void load();
  requestAnimationFrame(frame);
  const signature = (c: Catalog) => c.files.map((f) => f.mtime).join();
  setInterval(async () => {
    try {
      if (signature(await (await fetch("/studio/catalog")).json()) !== signature(data)) {
        el("refresh").classList.add("active");
        el("refresh").textContent = "↻ Nueva versión disponible";
      }
    } catch {}
  }, 4000);
}
window.addEventListener("unhandledrejection", () =>
  notify("No se pudo completar la operación. Revisa el almacenamiento local."),
);
start().catch((e) => {
  console.error(e);
  el("message").textContent = String(e);
});
