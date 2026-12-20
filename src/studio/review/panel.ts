import type { Entry } from "../catalog";
import { copy, download, el, input, notify, select } from "../ui";
import { canvas, controls, draw } from "../view/scene";
import { brief, image, review, states, type View } from "./data";

const ref = el<HTMLImageElement>("ref"),
  before = el<HTMLImageElement>("before");
const split = input("split"),
  notes = el<HTMLTextAreaElement>("notes"),
  status = select("status");
const snap = () => {
  draw();
  return canvas.toDataURL("image/png");
};
export function exitCompare() {
  before.hidden = split.hidden = true;
  controls.enabled = true;
  el("compare").textContent = "Ver A/B";
  el("overlay").textContent = "Superponer referencia";
}
export function reviews(
  current: () => Entry,
  view: () => View,
  apply: (v: View) => void,
  url: () => string,
  list: () => void,
) {
  for (const s of states) {
    status.add(new Option(s, s));
    select("filter").add(new Option(s, s));
  }
  function save() {
    try {
      localStorage.setItem(`studio:${current().id}`, JSON.stringify({ status: status.value, notes: notes.value }));
    } catch {
      notify("No se pudo guardar en este navegador");
    }
  }
  notes.oninput = save;
  status.onchange = () => {
    save();
    list();
  };
  const update = (src?: string) => {
    exitCompare();
    ref.hidden = el("overlay").hidden = el("remove").hidden = !src;
    if (src) ref.src = src;
    else ref.removeAttribute("src");
  };
  async function load() {
    const id = current().id;
    exitCompare();
    update();
    el<HTMLButtonElement>("compare").disabled = true;
    const r = review(id);
    status.value = r.status;
    notes.value = r.notes;
    const [a, b] = await Promise.all([image(id), image(`before:${id}`)]);
    if (current().id !== id) return;
    update(a?.src);
    el<HTMLButtonElement>("compare").disabled = !b;
  }
  async function attach(file?: File) {
    if (!file?.type.startsWith("image/")) return notify("Selecciona una imagen");
    const id = current().id;
    try {
      const img = await createImageBitmap(file);
      const c = document.createElement("canvas"),
        scale = Math.min(1, 2400 / Math.max(img.width, img.height));
      c.width = img.width * scale;
      c.height = img.height * scale;
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      img.close();
      const src = c.toDataURL("image/webp", 0.95);
      await image(id, { src });
      if (id === current().id) update(src);
    } catch {
      notify("No se pudo leer o guardar la imagen");
    }
  }
  input("file").onchange = () => {
    void attach(input("file").files?.[0]);
    input("file").value = "";
  };
  document.ondragover = (e) => e.preventDefault();
  document.ondrop = (e) => {
    e.preventDefault();
    void attach(e.dataTransfer?.files[0]);
  };
  document.onpaste = (e) => {
    if (e.clipboardData?.files.length) void attach(e.clipboardData.files[0]);
  };
  el("remove").onclick = async () => {
    const id = current().id;
    await image(id, null);
    if (current().id === id) update();
  };
  el("overlay").onclick = () => {
    if (!before.hidden) return exitCompare();
    before.onload = null;
    before.src = ref.src;
    before.style.objectFit = "contain";
    before.hidden = split.hidden = false;
    el("overlay").textContent = "Ocultar referencia";
    notify("Arrastra el divisor para comparar con la imagen");
  };
  ref.onclick = () => {
    el<HTMLImageElement>("large").src = ref.src;
    el<HTMLDialogElement>("largeDialog").showModal();
  };
  el("close").onclick = () => el<HTMLDialogElement>("largeDialog").close();
  el("shot").onclick = () => download(snap(), `${current().id}.png`);
  el("request").onclick = () =>
    copy(
      brief(current(), review(current().id), url()) +
        (ref.hidden ? "" : "\nReferencia adjunta en el archivo de revisión."),
    );
  el("export").onclick = async () => {
    const model = current(),
      id = model.id;
    const data = {
      model,
      review: review(id),
      url: url(),
      view: view(),
      current: snap(),
      reference: await image(id),
      before: await image(`before:${id}`),
    };
    const file = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
    download(file, `${id}-revision.json`);
    setTimeout(() => URL.revokeObjectURL(file), 2000);
  };
  el("save").onclick = async () => {
    if (!el<HTMLButtonElement>("compare").disabled && !confirm("¿Sustituir la captura anterior de este modelo?"))
      return;
    exitCompare();
    const id = current().id;
    await image(`before:${id}`, { src: snap(), view: view() });
    if (current().id === id) el<HTMLButtonElement>("compare").disabled = false;
    notify("Antes guardado con cámara e iluminación");
  };
  el("compare").onclick = async () => {
    if (!before.hidden) return exitCompare();
    const id = current().id,
      a = await image(`before:${id}`);
    if (!a?.view || current().id !== id) return;
    controls.autoRotate = false;
    apply(a.view);
    controls.enabled = false;
    el("spin").classList.remove("active");
    before.src = a.src;
    before.style.objectFit = "contain";
    before.onload = () => {
      before.style.objectFit =
        before.naturalWidth / before.naturalHeight > canvas.width / canvas.height ? "cover" : "contain";
    };
    before.hidden = split.hidden = false;
    el("compare").textContent = "Salir A/B";
    notify("Izquierda · Antes / Derecha · Actual");
  };
  split.oninput = () => {
    before.style.clipPath = `inset(0 ${100 - Number(split.value)}% 0 0)`;
  };
  return load;
}
