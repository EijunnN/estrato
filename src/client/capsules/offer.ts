import { altDef } from "../../shared/capsules/alts";
import { altLine } from "./capsulePrompt";

/**
 * The black box's choice: its recipes as cards, picked with 1, 2 or 3 (Esc: later). Keyboard only, like the name
 * prompt of blueprints, so the pointer stays locked and no gameplay shortcut fires meanwhile.
 */
export function chooseAlt(offer: string[]): Promise<string | undefined> {
  return new Promise((resolve) => {
    const panel = document.createElement("div");
    panel.style.cssText =
      "position:fixed;inset:0;display:grid;place-content:center;gap:14px;background:#01121dd9;color:#dcf8ff;font:16px 'Chakra Petch',sans-serif;z-index:10000";
    const title = document.createElement("div");
    title.textContent = "CAJA NEGRA  /  ELIGE UNA RECETA ALTERNATIVA PARA LA COLONIA";
    title.style.cssText = "color:#ffc04a;font-weight:700;font-size:20px;letter-spacing:1px";
    panel.append(title);
    offer.forEach((id, i) => {
      const card = document.createElement("div");
      card.style.cssText =
        "border:1px solid #ffc04a;background:#0a2230;padding:12px 16px;width:min(760px,84vw);display:grid;gap:4px";
      const name = document.createElement("b");
      name.textContent = `[${i + 1}]  ALT · ${altDef(id)?.name ?? id}`;
      name.style.color = "#ffc04a";
      const line = document.createElement("span");
      line.textContent = altLine(id);
      card.append(name, line);
      panel.append(card);
    });
    const field = document.createElement("input");
    field.readOnly = true;
    field.setAttribute("aria-label", "Elegir receta alternativa");
    field.style.cssText = "opacity:0;height:1px;border:0;padding:0";
    const hint = document.createElement("small");
    hint.textContent = `1–${offer.length} elegir · Esc decidir más tarde`;
    panel.append(hint, field);
    document.body.append(panel);
    field.focus();
    const finish = (value?: string) => {
      panel.remove();
      document.removeEventListener("pointerlockchange", cancel);
      window.removeEventListener("mousedown", mouse, true);
      resolve(value);
    };
    const cancel = () => finish();
    const mouse = (e: MouseEvent) => {
      e.stopPropagation();
      if (e.button === 2) cancel();
      else e.preventDefault();
    };
    window.addEventListener("mousedown", mouse, true);
    document.addEventListener("pointerlockchange", cancel);
    field.onkeydown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const picked = offer[Number(e.key) - 1];
      if (e.key === "Escape") cancel();
      else if (picked) finish(picked);
    };
  });
}
