import { BEATS, DAWN, ROLES, requirements } from "../../../shared/horizon/dawn";
import type { HorizonCommand } from "../../../shared/horizon/model";
import { t as tr } from "../../../shared/i18n/t";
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
        `${meter(
          q.name.toUpperCase(),
          q.k,
          q.ok ? tr("deepUi.dwDone") : `${Math.round(q.k * 100)}%`,
          q.ok ? "mint" : "amber",
        )}<p class="${q.ok ? "ok" : "dim"}">${q.text}</p>`,
    )
    .join("");
  if (d.done) {
    const m = d.summary;
    const done = m
      ? tr("deepUi.dwHappenedAt", { h: Math.floor(m.clock / 3600), m: Math.floor((m.clock % 3600) / 60) })
      : tr("deepUi.dwHappened");
    side = `<h4>${tr("deepUi.dwInService")}</h4><p class="ok">${done}</p><p>${tr("deepUi.dwKeepOn")}</p><p class="dim">${tr("deepUi.dwReplayNote")}</p>`;
    actions.push([tr("deepUi.dwReplay"), { op: "arm", index: -1 }]);
  } else if (d.at) {
    const t = Math.max(0, c.t - d.at);
    side = `<h4>${tr("deepUi.dwRunning")}</h4>${meter(tr("deepUi.dawnFirst"), t / DAWN.S, `${Math.ceil(DAWN.S - t)} s`, "amber")}${BEATS.map((b) => `<p class="${t >= b.t ? "ok" : "dim"}">${b.name}</p>`).join("")}`;
  } else if (c.pending && !c.free) {
    side = `<h4>${tr("industry.beacon")}</h4><p>${tr("industry.gate")}</p>`;
  } else {
    const ready = reqs.every((q) => q.ok);
    const here = REGION[c.zone] ?? "ground";
    side = `<h4>${tr("deepUi.dwConsole")}</h4><p>${tr(ready ? "deepUi.dwReady" : "deepUi.dwLocked")}</p>`;
    ROLES.forEach((r, i) => {
      const at = d.armed[i] ?? 0;
      const left = at ? Math.max(0, at + DAWN.ARM_S - h.clock) : 0;
      const wait =
        at > h.clock
          ? tr("deepUi.dwAssist", { s: Math.ceil(at - h.clock) })
          : tr("deepUi.dwArmed", { s: Math.ceil(left) });
      side += `<div class="hz-row keys${at ? " sel" : ""}"><b>${r.name}</b><span>${tr("deepUi.dwFrom", { where: r.where })}</span><span>${at ? `${d.by[i]} · ${wait}` : tr("deepUi.dwUnturned")}</span><i></i></div>`;
      if (ready && !at)
        actions.push([
          r.zone === here
            ? tr("deepUi.dwTurn", { name: r.name })
            : tr("deepUi.dwTurnAssist", { name: r.name, s: DAWN.ASSIST_S }),
          { op: "arm", index: i },
        ]);
    });
    side += `<p class="dim">${tr(here === "deep" ? "deepUi.dwHereDeep" : here === "station" ? "deepUi.dwHereStation" : "deepUi.dwHereGround")}</p>`;
  }
  side += `<p class="dim">${tr(c.dawn.calm ? "deepUi.dwFlashOn" : "deepUi.dwFlashOff")}</p>`;
  return {
    title: tr("deepUi.dwTitle"),
    body: `<div class="hz-cols"><div class="hz-list">${list}</div><div class="hz-side">${side}</div></div>`,
    actions,
    tip: tr("deepUi.dwTip"),
  };
}
