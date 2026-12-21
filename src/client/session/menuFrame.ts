import type { Session } from "./Session";
export function menuFrame(s: Session, dt: number, day: number, players: number) {
  const { menu, player: p } = s;
  // Build once on demand for the network page instead of scanning every pipe per machine.
  let links: Map<number, import("../../shared/net/protocol").PipeState[]> | undefined;
  menu.update(dt, {
    ...{ inventory: s.inventory, queue: s.queue, gear: s.gear, health: s.health, map: s.map, tech: s.tech },
    campaign: s.campaign,
    project: s.industry?.step,
    classic: s.industry?.classic,
    blueprints: s.blueprints,
    day,
    player: { ...s.self, room: s.room, players, x: p.pos.x, z: p.pos.z, yaw: p.yaw },
    machines: () => s.machines.footprints(),
    machineById: (id) => s.machines.placed.get(id)?.state,
    cablesOf: (id) => s.machines.cablesOf(id),
    beltsOf: (id) => s.belts.of(id),
    pipesOf: (id) => {
      if (menu.sel.page !== "network") return s.pipes.of(id);
      if (!links) {
        links = new Map();
        for (const p of s.pipes.states())
          for (const end of [p.a, p.b]) {
            const row = links.get(end) ?? [];
            row.push(p);
            links.set(end, row);
          }
      }
      return links.get(id) ?? [];
    },
    networkOf: (id) => s.machines.networkOf(id),
  });
}
