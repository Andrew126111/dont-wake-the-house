import * as THREE from 'three';
import { makeRng } from '../../core/math';
import type { Kit } from '../Kit';

const WOOD = 0x8a5a36, WOOD_DARK = 0x5d3a24, CREAM = 0xe9e0cb, BRASS = 0xc9a04e;
const RED = 0xb5403d, BLUE = 0x46699c, GREEN = 0x4d7a58, MUSTARD = 0xd6a445, PINE = 0x2f5c42;
const GLOW = [0xffb257, 0xff5a3c, 0x7fd38a, 0x79a8ff];

/** Rocking horse facing local +x. */
export function rockingHorse(k: Kit) {
  const coat = 0xcaa27a;
  for (const z of [-0.1, 0.1]) {
    k.tube([[-0.3, 0.085, z], [-0.17, 0.03, z], [0, 0.014, z], [0.17, 0.03, z], [0.3, 0.085, z]], 0.014, RED, { surface: 'satin' }, false, 16);
    for (const x of [-0.14, 0.14]) k.cyl(0.02, 0.014, 0.24, x, 0.035, z * 0.85, coat, { rot: [z * 0.9, 0, x * 0.7] }, 8);
  }
  for (const x of [-0.17, 0.17]) k.box(0.03, 0.014, 0.23, x, 0.03, 0, WOOD);
  k.ball(0.1, 0, 0.32, 0, coat, { scale: [1.9, 0.95, 0.85] }).box(0.13, 0.03, 0.16, -0.01, 0.4, 0, BLUE, { bevel: 0.014 });
  k.cyl(0.042, 0.068, 0.2, 0.19, 0.35, 0, coat, { rot: [0, 0, -0.5] }, 10).ball(0.055, 0.29, 0.54, 0, coat, { scale: [1.6, 0.85, 0.8], rot: [0, 0, -0.45] });
  for (let i = 0; i < 6; i++) k.ball(0.026, 0.13 + i * 0.024, 0.43 + i * 0.03, 0, WOOD_DARK, { scale: [1, 1.2, 0.8] }, 1);
  for (const z of [-0.022, 0.022]) k.part(new THREE.ConeGeometry(0.013, 0.045, 6), [0.25, 0.605, z], coat).ball(0.008, 0.31, 0.555, z * 1.7, 0x140d08, { surface: 'metal' }, 1);
  k.cyl(0.009, 0.009, 0.2, 0.21, 0.42, 0, WOOD, { rot: [Math.PI / 2, 0, 0] }, 8);
  k.tube([[-0.18, 0.36, 0], [-0.26, 0.33, 0.01], [-0.27, 0.2, 0]], 0.02, WOOD_DARK, {}, false, 8);
  k.solid(0.56, 0.5, 0.24, 0, 0, 0);
}

export function radiator(k: Kit) {
  for (let i = 0; i < 9; i++) k.box(0.045, 0.5, 0.1, -0.24 + i * 0.06, 0.07, 0, 0xcfc9ba, { surface: 'satin', bevel: 0.02 });
  for (const y of [0.13, 0.49]) k.cyl(0.018, 0.018, 0.54, 0, y - 0.27, 0, 0xcfc9ba, { surface: 'satin', rot: [0, 0, Math.PI / 2] }, 8);
  for (const x of [-0.23, 0.23]) k.box(0.05, 0.08, 0.09, x, 0, 0, 0xb9b2a2);
  k.cyl(0.012, 0.012, 0.18, 0.29, 0, 0, BRASS, { surface: 'metal' }, 8).ball(0.026, 0.29, 0.19, 0, 0x2c2f36, { scale: [1, 0.7, 1] }, 1);
  k.solid(0.6, 0.57, 0.12, 0, 0, 0);
  // A pair of mittens drying on top.
  for (const x of [-0.12, 0.02]) k.box(0.075, 0.11, 0.022, x, 0.5, 0.062, MUSTARD, { bevel: 0.01, rot: [-0.05, 0, x] }).box(0.075, 0.03, 0.026, x, 0.575, 0.05, CREAM, { bevel: 0.01 });
}

export function wastebasket(k: Kit) {
  k.cyl(0.115, 0.085, 0.25, 0, 0, 0, 0x5d7f8d, { surface: 'satin' }, 16).cyl(0.1, 0.1, 0.004, 0, 0.225, 0, 0x1b2226);
  for (const [x, y, z] of [[0.02, 0.25, 0.03], [-0.045, 0.24, -0.02], [0.04, 0.24, -0.045]]) k.ball(0.036, x, y, z, 0xeee6d0, {}, 1);
  k.solid(0.2, 0.25, 0.2, 0, 0, 0);
}

export function backpack(k: Kit) {
  const o = { rot: [-0.14, 0, 0] as [number, number, number] };
  k.box(0.28, 0.36, 0.14, 0, 0, 0, GREEN, { ...o, bevel: 0.05 }).box(0.22, 0.16, 0.06, 0, 0.03, 0.085, 0x416a4c, { ...o, bevel: 0.025 });
  k.box(0.23, 0.01, 0.012, 0, 0.155, 0.098, BRASS, { ...o, surface: 'metal', bevel: 0.003 }).box(0.25, 0.09, 0.15, 0, 0.27, -0.01, 0x416a4c, { ...o, bevel: 0.04 });
  k.tube([[-0.04, 0.35, -0.03], [0, 0.41, -0.035], [0.04, 0.35, -0.03]], 0.008, WOOD_DARK, {}, false, 8);
  k.ball(0.026, 0.09, 0.13, 0.125, MUSTARD, { scale: [1, 1, 0.4] }, 1);
  k.solid(0.28, 0.36, 0.17, 0, 0, 0);
}

export function skateboard(k: Kit) {
  // Leaning on its tail against a wall behind it.
  const rot: [number, number, number] = [-0.24, 0, 0.05];
  k.box(0.17, 0.62, 0.014, 0, 0.03, 0.03, MUSTARD, { rot, bevel: 0.006, surface: 'satin' }).box(0.12, 0.3, 0.004, 0, 0.18, 0.04, BLUE, { rot, bevel: 0.002 });
  for (const y of [0.13, 0.5]) for (const x of [-0.06, 0.06])
    k.part(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 12), [x - (y - 0.34) * 0.05, y, 0.075 - (y - 0.34) * 0.24], CREAM, { rot: [0, 0, Math.PI / 2] });
  k.solid(0.18, 0.6, 0.12, 0, 0, 0.02);
}

export function paperLantern(k: Kit, ceiling: number) {
  k.cyl(0.004, 0.004, 0.34, 0, ceiling - 0.34, 0, 0x2a2a2a, {}, 6).cyl(0.05, 0.05, 0.02, 0, ceiling - 0.02, 0, CREAM);
  const y = ceiling - 0.5;
  k.ball(0.17, 0, y, 0, 0xf1e8d2, {}, 3);
  for (let i = -3; i <= 3; i++) {
    const h = i * 0.045;
    k.part(new THREE.TorusGeometry(Math.sqrt(0.172 ** 2 - h * h), 0.0025, 4, 28), [0, y + h, 0], 0xcfc4a8, { rot: [Math.PI / 2, 0, 0] });
  }
}

/** Biplane on threads, nose towards local +x. */
export function modelPlane(k: Kit, ceiling: number) {
  const rot: [number, number, number] = [0.18, 0, 0.1];
  k.part(new THREE.CylinderGeometry(0.034, 0.013, 0.34, 10), [0, 0, 0], RED, { surface: 'satin', rot: [0.18, 0, 0.1 - Math.PI / 2] });
  for (const y of [-0.035, 0.055]) k.box(0.085, 0.008, 0.46, 0.05, y, 0, CREAM, { rot, bevel: 0.003 });
  for (const z of [-0.16, 0.16]) for (const x of [0.03, 0.075]) k.cyl(0.003, 0.003, 0.085, x, -0.03 - z * 0.18, z, WOOD_DARK, {}, 5);
  k.box(0.05, 0.007, 0.16, -0.15, -0.012, 0, CREAM, { rot, bevel: 0.002 }).box(0.055, 0.07, 0.007, -0.152, -0.01, 0, BLUE, { rot, bevel: 0.002 });
  k.ball(0.02, 0.178, 0.018, 0, BRASS, { surface: 'metal' }, 1).box(0.006, 0.18, 0.018, 0.19, -0.07, 0, WOOD, { rot: [0.9, 0, 0.1], bevel: 0.002 });
  const h = ceiling - k.toWorld(0, 0, 0).y + k.floorY;
  for (const z of [-0.1, 0.1]) k.cyl(0.0012, 0.0012, h - 0.05, 0.05, 0.05, z, 0xbcae90, {}, 4);
}

/** Toy castle of painted blocks. */
export function castle(k: Kit) {
  const stone = 0xa9a596;
  k.box(0.24, 0.12, 0.1, 0, 0, 0, stone, { bevel: 0.004 }).box(0.05, 0.075, 0.006, 0, 0, 0.051, WOOD_DARK, { bevel: 0.002 });
  for (let i = 0; i < 6; i++) k.box(0.022, 0.022, 0.1, -0.1 + i * 0.04, 0.12, 0, stone, { bevel: 0.002 });
  for (const [x, h, c] of [[-0.14, 0.2, RED], [0.14, 0.2, BLUE], [0, 0.26, MUSTARD]]) {
    k.cyl(0.038, 0.04, h, x, 0, x ? 0 : -0.03, stone, {}, 12).part(new THREE.ConeGeometry(0.05, 0.085, 12), [x, h + 0.042, x ? 0 : -0.03], c, { surface: 'satin' });
    k.box(0.012, 0.024, 0.006, x, h - 0.05, x ? 0.037 : 0.007, 0x2b2320, { bevel: 0.001 });
  }
}

export function snowGlobe(k: Kit) {
  k.cyl(0.042, 0.05, 0.03, 0, 0, 0, WOOD_DARK, { surface: 'satin' }).cyl(0.045, 0.045, 0.006, 0, 0.03, 0, BRASS, { surface: 'metal' });
  k.ball(0.05, 0, 0.076, 0, 0x7fa3c9, { surface: 'metal' }, 3).ball(0.044, 0, 0.066, 0.012, 0xe9f1ff, { scale: [0.9, 0.5, 0.95] });
  k.part(new THREE.ConeGeometry(0.014, 0.04, 7), [0.006, 0.092, 0.04], PINE);
}

export function piggyBank(k: Kit) {
  k.ball(0.055, 0, 0.065, 0, 0xd98c93, { surface: 'satin', scale: [1.25, 1, 1] }).cyl(0.019, 0.019, 0.02, 0.07, 0.055, 0, 0xc97880, { rot: [0, 0, Math.PI / 2], surface: 'satin' }, 10);
  for (const x of [-0.035, 0.035]) for (const z of [-0.025, 0.025]) k.cyl(0.012, 0.01, 0.025, x, 0, z, 0xc97880, {}, 8);
  for (const z of [-0.025, 0.025]) k.part(new THREE.ConeGeometry(0.013, 0.026, 6), [0.038, 0.12, z], 0xc97880).ball(0.005, 0.063, 0.082, z, 0x170d0d, { surface: 'metal' }, 1);
  k.box(0.03, 0.002, 0.005, 0, 0.119, 0, 0x3a1f22, { bevel: 0.0005 });
}

/** Framed crayon-simple portrait of everyone who must stay asleep. Hangs facing +z. */
export function familyPortrait(k: Kit) {
  k.box(0.44, 0.32, 0.022, 0, 0, 0, WOOD, { surface: 'satin', bevel: 0.008 }).box(0.38, 0.26, 0.006, 0, 0.03, 0.01, 0xcdd6cf, { bevel: 0.002 });
  const person = (x: number, h: number, shirt: number, hair: number) => {
    k.box(h * 0.42, h * 0.55, 0.006, x, 0.035, 0.013, shirt, { bevel: 0.002 });
    k.ball(h * 0.17, x, 0.035 + h * 0.7, 0.014, 0xe0a583, { scale: [1, 1.1, 0.25] }).ball(h * 0.18, x, 0.035 + h * 0.79, 0.0125, hair, { scale: [1.05, 0.8, 0.25] });
  };
  person(-0.12, 0.23, BLUE, 0x3a261a); person(-0.03, 0.21, RED, 0x7a4a2a); person(0.06, 0.165, GREEN, 0x7a4a2a); person(0.125, 0.125, MUSTARD, 0x4a2f1d);
  k.ball(0.022, 0.168, 0.075, 0.014, 0x8a6238, { scale: [1, 1, 0.3] }).box(0.045, 0.035, 0.006, 0.166, 0.034, 0.013, 0x8a6238, { bevel: 0.003 });
}

/** Advent calendar with every door open but the last. Hangs facing +z. */
export function adventCalendar(k: Kit) {
  k.box(0.34, 0.42, 0.012, 0, 0, 0, PINE, { bevel: 0.003 }).box(0.34, 0.035, 0.016, 0, 0.42, 0, 0xdfe8f5, { bevel: 0.007 });
  const rnd = makeRng(24);
  for (let i = 0; i < 25; i++) {
    const x = -0.126 + (i % 5) * 0.063, y = 0.335 - Math.floor(i / 5) * 0.076;
    if (i === 24) { k.box(0.048, 0.054, 0.006, x, y, 0.008, RED, { bevel: 0.002 }).ball(0.005, x + 0.014, y + 0.027, 0.012, BRASS, { surface: 'metal' }, 1); continue; }
    k.box(0.046, 0.052, 0.003, x, y, 0.006, 0x1c2f26, { bevel: 0.001 }).box(0.044, 0.05, 0.003, x - 0.03, y, 0.02, [CREAM, MUSTARD, RED, BLUE][Math.floor(rnd() * 4)], { rot: [0, -1.15 + rnd() * 0.5, 0], bevel: 0.001 });
  }
}

/** Strip of paper with pencil marks for each birthday. Faces +z. */
export function heightChart(k: Kit) {
  k.box(0.1, 1.3, 0.004, 0, 0.3, 0, 0xefe5c8, { bevel: 0.001 });
  for (let i = 0; i < 26; i++) k.box(i % 5 ? 0.018 : 0.036, 0.004, 0.003, -0.05 + (i % 5 ? 0.009 : 0.018), 0.33 + i * 0.049, 0.003, WOOD_DARK, { bevel: 0.001 });
  [0.62, 0.78, 0.91, 1.03, 1.12, 1.2].forEach((y, i) => k.box(0.045, 0.006, 0.003, 0.02, y, 0.003, [RED, BLUE, GREEN][i % 3], { bevel: 0.001, rot: [0, 0, 0.04] }));
}

export function robeOnHook(k: Kit) {
  k.box(0.26, 0.06, 0.016, 0, 1.58, 0, WOOD, { surface: 'satin' });
  for (const x of [-0.08, 0.08]) k.cyl(0.007, 0.007, 0.05, x, 1.575, 0.03, BRASS, { surface: 'metal', rot: [Math.PI / 2, 0, 0] }, 8);
  k.cyl(0.05, 0.125, 0.62, -0.05, 0.94, 0.05, BLUE, { scale: [1, 1, 0.45] }, 9).box(0.055, 0.4, 0.04, -0.155, 1.12, 0.05, BLUE, { rot: [0, 0, -0.14], bevel: 0.018 }).box(0.055, 0.4, 0.04, 0.05, 1.12, 0.05, BLUE, { rot: [0, 0, 0.14], bevel: 0.018 });
  k.box(0.2, 0.025, 0.09, -0.05, 1.23, 0.05, RED, { bevel: 0.01 }).box(0.022, 0.2, 0.015, -0.02, 1.04, 0.1, RED, { bevel: 0.006 });
  k.ball(0.045, 0.085, 1.5, 0.045, RED, { scale: [1, 1.5, 0.6] }).ball(0.022, 0.095, 1.41, 0.05, CREAM, {}, 1);
}

/** Pine wreath with a bow. Hangs facing +z, centred on the origin. */
export function wreath(k: Kit, radius = 0.13) {
  const rnd = makeRng(5);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2, r = radius + (rnd() - 0.5) * 0.035;
    k.part(new THREE.ConeGeometry(0.017, 0.085, 5), [Math.cos(a) * r, Math.sin(a) * r, 0.012 + rnd() * 0.02], i % 3 ? PINE : 0x3f7050, { rot: [(rnd() - 0.5) * 0.7, 0, a + (rnd() - 0.5) * 1.5] });
    if (i % 5 === 0) k.ball(0.011, Math.cos(a) * radius, Math.sin(a) * radius, 0.04, 0xc23a34, { surface: 'satin' }, 1);
  }
  for (const s of [-1, 1]) k.ball(0.035, s * 0.035, -radius, 0.04, RED, { scale: [1, 0.65, 0.4], rot: [0, 0, s * 0.35] }, 1).box(0.02, 0.085, 0.006, s * 0.02, -radius - 0.09, 0.035, RED, { rot: [0, 0, s * 0.2], bevel: 0.002 });
  k.ball(0.014, 0, -radius, 0.055, RED, {}, 1);
}

/** Pine swag between points in the kit's frame, with berries and tiny lights. */
export function pineGarland(k: Kit, pts: [number, number, number][], seed: number) {
  const rnd = makeRng(seed);
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const n = Math.round(curve.getLength() / 0.017);
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt(i / (n - 1)), t = curve.getTangentAt(i / (n - 1));
    const q = new THREE.Vector3((rnd() - 0.5) * 1.6, (rnd() - 0.5) * 1.6, (rnd() - 0.5) * 1.6).add(t.clone().multiplyScalar(0.8)).normalize();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q));
    k.part(new THREE.ConeGeometry(0.014, 0.08, 4), [p.x + q.x * 0.02, p.y + q.y * 0.02, p.z + q.z * 0.02], i % 4 ? PINE : 0x437556, { rot: [e.x, e.y, e.z] });
    if (i % 7 === 3) k.ball(0.009, p.x + q.x * 0.045, p.y - 0.012, p.z + q.z * 0.045, 0xc23a34, { surface: 'satin' }, 1);
  }
}

/** Triangular paper flags strung between two points. */
export function bunting(k: Kit, a: THREE.Vector3, b: THREE.Vector3, n: number) {
  const pts: [number, number, number][] = [];
  const angle = Math.atan2(-(b.z - a.z), b.x - a.x);
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * 0.12;
    pts.push([p.x, p.y, p.z]);
    if (i === n) break;
    const m = a.clone().lerp(b, t + 0.5 / n);
    k.part(new THREE.CylinderGeometry(0.06, 0.06, 0.003, 3), [m.x, m.y - 0.035 - Math.sin((t + 0.5 / n) * Math.PI) * 0.12, m.z], [RED, CREAM, GREEN, MUSTARD, BLUE][i % 5], { rot: [Math.PI / 2, 0, -angle], scale: [0.85, 1, 1.15] });
  }
  k.tube(pts, 0.0025, CREAM);
}

/** Electric candle for a window sill. */
export function sillCandle(k: Kit) {
  k.cyl(0.022, 0.028, 0.012, 0, 0, 0, BRASS, { surface: 'metal' }).cyl(0.0085, 0.0085, 0.11, 0, 0.012, 0, CREAM, { surface: 'satin' }, 10);
  k.ball(0.009, 0, 0.137, 0, 0xffa64a, { surface: 'glow', scale: [0.85, 1.8, 0.85], boost: 3.2 }, 1);
}

/** Cut-paper snowflake on a thread, in the local xy plane. */
export function paperSnowflake(k: Kit, r: number, drop: number) {
  k.cyl(0.0012, 0.0012, drop, 0, 0, 0, 0xcfd8e6, {}, 4);
  for (let i = 0; i < 3; i++) k.box(r * 2, r * 0.17, 0.002, 0, -r * 0.085, 0, 0xf3f6fb, { rot: [0, 0, (i / 3) * Math.PI + 0.2], bevel: 0.0005 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    k.box(r * 0.6, r * 0.12, 0.002, Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66 - r * 0.06, 0, 0xf3f6fb, { rot: [0, 0, a + Math.PI / 2], bevel: 0.0005 });
  }
}

export function wallPlate(k: Kit, kind: 'switch' | 'outlet') {
  k.box(0.07, 0.11, 0.007, 0, 0, 0, CREAM, { surface: 'satin', bevel: 0.003 });
  if (kind === 'switch') k.box(0.012, 0.028, 0.014, 0, 0.036, 0.006, 0xfbf5e6, { surface: 'satin', rot: [0.35, 0, 0], bevel: 0.003 });
  else k.box(0.034, 0.03, 0.028, 0, 0.012, 0.016, 0x1d2b20, { bevel: 0.006 }).box(0.028, 0.024, 0.004, 0, 0.065, 0.003, 0xcfc4aa, { bevel: 0.001 });
}

/** Station, houses and trees in the middle of the railway. */
export function trainVillage(k: Kit) {
  for (const [x, z, r, c] of [[-0.2, 0.05, 0.3, RED], [0.02, -0.12, -0.2, BLUE], [0.23, 0.02, 0.6, MUSTARD]]) {
    k.box(0.1, 0.075, 0.075, x, 0.012, z, CREAM, { rot: [0, r, 0], bevel: 0.004 });
    const roof = new THREE.CylinderGeometry(0.05, 0.05, 0.115, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).rotateY(Math.PI / 2);
    k.part(roof, [x, 0.108, z], c, { rot: [0, r, 0], scale: [1, 0.85, 1] });
    k.box(0.018, 0.02, 0.004, x + Math.sin(r) * 0.038, 0.045, z + Math.cos(r) * 0.038, 0xffb257, { surface: 'glow', rot: [0, r, 0], boost: 1.1, bevel: 0.001 });
  }
  for (const [x, z, s] of [[-0.33, -0.1, 1], [-0.08, 0.17, 0.8], [0.12, 0.16, 1.1], [0.36, -0.1, 0.9], [-0.12, -0.2, 0.9], [0.18, -0.2, 0.75]])
    k.cyl(0.006, 0.006, 0.03, x, 0.012, z, WOOD_DARK, {}, 5).part(new THREE.ConeGeometry(0.035 * s, 0.1 * s, 7), [x, 0.04 + 0.05 * s, z], PINE).ball(0.006, x, 0.045 + 0.1 * s, z, GLOW[0], { surface: 'glow', boost: 1.2 }, 1);
}

/** Things a kid leaves on the floor. */
export function floorClutter(k: Kit) {
  const crayon = (x: number, z: number, r: number, c: number) => k.cyl(0.0055, 0.0055, 0.075, x, -0.03, z, c, { rot: [Math.PI / 2, 0, r] }, 7);
  crayon(1.62, 1.35, 0.4, RED); crayon(1.7, 1.42, 1.7, BLUE); crayon(1.55, 1.48, 2.6, GREEN); crayon(1.76, 1.28, 0.9, MUSTARD);
  k.box(0.21, 0.002, 0.29, 1.5, 0.001, 1.22, 0xf4eeda, { rot: [0, 0.5, 0], bevel: 0.0005 }).box(0.08, 0.001, 0.09, 1.5, 0.003, 1.22, RED, { rot: [0, 0.7, 0], bevel: 0.0003 }).box(0.05, 0.001, 0.05, 1.47, 0.0035, 1.17, MUSTARD, { rot: [0, 0.2, 0], bevel: 0.0003 });
  // One sock, one paper plane, a comic, marbles.
  k.box(0.055, 0.022, 0.13, 3.65, 0, 2.62, CREAM, { rot: [0, 0.6, 0], bevel: 0.01 }).box(0.055, 0.022, 0.085, 3.71, 0, 2.69, CREAM, { rot: [0, 1.7, 0], bevel: 0.01 }).box(0.058, 0.024, 0.025, 3.62, 0, 2.565, RED, { rot: [0, 0.6, 0], bevel: 0.009 });
  for (const s of [-1, 1]) k.part(new THREE.ConeGeometry(0.05, 0.2, 3), [1.3 + s * 0.02, 0.025, 3.55], 0xeef0ea, { rot: [Math.PI / 2, 0, s * 0.12 + 0.5], scale: [0.9, 1, 0.12] });
  k.box(0.17, 0.007, 0.24, 2.95, 0, 1.45, MUSTARD, { rot: [0, 0.35, 0], bevel: 0.002 }).box(0.13, 0.002, 0.09, 2.95, 0.007, 1.4, RED, { rot: [0, 0.35, 0], bevel: 0.0005 });
  [[1.02, 1.52, BLUE], [1.08, 1.46, GREEN], [1.0, 1.4, RED], [3.3, 0.9, MUSTARD]].forEach(([x, z, c]) => k.ball(0.011, x, 0.011, z, c, { surface: 'metal' }, 1));
  // Books stacked beside the bed, the top one left open face down.
  k.box(0.2, 0.03, 0.15, 2.36, 0, 0.72, BLUE, { rot: [0, 0.2, 0] }).box(0.18, 0.026, 0.14, 2.36, 0.03, 0.72, GREEN, { rot: [0, -0.1, 0] });
  for (const s of [-1, 1]) k.box(0.1, 0.012, 0.16, 2.36 + s * 0.045, 0.07, 0.72, RED, { rot: [0, 0, -s * 0.4], bevel: 0.004 });
  k.shade(0.2, 0.08, 0.15, 2.36, 0, 0.72);
}

/** Tumbler of water and a book for the nightstand. */
export function bedsideThings(k: Kit) {
  k.cyl(0.027, 0.023, 0.085, 0.02, 0, 0.11, 0x9fc0d6, { surface: 'metal' }, 14).cyl(0.024, 0.024, 0.002, 0.02, 0.066, 0.11, 0xdcecf7, { surface: 'satin' });
  k.box(0.11, 0.02, 0.15, -0.12, 0, 0.1, 0x7d5a80, { rot: [0, 0.3, 0], bevel: 0.004 }).box(0.012, 0.002, 0.18, -0.1, 0.02, 0.1, MUSTARD, { rot: [0, 0.3, 0], bevel: 0.0005 });
}
