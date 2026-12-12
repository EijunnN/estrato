import type { MachineState } from "../../../shared/net/protocol";
import { isBattery, networkStats } from "../../../shared/rules/network";
import type { Session } from "../../session/Session";

export function colonyMetrics(
  machines: MachineState[],
  counts: {
    structures: number;
    belts: number;
    pipes: number;
    rails: number;
    trains: number;
    tech: number;
    operators: number;
  },
) {
  // Storage discharge is available to consumers but is not generated power.
  const kw = networkStats(machines.filter((m) => !isBattery(m))).usedKW;
  return [
    ["Máquinas operativas", machines.filter((m) => m.working && !m.standby).length],
    ["Estructuras", counts.structures],
    ["Generación actual", kw >= 1000 ? `${+(kw / 1000).toFixed(2)} MW` : `${+kw.toFixed(1)} kW`],
    ["Cintas", counts.belts],
    ["Tuberías", counts.pipes],
    ["Tramos de vía", counts.rails],
    ["Drones desplegados", machines.filter((m) => m.type === "drone_port" && m.hasDrone).length],
    ["Trenes", counts.trains],
    ["Tecnologías", counts.tech],
    ["Operadores", counts.operators],
  ] as const;
}
export class ColonySummary {
  readonly dialog = document.createElement("dialog");
  readonly banner = document.createElement("div");
  constructor(private readonly resume: () => void) {
    const d = this.dialog;
    d.id = "colony-summary";
    d.setAttribute("aria-labelledby", "colony-title");
    d.innerHTML = `<header>◈ &nbsp; CONTROL ORBITAL &nbsp; / &nbsp; 04 · 04</header>
 <h1 id="colony-title">PROYECTO ESTRATO <strong>COMPLETADO</strong></h1>
 <p></p><dl></dl><button type="button">SEGUIR JUGANDO &nbsp; ›</button>`;
    const close = () => {
      d.close();
      this.resume();
    };
    d.querySelector("button")!.onclick = close;
    d.onkeydown = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    d.oncancel = (e) => {
      e.preventDefault();
      close();
    };
    this.banner.id = "orbital-cue";
    this.banner.hidden = true;
    this.banner.innerHTML = "<span>PROYECTO ESTRATO · IGNICIÓN ORBITAL</span><b></b>";
    document.body.append(this.banner, d);
  }
  cue(text: string) {
    if (this.banner.hidden === !!text) this.banner.hidden = !text;
    const b = this.banner.querySelector("b")!;
    if (b.textContent !== text) b.textContent = text;
  }
  show(s: Session, by: string, operators: number, replay: boolean) {
    const d = this.dialog;
    const metrics = colonyMetrics([...s.machines.footprints()], {
      structures: s.structures.all.size,
      belts: s.belts.laid.size,
      pipes: s.pipes.laid.size,
      rails: s.railway.track.laid.size,
      trains: Array.from(s.railway.trains.marks()).length,
      tech: s.tech.unlocked.length,
      operators,
    });
    const credit = replay ? "REPETICIÓN LOCAL DE" : "LANZADO POR";
    d.querySelector("p")!.textContent = `★ COLONIA ESTRATO OPERATIVA · ${credit} ${by}`;
    d.querySelector("dl")!.innerHTML = metrics
      .map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`)
      .join("");
    s.menu.close();
    d.showModal();
    if (document.pointerLockElement) document.exitPointerLock();
  }
}
