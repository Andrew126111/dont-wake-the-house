import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import type { Door } from '../house/Door';
import type { House } from '../house/House';
import { NavGrid } from './NavGrid';

/** Anything with a position and a heading that walks about: people and the dog. */
export interface Body { pos: THREE.Vector3; yaw: number; reach?: THREE.Vector3 | null }

/** Follows routes at a natural pace, turning into corners, and deals with doors on the way. */
export class Mover {
  path: THREE.Vector3[] = [];
  speed = 1;
  /** Close doors again after walking through. */
  tidy = true;
  /** Seconds spent getting nowhere, for example against a door held shut. */
  stuck = 0;
  private i = 0;
  private now = 0;
  private gates: { door: Door; at: THREE.Vector3; opened: boolean }[] = [];
  private closing: { door: Door; at: THREE.Vector3; through: boolean }[] = [];
  /** Always shut this one, even if it was found open. */
  home: Door | null = null;

  constructor(private house: House, readonly nav: NavGrid, private body: Body, private turn = 3.4, public opensDoors = true) {}

  get moving() {
    return this.i < this.path.length;
  }
  get left() {
    return this.moving ? NavGrid.length(this.body.pos, this.path.slice(this.i)) : 0;
  }

  /** False if there is no way there. */
  goTo(p: THREE.Vector3) {
    const path = this.nav.path(this.body.pos, p);
    if (!path.length) return false;
    this.path = path;
    this.i = 0;
    this.stuck = 0;
    this.gates = [];
    let a = this.body.pos;
    for (const b of path) {
      for (const d of this.house.doors) {
        if (Math.abs(d.def.floorY - (a.y + b.y) / 2) > 1 || this.gates.some((g) => g.door === d)) continue;
        const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((d.center.x - a.x) * dx + (d.center.z - a.z) * dz) / (dx * dx + dz * dz + 1e-6), 0, 1);
        if (Math.hypot(a.x + dx * t - d.center.x, a.z + dz * t - d.center.z) < 0.32) this.gates.push({ door: d, at: d.center.clone(), opened: false });
      }
      a = b;
    }
    return true;
  }

  /** A shut door on the way that this body cannot open. */
  get blocked() {
    return !this.opensDoors && this.gates.some((g) => g.door.angle < 0.55);
  }

  stop() {
    this.path = [];
    this.i = 0;
    this.gates = [];
  }

  /** Turn on the spot. Returns how far there is still to turn. */
  face(yaw: number, dt: number, rate = this.turn) {
    const off = Math.atan2(Math.sin(yaw - this.body.yaw), Math.cos(yaw - this.body.yaw));
    this.body.yaw += clamp(off * (1 - Math.exp(-dt * 7)), -rate * dt, rate * dt);
    return Math.abs(off);
  }
  facePoint(p: THREE.Vector3, dt: number) {
    return this.face(Math.atan2(p.x - this.body.pos.x, p.z - this.body.pos.z), dt);
  }

  update(dt: number) {
    const { body, house } = this, p = body.pos;
    for (const c of [...this.closing]) {
      const d = Math.hypot(c.at.x - p.x, c.at.z - p.z);
      if (d < 0.45) c.through = true;
      if (c.through && d > 0.98) {
        c.door.target = 0;
        this.closing.splice(this.closing.indexOf(c), 1);
      }
    }
    body.reach = null;
    if (!this.moving) { this.now = 0; return; }

    let want = this.speed;
    for (const g of this.gates) {
      const d = Math.hypot(g.at.x - p.x, g.at.z - p.z);
      if (d > 1.35) continue;
      if (!this.opensDoors) { if (g.door.angle < 0.55 && d < 0.8) want = 0; continue; }
      if (!g.opened && (g.door.angle < 1.2 || g.door === this.home)) {
        g.door.target = 1.5;
        g.opened = true;
        if (this.tidy && !this.closing.some((c) => c.door === g.door)) this.closing.push({ door: g.door, at: g.at, through: false });
      }
      if (g.opened && g.door.angle < 1.0) {
        if (g.door.target === null) g.door.target = 1.5;
        if (d < 1.12) want = 0;
        if (g.door.angle < 0.7) body.reach = g.door.handle();
      }
    }
    const next = this.path[this.i], dx = next.x - p.x, dz = next.z - p.z, d = Math.hypot(dx, dz);
    const heading = Math.atan2(dx, dz), off = this.face(heading, dt);
    // Ease into the last step, and wait for the body to come round before setting off.
    const last = this.i === this.path.length - 1;
    want *= Math.max(0, Math.cos(Math.min(off, 1.6))) ** 1.5 * (last ? clamp(d * 1.8 + 0.12, 0, 1) : 1);
    this.now = damp(this.now, want, 6, dt);
    const go = Math.min(d, this.now * dt);
    p.x += (dx / (d || 1)) * go;
    p.z += (dz / (d || 1)) * go;
    p.y = damp(p.y, house.groundAt(p.x, p.z, p.y), 14, dt);
    this.stuck = this.now < 0.08 ? this.stuck + dt : 0;
    if (d < (last ? 0.06 : 0.16)) this.i++;
  }
}
