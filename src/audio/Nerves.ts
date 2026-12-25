import { clamp, damp } from '../core/math';
import type { AudioEngine, Voice } from './AudioEngine';

const semitone = (n: number) => 2 ** (n / 12);
/** Slow fragments of a lullaby, in semitones from C, with gaps. */
const TUNES: [number, number][][] = [
  [[0, 0], [7, 0.9], [8, 1.5], [7, 2.4], [3, 3.6]],
  [[12, 0], [10, 0.7], [7, 1.6], [3, 2.6], [2, 3.8]],
  [[3, 0], [2, 0.8], [0, 1.7], [-5, 3.0]],
];
const WARM: [number, number][][] = [
  [[0, 0], [4, 0.6], [7, 1.2], [12, 1.9], [11, 2.7], [7, 3.4]],
  [[7, 0], [9, 0.6], [7, 1.3], [4, 1.9], [0, 2.9]],
];

/** What fear sounds like from the inside: breath, heartbeat, and music that only just exists. */
export class Nerves {
  /** After the visitor has been seen, the music forgives you. */
  warm = false;
  /** Slow breathing while hiding; hold still to be quieter. */
  private breath = 1.5;
  private inhale = true;
  private beat = 0;
  private pad: Voice | null = null;
  private drone: Voice | null = null;
  private tune = 14;
  private level = 0;

  constructor(private audio: AudioEngine) {}

  update(dt: number, danger: number, hidden: boolean, effort: number) {
    this.level = damp(this.level, danger, danger > this.level ? 3 : 0.5, dt);
    const d = this.level;
    this.breath -= dt * (1 + d * 1.3 + effort * 0.4);
    if (this.breath <= 0) {
      this.breath = this.inhale ? 1.25 : 1.9;
      const gain = (0.05 + d * 0.5 + effort * 0.05) * (hidden ? 0.75 : 1);
      this.audio.play(this.inhale ? 'breath-in' : 'breath-out', { gain, rate: 1.25 + d * 0.15 });
      this.inhale = !this.inhale;
    }
    this.beat -= dt;
    if (d > 0.28 && this.beat <= 0) {
      this.beat = 1.05 - d * 0.5;
      this.audio.play('heart', { gain: clamp((d - 0.22) * 1.1, 0, 0.85) });
    }
    this.pad ??= this.audio.play('pad', { gain: 0, loop: true, bus: 'music' });
    this.drone ??= this.audio.play('drone', { gain: 0, loop: true, bus: 'music' });
    if (this.pad) this.pad.gain = this.warm ? 0.12 * (1 - d) : 0.045 * (1 - d);
    if (this.drone) { this.drone.gain = d * d * 0.42; this.drone.rate = 0.9 + d * 0.16; }
    this.tune -= dt;
    if (this.tune <= 0) {
      this.tune = (this.warm ? 16 : 34) + Math.random() * 24;
      if (d < 0.25) {
        const set = this.warm ? WARM : TUNES, key = this.warm ? 0 : -3;
        for (const [n, t] of set[Math.floor(Math.random() * set.length)]) this.audio.play('celesta', { gain: 0.09 + Math.random() * 0.03, rate: semitone(n + key), delay: t * 1.25, bus: 'music' });
      }
    }
  }

  dispose() {
    this.pad?.stop();
    this.drone?.stop();
  }
}
