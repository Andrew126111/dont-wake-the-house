import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import type { House } from '../house/House';
import type { Kit } from '../house/Kit';
import { Mobile } from '../house/Mobile';
import { onStairs, treadHeight } from '../house/Stairs';
import { bend, orient } from './ik';

export interface Look {
  height: number;
  skin: number;
  hair: number;
  hairStyle: 'short' | 'bun' | 'braids' | 'none';
  top: number;
  trim: number;
  bottoms: number;
  shoes: number;
  /** Long robe or nightgown colour, reaching the knees. */
  robe?: number;
  beard?: number;
  glasses?: boolean;
  hat?: number;
  /** Him: belly, buckle, fur, mittens and a sack. */
  santa?: boolean;
  /** Chest and belly width. */
  build: number;
  head: number;
}

/** Where somebody sleeps, and how they get out. Pelvis positions in world space. */
export interface BedPose { lie: THREE.Vector3; edge: THREE.Vector3; stand: THREE.Vector3; /** Direction the feet point, and direction faced when sitting on the edge. */ along: number; out: number }

interface Foot { side: 1 | -1; pos: THREE.Vector3; from: THREE.Vector3; to: THREE.Vector3; swing: number; time: number; yaw: number }

const v = () => new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
export const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * A person with no recorded animation. Feet are planted on the floor and only move by stepping,
 * knees and elbows are solved to reach, and everything else leans and sways to match.
 */
export class Humanoid {
  readonly object = new THREE.Group();
  readonly pos = v();
  yaw = 0;
  /** 0 lying down, about 0.35 sitting up, 0.7 on the edge of the bed, 1 on their feet. */
  up = 1;
  bed: BedPose | null = null;
  /** The quilt above them, which sinks while they are up. */
  quilt: THREE.Object3D | null = null;
  private covered = 1;
  /** What the head turns to. */
  lookAt: THREE.Vector3 | null = null;
  /** Extra head turn for scanning a room. */
  scan = 0;
  /** 0..1, right arm raised with a flashlight. */
  torch = 0;
  torchTarget: THREE.Vector3 | null = null;
  /** World point the left hand stretches to. */
  reach: THREE.Vector3 | null = null;
  /** World point the right hand stretches to, before the torch. */
  reachRight: THREE.Vector3 | null = null;
  /** 0..1, bend down to look under things. */
  stoop = 0;
  handsOnHips = 0;
  asleep = false;
  /** 0..1 mouth, driven by speech. */
  talking = 0;
  onStep: (pos: THREE.Vector3) => void = () => {};
  /** Metres per second, measured. */
  speed = 0;

  readonly head = v();
  readonly headDir = new THREE.Vector3(0, 0, 1);
  readonly torchTip = v();
  readonly torchDir = new THREE.Vector3(0, 0, 1);

  private parts: Record<string, THREE.Group> = {};
  private eyes: THREE.Object3D[] = [];
  private mouth!: THREE.Object3D;
  readonly lit: Mobile;
  private L;
  private feet: [Foot, Foot];
  private last = v();
  private vel = v();
  private lastFoot = 0;
  private time = Math.random() * 10;
  private blink = 3;
  private bob = 0;
  private headYaw = 0;
  private headPitch = 0;
  private torchNow = 0;
  private stoopNow = 0;
  private hipsNow = 0;
  private lean = 0;
  private hand = [v(), v()];
  private shadow: THREE.Mesh;
  private reachK = [0, 0];

  constructor(private house: House, private look: Look, build?: (parts: Humanoid['parts'], lit: Mobile) => void) {
    const H = look.height;
    this.L = { thigh: 0.245 * H, shin: 0.225 * H, ankle: 0.045 * H, hip: 0.055 * H, chest: 0.17 * H, neck: 0.3 * H, head: 0.075 * H * look.head, shoulder: 0.275 * H, wide: 0.115 * H * look.build, upper: 0.16 * H, fore: 0.15 * H };
    this.lit = new Mobile(house);
    this.feet = ([-1, 1] as const).map((side) => ({ side, pos: v(), from: v(), to: v(), swing: 1, time: 0.35, yaw: 0 })) as [Foot, Foot];
    this.model();
    build?.(this.parts, this.lit);
    for (const g of Object.values(this.parts)) this.object.add(g);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.shadow.renderOrder = 1;
    this.object.add(this.shadow);
    this.object.traverse((o) => { o.frustumCulled = false; });
  }

  private model() {
    const { look: l, L, lit } = this, H = l.height, b = l.build, p = this.parts;
    const add = (name: string, f: (k: Kit) => void) => { p[name] = lit.part(f); };
    add('pelvis', (k) => {
      k.box(0.2 * H * b * 0.95, 0.12 * H, 0.13 * H * b, 0, -0.06 * H, 0, l.bottoms, { bevel: 0.035 });
      if (l.santa) {
        const fur = l.trim, w = H * b;
        k.part(new THREE.CylinderGeometry(0.116 * w, 0.165 * w, 0.27 * H, 22, 3), [0, -0.105 * H, 0.006 * H], l.robe!);
        for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; k.ball(0.033 * H, Math.sin(a) * 0.163 * w, -0.24 * H + (i % 2) * 0.006, Math.cos(a) * 0.163 * w + 0.006 * H, fur, { scale: [1.5, 0.85, 0.8], rot: [0, a, 0] }, 2); }
        for (let i = 0; i < 6; i++) k.ball(0.021 * H, 0, -0.045 * H - i * 0.034 * H, (0.128 + i * 0.0085) * w, fur, { scale: [1.15, 1.45, 0.6] }, 2);
      } else if (l.robe !== undefined) k.part(new THREE.CylinderGeometry(0.108 * H * b, 0.172 * H * b, 0.32 * H, 18, 3).scale(1, 1, 0.98), [0, -0.13 * H, 0.006 * H], l.robe).cyl(0.112 * H * b, 0.114 * H * b, 0.022 * H, 0, 0.008 * H, 0, l.trim, { scale: [1, 1, 0.9] }, 18).box(0.012, 0.2 * H, 0.01, 0.03 * H, -0.18 * H, 0.105 * H * b, l.trim, { rot: [0.12, 0, 0.05] });
    });
    add('chest', (k) => {
      const c = l.robe ?? l.top;
      if (l.santa) {
        const w = H * b, fur = l.trim;
        k.ball(0.13 * w, 0, -0.035 * H, 0.012 * H, c, { scale: [1, 0.95, 0.98] }, 3).ball(0.118 * w, 0, 0.085 * H, 0, c, { scale: [1.02, 0.68, 0.78] }, 3);
        // Belt and buckle.
        k.cyl(0.127 * w, 0.13 * w, 0.036 * H, 0, -0.112 * H, 0.008 * H, 0x14100e, { surface: 'satin' }, 26);
        const z = 0.14 * w;
        for (const s of [-1, 1]) k.box(0.008 * H, 0.05 * H, 0.012, s * 0.027 * H, -0.119 * H, z, 0xd9a441, { surface: 'metal', bevel: 0.003 }).box(0.062 * H, 0.008 * H, 0.012, 0, -0.094 * H + (s - 1) * 0.0105 * H * 2 / 2, z, 0xd9a441, { surface: 'metal', bevel: 0.003 });
        k.box(0.026 * H, 0.006 * H, 0.012, 0.006 * H, -0.098 * H, z + 0.004, 0xd9a441, { surface: 'metal', bevel: 0.002 });
        for (let i = 0; i < 6; i++) { const y = -0.07 * H + i * 0.032 * H; k.ball(0.021 * H, 0, y, 0.012 * H + 0.127 * w * Math.sqrt(Math.max(0.4, 1 - ((y + 0.035 * H) / (0.17 * w)) ** 2)), fur, { scale: [1.15, 1.45, 0.6] }, 2); }
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; k.ball(0.03 * H, Math.sin(a) * 0.062 * w, 0.142 * H, Math.cos(a) * 0.055 * w, fur, { scale: [1, 0.8, 1] }, 1); }
        // The sack, over the left shoulder.
        const sack = 0x6d4a2c;
        k.ball(0.17 * H, -0.03 * H, -0.03 * H, -0.2 * H, sack, { scale: [1, 1.18, 0.82], rot: [0.12, 0, 0.12] }, 3).ball(0.1 * H, 0.07 * H, -0.09 * H, -0.22 * H, sack, {}, 2).ball(0.09 * H, -0.13 * H, 0.03 * H, -0.2 * H, sack, {}, 2);
        k.part(new THREE.ConeGeometry(0.1 * H, 0.17 * H, 14, 1), [-0.065 * H, 0.15 * H, -0.14 * H], sack, { rot: [0.5, 0, 0.3] });
        k.part(new THREE.TorusGeometry(0.034 * H, 0.008 * H, 6, 14), [-0.078 * H, 0.19 * H, -0.112 * H], 0xd9c08a, { rot: [Math.PI / 2 + 0.5, 0, 0.3] });
        k.box(0.055 * H, 0.055 * H, 0.055 * H, 0.0, 0.11 * H, -0.2 * H, 0x2f6f5a, { rot: [0.4, 0.5, 0.2] }).box(0.057 * H, 0.012 * H, 0.057 * H, 0.0, 0.132 * H, -0.196 * H, 0xd9a441, { rot: [0.4, 0.5, 0.2] });
        return;
      }
      k.part(new THREE.CylinderGeometry(0.1 * H * b, 0.105 * H * b, 0.2 * H, 14, 1).scale(1, 1, 0.72), [0, 0.0, 0], c).ball(0.112 * H * b, 0, 0.1 * H, 0, c, { scale: [1.08, 0.62, 0.72] }, 2);
      k.box(0.03 * H, 0.18 * H, 0.012, 0, -0.06 * H, 0.074 * H * b, l.top, { bevel: 0.003 });
      for (let i = 0; i < 4; i++) k.ball(0.007, 0, -0.04 * H + i * 0.045 * H, 0.08 * H * b, l.trim, {}, 1);
      for (const s of [-1, 1]) k.box(0.05 * H, 0.03 * H, 0.012, s * 0.028 * H, 0.135 * H, 0.06 * H, l.trim, { rot: [0.5, 0, s * 0.6], bevel: 0.003 });
      k.cyl(0.032 * H, 0.038 * H, 0.06 * H, 0, 0.12 * H, 0, l.skin, {}, 10);
    });
    add('head', (k) => this.face(k));
    for (const s of ['L', 'R']) {
      const side = s === 'L' ? -1 : 1;
      add(`upper${s}`, (k) => k.cyl(0.03 * H, 0.036 * H, L.upper, 0, -L.upper, 0, l.robe ?? l.top, {}, 10).ball(0.041 * H, 0, 0, 0, l.robe ?? l.top, {}, 2).ball(0.03 * H, 0, -L.upper, 0, l.robe ?? l.top, {}, 1));
      add(`fore${s}`, (k) => {
        if (l.santa) {
          const glove = 0x1d1916, y = -L.fore;
          k.cyl(0.036 * H, 0.032 * H, L.fore * 0.9, 0, y * 0.9, 0, l.top, {}, 12);
          for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.ball(0.02 * H, Math.sin(a) * 0.03 * H, y * 0.9, Math.cos(a) * 0.03 * H, l.trim, {}, 1); }
          k.ball(0.028 * H, 0, y - 0.022 * H, 0, glove, { scale: [0.95, 1.05, 0.72] }, 2);
          // The right hand keeps one finger out, for later. The rest are curled.
          for (let i = 0; i < 4; i++) {
            const x = -side * (i - 1.5) * 0.0125 * H, point = side > 0 && i === 1;
            if (point) k.cyl(0.0072 * H, 0.0085 * H, 0.056 * H, x, y - 0.094 * H, 0, glove, {}, 9).ball(0.0074 * H, x, y - 0.094 * H, 0, glove, {}, 2);
            else k.ball(0.0115 * H, x, y - 0.044 * H, 0.004 * H, glove, { scale: [0.85, 1, 1.1] }, 2).ball(0.0095 * H, x, y - 0.036 * H, 0.018 * H, glove, {}, 1);
          }
          k.ball(0.011 * H, side * -0.024 * H, y - 0.022 * H, 0.012 * H, glove, { scale: [0.9, 1.9, 0.9], rot: [-0.5, 0, side * -0.4] }, 2);
          return;
        }
        k.cyl(0.028 * H, 0.03 * H, L.fore * 0.86, 0, -L.fore * 0.86, 0, l.top, {}, 10).cyl(0.032 * H, 0.032 * H, 0.02 * H, 0, -L.fore * 0.88, 0, l.trim, {}, 10);
        k.box(0.036 * H, 0.045 * H, 0.022 * H, 0, -L.fore - 0.03 * H, 0, l.skin, { bevel: 0.008 });
        for (let i = 0; i < 4; i++) k.box(0.0085 * H, 0.036 * H, 0.012 * H, (i - 1.5) * 0.0095 * H, -L.fore - 0.062 * H, 0.004, l.skin, { bevel: 0.004, rot: [-0.2, 0, 0] });
        k.box(0.01 * H, 0.032 * H, 0.012 * H, side * 0.023 * H, -L.fore - 0.035 * H, 0.008 * H, l.skin, { bevel: 0.004, rot: [-0.3, 0, side * 0.5] });
      });
      const leg = (l.robe === undefined ? 0.043 : 0.034) * H;
      add(`thigh${s}`, (k) => k.cyl(leg, leg * 1.2, L.thigh, 0, -L.thigh, 0, l.bottoms, {}, 10).ball(leg, 0, -L.thigh, 0, l.bottoms, {}, 1));
      add(`shin${s}`, (k) => { if (l.santa) { k.cyl(0.044 * H, 0.05 * H, L.shin * 0.96, 0, -L.shin, 0, l.shoes, { surface: 'satin' }, 14); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.ball(0.021 * H, Math.sin(a) * 0.044 * H, -L.shin * 0.08, Math.cos(a) * 0.044 * H, l.trim, {}, 1); } return; } k.cyl(0.032 * H, 0.043 * H, L.shin, 0, -L.shin, 0, l.bottoms, {}, 10).cyl(0.036 * H, 0.036 * H, 0.016 * H, 0, -L.shin * 0.99, 0, l.trim, {}, 10); });
      add(`foot${s}`, (k) => l.santa ? k.box(0.066 * H, 0.05 * H, 0.15 * H, 0, -L.ankle, 0.03 * H, l.shoes, { surface: 'satin', bevel: 0.03 }).ball(0.046 * H, 0, 0.002 * H, -0.006 * H, l.shoes, { surface: 'satin' }, 2) : k.box(0.052 * H, 0.018 * H, 0.145 * H, 0, -L.ankle, 0.025 * H, l.trim, { bevel: 0.008 }).box(0.052 * H, 0.032 * H, 0.085 * H, 0, -L.ankle + 0.014 * H, 0.052 * H, l.shoes, { bevel: 0.014 }).ball(0.026 * H, 0, -0.006 * H, -0.01 * H, l.skin, {}, 1));
    }
    add('torch', (k) => k.cyl(0.02, 0.018, 0.17, 0, -0.085, 0, 0x2c2f36, { surface: 'metal' }, 12).cyl(0.034, 0.021, 0.05, 0, 0.08, 0, 0x2c2f36, { surface: 'metal' }, 14).cyl(0.03, 0.03, 0.004, 0, 0.13, 0, 0xfff0cc, { surface: 'glow', boost: 3 }, 14));
    // Eyelids and mouth move, so they stay separate.
    const eye = 0.034 * H * l.head * 0.95;
    for (const s of [-1, 1]) {
      const e = lit.part((k) => k.ball(0.0105 * H * l.head, 0, 0, 0, 0x14100e, { surface: 'metal' }, 2));
      e.position.set(s * eye * 0.92, 0.008 * H, 0.071 * H * l.head);
      p.head.add(e);
      this.eyes.push(e);
    }
    this.mouth = lit.part((k) => k.box(0.03 * H, 0.012 * H, 0.008, 0, -0.006 * H, 0, 0x5a2320, { bevel: 0.003 }));
    this.mouth.position.set(0, -0.036 * H * l.head, 0.069 * H * l.head);
    if (!l.santa) p.head.add(this.mouth);
  }

  private face(k: Kit) {
    const { look: l } = this, r = this.L.head, h = l.hair;
    k.ball(r, 0, 0, 0, l.skin, { scale: [0.92, 1.05, 0.95] }, 3);
    k.ball(r * 0.17, 0, -r * 0.08, r * 0.98, new THREE.Color(l.skin).offsetHSL(0, 0.06, -0.04).getHex(), { scale: [0.9, 0.9, 1] }, 2);
    for (const s of [-1, 1]) k.ball(r * 0.19, s * r * 0.92, -r * 0.05, 0, l.skin, { scale: [0.5, 1, 0.8] }, 1).box(r * 0.36, r * 0.075, r * 0.08, s * r * 0.4, r * 0.32, r * 0.86, h, { rot: [0, s * 0.35, -s * 0.1], bevel: 0.004 });
    if (l.hairStyle !== 'none') {
      k.part(new THREE.SphereGeometry(r * 1.06, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), [0, r * 0.1, -r * 0.1], h, { rot: [-0.45, 0, 0] });
      // Bed hair.
      const n = l.hat !== undefined ? 0 : l.hairStyle === 'short' ? 9 : 5;
      for (let i = 0; i < n; i++) k.part(new THREE.ConeGeometry(r * 0.17, r * 0.5, 5), [Math.sin(i * 2.1) * r * 0.55, r * (0.98 + (i % 3) * 0.06), Math.cos(i * 1.7) * r * 0.45 - r * 0.15], h, { rot: [Math.cos(i * 3) * 0.7, i, Math.sin(i * 2.1) * 0.7] });
      if (l.hairStyle === 'bun') k.ball(r * 0.46, 0, r * 0.85, -r * 0.72, h, {}, 2).part(new THREE.TorusGeometry(r * 0.32, r * 0.08, 6, 14), [0, r * 0.62, -r * 0.58], l.trim, { rot: [0.9, 0, 0] });
      if (l.hairStyle === 'braids') for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.ball(r * (0.27 - i * 0.025), s * r * 0.95, -r * (0.2 + i * 0.32), -r * 0.1, i === 4 ? l.trim : h, {}, 1);
    }
    if (l.santa) {
      // Cheeks, and a beard in overlapping curls, longest in the middle.
      for (const s of [-1, 1]) k.ball(r * 0.27, s * r * 0.5, -r * 0.16, r * 0.72, 0xe08f78, { scale: [1, 0.85, 0.7] }, 2);
      for (let row = 0; row < 5; row++) for (let i = 0; i < 7 - row; i++) {
        const u = (i - (6 - row) / 2) / 3, a = u * 1.35;
        k.ball(r * (0.33 - row * 0.012), Math.sin(a) * r * (0.92 - row * 0.09), -r * (0.42 + row * 0.3) + Math.abs(u) * r * 0.3, Math.cos(a) * r * (0.72 + row * 0.03) + r * 0.08, l.beard!, { scale: [0.85, 1.25, 0.8], rot: [0, a, u * 0.5] }, 2);
      }
      for (const s of [-1, 1]) k.ball(r * 0.25, s * r * 0.25, -r * 0.36, r * 0.98, l.beard!, { scale: [1.35, 0.62, 0.6], rot: [0, s * 0.3, -s * 0.35] }, 2).ball(r * 0.14, s * r * 0.55, -r * 0.44, r * 0.86, l.beard!, { scale: [1.3, 0.6, 0.6], rot: [0, s * 0.5, s * 0.3] }, 2);
      // Half-moon glasses, low on the nose.
      for (const s of [-1, 1]) k.part(new THREE.TorusGeometry(r * 0.2, r * 0.022, 6, 16, Math.PI), [s * r * 0.36, -r * 0.0, r * 1.02], 0xd9a441, { surface: 'metal', rot: [0, 0, Math.PI] }).box(r * 0.4, r * 0.035, r * 0.03, s * r * 0.36, -r * 0.0, r * 1.02, 0xd9a441, { surface: 'metal', bevel: 0 }).box(r * 0.025, r * 0.025, r * 0.95, s * r * 0.7, r * 0.0, r * 0.52, 0xd9a441, { surface: 'metal', bevel: 0 });
      k.box(r * 0.34, r * 0.03, r * 0.03, 0, r * 0.01, r * 1.06, 0xd9a441, { surface: 'metal', bevel: 0 });
    } else if (l.beard !== undefined) {
      const big = l.beard === 0xf4f1ea;
      k.ball(r * (big ? 0.85 : 0.72), 0, -r * (big ? 0.75 : 0.42), r * (big ? 0.42 : 0.3), l.beard, { scale: big ? [0.95, 1.15, 0.7] : [1.06, 0.72, 0.86] }, 2);
      for (const s of [-1, 1]) k.box(r * 0.45, r * 0.16, r * 0.16, s * r * 0.24, -r * 0.33, r * 0.95, l.beard, { rot: [0, s * 0.25, -s * 0.22], bevel: 0.008 });
    }
    if (l.glasses && !l.santa) for (const s of [-1, 1]) k.part(new THREE.TorusGeometry(r * 0.24, r * 0.03, 6, 16), [s * r * 0.38, r * 0.1, r * 0.98], 0x23262d, { surface: 'satin' }).box(r * 0.03, r * 0.03, r * 0.9, s * r * 0.78, r * 0.12, r * 0.5, 0x23262d, { bevel: 0 });
    if (l.hat !== undefined) k.part(new THREE.TorusGeometry(r * 0.88, r * 0.2, 8, 20), [0, r * 0.42, -r * 0.04], 0xf4f1ea, { rot: [Math.PI / 2 - 0.15, 0, 0] }).part(new THREE.ConeGeometry(r * 0.85, r * 1.5, 14), [0, r * 1.1, -r * 0.2], l.hat, { rot: [-0.35, 0, 0.1] }).part(new THREE.ConeGeometry(r * 0.4, r * 1.1, 10), [r * 0.32, r * 1.45, -r * 0.75], l.hat, { rot: [-1.9, 0, -0.5] }).ball(r * 0.22, r * 0.5, r * 1.1, -r * 1.2, 0xf4f1ea, {}, 2);
  }

  /** Stand somewhere at once. */
  place(p: THREE.Vector3, yaw: number) {
    this.pos.copy(p);
    this.last.copy(p);
    this.yaw = yaw;
    for (const f of this.feet) { f.pos.copy(this.home(f)); f.swing = 1; f.yaw = yaw; }
  }

  private home(f: Foot, out = v()) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), w = f.side * this.L.hip * 1.1;
    // Facing is +z, so the body's right is -x when yaw is 0.
    out.set(this.pos.x - c * w, 0, this.pos.z + s * w);
    out.y = this.footing(out.x, out.z);
    return out;
  }
  private footing(x: number, z: number) {
    const { y } = this.pos;
    return onStairs(x, z) && y > 0.02 ? treadHeight(x) : this.house.groundAt(x, z, y);
  }

  private step(dt: number) {
    const run = this.speed, stride = clamp(run * 0.3, 0.05, 0.5);
    this.feet.forEach((f, i) => {
      const other = this.feet[1 - i], home = this.home(f);
      if (f.swing < 1) {
        f.swing = Math.min(1, f.swing + dt / f.time);
        const ahead = Math.min(0.42, run * (0.3 + (1 - f.swing) * f.time));
        const k = run > 0.05 ? ahead / run : 0;
        f.to.set(home.x + this.vel.x * k, 0, home.z + this.vel.z * k);
        f.to.y = this.footing(f.to.x, f.to.z);
        const e = smoothstep(0, 1, f.swing);
        f.pos.lerpVectors(f.from, f.to, e);
        // Lift clears the higher of the two treads.
        f.pos.y = lerp(f.from.y, f.to.y, smoothstep(0, 0.6, f.swing)) + Math.sin(f.swing * Math.PI) * (0.05 + Math.min(0.06, run * 0.04)) + Math.max(0, f.to.y - f.from.y) * Math.sin(f.swing * Math.PI) * 0.4;
        f.yaw += turnTo(f.yaw, this.yaw) * (1 - Math.exp(-dt * 14));
        if (f.swing >= 1) { f.pos.copy(f.to); if (this.up > 0.95) this.onStep(f.pos); }
        return;
      }
      const off = Math.hypot(f.pos.x - home.x, f.pos.z - home.z), twist = Math.abs(turnTo(f.yaw, this.yaw));
      const behind = -((f.pos.x - home.x) * this.vel.x + (f.pos.z - home.z) * this.vel.z) / Math.max(run, 0.05);
      const due = run > 0.12 ? behind > stride && this.lastFoot !== i : off > 0.07 || twist > 0.45;
      if ((due || off > 0.75) && other.swing > (run > 0.12 ? 0.92 : 0.99)) {
        f.from.copy(f.pos);
        f.swing = 0;
        f.time = clamp(0.44 - run * 0.09, 0.24, 0.42);
        this.lastFoot = i;
      }
    });
  }

  update(dt: number) {
    this.time += dt;
    const { L, parts: p, pos } = this, t = this.time;
    if (dt > 0) {
      this.vel.set((pos.x - this.last.x) / dt, 0, (pos.z - this.last.z) / dt);
      if (this.vel.length() > 4) this.vel.set(0, 0, 0);
      this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
    }
    this.last.copy(pos);
    const inBed = this.bed && this.up < 1;
    if (!inBed) this.step(dt);

    this.torchNow = damp(this.torchNow, this.torch, 5, dt);
    this.stoopNow = damp(this.stoopNow, this.stoop, 3.2, dt);
    this.hipsNow = damp(this.hipsNow, this.handsOnHips, 5, dt);
    this.lean = damp(this.lean, clamp(this.speed * 0.07, 0, 0.14), 5, dt);

    // Pelvis: rides above the feet, dips at each step and shifts over the standing leg.
    const [a, b] = this.feet, legs = L.thigh + L.shin + L.ankle;
    const swing = a.swing < 1 ? a : b.swing < 1 ? b : null;
    const lift = swing ? Math.sin(swing.swing * Math.PI) : 0;
    this.bob = damp(this.bob, lift, 16, dt);
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const right = v().set(-c, 0, s), fwd = v().set(s, 0, c);
    let yaw = this.yaw, pitch = this.lean + this.stoopNow * 0.95;
    const low = Math.min(a.pos.y, b.pos.y), sink = Math.abs(a.pos.y - b.pos.y) * 0.25;
    const pelvis = v().copy(pos).setY(Math.max(pos.y - 0.1, low) * 0.5 + pos.y * 0.5 + legs * (0.955 - this.stoopNow * 0.24) - 0.018 + this.bob * 0.022 - sink * 0.2);
    pelvis.addScaledVector(right, -(swing?.side ?? 0) * 0.022 * this.bob + Math.sin(t * 0.7) * 0.006);
    pelvis.addScaledVector(fwd, -this.stoopNow * 0.16);
    const foot = this.feet.map((f) => f.pos.clone().setY(f.pos.y + L.ankle));
    const footYaw = this.feet.map((f) => f.yaw);
    let legFront = fwd.clone();

    if (inBed) {
      // Blend between four poses: flat out, sitting up, on the edge, standing.
      const bed = this.bed!, u = this.up;
      const lieK = 1 - smoothstep(0, 0.35, u), edgeK = smoothstep(0.42, 0.72, u), standK = smoothstep(0.76, 1, u);
      yaw = bed.along + turnTo(bed.along, bed.out) * edgeK;
      const seat = bed.lie.clone().lerp(bed.edge, edgeK), standing = bed.stand.clone().setY(bed.stand.y + legs * 0.955 - 0.018);
      pelvis.copy(seat).lerp(standing, standK);
      pelvis.addScaledVector(v().set(Math.sin(bed.out), 0, Math.cos(bed.out)), Math.sin(standK * Math.PI) * 0.1);
      pitch = -lieK * (Math.PI / 2 - 0.34) - (1 - lieK) * (1 - edgeK) * 0.18 + edgeK * 0.12 + Math.sin(standK * Math.PI) * 0.55;
      const f2 = v().set(Math.sin(yaw), 0, Math.cos(yaw)), r2 = v().set(-Math.cos(yaw), 0, Math.sin(yaw));
      right.copy(r2); fwd.copy(f2);
      this.feet.forEach((f, i) => {
        const flat = bed.lie.clone().addScaledVector(v().set(Math.sin(bed.along), 0, Math.cos(bed.along)), (L.thigh + L.shin) * 0.992).add(v().set(0, -0.03, 0)).addScaledVector(v().set(-Math.cos(bed.along), 0, Math.sin(bed.along)), f.side * 0.1);
        this.pos.copy(bed.stand); this.yaw = bed.out;
        const floor = this.home(f).setY(bed.stand.y + L.ankle);
        const swingOut = smoothstep(0.38 + i * 0.06, 0.66 + i * 0.06, u);
        foot[i].copy(flat).lerp(floor, swingOut).y += Math.sin(swingOut * Math.PI) * 0.12;
        footYaw[i] = yaw;
        f.pos.copy(floor).setY(bed.stand.y); f.yaw = bed.out; f.swing = 1;
      });
      this.last.copy(this.pos);
      this.speed = 0;
      legFront = v().set(f2.x, 0.9 * (1 - standK) + 0.02, f2.z).normalize();
    }

    // Spine.
    const back = v().set(fwd.x * Math.sin(pitch), Math.cos(pitch), fwd.z * Math.sin(pitch));
    const chestFront = v().set(fwd.x * Math.cos(pitch), -Math.sin(pitch), fwd.z * Math.cos(pitch));
    const breath = Math.sin(t * (this.asleep ? 1.35 : 2)) * (this.asleep ? 1 : 0.6);
    const arm = clamp((this.feetAhead(0) - this.feetAhead(1)) / 0.7, -1, 1) * Math.min(1, this.speed * 1.4);
    // Shoulders counter-rotate against the hips.
    const twist = arm * 0.14;
    const chestF = chestFront.clone().applyAxisAngle(back, twist), side = v().crossVectors(back, chestF).negate();
    orient(p.pelvis, pelvis, back.clone().lerp(v().set(0, 1, 0), inBed ? 0 : 0.6).negate(), fwd.clone().applyAxisAngle(back, -twist * 0.6));
    const chest = pelvis.clone().addScaledVector(back, L.chest * (1 + breath * 0.008));
    orient(p.chest, chest, back.clone().negate(), chestF);
    p.chest.scale.set(1, 1, 1 + breath * 0.03);

    // Head: turns towards something, or scans.
    const head = pelvis.clone().addScaledVector(back, L.neck + L.head * 1.12).addScaledVector(chestF, 0.012 + this.stoopNow * 0.03);
    let hy = this.scan, hp = this.asleep ? 0 : this.stoopNow * -0.35;
    if (this.lookAt && !this.asleep) {
      const d = this.lookAt.clone().sub(head);
      hy = clamp(turnTo(yaw, Math.atan2(d.x, d.z)), -1.25, 1.25);
      hp = clamp(Math.atan2(-d.y, Math.hypot(d.x, d.z)), -0.7, 0.8) - (inBed ? 0 : pitch * 0.4);
    }
    this.headYaw = damp(this.headYaw, hy, 6, dt);
    this.headPitch = damp(this.headPitch, hp, 6, dt);
    const lying = inBed ? 1 - smoothstep(0.1, 0.35, this.up) : 0;
    const face = fwd.clone().applyAxisAngle(v().set(0, 1, 0), this.headYaw);
    face.y = -Math.tan(clamp(this.headPitch, -1, 1));
    face.normalize().lerp(v().copy(chestFront).addScaledVector(right, 0.25), lying).normalize();
    const crown = v().set(0, 1, 0).lerp(back, 0.25 + lying * 0.75).addScaledVector(right, Math.sin(t * 0.9) * 0.012).normalize();
    orient(p.head, head, crown.negate(), face);
    this.head.copy(head);
    this.headDir.copy(face);
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 4;
    const lids = this.asleep ? 0.12 : this.blink < 0 ? 0.12 : 1;
    for (const e of this.eyes) e.scale.set(1, damp(e.scale.y, lids, 30, dt), 1);
    this.talking = damp(this.talking, 0, 2.2, dt);
    this.mouth.scale.y = 0.45 + this.talking * (1.3 + 1.1 * Math.sin(t * 23) * Math.sin(t * 9.1));

    // Legs.
    this.feet.forEach((f, i) => {
      const n = f.side < 0 ? 'L' : 'R', hip = pelvis.clone().addScaledVector(right, f.side * L.hip).addScaledVector(back, -0.03);
      const knee = v(), ankle = foot[i];
      const pole = inBed ? legFront : v().set(Math.sin(f.yaw), 0.15, Math.cos(f.yaw)).addScaledVector(right, f.side * 0.12);
      bend(hip, ankle, L.thigh, L.shin, pole, knee);
      orient(p[`thigh${n}`], hip, v().subVectors(knee, hip), pole);
      orient(p[`shin${n}`], knee, v().subVectors(ankle, knee), pole);
      const toe = v().set(Math.sin(footYaw[i]), 0, Math.cos(footYaw[i])), pitchFoot = f.swing < 1 && !inBed ? Math.sin(f.swing * Math.PI * 1.6) * 0.45 : 0;
      const down = lying > 0.3 ? v().set(toe.x, 0, toe.z) : DOWN.clone().addScaledVector(toe, pitchFoot);
      orient(p[`foot${n}`], ankle, down, lying > 0.3 ? v().set(0, 1, 0) : toe.addScaledVector(DOWN, pitchFoot));
    });

    // Arms.
    this.torchTip.copy(chest);
    ([-1, 1] as const).forEach((sd, i) => {
      const n = sd < 0 ? 'L' : 'R', sh = pelvis.clone().addScaledVector(back, L.shoulder).addScaledVector(side, sd * L.wide);
      const swingArm = (sd < 0 ? 1 : -1) * arm, len = L.upper + L.fore;
      const rest = sh.clone().addScaledVector(back, -len * 0.93).addScaledVector(side, sd * 0.05).addScaledVector(chestF, 0.05 + swingArm * 0.24 + Math.sin(t * 0.8 + i) * 0.006);
      rest.y += Math.abs(swingArm) * 0.04;
      if (lying > 0) rest.lerp(chest.clone().addScaledVector(chestF, 0.13).addScaledVector(side, sd * 0.07).addScaledVector(back, -0.08), lying);
      if (inBed && this.up > 0.1) {
        // Push up off the mattress.
        const push = Math.sin(smoothstep(0.08, 0.95, this.up) * Math.PI);
        rest.lerp(pelvis.clone().addScaledVector(side, sd * 0.27).addScaledVector(back, -0.03).addScaledVector(fwd, -0.04), push * 0.9);
      }
      rest.lerp(pelvis.clone().addScaledVector(side, sd * L.wide * 1.05).addScaledVector(back, 0.05), this.hipsNow);
      const want = i ? this.reachRight : this.reach;
      this.reachK[i] = damp(this.reachK[i], want ? 1 : 0, 6, dt);
      if (i && this.torchNow > 0.01) rest.lerp(sh.clone().addScaledVector(chestF, len * 0.72).addScaledVector(back, -0.17).addScaledVector(side, -0.03), this.torchNow);
      if (want) this.hand[i].lerp(want, 1 - Math.exp(-dt * 12));
      const target = want || this.reachK[i] > 0.02 ? rest.lerp(this.hand[i], this.reachK[i]) : rest;
      if (!want) this.hand[i].copy(target);
      const elbow = v(), raise = i && this.look.santa ? this.reachK[i] : 0, pole = v().copy(back).multiplyScalar(-0.6 - raise).addScaledVector(chestF, -0.8 * (1 - raise)).addScaledVector(side, sd * (0.35 + this.hipsNow * 1.6 + raise * 0.35));
      bend(sh, target, L.upper, L.fore, pole, elbow);
      orient(p[`upper${n}`], sh, v().subVectors(elbow, sh), chestF);
      const fore = v().subVectors(target, elbow);
      orient(p[`fore${n}`], elbow, fore, i && this.torchNow > 0.5 ? v().set(0, 1, 0) : chestF);
      if (i) {
        const palm = target.clone().addScaledVector(fore.normalize(), 0.055 * this.look.height * 0.6);
        const aim = this.torchTarget ? this.torchTarget.clone().sub(palm).normalize() : face.clone().addScaledVector(DOWN, 0.28).normalize();
        this.torchDir.lerp(aim, 1 - Math.exp(-dt * 5)).normalize();
        // The torch model points along +y.
        orient(p.torch, palm, this.torchDir.clone().negate(), v().set(0, 1, 0.01));
        this.torchTip.copy(palm).addScaledVector(this.torchDir, 0.15);
        p.torch.visible = this.torchNow > 0.25;
      }
    });

    if (this.quilt) {
      this.covered = damp(this.covered, inBed ? 1 - smoothstep(0.3, 0.6, this.up) : 0, 3, dt);
      this.quilt.scale.y = 0.34 + 0.66 * this.covered;
    }
    const ground = this.house.groundAt(pos.x, pos.z, pos.y);
    this.shadow.position.set(pos.x, ground + 0.012, pos.z);
    this.shadow.scale.setScalar(this.look.height * 0.5);
    this.shadow.visible = !inBed || this.up > 0.8;
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = onStairs(pos.x, pos.z) ? 0 : 0.55;
    this.lit.lightFrom(v().set(pos.x, pos.y + 1, pos.z));
  }

  private feetAhead(i: number) {
    const f = this.feet[i].pos;
    return (f.x - this.pos.x) * Math.sin(this.yaw) + (f.z - this.pos.z) * Math.cos(this.yaw);
  }
}

let blobMap: THREE.Texture | null = null;
/** Soft dark patch under anything that stands on the floor. */
export function blob() {
  if (blobMap) return blobMap;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(0,0,0,0.9)');
  r.addColorStop(0.5, 'rgba(0,0,0,0.45)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return (blobMap = new THREE.CanvasTexture(c));
}
