import { makeRng, type Rng } from '../core/math';

/** Building blocks for making sounds as plain sample arrays. Nothing here touches the browser. */
export const SR = 32000;
export type Buf = Float32Array;
export type Curve = [time: number, value: number][];

export const silence = (sec: number): Buf => new Float32Array(Math.ceil(sec * SR));
export const at = (c: Curve, t: number) => {
  if (t <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++)
    if (t <= c[i][0]) return c[i - 1][1] + ((c[i][1] - c[i - 1][1]) * (t - c[i - 1][0])) / (c[i][0] - c[i - 1][0]);
  return c[c.length - 1][1];
};
export const noise = (sec: number, r: Rng): Buf => silence(sec).map(() => r() * 2 - 1);

export function env(b: Buf, c: Curve): Buf {
  for (let i = 0; i < b.length; i++) b[i] *= at(c, i / SR);
  return b;
}
/** Fast attack, exponential fade. */
export function pluck(b: Buf, decay: number, attack = 0.002): Buf {
  for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] *= Math.min(1, t / attack) * Math.exp(-t / decay); }
  return b;
}
export function gain(b: Buf, k: number): Buf {
  for (let i = 0; i < b.length; i++) b[i] *= k;
  return b;
}
export function mix(into: Buf, src: Buf, when = 0, k = 1): Buf {
  const o = Math.round(when * SR);
  for (let i = 0; i < src.length && i + o < into.length; i++) if (i + o >= 0) into[i + o] += src[i] * k;
  return into;
}
export function normal(b: Buf, peak = 0.9): Buf {
  let m = 0;
  for (const v of b) m = Math.max(m, Math.abs(v));
  return m ? gain(b, peak / m) : b;
}

type Freq = number | ((t: number) => number);
/** State-variable filter whose cutoff can move over time. */
export function filter(b: Buf, kind: 'low' | 'high' | 'band', freq: Freq, q = 0.8): Buf {
  let low = 0, band = 0;
  const damp = 1 / q, fn = typeof freq === 'function' ? freq : null;
  let f = 0;
  for (let i = 0; i < b.length; i++) {
    if (i % 32 === 0) f = 2 * Math.sin(Math.PI * Math.min(0.16, (fn ? fn(i / SR) : (freq as number)) / SR / 2));
    // Two passes per sample keep it stable near the top of its range.
    let high = 0;
    for (let k = 0; k < 2; k++) {
      low += f * band;
      high = b[i] - low - damp * band;
      band += f * high;
    }
    b[i] = kind === 'low' ? low : kind === 'high' ? high : band * damp;
  }
  return b;
}

/** Ringing partials: wood, glass, metal and bells. Each is [Hz, decay seconds, level]. */
export function modes(sec: number, list: [number, number, number][], r?: Rng): Buf {
  const b = silence(sec);
  for (const [f, d, a] of list) {
    const w = (2 * Math.PI * f * (r ? 0.97 + r() * 0.06 : 1)) / SR, k = Math.exp(-1 / (d * SR)), c = 2 * k * Math.cos(w);
    // Two-pole resonator, much cheaper than calling sin per sample.
    let y1 = 0, y2 = -a * Math.sin(w) / k;
    for (let i = 0; i < b.length; i++) { const y = c * y1 - k * k * y2; y2 = y1; y1 = y; b[i] += y; }
  }
  const fade = Math.min(b.length, 32);
  for (let i = 0; i < fade; i++) b[i] *= i / fade;
  return b;
}

export function tone(sec: number, freq: Freq, shape: 'sine' | 'saw' | 'pulse' = 'sine'): Buf {
  const b = silence(sec);
  let p = 0;
  for (let i = 0; i < b.length; i++) {
    p += (typeof freq === 'function' ? freq(i / SR) : freq) / SR;
    const x = p % 1;
    b[i] = shape === 'sine' ? Math.sin(p * Math.PI * 2) : shape === 'saw' ? 2 * x - 1 : Math.exp(-x * 9) * 2 - 0.22;
  }
  return b;
}

/** Folds the tail over the start so the sound repeats without a click. */
export function loopable(b: Buf, fade = 0.25): Buf {
  const n = Math.round(fade * SR), out = b.slice(0, b.length - n);
  for (let i = 0; i < n; i++) { const k = i / n; out[i] = out[i] * Math.sqrt(k) + b[b.length - n + i] * Math.sqrt(1 - k); }
  return out;
}

/** Wood under strain: sticks, slips and rings. */
export function creak(sec: number, r: Rng, lo: number, hi: number, body = [310, 640, 1180, 2100]): Buf {
  const hits = silence(sec);
  const a = lo + r() * (hi - lo), b = lo + r() * (hi - lo), c = lo + r() * (hi - lo);
  for (let t = 0.02; t < sec - 0.05; ) {
    const u = t / sec, f = u < 0.5 ? a + (b - a) * u * 2 : b + (c - b) * (u * 2 - 1);
    const i = Math.floor(t * SR), k = Math.sin(Math.PI * u) * (0.6 + r() * 0.4);
    for (let j = 0; j < 14 && i + j < hits.length; j++) hits[i + j] += k * (1 - j / 14) * (j % 3 ? 0.4 : 1);
    t += (1 / f) * (0.86 + r() * 0.28);
  }
  const out = silence(sec);
  body.forEach((f, i) => mix(out, filter(hits.slice(), 'band', f * (0.92 + r() * 0.16), 7), 0, 1 / (1 + i * 0.45)));
  return normal(out);
}

const VOWELS: Record<string, [number, number, number]> = {
  a: [760, 1180, 2550], o: [480, 860, 2450], u: [330, 760, 2300], m: [240, 950, 2100], e: [520, 1780, 2500], i: [310, 2150, 2900], h: [600, 1300, 2500],
};
/** A mumbling voice with no words, just pitch and mouth shape. */
export function voice(sec: number, base: number, pitch: Curve, mouth: [number, keyof typeof VOWELS][], loud: Curve, r: Rng, breath = 0.12): Buf {
  let wander = 0;
  const src = tone(sec, (t) => { wander += (r() - 0.5) * 0.0012; wander *= 0.9995; return base * at(pitch, t) * (1 + wander + 0.012 * Math.sin(t * 33)); }, 'pulse');
  const air = filter(noise(sec, r), 'high', 900);
  for (let i = 0; i < src.length; i++) src[i] = src[i] * (1 - breath) + air[i] * breath;
  const scale = base > 150 ? 1.16 : 1, out = silence(sec);
  [0, 1, 2].forEach((n) => {
    const track: Curve = mouth.map(([t, v]) => [t, VOWELS[v][n] * scale]);
    mix(out, filter(src.slice(), 'band', (t) => at(track, t), [6, 8, 9][n]), 0, [1, 0.6, 0.22][n]);
  });
  return normal(env(out, loud), 0.8);
}

export { makeRng, type Rng };
