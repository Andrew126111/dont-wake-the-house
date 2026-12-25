import * as THREE from 'three';
import { clamp } from '../core/math';

export type FixtureKind = 'drawer' | 'cupboard' | 'closet' | 'fridge' | 'curtain' | 'chest';

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** A drawer, cabinet door, fridge or curtain that eases between shut and open. */
export class Fixture {
  /** 0 shut, 1 open. */
  t = 0;
  private goal = 0;
  private duration = 0.7;
  /** Where something can be stored inside, as a child of the moving part or the room. */
  slot: THREE.Object3D | null = null;
  onMove: ((t: number) => void) | null = null;

  constructor(
    readonly kind: FixtureKind,
    readonly label: string,
    readonly pos: THREE.Vector3,
    private apply: (t: number) => void,
  ) {}

  get open() {
    return this.goal > 0.5;
  }

  toggle(slow: boolean) {
    this.moveTo(this.open ? 0 : 1, (slow ? 1.7 : 0.62) * (this.kind === 'curtain' ? 1.4 : 1));
  }

  /** Ease to any position. `duration` is for a full swing. */
  moveTo(goal: number, duration = 0.7) {
    this.goal = goal;
    this.duration = duration;
  }

  get moving() {
    return this.t !== this.goal;
  }

  update(dt: number) {
    if (!this.moving) return;
    const step = dt / this.duration;
    this.show(this.t + clamp(this.goal - this.t, -step, step));
  }

  /** Jump straight there. */
  set(t: number) {
    this.goal = t;
    this.show(t);
  }

  private show(t: number) {
    this.t = t;
    const e = ease(t);
    this.apply(e);
    this.onMove?.(e);
  }
}
