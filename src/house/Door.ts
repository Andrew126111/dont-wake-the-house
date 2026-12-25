import * as THREE from 'three';
import { chamferBox } from '../core/geometry';
import { clamp, damp } from '../core/math';
import type { Collider, CollisionWorld } from './CollisionWorld';
import type { DoorDef } from './layout';
import { LightSet, litMaterial } from './lights';
import { StaticBatch, type Surface, type SurfaceSet } from './StaticBatch';

const MAX_ANGLE = 1.75;
const SEGMENTS = 4;
const THICK = 0.04;

export type DoorEvent = 'swing' | 'latch' | 'shut' | 'bump' | 'locked';

/** A hinged door. The player pushes it directly; people in the house set a target and it follows. */
export class Door {
  readonly group = new THREE.Group();
  readonly lights = new LightSet();
  angle = 0;
  velocity = 0;
  /** Set by characters walking through. */
  target: number | null = null;
  locked: boolean;
  /** 0 oiled, 1 dreadful. */
  squeak = 0;
  /** Lets the horror director know which doors the player closed behind them. */
  closedByPlayer = false;
  held = false;
  onEvent: (kind: DoorEvent, speed: number) => void = () => {};
  readonly center: THREE.Vector3;
  private readonly hinge: THREE.Vector3;
  private readonly base: number;
  private readonly swing: number;
  private readonly boxes: Collider[] = [];
  private blockers: () => { x: number; z: number; r: number; y: number }[] = () => [];

  constructor(readonly def: DoorDef, private world: CollisionWorld) {
    const h = def.hinge ?? 1;
    this.locked = !!def.locked;
    const alongX = def.axis === 'x';
    const at = def.at + (h * def.width) / 2;
    this.hinge = new THREE.Vector3(alongX ? at : def.line, def.floorY, alongX ? def.line : at);
    this.center = new THREE.Vector3(alongX ? def.at : def.line, def.floorY + 1, alongX ? def.line : def.at);
    // The slab extends along local +x from the hinge.
    this.base = alongX ? (h > 0 ? Math.PI : 0) : h > 0 ? Math.PI / 2 : -Math.PI / 2;
    // Pick the rotation sense that swings the free edge into the requested room.
    const into = def.into === 1 ? 1 : -1;
    const probe = this.edge(0.3, 1);
    const side = alongX ? probe.z - def.line : probe.x - def.line;
    this.swing = Math.sign(side) === into ? 1 : -1;
    this.build();
    for (let i = 0; i < SEGMENTS; i++) this.boxes.push(world.add({ x0: 0, x1: 0, y0: def.floorY, y1: def.floorY + def.top, z0: 0, z1: 0, moving: true }));
    this.apply();
  }

  setBlockers(f: Door['blockers']) {
    this.blockers = f;
  }

  /** A point on the slab at a fraction of its width. */
  private edge(angle: number, swing: number, k = 1) {
    const a = this.base + angle * swing;
    const w = this.def.width * k;
    return new THREE.Vector3(this.hinge.x + Math.cos(a) * w, this.hinge.y, this.hinge.z - Math.sin(a) * w);
  }

  get openness() {
    return clamp(this.angle / 1.3, 0, 1);
  }
  get isShut() {
    return this.angle < 0.03;
  }
  /** Where the handle is now. */
  handle(out = new THREE.Vector3()) {
    return out.copy(this.edge(this.angle, this.swing, 0.9)).setY(this.def.floorY + 0.97);
  }
  hingePoint() {
    return this.edge(this.angle, this.swing, 0.08).setY(this.def.floorY + 1.1);
  }
  /** Ends of the slab on the floor plan, for sight lines. */
  segment(angle = this.angle) {
    const e = this.edge(angle, this.swing);
    return [this.hinge.x, this.hinge.z, e.x, e.z] as const;
  }

  private build() {
    const { width: w, top } = this.def, b = new StaticBatch();
    const add = (bw: number, bh: number, bd: number, x: number, y: number, z: number, color: number, s: Surface = 'satin', bevel = 0.005) =>
      b.add(chamferBox(bw, bh, bd, bevel), s, new THREE.Color(color), new THREE.Matrix4().makeTranslation(x, y + bh / 2, z));
    const study = this.def.id.startsWith('study');
    const face = study ? 0x7a4f32 : 0xe4dac4, groove = study ? 0x5d3a24 : 0xc4b99f;
    add(w - 0.012, top - 0.014, THICK, w / 2, 0.008, 0, face);
    for (const z of [-1, 1]) {
      for (const s of [-1, 1])
        for (const [v, ph] of [[0.16, 0.62], [0.92, 0.92]]) {
          const x = w / 2 + s * w * 0.225, pw = w * 0.33;
          add(pw, ph, 0.006, x, v, z * (THICK / 2 + 0.001), groove, 'satin', 0.002);
          add(pw - 0.07, ph - 0.07, 0.012, x, v + 0.035, z * (THICK / 2 + 0.002), face, 'satin', 0.005);
        }
      add(0.045, 0.17, 0.006, w - 0.075, 0.88, z * (THICK / 2 + 0.002), 0xb08c46, 'metal', 0.002);
      const knob = new THREE.IcosahedronGeometry(0.03, 2).translate(w - 0.075, 0.99, z * 0.066);
      const stem = new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8).rotateX(Math.PI / 2).translate(w - 0.075, 0.99, z * 0.04);
      b.add(knob, 'metal', new THREE.Color(0xc9a04e));
      b.add(stem, 'metal', new THREE.Color(0xc9a04e));
    }
    for (const y of [0.22, 1.72]) b.add(new THREE.CylinderGeometry(0.011, 0.011, 0.09, 8).translate(0.004, y, this.swing * 0.026), 'metal', new THREE.Color(0x9a7b3c));
    const mats = {
      satin: litMaterial({ vertexColors: true, roughness: 0.5 }, this.lights, true),
      metal: litMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.55 }, this.lights, true),
    } as unknown as SurfaceSet;
    this.group.add(b.build(mats, false));
    this.group.position.copy(this.hinge);
  }

  private apply() {
    this.group.rotation.y = this.base + this.angle * this.swing;
    this.boxes.forEach((b, i) => {
      const p = this.edge(this.angle, this.swing, i / SEGMENTS), q = this.edge(this.angle, this.swing, (i + 1) / SEGMENTS);
      b.x0 = Math.min(p.x, q.x) - THICK / 2;
      b.x1 = Math.max(p.x, q.x) + THICK / 2;
      b.z0 = Math.min(p.z, q.z) - THICK / 2;
      b.z1 = Math.max(p.z, q.z) + THICK / 2;
    });
    this.world.touch();
  }

  private blocked(angle: number) {
    const e = this.edge(angle, this.swing);
    for (const c of this.blockers()) {
      if (Math.abs(c.y - this.def.floorY) > 1) continue;
      const ex = e.x - this.hinge.x, ez = e.z - this.hinge.z;
      const t = clamp(((c.x - this.hinge.x) * ex + (c.z - this.hinge.z) * ez) / (ex * ex + ez * ez), 0, 1);
      if (Math.hypot(c.x - this.hinge.x - ex * t, c.z - this.hinge.z - ez * t) < c.r + THICK / 2) return true;
    }
    return false;
  }

  /** Mouse push while E is held; positive opens. */
  push(amount: number) {
    if (this.locked) return;
    this.velocity = clamp(this.velocity + amount, -5.5, 5.5);
  }

  update(dt: number) {
    if (this.target !== null) {
      const d = this.target - this.angle;
      this.velocity = damp(this.velocity, clamp(d * 3.2, -1.7, 1.7), 9, dt);
      if (Math.abs(d) < 0.02 && Math.abs(this.velocity) < 0.1) { this.target = null; this.velocity = 0; }
    } else this.velocity = damp(this.velocity, 0, this.held ? 7 : 3.4, dt);
    if (Math.abs(this.velocity) < 0.004) { this.velocity = 0; return; }

    const was = this.angle;
    let next = clamp(was + this.velocity * dt, 0, MAX_ANGLE);
    // If somebody is already touching the door it may still move away from them.
    if (this.blocked(next) && !(this.blocked(was) && this.blocked(clamp(was + (next - was) * 8, 0, MAX_ANGLE)) === false)) {
      if (Math.abs(this.velocity) > 1.2) this.onEvent('bump', Math.abs(this.velocity));
      next = was;
      this.velocity = 0;
    }
    if (next === was) {
      if (next === MAX_ANGLE || next === 0) this.velocity = 0;
      return;
    }
    this.angle = next;
    if (was < 0.03 && next >= 0.03) this.onEvent('latch', Math.abs(this.velocity));
    if (was > 0 && next === 0) { this.onEvent('shut', Math.abs(this.velocity)); this.velocity = 0; }
    this.onEvent('swing', Math.abs(this.velocity));
    this.apply();
  }

  /** Jump straight to an angle, for setup and unseen events. */
  setAngle(a: number) {
    this.angle = clamp(a, 0, MAX_ANGLE);
    this.velocity = 0;
    this.target = null;
    this.apply();
  }
}
