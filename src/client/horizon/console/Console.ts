import type { HorizonCommand, HState } from "../../../shared/horizon/model";
import type { Inventory } from "../../../shared/net/protocol";
import type { Input } from "../../core/Input";
import { SLOTS as KEYS } from "../../core/keymap";
import { crownPage } from "./crown";
import { dawnPage } from "./dawn";
import { corrPage, lensPage, probePage } from "./echo";
import { readingPage } from "./reading";
import { tripPage } from "./trip";

type Order = Omit<HorizonCommand, "t">;
/** What a console page reads: the project, the room's seed, the project clock now and who is asking from where. */
export interface Ctx {
  h: HState;
  seed: number;
  t: number;
  stock: Inventory;
  /** The operator can act from here (in the station, or a sandbox). */
  can: boolean;
  /** Where the operator is, whether costs are waived, and the commissioning show (for its replay and options). */
  zone: string;
  free: boolean;
  dawn: { replay(): void; calm: boolean };
  /** Everybody out in the ship or the deep region, and the ground receivers this client knows. */
  crew: { name: string; zone: string }[];
  receivers: { id: number; kw: number }[];
}
export interface Page {
  title: string;
  body: string;
  actions: [string, Order][];
  tip: string;
  /** Rows the cursor (W S, wheel) moves over. */
  rows?: number;
}

/** The science console of Proyecto Horizonte: tabs, one page drawn, numbered actions (as the orbital terminal). */
export class Console {
  open = false;
  page = 0;
  slot = 0;
  private lensIn = 0;
  constructor(private readonly send: (o: Order) => void) {}

  private pages(c: Ctx): Page[] {
    const first: Page = {
      title: "Singularidad",
      body: readingPage(c.h, c.seed, c.t),
      actions: [],
      tip: "Lectura en directo de la simulación",
    };
    const s = this.slot;
    return [first, lensPage(c), probePage(c, s), corrPage(c), tripPage(c, s), crownPage(c, s % 6), dawnPage(c)];
  }

  /** Reads this frame's keys and returns the console's HTML. */
  frame(c: Ctx, i: Input, dt: number) {
    i.nudging = true; // arrows change tab; W A S D belong to the page
    const all = this.pages(c);
    const turn = Number(i.pressed("nudgeRight")) - Number(i.pressed("nudgeLeft"));
    this.page = (this.page + turn + all.length) % all.length;
    if (turn) this.slot = 0;
    const page = all[this.page]!;
    const wheel = Math.sign(i.consumeWheel());
    const rows = this.page === 2 ? 6 : (page.rows ?? 0);
    const step = wheel + Number(i.pressed("back")) - Number(i.pressed("forward"));
    if (rows) this.slot = (((this.slot + step) % rows) + rows) % rows;
    this.lensIn -= dt;
    if (this.page === 1 && c.can && this.lensIn <= 0) {
      const x = Number(i.down("right")) - Number(i.down("left"));
      const y = Number(i.down("forward")) - Number(i.down("back"));
      const k = i.down("sprint") ? 0.03 : 0.011;
      if (x || y) {
        this.send({ op: "lens", x: x * k, y: y * k });
        this.lensIn = 0.066;
      }
    }
    const n = KEYS.findIndex((a) => i.pressed(a));
    const order = n >= 0 ? page.actions[n]?.[1] : undefined;
    if (order?.op === "arm" && order.index === -1) {
      c.dawn.replay();
      this.open = false;
    } else if (order) this.send(order);
    if (i.pressed("secondary")) this.open = false;
    i.consumeLook();
    const tabs = all.map((p, k) => (k === this.page ? `<b>${p.title}</b>` : `<span>${p.title}</span>`)).join("");
    const acts = page.actions.map(([name], k) => `<div class="hz-act"><kbd>${k + 1}</kbd>${name}</div>`).join("");
    const where =
      c.can || this.page > 3
        ? ""
        : '<p class="bad">Solo lectura: las consolas científicas se operan desde la estación.</p>';
    return `<section><small>ESTRATO　/　PROYECTO HORIZONTE DE SUCESOS　　CONSOLA</small><nav>${tabs}</nav>${page.body}${where}<div class="hz-acts">${acts}</div><footer>← →　Pestaña　　${page.tip}　　J　Cerrar</footer></section>`;
  }
}
