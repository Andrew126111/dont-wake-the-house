import { creak, env, filter, loopable, mix, modes, noise, normal, pluck, SR, silence, tone, voice, type Buf, type Rng } from './synth';

interface Recipe { make: (r: Rng) => Buf; variants?: number }
const S = <T extends Record<string, Recipe>>(o: T) => o;

const thump = (f: number, d: number, sec = d * 5) => modes(sec, [[f, d, 1], [f * 1.9, d * 0.6, 0.4], [f * 3.1, d * 0.35, 0.2]]);
const click = (f: number, d: number, r: Rng) => pluck(filter(noise(d * 6, r), 'band', f, 3), d, 0.0005);
const layers = (sec: number, list: [Buf, number, number][], peak = 0.9) => {
  const b = silence(sec);
  for (const [s, when, k] of list) mix(b, s, when, k);
  return normal(b, peak);
};
const breathe = (sec: number, r: Rng, f0: number, f1: number, peakAt: number) =>
  normal(env(filter(filter(noise(sec, r), 'band', (t) => f0 + ((f1 - f0) * t) / sec, 1.1), 'high', 250), [[0, 0], [sec * peakAt, 1], [sec * 0.75, 0.55], [sec, 0]]), 0.7);
const bell = (f: number, d: number, sec: number) => modes(sec, [[f * 0.5, d, 0.35], [f, d * 0.8, 1], [f * 1.19, d * 0.55, 0.45], [f * 1.5, d * 0.4, 0.3], [f * 2, d * 0.4, 0.55], [f * 2.52, d * 0.25, 0.25], [f * 3.76, d * 0.12, 0.2]]);
const jingle = (sec: number, r: Rng, n: number, lo: number, hi: number, d = 0.09) => {
  const b = silence(sec);
  for (let i = 0; i < n; i++) mix(b, modes(0.5, [[lo + r() * (hi - lo), d, 1], [lo * 1.6 + r() * hi * 0.5, d * 0.6, 0.5]]), r() * (sec - 0.3), 0.4 + r() * 0.6);
  return normal(b, 0.8);
};
const crackle = (sec: number, r: Rng, rate: number, lo: number, hi: number) => {
  const b = silence(sec);
  for (let t = 0; t < sec - 0.05; t += -Math.log(1 - r()) / rate) mix(b, click(lo + r() * (hi - lo), 0.0015 + r() * 0.004, r), t, 0.2 + r() ** 3);
  return b;
};
const rustle = (sec: number, r: Rng) => {
  const b = filter(noise(sec, r), 'high', 1700);
  let k = 0;
  for (let i = 0; i < b.length; i++) { if (i % 240 === 0) k = r() ** 2.4; b[i] *= k * Math.sin((Math.PI * i) / b.length); }
  return normal(mix(b, crackle(sec, r, 50, 2000, 6000), 0, 0.6), 0.7);
};
const speech = (base: number, r: Rng, syll: [start: number, len: number, pitch: number, v: 'a' | 'o' | 'u' | 'm' | 'e' | 'i'][], breath = 0.12) => {
  const end = Math.max(...syll.map(([s, l]) => s + l)) + 0.15;
  return voice(end, base, syll.flatMap(([s, l, p]) => [[s, p], [s + l, p * 0.94]] as [number, number][]), syll.flatMap(([s, l, , v]) => [[s, 'm'], [s + l * 0.3, v], [s + l, v]] as [number, 'm'][]),
    syll.flatMap(([s, l], i) => [[s, i ? 0.12 : 0], [s + l * 0.25, 1], [s + l * 0.8, 0.7], [s + l, 0.08]] as [number, number][]).concat([[end, 0]]), r, breath);
};
/** The same six things to say, for each person's pitch. */
const person = <P extends string>(id: P, base: number) => (<Record<string, Recipe>>{
  [`${id}-hm`]: { make: (r) => speech(base, r, [[0.02, 0.5, 0.95, 'm'], [0.5, 0.3, 1.32, 'm']]) },
  [`${id}-ask`]: { make: (r) => speech(base, r, [[0, 0.2, 1.1, 'u'], [0.22, 0.16, 1, 'e'], [0.42, 0.42, 1.4, 'e']]) },
  [`${id}-mutter`]: { variants: 2, make: (r) => speech(base * 0.92, r, [[0, 0.24, 1.02, 'm'], [0.3, 0.16, 0.96, 'u'], [0.5, 0.2, 0.98, 'e'], [0.76, 0.5, 0.82, 'o']], 0.2) },
  [`${id}-caught`]: { make: (r) => speech(base * 1.12, r, [[0, 0.26, 1.35, 'a'], [0.3, 0.2, 1.1, 'u'], [0.55, 0.6, 0.86, 'e']], 0.08) },
  [`${id}-yawn`]: { make: (r) => voice(1.7, base, [[0, 0.9], [0.5, 1.25], [1.7, 0.7]], [[0, 'u'], [0.5, 'a'], [1.2, 'o'], [1.7, 'm']], [[0, 0], [0.4, 0.7], [1, 1], [1.7, 0]], r, 0.45) },
}) as Record<`${P}-hm` | `${P}-ask` | `${P}-mutter` | `${P}-caught` | `${P}-yawn`, Recipe>;

/** Every sound in the game, made from scratch. Keys double as file names for replacements. */
export const RECIPES = S({
  // Feet
  'step-carpet': { variants: 4, make: (r) => layers(0.22, [[env(filter(noise(0.2, r), 'low', 420 + r() * 160), [[0, 0], [0.02, 1], [0.09, 0.35], [0.2, 0]]), 0, 1], [thump(62, 0.025, 0.2), 0, 0.5]], 0.6) },
  'step-wood': { variants: 4, make: (r) => layers(0.3, [[modes(0.3, [[96, 0.045, 1], [205, 0.035, 0.6], [390, 0.02, 0.35], [760, 0.01, 0.18]], r), 0, 1], [pluck(filter(noise(0.1, r), 'band', 1100, 1), 0.012), 0, 0.35], [thump(120, 0.02, 0.15), 0.05 + r() * 0.02, 0.4]], 0.75) },
  'step-tile': { variants: 4, make: (r) => layers(0.25, [[pluck(filter(noise(0.12, r), 'band', 2300 + r() * 500, 1.2), 0.012), 0, 1], [modes(0.2, [[880, 0.018, 0.5], [1730, 0.012, 0.4], [150, 0.03, 0.8]], r), 0, 1], [pluck(filter(noise(0.1, r), 'high', 2500), 0.01), 0.055, 0.35]], 0.8) },
  'step-slipper': { variants: 3, make: (r) => layers(0.34, [[env(filter(noise(0.3, r), 'band', 900, 0.7), [[0, 0], [0.05, 0.5], [0.16, 0.8], [0.3, 0]]), 0, 0.5], [thump(75, 0.04, 0.25), 0.1, 1]], 0.7) },
  creak: { variants: 5, make: (r) => creak(0.42 + r() * 0.3, r, 45, 130) },
  'creak-stair': { variants: 3, make: (r) => creak(0.7 + r() * 0.35, r, 26, 85, [210, 430, 890, 1500]) },
  settle: { variants: 3, make: (r) => layers(1.4, [[creak(0.8, r, 14, 34, [150, 290, 520]), 0, 1], [thump(70, 0.1, 0.6), 0.7 * r() + 0.2, 0.4]], 0.7) },
  // Doors and furniture
  'door-creak': { make: (r) => loopable(creak(2.4, r, 60, 95, [480, 820, 1500, 2600]).map((v) => v * 0.9) as Buf, 0.3) },
  latch: { variants: 2, make: (r) => layers(0.2, [[click(2300, 0.005, r), 0, 1], [modes(0.15, [[1650, 0.012, 0.6], [3100, 0.01, 0.4]], r), 0.012, 0.7], [click(1500, 0.006, r), 0.06, 0.6]], 0.6) },
  'door-shut': { variants: 2, make: (r) => layers(0.6, [[thump(78, 0.07, 0.5), 0, 1.2], [filter(pluck(noise(0.2, r), 0.02), 'low', 1400), 0, 0.8], [click(1900, 0.006, r), 0.03, 0.5], [modes(0.3, [[260, 0.04, 0.5], [510, 0.03, 0.3]], r), 0.01, 0.8]]) },
  'door-bump': { make: (r) => layers(0.3, [[thump(110, 0.04, 0.25), 0, 1], [filter(pluck(noise(0.1, r), 0.012), 'low', 900), 0, 0.6]], 0.7) },
  'door-locked': { make: (r) => layers(0.5, [0, 0.09, 0.22].map((t) => [modes(0.2, [[1250, 0.014, 0.6], [2700, 0.01, 0.5], [210, 0.03, 0.6]], r), t, 0.6 + r() * 0.4] as [Buf, number, number]), 0.7) },
  unlock: { make: (r) => layers(0.7, [[jingle(0.35, r, 5, 3200, 5200, 0.04), 0, 0.4], [click(1700, 0.006, r), 0.33, 0.8], [thump(320, 0.02, 0.2), 0.42, 1], [click(2400, 0.005, r), 0.43, 0.8]], 0.7) },
  drawer: { variants: 2, make: (r) => layers(0.62, [[env(filter(noise(0.5, r), 'band', (t) => 380 + t * 700, 1.1), [[0, 0], [0.05, 0.8], [0.4, 0.6], [0.5, 0]]), 0, 1], [creak(0.35, r, 60, 160), 0.05, 0.16], [thump(170, 0.03, 0.2), 0.45, 0.9]], 0.7) },
  cupboard: { variants: 2, make: (r) => layers(0.6, [[click(1500, 0.006, r), 0, 0.6], [creak(0.4, r, 70, 170, [700, 1300, 2300]), 0.05, 0.35], [thump(210, 0.025, 0.2), 0.02, 0.7]], 0.6) },
  curtain: { make: (r) => layers(1, [[env(filter(noise(0.9, r), 'high', 1500), [[0, 0], [0.25, 0.7], [0.6, 1], [0.9, 0]]), 0, 0.5], ...Array.from({ length: 9 }, (_, i) => [modes(0.12, [[3000 + r() * 1800, 0.02, 1]]), 0.06 + i * 0.08 + r() * 0.03, 0.25] as [Buf, number, number])], 0.5) },
  'fridge-open': { make: (r) => layers(0.7, [[env(filter(noise(0.14, r), 'band', 500, 1), [[0, 0], [0.05, 1], [0.14, 0]]), 0, 1], [thump(130, 0.03, 0.2), 0.08, 0.8], [jingle(0.4, r, 4, 1900, 3300, 0.05), 0.18, 0.3]], 0.7) },
  switch: { make: (r) => layers(0.12, [[click(2600, 0.003, r), 0, 1], [modes(0.08, [[950, 0.01, 0.8], [2100, 0.006, 0.5]]), 0, 0.8]], 0.6) },
  torch: { make: (r) => layers(0.1, [[click(3300, 0.0025, r), 0, 1], [click(2000, 0.003, r), 0.03, 0.6]], 0.45) },
  // Things you carry
  pickup: { make: (r) => normal(env(filter(noise(0.2, r), 'band', (t) => 700 + t * 4500, 1), [[0, 0], [0.06, 1], [0.2, 0]]), 0.35) },
  chimes: { make: () => layers(1.4, [[modes(1.3, [[1318, 0.35, 1], [2637, 0.2, 0.3]]), 0, 0.7], [modes(1.2, [[1760, 0.4, 1], [3520, 0.2, 0.3]]), 0.09, 0.8]], 0.35) },
  whoosh: { make: (r) => normal(env(filter(noise(0.3, r), 'band', (t) => 500 + Math.sin(t * 10) * 900, 1.4), [[0, 0], [0.1, 1], [0.3, 0]]), 0.5) },
  oil: { make: (r) => layers(0.6, [0, 0.17, 0.31].map((t, i) => [env(tone(0.09, (u) => 420 + i * 60 + u * 5200), [[0, 0], [0.02, 1], [0.09, 0]]), t, 0.6] as [Buf, number, number]).concat([[env(filter(noise(0.4, r), 'band', 1200), [[0, 0], [0.2, 0.3], [0.4, 0]]), 0.1, 0.3]]), 0.4) },
  battery: { make: (r) => layers(0.4, [[click(2100, 0.005, r), 0, 0.8], [env(filter(noise(0.12, r), 'band', 2400, 2), [[0, 0], [0.1, 0.6], [0.12, 0]]), 0.08, 0.4], [click(2800, 0.004, r), 0.22, 1]], 0.5) },
  'hit-soft': { variants: 2, make: (r) => layers(0.25, [[filter(pluck(noise(0.2, r), 0.03), 'low', 500), 0, 1], [thump(85, 0.03, 0.2), 0, 0.8]], 0.7) },
  'hit-hard': { variants: 3, make: (r) => layers(0.4, [[modes(0.35, [[340 + r() * 90, 0.035, 1], [720, 0.025, 0.6], [1480, 0.015, 0.4]], r), 0, 1], [click(1800, 0.004, r), 0, 0.7]], 0.9) },
  'hit-glass': { variants: 2, make: (r) => layers(0.7, [[modes(0.7, [[2400 + r() * 500, 0.1, 1], [3900, 0.08, 0.7], [6100, 0.05, 0.5]], r), 0, 1], [click(4500, 0.003, r), 0, 0.8]], 0.85) },
  'hit-metal': { variants: 2, make: (r) => layers(1, [[modes(1, [[640 + r() * 80, 0.2, 1], [1510, 0.16, 0.7], [2380, 0.12, 0.6], [3700, 0.07, 0.4]], r), 0, 1], [click(2500, 0.003, r), 0, 0.8]]) },
  'hit-ball': { variants: 2, make: (r) => layers(0.25, [[env(tone(0.2, (t) => 190 - t * 420), [[0, 0], [0.004, 1], [0.12, 0.1], [0.2, 0]]), 0, 1], [click(900, 0.006, r), 0, 0.5]], 0.8) },
  squeak: { variants: 2, make: (r) => normal(filter(env(tone(0.34, (t) => 900 + 520 * Math.sin(t * 9.5) + 30 * Math.sin(t * 260), 'saw'), [[0, 0], [0.04, 1], [0.2, 0.7], [0.34, 0]]), 'band', 1500 + r() * 300, 1.2), 0.7) },
  chute: { make: (r) => layers(2.2, [[env(filter(noise(1.5, r), 'band', (t) => 350 + t * 500, 0.9), [[0, 0], [0.2, 0.7], [1.2, 1], [1.5, 0]]), 0, 0.9], ...[0.3, 0.7, 1.05].map((t) => [modes(0.5, [[180, 0.12, 1], [390, 0.09, 0.5]], r), t, 0.4] as [Buf, number, number]), [filter(pluck(noise(0.5, r), 0.09), 'low', 700), 1.5, 1.4], [thump(70, 0.06, 0.3), 1.5, 1]], 0.85) },
  // The house
  tick: { make: (r) => layers(0.12, [[modes(0.1, [[1350, 0.012, 1], [2850, 0.007, 0.5], [420, 0.02, 0.4]]), 0, 1], [click(3000, 0.002, r), 0, 0.5]], 0.5) },
  tock: { make: (r) => layers(0.12, [[modes(0.1, [[1080, 0.014, 1], [2300, 0.008, 0.5], [350, 0.022, 0.5]]), 0, 1], [click(2400, 0.002, r), 0, 0.5]], 0.5) },
  chime: { make: () => normal(bell(523.25, 1.1, 3.2), 0.7) },
  strike: { make: (r) => layers(4, [[bell(196, 1.7, 4), 0, 1], [click(700, 0.01, r), 0, 0.2]]) },
  'furnace-start': { make: (r) => layers(2.2, [[env(filter(noise(2, r), 'low', (t) => 90 + 260 * Math.exp(-((t - 0.5) ** 2) * 9)), [[0, 0], [0.4, 1], [0.8, 0.5], [2, 0]]), 0, 1.6], [thump(48, 0.2, 1), 0.42, 1], [modes(0.6, [[310, 0.08, 1], [700, 0.05, 0.5]], r), 0.1, 0.5]]) },
  furnace: { make: (r) => { const b = filter(noise(4.3, r), 'low', 130, 1.1); mix(b, tone(4.3, 49), 0, 0.12); mix(b, filter(noise(4.3, r), 'band', 420, 2), 0, 0.12); return normal(loopable(b, 0.3), 0.85); } },
  fridge: { make: (r) => { const b = tone(2.3, 50); mix(b, tone(2.3, 100), 0, 0.7); mix(b, tone(2.3, 200), 0, 0.2); mix(b, filter(noise(2.3, r), 'low', 300), 0, 0.5); return normal(loopable(b, 0.3), 0.4); } },
  wind: { make: (r) => { const n = 11.5, b = silence(n); for (const [f, k, s] of [[260, 1, 0.31], [520, 0.5, 0.47], [900, 0.16, 0.73]]) mix(b, env(filter(noise(n, r), 'band', (t) => f * (1 + 0.35 * Math.sin(t * s * 2 + f)), 3.2), Array.from({ length: 24 }, (_, i) => [i * 0.5, 0.25 + 0.75 * r()] as [number, number])), 0, k); return normal(loopable(b, 1.5), 0.7); } },
  fire: { make: (r) => { const b = crackle(6.4, r, 7, 700, 4200); mix(b, filter(noise(6.4, r), 'low', 240), 0, 0.16); return normal(loopable(b, 0.4), 0.7); } },
  pipes: { variants: 3, make: (r) => { const b = silence(1.8), n = 3 + Math.floor(r() * 4); let t = 0; for (let i = 0; i < n; i++) { mix(b, modes(0.5, [[410, 0.06, 1], [930, 0.05, 0.6], [1720, 0.03, 0.4]], r), t, 0.4 + r() * 0.6); t += 0.13 + r() * 0.2; } return normal(b, 0.7); } },
  water: { make: (r) => { const b = filter(noise(2.4, r), 'band', 1900, 0.7); mix(b, filter(noise(2.4, r), 'band', 5200, 1), 0, 0.4); return normal(loopable(b, 0.4), 0.5); } },
  // Bodies
  'breath-in': { variants: 2, make: (r) => breathe(0.85, r, 900, 1700, 0.55) },
  'breath-out': { variants: 2, make: (r) => breathe(1.0, r, 1300, 700, 0.25) },
  heart: { make: () => layers(0.5, [[env(tone(0.16, (t) => 62 - t * 120), [[0, 0], [0.015, 1], [0.16, 0]]), 0, 1], [env(tone(0.15, (t) => 74 - t * 150), [[0, 0], [0.015, 1], [0.15, 0]]), 0.19, 0.7]]) },
  'snore-in': { variants: 2, make: (r) => { const b = tone(1.3, (t) => 34 + 9 * Math.sin(t * 2.4), 'pulse'); mix(b, noise(1.3, r), 0, 0.5); const o = filter(b.slice(), 'band', 330, 3); mix(o, filter(b, 'band', 820, 4), 0, 0.5); return normal(env(o, [[0, 0], [0.3, 0.6], [1, 1], [1.3, 0]]), 0.8); } },
  'snore-out': { variants: 2, make: (r) => breathe(1.5, r, 620, 380, 0.2) },
  // Voices
  ...person('dad', 104), ...person('mom', 196), ...person('ellie', 285),
  'ellie-yell': { make: (r) => normal(speech(330, r, [[0, 0.45, 1.25, 'a'], [0.5, 0.6, 1.55, 'o'], [1.15, 0.7, 1.3, 'a']], 0.06), 0.95) },
  'ellie-munch': { make: (r) => { const b = silence(1.8); for (let i = 0; i < 5; i++) mix(b, env(mix(crackle(0.22, r, 160, 900, 3000), filter(noise(0.22, r), 'low', 700), 0, 0.2), [[0, 0], [0.04, 1], [0.22, 0]]), i * 0.34, 0.7 - i * 0.08); return normal(b, 0.5); } },
  gasp: { make: (r) => breathe(0.42, r, 900, 2600, 0.6) },
  // Dog
  'dog-breath': { variants: 2, make: (r) => layers(2.4, [[breathe(1.1, r, 500, 800, 0.6), 0, 0.7], [breathe(1.2, r, 700, 400, 0.25), 1.15, 1]], 0.5) },
  growl: { make: (r) => { const b = tone(1.8, (t) => 72 + 8 * Math.sin(t * 5), 'saw'); for (let i = 0; i < b.length; i++) b[i] *= 0.55 + 0.45 * Math.sin((i / SR) * 2 * Math.PI * 27); mix(b, noise(1.8, r), 0, 0.25); return normal(env(filter(b, 'band', 430, 1), [[0, 0], [0.4, 0.7], [1.3, 1], [1.8, 0]]), 0.8); } },
  bark: { variants: 3, make: (r) => { const f = 360 + r() * 60, b = tone(0.26, (t) => f * (0.75 + 1.1 * Math.exp(-((t - 0.05) ** 2) * 500)), 'saw'); mix(b, noise(0.26, r), 0, 0.35); const o = filter(b.slice(), 'band', 850, 1.4); mix(o, filter(b, 'band', 1900, 2), 0, 0.5); return normal(env(o, [[0, 0], [0.02, 1], [0.12, 0.8], [0.26, 0]]), 0.95); } },
  whine: { make: (r) => normal(env(filter(tone(0.8, (t) => 700 + 260 * Math.sin(t * 4.2) + 12 * Math.sin(t * 60), 'saw'), 'band', 1000 + r() * 100, 3), [[0, 0], [0.2, 0.7], [0.5, 1], [0.8, 0]]), 0.5) },
  sniff: { variants: 2, make: (r) => layers(0.6, [0, 0.17, 0.33].map((t) => [breathe(0.14, r, 1500, 2600, 0.4), t, 1] as [Buf, number, number]), 0.45) },
  nails: { variants: 3, make: (r) => layers(0.12, [[click(3600 + r() * 900, 0.003, r), 0, 1], [click(3100, 0.003, r), 0.024, 0.7]], 0.4) },
  // Presents
  paper: { variants: 3, make: (r) => rustle(0.5 + r() * 0.3, r) },
  unwrap: { make: (r) => layers(2.2, [[rustle(1.6, r), 0, 1], [rustle(0.9, r), 0.9, 1]], 0.8) },
  tape: { make: (r) => normal(loopable(mix(crackle(1.8, r, 420, 1800, 5200), filter(noise(1.8, r), 'band', 2600, 1.3), 0, 0.12), 0.2), 0.6) },
  snap: { make: (r) => layers(0.3, [[pluck(filter(noise(0.25, r), 'high', 1300), 0.03), 0, 1], [click(2600, 0.005, r), 0, 1]], 0.8) },
  'shake-bricks': { variants: 2, make: (r) => { const b = silence(0.6); for (let i = 0; i < 16; i++) mix(b, modes(0.12, [[1100 + r() * 1500, 0.01, 1], [2900, 0.006, 0.5]], r), r() ** 1.3 * 0.42, 0.3 + r() * 0.7); return normal(b, 0.75); } },
  'shake-soft': { variants: 2, make: (r) => layers(0.5, [[filter(pluck(noise(0.3, r), 0.05), 'low', 380), 0.05, 1], [filter(pluck(noise(0.3, r), 0.05), 'low', 300), 0.24, 0.7]], 0.6) },
  'shake-bells': { variants: 2, make: (r) => jingle(0.8, r, 12, 2400, 4200, 0.12) },
  // Something else in the house
  sleigh: { variants: 2, make: (r) => jingle(1.4, r, 26, 3100, 5600, 0.16) },
  roof: { variants: 3, make: (r) => layers(1.1, [[thump(46, 0.13, 0.9), 0, 1.4], [filter(pluck(noise(0.6, r), 0.09), 'low', 260), 0, 0.8], [creak(0.6, r, 20, 45, [130, 260, 470]), 0.16, 0.35]]) },
  shiver: { make: (r) => { const b = silence(3); for (const f of [207, 220, 233, 311, 466, 494]) mix(b, tone(3, (t) => f * (1 + 0.006 * Math.sin(t * (5 + r() * 4) + f)), 'saw'), 0, 0.3); return normal(env(filter(b, 'low', (t) => 300 + t * 900), [[0, 0], [1.6, 0.6], [2.2, 1], [3, 0]]), 0.6); } },
  sting: { make: (r) => { const b = silence(2.6); for (const f of [98, 146, 155, 311, 330, 622, 659]) mix(b, pluck(tone(2.6, (t) => f * (1 + 0.004 * Math.sin(t * 40)), 'saw'), 0.6, 0.004), 0, 0.3); mix(b, thump(44, 0.3, 1.5), 0, 2); mix(b, pluck(filter(noise(0.5, r), 'high', 900), 0.08), 0, 0.5); return normal(filter(b, 'low', (t) => 5200 - t * 1700)); } },
  hush: { make: (r) => normal(env(filter(noise(1.5, r), 'band', 3300, 1.1), [[0, 0], [0.18, 1], [1, 0.8], [1.5, 0]]), 0.5) },
  chuckle: { make: (r) => normal(filter(speech(82, r, [[0, 0.24, 1.1, 'o'], [0.34, 0.24, 1, 'o'], [0.7, 0.36, 0.86, 'o']], 0.2), 'low', 2200), 0.7) },
  spring: { make: () => normal(env(tone(1.1, (t) => 240 + 160 * Math.sin(t * 58) * Math.exp(-t * 2.4), 'pulse'), [[0, 0], [0.01, 1], [0.4, 0.5], [1.1, 0]]), 0.8) },
  crunch: { make: (r) => normal(env(mix(crackle(0.4, r, 240, 1200, 4800), filter(noise(0.4, r), 'band', 1500), 0, 0.12), [[0, 0], [0.03, 1], [0.4, 0]]), 0.6) },
  // Music
  celesta: { make: () => normal(modes(2.6, [[523.25, 0.7, 1], [1046.5, 0.32, 0.35], [2093, 0.13, 0.25], [3140, 0.06, 0.12]]), 0.6) },
  pad: { make: (r) => { const b = silence(6.5); for (const [f, k] of [[130.8, 1], [131.4, 0.8], [196, 0.5], [261.4, 0.4], [262.3, 0.35]]) mix(b, tone(6.5, (t) => f * (1 + 0.002 * Math.sin(t * (0.6 + r()))), 'saw'), 0, k * 0.4); return normal(loopable(filter(b, 'low', (t) => 420 + 130 * Math.sin(t * 1.93)), 1), 0.5); } },
  drone: { make: (r) => { const b = silence(7); for (const [f, k] of [[55, 1], [58.3, 0.6], [82.6, 0.5], [110.6, 0.3]]) mix(b, tone(7, (t) => f * (1 + 0.003 * Math.sin(t * (0.4 + r() * 0.8))), 'saw'), 0, k * 0.5); mix(b, filter(noise(7, r), 'band', 180, 4), 0, 0.6); return normal(loopable(filter(b, 'low', 230), 1), 0.7); } },
});
export type SoundName = keyof typeof RECIPES;
