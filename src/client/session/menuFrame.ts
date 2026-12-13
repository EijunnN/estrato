import type { Session } from "./Session";
export function menuFrame(s: Session, dt: number, day: number, players: number) {
  const { menu, player: p } = s;
  menu.update(dt, {
    ...{ inventory: s.inventory, queue: s.queue, gear: s.gear, health: s.health, map: s.map, tech: s.tech },
    campaign: s.campaign,
    blueprints: s.blueprints,
    day,
    player: { ...s.self, room: s.room, players, x: p.pos.x, z: p.pos.z, yaw: p.yaw },
    machines: () => s.machines.footprints(),
    machineById: (id) => s.machines.placed.get(id)?.state,
    cablesOf: (id) => s.machines.cablesOf(id),
    beltsOf: (id) => s.belts.of(id),
    pipesOf: (id) => s.pipes.of(id),
    networkOf: (id) => s.machines.networkOf(id),
  });
}
