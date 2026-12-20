import type { BufferGeometry, MeshStandardMaterial } from "three";
import type { BeltState } from "../../../shared/net/protocol";
import { BELT } from "../../../shared/rules/belts";

// Snapshots round distances to centimetres. A queue can reach a blocked port
// without filling the whole span. Keep running until its final gap closes.
export function queued(s: Pick<BeltState, "length" | "items" | "tier">) {
  return (
    s.tier !== 3 &&
    s.items.length > 0 &&
    s.items.every((it, i) => Math.abs(s.length - i * BELT.ITEM_SPACING - it.d) < 0.006)
  );
}

// Preserve the band phase when switching between moving and parked shared materials.
// Only group zero scrolls. A stop/start costs one UV upload, not a material per belt.
export function switchBand(g: BufferGeometry, band: MeshStandardMaterial, stop: boolean) {
  const uv = g.getAttribute("uv"),
    index = g.index,
    group = g.groups[0];
  if (!band.map || !index || !group) return;
  const phase = (band.map.offset.y % 1) * (stop ? 1 : -1);
  let end = 0;
  for (let i = 0; i < group.count; i++) end = Math.max(end, index.getX(i));
  for (let i = 0; i <= end; i++) uv.setY(i, uv.getY(i) + phase);
  uv.needsUpdate = true;
}
