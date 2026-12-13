/** Expiry uses the audio clock, including scheduled starts and suspended tabs. */
export class VoiceBudget {
  private ends: number[] = [];
  constructor(private limit = 40) {}
  take(now: number, duration: number, count = 1, spatial = false) {
    for (let i = this.ends.length - 1; i >= 0; i--) if (this.ends[i]! <= now) this.ends.splice(i, 1);
    if (this.ends.length + count > this.limit * (spatial ? 0.65 : 1)) return false;
    for (let i = 0; i < count; i++) this.ends.push(now + duration);
    return true;
  }
}

// Disconnect ended voices immediately. Closing the room also cancels future notes and loops.
const rooms = new WeakMap<BaseAudioContext, Set<() => void>>();
export function release(source: AudioScheduledSourceNode, ...nodes: AudioNode[]) {
  const room = rooms.get(source.context);
  function cleanup() {
    room?.delete(stop);
    source.removeEventListener("ended", cleanup);
    source.disconnect();
    for (const n of nodes) n.disconnect();
  }
  function stop() {
    source.stop();
    cleanup();
  }
  room?.add(stop);
  source.addEventListener("ended", cleanup, { once: true });
}

export function ceiling(x: number) {
  const a = Math.abs(x);
  return a <= 0.65 ? x : Math.sign(x) * (0.65 + 0.27 * Math.tanh((a - 0.65) / 0.27));
}

export function createMix(ctx: AudioContext) {
  const cleanup = new Set<() => void>();
  rooms.set(ctx, cleanup);
  const master = ctx.createGain(),
    ambient = ctx.createGain(),
    music = ctx.createGain(),
    volume = ctx.createGain();
  const fx = new DynamicsCompressorNode(ctx, { threshold: -14, knee: 9, ratio: 5, attack: 0.005, release: 0.23 });
  const limit = new DynamicsCompressorNode(ctx, { threshold: -5, knee: 4, ratio: 16, attack: 0.002, release: 0.15 });
  const curve = Float32Array.from({ length: 2049 }, (_, i) => ceiling(i / 1024 - 1));
  const safety = new WaveShaperNode(ctx, { curve });
  master.connect(fx);
  ambient.connect(fx);
  fx.connect(volume);
  const narration = ctx.createGain(),
    duck = ctx.createGain();
  music.connect(duck).connect(volume);
  narration.connect(volume);
  volume.connect(limit).connect(safety).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return {
    ctx,
    master,
    music,
    duck,
    narration,
    ambient,
    noise,
    volume,
    budget: new VoiceBudget(),
    cleanup,
    dispose() {
      for (const finish of cleanup) finish();
      cleanup.clear();
      rooms.delete(ctx);
      for (const node of [master, ambient, music, volume, duck, narration, fx, limit, safety]) node.disconnect();
      void ctx.close();
    },
  };
}
