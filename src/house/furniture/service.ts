import * as THREE from 'three';
import { makeRng } from '../../core/math';
import type { Kit } from '../Kit';
import { C, carcass, cupboard, drawer, jars } from './common';

const HALF = Math.PI / 2;

/* ---------- Bathroom ---------- */

export function bathtub(k: Kit) {
  const w = 1.62, d = 0.72, h = 0.52;
  k.box(w, 0.1, d, 0, 0.1, 0, C.white, { surface: 'satin', bevel: 0.04 });
  for (const s of [-1, 1]) k.box(0.08, h - 0.1, d, s * (w / 2 - 0.04), 0.1, 0, C.white, { surface: 'satin', bevel: 0.035 }).box(w, h - 0.1, 0.08, 0, 0.1, s * (d / 2 - 0.04), C.white, { surface: 'satin', bevel: 0.035 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.ball(0.05, x * (w / 2 - 0.12), 0.06, z * (d / 2 - 0.1), C.brass, { surface: 'metal' }, 1);
  k.tube([[-w / 2 + 0.06, 0.5, 0], [-w / 2 + 0.06, 0.72, 0], [-w / 2 + 0.16, 0.76, 0], [-w / 2 + 0.22, 0.7, 0]], 0.016, C.steel, { surface: 'metal' }, false, 14);
  for (const s of [-1, 1]) k.cyl(0.024, 0.024, 0.03, -w / 2 + 0.06, 0.52, s * 0.1, C.steel, { surface: 'metal' }, 8);
  k.box(0.3, 0.02, d + 0.04, 0.25, h, 0, C.wood, { surface: 'satin' });
  jars(k, 0.14, 0.36, h + 0.02, 0.2, 5, 0.8);
  k.solid(w, h, d, 0, 0, 0);
}

export function toilet(k: Kit) {
  k.cyl(0.11, 0.15, 0.36, 0, 0, 0.05, C.white, { surface: 'satin', scale: [1, 1, 1.25] }, 16).cyl(0.2, 0.15, 0.07, 0, 0.33, 0.08, C.white, { surface: 'satin', scale: [0.95, 1, 1.25] }, 20);
  k.cyl(0.2, 0.2, 0.025, 0, 0.4, 0.08, C.wood, { surface: 'satin', scale: [0.97, 1, 1.25] }, 20).box(0.42, 0.34, 0.18, 0, 0.42, -0.24, C.white, { surface: 'satin', bevel: 0.03 }).box(0.45, 0.03, 0.2, 0, 0.76, -0.24, C.white, { surface: 'satin' });
  k.cyl(0.012, 0.012, 0.06, 0.16, 0.66, -0.14, C.steel, { surface: 'metal', rot: [0, 0, HALF] }, 7);
  k.solid(0.42, 0.78, 0.62, 0, 0, -0.03);
}

export function vanity(k: Kit, slot: string) {
  const w = 0.84, d = 0.46;
  cupboard(k, 'bathroom cabinet', w, 0.66, d - 0.04, 0, 0.08, 0, 0x7c9a96, 0x93b0ab, { slot, shelves: [0.3] });
  k.box(w - 0.04, 0.08, d - 0.1, 0, 0, 0, 0x5d7773).box(w + 0.03, 0.04, d + 0.03, 0, 0.74, 0, C.white, { surface: 'satin', bevel: 0.012 });
  k.part(new THREE.SphereGeometry(0.17, 20, 8, 0, Math.PI * 2, HALF, HALF).scale(1.1, 0.35, 0.85), [0, 0.79, 0.02], 0xdfe3e0, { surface: 'satin' }).part(new THREE.TorusGeometry(0.17, 0.014, 6, 24).scale(1.1, 0.85, 1), [0, 0.79, 0.02], C.white, { surface: 'satin', rot: [HALF, 0, 0] });
  k.tube([[0, 0.78, -0.17], [0, 0.92, -0.17], [0, 0.95, -0.1], [0, 0.9, -0.05]], 0.013, C.steel, { surface: 'metal' }, false, 12);
  // Mirror, toothbrushes, soap.
  k.box(0.62, 0.78, 0.025, 0, 1.12, -d / 2 + 0.02, C.wood, { surface: 'satin' }).box(0.54, 0.7, 0.006, 0, 1.16, -d / 2 + 0.034, 0x5b7489, { surface: 'metal', bevel: 0 });
  k.cyl(0.032, 0.028, 0.09, -0.29, 0.78, -0.1, 0x93b9c9, { surface: 'satin' }, 12);
  [C.red, C.blue, C.mustard, 0xc97b9b].forEach((c, i) => k.box(0.007, 0.15, 0.005, -0.3 + i * 0.008, 0.79, -0.1 + (i % 2) * 0.012, c, { rot: [0.15, 0, 0.2 * (1.5 - i)] }));
  k.box(0.09, 0.03, 0.055, 0.29, 0.785, 0.02, 0xe7b9b2, { bevel: 0.014 });
  k.solid(w, 0.8, d, 0, 0, 0);
}

export function towelShelf(k: Kit) {
  for (const y of [1.2, 1.5]) k.box(0.62, 0.02, 0.24, 0, y, 0.12, C.wood, { surface: 'satin' });
  [[-0.17, 1.22, C.cream], [-0.17, 1.27, 0x8fb5ae], [0.16, 1.22, 0xe7b9b2], [0.16, 1.27, C.cream]].forEach(([x, y, c]) => k.box(0.26, 0.05, 0.2, x, y, 0.12, c, { bevel: 0.02 }));
  jars(k, -0.26, 0.24, 1.52, 0.12, 71, 0.9);
  k.cyl(0.011, 0.011, 0.6, 0, 0.72, 0.08, C.steel, { surface: 'metal', rot: [0, 0, HALF] }, 8).box(0.4, 0.55, 0.03, 0, 0.5, 0.085, 0x8fb5ae, { bevel: 0.012 }).box(0.4, 0.04, 0.032, 0, 0.56, 0.086, C.cream, { bevel: 0.01 });
}

/* ---------- Kitchen ---------- */

const CAB = 0x8fa38a, CABF = 0xa5b89f, TOP = 0x6d4a34;

/** Run of base cabinets: one entry per 0.6 m unit. */
export function counter(k: Kit, units: { kind: 'doors' | 'drawers' | 'sink' | 'gap'; slot?: string; label?: string }[], unit = 0.6) {
  const d = 0.58, h = 0.86, total = units.length * unit;
  units.forEach((u, i) => {
    const x = -total / 2 + (i + 0.5) * unit;
    if (u.kind === 'gap') return;
    if (u.kind === 'drawers') {
      k.box(unit - 0.01, h - 0.12, d - 0.03, x, 0.08, -0.01, CAB);
      [0.1, 0.34, 0.58].forEach((y, j) => drawer(k, u.label ?? 'kitchen drawer', unit - 0.05, 0.21, d - 0.08, x, y, d / 2 - 0.022, CABF, j === 2 ? u.slot : undefined));
    } else cupboard(k, u.label ?? 'cupboard', unit - 0.01, h - 0.12, d - 0.04, x, 0.08, -0.01, CAB, CABF, { doors: 1, slot: u.slot, shelves: [0.36], hinge: i % 2 ? 1 : -1 });
    k.box(unit, 0.08, d - 0.08, x, 0, -0.02, C.dark);
  });
  k.box(total + 0.02, 0.04, d + 0.04, 0, h - 0.04, 0.01, TOP, { surface: 'satin', bevel: 0.01 });
  k.solid(total, h, d, 0, 0, 0);
}

export function sinkTop(k: Kit) {
  k.box(0.52, 0.02, 0.4, 0, 0.855, 0.02, C.steel, { surface: 'metal' }).box(0.44, 0.006, 0.32, 0, 0.873, 0.02, 0x4a5054, { surface: 'metal', bevel: 0 });
  k.tube([[0, 0.87, -0.2], [0, 1.1, -0.2], [0, 1.16, -0.12], [0, 1.08, -0.04]], 0.013, C.steel, { surface: 'metal' }, false, 14);
  for (const s of [-1, 1]) k.cyl(0.02, 0.02, 0.04, s * 0.09, 0.87, -0.2, C.steel, { surface: 'metal' }, 8);
  // Draining rack.
  for (let i = 0; i < 4; i++) k.part(new THREE.CylinderGeometry(0.1, 0.1, 0.008, 20), [0.42 + i * 0.035, 0.97, 0], C.white, { surface: 'satin', rot: [0, 0, HALF - 0.12] });
  k.box(0.22, 0.02, 0.3, 0.46, 0.86, 0, C.iron, { surface: 'metal' });
}

export function wallCupboards(k: Kit, n: number, slot?: string) {
  for (let i = 0; i < n; i++) cupboard(k, 'cupboard', 0.58, 0.62, 0.3, (i - (n - 1) / 2) * 0.6, 1.42, 0.02, CAB, CABF, { doors: 1, slot: i === 0 ? slot : undefined, shelves: [0.3], hinge: i % 2 ? 1 : -1 });
}

export function stove(k: Kit) {
  k.box(0.6, 0.84, 0.58, 0, 0.02, 0, 0xd9d4c6, { surface: 'satin' }).box(0.6, 0.02, 0.6, 0, 0.86, 0, C.iron, { surface: 'satin' }).box(0.6, 0.2, 0.05, 0, 0.88, -0.27, 0xd9d4c6, { surface: 'satin' });
  k.box(0.46, 0.32, 0.01, 0, 0.3, 0.292, 0x1a1c1f, { surface: 'metal' }).cyl(0.01, 0.01, 0.46, 0, 0.46, 0.32, C.steel, { surface: 'metal', rot: [0, 0, HALF] }, 8);
  for (const x of [-0.14, 0.14]) for (const z of [-0.12, 0.14]) k.part(new THREE.TorusGeometry(0.075, 0.009, 5, 18), [x, 0.886, z], 0x15161a, { surface: 'metal', rot: [HALF, 0, 0] });
  for (let i = 0; i < 5; i++) k.cyl(0.018, 0.018, 0.02, -0.2 + i * 0.1, 0.76, 0.295, C.iron, { rot: [HALF, 0, 0] }, 10);
  k.box(0.13, 0.045, 0.004, 0, 0.98, -0.243, 0x0a0c0a, { bevel: 0 }).box(0.08, 0.02, 0.002, 0, 0.992, -0.24, 0x6dff9a, { surface: 'glow', boost: 0.7, bevel: 0 });
  // Kettle and a pan.
  k.ball(0.09, -0.14, 0.965, -0.1, C.red, { surface: 'satin', scale: [1, 0.85, 1] }).part(new THREE.TorusGeometry(0.065, 0.009, 5, 14, Math.PI), [-0.14, 1.02, -0.1], C.iron, {}).cyl(0.01, 0.02, 0.09, -0.24, 0.96, -0.1, C.red, { surface: 'satin', rot: [0, 0, 0.9] }, 8);
  k.cyl(0.11, 0.09, 0.05, 0.14, 0.895, 0.14, C.iron, { surface: 'metal' }, 18).box(0.018, 0.012, 0.18, 0.14, 0.925, 0.32, C.iron, { surface: 'metal' });
  k.solid(0.6, 0.9, 0.58, 0, 0, 0);
}

/** Fridge whose light floods the kitchen while it is open. */
export function fridge(k: Kit) {
  const w = 0.68, h = 1.72, d = 0.64, color = 0xcfd9d2;
  carcass(k, w, h - 0.02, d - 0.05, 0, 0.02, -0.03, color, [0.4, 0.8, 1.2]);
  k.box(w - 0.06, h - 0.1, 0.01, 0, 0.06, -d / 2 + 0.05, 0xe8f0f0, { bevel: 0 });
  // Food.
  jars(k, -0.26, 0.2, 0.44, 0.05, 15); jars(k, -0.24, 0.1, 0.84, 0.08, 16);
  k.box(0.2, 0.12, 0.2, 0.18, 0.84, 0, C.cream).ball(0.11, 0, 1.33, 0, 0xb36a35, { scale: [1.25, 0.8, 1] }).cyl(0.17, 0.17, 0.015, 0, 1.225, 0, C.white, { surface: 'satin' }, 20);
  const light = k.light(0, 1.2, 0.24, 0xe6f2ff, 5.5, 6.5).startOff();
  const g = k.prop(w / 2, 0.03, d / 2 - 0.055, (p) => {
    p.box(w, h - 0.04, 0.06, -w / 2, 0, 0.03, color, { surface: 'satin', bevel: 0.02 }).box(w - 0.08, h - 0.14, 0.02, -w / 2, 0.05, -0.008, 0xeef2ee);
    p.box(0.025, 0.42, 0.04, -w + 0.06, 0.8, 0.075, C.steel, { surface: 'metal' });
    // Magnets, a shopping list and a drawing.
    p.box(0.16, 0.21, 0.002, -0.24, 1.15, 0.062, 0xf4eeda, { rot: [0, 0, 0.05], bevel: 0 }).box(0.07, 0.08, 0.002, -0.24, 1.2, 0.064, C.pine, { rot: [0, 0, 0.8], bevel: 0 });
    p.box(0.1, 0.16, 0.002, -0.46, 1.25, 0.062, 0xfbf3b0, { rot: [0, 0, -0.04], bevel: 0 });
    [[-0.24, 1.35, C.red], [-0.46, 1.4, C.blue], [-0.15, 0.95, C.mustard], [-0.33, 0.9, C.green]].forEach(([x, y, c]) => p.cyl(0.013, 0.013, 0.008, x, y, 0.066, c, { surface: 'satin', rot: [HALF, 0, 0] }, 8));
    for (let i = 0; i < 3; i++) p.box(0.5, 0.05, 0.08, -w / 2, 0.25 + i * 0.4, -0.05, 0xdfe8e6);
  });
  const yaw = g.rotation.y;
  k.fixture('fridge', 'fridge', k.toWorld(0, 1.05, d / 2 + 0.05), (t) => {
    g.rotation.y = yaw + t * 1.8;
    light.on = t > 0.02;
    light.power = Math.min(1, t * 2.2);
  });
  k.solid(w, h, d, 0, 0, 0);
  k.room.house.marks.set('fridge', k.toWorld(0, 1, 0.4));
}

export function island(k: Kit) {
  k.box(1.24, 0.8, 0.6, 0, 0.06, 0, 0xb9604e).box(1.2, 0.06, 0.54, 0, 0, 0, C.dark).box(1.36, 0.05, 0.74, 0, 0.86, 0, C.pale, { surface: 'satin', bevel: 0.012 });
  for (const s of [-1, 1]) for (const x of [-0.4, 0, 0.4]) k.box(0.36, 0.62, 0.012, x, 0.14, s * 0.3, 0xc77563, { bevel: 0.005 });
  k.cyl(0.2, 0.12, 0.09, -0.34, 0.91, 0, 0x93b9c9, { surface: 'satin' }, 20);
  for (let i = 0; i < 6; i++) k.ball(0.044, -0.34 + Math.cos(i * 1.05) * 0.09 * (i ? 1 : 0), 0.99 + (i ? 0 : 0.035), Math.sin(i * 1.05) * 0.09 * (i ? 1 : 0), [0xd9772f, C.red, 0xd9a02f][i % 3], { surface: 'satin' });
  // Rolling pin, flour and cutters from yesterday's baking.
  k.box(0.42, 0.018, 0.3, 0.34, 0.91, -0.08, C.wood, { surface: 'satin' }).cyl(0.026, 0.026, 0.26, 0.34, 0.83, -0.08, C.pale, { surface: 'satin', rot: [0, 0.3, HALF] }, 12);
  for (let i = 0; i < 14; i++) k.ball(0.012, 0.34 + Math.sin(i * 7) * 0.18, 0.929, -0.08 + Math.cos(i * 4) * 0.11, C.white, { scale: [1.5, 0.2, 1.2] }, 1);
  k.solid(1.36, 0.91, 0.74, 0, 0, 0);
}

/** Hanging pots over a kitchen island. */
export function potRack(k: Kit, ceiling: number) {
  k.box(1.1, 0.03, 0.05, 0, ceiling - 0.62, 0, C.iron, { surface: 'metal' });
  for (const x of [-0.5, 0.5]) k.cyl(0.006, 0.006, 0.6, x, ceiling - 0.6, 0, C.iron, {}, 6);
  [0.09, 0.07, 0.11, 0.08, 0.06].forEach((r, i) => {
    const x = -0.42 + i * 0.21, y = ceiling - 0.9;
    k.cyl(0.004, 0.004, 0.2, x, y + 0.09, 0, C.iron, {}, 5).box(0.016, 0.16, 0.008, x, y - 0.03, 0, C.iron, { surface: 'metal' });
    k.part(new THREE.CylinderGeometry(r, r * 0.85, 0.06, 16), [x, y - 0.03 - r, 0.01], i % 2 ? 0xb06a3c : C.steel, { surface: 'metal', rot: [HALF, 0, 0] });
  });
}

/* ---------- Laundry ---------- */

export function washer(k: Kit, dryer: boolean, slot?: string) {
  const w = 0.64, h = 0.88, d = 0.6, c = 0xdfe3e2;
  k.box(w, h, d, 0, 0.02, 0, c, { surface: 'satin', bevel: 0.02 }).box(w - 0.04, 0.1, 0.01, 0, 0.77, d / 2 + 0.003, 0xb9c2c4, { surface: 'satin' });
  for (let i = 0; i < 3; i++) k.cyl(0.024, 0.024, 0.02, -0.2 + i * 0.09, 0.81, d / 2 + 0.016, C.steel, { surface: 'metal', rot: [HALF, 0, 0] }, 12);
  k.box(0.016, 0.01, 0.004, 0.22, 0.815, d / 2 + 0.01, dryer ? 0xff7a3a : 0x6dff9a, { surface: 'glow', boost: 1.2, bevel: 0 });
  k.part(new THREE.CircleGeometry(0.17, 24), [0, 0.43, d / 2 + 0.004], 0x14181b);
  for (let i = 0; i < 5; i++) k.ball(0.055, Math.sin(i * 2) * 0.09, 0.36 + (i % 3) * 0.03, d / 2 - 0.01, [C.red, C.cream, C.blue][i % 3], { scale: [1, 0.7, 0.3] }, 1);
  const g = k.prop(-0.2, 0.43, d / 2 + 0.012, (p) => p.part(new THREE.TorusGeometry(0.19, 0.025, 8, 28), [0.2, 0, 0], C.steel, { surface: 'metal' }).part(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 24), [0.2, 0, 0], 0x33434c, { surface: 'metal', rot: [HALF, 0, 0] }).box(0.03, 0.09, 0.03, 0.39, -0.045, 0.02, C.steel, { surface: 'metal' }));
  const yaw = g.rotation.y;
  const f = k.fixture('cupboard', dryer ? 'dryer' : 'washer', k.toWorld(0, 0.43, d / 2 + 0.05), (t) => { g.rotation.y = yaw - t * 1.9; });
  if (slot) {
    const inside = new THREE.Object3D();
    inside.position.copy(k.toWorld(0, 0.34, d / 2 + 0.02));
    k.room.group.add(inside);
    f.slot = inside;
    k.room.house.spots.push({ id: slot, parent: inside, pos: new THREE.Vector3(), fixture: f });
  }
  k.solid(w, h, d, 0, 0, 0);
}

/** Old furnace that mutters to itself in the corner. */
export function furnace(k: Kit) {
  k.box(0.85, 1.55, 0.75, 0, 0.06, 0, 0x4a5358, { surface: 'metal', bevel: 0.03 }).box(0.95, 0.06, 0.85, 0, 0, 0, C.iron);
  k.box(0.46, 0.4, 0.03, 0, 0.3, 0.385, 0x2c3236, { surface: 'metal' }).box(0.3, 0.16, 0.006, 0, 0.42, 0.402, 0x100806, { bevel: 0 });
  for (let i = 0; i < 6; i++) k.box(0.3, 0.012, 0.012, 0, 0.43 + i * 0.026, 0.406, C.iron, { surface: 'metal', bevel: 0 });
  k.cyl(0.05, 0.05, 0.02, 0.24, 1.2, 0.385, C.white, { rot: [HALF, 0, 0] }, 16).box(0.004, 0.036, 0.004, 0.24, 1.2, 0.4, C.red, { rot: [0, 0, 0.6], bevel: 0 });
  for (const [x, r] of [[-0.2, 0.11], [0.2, 0.08]]) k.cyl(r, r, 1.1, x, 1.6, -0.1, 0x7a858a, { surface: 'metal' }, 14).part(new THREE.TorusGeometry(r + 0.004, 0.012, 5, 16), [x, 1.9, -0.1], 0x5c666b, { surface: 'metal', rot: [HALF, 0, 0] });
  k.tube([[-0.42, 1.0, 0], [-0.7, 1.0, 0], [-0.75, 1.3, 0], [-0.75, 2.5, 0]], 0.03, 0xa0643c, { surface: 'metal' }, false, 24);
  k.solid(0.9, 1.65, 0.8, 0, 0, 0);
  const light = k.light(0, 0.5, 0.6, 0xff5a1e, 0.9, 3.4);
  const mouth = k.bulb(light, new THREE.PlaneGeometry(0.29, 0.15), 0, 0.5, 0.4035, 0xff5a1e, 1.5);
  mouth.name = 'furnace-mouth';
  k.room.house.marks.set('furnace', k.toWorld(0, 0.8, 0));
  return light;
}

export function ironingBoard(k: Kit) {
  k.box(1.15, 0.03, 0.34, 0, 0.8, 0, 0x93b0ab, { bevel: 0.014 });
  for (const s of [-1, 1]) k.cyl(0.012, 0.012, 1.0, 0, 0.3 - 0.0, s * 0.1, C.steel, { surface: 'metal', rot: [0, 0, s * 0.72] }, 7);
  k.box(0.11, 0.05, 0.22, 0.35, 0.83, 0, C.steel, { surface: 'metal', bevel: 0.02 }).part(new THREE.TorusGeometry(0.05, 0.012, 5, 12, Math.PI), [0.35, 0.88, 0], C.iron, { rot: [0, HALF, 0] });
  k.solid(1.1, 0.12, 0.32, 0, 0.72, 0).solid(0.5, 0.7, 0.24, 0, 0, 0);
}

/** Stack of boxes and forgotten things. */
export function clutterBoxes(k: Kit, seed: number, n: number) {
  const rnd = makeRng(seed);
  let y = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.2 + rnd() * 0.14, w = 0.46 - i * 0.05;
    k.box(w, h, w * 0.8, (rnd() - 0.5) * 0.05, y, 0, new THREE.Color(0xa9824f).offsetHSL(0, 0, (rnd() - 0.5) * 0.08).getHex(), { rot: [0, (rnd() - 0.5) * 0.3, 0] });
    k.box(w * 0.98, 0.003, 0.05, 0, y + h, 0, 0xcdb68a, { bevel: 0 });
    y += h;
  }
  k.solid(0.48, y, 0.4, 0, 0, 0);
}
