import * as THREE from 'three';
import type { Foley } from '../audio/Foley';
import { Humanoid } from '../characters/Humanoid';
import { damp } from '../core/math';
import type { House } from '../house/House';
import { RoomLight } from '../house/lights';

/** Somebody very tall. Mostly seen as a gap in the light; properly lit exactly once. */
export class Visitor {
  readonly rig: Humanoid;
  /** 0 a black shape, 1 himself. */
  private real = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private dark = new THREE.MeshBasicMaterial({ color: 0x020206 });
  private path: THREE.Vector3[] = [];
  private speed = 1;
  private hush = 0;
  shown = false;
  /** The warmth he brings with him, once he is no longer a shadow. */
  readonly glow = new RoomLight(new THREE.Vector3(), 0xffc07a, 0, 4);

  constructor(house: House, foley: Foley) {
    this.rig = new Humanoid(house, { height: 2.06, skin: 0xe8b79a, hair: 0xf4f1ea, hairStyle: 'short', top: 0xa8262c, trim: 0xf4f1ea, bottoms: 0x8f1f26, shoes: 0x17130f, robe: 0xa8262c, beard: 0xf4f1ea, hat: 0xa8262c, build: 1.32, head: 1.08, santa: true });
    this.rig.lit.glow = this.glow;
    this.rig.onStep = (p) => foley.tread(p, 'slipper', 0.7);
    this.rig.object.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) this.real.set(m, m.material); });
    this.rig.object.visible = false;
  }

  silhouette(on: boolean) {
    for (const [m, mat] of this.real) m.material = on ? this.dark : mat;
  }
  show(at: THREE.Vector3, facing: THREE.Vector3) {
    this.rig.place(at, Math.atan2(facing.x - at.x, facing.z - at.z));
    this.path = [];
    this.hush = 0;
    this.glow.intensity = 0;
    this.shown = true;
  }
  walk(path: THREE.Vector3[], speed: number) {
    this.path = path.map((p) => p.clone());
    this.speed = speed;
  }
  /** Finger to the lips. */
  shush(on: boolean) {
    this.hush = on ? 1 : 0;
    if (!on) this.rig.reachRight = null;
  }
  get walking() {
    return this.path.length > 0;
  }
  hide() {
    this.shown = false;
    this.path = [];
    this.rig.object.visible = false;
  }

  update(dt: number, visible: boolean) {
    if (!this.shown) return;
    const { rig } = this, next = this.path[0];
    if (next) {
      const dx = next.x - rig.pos.x, dz = next.z - rig.pos.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz);
      const off = Math.atan2(Math.sin(want - rig.yaw), Math.cos(want - rig.yaw));
      rig.yaw += off * (1 - Math.exp(-dt * 6));
      this.gait = damp(this.gait, this.speed * Math.max(0, Math.cos(off)), 5, dt);
      const s = Math.min(d, this.gait * dt);
      rig.pos.x += (dx / (d || 1)) * s;
      rig.pos.z += (dz / (d || 1)) * s;
      if (d < 0.08) this.path.shift();
    } else this.gait = 0;
    if (this.hush) {
      // Wrist low enough that the fingertip lands on his lips.
      const h = rig.headDir, flat = Math.hypot(h.x, h.z) || 1;
      rig.reachRight = rig.head.clone().add(new THREE.Vector3((h.x / flat) * 0.225 - (h.z / flat) * 0.045, -0.26, (h.z / flat) * 0.225 + (h.x / flat) * 0.045));
    }
    this.glow.pos.copy(rig.pos).add(new THREE.Vector3(Math.sin(rig.yaw + 0.5) * 1.1, 1.75, Math.cos(rig.yaw + 0.5) * 1.1));
    rig.update(dt);
    rig.object.visible = visible;
  }
  private gait = 0;
}
