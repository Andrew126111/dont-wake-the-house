import * as THREE from 'three';
import { makeRng } from '../../core/math';
import type { Kit } from '../Kit';

const WOOD = 0x8a5a36, WOOD_DARK = 0x5d3a24, CREAM = 0xe9e0cb, BRASS = 0xc9a04e;
const RED = 0xb5403d, BLUE = 0x46699c, GREEN = 0x4d7a58, MUSTARD = 0xd6a445;

/** Single bed, head at local -z. High enough for a small kid to crawl under. */
export function bed(k: Kit) {
  const w = 1.05, l = 2.0, under = 0.47;
  for (const x of [-w / 2 + 0.035, w / 2 - 0.035]) {
    k.box(0.07, 1.12, 0.07, x, 0, -l / 2 + 0.035, WOOD).ball(0.05, x, 1.16, -l / 2 + 0.035, WOOD, { surface: 'satin' });
    k.box(0.07, 0.86, 0.07, x, 0, l / 2 - 0.035, WOOD).ball(0.045, x, 0.89, l / 2 - 0.035, WOOD, { surface: 'satin' });
    k.box(0.035, 0.13, l - 0.1, x * 1.02, under, 0, WOOD, { surface: 'satin' });
    k.solid(0.08, 0.9, 0.08, x, 0, -l / 2 + 0.035).solid(0.08, 0.9, 0.08, x, 0, l / 2 - 0.035);
  }
  // Head and foot rails with spindles.
  for (const [z, top, n] of [[-l / 2 + 0.035, 1.02, 6], [l / 2 - 0.035, 0.76, 6]] as const) {
    k.box(w - 0.08, 0.08, 0.04, 0, top, z, WOOD, { surface: 'satin', bevel: 0.018 });
    k.box(w - 0.08, 0.09, 0.035, 0, under, z, WOOD, { surface: 'satin' });
    for (let i = 0; i < n; i++) k.cyl(0.013, 0.013, top - under - 0.08, -w / 2 + 0.16 + (i * (w - 0.32)) / (n - 1), under + 0.08, z, WOOD, {}, 8);
  }
  k.box(w - 0.1, 0.03, l - 0.1, 0, under + 0.03, 0, WOOD_DARK);
  k.box(w - 0.09, 0.19, l - 0.12, 0, under + 0.05, 0, CREAM, { bevel: 0.05 });
  k.solid(w, 0.36, l, 0, under, 0);
  k.solid(w, 0.5, 0.08, 0, 0.62, -l / 2 + 0.035).solid(w, 0.24, 0.08, 0, 0.62, l / 2 - 0.035);

  // Pillow, dented where a head was a minute ago.
  const pillow = new THREE.SphereGeometry(1, 20, 14);
  const pp = pillow.getAttribute('position');
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
    const sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55;
    const dent = y > 0 ? 0.42 * Math.exp(-(x * x + z * z) * 3.2) : 0;
    pp.setXYZ(i, sq(x) * 0.33, y * 0.085 * (1 - dent) * (1.25 - 0.45 * (x * x + z * z)), sq(z) * 0.2);
  }
  pillow.computeVertexNormals();
  k.part(pillow, [0, 0.765, -0.7], 0xf2ecdf, { rot: [0.14, 0.05, 0] });

  // Patchwork quilt: puffy squares that follow the mattress and hang over the sides.
  const rnd = makeRng(7);
  const colors = [RED, CREAM, BLUE, MUSTARD, GREEN, 0xc97b5b];
  const cols = 8, rows = 9, s = 0.166;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      if (i <= 2 && j <= 1) continue; // thrown back on the side you climbed out of
      const across = (i - (cols - 1) / 2) * s, z = -0.42 + j * s;
      const over = Math.abs(across) - (w / 2 - 0.045);
      const c = colors[(i * 2 + j * 3 + Math.floor(rnd() * 2)) % colors.length];
      const lump = 0.012 * Math.sin(i * 1.3 + j * 0.8) + 0.03 * Math.exp(-((across - 0.1) ** 2) * 14) * Math.sin((j / rows) * 3.1);
      if (over <= 0.02) k.box(s, 0.05, s, across, 0.7 + lump, z, c, { bevel: 0.022, rot: [(rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.06] });
      else k.box(0.05, s + 0.02, s, Math.sign(across) * (w / 2 + 0.018), 0.575 + (rnd() - 0.5) * 0.015, z, c, { bevel: 0.022, rot: [0, 0, Math.sign(across) * 0.07] });
    }
  for (let i = 0; i < 3; i++) k.box(0.17, 0.045, 0.2, -0.38 + i * 0.165, 0.745, -0.05 + i * 0.012, 0xddd4be, { bevel: 0.02, rot: [0.22, 0.1, 0.03] });
}

export function nightstand(k: Kit) {
  k.box(0.46, 0.035, 0.4, 0, 0.55, 0, WOOD, { surface: 'satin' });
  k.box(0.42, 0.4, 0.36, 0, 0.15, 0, WOOD);
  for (const x of [-0.18, 0.18]) for (const z of [-0.15, 0.15]) k.cyl(0.02, 0.014, 0.15, x, 0, z, WOOD_DARK, {}, 8);
  for (const y of [0.175, 0.365]) {
    k.box(0.37, 0.165, 0.016, 0, y, 0.184, 0x9a6a42, { surface: 'satin' });
    k.ball(0.015, 0, y + 0.085, 0.203, BRASS, { surface: 'metal' }, 1);
  }
  k.solid(0.46, 0.58, 0.4, 0, 0, 0);
}

/** Glowing toadstool night light. Returns where its real light belongs. */
export function mushroomLamp(k: Kit) {
  const cap = new THREE.SphereGeometry(0.085, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  k.cyl(0.024, 0.036, 0.1, 0, 0, 0, 0xffd9a0, { surface: 'glow', boost: 1.1 });
  k.part(cap, [0, 0.085, 0], 0xff7a30, { surface: 'glow', scale: [1, 0.8, 1], boost: 1.7 });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = i === 0 ? 0 : 0.045 + (i % 2) * 0.022;
    k.ball(0.012, Math.cos(a) * r, 0.085 + 0.068 * Math.sqrt(1 - (r / 0.085) ** 2), Math.sin(a) * r, 0xffe7bb, { surface: 'glow', boost: 2.2, scale: [1, 0.5, 1] }, 1);
  }
  return k.toWorld(0, 0.2, 0);
}

/** Twin-bell clock stopped at two o'clock. */
export function alarmClock(k: Kit) {
  k.part(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 20), [0, 0.07, 0], RED, { surface: 'satin', rot: [Math.PI / 2, 0, 0] });
  k.part(new THREE.CylinderGeometry(0.044, 0.044, 0.004, 20), [0, 0.07, 0.021], 0xdff0c8, { surface: 'glow', rot: [Math.PI / 2, 0, 0], boost: 0.35 });
  k.box(0.004, 0.034, 0.003, 0, 0.07, 0.024, 0x141414, { bevel: 0.001 });
  k.box(0.005, 0.023, 0.003, 0.0095, 0.0645, 0.024, 0x141414, { bevel: 0.001, rot: [0, 0, -Math.PI / 3] });
  for (const x of [-0.026, 0.026]) {
    k.ball(0.021, x, 0.128, 0, BRASS, { surface: 'metal', scale: [1, 0.8, 1] });
    k.cyl(0.004, 0.005, 0.03, x * 1.2, 0, 0, BRASS, { surface: 'metal' }, 6);
  }
}

/** Desk with drawers on the right and open knee space. */
export function desk(k: Kit) {
  const w = 1.2, d = 0.55, h = 0.68;
  k.box(w, 0.035, d, 0, h, 0, WOOD, { surface: 'satin' });
  k.box(0.38, 0.52, d - 0.06, w / 2 - 0.22, 0.14, 0, 0x7f9db0);
  k.box(w - 0.44, 0.12, 0.02, -0.18, h - 0.12, -d / 2 + 0.05, WOOD);
  for (const y of [0.16, 0.33, 0.5]) {
    k.box(0.34, 0.15, 0.016, w / 2 - 0.22, y, d / 2 - 0.022, 0x95b2c4, { surface: 'satin' });
    k.ball(0.013, w / 2 - 0.22, y + 0.075, d / 2 - 0.004, BRASS, { surface: 'metal' }, 1);
  }
  for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) {
    k.box(0.045, h, 0.045, -w / 2 + 0.05, 0, z, WOOD_DARK);
    k.solid(0.05, h, 0.05, -w / 2 + 0.05, 0, z);
    k.box(0.04, 0.14, 0.04, w / 2 - 0.05, 0, z, WOOD_DARK).box(0.04, 0.14, 0.04, w / 2 - 0.39, 0, z, WOOD_DARK);
  }
  k.solid(w, 0.05, d, 0, h - 0.015, 0).solid(0.39, h, d, w / 2 - 0.215, 0, 0);
}

export function chair(k: Kit) {
  k.box(0.36, 0.03, 0.34, 0, 0.38, 0, RED, { surface: 'satin' });
  for (const x of [-0.15, 0.15]) {
    k.box(0.032, 0.38, 0.032, x, 0, -0.14, WOOD_DARK).box(0.032, 0.8, 0.032, x, 0, 0.15, WOOD_DARK);
  }
  for (const y of [0.52, 0.64, 0.74]) k.box(0.3, 0.05, 0.018, 0, y, 0.15, RED, { surface: 'satin' });
  k.solid(0.36, 0.41, 0.34, 0, 0, 0).solid(0.36, 0.4, 0.05, 0, 0.4, 0.15);
}

/** Globe, pencils, books and a letter that has been rewritten a few times. */
export function deskClutter(k: Kit) {
  k.cyl(0.05, 0.065, 0.02, -0.42, 0, -0.1, WOOD_DARK).cyl(0.008, 0.008, 0.07, -0.42, 0.02, -0.1, BRASS, { surface: 'metal' }, 8);
  k.ball(0.095, -0.42, 0.18, -0.1, 0x4c86b5, { surface: 'satin' }, 3);
  const rnd = makeRng(3);
  for (let i = 0; i < 9; i++) {
    const u = rnd() * 6.28, v = (rnd() - 0.5) * 1.8, r = 0.077;
    k.ball(0.03, -0.42 + Math.cos(u) * Math.cos(v) * r, 0.18 + Math.sin(v) * r, -0.1 + Math.sin(u) * Math.cos(v) * r, 0x6f9a5d, { scale: [1, 0.8 + rnd() * 0.5, 1] }, 1);
  }
  k.part(new THREE.TorusGeometry(0.108, 0.006, 6, 24, Math.PI * 1.1), [-0.42, 0.18, -0.1], BRASS, { surface: 'metal', rot: [0, 0.4, -1.9] });
  k.cyl(0.036, 0.032, 0.09, 0.1, 0, -0.17, MUSTARD, { surface: 'satin' });
  [RED, BLUE, GREEN, 0xe2c04b].forEach((c, i) => k.cyl(0.0045, 0.0045, 0.15, 0.085 + i * 0.011, 0.012, -0.18 + (i % 2) * 0.02, c, { rot: [0.12 * (i - 1.5), 0, 0.14 * (1.5 - i)] }, 6));
  k.box(0.2, 0.03, 0.15, 0.42, 0, -0.12, BLUE).box(0.18, 0.028, 0.14, 0.43, 0.031, -0.12, RED, { rot: [0, 0.2, 0] }).box(0.16, 0.024, 0.12, 0.42, 0.06, -0.115, GREEN, { rot: [0, -0.15, 0] });
  k.box(0.15, 0.002, 0.21, -0.14, 0.001, 0.06, 0xf4eeda, { rot: [0, 0.18, 0] });
  for (let i = 0; i < 7; i++) k.box(0.1 - (i % 3) * 0.018, 0.0012, 0.004, -0.148 + i * 0.0032, 0.0032, -0.012 + i * 0.022, 0x5a5a72, { rot: [0, 0.18, 0], bevel: 0.0003 });
  k.cyl(0.005, 0.005, 0.13, 0.0, 0.0, 0.08, RED, { rot: [Math.PI / 2, 0, 0.6] }, 6);
  for (const [x, z] of [[0.17, 0.12], [0.25, 0.02]]) k.ball(0.026, x, 0.022, z, 0xeee6d0, {}, 1);
}

/** Tall wardrobe; doors face local +z. */
export function wardrobe(k: Kit) {
  const w = 1.1, d = 0.55, h = 1.92, body = 0x6c8794, door = 0x86a3b0;
  k.box(w, h - 0.1, d, 0, 0.08, 0, body);
  k.box(w + 0.06, 0.07, d + 0.05, 0, h - 0.04, 0, body, { surface: 'satin', bevel: 0.025 });
  k.box(w + 0.03, 0.09, d + 0.02, 0, 0, 0, body);
  for (const s of [-1, 1]) {
    k.box(w / 2 - 0.035, h - 0.24, 0.024, s * (w / 4 - 0.004), 0.14, d / 2 + 0.006, door, { surface: 'satin' });
    for (const [y, ph] of [[0.24, 0.6], [0.94, 0.8]]) {
      k.box(w / 2 - 0.17, ph, 0.012, s * (w / 4), y, d / 2 + 0.02, body, { bevel: 0.005 });
      k.box(w / 2 - 0.22, ph - 0.05, 0.012, s * (w / 4), y + 0.025, d / 2 + 0.025, door, { bevel: 0.005 });
    }
    k.ball(0.019, s * 0.05, 0.98, d / 2 + 0.036, BRASS, { surface: 'metal' });
  }
  // Boxes on top.
  k.box(0.42, 0.2, 0.34, -0.26, h + 0.03, 0, 0xb08a5c, { rot: [0, 0.1, 0] }).box(0.44, 0.03, 0.36, -0.26, h + 0.21, 0, 0xc29c6b, { rot: [0, 0.1, 0] });
  k.box(0.3, 0.13, 0.28, 0.27, h + 0.03, 0.02, RED, { rot: [0, -0.2, 0] });
  k.solid(w + 0.03, h, d + 0.03, 0, 0, 0);
}

export function bookshelf(k: Kit) {
  const w = 1.15, d = 0.27, h = 1.35;
  k.box(w, h, 0.02, 0, 0, -d / 2 + 0.01, WOOD_DARK);
  for (const x of [-w / 2 + 0.015, w / 2 - 0.015]) k.box(0.03, h, d, x, 0, 0, WOOD, { surface: 'satin' });
  const shelves = [0.06, 0.48, 0.9];
  for (const y of [...shelves, h - 0.03]) k.box(w, 0.03, d, 0, y, 0, WOOD, { surface: 'satin' });
  k.box(w - 0.04, 0.06, 0.02, 0, 0, d / 2 - 0.03, WOOD_DARK);
  const rnd = makeRng(21);
  const colors = [RED, BLUE, GREEN, MUSTARD, CREAM, 0x7d5a80, 0xc97b5b, 0x3f5c6b];
  shelves.forEach((y, row) => {
    let x = -w / 2 + 0.05;
    const stop = row === 1 ? 0.08 : row === 2 ? 0.28 : w / 2 - 0.1;
    while (x < stop) {
      const bw = 0.022 + rnd() * 0.034, bh = 0.2 + rnd() * 0.13;
      const c = colors[Math.floor(rnd() * colors.length)];
      const lean = rnd() < 0.1 ? 0.13 : 0;
      k.box(bw, bh, 0.16 + rnd() * 0.03, x + bw / 2 + lean * 0.12, y + 0.03, -0.005, c, { bevel: 0.004, rot: [0, 0, -lean] });
      if (rnd() < 0.45) k.box(bw * 0.7, 0.012, 0.004, x + bw / 2, y + 0.03 + bh * 0.72, 0.09, 0xe8cf8c, { bevel: 0.001 });
      x += bw + 0.003 + lean * 0.35;
    }
  });
  // Toy robot, sailing boat, jar of marbles.
  k.box(0.1, 0.12, 0.07, 0.24, 0.57, 0, 0x8fa3a8, { surface: 'metal' }).box(0.075, 0.065, 0.06, 0.24, 0.7, 0, 0xa9bcc0, { surface: 'metal' });
  for (const s of [-1, 1]) {
    k.ball(0.009, 0.24 + s * 0.018, 0.735, 0.032, 0xffc34d, { surface: 'glow', boost: 0.9 }, 1);
    k.box(0.024, 0.1, 0.03, 0.24 + s * 0.066, 0.58, 0, RED).box(0.032, 0.06, 0.045, 0.24 + s * 0.027, 0.51, 0, 0x54666b);
  }
  k.box(0.2, 0.035, 0.06, 0.43, 0.51, 0.02, RED, { bevel: 0.016 }).cyl(0.004, 0.004, 0.22, 0.43, 0.54, 0.02, WOOD_DARK, {}, 6);
  k.part(new THREE.ConeGeometry(0.075, 0.18, 3, 1), [0.46, 0.65, 0.02], CREAM, { scale: [0.8, 1, 0.08] });
  k.cyl(0.05, 0.05, 0.1, 0.42, 0.93, 0, 0x93b9c9, { surface: 'satin' }).cyl(0.053, 0.053, 0.018, 0.42, 1.03, 0, RED);
  k.solid(w, h, d, 0, 0, 0);
}

export function dresser(k: Kit) {
  const w = 0.92, d = 0.42, h = 0.8;
  k.box(w, 0.035, d, 0, h - 0.035, 0, WOOD, { surface: 'satin' });
  k.box(w - 0.05, h - 0.13, d - 0.04, 0, 0.1, 0, CREAM);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.025, 0.017, 0.1, x * (w / 2 - 0.07), 0, z * (d / 2 - 0.06), WOOD, {}, 8);
  for (const y of [0.125, 0.34, 0.555])
    for (const x of y > 0.5 ? [-0.21, 0.21] : [0]) {
      const dw = y > 0.5 ? 0.4 : 0.82;
      k.box(dw, 0.19, 0.018, x, y, d / 2 - 0.014, 0xf3ecd9, { surface: 'satin' });
      for (const kx of dw > 0.5 ? [-0.22, 0.22] : [0]) k.ball(0.016, x + kx, y + 0.095, d / 2 + 0.006, BRASS, { surface: 'metal' }, 1);
    }
  k.solid(w, h, d, 0, 0, 0);
}

/** Table-top Christmas tree. */
export function miniTree(k: Kit) {
  k.cyl(0.06, 0.045, 0.08, 0, 0, 0, RED, { surface: 'satin' }).cyl(0.012, 0.014, 0.08, 0, 0.06, 0, WOOD_DARK, {}, 7);
  const rnd = makeRng(9);
  for (let i = 0; i < 5; i++) {
    const r = 0.15 - i * 0.026, y = 0.17 + i * 0.075;
    k.part(new THREE.ConeGeometry(r, 0.13, 9, 1).toNonIndexed(), [0, y, 0], 0x2f5c42, { rot: [0, i * 0.7, 0] });
    for (let j = 0; j < 5 - i; j++) {
      const a = j * (6.28 / (5 - i)) + i * 1.1;
      const c = [0xffb257, 0xff5a3c, 0x7fd38a, 0x79a8ff][Math.floor(rnd() * 4)];
      k.ball(0.0095, Math.cos(a) * r * 0.87, y - 0.045, Math.sin(a) * r * 0.87, c, { surface: 'glow', boost: 1.8 }, 1);
    }
  }
  k.part(new THREE.OctahedronGeometry(0.026), [0, 0.57, 0], 0xffd879, { surface: 'glow', boost: 2 });
}

/** Low toy chest that doubles as a window seat. */
export function toyChest(k: Kit) {
  const w = 1.4, d = 0.42;
  k.box(w, 0.32, d, 0, 0.03, 0, CREAM).box(w + 0.03, 0.035, d + 0.03, 0, 0.35, 0, WOOD, { surface: 'satin' });
  for (const x of [-0.35, 0.35]) k.box(0.58, 0.2, 0.012, x, 0.09, d / 2, 0xd8cdb2);
  k.box(w - 0.04, 0.06, d - 0.04, 0, 0.385, 0, BLUE, { bevel: 0.028 });
  k.box(0.32, 0.28, 0.11, -0.48, 0.43, -0.1, MUSTARD, { bevel: 0.05, rot: [-0.28, 0.2, 0.06] }).box(0.28, 0.26, 0.1, 0.5, 0.43, -0.09, RED, { bevel: 0.05, rot: [-0.3, -0.25, -0.05] });
  k.solid(w, 0.44, d, 0, 0, 0);
}

export function teddy(k: Kit) {
  const fur = 0xa8743f, pale = 0xdcb98a;
  k.ball(0.1, 0, 0.1, 0, fur, { scale: [1, 1.1, 0.9] }).ball(0.068, 0, 0.1, 0.045, pale, { scale: [0.9, 1, 0.7] }).ball(0.08, 0, 0.25, 0.01, fur);
  k.ball(0.033, 0, 0.235, 0.078, pale).ball(0.011, 0, 0.247, 0.108, 0x2a1a12, { surface: 'satin' }, 1);
  for (const s of [-1, 1]) {
    k.ball(0.03, s * 0.06, 0.315, 0, fur).ball(0.009, s * 0.03, 0.272, 0.079, 0x120c08, { surface: 'metal' }, 1);
    k.ball(0.04, s * 0.105, 0.14, 0.03, fur, { scale: [0.8, 1.6, 0.8], rot: [0.5, 0, s * 0.6] }).ball(0.045, s * 0.07, 0.035, 0.1, fur, { scale: [0.9, 0.85, 1.6], rot: [0, s * 0.3, 0] });
  }
  k.box(0.13, 0.025, 0.09, 0, 0.175, 0.012, RED, { bevel: 0.012 }).box(0.035, 0.1, 0.012, 0.04, 0.085, 0.095, RED, { rot: [0.1, 0, 0.12] });
}

/** Telescope on a tripod, pointed at local -z. */
export function telescope(k: Kit) {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    k.tube([[0, 0.8, 0], [Math.cos(a) * 0.13, 0.4, Math.sin(a) * 0.13], [Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26]], 0.013, WOOD_DARK, {}, false, 4);
  }
  k.ball(0.035, 0, 0.82, 0, BRASS, { surface: 'metal' });
  const tilt: [number, number, number] = [-Math.PI / 2 + 0.52, 0, 0];
  const along = (t: number): [number, number, number] => [0, 0.88 + Math.sin(0.52) * t, -Math.cos(0.52) * t];
  k.part(new THREE.CylinderGeometry(0.042, 0.038, 0.52, 16), along(0.08), CREAM, { surface: 'satin', rot: tilt });
  k.part(new THREE.CylinderGeometry(0.052, 0.052, 0.09, 16), along(0.36), RED, { surface: 'satin', rot: tilt });
  k.part(new THREE.CylinderGeometry(0.022, 0.026, 0.12, 12), along(-0.23), 0x2c2f36, { surface: 'metal', rot: tilt });
  k.solid(0.34, 1.15, 0.34, 0, 0, 0);
}

export function rug(k: Kit, radius: number) {
  const rings = [BLUE, CREAM, RED, CREAM, 0x6a8ab4, CREAM, MUSTARD];
  rings.forEach((c, i) => {
    const r = radius * (1 - i * 0.138);
    k.part(new THREE.CylinderGeometry(r, r + 0.004, 0.012, 48), [0, 0.004 + i * 0.0014, 0], c, { scale: [1.2, 1, 1] });
  });
}

/** Wooden railway laid out on the rug. */
export function trainSet(k: Kit) {
  const rx = 0.66, rz = 0.44, n = 26;
  for (const off of [-0.026, 0.026]) {
    const pts = Array.from({ length: n }, (_, i): [number, number, number] => {
      const a = (i / n) * Math.PI * 2;
      return [Math.cos(a) * (rx + off), 0.027, Math.sin(a) * (rz + off)];
    });
    k.tube(pts, 0.0055, 0xb98a55, { surface: 'satin' }, true, 72);
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    k.box(0.095, 0.01, 0.022, Math.cos(a) * rx, 0.015, Math.sin(a) * rz, WOOD_DARK, { rot: [0, Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz), 0], bevel: 0.003 });
  }
  const car = (a: number) => ({ x: Math.cos(a) * rx, z: Math.sin(a) * rz, r: Math.atan2(rx * Math.sin(a), rz * Math.cos(a)) + Math.PI / 2 });
  [0.5, 0.78, 1.06].forEach((a, i) => {
    const { x, z, r } = car(a);
    const place = (lx: number, ly: number, lz: number): [number, number, number] => [x + Math.cos(r) * lx + Math.sin(r) * lz, ly, z - Math.sin(r) * lx + Math.cos(r) * lz];
    k.box(0.13, 0.035, 0.065, ...place(0, 0.045, 0), [GREEN, RED, BLUE][i], { rot: [0, r, 0], surface: 'satin' });
    if (i === 0) {
      k.box(0.05, 0.06, 0.06, ...place(-0.035, 0.08, 0), GREEN, { rot: [0, r, 0], surface: 'satin' }).box(0.062, 0.01, 0.07, ...place(-0.035, 0.14, 0), RED, { rot: [0, r, 0] });
      k.cyl(0.02, 0.014, 0.05, ...place(0.04, 0.08, 0), 0x2c2f36, {}, 10);
    } else k.box(0.1, 0.03, 0.05, ...place(0, 0.08, 0), i === 1 ? MUSTARD : WOOD, { rot: [0, r, 0], bevel: 0.012 });
    for (const lx of [-0.042, 0.042]) for (const lz of [-0.034, 0.034]) {
      const [wx, , wz] = place(lx, 0, lz);
      k.part(new THREE.CylinderGeometry(0.017, 0.017, 0.01, 12), [wx, 0.047, wz], 0x2a1c14, { rot: [Math.PI / 2, 0, r] });
    }
  });
}

export function blocks(k: Kit) {
  const s = 0.062;
  k.box(s, s, s, 0, 0, 0, RED, { rot: [0, 0.3, 0] }).box(s, s, s, 0.075, 0, 0.012, BLUE, { rot: [0, -0.1, 0] }).box(s, s, s, 0.036, s, 0.005, MUSTARD, { rot: [0, 0.5, 0] });
  k.box(s, s, s, 0.2, 0, 0.12, GREEN, { rot: [0, 0.8, 0] }).box(s, s, s, -0.13, 0, 0.09, CREAM, { rot: [0, 1.1, 0] });
  k.shade(0.17, 0.12, 0.09, 0.035, 0, 0);
}

export function slippers(k: Kit) {
  for (const [x, z, r] of [[-0.07, 0, 0.12], [0.08, 0.05, -0.28]]) {
    k.box(0.08, 0.022, 0.19, x, 0, z, WOOD_DARK, { rot: [0, r, 0], bevel: 0.01 });
    k.ball(0.052, x - Math.sin(r) * 0.045, 0.028, z - 0.045, RED, { rot: [0, r, 0], scale: [0.8, 0.72, 1.05] });
    k.ball(0.019, x - Math.sin(r) * 0.06, 0.068, z - 0.06, CREAM, {}, 1);
  }
  k.shade(0.24, 0.04, 0.2, 0, 0, 0.02);
}

/** Stocking, hanging from its top edge at local origin and facing +z. */
export function stocking(k: Kit) {
  k.box(0.11, 0.055, 0.05, 0, -0.05, 0, CREAM, { bevel: 0.022 }).box(0.09, 0.2, 0.036, 0, -0.23, 0, RED, { bevel: 0.017 });
  k.box(0.15, 0.08, 0.036, 0.034, -0.29, 0, RED, { bevel: 0.018, rot: [0, 0, -0.12] }).box(0.05, 0.075, 0.039, 0.09, -0.296, 0, CREAM, { bevel: 0.018, rot: [0, 0, -0.12] });
}

/** Crayon drawing taped to a wall that faces +z. */
export function drawing(k: Kit, kind: 'house' | 'tree' | 'santa', tilt: number) {
  const p = (w: number, h: number, x: number, y: number, c: number, rot = 0) => k.box(w, h, 0.003, x, y, 0.004, c, { rot: [0, 0, tilt + rot], bevel: 0.001 });
  k.box(0.24, 0.3, 0.004, 0, 0, 0, 0xf4eeda, { rot: [0, 0, tilt], bevel: 0.001 });
  k.box(0.07, 0.022, 0.004, 0, 0.288, 0.002, 0xd8cf9e, { rot: [0, 0, tilt + 0.1], bevel: 0.001 });
  if (kind === 'house') p(0.12, 0.09, 0, 0.06, RED), p(0.1, 0.1, 0, 0.115, 0x6d4a34, Math.PI / 4), p(0.028, 0.045, 0, 0.06, MUSTARD), p(0.2, 0.012, 0, 0.046, GREEN);
  if (kind === 'tree') for (let i = 0; i < 4; i++) p(0.15 - i * 0.035, 0.034, 0, 0.075 + i * 0.038, i % 2 ? 0x5d9468 : GREEN);
  if (kind === 'santa') {
    // Drawn far too tall, with no face.
    const ink = 0x23222f;
    k.part(new THREE.CircleGeometry(0.052, 14), [-0.045, 0.165, 0.004], 0x5a4030);
    p(0.066, 0.16, 0, 0.035, ink), p(0.022, 0.03, -0.018, 0.02, ink), p(0.022, 0.03, 0.018, 0.02, ink);
    k.part(new THREE.CircleGeometry(0.026, 12), [0, 0.216, 0.0058], ink);
    k.part(new THREE.ConeGeometry(0.026, 0.05, 3).scale(1, 1, 0.05), [0.004, 0.255, 0.006], 0x8d2b2b, { rot: [0, 0, -0.25] });
    p(0.012, 0.1, 0.045, 0.09, ink, 0.35);
  }
}
