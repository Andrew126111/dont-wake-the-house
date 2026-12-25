import * as THREE from 'three';
import type { SoundName } from '../audio/sounds';
import { CONFIG } from '../config';
import { clamp } from '../core/math';
import { C } from '../house/furniture/common';
import type { House } from '../house/House';
import type { Kit } from '../house/Kit';
import { Mobile } from '../house/Mobile';

interface Kind { name: string; r: number; bounce: number; sound: SoundName; /** Metres it carries when thrown hard. */ loud: number; build: (k: Kit) => void }

const KINDS = {
  ball: { name: 'rubber ball', r: 0.055, bounce: 0.68, sound: 'hit-ball', loud: 7.5, build: (k) => k.ball(0.055, 0, 0, 0, C.red, { surface: 'satin' }, 3).part(new THREE.TorusGeometry(0.0545, 0.004, 5, 26), [0, 0, 0], C.white) },
  tennis: { name: 'tennis ball', r: 0.034, bounce: 0.6, sound: 'hit-ball', loud: 6.5, build: (k) => k.ball(0.034, 0, 0, 0, 0xc6d94a, {}, 2).part(new THREE.TorusGeometry(0.0335, 0.002, 4, 22), [0, 0, 0], C.white, { rot: [0.7, 0.4, 0] }) },
  block: { name: 'wooden block', r: 0.035, bounce: 0.28, sound: 'hit-hard', loud: 8, build: (k) => k.box(0.06, 0.06, 0.06, 0, -0.03, 0, C.blue, { surface: 'satin', bevel: 0.006 }).box(0.036, 0.036, 0.0615, 0, -0.018, 0, C.mustard, { bevel: 0 }) },
  duck: { name: 'rubber duck', r: 0.045, bounce: 0.45, sound: 'squeak', loud: 8.5, build: (k) => k.ball(0.042, 0, -0.008, 0, 0xf0c13a, { surface: 'satin', scale: [1, 0.8, 1.2] }).ball(0.027, 0, 0.038, 0.028, 0xf0c13a, { surface: 'satin' }).box(0.022, 0.008, 0.02, 0, 0.032, 0.058, 0xd9772f, { bevel: 0.003 }).ball(0.004, 0.014, 0.046, 0.05, C.iron, {}, 1).ball(0.004, -0.014, 0.046, 0.05, C.iron, {}, 1) },
  bauble: { name: 'glass bauble', r: 0.042, bounce: 0.35, sound: 'hit-glass', loud: 9, build: (k) => k.ball(0.042, 0, 0, 0, C.red, { surface: 'metal' }, 3).cyl(0.01, 0.01, 0.014, 0, 0.038, 0, C.brass, { surface: 'metal' }, 10) },
  apple: { name: 'apple', r: 0.038, bounce: 0.2, sound: 'hit-soft', loud: 5.5, build: (k) => k.ball(0.038, 0, 0, 0, C.red, { surface: 'satin', scale: [1, 0.9, 1] }).cyl(0.002, 0.003, 0.02, 0, 0.03, 0, C.dark, {}, 5) },
  mug: { name: 'enamel mug', r: 0.045, bounce: 0.32, sound: 'hit-metal', loud: 10, build: (k) => k.cyl(0.038, 0.036, 0.08, 0, -0.04, 0, C.white, { surface: 'satin' }, 18).cyl(0.0385, 0.0385, 0.006, 0, 0.036, 0, C.blue, { surface: 'satin' }, 18).cyl(0.033, 0.033, 0.002, 0, 0.041, 0, 0x2b2f36, {}, 16).part(new THREE.TorusGeometry(0.022, 0.005, 6, 14), [0.044, 0, 0], C.white, { surface: 'satin' }) },
  tin: { name: 'biscuit tin', r: 0.06, bounce: 0.3, sound: 'hit-metal', loud: 10, build: (k) => k.cyl(0.07, 0.07, 0.06, 0, -0.045, 0, C.pine, { surface: 'metal' }, 22).cyl(0.073, 0.073, 0.018, 0, 0.012, 0, C.red, { surface: 'metal' }, 22) },
  book: { name: 'book', r: 0.05, bounce: 0.1, sound: 'hit-hard', loud: 6.5, build: (k) => k.box(0.12, 0.03, 0.17, 0, -0.015, 0, C.green, { bevel: 0.004 }).box(0.114, 0.022, 0.172, 0.004, -0.011, 0, C.cream, { bevel: 0 }) },
  slipper: { name: 'slipper', r: 0.05, bounce: 0.15, sound: 'hit-soft', loud: 4.5, build: (k) => k.box(0.08, 0.02, 0.21, 0, -0.03, 0, C.iron, { bevel: 0.009 }).box(0.082, 0.05, 0.11, 0, -0.02, 0.05, 0x5a6a86, { bevel: 0.02 }) },
} satisfies Record<string, Kind>;

const WHERE: [keyof typeof KINDS, number, number, number][] = [
  ['ball', 1.0, 3.055, 2.75], ['block', 1.72, 3.035, 1.62], ['duck', 5.3, 3.62, 0.8], ['book', 9.65, 3.04, 3.35], ['slipper', 11.95, 3.05, 6.55],
  ['tennis', 1.45, 0.034, 4.95], ['bauble', 2.0, 0.042, 1.75], ['bauble', 1.65, 0.042, 2.05], ['apple', 12.12, 0.948, 2.5], ['mug', 11.05, 0.905, 0.5], ['tin', 10.75, 0.915, 0.36],
  ['apple', 7.2, 0.8, 1.95], ['mug', 8.85, 0.82, 5.62], ['ball', 11.6, 0.055, 7.2], ['tin', 11.65, 0.895, 9.75], ['slipper', 6.05, 0.05, 9.25], ['book', 0.35, 0.755, 8.8],
];

/** Small things you can pick up and throw to make a noise somewhere else. */
export class Throwables {
  held: Throwable | null = null;
  readonly all: Throwable[];
  onImpact: (t: Throwable, speed: number) => void = () => {};
  onPick: (t: Throwable) => void = () => {};

  constructor(private house: House, scene: THREE.Object3D) {
    this.all = WHERE.map(([k, x, y, z], i) => {
      const t = new Throwable(house, KINDS[k], new THREE.Vector3(x, y, z), i * 1.7);
      scene.add(t.object);
      house.interactables.push({
        pos: t.pos, radius: t.kind.r + 0.03, priority: 0.04,
        prompt: () => (this.held || !t.asleep ? null : `Pick up the ${t.kind.name}`),
        use: () => { this.held = t; this.onPick(t); },
      });
      return t;
    });
  }

  /** Let go of whatever is in hand with this velocity. */
  release(from: THREE.Vector3, velocity: THREE.Vector3) {
    const t = this.held;
    if (!t) return;
    this.held = null;
    t.launch(from, velocity);
  }

  update(dt: number) {
    for (const t of this.all) if (t !== this.held) t.update(dt, this.house, (s) => this.onImpact(t, s));
  }
}

export class Throwable {
  readonly object = new THREE.Group();
  readonly vel = new THREE.Vector3();
  asleep = true;
  private lit: Mobile;
  private spin = new THREE.Vector3();

  constructor(house: House, readonly kind: Kind, readonly pos: THREE.Vector3, yaw: number) {
    this.lit = new Mobile(house);
    this.object.add(this.lit.part(kind.build));
    this.object.position.copy(pos);
    this.object.rotation.y = yaw;
    this.lit.lightFrom(pos);
  }

  launch(from: THREE.Vector3, v: THREE.Vector3) {
    this.pos.copy(from);
    this.vel.copy(v);
    this.spin.set(v.z * 3, 2, -v.x * 3);
    this.asleep = false;
  }

  /** Follow the room's lamps, also while carried. */
  relight(at: THREE.Vector3) {
    this.lit.lightFrom(at);
  }

  update(dt: number, house: House, impact: (speed: number) => void) {
    this.relight(this.pos);
    if (this.asleep) { this.object.position.copy(this.pos); return; }
    const { r, bounce } = this.kind, w = house.world, p = this.pos, v = this.vel;
    const free = (x: number, y: number, z: number) => w.isFree(x, z, r, y - r, y + r);
    const n = Math.max(1, Math.ceil((v.length() * dt) / 0.03)), h = dt / n;
    for (let i = 0; i < n && !this.asleep; i++) {
      v.y -= CONFIG.items.gravity * h;
      for (const a of ['x', 'z'] as const) {
        const next = p.clone();
        next[a] += v[a] * h;
        if (free(next.x, next.y, next.z)) p[a] = next[a];
        else { if (Math.abs(v[a]) > 0.7) impact(Math.abs(v[a])); v[a] *= -bounce; }
      }
      const y = p.y + v.y * h, floor = house.groundAt(p.x, p.z, p.y) + r;
      if (y < floor || !free(p.x, y, p.z)) {
        const speed = Math.abs(v.y);
        if (y < floor) p.y = floor;
        if (speed > 0.6) { impact(speed); v.y *= -bounce; this.spin.multiplyScalar(0.7); }
        else v.y = 0;
        // Friction only while touching something.
        const f = Math.exp(-h * (r > 0.04 && bounce < 0.4 ? 9 : 2.6));
        v.x *= f; v.z *= f;
        this.spin.set(v.z / r, 0, -v.x / r);
        if (v.length() < 0.09) { this.asleep = true; v.set(0, 0, 0); }
      } else p.y = y;
    }
    p.x = clamp(p.x, 0.15, 13.85);
    p.z = clamp(p.z, 0.15, 9.85);
    this.object.position.copy(p);
    const angle = this.spin.length() * dt;
    if (angle > 1e-4) this.object.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(this.spin.clone().normalize(), angle));
    // Flat things settle flat.
    if (this.asleep && bounce < 0.4) this.object.rotation.set(0, this.object.rotation.y, 0);
  }
}
