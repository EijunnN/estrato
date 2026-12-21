import { t } from "../../../shared/i18n/t";
import type { Journal } from "./Journal";

function time(seconds: number) {
  const n = Math.floor(seconds);
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map((v) => String(v).padStart(2, "0")).join(":");
}
export function journalPage(j: Journal) {
  const h = j.data;
  const info = `<section><h3>${t("operator.journal")}</h3><p>${t("operator.privacy")}</p>
 <button id="consent">${t(h ? "operator.erase" : "operator.optIn")}</button>
 ${j.failed ? `<p><strong>${t("operator.unavailable")}</strong></p>` : ""}<p>${t("operator.idlePolicy")}</p>`;
  if (!h) return `${info}</section>`;
  const history = h.visits
    .map((v, i) => {
      const previous = h.visits[i - 1];
      const days = previous ? Math.floor((v.start - previous.end) / 86400000) : 0;
      return `<p>${new Date(v.start).toLocaleDateString()} · ${v.from} → ${v.to} · ${time(v.seconds)}${days > 0 ? ` · ${t("operator.returning", { n: days })}` : ""}</p>`;
    })
    .reverse()
    .join("");
  return `${info}<h3>${t("operator.sessions", { n: h.count })}</h3>
 <p>${t("operator.solo")} · ${time(h.solo)}<br>${t("operator.coop")} · ${time(h.coop)}</p>
 <p>${t("operator.firstLine")} · ${h.first === undefined ? "—" : time(h.first)}</p>
 <p>${t("operator.breaks", { n: h.broken })}<br>${t("operator.attempts", { n: h.projects })}</p></section>
 <section>${h.phases.map((v, n) => (v ? `<div class="quota"><span>${t("operator.phaseLabel", { n })}</span><b>${time(v)}</b></div>` : "")).join("")}
 <h3>${t("operator.history")}</h3>${history}</section>`;
}
