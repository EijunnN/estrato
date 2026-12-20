import type { Entry } from "../catalog";
import { create } from "../model";
import { normalize, review, states } from "../review/data";
import { el, input, select } from "../ui";
import { draw, thumbnail } from "./scene";

const cache = new Map<string, string>();
const queue = new Set<HTMLImageElement>();
const observer = new IntersectionObserver(
  (rows) => {
    for (const r of rows) {
      const img = r.target as HTMLImageElement;
      if (r.isIntersecting) queue.add(img);
      else queue.delete(img);
    }
  },
  { root: document.querySelector("nav") },
);
export function gallery(rows: Entry[], active: () => Entry, choose: (e: Entry) => void) {
  const nav = document.querySelector("nav")!;
  function renderThumb() {
    const img = queue.values().next().value;
    if (img) {
      queue.delete(img);
      observer.unobserve(img);
      const id = img.dataset.key!;
      if (img.isConnected) {
        try {
          const item = create(rows.find((e) => e.id === id)!, 195);
          try {
            img.src = thumbnail(item.group);
            cache.set(id, img.src);
          } finally {
            item.dispose();
            draw();
          }
        } catch (e) {
          console.error(id, e);
        }
      }
    }
    requestAnimationFrame(renderThumb);
  }
  requestAnimationFrame(renderThumb);
  for (const [id, key] of [
    ["category", "category"],
    ["block", "block"],
  ] as const) {
    for (const name of [...new Set(rows.map((r) => r[key]))].sort()) select(id).add(new Option(name, name));
  }
  function list() {
    const q = normalize(input("search").value),
      cat = select("category").value,
      block = select("block").value,
      filter = select("filter").value;
    queue.clear();
    observer.disconnect();
    nav.replaceChildren();
    let reviewed = 0;
    for (const e of q ? [...rows].sort((a, b) => Number(b.id === q) - Number(a.id === q)) : rows) {
      const status = review(e.id).status;
      if (status !== states[0]) reviewed++;
      if (
        !normalize(`${e.name} ${e.id}`).includes(q) ||
        (cat && e.category !== cat) ||
        (block && e.block !== block) ||
        (filter && status !== filter)
      )
        continue;
      const button = document.createElement("button"),
        img = new Image(),
        label = document.createElement("span"),
        dot = document.createElement("em");
      img.alt = "";
      img.dataset.key = e.id;
      label.textContent = e.name;
      dot.textContent = "•";
      dot.title = status;
      dot.style.color = ["#607384", "#6be9ae", "#ffe579", "#ffa555", "#ff6671"][states.indexOf(status)];
      button.title = `${e.id} · ${status}`;
      button.classList.toggle("active", active() === e);
      button.onclick = () => {
        choose(e);
        nav.querySelector(".active")?.classList.remove("active");
        button.classList.add("active");
      };
      button.append(img, label, dot);
      nav.append(button);
      if (cache.has(e.id)) img.src = cache.get(e.id)!;
      else observer.observe(img);
    }
    el("count").textContent = `${nav.childElementCount} modelos`;
    el("progress").textContent = `${reviewed} / ${rows.length} revisados`;
  }
  for (const id of ["search", "category", "block", "filter"]) el(id).oninput = list;
  return list;
}
