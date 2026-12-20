import type * as THREE from "three";
import { ITEMS, type ItemId } from "../../../shared/data/items";
import { getLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import type { Inventory } from "../../../shared/net/protocol";
import { HotbarIcons } from "./HotbarIcons";
import { HOTBAR_SIZE, placeMode, type Slots } from "./hotbarSlots";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

/** Tier marks for items that come in grades (the icons alone already differ). */
const TIER: Partial<Record<ItemId, string>> = {
  belt: "MK1",
  belt2: "MK2",
  belt3: "MK3",
  belt4: "MK4",
  belt5: "MK5",
  grav_conduit: "G",
};

interface SlotEl {
  root: HTMLElement;
  img: HTMLImageElement;
  alt: HTMLElement;
  tier: HTMLElement;
  count: HTMLElement;
}

/**
 * The tactical quick bar (bottom center): eight beveled slots with their key, the item's thumbnail and count, the
 * one in hand framed amber (cyan while its build mode runs), and its name on a strip above. Only touches the DOM
 * when something changes.
 */
export class Hotbar {
  private readonly root = $("#hotbar");
  private readonly label = $("#hotbar-label");
  private readonly labelKey = $("#hotbar-label kbd");
  private readonly labelName = $("#hotbar-label b");
  private readonly labelState = $("#hotbar-label em");
  private readonly icons: HotbarIcons;
  private readonly els: SlotEl[] = [];
  private last = "";

  constructor(gl: THREE.WebGLRenderer, hue: number) {
    this.icons = new HotbarIcons(gl, hue);
    this.root.replaceChildren();
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const root = document.createElement("div");
      root.className = "rig-frame slot";
      root.innerHTML = `<kbd>${i + 1}</kbd><img alt="" draggable="false" /><span class="alt"></span><span class="tier"></span><b></b>`;
      const q = (s: string) => root.querySelector(s) as HTMLElement;
      this.els.push({ root, img: q("img") as HTMLImageElement, alt: q(".alt"), tier: q(".tier"), count: q("b") });
      this.root.append(root);
    }
  }

  /** `active`: the item in hand; `placing`: its build mode is running. */
  update(
    slots: Slots,
    inv: Inventory,
    active: ItemId | null,
    placing: boolean,
    fav: import("../../control/Favorites").Favorites,
  ) {
    const counts = slots.map((id) => (id ? (inv[id] ?? 0) : 0));
    const key = `${slots.join()}|${counts.join()}|${active}|${placing}|${fav.page}|${fav.pins.join()}|${getLocale()}`;
    if (key === this.last) return;
    this.root.dataset.bar = `${fav.page + 1}/3`;
    let ready = true;
    slots.forEach((id, i) => {
      const el = this.els[i];
      if (!el) return;
      const url = id ? this.icons.get(id) : null;
      if (id && !url) ready = false;
      el.root.classList.toggle("pinned", !!fav.pins[i]);
      el.root.classList.toggle("spent", !!id && !counts[i]);
      el.root.classList.toggle("full", !!id);
      el.root.classList.toggle("on", !!id && id === active);
      el.root.classList.toggle("placing", !!id && id === active && placing);
      el.root.title = id ? ITEMS[id].name : "";
      if (el.img.dataset.id !== (id ?? "")) {
        el.img.dataset.id = id ?? "";
        el.img.src = url ?? "";
      }
      el.img.hidden = !url;
      el.alt.textContent = id && !url ? ITEMS[id].short : "";
      el.tier.textContent = id ? (TIER[id] ?? "") : "";
      el.count.textContent = id ? shortCount(counts[i] ?? 0) : "";
    });
    if (ready) this.last = key;
    const slot = active ? slots.indexOf(active) : -1;
    this.label.classList.toggle("on", !!active);
    this.label.classList.toggle("placing", placing);
    if (!active) return;
    this.labelKey.textContent = slot >= 0 ? String(slot + 1) : "·";
    this.labelName.textContent = ITEMS[active].name;
    this.labelState.textContent = placing ? t("hud.placing") : placeMode(active) ? t("hud.ready") : t("hud.inHand");
  }
}

const shortCount = (n: number) =>
  n >= 10000 ? `${Math.floor(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
