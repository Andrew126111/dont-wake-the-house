import * as THREE from 'three';
import { clamp } from '../core/math';

export type FixtureKind = 'drawer' | 'cupboard' | 'closet' | 'fridge' | 'curtain' | 'chest';

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** A drawer, cabinet door, fridge or curtain that eases between shut and open. */
export class Fixture {
  /** 0 shut, 1 open. */
  t = 0;
  open = false;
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

  toggle(slow: boolean) {
    this.open = !this.open;
    this.duration = (slow ? 1.7 : 0.62) * (this.kind === 'curtain' ? 1.4 : 1);
  }

  get moving() {
    return this.t !== (this.open ? 1 : 0);
  }

  update(dt: number) {
    if (!this.moving) return;
    this.t = clamp(this.t + ((this.open ? 1 : -1) * dt) / this.duration, 0, 1);
    this.set(this.t);
  }

  set(t: number) {
    this.t = t;
    const e = ease(t);
    this.apply(e);
    this.onMove?.(e);
  }
}
