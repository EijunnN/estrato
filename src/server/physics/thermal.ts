import type { MachineState } from "../../shared/net/protocol";
import { isLab } from "../../shared/physics/catalog";
import { heating } from "../../shared/physics/cycles";

// Water loops are disjoint. A tower can remove 12 degrees per second, split across hot consumers.
export function distributeCooling(group: MachineState[], dirty: (id: number) => void) {
  const labs = group.filter((m) => isLab(m.type) && m.type !== "cryostat");
  if (!labs.length) return;
  const towers = labs.filter((m) => m.type === "cooling_tower");
  // Hysteresis keeps fans and steam steady instead of toggling every simulation step.
  const hot = new Set(
    labs.filter((m) => m.type !== "cooling_tower" && (m.temperature ?? 20) > (m.cooling ? 26 : 44) && m.water > 0),
  );
  const total = towers.reduce((n, t) => n + (t.working && !t.standby ? t.load * 12 : 0), 0);
  const rate = hot.size ? Math.min(8, total / hot.size) : 0;
  for (const m of labs) {
    const next = m.type === "cooling_tower" ? hot.size : hot.has(m) ? rate : 0;
    if ((m.cooling ?? 0) !== next) {
      m.cooling = next;
      dirty(m.id);
    }
  }
}
export function thermalTick(m: MachineState, dt: number, load: number) {
  if (!isLab(m.type) || m.type === "cooling_tower") return false;
  const before = m.temperature ?? 20;
  const cooling = m.type === "cryostat" ? 0 : Math.min(m.cooling ?? 0, (m.water * 10) / dt);
  m.water = Math.max(0, m.water - cooling * dt * 0.1);
  const heat = m.working ? heating[m.type] * load : 0;
  const temp = Math.min(100, Math.max(20, before + (heat - cooling - (m.working ? 0.65 : 1.2)) * dt));
  m.temperature = temp;
  const trip = m.tripped;
  if (temp >= 100) m.tripped = true;
  if (temp <= 60) m.tripped = false;
  return trip !== m.tripped || Math.floor(temp) !== Math.floor(before);
}
