// CSS and UI always render at native resolution. Only the WebGL drawing
// buffer changes size. The pixel ceilings limit allocation on 4K displays.
export class Graphics {
  constructor(preference, { coarse, cores }) {
    this.coarse = coarse;
    this.lowPower = cores > 0 && cores <= 4;
    this.select(preference);
  }

  select(value) {
    this.mode = ["quality", "performance"].includes(value) ? value : "auto";
    this.compact =
      this.mode === "performance" || (this.mode === "auto" && (this.lowPower || this.coarse));
    this.scale = 1;
    this.frames = this.time = this.steady = 0;
  }

  pixelRatio(w, h, dpr) {
    const limit =
      this.mode === "performance" ? 1 : this.mode === "quality" ? 2 : this.lowPower ? 1.15 : 1.5;
    const budget = this.compact ? 1650000 : 4200000;
    return Math.min(dpr, limit, Math.sqrt(budget / Math.max(1, w * h))) * this.scale;
  }

  // Adapt only after a sustained drop. A long recovery interval prevents
  // toggling resolution repeatedly when performance is close to the target.
  sample(dt) {
    if (this.mode !== "auto" || dt <= 0) return false;
    this.time += dt;
    this.frames++;
    if (this.time < 2.5) return false;
    const fps = this.frames / this.time;
    this.frames = this.time = 0;
    this.steady = fps > 57 ? this.steady + 1 : 0;
    const previous = this.scale;
    if (fps < 46) this.scale = Math.max(0.7, this.scale - 0.15);
    if (this.steady >= 6) {
      this.scale = Math.min(1, this.scale + 0.15);
      this.steady = 0;
    }
    return this.scale !== previous;
  }
}
