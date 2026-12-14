import { bufferCap, POWER, sectorStab, sectorStep, txCap } from "../../shared/horizon/corona";
import type { HState } from "../../shared/horizon/model";
import type { Reading } from "../../shared/horizon/sim";
import type { MachineState } from "../../shared/net/protocol";
import type { State } from "../../shared/orbit/model";
import { isBeam } from "../../shared/rules/network";

/** What each receiver held after its last top-up (MJ), to read how much its network has used since. Not saved. */
export type Meter = Map<number, number>;
interface Rx {
  id: number;
  held: number;
  max: number;
  eta: number;
  put(mj: number, usedMW: number, giveMW: number): void;
}

/**
 * `dt` seconds of the crown's power. Sectors turn the disc's flux into the accumulator; transmitters then top up
 * each receiver's small charge, by priority, with what its network is using. The accumulator is debited when the
 * energy leaves it and never again: a receiver that is unplugged simply stops being topped up, and what one held
 * when it was dismantled is lost with it. Returns the megajoules the ground networks used in this step.
 */
export function gridTick(
  h: HState,
  o: State,
  machines: Map<number, MachineState>,
  r: Reading,
  dt: number,
  mem: Meter,
  touch: (id: number) => void,
) {
  const g = h.grid;
  const anchors = h.base.filter((b) => b.kind === "anchor").length;
  const flow = { gross: 0, aux: 0, heat: 0, net: 0, orbit: 0, ground: 0, loss: 0 };
  const cap = bufferCap(g.sectors);
  for (const s of g.sectors) {
    const out = sectorStep(s, r.flux, sectorStab(s, anchors, r.stability), dt, cap - g.buffer, g.buffer);
    g.buffer = Math.min(cap, Math.max(0, g.buffer + out.net * dt));
    flow.gross += out.gross;
    flow.aux += out.aux;
    flow.heat += out.heat;
    flow.net += out.net;
  }
  const list: Rx[] = [];
  if (g.rx)
    list.push({
      ...{ id: 0, held: o.beam ?? 0, max: POWER.RX_ORBIT * g.rx, eta: POWER.ETA_ORBIT },
      put: (mj) => {
        o.beam = mj;
      },
    });
  else delete o.beam; // no receiver: nothing is held for the station
  for (const m of machines.values())
    if (isBeam(m) && !m.adrift)
      list.push({
        ...{ id: m.id, held: m.charge ?? 0, max: POWER.RX_GROUND, eta: POWER.ETA_GROUND },
        put: (mj, usedMW, giveMW) => {
          m.beamKW = giveMW * 1000;
          const kw = Math.round(usedMW * 1000);
          if (Math.round(mj) !== Math.round(m.charge ?? 0) || m.load !== kw / 50000) touch(m.id);
          m.charge = mj;
          m.load = kw / 50000;
        },
      });
  for (const id of mem.keys()) if (!list.some((x) => x.id === id)) mem.delete(id);
  const wants = list.map((x) => {
    const before = mem.get(x.id);
    const used = before === undefined ? 0 : Math.max(0, before - x.held);
    const [limit, priority] = g.set[String(x.id)] ?? [x.max, 2];
    if (x.id) flow.ground += used / dt;
    else flow.orbit += used / dt;
    return { x, used, priority, want: Math.min(x.max, limit, (used / dt) * 1.25 + 2) };
  });
  wants.sort((a, b) => b.priority - a.priority || a.x.id - b.x.id);
  let budget = txCap(g.sectors);
  let ground = 0;
  for (const w of wants) {
    // Only newly transmitted energy uses bandwidth. A charged idle receiver leaves its slot free.
    const give = w.want;
    const top = Math.min(Math.max(0, give * dt - w.x.held), g.buffer * w.x.eta, budget * dt);
    budget = Math.max(0, budget - top / dt);
    g.buffer -= top / w.x.eta;
    flow.loss += (top / w.x.eta - top) / dt;
    w.x.put(w.x.held + top, w.used / dt, give);
    mem.set(w.x.id, w.x.held + top);
    if (w.x.id) ground += w.used;
  }
  g.flow = flow;
  const used = (flow.orbit + flow.ground) * dt;
  h.ledger.deliveredMJ += used;
  h.ledger.peakKW = Math.max(h.ledger.peakKW, (flow.orbit + flow.ground) * 1000);
  return ground;
}
