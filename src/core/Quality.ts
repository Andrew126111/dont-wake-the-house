import { CONFIG } from '../config';

const Q = CONFIG.render.quality;

/**
 * Keeps the game smooth on slower machines by drawing fewer pixels.
 * It only ever changes resolution, and gives up if that turns out not to be the bottleneck.
 */
export class Quality {
  /** Fraction of full resolution, per side. */
  scale = 1;
  private sum = 0;
  private frames = 0;
  private calm = 0;
  private patience: number = Q.retry;
  /** Average before the last reduction, to see whether it helped. */
  private before = 0;
  private hopeless = false;

  /** Feed the real time between frames, in seconds. Returns true when the resolution should change. */
  sample(dt: number): boolean {
    // Tab switches and loading are not slowness.
    if (dt > 0.25 || dt <= 0) return false;
    this.sum += dt;
    this.frames++;
    if (this.sum < Q.window) return false;
    const mean = this.sum / this.frames;
    this.sum = this.frames = 0;
    if (mean > Q.slow) {
      this.calm = 0;
      if (this.before && mean > this.before * 0.96) {
        // Fewer pixels made no difference, so give them back.
        this.before = 0;
        this.hopeless = true;
        const was = this.scale;
        this.scale = 1;
        return was !== 1;
      }
      if (this.hopeless || this.scale <= Q.min) return false;
      // Raised it too eagerly last time: wait longer before trying again.
      if (this.raised) this.patience *= 2;
      this.raised = false;
      this.before = mean;
      this.scale = Math.max(Q.min, this.scale * Q.step);
      return true;
    }
    this.before = 0;
    if (this.scale >= 1 || mean > Q.fast) return false;
    this.calm += Q.window;
    if (this.calm < this.patience) return false;
    this.calm = 0;
    this.raised = true;
    this.scale = Math.min(1, this.scale / Q.step);
    return true;
  }
  private raised = false;
}
