type Handlers<E> = { [K in keyof E]?: Set<(payload: E[K]) => void> };

/** Tiny typed event bus for decoupled systems. */
export class Emitter<E extends Record<string, unknown>> {
  private readonly handlers: Handlers<E> = {};

  on<K extends keyof E>(type: K, fn: (payload: E[K]) => void): () => void {
    const set = this.handlers[type] ?? new Set<(payload: E[K]) => void>();
    this.handlers[type] = set;
    set.add(fn);
    return () => set.delete(fn);
  }

  emit<K extends keyof E>(type: K, payload: E[K]) {
    const set = this.handlers[type];
    if (set) for (const fn of set) fn(payload);
  }
}
