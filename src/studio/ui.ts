export const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const input = (id: string) => el<HTMLInputElement>(id);
export const select = (id: string) => el<HTMLSelectElement>(id);
export const checked = (id: string) => input(id).checked;
let timeout: number;
export function notify(s: string) {
  el("message").textContent = s;
  window.clearTimeout(timeout);
  timeout = window.setTimeout(() => {
    el("message").textContent = "";
  }, 3500);
}
export function download(href: string, name: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
}
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    notify("Copiado al portapapeles");
  } catch {
    window.prompt("Copia el texto", text);
  }
}
