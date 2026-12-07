/** Left menu navigation: shows the panel matching the clicked item. */
export function bindMenuNav() {
  const items = [...document.querySelectorAll<HTMLButtonElement>(".nav-item")];
  const panels = [...document.querySelectorAll<HTMLElement>(".panel")];
  for (const btn of items) {
    btn.addEventListener("click", () => {
      for (const b of items) b.classList.toggle("active", b === btn);
      for (const p of panels) p.hidden = p.dataset.panel !== btn.dataset.panel;
    });
  }
}
