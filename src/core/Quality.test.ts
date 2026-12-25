import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { Quality } from './Quality';

/** Pretend machine: a fixed cost plus a cost per pixel, locked to a 60 Hz screen. */
function run(q: Quality, fixed: number, pixels: number, seconds: number) {
  let changes = 0;
  for (let t = 0; t < seconds; ) {
    const dt = Math.max(1 / 60, fixed + pixels * q.scale ** 2);
    if (q.sample(dt)) changes++;
    t += dt;
  }
  return changes;
}

describe('Quality', () => {
  it('leaves a fast machine alone', () => {
    const q = new Quality();
    expect(run(q, 0.002, 0.006, 60)).toBe(0);
    expect(q.scale).toBe(1);
  });
  it('lowers the resolution until a slow graphics chip keeps up, and settles', () => {
    const q = new Quality();
    run(q, 0.003, 0.026, 30);
    expect(0.003 + 0.026 * q.scale ** 2).toBeLessThan(CONFIG.render.quality.slow);
    expect(run(q, 0.003, 0.026, 300)).toBeLessThan(14);
  });
  it('gives the pixels back when they were not the problem', () => {
    const q = new Quality();
    run(q, 0.033, 0.0001, 60);
    expect(q.scale).toBe(1);
  });
  it('ignores a tab that was asleep', () => {
    const q = new Quality();
    for (let i = 0; i < 50; i++) q.sample(1);
    expect(q.scale).toBe(1);
  });
});
