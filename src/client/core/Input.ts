/**
 * Raw input → game actions. Keeps a per-frame "pressed" edge set so systems
 * can query `pressed()` for one-shot actions and `down()` for held ones.
 */
export type Action =
  | "forward"
  | "back"
  | "left"
  | "right"
  | "jump"
  | "sprint"
  | "crouch"
  | "primary"
  | "inspect"
  | "holster"
  | "interact"
  | "debug"
  | "players";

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
  KeyH: "holster",
  Digit1: "holster",
  F3: "debug",
  Tab: "players",
};

export class Input {
  private held = new Set<Action>();
  private edges = new Set<Action>();
  /** Edges for the fixed-step simulation (a frame may run 0..n fixed steps). */
  private fixedEdges = new Set<Action>();
  private mdx = 0;
  private mdy = 0;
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
    const a = KEYMAP[e.code];
    if (!a) return;
    if (a === "players" || a === "debug" || (this.locked && (a === "crouch" || a === "jump"))) e.preventDefault();
    if (!this.locked && a !== "debug" && a !== "players") return;
    this.press(a);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const a = KEYMAP[e.code];
    if (a) this.held.delete(a);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (!this.locked) return;
    if (e.button === 0) this.press("primary");
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.held.delete("primary");
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.locked) return;
    // Guard against the occasional huge spike some browsers emit on lock.
    if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return;
    this.mdx += e.movementX;
    this.mdy += this.invertY ? -e.movementY : e.movementY;
  };
}
