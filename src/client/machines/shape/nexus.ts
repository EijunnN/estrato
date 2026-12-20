import type { Mesh, MeshStandardMaterial } from "three";

export class NexusScan {
  private pulse = 0;
  private time = 0;
  private ring: Mesh;
  private gem: Mesh;
  private flux: Mesh;
  constructor(
    parts: ReadonlyMap<string, Mesh>,
    private glow: MeshStandardMaterial,
  ) {
    this.ring = parts.get("nexus_ring")!;
    this.gem = parts.get("nexus_crystal")!;
    this.flux = parts.get("nexus_flux")!;
    glow.color.set("#481183");
  }
  complete() {
    this.pulse = 1;
  }
  update(dt: number, speed: number, boost: number) {
    this.time += dt;
    this.ring.rotation.y += dt * (0.9 * speed + boost);
    this.gem.rotation.y += dt * speed * 0.42;
    this.flux.rotation.y = this.gem.rotation.y;
    const wave = Math.sin(this.time * 3);
    this.pulse = Math.max(0, this.pulse - dt * 0.9);
    this.gem.position.y = this.flux.position.y = 0.019 * speed * wave + this.pulse * (1 - this.pulse) * 0.064;
    const flash = Math.max(this.pulse, Math.min(1, boost / 14));
    this.glow.emissive.setRGB(0.42, 0.055 + flash * 0.68, 1);
    this.glow.emissiveIntensity = 0.36 + speed * (1.8 + 0.65 * wave) + flash * 3;
  }
}
