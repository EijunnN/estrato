import { type GearSlot, ITEMS, type ItemId } from "../../../shared/data/items";
import { t } from "../../../shared/i18n/t";
import { C } from "../HoloUI";
import type { PlainKey } from "../pageTypes";
import { label } from "./chrome";
import type { HoloContext, Page } from "./context";

const SLOTS: Array<[PlainKey, PlainKey, PlainKey]> = [
  ["holoPages.slotTool", "holoPages.slotToolName", "holoPages.slotToolDesc"],
  ["holoPages.slotWrist", "holoPages.slotWristName", "holoPages.slotWristDesc"],
];
/** The slots that take gear: [slot, title, the item it takes, what it does while worn]. */
const WEAR: Array<[GearSlot, PlainKey, ItemId, PlainKey]> = [
  ["face", "holoPages.wearFace", "respirator", "holoPages.wearFaceOn"],
  ["back", "holoPages.wearBack", "jetpack", "holoPages.wearBackOn"],
  ["hands", "holoPages.wearHands", "zipline", "holoPages.wearHandsOn"],
];

/** Key caps and what they do; a cap that is itself text (SPACE, CLICK…) is a key of the dictionary. */
const KEYS: Array<[string, PlainKey]> = [
  ["WASD", "holoPages.kMove"],
  ["I", "holoPages.kIndustry"],
  ["holoPages.kJumpKey", "holoPages.kJump"],
  ["SHIFT", "holoPages.kRun"],
  ["CTRL / C", "holoPages.kCrouch"],
  ["holoPages.kMineKey", "holoPages.kMine"],
  ["E", "holoPages.kPick"],
  ["holoPages.kPickBeltKey", "holoPages.kPickBelt"],
  ["Q", "holoPages.kWrist"],
  ["M · P", "holoPages.kMap"],
  ["ALT + 1–8", "holoPages.kPin"],
  ["holoPages.kBarsKey", "holoPages.kBars"],
  ["N · TAB · P", "holoPages.kSearch"],
  ["holoPages.kSearchingKey", "holoPages.kSearching"],
  ["Y", "holoPages.kFirstJob"],
  ["U / SHIFT + U", "holoPages.kAura"],
  ["J / ALT+J", "holoPages.kHorizon"],
  ["K / O", "holoPages.kTechOrbit"],
  ["G / B", "holoPages.kGuideBp"],
  ["V", "holoPages.kScan"],
  ["holoPages.kLayKey", "holoPages.kLay"],
  ["holoPages.kDropperKey", "holoPages.kDropper"],
  ["SHIFT+C / V", "holoPages.kCopy"],
  ["holoPages.kRotateKey", "holoPages.kRotate"],
  ["holoPages.kLockKey", "holoPages.kLock"],
  ["holoPages.kVariantKey", "holoPages.kVariant"],
  ["holoPages.kDismantleKey", "holoPages.kDismantle"],
  ["holoPages.kZoopKey", "holoPages.kZoop"],
  ["T", "holoPages.kMark"],
  ["holoPages.kTraceKey", "holoPages.kTrace"],
  ["F", "holoPages.kInspect"],
  ["holoPages.kHookKey", "holoPages.kHook"],
  ["L", "holoPages.kLamp"],
  ["H / 1", "holoPages.kHolster"],
  ["TAB", "holoPages.kPlayers"],
  ["ENTER", "holoPages.kChat"],
];

const FACE_Y = 240;
const SLOT_H = 64;

/** Equipo: the suit and its slots (respirator, jetpack, zipline), where the player is, and the controls. */
export const gearPage: Page = {
  draw(c) {
    suit(c);
    controls(c);
  },
  click(id, c) {
    const wear = WEAR.find(([slot]) => id === `equip:${slot}` || id === `unequip:${slot}`);
    if (!wear) return null;
    const [slot] = wear;
    const item = offered(c, wear);
    if (id.startsWith("unequip") && c.gear[slot]) return { t: "unequip", slot };
    if (id.startsWith("equip") && (c.inventory[item] ?? 0) > 0) return { t: "equip", item };
    return null;
  },
};

function suit(c: HoloContext) {
  const { ui, player, health } = c;
  const hue = `hsl(${player.hue} 90% 64%)`;
  label(ui, t("holoPages.suit"), 36, 110);
  ui.fill(32, 134, 600, 92, "rgba(79,224,255,0.06)");
  ui.fill(32, 134, 6, 92, hue);
  ui.text(player.name.toUpperCase(), 56, 164, { size: 30, bold: true, color: hue });
  const air = health.filtered
    ? t("holoPages.airFiltered")
    : health.toxic
      ? t("holoPages.airToxic")
      : t("holoPages.airClean");
  const airColor = health.toxic && !health.filtered ? C.bad : health.filtered ? C.ok : C.dim;
  ui.text(t("holoPages.prospector", { air }), 56, 200, { size: 15, bold: health.toxic, color: airColor });
  ui.text(t("holoPages.health"), 612, 160, { size: 13, align: "right", color: C.dim });
  const hpColor = health.hp < 35 ? C.bad : health.hp < 100 ? C.amber : C.ok;
  ui.text(`${health.hp} / 100`, 612, 192, { size: 20, bold: true, align: "right", color: hpColor });
  ui.bar(462, 206, 150, 4, health.hp / 100, hpColor);
  WEAR.forEach((w, i) => {
    gearSlot(c, w, FACE_Y + i * (SLOT_H + 4));
  });
  SLOTS.forEach(([slotKey, nameKey, descKey], i) => {
    const y = FACE_Y + (i + WEAR.length) * (SLOT_H + 4);
    ui.stroke(32, y, 600, SLOT_H, C.faint, 1);
    ui.brackets(32, y, 600, SLOT_H, C.cyan, 10, 1.5);
    ui.text(t(slotKey), 52, y + 15, { size: 12, bold: true, color: C.cyan });
    ui.text(t(nameKey), 52, y + 36, { size: 19, bold: true });
    ui.text(t(descKey), 52, y + 55, { size: 13, color: C.dim });
  });
  label(ui, t("holoPages.position"), 36, 596);
  const deg = Math.round(((((-player.yaw * 180) / Math.PI) % 360) + 360) % 360);
  const dirs = ["N", "NE", "E", "SE", "S", t("holoPages.dirSW"), t("holoPages.dirW"), t("holoPages.dirNW")];
  const dir = dirs[Math.round(deg / 45) % 8];
  const pos = t("holoPages.heading", { x: player.x.toFixed(0), z: player.z.toFixed(0), deg, dir: dir ?? "" });
  ui.text(pos, 36, 634, { size: 20, bold: true });
  ui.text(t("holoPages.roomOnline", { room: player.room.toUpperCase(), n: player.players }), 36, 660, {
    size: 14,
    color: C.dim,
  });
}

/** What a slot would put on: its own item, or on the back the gravity harness when that is what the player carries. */
const offered = ({ inventory }: Pick<HoloContext, "inventory">, [slot, , item]: (typeof WEAR)[number]): ItemId =>
  slot === "back" && !inventory.jetpack && (inventory.hoverpack ?? 0) > 0 ? "hoverpack" : item;

/** A slot that takes gear: what is worn, and the button to put one on or take it off. */
function gearSlot({ ui, gear, inventory, time }: HoloContext, wear: (typeof WEAR)[number], y: number) {
  const [slot, title, , text] = wear;
  const item = offered({ inventory }, wear);
  const worn = gear[slot];
  const active = worn === "hoverpack" ? t("holoPages.harnessOn") : t(text);
  const spare = inventory[item] ?? 0;
  const color = worn ? ITEMS[worn].color : C.cyan;
  ui.fill(32, y, 600, SLOT_H, worn ? "rgba(109,255,176,0.08)" : "rgba(79,224,255,0.03)");
  ui.stroke(32, y, 600, SLOT_H, worn ? color : C.faint, worn ? 1.5 : 1);
  ui.brackets(32, y, 600, SLOT_H, color, 10, 1.5);
  ui.text(t(title), 52, y + 15, { size: 12, bold: true, color });
  if (worn || spare > 0) ui.itemIcon(worn ?? item, 344, y + 8, 48);
  const name = worn ? ITEMS[worn].name : t("holoPages.emptySlot");
  const desc = worn
    ? `${Math.sin(time * 4) > -0.7 ? "●" : "○"} ${active}`
    : spare > 0
      ? t("holoPages.spareReady", { n: spare })
      : t("holoPages.craftHint");
  ui.text(name, 52, y + 36, { size: 19, bold: true, color: worn ? C.text : C.dim });
  ui.text(desc, 52, y + 55, { size: 13, color: worn ? C.ok : C.dim });
  if (worn) ui.button(`unequip:${slot}`, t("holoPages.unequip"), 410, y + 14, 206, 36, true);
  else
    ui.button(
      `equip:${slot}`,
      spare > 0 ? t("holoPages.equip") : t("holoPages.noItem", { item: ITEMS[item].short.toUpperCase() }),
      410,
      y + 14,
      206,
      36,
      spare > 0,
    );
}

function controls({ ui }: HoloContext) {
  label(ui, t("holoPages.controls"), 676, 110);
  KEYS.forEach(([key, what], i) => {
    const y = 121 + i * 16;
    ui.fill(672, y, 576, 16, i % 2 ? "rgba(79,224,255,0.03)" : "rgba(79,224,255,0.07)");
    ui.stroke(684, y + 2, 136, 15, C.dim, 1);
    ui.text(key.startsWith("holoPages.") ? t(key as PlainKey) : key, 752, y + 10, {
      size: 11,
      bold: true,
      align: "center",
      maxW: 132,
    });
    ui.text(t(what), 836, y + 10, { size: 14, maxW: 410 });
  });
}
