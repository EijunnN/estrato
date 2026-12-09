/** Small LRU cache on top of Map insertion order (numeric keys). */
export class LruCache<V> {
  private readonly map = new Map<number, V>();
  constructor(private readonly cap: number) {}

  /** The cached value, if any, without making one (nor refreshing its age). */
  peek(k: number): V | undefined {
    return this.map.get(k);
  }

  get(k: number, make: () => V): V {
    const hit = this.map.get(k);
    if (hit !== undefined) {
      this.map.delete(k);
      this.map.set(k, hit);
      return hit;
    }
    const v = make();
    this.map.set(k, v);
    if (this.map.size > this.cap) {
      const oldest = this.map.keys().next();
      if (!oldest.done) this.map.delete(oldest.value);
    }
    return v;
  }
}
