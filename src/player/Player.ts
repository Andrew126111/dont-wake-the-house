import * as THREE from 'three';
import { CONFIG } from '../config';
import type { Input } from '../core/Input';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import type { House } from '../house/House';

const P = CONFIG.player;
export type Stance = 'walk' | 'tiptoe' | 'crouch';

/** Kid-height first-person body: movement, stance, leaning and camera motion. */
export class Player {
  /** Feet position. */
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector2();
  yaw = 0;
  pitch = 0;
  stance: Stance = 'walk';
  eye = P.standEye;
  lean = 0;
  /** Walk cycle in radians; a foot lands every PI. */
  stride = 0;
  /** 0 when still, 1 at full walking speed. */
  moveAmount = 0;
  headBob = true;
  /** Rooted to the spot, for the moment somebody catches you. */
  held = false;
  /** Set while tucked into a wardrobe: no walking, and only a narrow view. */
  perch: { yaw: number; range: number; eye: number } | null = null;
  private glide: { path: THREE.Vector3[]; t: number; time: number; yaw: number | null; done: () => void } | null = null;
  onFootstep: (stance: Stance, speed: number) => void = () => {};

  private targetYaw = 0;
  private targetPitch = 0;
  private time = 0;

  private readonly world;

  constructor(readonly camera: THREE.PerspectiveCamera, private house: House) {
    this.world = house.world;
    camera.rotation.order = 'YXZ';
  }

  place(x: number, y: number, z: number, yaw: number, pitch = 0) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0);
    this.yaw = this.targetYaw = yaw;
    this.pitch = this.targetPitch = pitch;
  }

  /** Carry the body along a path, for climbing into things. */
  glideTo(path: THREE.Vector3[], time: number, yaw: number | null, done: () => void) {
    this.vel.set(0, 0);
    this.glide = { path: [this.pos.clone(), ...path.map((p) => p.clone())], t: 0, time, yaw, done };
  }
  get gliding() {
    return !!this.glide;
  }
  /** Down on hands and knees, not just on the way there. */
  get isLow() {
    return this.stance === 'crouch' && this.eye < P.crouchEye + 0.12;
  }

  /** Turn the head without snapping. */
  lookTowards(yaw: number, pitch: number) {
    this.targetYaw += Math.atan2(Math.sin(yaw - this.targetYaw), Math.cos(yaw - this.targetYaw));
    this.targetPitch = clamp(pitch, -P.maxPitch, P.maxPitch);
  }

  update(dt: number, input: Input) {
    this.time += dt;
    this.look(dt, input);
    this.move(dt, input);
    this.applyCamera(dt, input);
  }

  private look(dt: number, input: Input) {
    const [mx, my] = input.takeLook(), dx = this.held ? 0 : mx, dy = this.held ? 0 : my;
    this.targetYaw -= dx;
    this.targetPitch = clamp(this.targetPitch - dy, -P.maxPitch, P.maxPitch);
    if (this.perch) {
      const off = Math.atan2(Math.sin(this.targetYaw - this.perch.yaw), Math.cos(this.targetYaw - this.perch.yaw));
      this.targetYaw = this.perch.yaw + clamp(off, -this.perch.range, this.perch.range);
      this.yaw = this.targetYaw + Math.atan2(Math.sin(this.yaw - this.targetYaw), Math.cos(this.yaw - this.targetYaw));
    }
    this.yaw = damp(this.yaw, this.targetYaw, P.lookSmoothing, dt);
    this.pitch = damp(this.pitch, this.targetPitch, P.lookSmoothing, dt);
  }

  private slide(dt: number) {
    const g = this.glide!;
    g.t = Math.min(1, g.t + dt / g.time);
    const e = smoothstep(0, 1, g.t) * (g.path.length - 1), i = Math.min(g.path.length - 2, Math.floor(e));
    this.pos.lerpVectors(g.path[i], g.path[i + 1], e - i);
    this.moveAmount = damp(this.moveAmount, g.t < 1 ? 0.5 : 0, 6, dt);
    if (g.yaw !== null) this.lookTowards(this.targetYaw + Math.atan2(Math.sin(g.yaw - this.targetYaw), Math.cos(g.yaw - this.targetYaw)) * (1 - Math.exp(-dt * 6)), this.targetPitch * 0.95);
    if (g.t >= 1) {
      this.glide = null;
      g.done();
    }
  }

  private move(dt: number, input: Input) {
    if (this.glide) return this.slide(dt);
    if (this.perch || this.held) {
      this.vel.set(0, 0);
      this.moveAmount = damp(this.moveAmount, 0, 8, dt);
      this.stance = input.crouch ? 'crouch' : input.held('ShiftLeft', 'ShiftRight') ? 'tiptoe' : 'walk';
      return;
    }
    const { x, y, z } = this.pos;
    const canStand = this.world.isFree(x, z, P.radius * 0.95, y + 0.3, y + P.standEye + P.headroom);
    const crouched = input.crouch || (this.stance === 'crouch' && !canStand);
    this.stance = crouched ? 'crouch' : input.held('ShiftLeft', 'ShiftRight') ? 'tiptoe' : 'walk';

    let f = +input.held('KeyW', 'ArrowUp') - +input.held('KeyS', 'ArrowDown');
    let s = +input.held('KeyD', 'ArrowRight') - +input.held('KeyA', 'ArrowLeft');
    const len = Math.hypot(f, s);
    if (len > 0) { f /= len; s /= len; }
    const speed = P.speed[this.stance] * (f < 0 ? 0.8 : 1);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const rate = len > 0 ? P.accel : P.decel;
    this.vel.x = damp(this.vel.x, (-sin * f + cos * s) * speed, rate, dt);
    this.vel.y = damp(this.vel.y, (-cos * f - sin * s) * speed, rate, dt);

    // Only count as low once the head has actually come down.
    const low = this.stance === 'crouch' && this.eye < P.crouchEye + 0.06;
    const height = low ? P.crawlHeight : Math.max(this.eye, P.crouchEye) + P.headroom;
    const next = this.world.move(x, z, this.vel.x * dt, this.vel.y * dt, P.radius, y + 0.09, y + height);
    const moved = Math.hypot(next.x - x, next.z - z);
    if (dt > 0) {
      // Losing speed against a wall also stops the head bob.
      const k = Math.min(1, dt * 20);
      this.vel.x = lerp(this.vel.x, (next.x - x) / dt, k);
      this.vel.y = lerp(this.vel.y, (next.z - z) / dt, k);
    }
    this.pos.x = next.x;
    this.pos.z = next.z;
    this.pos.y = damp(y, this.house.groundAt(next.x, next.z, y), 18, dt);

    const v = Math.hypot(this.vel.x, this.vel.y);
    this.moveAmount = damp(this.moveAmount, Math.min(1, v / P.speed.walk), 10, dt);
    const stepLength = P.bob.stride * (this.stance === 'walk' ? 1 : 0.72);
    const before = Math.floor(this.stride / Math.PI);
    this.stride += (moved / stepLength) * Math.PI;
    if (Math.floor(this.stride / Math.PI) !== before) this.onFootstep(this.stance, v);
  }

  private applyCamera(dt: number, input: Input) {
    const { x, y, z } = this.pos;
    let eye = { walk: P.standEye, tiptoe: P.tiptoeEye, crouch: P.crouchEye }[this.stance];
    if (this.perch) eye = this.perch.eye;
    else if (this.stance === 'crouch') {
      // Duck further when something low is overhead or just ahead.
      const here = this.world.clearance(x, z, P.radius, y, P.crawlHeight);
      const ahead = this.world.clearance(x + this.vel.x * 0.55, z + this.vel.y * 0.55, P.radius, y, P.crawlHeight);
      eye = Math.min(eye, Math.min(here, ahead) - P.headroom);
    }
    this.eye = damp(this.eye, eye, eye < P.crouchEye ? P.stanceRate * 1.6 : P.stanceRate, dt);

    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let want = +input.held('KeyR') - +input.held('KeyQ');
    if (this.perch || this.glide) want = 0;
    if (want) {
      // Do not lean the head through a wall.
      let reach = 0;
      for (let d = 0.05; d <= P.lean.distance + 0.001; d += 0.05) {
        if (!this.world.isFree(x + rx * d * want, z + rz * d * want, 0.13, y + this.eye - 0.12, y + this.eye + 0.08)) break;
        reach = d;
      }
      want *= reach / P.lean.distance;
    }
    this.lean = damp(this.lean, want, P.lean.rate, dt);

    const b = P.bob;
    const amt = this.headBob ? this.moveAmount * (this.stance === 'tiptoe' ? b.tiptoeScale * 2 : this.stance === 'crouch' ? b.crouchScale * 2 : 1) : 0;
    // Dips as each foot lands, sways once per pair of steps.
    const dip = (Math.abs(Math.sin(this.stride)) - 0.6) * b.height * amt;
    const sway = Math.cos(this.stride) * b.sway * amt;
    const breath = Math.sin(this.time * P.breath.rate) * P.breath.height;
    const side = this.lean * P.lean.distance + sway;
    this.camera.position.set(x + rx * side, y + this.eye + dip + breath - Math.abs(this.lean) * 0.05, z + rz * side);
    this.camera.rotation.set(
      this.pitch, this.yaw,
      -this.lean * P.lean.roll - Math.cos(this.stride) * b.roll * amt * smoothstep(0, 0.3, this.moveAmount),
    );
    this.camera.updateMatrixWorld();
  }
}
