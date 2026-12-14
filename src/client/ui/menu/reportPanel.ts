import { getLocale, onLocale } from "../../../shared/i18n/locale";
import { type MsgKey, t } from "../../../shared/i18n/t";
import { translateDom } from "../../i18n/dom";
import { byId } from "../dom";

/** Who is reporting and from where (filled when the report is sent). */
export interface ReportWhere {
  player: string;
  room: string;
  context: Record<string, string | number | undefined>;
}

const MAX = 2000;

const MARKUP = `<form class="report-card" id="r-form" novalidate>
  <h3 data-t="lobbyMore.reportTitle"></h3>
  <p class="hint" data-t="lobbyMore.reportIntro"></p>
  <div class="segmented" id="r-kind"><button type="button" data-v="bug" class="on" data-t="lobbyMore.kindBug"></button><button type="button" data-v="idea" data-t="lobbyMore.kindIdea"></button><button type="button" data-v="other" data-t="lobbyMore.kindOther"></button></div>
  <textarea id="r-msg" maxlength="${MAX}" rows="6" data-t-placeholder="lobbyMore.reportPh"></textarea>
  <p class="hint"><output id="r-count">0 / ${MAX}</output> · <bdi data-t="lobbyMore.reportWho"></bdi></p>
  <p class="error" id="r-error" aria-live="polite"></p>
  <div class="actions"><button type="submit" class="primary" id="r-send"><span data-t="lobbyMore.send"></span></button><button type="button" class="ghost" id="r-cancel" data-t="lobbyMore.cancel"></button></div>
</form>`;

/**
 * The Reportar dialog (#report), opened from the main menu and from the pause screen: a kind (Error, Idea, Otro) and
 * a message, sent to POST /api/report with the player's name, room and context. Typing in it never reaches the game
 * or the menu (Enter would start playing, Tab would list players); Esc or a click beside the card closes it.
 */
export function bindReportPanel(where: () => ReportWhere) {
  const root = document.createElement("div");
  root.id = "report";
  root.hidden = true;
  root.innerHTML = MARKUP;
  translateDom(root);
  document.body.append(root);
  const form = byId("r-form", HTMLFormElement);
  const msg = byId("r-msg", HTMLTextAreaElement);
  const count = byId("r-count");
  const status = byId("r-error");
  const send = byId("r-send", HTMLButtonElement);
  const kinds = [...root.querySelectorAll<HTMLButtonElement>("#r-kind button")];
  let kind = "bug";
  let closing = 0;

  /** What the status line says now, kept as a function so a language change rewrites it. */
  let shown: (() => string) | null = null;
  const say = (text: (() => string) | null, ok = false) => {
    shown = text;
    status.textContent = text?.() ?? "";
    status.classList.toggle("ok", ok);
  };
  const sayKey = (key: MsgKey, ok = false) => say(() => t(key as MsgKey as never), ok);
  onLocale(() => {
    status.textContent = shown?.() ?? "";
  });
  const recount = () => {
    count.textContent = `${msg.value.length} / ${MAX}`;
  };
  const close = () => {
    clearTimeout(closing);
    root.hidden = true;
  };
  const open = () => {
    clearTimeout(closing);
    say(null);
    root.hidden = false;
    msg.focus();
  };

  for (const b of kinds)
    b.addEventListener("click", () => {
      kind = b.dataset.v ?? "bug";
      for (const o of kinds) o.classList.toggle("on", o === b);
    });
  for (const id of ["m-report", "p-report"]) byId(id, HTMLButtonElement).addEventListener("click", open);
  byId("r-cancel", HTMLButtonElement).addEventListener("click", close);
  root.addEventListener("click", (e) => {
    if (e.target === root) close();
  });
  root.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") close();
  });
  msg.addEventListener("input", recount);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (msg.value.trim().length < 10) return sayKey("lobbyMore.reportShort");
    send.disabled = true;
    sayKey("lobbyMore.sending");
    try {
      const res = await fetch(`/api/report?lang=${getLocale()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, message: msg.value, ...where() }),
      });
      const body = (await res.json().catch(() => ({}))) as { id?: number; error?: string };
      if (!res.ok) throw new Error(body.error ?? t("lobbyMore.httpError", { status: res.status }));
      msg.value = "";
      recount();
      say(() => t("lobbyMore.thanks", { id: body.id ?? 0 }), true);
      closing = window.setTimeout(close, 1800);
    } catch (err) {
      const message = err instanceof Error && err.message ? err.message : null;
      say(message ? () => message : () => t("lobbyMore.reportFail"));
    } finally {
      send.disabled = false;
    }
  });
}
