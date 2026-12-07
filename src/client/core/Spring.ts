/** Critically-tunable damped springs — the backbone of procedural animation. */
export class Spring {
  value = 0;
  velocity = 0;
  target = 0;
  constructor(
    public stiffness = 120,
    public damping = 14,
  ) {}

  impulse(v: number) {
    this.velocity += v;
  }

  update(dt: number) {
    // Semi-implicit Euler, sub-stepped for stability at low frame rates.
    const steps = Math.ceil(dt / (1 / 120));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const a = (this.target - this.value) * this.stiffness - this.velocity * this.damping;
      this.velocity += a * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }
}

export class Spring3 {
  readonly x: Spring;
  readonly y: Spring;
  readonly z: Spring;
  constructor(stiffness = 120, damping = 14) {
    this.x = new Spring(stiffness, damping);
    this.y = new Spring(stiffness, damping);
    this.z = new Spring(stiffness, damping);
  }
  impulse(x: number, y: number, z: number) {
    this.x.impulse(x);
    this.y.impulse(y);
    this.z.impulse(z);
  }
  update(dt: number) {
    this.x.update(dt);
    this.y.update(dt);
    this.z.update(dt);
  }
}
