import { t } from "../../shared/i18n/t";

/** Keyboard-only entry keeps pointer lock and prevents gameplay shortcuts while typing. */
export function entry(title: string, max: number, value = "", readOnly = false) {
  return new Promise<string | undefined>((resolve) => {
    const panel = document.createElement("div");
    panel.style.cssText =
      "position:fixed;inset:0;display:grid;place-content:center;gap:16px;background:#01121dcc;color:#7aeeff;font:bold 18px sans-serif;z-index:10000";
    const field = document.createElement("input");
    field.style.cssText =
      "font:20px sans-serif;color:white;background:#092633;border:1px solid #44e6ff;padding:14px;width:min(500px,75vw);user-select:text";
    field.maxLength = max;
    field.value = value;
    field.readOnly = readOnly;
    field.setAttribute("aria-label", title);
    const hint = document.createElement("small");
    hint.textContent = t(readOnly ? "fieldMore.beCopy" : "fieldMore.beSave");
    panel.append(title, field, hint);
    document.body.append(panel);
    field.focus();
    field.select();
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
      if (e.key === "Tab") e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") cancel();
      if (e.key === "Enter" && !e.isComposing && (readOnly || field.value.trim())) finish(field.value.trim());
    };
  });
}
