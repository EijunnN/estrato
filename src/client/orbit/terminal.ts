import { ITEMS, type ItemId } from "../../shared/data/items";
import type { Inventory } from "../../shared/net/protocol";
import { cost, entries, type Kind, modules, portCost, processes, shipCost } from "../../shared/orbit/catalog";
import type { Command, Pilot, rocks, View } from "../../shared/orbit/model";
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
      .filter((b) => b.type === "storage" && s.port && Math.hypot(b.x - s.port.x, b.z - s.port.z) <= 36);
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
      body =
        "<b>" +
        ITEMS[item].name +
        "</b>　 ·　 Mochila " +
        (session.inventory[item] ?? 0) +
        "　 Aurora " +
        (s.hold[item] ?? 0) +
        "　 Estación " +
        (s.stock[item] ?? 0);
      add("Embarcar hasta 50 en Aurora", "transfer", { item, hold: true });
      add("Sacar de la bodega", "transfer", { item, hold: true, down: true });
      if (!ground) {
        add("Depositar en estación", "transfer", { item });
        add("Recoger de estación", "transfer", { item, down: true });
      }
      body +=
        "<p>Bodega · 300 uds.　" +
        (bill(s.hold) || "Vacía") +
        "</p><p>Estación · " +
        (bill(s.stock) || "Vacía") +
        "</p>";
      tip = "Rueda · elegir material";
    } else if (this.page === 2) {
      body =
        "<b>" +
        ITEMS[item].name +
        "</b>　" +
        (store ? `Almacén #${store.id} · ${store.items[item] ?? 0}` : "Construye un almacén a 36 m del puerto");
      add("Subir · activar / priorizar / quitar", "route", { item, index: store?.id });
      add("Bajar · activar / priorizar / quitar", "route", { item, index: store?.id, down: true });
      if (store)
        add(
          `${s.supply === store.id ? "Desactivar" : "Activar"} repostaje automático · celdas + refrigerante`,
          "supply",
          { index: store.id },
        );
      body +=
        "<p>" +
        s.routes
          .map((r) => `${(r.down ? "↓ " : "↑ ") + ITEMS[r.item].short}　 #${r.store}　 P${r.priority}`)
          .join("<br>") +
        "</p>";
      tip = "Rueda · material　 R · almacén　 60 uds. / 24 s · 1 celda y 1 refrigerante";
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
            ? `Dron → A${this.target + 1} · ${ITEMS[this.belt[this.target]!.ore].name}`
            : "Montaje en rejilla de 6 m") +
        "</p>";
      body +=
        "<p>Almacén · " +
        bill(s.stock) +
        "</p><p>1　Iniciar colocación　 2　Estampar plano (" +
        s.plan.length +
        ")</p>";
      tip = "Rueda · módulo　 R · receta o asteroide　 X · desmontar en colocación";
    } else if (this.page === 4) {
      body = chart(v, p, this.belt, this.target);
      if (!ground) add("Fijar baliza aquí", "pin");
      for (const m of v.crew.filter((q) => q.zone === "eva").slice(0, 6))
        add(`Rescatar operador #${m.id}`, "rescue", { index: m.id });
      tip = "Rueda · objetivo　 V · guía de vuelo　 H · rescate personal";
    } else {
      if (!s.port) {
        body = `Junto a un poste, reserva 14 m al este para la plataforma.<p>${bill(portCost)}</p>`;
        add("Construir Puerto Estrato", "port");
      } else {
        body =
          "<b>" +
          (s.time ? `En tránsito · ${Math.ceil(s.time)} s` : s.up ? "Muelle orbital" : "Puerto terrestre") +
          "</b>　" +
          (s.power ? "600 kW · enlace activo" : "Falta energía en el poste") +
          "<p>" +
          s.fuel +
          " celdas　 " +
          s.coolant +
          " refrigerantes　 " +
          v.crew.filter((q) => q.zone === "seat").length +
          " / 4 a bordo</p>";
        if (ground) body += `Puerto · X ${Math.round(s.port.x)}　Z ${Math.round(s.port.z)}<br>`;
        if (!s.ship) {
          body += bill(shipCost);
          add("Ensamblar Aurora", "ship");
        } else if (p.zone === "seat") {
          add(s.up ? "Regresar a superficie" : "Despegar hacia la estación", "launch");
          add("Desembarcar", "leave");
        } else if (!s.time)
          add(s.up === !ground ? "Embarcar" : "Solicitar nave vacía", s.up === !ground ? "board" : "recall");
        if (p.zone === "station" && !s.up && !s.time) add("Cápsula de emergencia · volver sin Aurora", "escape");
        if (ground) add("Repostar · hasta 10 de cada tipo", "fuel");
      }
      tip = "Ascenso · 2 celdas y 1 refrigerante　 Retorno incluido";
    }
    const f = s.freight;
    return (
      "<section><small>ESTRATO　 /　 AURORA　　" +
      (f ? `CARGUERO　${f.qty} × ${ITEMS[f.item].short}　${Math.ceil(f.left)} s` : "CONTROL DE MISIÓN") +
      "</small><h2>" +
      ["Vuelo", "Carga", "Rutas", "Taller", "Mapa"].map((t, i) => (i === this.page ? `<b>${t}</b>` : t)).join("　") +
      "</h2>" +
      body +
      actions.join("") +
      "<p>" +
      tip +
      "</p><small>← →　Pestaña　　 1–7　Acción　　 O　Cerrar</small></section>"
    );
  }
  turn(n: number) {
    if (this.page === 3) this.index = (this.index + n + names.length) % names.length;
    else if (this.page === 4) this.target = (this.target + n + 15) % 15;
    else this.item = Math.max(0, this.item + n);
  }
}
