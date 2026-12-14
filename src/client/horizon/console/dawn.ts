import { BEATS, DAWN, ROLES, requirements } from "../../../shared/horizon/dawn";
import type { HorizonCommand } from "../../../shared/horizon/model";
import type { Ctx, Page } from "./Console";
import { meter } from "./svg";

type Order = Omit<HorizonCommand, "t">;
const REGION: Record<string, string> = {
  station: "station",
  eva: "station",
  deep: "deep",
  umbra: "deep",
  ground: "ground",
};

/** G8.4: what the crown still has to prove, the three keys of the commissioning, and afterwards its replay. */
export function dawnPage(c: Ctx): Page {
  const { h } = c;
  const d = h.dawn;
  const reqs = requirements(h);
  const actions: [string, Order][] = [];
  let side = "";
  const list = reqs
    .map(
      (q) =>
        meter(q.name.toUpperCase(), q.k, q.ok ? "CUMPLIDO" : `${Math.round(q.k * 100)}%`, q.ok ? "mint" : "amber") +
        `<p class="${q.ok ? "ok" : "dim"}">${q.text}</p>`,
    )
    .join("");
  if (d.done) {
    const m = d.summary;
    side = `<h4>CORONA DE HORIZONTE · EN SERVICIO</h4><p class="ok">El primer amanecer ya ocurrió en esta sala${m ? `, a las ${Math.floor(m.clock / 3600)} h ${Math.floor((m.clock % 3600) / 60)} min del proyecto` : ""}.</p><p>La corona, la estación y los receptores siguen funcionando con su infraestructura real: puedes ampliarlos, pararlos o desmontarlos.</p><p class="dim">La repetición es local: no cambia nada en el servidor ni vuelve a dar recompensas.</p>`;
    actions.push(["Repetir la secuencia (solo en tu pantalla)", { op: "arm", index: -1 }]);
  } else if (d.at) {
    const t = Math.max(0, c.t - d.at);
    side = `<h4>SECUENCIA EN CURSO</h4>${meter("PRIMER AMANECER", t / DAWN.S, `${Math.ceil(DAWN.S - t)} s`, "amber")}${BEATS.map((b) => `<p class="${t >= b.t ? "ok" : "dim"}">${b.name}</p>`).join("")}`;
  } else {
    const ready = reqs.every((q) => q.ok);
    const here = REGION[c.zone] ?? "ground";
    side = `<h4>CONSOLA DE PUESTA EN MARCHA</h4><p>${ready ? "Tres estaciones de mando, una por región. Cuando las tres llaves estén giradas a la vez, la secuencia empieza para todos." : "Las llaves se desbloquean cuando los cinco requisitos estén cumplidos."}</p>`;
    ROLES.forEach((r, i) => {
      const at = d.armed[i] ?? 0;
      const left = at ? Math.max(0, at + DAWN.ARM_S - h.clock) : 0;
      const wait =
        at > h.clock ? `AURA asiste · ${Math.ceil(at - h.clock)} s` : `lista · caduca en ${Math.ceil(left)} s`;
      side += `<div class="hz-row keys${at ? " sel" : ""}"><b>${r.name}</b><span>desde ${r.where}</span><span>${at ? `${d.by[i]} · ${wait}` : "sin girar"}</span><i></i></div>`;
      if (ready && !at)
        actions.push([
          `Girar llave de ${r.name}${r.zone === here ? "" : ` · asistida por AURA (${DAWN.ASSIST_S} s)`}`,
          { op: "arm", index: i },
        ]);
    });
    side += `<p class="dim">Estás en ${here === "deep" ? "la base profunda" : here === "station" ? "la estación" : "la superficie"}. En solitario puedes girar las tres: AURA cubre las otras regiones.</p>`;
  }
  side += `<p class="dim">T durante la secuencia: destellos y vibración ${c.dawn.calm ? "reducidos (activo)" : "reducidos"} · F: vista cinematográfica</p>`;
  return {
    title: "Amanecer",
    body: `<div class="hz-cols"><div class="hz-list">${list}</div><div class="hz-side">${side}</div></div>`,
    actions,
    tip: "Requisitos medidos por el servidor",
  };
}
