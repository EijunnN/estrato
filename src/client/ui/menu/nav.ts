import { byId } from "../dom";

/** Left menu navigation: shows the panel matching the clicked item. */
export function bindMenuNav(play: () => void) {
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.repeat || e.isComposing || e.defaultPrevented) return;
    if (byId("menu").hidden || byId("panel-play").hidden || !byId("report").hidden) return;
    if (document.activeElement === document.body || document.activeElement instanceof HTMLInputElement) play();
  });
  const items = [...document.querySelectorAll<HTMLButtonElement>(".nav-item")];
  const panels = [...document.querySelectorAll<HTMLElement>(".panel")];
  for (const btn of items) {
    btn.setAttribute("aria-pressed", String(btn.classList.contains("active")));
    btn.setAttribute("aria-controls", `panel-${btn.dataset.panel}`);
    btn.addEventListener("click", () => {
      for (const b of items) {
        b.classList.toggle("active", b === btn);
        b.setAttribute("aria-pressed", String(b === btn));
      }
      for (const p of panels) p.hidden = p.dataset.panel !== btn.dataset.panel;
    });
  }
}
