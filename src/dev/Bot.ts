import * as THREE from 'three';
import { NavGrid } from '../ai/NavGrid';
import type { App } from '../core/App';

/**
 * Development only. Plays the game through the real controls so tests exercise the same path a person does:
 * keys go in as keyboard events and the camera is turned like a mouse would.
 */
export class Bot {
  nav: NavGrid;
  constructor(private app: App) {
    this.nav = new NavGrid(app.session.house, 0.22, 1.3);
  }
  key(code: string, down: boolean) {
    dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
  }
  tap(code: string) {
    this.key(code, true);
    this.app.step(1 / 60);
    this.key(code, false);
  }
  run(seconds: number, each?: () => void) {
    for (let t = 0; t < seconds; t += 1 / 60) { each?.(); this.app.step(1 / 60); }
  }
  /** Turn the view straight at a point. */
  aim(p: THREE.Vector3) {
    const pl = this.app.session.player, c = pl.camera.position;
    const yaw = Math.atan2(-(p.x - c.x), -(p.z - c.z)), pitch = Math.atan2(p.y - c.y, Math.hypot(p.x - c.x, p.z - c.z));
    pl.lookTowards(yaw, pitch);
  }
  /** Walk somewhere. Returns metres left to go: near zero is success. */
  walk(x: number, y: number, z: number, opts: { shift?: boolean; doors?: boolean; limit?: number } = {}) {
    const s = this.app.session, pl = s.player, goal = new THREE.Vector3(x, y, z);
    let path = this.nav.path(pl.pos, goal), i = 0, stuck = 0, t = 0;
    if (!path.length) return Infinity;
    if (opts.shift) this.key('ShiftLeft', true);
    this.key('KeyW', true);
    while (i < path.length && t < (opts.limit ?? 60)) {
      const p = path[i];
      if (Math.hypot(p.x - pl.pos.x, p.z - pl.pos.z) < 0.12) { i++; continue; }
      pl.lookTowards(Math.atan2(-(p.x - pl.pos.x), -(p.z - pl.pos.z)), -0.1);
      if (opts.doors !== false) for (const d of s.house.doors) if (!d.locked && d.angle < 1.4 && d.center.distanceTo(pl.pos.clone().setY(pl.pos.y + 1)) < 1.3) d.target = 1.5;
      const bx = pl.pos.x, bz = pl.pos.z;
      this.app.step(1 / 60);
      t += 1 / 60;
      stuck = Math.hypot(pl.pos.x - bx, pl.pos.z - bz) < 0.002 ? stuck + 1 : 0;
      if (stuck > 90) break;
    }
    this.key('KeyW', false);
    if (opts.shift) this.key('ShiftLeft', false);
    this.run(0.2);
    const e = path[path.length - 1];
    return Math.hypot(e.x - pl.pos.x, e.z - pl.pos.z) + Math.abs(e.y - pl.pos.y);
  }
}
