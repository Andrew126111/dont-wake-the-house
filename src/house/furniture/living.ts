import * as THREE from 'three';
import { makeRng } from '../../core/math';
import { StringLights } from '../../fx/StringLights';
import type { Kit } from '../Kit';
import { C, spot } from './common';
import { stocking } from './bedroom';
import { pineGarland } from './bedroomDetails';

const HALF = Math.PI / 2;

/** Brick fireplace with a mantel; faces +z with its back to the wall. */
export function fireplace(k: Kit) {
  const w = 1.7, d = 0.46, open = 0.9, oh = 0.78, rnd = makeRng(61);
  const brick = (x0: number, x1: number, y0: number, y1: number, z: number) => {
    const rows = Math.round((y1 - y0) / 0.075);
    for (let j = 0; j < rows; j++) {
      let x = x0 - (j % 2) * 0.1;
      while (x < x1) {
        const a = Math.max(x, x0), b = Math.min(x + 0.2, x1);
        if (b - a > 0.03) k.box(b - a - 0.008, 0.066, 0.03, (a + b) / 2, y0 + j * 0.075, z, new THREE.Color(0x8d4a3a).offsetHSL((rnd() - 0.5) * 0.02, 0, (rnd() - 0.5) * 0.08).getHex(), { bevel: 0.006 });
        x += 0.2;
      }
    }
  };
  for (const s of [-1, 1]) k.box((w - open) / 2, 1.12, d, s * (w / 2 - (w - open) / 4), 0, 0, 0x4a3a34, { bevel: 0.004 });
  k.box(open, 1.12 - oh, d, 0, oh, 0, 0x4a3a34, { bevel: 0.004 }).box(open, oh, 0.05, 0, 0, -d / 2 + 0.03, 0x15100e).box(open, 0.05, d, 0, 0, 0, 0x2a211d);
  brick(-w / 2, -open / 2, 0, 1.12, d / 2 + 0.01);
  brick(open / 2, w / 2, 0, 1.12, d / 2 + 0.01);
  brick(-open / 2, open / 2, oh + 0.01, 1.12, d / 2 + 0.01);
  // Chimney breast, mantel and hearth stone.
  k.box(w - 0.2, 1.42, d - 0.1, 0, 1.2, -0.05, 0x8a4a45, { bevel: 0.006 }).box(w + 0.2, 0.08, d + 0.18, 0, 1.13, 0.05, C.dark, { surface: 'satin', bevel: 0.018 }).box(w + 0.1, 0.05, d + 0.1, 0, 1.08, 0.03, C.wood, { surface: 'satin' });
  k.box(w + 0.1, 0.05, 0.46, 0, 0, d / 2 + 0.23, 0x6b6660, { surface: 'satin', bevel: 0.014 });
  // Grate, logs and a few embers.
  for (let i = 0; i < 6; i++) k.box(0.02, 0.1, 0.24, -0.25 + i * 0.1, 0.05, 0, C.iron, { surface: 'metal' });
  for (let i = 0; i < 3; i++) k.cyl(0.05, 0.055, 0.6, -0.02 + i * 0.03, -0.1 + i * 0.045, -0.06 + i * 0.06, 0x2a1a12, { rot: [0, (i - 1) * 0.2, HALF] }, 9);
  for (let i = 0; i < 26; i++) k.ball(0.011 + rnd() * 0.013, (rnd() - 0.5) * 0.52, 0.09 + rnd() * 0.05, (rnd() - 0.5) * 0.2, rnd() < 0.6 ? 0xff5a1a : 0xff9a3a, { surface: 'glow', boost: 0.9 + rnd() * 1.4 }, 1);
  for (const [x, h] of [[0.98, 0.62], [1.03, 0.55]]) k.cyl(0.007, 0.007, h, x, 0.04, 0.24, C.iron, { surface: 'metal' }, 6).ball(0.02, x, h + 0.05, 0.24, C.brass, { surface: 'metal' }, 1);
  k.cyl(0.09, 0.1, 0.02, 1.0, 0, 0.24, C.iron, { surface: 'metal' });
  // Mantel: garland, candles, clock and the stockings.
  pineGarland(k.sub(0, 0, 0), [[-0.92, 1.22, 0.3], [-0.5, 1.12, 0.33], [0, 1.2, 0.33], [0.5, 1.12, 0.33], [0.92, 1.22, 0.3]], 8);
  for (const x of [-0.75, -0.62, 0.66, 0.78]) k.cyl(0.022, 0.022, 0.1 + Math.abs(x) * 0.08, x, 1.21, 0.02, C.cream, {}, 10);
  for (let i = 0; i < 5; i++) stocking(k.sub(-0.62 + i * 0.31, 1.08, d / 2 + 0.07));
  k.box(0.24, 0.2, 0.09, 0, 1.21, 0, C.dark, { surface: 'satin', bevel: 0.03 }).part(new THREE.CylinderGeometry(0.07, 0.07, 0.01, 20), [0, 1.31, 0.047], C.white, { rot: [HALF, 0, 0] });
  k.solid(w, 1.2, d + 0.06, 0, 0, 0).solid(w - 0.2, 1.4, d - 0.1, 0, 1.2, -0.05);
  const light = k.light(0, 0.32, 0.32, 0xff6a2a, 1.7, 4.6);
  light.flicker = (t) => 0.75 + 0.14 * Math.sin(t * 3.1) + 0.08 * Math.sin(t * 7.7 + 1) + 0.06 * Math.sin(t * 13.3);
  return light;
}

/** The big tree. Its lights drive one room light and can be put out bulb by bulb. */
export function christmasTree(k: Kit) {
  const rnd = makeRng(12), H = 2.25;
  k.cyl(0.05, 0.07, 0.4, 0, 0.1, 0, C.dark, {}, 9).cyl(0.2, 0.24, 0.16, 0, 0, 0, C.red, { surface: 'satin' }, 18);
  k.cyl(0.62, 0.66, 0.015, 0, 0.002, 0, 0x8c2f33, {}, 28).cyl(0.56, 0.6, 0.017, 0, 0.003, 0, C.cream, {}, 28);
  const radius = (y: number) => 0.8 * (1 - (y - 0.35) / (H - 0.3));
  for (let l = 0; l < 9; l++) {
    const y = 0.42 + l * 0.2, r = radius(y), n = Math.max(6, Math.round(r * 24));
    k.part(new THREE.ConeGeometry(r * 0.82, 0.36, 11), [0, y + 0.1, 0], 0x1f4531, { rot: [0, l, 0] });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + l * 0.6, rr = r * (0.8 + rnd() * 0.14);
      // Boughs that droop outwards.
      const c = new THREE.Color(0x2c5f43).offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.06).getHex();
      const geo = new THREE.ConeGeometry(0.085, r * 0.5 + 0.12, 5).rotateX(HALF + 0.32).translate(0, 0, rr * 0.7).rotateY(a);
      k.part(geo, [0, y, 0], c);
    }
  }
  for (let i = 0; i < 44; i++) {
    const y = 0.42 + rnd() ** 1.3 * 1.55, a = rnd() * 6.28, r = radius(y) * 0.97;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    k.ball(0.028 + rnd() * 0.012, x, y - 0.06, z, [C.red, C.brass, 0x8fb0cf, C.cream, 0x6b8f5f][i % 5], { surface: 'metal' }, 2).cyl(0.007, 0.007, 0.012, x, y - 0.034, z, C.brass, { surface: 'metal' }, 6);
  }
  for (let i = 0; i < 7; i++) {
    const y = 0.6 + i * 0.2, a = i * 2.1, r = radius(y);
    k.tube([[Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * r, y - 0.07, Math.sin(a) * r], [Math.cos(a) * r + 0.02, y - 0.075, Math.sin(a) * r + 0.02]], 0.006, i % 2 ? C.red : C.white, { surface: 'satin' }, false, 8);
  }
  const house = k.room.house, base = k.toWorld(0, 0, 0);
  const path: THREE.Vector3[] = [];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90, y = 0.36 + t * 1.75, a = t * Math.PI * 2 * 6.5;
    path.push(new THREE.Vector3(base.x + Math.cos(a) * radius(y) * 0.98, base.y + y, base.z + Math.sin(a) * radius(y) * 0.98));
  }
  const lights = new StringLights(path, 130, false, 0.013);
  k.room.group.add(lights.object);
  const glow = k.light(0.35, 1.0, 0.35, 0xffa050, 3.1, 7.5);
  const star = k.bulb(glow, new THREE.OctahedronGeometry(0.075).scale(1, 1.35, 0.55), 0, H + 0.1, 0, 0xffd879, 2.4);
  star.name = 'tree-star';
  house.updaters.push((time) => {
    lights.update(time, glow.level);
    glow.power = Math.max(0, lights.level) * (0.97 + 0.03 * Math.sin(time * 9));
  });
  k.solid(0.95, 2.0, 0.95, 0, 0, 0);
  house.marks.set('tree', base);
  return { glow, lights };
}

export function piano(k: Kit) {
  const w = 1.45, wood = 0x3a231a;
  k.box(w, 1.18, 0.34, 0, 0, -0.12, wood, { surface: 'satin' }).box(w + 0.05, 0.04, 0.4, 0, 1.18, -0.11, wood, { surface: 'satin', bevel: 0.012 }).box(w, 0.09, 0.3, 0, 0.6, 0.16, wood, { surface: 'satin' });
  for (const s of [-1, 1]) k.box(0.07, 0.62, 0.07, s * (w / 2 - 0.05), 0, 0.27, wood, { surface: 'satin' }).box(0.08, 0.14, 0.3, s * (w / 2 - 0.04), 0.69, 0.16, wood, { surface: 'satin' });
  for (let i = 0; i < 44; i++) {
    const x = -w / 2 + 0.1 + i * 0.0286;
    k.box(0.0265, 0.018, 0.14, x, 0.69, 0.22, C.white, { surface: 'satin', bevel: 0 });
    if (![2, 6].includes(i % 7)) k.box(0.014, 0.014, 0.085, x + 0.0143, 0.706, 0.19, 0x15120f, { surface: 'satin', bevel: 0 });
  }
  k.box(0.42, 0.28, 0.02, 0, 0.8, 0.07, wood, { rot: [-0.25, 0, 0] });
  for (const s of [-1, 1]) k.box(0.19, 0.25, 0.004, s * 0.1, 0.83, 0.087, 0xf4eeda, { rot: [-0.25, 0, 0], bevel: 0 });
  for (let i = 0; i < 10; i++) k.box(0.15, 0.002, 0.002, i % 2 ? 0.1 : -0.1, 0.87 + Math.floor(i / 2) * 0.035, 0.088 - Math.floor(i / 2) * 0.009, C.iron, { bevel: 0 });
  k.solid(w, 1.2, 0.36, 0, 0, -0.11).solid(w, 0.72, 0.32, 0, 0, 0.16);
  // Stool.
  k.box(0.6, 0.06, 0.3, 0, 0.42, 0.72, C.red, { bevel: 0.025 });
  for (const x of [-0.25, 0.25]) for (const z of [0.61, 0.83]) k.box(0.035, 0.42, 0.035, x, 0, z, wood);
  k.solid(0.6, 0.48, 0.3, 0, 0, 0.72);
}

/** Knee-high nutcracker, staring. */
export function nutcracker(k: Kit, coat: number) {
  k.box(0.2, 0.07, 0.16, 0, 0, 0, C.dark);
  for (const s of [-1, 1]) {
    k.cyl(0.034, 0.038, 0.24, s * 0.042, 0.07, 0, C.white, { surface: 'satin' }, 10).box(0.06, 0.09, 0.09, s * 0.042, 0.07, 0.01, C.iron, { surface: 'satin' });
    k.cyl(0.024, 0.022, 0.22, s * 0.108, 0.33, 0, coat, { rot: [0, 0, s * 0.08] }, 9).ball(0.028, s * 0.12, 0.32, 0, C.white, {}, 1).box(0.07, 0.02, 0.09, s * 0.088, 0.55, 0, C.brass, { surface: 'metal' });
  }
  k.cyl(0.08, 0.085, 0.25, 0, 0.31, 0, coat, { surface: 'satin' }, 14).box(0.16, 0.022, 0.15, 0, 0.36, 0, C.iron);
  for (let i = 0; i < 4; i++) k.ball(0.009, 0, 0.41 + i * 0.038, 0.082, C.brass, { surface: 'metal' }, 1);
  k.cyl(0.058, 0.06, 0.13, 0, 0.56, 0, 0xe0b090, { surface: 'satin' }, 14).box(0.05, 0.034, 0.02, 0, 0.572, 0.054, C.white).box(0.056, 0.003, 0.022, 0, 0.588, 0.054, C.iron, { bevel: 0 });
  for (const s of [-1, 1]) k.ball(0.012, s * 0.023, 0.64, 0.054, C.white, {}, 1).ball(0.006, s * 0.023, 0.64, 0.064, 0x101010, { surface: 'metal' }, 1).box(0.035, 0.012, 0.012, s * 0.018, 0.612, 0.062, C.iron, { rot: [0, 0, s * 0.3] });
  k.ball(0.052, 0, 0.585, -0.03, C.white, {}, 1).cyl(0.062, 0.066, 0.14, 0, 0.69, 0, C.iron, { surface: 'satin' }, 14).box(0.05, 0.05, 0.01, 0, 0.72, 0.063, C.brass, { surface: 'metal' });
  k.solid(0.22, 0.8, 0.18, 0, 0, 0);
}

/** Plate of cookies, a glass of milk and a carrot, left out for a visitor. */
export function santaSnack(k: Kit) {
  k.cyl(0.11, 0.08, 0.012, 0, 0, 0, C.white, { surface: 'satin' }, 22).cyl(0.034, 0.03, 0.11, 0.18, 0, -0.04, 0xf3f1ea, { surface: 'satin' }, 14);
  k.part(new THREE.ConeGeometry(0.018, 0.14, 8), [0.02, 0.022, 0.15], 0xd9772f, { rot: [0, 0.3, HALF] });
  k.box(0.13, 0.002, 0.09, -0.2, 0, 0.05, 0xf4eeda, { rot: [0, 0.25, 0], bevel: 0 });
  for (let i = 0; i < 4; i++) k.box(0.09, 0.0012, 0.004, -0.2 + i * 0.004, 0.002, 0.025 + i * 0.016, C.red, { rot: [0, 0.25, 0], bevel: 0 });
}

export function dogBed(k: Kit) {
  k.part(new THREE.TorusGeometry(0.36, 0.1, 8, 26), [0, 0.09, 0], 0x6a7a86, { rot: [HALF, 0, 0], scale: [1.15, 0.95, 1] }).cyl(0.38, 0.38, 0.06, 0, 0.01, 0, 0xc9bda2, { scale: [1.15, 1, 0.95] }, 24);
}

export function grandfatherClock(k: Kit) {
  const wood = 0x4d2b1c;
  k.box(0.5, 0.36, 0.32, 0, 0, 0, wood, { surface: 'satin', bevel: 0.015 }).box(0.38, 1.0, 0.25, 0, 0.36, 0, wood, { surface: 'satin' }).box(0.48, 0.52, 0.3, 0, 1.36, 0, wood, { surface: 'satin', bevel: 0.015 });
  k.box(0.54, 0.05, 0.35, 0, 1.87, 0, wood, { surface: 'satin', bevel: 0.015 });
  for (const s of [-1, 1]) k.ball(0.035, s * 0.22, 1.95, 0.1, C.brass, { surface: 'metal' }).part(new THREE.TorusGeometry(0.11, 0.025, 6, 12, Math.PI * 0.8), [s * 0.12, 1.93, 0.1], wood, { surface: 'satin', rot: [0, 0, s > 0 ? 0 : 0.6] });
  k.box(0.26, 0.84, 0.01, 0, 0.44, 0.126, 0x17100c, { surface: 'satin', bevel: 0 });
  k.part(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 28), [0, 1.62, 0.152], C.brass, { surface: 'metal', rot: [HALF, 0, 0] }).part(new THREE.CylinderGeometry(0.15, 0.15, 0.014, 28), [0, 1.62, 0.154], 0xf0ead6, { rot: [HALF, 0, 0] });
  for (let i = 0; i < 12; i++) k.box(0.007, 0.025, 0.003, Math.sin((i / 6) * Math.PI) * 0.125, 1.62 + Math.cos((i / 6) * Math.PI) * 0.125 - 0.0125, 0.163, C.iron, { rot: [0, 0, -(i / 6) * Math.PI], bevel: 0 });
  const hand = (len: number, w: number) => {
    const g = k.prop(0, 1.62, 0.168, (p) => p.box(w, len, 0.003, 0, -0.015, 0, 0x15120f, { bevel: 0 }));
    g.rotation.order = 'YXZ';
    return g;
  };
  k.room.house.clockHands.push({ hour: hand(0.09, 0.011), minute: hand(0.13, 0.007) });
  k.room.house.marks.set('clock', k.toWorld(0, 1.5, 0.1));
  const pendulum = k.prop(0, 1.24, 0.137, (p) => p.box(0.012, 0.56, 0.004, 0, -0.56, 0, C.brass, { surface: 'metal', bevel: 0 }).part(new THREE.CylinderGeometry(0.065, 0.065, 0.012, 22), [0, -0.58, 0], C.brass, { surface: 'metal', rot: [HALF, 0, 0] }));
  pendulum.rotation.order = 'YXZ';
  k.room.house.updaters.push((t) => { pendulum.rotation.z = Math.sin(t * Math.PI) * 0.09; });
  k.solid(0.52, 1.95, 0.33, 0, 0, 0);
  k.room.house.marks.set('clock', k.toWorld(0, 1.6, 0.1));
}

/** Presents that are only scenery, stacked at the back. The ones you can open are placed separately. */
export function giftPile(k: Kit, seed: number, n: number, r0: number, r1: number, a0: number, a1: number) {
  const rnd = makeRng(seed);
  for (let i = 0; i < n; i++) {
    const a = a0 + ((i + rnd() * 0.6) / n) * (a1 - a0), r = r0 + rnd() * (r1 - r0);
    gift(k.sub(Math.cos(a) * r, 0.012, Math.sin(a) * r, rnd() * 3), 0.16 + rnd() * 0.14, 0.09 + rnd() * 0.14, 0.14 + rnd() * 0.12, [C.red, C.pine, C.blue, C.cream, C.mustard][i % 5], [C.brass, C.cream, C.red][i % 3]);
  }
}

export function gift(k: Kit, w: number, h: number, d: number, paper: number, ribbon: number) {
  k.box(w, h, d, 0, 0, 0, paper, { surface: 'satin', bevel: 0.006 });
  k.box(0.024, h + 0.004, d + 0.004, 0, 0, 0, ribbon, { surface: 'satin', bevel: 0 }).box(w + 0.004, h + 0.004, 0.024, 0, 0, 0, ribbon, { surface: 'satin', bevel: 0 });
  for (const s of [-1, 1]) k.part(new THREE.TorusGeometry(0.026, 0.008, 5, 10), [s * 0.026, h + 0.012, 0], ribbon, { surface: 'satin', rot: [0.9, 0, s * 0.5], scale: [1, 0.7, 1] });
  k.ball(0.012, 0, h + 0.01, 0, ribbon, { surface: 'satin' }, 1);
}

export function coatRack(k: Kit) {
  k.box(1.3, 0.1, 0.02, 0, 1.45, 0, C.wood, { surface: 'satin' });
  [-0.52, -0.28, -0.02, 0.24, 0.5].forEach((x, i) => {
    k.cyl(0.008, 0.008, 0.07, x, 1.46, 0.04, C.brass, { surface: 'metal', rot: [HALF, 0, 0] }, 7);
    const c = [0x3d4a5a, C.red, 0x6a5a44, C.mustard, 0x4a5f4a][i], len = [0.85, 0.7, 0.8, 0.5, 0.45][i];
    k.cyl(0.05, 0.15, len, x, 1.46 - len, 0.09, c, { scale: [1, 1, 0.5] }, 9);
    for (const s of [-1, 1]) k.box(0.06, len * 0.62, 0.05, x + s * 0.11, 1.4 - len * 0.62, 0.09, c, { bevel: 0.02, rot: [0, 0, s * 0.13] });
  });
  k.box(0.09, 0.05, 0.04, -0.02, 1.32, 0.15, C.cream, { bevel: 0.015 });
  spot(k, 'coat-pocket', 0.02, 1.0, 0.16);
}

/** Boots and shoes in a row. */
export function shoes(k: Kit, pairs: number) {
  for (let i = 0; i < pairs * 2; i++) {
    const c = [0x4a3326, C.iron, C.red, 0x3d4a5a][Math.floor(i / 2) % 4], s = 1 - Math.floor(i / 2) * 0.12, x = i * 0.12 + Math.floor(i / 2) * 0.05;
    k.box(0.085 * s, 0.07 * s, 0.26 * s, x, 0, 0, c, { bevel: 0.028 }).box(0.085 * s, 0.17 * s, 0.1 * s, x, 0.03, -0.075 * s, c, { bevel: 0.025 });
  }
}
