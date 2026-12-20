/** Quick-bar keys 1–8. */
export const SLOTS = ["slot1", "slot2", "slot3", "slot4", "slot5", "slot6", "slot7", "slot8"] as const;

const ACTIONS = [
  ...["forward", "back", "left", "right", "jump", "sprint", "crouch", "primary", "secondary", "menu", "rotate", "mark"],
  ...[
    "firstJob",
    "orbit",
    "horizon",
    "aura",
    "auraMode",
    "scan",
    "inspect",
    "holster",
    "interact",
    "debug",
    "map",
    "tech",
    "guide",
    "blueprints",
    "escape",
    "dismantle",
    "players",
    "light",
    "pick",
  ],
  ...["nudgeFwd", "nudgeBack", "nudgeLeft", "nudgeRight", "sweep"],
  ...["copyConfig", "pasteConfig", "zoop", "raise", "lower"],
] as const;
/** Raw input → game actions: `pressed()` reads a per-frame edge set for one-shot actions, `down()` held ones. */
export type Action = (typeof ACTIONS)[number] | (typeof SLOTS)[number];

export const KEYMAP: Record<string, Action> = {
  KeyY: "firstJob",
  KeyO: "orbit",
  KeyJ: "horizon",
  KeyW: "forward",
  ArrowUp: "nudgeFwd",
  KeyS: "back",
  ArrowDown: "nudgeBack",
  KeyA: "left",
  ArrowLeft: "nudgeLeft",
  KeyD: "right",
  ArrowRight: "nudgeRight",
  Space: "jump",
  ShiftLeft: "sprint",
  ShiftRight: "sprint",
  ControlLeft: "sweep",
  ControlRight: "sweep",
  KeyC: "crouch",
  KeyF: "inspect",
  KeyE: "interact",
  KeyQ: "menu",
  KeyR: "rotate",
  KeyT: "mark",
  KeyU: "aura",
  KeyV: "scan",
  KeyM: "map",
  KeyK: "tech",
  KeyG: "guide",
  KeyB: "blueprints",
  Escape: "escape",
  BracketLeft: "lower",
  BracketRight: "raise",
  KeyX: "dismantle",
  KeyZ: "zoop",
  KeyL: "light",
  KeyH: "holster",
  PageUp: "raise",
  PageDown: "lower",
  ...Object.fromEntries(SLOTS.map((a, i) => [`Digit${i + 1}`, a])),
  F3: "debug",
  Tab: "players",
};
/** With SHIFT held these keys copy and paste a machine's settings (instead of crouching and scanning). */
export const SHIFTED: Record<string, Action> = { KeyU: "auraMode", KeyC: "copyConfig", KeyV: "pasteConfig" };
/** Mouse buttons: left, middle (eyedropper) and right. */
export const BUTTONS: Record<number, Action> = { 0: "primary", 1: "pick", 2: "secondary" };

export const alternate: Partial<Record<Action, Action>> = {
  forward: "nudgeFwd",
  back: "nudgeBack",
  left: "nudgeLeft",
  right: "nudgeRight",
};
