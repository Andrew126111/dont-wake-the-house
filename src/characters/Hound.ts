import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import type { House } from '../house/House';
import { Mobile } from '../house/Mobile';
import { blob, turnTo } from './Humanoid';
import { bend, orient } from './ik';

const COAT = 0xc58a4c, CREAM = 0xeed9b3, DARK = 0x7a4d28, NOSE = 0x1b1512, RED = 0xb5303a, GOLD = 0xe0b04a;
const UPPER = 0.17, LOWER = 0.17, STAND = 0.4;
interface Paw { side: 1 | -1; front: boolean; pos: THREE.Vector3; from: THREE.Vector3; swing: number }
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Biscuit: a shaggy retriever with a jingle bell on his collar. Paws are planted like everybody else's feet. */
export class Hound {
  readonly object = new THREE.Group();
  readonly pos = v();
  yaw = 0;
  /** 0 curled up, 1 standing. */
  up = 0;
  /** 0..1 */
  wag = 0;
  /** Nose to the floor. */
  sniff = 0;
  /** Head down, ears back, teeth. */
  menace = 0;
  /** Set to 1 for each bark. */
  jaw = 0;
  asleep = true;
  lookAt: THREE.Vector3 | null = null;
  onStep: (p: THREE.Vector3) => void = () => {};
  readonly head = v();
  speed = 0;
  private p: Record<string, THREE.Group> = {};
  private paws: Paw[] = [];
  private lit: Mobile;
  private last = v();
  private vel = v();
  private t = Math.random() * 9;
  private headYaw = 0;
  private headPitch = 0;
  private ear = 0;
  private men = 0;
  private wagNow = 0;
  private shadow: THREE.Mesh;

  constructor(private house: House) {
    this.lit = new Mobile(house);
    const part = (name: string, f: Parameters<Mobile['part']>[0]) => { this.p[name] = this.lit.part(f); return this.p[name]; };
    part('body', (k) => {
      k.ball(0.155, 0, 0.0, 0.17, COAT, { scale: [0.86, 1.02, 1.05] }, 2).ball(0.135, 0, 0.0, -0.17, COAT, { scale: [0.9, 1, 1.1] }, 2).ball(0.135, 0, 0.005, 0, COAT, { scale: [0.86, 0.95, 1.4] }, 2);
      k.ball(0.11, 0, -0.05, 0.25, CREAM, { scale: [0.8, 1.1, 0.8] }, 2).ball(0.1, 0, -0.07, 0.02, CREAM, { scale: [0.75, 0.7, 1.9] }, 2);
      // Shaggy tufts down the back and chest.
      for (let i = 0; i < 9; i++) k.part(new THREE.ConeGeometry(0.045, 0.1, 5), [Math.sin(i * 2.3) * 0.05, 0.125 - (i % 2) * 0.01, 0.24 - i * 0.062], i % 3 ? COAT : DARK, { rot: [-1.15, i, 0] });
      for (let i = 0; i < 5; i++) k.part(new THREE.ConeGeometry(0.035, 0.1, 5), [(i - 2) * 0.032, -0.12 - (i % 2) * 0.02, 0.26 - (i % 2) * 0.03], CREAM, { rot: [Math.PI + 0.3, i, 0] });
    });
    part('neck', (k) => {
      k.cyl(0.075, 0.105, 0.2, 0, -0.02, 0, COAT, {}, 12).part(new THREE.TorusGeometry(0.083, 0.016, 8, 18), [0, 0.1, 0], RED, { rot: [Math.PI / 2, 0, 0], surface: 'satin' });
      k.ball(0.026, 0, 0.075, 0.098, GOLD, { surface: 'metal' }, 2).box(0.03, 0.003, 0.005, 0, 0.062, 0.118, NOSE, { bevel: 0 });
      for (const s of [-1, 1]) k.box(0.075, 0.045, 0.02, s * 0.045, 0.095, 0.1, RED, { rot: [0, 0, s * 0.4], bevel: 0.009 });
    });
    const head = part('head', (k) => {
      k.ball(0.095, 0, 0.01, 0, COAT, { scale: [0.98, 0.95, 1.05] }, 2).box(0.075, 0.058, 0.12, 0, -0.045, 0.1, CREAM, { bevel: 0.024 }).ball(0.022, 0, 0.012, 0.165, NOSE, { surface: 'satin', scale: [1.2, 0.8, 0.8] }, 2);
      k.box(0.03, 0.09, 0.02, 0, 0.0, 0.082, CREAM, { rot: [-0.45, 0, 0], bevel: 0.009 });
      for (const s of [-1, 1]) k.box(0.034, 0.012, 0.02, s * 0.04, 0.052, 0.078, DARK, { rot: [0, 0, -s * 0.2], bevel: 0.005 });
      for (let i = 0; i < 4; i++) k.part(new THREE.ConeGeometry(0.022, 0.06, 5), [(i - 1.5) * 0.025, 0.1, -0.01], i % 2 ? COAT : DARK, { rot: [-0.7, i, (i - 1.5) * -0.3] });
    });
    for (const s of [-1, 1]) {
      const eye = this.lit.part((k) => k.ball(0.0125, 0, 0, 0, 0x120c08, { surface: 'metal' }, 2));
      eye.position.set(s * 0.042, 0.026, 0.083);
      eye.name = 'eye';
      const ear = this.lit.part((k) => k.box(0.022, 0.12, 0.075, s * 0.008, -0.12, 0, DARK, { bevel: 0.01 }));
      ear.position.set(s * 0.085, 0.055, -0.01);
      ear.name = s < 0 ? 'earL' : 'earR';
      head.add(eye, ear);
    }
    const jaw = this.lit.part((k) => {
      k.box(0.06, 0.018, 0.1, 0, -0.01, 0.05, CREAM, { bevel: 0.008 }).box(0.036, 0.008, 0.085, 0, 0.005, 0.045, 0xd9727c, { bevel: 0.004 });
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.part(new THREE.ConeGeometry(0.0045, i ? 0.01 : 0.018, 5), [s * (0.02 + i * 0.002), i ? 0.012 : 0.015, 0.09 - i * 0.02], 0xfffaf0);
    });
    jaw.position.set(0, -0.052, 0.05);
    jaw.name = 'jaw';
    head.add(jaw);
    for (const n of ['FL', 'FR', 'BL', 'BR']) {
      const back = n[0] === 'B';
      part(`u${n}`, (k) => k.cyl(0.036, back ? 0.075 : 0.055, UPPER, 0, -UPPER, 0, COAT, {}, 9).ball(back ? 0.078 : 0.06, 0, -0.02, 0, COAT, {}, 2).ball(0.036, 0, -UPPER, 0, COAT, {}, 1));
      part(`l${n}`, (k) => k.cyl(0.027, 0.034, LOWER, 0, -LOWER, 0, back ? COAT : CREAM, {}, 9));
      part(`p${n}`, (k) => { k.ball(0.036, 0, 0, 0.018, CREAM, { scale: [0.95, 0.7, 1.35] }, 2); for (const x of [-0.016, 0, 0.016]) k.ball(0.011, x, -0.004, 0.058, CREAM, {}, 1); });
    }
    part('tail', (k) => { for (let i = 0; i < 7; i++) k.ball(0.036 + Math.sin((i / 6) * 3) * 0.018, 0, i * 0.017, -i * 0.045, i > 4 ? CREAM : COAT, { scale: [0.8, 1, 1.2] }, 1); });
    for (const g of Object.values(this.p)) this.object.add(g);
    for (const front of [true, false]) for (const side of [-1, 1] as const) this.paws.push({ side, front, pos: v(), from: v(), swing: 1 });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.shadow.renderOrder = 1;
    this.object.add(this.shadow);
    this.object.traverse((o) => { o.frustumCulled = false; });
  }

  place(p: THREE.Vector3, yaw: number) {
    this.pos.copy(p);
    this.last.copy(p);
    this.yaw = yaw;
    for (const f of this.paws) { this.home(f, f.pos); f.swing = 1; }
  }

  private home(f: Paw, out: THREE.Vector3, ahead = 0) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), along = (f.front ? 0.2 : -0.24), w = f.side * 0.085;
    out.set(this.pos.x + s * along - c * w + this.vel.x * ahead, 0, this.pos.z + c * along + s * w + this.vel.z * ahead);
    out.y = this.house.groundAt(out.x, out.z, this.pos.y);
    return out;
  }

  update(dt: number) {
    this.t += dt;
    const { p, pos, t } = this;
    if (dt > 0) {
      this.vel.set((pos.x - this.last.x) / dt, 0, (pos.z - this.last.z) / dt);
      if (this.vel.length() > 5) this.vel.set(0, 0, 0);
      this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
    }
    this.last.copy(pos);
    const run = this.speed, spot = v();
    // Trot: diagonal pairs swing together.
    this.paws.forEach((f, i) => {
      const pair = i === 0 || i === 3 ? 0 : 1, others = this.paws.filter((_, j) => (j === 0 || j === 3 ? 0 : 1) !== pair);
      const T = clamp(0.3 - run * 0.055, 0.17, 0.28);
      if (f.swing < 1) {
        f.swing = Math.min(1, f.swing + dt / T);
        this.home(f, spot, 0.1 + (1 - f.swing) * T);
        const e = smoothstep(0, 1, f.swing);
        f.pos.lerpVectors(f.from, spot, e).y += Math.sin(f.swing * Math.PI) * 0.055;
        if (f.swing >= 1 && this.up > 0.9) this.onStep(f.pos);
      } else {
        this.home(f, spot);
        const off = Math.hypot(spot.x - f.pos.x, spot.z - f.pos.z);
        if (off > (run > 0.1 ? 0.07 + run * 0.03 : 0.06) && others.every((o) => o.swing >= (off > 0.3 ? 0.3 : 0.95))) { f.from.copy(f.pos); f.swing = 0; }
      }
    });

    this.men = damp(this.men, this.menace, 5, dt);
    this.wagNow = damp(this.wagNow, this.wag, 4, dt);
    this.ear = damp(this.ear, this.asleep ? 0 : this.men > 0.4 ? -0.5 : 0.55, 6, dt);
    const up = smoothstep(0, 1, this.up), breath = Math.sin(t * (this.asleep ? 1.7 : 4.2 + run * 2));
    const fwd = v(Math.sin(this.yaw), 0, Math.cos(this.yaw)), right = v(-fwd.z, 0, fwd.x), sky = v(0, 1, 0);
    // Hind end rises first, as dogs do.
    const rear = smoothstep(0, 0.65, this.up), fore = smoothstep(0.3, 1, this.up);
    const hF = lerp(0.135, STAND - this.men * 0.05 - this.sniff * 0.03, fore), hB = lerp(0.13, STAND, rear);
    const trot = Math.sin(this.paws[0].swing * Math.PI) * 0.012 * Math.min(1, run);
    const base = this.house.groundAt(pos.x, pos.z, pos.y);
    const body = v(pos.x, base + (hF + hB) / 2 + trot + breath * 0.003, pos.z);
    const axis = fwd.clone().multiplyScalar(0.42).addScaledVector(sky, hF - hB).normalize();
    body.addScaledVector(right, Math.sin(t * 13) * 0.012 * this.wagNow * up);
    const top = v().crossVectors(axis, right).normalize();
    if (top.y < 0) top.negate();
    const roll = right.clone().multiplyScalar((1 - up) * 0.22).add(top).normalize();
    orient(p.body, body, roll.clone().negate(), axis);
    p.body.scale.set(1 + breath * 0.02, 1 + breath * (this.asleep ? 0.035 : 0.015), 1);

    // Head.
    const chest = body.clone().addScaledVector(axis, 0.24).addScaledVector(top, 0.05);
    let hy = 0, hp = 0.05;
    if (this.lookAt && !this.asleep) {
      const d = this.lookAt.clone().sub(this.head);
      hy = clamp(turnTo(this.yaw, Math.atan2(d.x, d.z)), -1.2, 1.2);
      hp = clamp(Math.atan2(-d.y, Math.hypot(d.x, d.z)), -0.9, 0.7);
    }
    if (this.sniff > 0.3) { hy = Math.sin(t * 2.2) * 0.4; hp = 0.9; }
    this.headYaw = damp(this.headYaw, hy, 6, dt);
    this.headPitch = damp(this.headPitch, hp, 6, dt);
    const rest = this.asleep ? 1 : 0, down = Math.max(this.sniff, rest, this.men * 0.55);
    const neckDir = fwd.clone().applyAxisAngle(sky, this.headYaw * 0.4 + rest * 0.9).multiplyScalar(0.62 + down * 0.5).addScaledVector(sky, lerp(0.85, -0.5 + rest * 0.38 + this.men * (1 - rest) * 0.35, down)).normalize();
    const head = chest.clone().addScaledVector(neckDir, 0.2);
    head.y = Math.max(head.y, base + 0.085);
    this.neckAt.lerp(neckDir, dt ? 1 - Math.exp(-dt * 7) : 1);
    head.copy(chest).addScaledVector(this.neckAt, 0.215);
    head.y = Math.max(head.y, base + 0.085);
    const tilt = this.wagNow * 0.3 * Math.sin(t * 0.9);
    const face = fwd.clone().applyAxisAngle(sky, this.headYaw + rest * 1.0);
    face.y = -Math.tan(clamp(this.headPitch * (1 - rest), -1, 1.1));
    face.normalize();
    orient(p.neck, chest, head.clone().sub(chest).negate(), axis);
    // Crown at right angles to the nose, so the head really does look up and down.
    const crown = sky.clone().addScaledVector(right, tilt);
    crown.addScaledVector(face, -crown.dot(face)).normalize();
    orient(p.head, head, crown.negate(), face);
    this.head.copy(head);
    this.jaw = damp(this.jaw, this.wagNow > 0.5 ? 0.35 + 0.15 * Math.sin(t * 9) : this.men * 0.15, 9, dt);
    for (const o of p.head.children) {
      if (o.name === 'jaw') o.rotation.x = this.jaw * 0.6;
      if (o.name === 'eye') o.scale.y = this.asleep ? 0.12 : t % 3.7 < 0.12 ? 0.12 : 1;
      if (o.name === 'earL') o.rotation.set(-this.ear * 0.5, 0, -0.12 - Math.max(0, this.ear) * 0.7);
      if (o.name === 'earR') o.rotation.set(-this.ear * 0.5, 0, 0.12 + Math.max(0, this.ear) * 0.7);
    }

    const names = ['FL', 'FR', 'BL', 'BR'];
    this.paws.forEach((f, i) => {
      const n = names[i], rise = f.front ? fore : rear;
      const hip = body.clone().addScaledVector(axis, f.front ? 0.19 : -0.21).addScaledVector(right, f.side * 0.075).addScaledVector(top, -0.03);
      const paw = f.pos.clone().setY(f.pos.y + 0.03);
      // Lying down, front paws stretch ahead and hind legs tuck in alongside.
      const rest = hip.clone().addScaledVector(fwd, f.front ? 0.27 : 0.17).addScaledVector(right, f.side * (f.front ? 0.0 : 0.09)).setY(base + 0.032);
      paw.lerp(rest, 1 - rise);
      const knee = v(), pole = fwd.clone().multiplyScalar(f.front ? -1 : 1).addScaledVector(right, f.side * (1 - rise) * 0.9).addScaledVector(sky, (1 - rise) * 0.7);
      bend(hip, paw, UPPER, LOWER, pole, knee);
      orient(p[`u${n}`], hip, v().subVectors(knee, hip), fwd);
      orient(p[`l${n}`], knee, v().subVectors(paw, knee), fwd);
      orient(p[`p${n}`], paw, v(0, -1, 0), fwd);
    });

    const rump = body.clone().addScaledVector(axis, -0.29).addScaledVector(top, 0.06);
    const swish = Math.sin(t * 13) * 0.75 * this.wagNow + Math.sin(t * 1.3) * 0.08;
    orient(p.tail, rump, v(0, -1, 0).addScaledVector(fwd, (this.men > 0.4 ? 0.7 : -0.45 * this.wagNow) + (1 - up) * 0.75).normalize(), fwd.clone().applyAxisAngle(sky, swish + (1 - up) * 0.9));
    this.shadow.position.set(pos.x, base + 0.012, pos.z);
    this.shadow.rotation.y = this.yaw;
    this.lit.lightFrom(v(pos.x, pos.y + 0.4, pos.z));
  }
  private neckAt = v(0, 0.5, 0.5);
}
