import * as THREE from "three";
import type { PlayerInfo, SnapshotEntry } from "../../shared/net/protocol";
import { lerpAngle } from "../../shared/util/math";
import { RemoteAvatar } from "./RemoteAvatar";

interface Sample {
  t: number;
  s: SnapshotEntry;
}

interface Remote {
  info: PlayerInfo;
  avatar: RemoteAvatar;
  buffer: Sample[];
  pos: THREE.Vector3;
  lastPos: THREE.Vector3;
  vel: THREE.Vector3;
  flags: number;
}

/** Snapshot-interpolated remote players. */
export class RemotePlayers {
  onTravel?: (pos: THREE.Vector3, flags: number, meters: number) => void;
  readonly group = new THREE.Group();
  private readonly remotes = new Map<number, Remote>();

  add(info: PlayerInfo) {
    if (this.remotes.has(info.id)) return;
    const avatar = new RemoteAvatar(info.name, info.hue);
    avatar.root.visible = false; // until first snapshot
    this.group.add(avatar.root);
    this.remotes.set(info.id, {
      info,
      avatar,
      buffer: [],
      pos: new THREE.Vector3(),
      lastPos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      flags: 0,
    });
  }

  remove(id: number) {
    const r = this.remotes.get(id);
    if (!r) return;
    this.group.remove(r.avatar.root);
    r.avatar.dispose();
    this.remotes.delete(id);
  }

  get(id: number) {
    return this.remotes.get(id);
  }

  list() {
    return [...this.remotes.values()].map((r) => r.info);
  }

  /** Where each visible remote player stands and faces (for the map). */
  *placed() {
    for (const r of this.remotes.values())
      if (r.avatar.root.visible) yield { info: r.info, x: r.pos.x, z: r.pos.z, yaw: r.avatar.root.rotation.y };
  }

  positions(out: THREE.Vector3[]) {
    for (const r of this.remotes.values()) if (r.avatar.root.visible) out.push(r.pos);
    return out;
  }

  pushSnapshot(serverTime: number, entries: SnapshotEntry[], selfId: number) {
    for (const e of entries) {
      if (e.id === selfId) continue;
      const r = this.remotes.get(e.id);
      if (!r) continue;
      r.buffer.push({ t: serverTime, s: e });
      if (r.buffer.length > 30) r.buffer.shift();
    }
  }

  /** @param renderTime server-clock time to display (already includes interpolation delay) */
  update(dt: number, renderTime: number) {
    for (const r of this.remotes.values()) {
      const b = r.buffer;
      if (b.length === 0) continue;
      // Drop samples older than the pair we need.
      while (b.length >= 3 && b[1]!.t <= renderTime) b.shift();
      const a = b[0]!;
      const c = b[1];
      let yaw: number, pitch: number;
      r.lastPos.copy(r.pos);
      if (c && renderTime >= a.t) {
        const k = Math.min((renderTime - a.t) / Math.max(c.t - a.t, 1), 1.25); // tiny extrapolation if late
        r.pos.set(a.s.x + (c.s.x - a.s.x) * k, a.s.y + (c.s.y - a.s.y) * k, a.s.z + (c.s.z - a.s.z) * k);
        yaw = lerpAngle(a.s.yaw, c.s.yaw, Math.min(k, 1));
        pitch = a.s.pitch + (c.s.pitch - a.s.pitch) * Math.min(k, 1);
        r.flags = k < 0.5 ? a.s.flags : c.s.flags;
      } else {
        r.pos.set(a.s.x, a.s.y, a.s.z);
        yaw = a.s.yaw;
        pitch = a.s.pitch;
        r.flags = a.s.flags;
      }
      if (!r.avatar.root.visible) {
        r.avatar.root.visible = true;
        r.lastPos.copy(r.pos);
      }
      if (dt > 0) r.vel.subVectors(r.pos, r.lastPos).divideScalar(dt);
      this.onTravel?.(r.pos, r.flags, Math.hypot(r.pos.x - r.lastPos.x, r.pos.z - r.lastPos.z));
      r.avatar.update(dt, r.pos, yaw, pitch, r.flags, r.vel);
    }
  }
}
