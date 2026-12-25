import * as THREE from 'three';
import { CONFIG } from '../config';
import { clamp, lerp, smoothstep } from '../core/math';
import type { House } from '../house/House';
import { STAIRS, UP } from '../house/layout';
import type { Flashlight } from '../player/Flashlight';
import type { Hiding } from '../player/Hiding';
import type { Player } from '../player/Player';

const S = CONFIG.ai.sight;

/** What there is to see of the kid right now. Worked out once a frame and shared by everybody with eyes. */
export class Visible {
  readonly head = new THREE.Vector3();
  readonly body = new THREE.Vector3();
  /** 0 pitch dark, 1 fully lit. */
  light = 0;
  /** Where the kid's own flashlight lands, if it is on. */
  spot: THREE.Vector3 | null = null;
  /** Tucked away somewhere. */
  hidden = false;
  /** Somebody watched the kid go in, so it does not count. */
  exposed = false;

  constructor(readonly house: House, readonly player: Player, private flashlight: Flashlight, private hiding: Hiding) {}

  update() {
    const { player: p, house } = this;
    this.head.copy(p.camera.position);
    this.body.set(p.pos.x, p.pos.y + p.eye * 0.5, p.pos.z);
    const room = house.rooms.get(house.roomAt(p.pos.x, p.pos.y, p.pos.z))!;
    this.light = clamp(room.lights.brightnessAt(this.body) * 0.55, 0, 1);
    if (this.flashlight.level > 0.1) this.light = Math.max(this.light, 0.75);
    this.hidden = !!this.hiding.hidden;
    if (!this.hidden) this.exposed = false;
    this.spot = null;
    if (this.flashlight.level > 0.1) {
      const d = p.camera.getWorldDirection(new THREE.Vector3()), a = this.head;
      const hit = house.world.raycast(a.x, a.y, a.z, a.x + d.x * 9, a.y + d.y * 9, a.z + d.z * 9);
      if (hit < 9) this.spot = a.clone().addScaledVector(d, Math.max(0.2, hit - 0.1));
    }
  }

  clear(from: THREE.Vector3, to: THREE.Vector3) {
    // Floors are not in the collision world; the only gap between storeys is over the entry hall.
    const slab = UP - 0.15;
    if ((from.y - slab) * (to.y - slab) < 0) {
      const t = (slab - from.y) / (to.y - from.y), x = lerp(from.x, to.x, t), z = lerp(from.z, to.z, t);
      if (x > 7.55 || z < STAIRS.z0) return false;
    }
    return this.house.world.raycast(from.x, from.y, from.z, to.x, to.y, to.z, true) === Infinity;
  }
}

/** 0..1, how well someone at `eye` looking along `dir` can see the kid. `beam` is their own flashlight. */
export function sees(k: Visible, eye: THREE.Vector3, dir: THREE.Vector3, beam: { pos: THREE.Vector3; dir: THREE.Vector3 } | null) {
  if (k.hidden && !k.exposed) return 0;
  const to = k.body.clone().sub(eye), d = to.length();
  if (d > S.range[1] || Math.abs(to.y) > 2.4) return 0;
  const angle = Math.acos(clamp((to.x * dir.x + to.z * dir.z) / (Math.hypot(to.x, to.z) * Math.hypot(dir.x, dir.z) + 1e-6), -1, 1));
  let k1 = 1 - 0.8 * smoothstep(S.fov[0], S.fov[1], angle);
  if (angle > S.fov[1]) k1 = d < 0.6 ? 0.3 : 0;
  if (!k1) return 0;
  let light = k.light;
  if (beam) {
    const b = k.body.clone().sub(beam.pos), len = b.length();
    if (b.normalize().dot(beam.dir) > Math.cos(CONFIG.flashlight.angle * 0.85) && len < 8) light = Math.max(light, 1 - len * 0.05);
  }
  const range = lerp(S.range[0], S.range[1], light) * S.stance[k.player.stance];
  if (d > range) return 0;
  const parts = +k.clear(eye, k.head) + +k.clear(eye, k.body);
  return parts ? (parts / 2) * k1 * clamp(1.25 - d / range, 0, 1) * (0.55 + 0.45 * light) : 0;
}
