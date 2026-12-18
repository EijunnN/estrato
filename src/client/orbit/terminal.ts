import { ITEMS, type ItemId } from "../../shared/data/items";
import { t } from "../../shared/i18n/t";
import type { Inventory } from "../../shared/net/protocol";
import { cost, entries, type Kind, modules, portCost, processes, shipCost } from "../../shared/orbit/catalog";
import type { Command, Pilot, rocks, View } from "../../shared/orbit/model";
import { isStore } from "../../shared/storage/types";
import type { Session } from "../session/Session";
import { chart } from "./chart";
export type Order = Omit<Command, "t">;
const names = Object.keys(modules) as Kind[];
const bill = (inv: Inventory) =>
  entries(inv)
    .filter(([, n]) => n)
    .map(([i, n]) => `${n} ${ITEMS[i].short}`)
    .join("  ·  ");
export class Terminal {
  page = 0;
  item = 0;
  target = 0;
  store = 0;
  index = 0;
  commands: Order[] = [];
  constructor(readonly belt: ReturnType<typeof rocks>) {}
  get kind() {
    return names[this.index]!;
  }
  draw(session: Session, v: View, p: Pilot) {
    const s = v.state,
      ground = p.zone === "ground";
    const stores = [...session.machines.placed.values()]
      .map((b) => b.state)
      .filter((b) => isStore(b.type) && s.port && Math.hypot(b.x - s.port.x, b.z - s.port.z) <= 36);
    const ids = [
      ...new Set(
        [
          ...entries(session.inventory),
          ...entries(s.stock),
          ...entries(s.hold),
          ...stores.flatMap((b) => entries(b.items)),
        ]
          .filter(([, n]) => n > 0)
          .map(([i]) => i)
          .concat(s.routes.map((r) => r.item)),
      ),
    ].sort();
    const item: ItemId = ids[this.item % ids.length] ?? "steel_beam",
      store = stores[this.store % stores.length];
    const actions: string[] = [];
    this.commands = [];
    const add = (name: string, op: Order["op"], data: Partial<Order> = {}) => {
      this.commands.push({ op, ...data });
      actions.push(`<div>${this.commands.length}　${name}</div>`);
    };
    let body = "",
      tip = "";
    if (this.page === 1) {
      body = t("orbitUi.cargoLine", {
        item: ITEMS[item].name,
        pack: session.inventory[item] ?? 0,
        hold: s.hold[item] ?? 0,
        stock: s.stock[item] ?? 0,
      });
      add(t("orbitUi.cargoBoard"), "transfer", { item, hold: true });
      add(t("orbitUi.cargoUnload"), "transfer", { item, hold: true, down: true });
      if (!ground) {
        add(t("orbitUi.cargoDeposit"), "transfer", { item });
        add(t("orbitUi.cargoCollect"), "transfer", { item, down: true });
      }
      const none = t("orbitUi.empty");
      body += `<p>${t("orbitUi.cargoHold", { list: bill(s.hold) || none })}</p><p>${t("orbitUi.cargoStation", { list: bill(s.stock) || none })}</p>`;
      tip = t("orbitUi.tipItem");
    } else if (this.page === 2) {
      body =
        "<b>" +
        ITEMS[item].name +
        "</b>　" +
        (store ? t("orbitUi.storeLine", { id: store.id, n: store.items[item] ?? 0 }) : t("orbitUi.storeNone"));
      add(t("orbitUi.routeUp"), "route", { item, index: store?.id });
      add(t("orbitUi.routeDown"), "route", { item, index: store?.id, down: true });
      if (store)
        add(t(s.supply === store.id ? "orbitUi.supplyOff" : "orbitUi.supplyOn"), "supply", { index: store.id });
      body +=
        "<p>" +
        s.routes
          .map((r) => `${(r.down ? "↓ " : "↑ ") + ITEMS[r.item].short}　 #${r.store}　 P${r.priority}`)
          .join("<br>") +
        "</p>";
      tip = t("orbitUi.tipRoutes");
    } else if (this.page === 3) {
      const k = this.kind,
        recipes = processes[k],
        recipe = recipes?.[this.target % recipes.length];
      body =
        "<b>" +
        modules[k] +
        "</b>　" +
        bill(cost(k)) +
        "<p>" +
        (recipe
          ? `${bill(recipe[1])} → ${ITEMS[recipe[0]].name} / 8 s`
          : k === "extractor"
            ? t("orbitUi.shopDrone", { n: this.target + 1, ore: ITEMS[this.belt[this.target]!.ore].name })
            : t("orbitUi.shopGrid")) +
        "</p>";
      body += `<p>${t("orbitUi.shopStock", { bill: bill(s.stock) })}</p><p>${t("orbitUi.shopSteps", { n: s.plan.length })}</p>`;
      tip = t("orbitUi.tipShop");
    } else if (this.page === 4) {
      body = chart(v, p, this.belt, this.target);
      if (!ground) add(t("orbitUi.mapPin"), "pin");
      for (const m of v.crew.filter((q) => q.zone === "eva").slice(0, 6))
        add(t("orbitUi.mapRescue", { id: m.id }), "rescue", { index: m.id });
      tip = t("orbitUi.tipMap");
    } else {
      if (!s.port) {
        body = `${t("orbitUi.portSite")}<p>${bill(portCost)}</p>`;
        add(t("orbitUi.portBuild"), "port");
      } else {
        body =
          "<b>" +
          (s.time
            ? t("orbitUi.transit", { s: Math.ceil(s.time) })
            : t(s.up ? "orbitUi.dockUp" : "orbitUi.portGround")) +
          "</b>　" +
          t(s.power ? "orbitUi.linkOn" : "orbitUi.noPower") +
          "<p>" +
          t("orbitUi.portStock", {
            fuel: s.fuel,
            coolant: s.coolant,
            n: v.crew.filter((q) => q.zone === "seat").length,
          }) +
          "</p>";
        if (ground) body += `${t("orbitUi.portPos", { x: Math.round(s.port.x), z: Math.round(s.port.z) })}<br>`;
        if (!s.ship) {
          body += bill(shipCost);
          add(t("orbitUi.shipBuild"), "ship");
        } else if (p.zone === "seat") {
          add(t(s.up ? "orbitUi.shipLand" : "orbitUi.shipLaunch"), "launch");
          add(t("orbitUi.shipLeave"), "leave");
        } else if (!s.time)
          add(t(s.up === !ground ? "orbitUi.shipBoard" : "orbitUi.shipRecall"), s.up === !ground ? "board" : "recall");
        if (p.zone === "station" && !s.up && !s.time) add(t("orbitUi.shipEscape"), "escape");
        if (ground) add(t("orbitUi.shipFuel"), "fuel");
      }
      tip = t("orbitUi.tipFlight");
    }
    const f = s.freight;
    return (
      "<section><small>ESTRATO　 /　 AURORA　　" +
      (f
        ? t("orbitUi.headFreight", { qty: f.qty, item: ITEMS[f.item].short, s: Math.ceil(f.left) })
        : t("orbitUi.headMission")) +
      "</small><h2>" +
      [t("orbitUi.tabFlight"), t("orbitUi.tabCargo"), t("orbitUi.tabRoutes"), t("orbitUi.tabShop"), t("orbitUi.tabMap")]
        .map((name, i) => (i === this.page ? `<b>${name}</b>` : name))
        .join("　") +
      "</h2>" +
      body +
      actions.join("") +
      "<p>" +
      tip +
      `</p><small>${t("orbitUi.footTabs")}</small></section>`
    );
  }
  turn(n: number) {
    if (this.page === 3) this.index = (this.index + n + names.length) % names.length;
    else if (this.page === 4) this.target = (this.target + n + 15) % 15;
    else this.item = Math.max(0, this.item + n);
  }
}
