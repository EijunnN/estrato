import type { RailState } from "../../shared/trains/rails";

/** The rails laid in a room (what joins what, how long, what each cost). The trains read it; RailSystem changes it. */
export class RailNet {
  readonly all = new Map<number, RailState>();
  version = 0;
  private nextId = 1;

  add(a: number, aPort: number, b: number, bPort: number, length: number, cost: number): RailState {
    this.version++;
    const r: RailState = { id: this.nextId++, a, aPort, b, bPort, length, cost };
    this.all.set(r.id, r);
    return r;
  }

  remove(id: number) {
    this.version++;
    this.all.delete(id);
  }

  /** Rails with an end on machine `id`. */
  of(id: number): RailState[] {
    return [...this.all.values()].filter((r) => r.a === id || r.b === id);
  }

  list(): RailState[] {
    return [...this.all.values()];
  }

  get next() {
    return this.nextId;
  }

  /** Restore saved rails (only those whose two ends still stand). */
  load(rails: RailState[], next: number, stands: (id: number) => boolean) {
    this.version++;
    for (const r of rails)
      if ([r.id, r.length, r.cost, r.aPort, r.bPort].every(Number.isFinite) && stands(r.a) && stands(r.b))
        this.all.set(r.id, { ...r });
    this.nextId = Math.max(next, Math.max(0, ...this.all.keys()) + 1);
  }
}
