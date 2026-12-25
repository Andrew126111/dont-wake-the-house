import { expect, test } from 'vitest';
import { RECIPES } from './sounds';
import { makeRng, SR } from './synth';

test('every sound renders cleanly', () => {
  const t0 = performance.now();
  for (const [name, r] of Object.entries(RECIPES) as [string, { make: (r: () => number) => Float32Array }][]) {
    const b = r.make(makeRng(7));
    let peak = 0, sum = 0;
    for (const v of b) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
    expect(Number.isFinite(sum), name).toBe(true);
    expect(peak, name).toBeGreaterThan(0.2);
    expect(peak, name).toBeLessThanOrEqual(1);
    expect(b.length / SR, name).toBeGreaterThan(0.05);
  }
  console.log('rendered in', Math.round(performance.now() - t0), 'ms');
});
