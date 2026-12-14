import { mark } from "../i18n/dom";
import type { Input } from "./Input";

/** Browsers can release pointer lock before reporting a focus change. */
export function pauseState(open: boolean, event: "capture" | "release" | "escape", active: boolean) {
  if (event === "capture") return false;
  return open || (event === "escape" && active);
}
export function bindPlayFocus(input: Input, blocked: () => boolean, pause: (open: boolean) => void) {
  const hint = document.createElement("div");
  hint.id = "capture-hint";
  mark(hint, "hudMore.captureHint");
  document.body.append(hint);

  let open = false;
  const active = () => document.hasFocus() && !document.hidden && !blocked();
  function refresh() {
    hint.hidden = open || input.locked || !active();
  }
  function show(value: boolean) {
    if (open !== value) pause(value);
    open = value;
    refresh();
  }
  window.addEventListener("blur", () => {
    hint.hidden = true;
  });
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  document.addEventListener("pointerlockerror", refresh);
  document.addEventListener("pointerlockchange", () => {
    show(pauseState(open, input.locked ? "capture" : "release", active()));
  });
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.repeat || e.defaultPrevented || open || !pauseState(open, "escape", active())) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (input.locked) document.exitPointerLock();
    show(true);
  });
  refresh();
}
