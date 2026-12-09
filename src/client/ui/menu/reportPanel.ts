import { byId } from "../dom";

/** Who is reporting and from where (filled when the report is sent). */
export interface ReportWhere {
  player: string;
  room: string;
  context: Record<string, string | number | undefined>;
}

const MAX = 2000;

const MARKUP = `<form class="report-card" id="r-form" novalidate>
  <h3>Reportar</h3>
  <p class="hint">Un error, una idea o cualquier cosa: lo leemos todo.</p>
  <div class="segmented" id="r-kind"><button type="button" data-v="bug" class="on">Error</button><button type="button" data-v="idea">Idea</button><button type="button" data-v="other">Otro</button></div>
  <textarea id="r-msg" maxlength="${MAX}" rows="6" placeholder="Qué pasó, qué esperabas y cómo repetirlo…"></textarea>
  <p class="hint"><output id="r-count">0 / ${MAX}</output> · Se envía con tu nombre, la sala y dónde estás.</p>
  <p class="error" id="r-error" aria-live="polite"></p>
  <div class="actions"><button type="submit" class="primary" id="r-send"><span>Enviar</span></button><button type="button" class="ghost" id="r-cancel">Cancelar</button></div>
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
  document.body.append(root);
  const form = byId("r-form", HTMLFormElement);
  const msg = byId("r-msg", HTMLTextAreaElement);
  const count = byId("r-count");
  const status = byId("r-error");
  const send = byId("r-send", HTMLButtonElement);
  const kinds = [...root.querySelectorAll<HTMLButtonElement>("#r-kind button")];
  let kind = "bug";
  let closing = 0;

  const say = (text: string, ok = false) => {
    status.textContent = text;
    status.classList.toggle("ok", ok);
  };
  const recount = () => {
    count.textContent = `${msg.value.length} / ${MAX}`;
  };
  const close = () => {
    clearTimeout(closing);
    root.hidden = true;
  };
  const open = () => {
    clearTimeout(closing);
    say("");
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
    if (msg.value.trim().length < 10) return say("Escribe al menos 10 caracteres.");
    send.disabled = true;
    say("Enviando…");
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, message: msg.value, ...where() }),
      });
      const body = (await res.json().catch(() => ({}))) as { id?: number; error?: string };
      if (!res.ok) throw new Error(body.error ?? `Error ${res.status}`);
      msg.value = "";
      recount();
      say(`¡Gracias! Reporte #${body.id} enviado.`, true);
      closing = window.setTimeout(close, 1800);
    } catch (err) {
      say(err instanceof Error && err.message ? err.message : "No se pudo enviar el reporte.");
    } finally {
      send.disabled = false;
    }
  });
}
