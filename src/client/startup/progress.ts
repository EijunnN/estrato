import type { MsgKey } from "../../shared/i18n/t";
import { mark } from "../i18n/dom";
import { byId } from "../ui/dom";

export function setLoading(key: MsgKey | null) {
  byId("loading").hidden = key === null;
  if (key) mark(byId("loading-text"), key);
  const bar = byId("load-progress", HTMLProgressElement);
  bar.removeAttribute("value");
  byId("load-count").textContent = "";
}
export function progress(done: number, total: number) {
  const bar = byId("load-progress", HTMLProgressElement);
  bar.max = total;
  bar.value = done;
  byId("load-count").textContent = `${done} / ${total}`;
}
