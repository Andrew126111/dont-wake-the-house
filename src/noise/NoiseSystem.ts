import type * as THREE from 'three';
import { CONFIG } from '../config';
import type { Acoustics } from './Acoustics';

const N = CONFIG.noise;
export type NoiseMaker = 'player' | 'thrown' | 'dog' | 'sibling' | 'house';
export interface Noise {
  pos: THREE.Vector3;
  /** How far it carries over open floor, in metres. */
  radius: number;
  kind: string;
  by: NoiseMaker;
}
export interface Listener {
  readonly ears: THREE.Vector3;
  /** `strength` runs from 0 at the edge of earshot to 1 right beside them. */
  hear(n: Noise, strength: number): void;
}

/** Every noise in the game passes through here on its way to the people who might hear it. */
export class NoiseSystem {
  readonly listeners: Listener[] = [];
  /** What the on-screen meter shows, 0..1. */
  level = 0;
  /** 0..1, how much the house is covering for you right now. */
  cover = 0;
  coverName = '';
  /** Loud noises the player has made this run. */
  count = 0;
  private covers: { amount: number; until: number; name: string }[] = [];
  private time = 0;
  private lastCounted = -9;
  onNoise: (n: Noise, heardRadius: number) => void = () => {};

  constructor(private acoustics: Acoustics) {}

  /** The house gets loud for a few seconds and hides what you do. */
  mask(name: string, amount: number, seconds: number) {
    this.covers.push({ name, amount, until: this.time + seconds });
  }

  emit(pos: THREE.Vector3, radius: number, kind: string, by: NoiseMaker = 'player') {
    const r = radius * (1 - this.cover);
    const n: Noise = { pos: pos.clone(), radius, kind, by };
    if (by === 'player' || by === 'thrown') {
      this.level = Math.max(this.level, Math.min(1, r / N.meterFull));
      if (r >= N.counted && this.time - this.lastCounted > 0.6) { this.count++; this.lastCounted = this.time; }
    }
    this.onNoise(n, r);
    if (r < 0.3) return;
    for (const l of this.listeners) {
      const { heard } = this.acoustics.travel(n.pos, l.ears);
      if (heard < r) l.hear(n, 1 - heard / r);
    }
  }

  update(dt: number) {
    this.time += dt;
    this.level = Math.max(0, this.level - dt * N.meterFade * (0.25 + this.level));
    this.covers = this.covers.filter((c) => c.until > this.time);
    const best = this.covers.reduce<{ amount: number; name: string } | null>((a, c) => (!a || c.amount > a.amount ? c : a), null);
    this.cover += ((best?.amount ?? 0) - this.cover) * (1 - Math.exp(-dt * 5));
    if (best) this.coverName = best.name;
  }
}
