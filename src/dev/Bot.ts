import * as THREE from 'three';
import { NavGrid } from '../ai/NavGrid';
import type { App } from '../core/App';
import type { Interactable } from '../interaction/types';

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

  /** Find somewhere to stand from which this thing can actually be pointed at. */
  reach(it: Interactable) {
    const s = this.app.session, pl = s.player, up = it.pos.y > 2.75 ? 3 : 0, p = it.pos.clone();
    const spots: [number, number, number][] = [];
    for (let x = p.x - 1.4; x <= p.x + 1.4; x += 0.2) for (let z = p.z - 1.4; z <= p.z + 1.4; z += 0.2) if (this.nav.walkable(x, up, z)) spots.push([x, z, Math.hypot(x - p.x, z - p.z)]);
    spots.sort((a, b) => Math.abs(a[2] - 0.7) - Math.abs(b[2] - 0.7));
    for (const [x, z] of spots) {
      pl.place(x, up, z, 0);
      pl.eye = 1.12;
      this.app.step(0);
      this.aim(it.pos);
      for (let i = 0; i < 3; i++) this.app.step(1 / 20);
      if (s.interaction.focus === it) return true;
    }
    return false;
  }
}
