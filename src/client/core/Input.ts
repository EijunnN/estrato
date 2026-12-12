/** Quick-bar keys 1–8. */
export const SLOTS = ["slot1", "slot2", "slot3", "slot4", "slot5", "slot6", "slot7", "slot8"] as const;

const ACTIONS = [
  ...["forward", "back", "left", "right", "jump", "sprint", "crouch", "primary", "secondary", "menu", "rotate", "mark"],
  ...[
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
  ...["copyConfig", "pasteConfig", "zoop", "raise", "lower"],
] as const;
/** Raw input → game actions: `pressed()` reads a per-frame edge set for one-shot actions, `down()` held ones. */
export type Action = (typeof ACTIONS)[number] | (typeof SLOTS)[number];

const KEYMAP: Record<string, Action> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  Space: "jump",
  ShiftLeft: "sprint",
  ShiftRight: "sprint",
  ControlLeft: "crouch",
  KeyC: "crouch",
  KeyF: "inspect",
  KeyE: "interact",
  KeyQ: "menu",
  KeyR: "rotate",
  KeyT: "mark",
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
const SHIFTED: Record<string, Action> = { KeyC: "copyConfig", KeyV: "pasteConfig" };
/** Mouse buttons: left, middle (eyedropper) and right. */
const BUTTONS: Record<number, Action> = { 0: "primary", 1: "pick", 2: "secondary" };

export class Input {
  private held = new Set<Action>();
  private edges = new Set<Action>();
  /** Edges for the fixed-step simulation (a frame may run 0..n fixed steps). */
  private fixedEdges = new Set<Action>();
  private mdx = 0;
  private mdy = 0;
  private wheel = 0;
  /** While set, key presses go here first (e.g. typing in the wrist menu's search); return true to swallow. */
  textSink: ((e: KeyboardEvent) => boolean) | null = null;
  sensitivity = 0.0022;
  invertY = false;
  locked = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", () => this.held.clear());
    canvas.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    document.addEventListener("mousemove", this.onMouseMove);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    const wheel = (e: WheelEvent) => {
      if (this.locked) this.wheel += Math.sign(e.deltaY);
    };
    window.addEventListener("wheel", wheel, { passive: true });
    document.addEventListener("pointerlockchange", () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) this.held.clear();
    });
  }

  requestLock() {
    if (this.locked) return;
    // Raw (unaccelerated) mouse where supported; fall back silently. Can fail without a user gesture.
    Promise.resolve(this.canvas.requestPointerLock({ unadjustedMovement: true }))
      .catch(() => this.canvas.requestPointerLock())
      .catch(() => {});
  }

  down(a: Action) {
    return this.held.has(a);
  }

  pressed(a: Action) {
    return this.edges.has(a);
  }

  /** One-shot query for fixed-step code; survives frames with no fixed step. */
  pressedFixed(a: Action) {
    return this.fixedEdges.has(a);
  }

  /** Call after each fixed simulation step. */
  endFixed() {
    this.fixedEdges.clear();
  }

  /** Mouse delta accumulated since last call (radians). */
  consumeLook(): [number, number] {
    const r: [number, number] = [this.mdx * this.sensitivity, this.mdy * this.sensitivity];
    this.mdx = this.mdy = 0;
    return r;
  }

  /** Mouse wheel steps since last call (+ = down). */
  consumeWheel(): number {
    const w = this.wheel;
    this.wheel = 0;
    return w;
  }

  /** Raw mouse delta in pixels since last call (for on-screen cursors). */
  consumePointer(): [number, number] {
    const r: [number, number] = [this.mdx, this.mdy];
    this.mdx = this.mdy = 0;
    return r;
  }

  /** Call once at the end of each rendered frame. */
  endFrame() {
    this.edges.clear();
  }

  private press(a: Action) {
    if (!this.held.has(a)) {
      this.edges.add(a);
      this.fixedEdges.add(a);
    }
    this.held.add(a);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.locked && this.textSink?.(e)) {
      e.preventDefault();
      return;
    }
    const a = (e.shiftKey ? SHIFTED[e.code] : undefined) ?? KEYMAP[e.code];
    if (!a) return;
    if (a === "players" || a === "debug" || (this.locked && (a === "crouch" || a === "jump"))) e.preventDefault();
    if (!this.locked && a !== "debug" && a !== "players") return;
    this.press(a);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    for (const a of [KEYMAP[e.code], SHIFTED[e.code]]) if (a) this.held.delete(a);
  };

  private onMouseDown = (e: MouseEvent) => {
    const a = BUTTONS[e.button];
    if (!this.locked || !a) return;
    if (a === "pick") e.preventDefault(); // no autoscroll
    this.press(a);
  };

  private onMouseUp = (e: MouseEvent) => {
    const a = BUTTONS[e.button];
    if (a) this.held.delete(a);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.locked) return;
    // Guard against the occasional huge spike some browsers emit on lock.
    if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return;
    this.mdx += e.movementX;
    this.mdy += this.invertY ? -e.movementY : e.movementY;
  };
}
