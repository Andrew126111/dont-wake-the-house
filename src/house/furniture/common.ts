import * as THREE from 'three';
import { makeRng } from '../../core/math';
import type { Kit } from '../Kit';
import type { RoomLight } from '../lights';

export const C = {
  wood: 0x8a5a36, dark: 0x5d3a24, pale: 0xb88a5a, cream: 0xe9e0cb, brass: 0xc9a04e, iron: 0x2c2f36,
  red: 0xb5403d, blue: 0x46699c, green: 0x4d7a58, mustard: 0xd6a445, pine: 0x2f5c42, white: 0xefece2, steel: 0xaeb6ba,
};
export const BOOKS = [C.red, C.blue, C.green, C.mustard, C.cream, 0x7d5a80, 0xc97b5b, 0x3f5c6b, 0x33383f];
const HALF = Math.PI / 2;

/** Marks a place where an item could be hidden, optionally inside a fixture. */
export function spot(k: Kit, id: string, x: number, y: number, z: number) {
  const parent = new THREE.Object3D();
  k.room.group.add(parent);
  k.room.house.spots.push({ id, parent, pos: k.toWorld(x, y, z) });
}

/** Working drawer. (x, y, z) is the bottom centre of its front face. */
export function drawer(k: Kit, label: string, w: number, h: number, d: number, x: number, y: number, z: number, color: number, slot?: string, knob = C.brass) {
  const travel = d * 0.62;
  const g = k.prop(x, y, z, (p) => {
    p.box(w, h, 0.018, 0, 0, 0, color, { surface: 'satin' });
    p.box(w - 0.03, 0.01, d - 0.05, 0, 0.012, -d / 2 + 0.02, C.pale);
    for (const s of [-1, 1]) p.box(0.01, h * 0.7, d - 0.05, s * (w / 2 - 0.02), 0.012, -d / 2 + 0.02, C.pale);
    p.box(w - 0.04, h * 0.7, 0.01, 0, 0.012, -d + 0.05, C.pale);
    for (const kx of w > 0.55 ? [-w * 0.27, w * 0.27] : [0]) p.ball(0.015, kx, h / 2, 0.02, knob, { surface: 'metal' }, 1);
  });
  const base = g.position.clone(), front = k.front;
  const pos = k.toWorld(x, y + h / 2, z + 0.02);
  const home = pos.clone();
  const f = k.fixture('drawer', label, pos, (t) => {
    g.position.copy(base).addScaledVector(front, t * travel);
    pos.copy(home).addScaledVector(front, t * travel);
  });
  if (slot) {
    const inside = new THREE.Object3D();
    inside.position.set(0, 0.03, -0.12);
    g.add(inside);
    f.slot = inside;
    k.room.house.spots.push({ id: slot, parent: inside, pos: new THREE.Vector3(), fixture: f });
  }
  return f;
}

/** Open-fronted box made of panels, so there is a real space inside. */
export function carcass(k: Kit, w: number, h: number, d: number, x: number, y: number, z: number, color: number, shelves: number[] = []) {
  const t = 0.022;
  for (const s of [-1, 1]) k.box(t, h, d, x + s * (w / 2 - t / 2), y, z, color, { bevel: 0.004 });
  k.box(w, t, d, x, y + h - t, z, color, { bevel: 0.004 }).box(w, t, d, x, y, z, color, { bevel: 0.004 }).box(w - 0.02, h - 0.02, 0.014, x, y + 0.01, z - d / 2 + 0.008, color, { bevel: 0 });
  for (const s of shelves) k.box(w - 0.04, 0.018, d - 0.03, x, y + s, z - 0.01, color, { bevel: 0.003 });
}

/** One hinged panel. `side` is the hinge edge: -1 left, 1 right (seen from the front). */
function leaf(k: Kit, w: number, h: number, x: number, y: number, z: number, side: -1 | 1, color: number, inset: number) {
  return k.prop(x + (side * w) / 2, y, z, (p) => {
    const cx = (-side * w) / 2;
    p.box(w - 0.006, h - 0.006, 0.02, cx, 0.003, 0.01, color, { surface: 'satin' });
    p.box(w - 0.1, h - 0.1, 0.006, cx, 0.05, 0.021, inset, { bevel: 0.002 }).box(w - 0.13, h - 0.13, 0.008, cx, 0.065, 0.0215, color, { surface: 'satin', bevel: 0.003 });
    p.ball(0.014, -side * (w - 0.035), Math.min(h * 0.55, 1), 0.036, C.brass, { surface: 'metal' }, 1);
  });
}

/** Cabinet with working doors. z is the back-to-front centre. */
export function cupboard(k: Kit, label: string, w: number, h: number, d: number, x: number, y: number, z: number, body: number, face: number, opts: { doors?: 1 | 2; slot?: string; shelves?: number[]; hinge?: -1 | 1 } = {}) {
  carcass(k, w, h, d, x, y, z, body, opts.shelves ?? [h / 2]);
  const inset = new THREE.Color(face).multiplyScalar(0.82).getHex();
  const n = opts.doors ?? (w > 0.6 ? 2 : 1), lw = w / n;
  const leaves = (n === 2 ? [-1, 1] : [opts.hinge ?? -1]).map((s) => ({ s, g: leaf(k, lw, h, x + (n === 2 ? (s * w) / 4 : 0), y, z + d / 2, s as -1 | 1, face, inset) }));
  const yaw = leaves[0].g.rotation.y;
  const f = k.fixture('cupboard', label, k.toWorld(x, y + h / 2, z + d / 2 + 0.03), (t) => {
    for (const { s, g } of leaves) g.rotation.y = yaw + s * t * 1.85;
  });
  if (opts.slot) {
    const inside = new THREE.Object3D();
    inside.position.copy(k.toWorld(x, y + (opts.shelves ? opts.shelves[0] : h / 2) + 0.022, z + 0.02));
    k.room.group.add(inside);
    f.slot = inside;
    k.room.house.spots.push({ id: opts.slot, parent: inside, pos: new THREE.Vector3(), fixture: f });
  }
  return f;
}

/** Wardrobe big enough to hide in. Faces local +z. */
export function wardrobe(k: Kit, label: string, w: number, h: number, d: number, body: number, face: number, clothes: number[]) {
  carcass(k, w, h - 0.1, d, 0, 0.08, 0, body);
  k.box(w + 0.06, 0.07, d + 0.05, 0, h - 0.04, 0, body, { surface: 'satin', bevel: 0.025 }).box(w + 0.03, 0.09, d + 0.02, 0, 0, 0, body);
  k.cyl(0.012, 0.012, w - 0.04, 0, h - 0.28 - (w - 0.04) / 2, -0.04, C.brass, { surface: 'metal', rot: [0, 0, HALF] }, 8);
  clothes.forEach((c, i) => {
    const x = -w / 2 + 0.09 + (i * (w - 0.18)) / Math.max(1, clothes.length - 1);
    if (Math.abs(x) < 0.12) return; // room for a kid in the middle
    k.box(0.045, 0.62 + (i % 3) * 0.1, d * 0.62, x, h - 0.98 - (i % 3) * 0.1, -0.06, c, { bevel: 0.018 });
  });
  const inset = new THREE.Color(face).multiplyScalar(0.82).getHex();
  const leaves = ([-1, 1] as const).map((s) => ({ s, g: leaf(k, w / 2 - 0.004, h - 0.18, (s * w) / 4, 0.1, d / 2, s, face, inset) }));
  const yaw = leaves[0].g.rotation.y;
  const doors = k.fixture('closet', label, k.toWorld(0, 1, d / 2), (t) => {
    for (const { s, g } of leaves) g.rotation.y = yaw + s * t * 1.7;
  });
  k.solid(w + 0.03, h, d + 0.03, 0, 0, 0);
  k.room.house.closets.push({ name: label, inside: k.toWorld(0, 0.08, -0.08), outside: k.toWorld(0, 0, d / 2 + 0.36), yaw: Math.atan2(-k.front.x, -k.front.z), doors });
}

export function books(k: Kit, x0: number, x1: number, y: number, z: number, depth: number, seed: number, max = 0.3) {
  const rnd = makeRng(seed);
  let x = x0;
  while (x < x1 - 0.03) {
    const w = 0.02 + rnd() * 0.034, h = max * (0.62 + rnd() * 0.38);
    if (rnd() < 0.06) { x += 0.05 + rnd() * 0.08; continue; }
    k.box(w, h, depth * (0.8 + rnd() * 0.18), x + w / 2, y, z, BOOKS[Math.floor(rnd() * BOOKS.length)], { bevel: 0.0046, rot: [0, 0, rnd() < 0.07 ? -0.1 : 0] });
    if (rnd() < 0.4) k.box(w * 0.75, 0.01, 0.003, x + w / 2, y + h * 0.75, z + depth * 0.49, 0xe8cf8c, { bevel: 0 });
    x += w + 0.002;
  }
}

export function bookcase(k: Kit, w: number, h: number, d: number, rows: number, seed: number, color = C.wood) {
  const step = (h - 0.1) / rows;
  carcass(k, w, h - 0.06, d, 0, 0.06, 0, color, Array.from({ length: rows - 1 }, (_, i) => (i + 1) * step));
  k.box(w + 0.03, 0.06, d + 0.02, 0, 0, 0, color).box(w + 0.05, 0.03, d + 0.03, 0, h - 0.02, 0, color, { surface: 'satin' });
  for (let i = 0; i < rows; i++) books(k, -w / 2 + 0.04, w / 2 - 0.04, 0.085 + i * step, 0, d * 0.75, seed + i * 13, step - 0.07);
  k.solid(w, h, d, 0, 0, 0);
}

/** Framed picture facing +z. */
export function picture(k: Kit, w: number, h: number, kind: 'hills' | 'sea' | 'portrait' | 'trees' | 'flowers' | 'cat', frame = C.wood) {
  k.box(w, h, 0.025, 0, 0, 0, frame, { surface: 'satin', bevel: 0.008 }).box(w - 0.05, h - 0.05, 0.006, 0, 0.025, 0.012, C.white, { bevel: 0 });
  const iw = w - 0.11, ih = h - 0.11, y0 = 0.055, z = 0.0165;
  const p = (pw: number, ph: number, x: number, y: number, c: number, dz = 0) => k.box(pw * iw, ph * ih, 0.002, x * iw, y0 + y * ih, z + dz, c, { bevel: 0 });
  const disc = (r: number, x: number, y: number, c: number, dz = 0) => k.part(new THREE.CircleGeometry(r, 14), [x * iw, y0 + y * ih, z + 0.002 + dz], c);
  if (kind === 'hills') p(1, 1, 0, 0, 0x9db7c4), p(1, 0.45, 0, 0, 0x5f7f5c, 0.001), p(0.6, 0.6, -0.2, 0, 0x486a4c, 0.002), disc(ih * 0.1, 0.28, 0.8, 0xf0d9a0);
  if (kind === 'sea') p(1, 1, 0, 0, 0x8fa9bd), p(1, 0.42, 0, 0, 0x33566f, 0.001), p(0.2, 0.05, 0.1, 0.4, C.dark, 0.002), p(0.03, 0.3, 0.1, 0.45, C.cream, 0.002), p(0.1, 0.22, 0.14, 0.48, C.cream, 0.0025);
  if (kind === 'portrait') p(1, 1, 0, 0, 0x4a4a40), p(0.55, 0.35, 0, 0, 0x2b2f3a, 0.001), disc(ih * 0.16, 0, 0.52, 0xc99a7c, 0.001), disc(ih * 0.17, 0, 0.6, 0xd8d4cc, 0.0005);
  if (kind === 'trees') { p(1, 1, 0, 0, 0xc9d3d8); for (let i = 0; i < 6; i++) p(0.05, 0.5 + (i % 3) * 0.15, -0.4 + i * 0.16, 0.1, 0x4a5a52, 0.001 + i * 0.0002); p(1, 0.14, 0, 0, C.white, 0.003); }
  if (kind === 'flowers') { p(1, 1, 0, 0, 0xe4dcc6); p(0.24, 0.3, 0, 0.08, C.blue, 0.001); for (let i = 0; i < 6; i++) disc(ih * 0.08, Math.sin(i * 2.4) * 0.22, 0.6 + Math.cos(i * 2.4) * 0.17, [C.red, C.mustard, 0xc97b9b][i % 3], 0.002); }
  if (kind === 'cat') p(1, 1, 0, 0, C.mustard), disc(ih * 0.26, 0, 0.32, C.iron, 0.001), disc(ih * 0.17, 0, 0.66, C.iron, 0.001);
}

/** Hanging shade lamp for the middle of a room, off until somebody flips the switch. */
export function ceilingLamp(k: Kit, x: number, z: number, intensity: number, range: number, style: 'shade' | 'globe' | 'chandelier', drop = 0.45) {
  const y = k.room.def.height;
  const s = k.at(x, z);
  const light = s.light(0, y - drop - 0.1, 0, 0xffd9a4, intensity, range).startOff();
  s.cyl(0.055, 0.055, 0.025, 0, y - 0.025, 0, C.brass, { surface: 'metal' });
  s.cyl(0.006, 0.006, drop, 0, y - drop, 0, C.iron, {}, 6);
  if (style === 'shade') {
    s.part(new THREE.CylinderGeometry(0.1, 0.24, 0.2, 20, 1, true), [0, y - drop - 0.06, 0], C.cream).part(new THREE.CylinderGeometry(0.098, 0.238, 0.2, 20, 1, true).scale(-1, 1, 1), [0, y - drop - 0.061, 0], C.white);
    s.bulb(light, new THREE.IcosahedronGeometry(0.045, 2), 0, y - drop - 0.1, 0, 0xffe2b0, 4);
  } else if (style === 'globe') s.bulb(light, new THREE.IcosahedronGeometry(0.13, 3), 0, y - drop - 0.1, 0, 0xffe2b0, 2.2);
  else {
    s.ball(0.05, 0, y - drop - 0.05, 0, C.brass, { surface: 'metal' });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, r = 0.3;
      s.tube([[0, y - drop - 0.05, 0], [Math.cos(a) * r * 0.6, y - drop - 0.17, Math.sin(a) * r * 0.6], [Math.cos(a) * r, y - drop - 0.06, Math.sin(a) * r]], 0.009, C.brass, { surface: 'metal' }, false, 8);
      s.cyl(0.012, 0.012, 0.08, Math.cos(a) * r, y - drop - 0.06, Math.sin(a) * r, C.cream, {}, 8);
      s.bulb(light, new THREE.SphereGeometry(0.014, 8, 6).scale(1, 1.8, 1), Math.cos(a) * r, y - drop + 0.045, Math.sin(a) * r, 0xffd28a, 5);
    }
  }
  return light;
}

/** Working wall switch. The kit should face out from the wall. */
export function lightSwitch(k: Kit, light: RoomLight) {
  k.box(0.07, 0.11, 0.007, 0, 0.98, 0, C.cream, { surface: 'satin', bevel: 0.003 });
  const toggle = k.prop(0, 1.035, 0.004, (p) => p.box(0.013, 0.03, 0.016, 0, -0.015, 0.004, 0xfbf5e6, { surface: 'satin', bevel: 0.003 }));
  toggle.rotation.order = 'YXZ';
  const house = k.room.house, pos = k.toWorld(0, 1.035, 0.02);
  const s = { room: k.room.def.id, light, pos, plate: toggle };
  house.switches.push(s);
  house.updaters.push(() => { toggle.rotation.x = light.on ? -0.4 : 0.4; });
  house.interactables.push({ pos, radius: 0.09, prompt: () => (light.on ? 'Turn off the light' : 'Turn on the light'), use: () => house.useSwitch(s) });
}

export function tableLamp(k: Kit, x: number, y: number, z: number, base: number) {
  k.cyl(0.035, 0.055, 0.02, x, y, z, base, { surface: 'satin' }).ball(0.05, x, y + 0.07, z, base, { surface: 'satin', scale: [1, 1.2, 1] }).cyl(0.007, 0.007, 0.1, x, y + 0.12, z, C.brass, { surface: 'metal' }, 6);
  k.part(new THREE.CylinderGeometry(0.06, 0.105, 0.13, 18, 1, true), [x, y + 0.27, z], C.cream);
}

export function plant(k: Kit, x: number, y: number, z: number, s = 1, seed = 1) {
  const rnd = makeRng(seed);
  k.cyl(0.1 * s, 0.075 * s, 0.16 * s, x, y, z, 0xa8593c, {}, 14).cyl(0.092 * s, 0.092 * s, 0.01, x, y + 0.145 * s, z, 0x2a1c14);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, lean = 0.15 + rnd() * 0.75, h = (0.26 + rnd() * 0.26) * s;
    // Every leaf grows out of the soil: modelled from its base, then leaned outwards.
    k.part(new THREE.SphereGeometry(1, 7, 8).scale(0.007 * s, h / 2, 0.034 * s).translate(0, h / 2, 0), [x + Math.cos(a) * 0.03 * s, y + 0.14 * s, z - Math.sin(a) * 0.03 * s], i % 2 ? 0x3f6b45 : 0x55825a, { rot: [0, a, -lean] });
  }
}

export function diningChair(k: Kit, color: number, seat: number) {
  k.box(0.42, 0.04, 0.4, 0, 0.42, 0, color, { surface: 'satin' }).box(0.38, 0.035, 0.36, 0, 0.455, 0, seat, { bevel: 0.015 });
  for (const x of [-0.18, 0.18]) k.box(0.036, 0.42, 0.036, x, 0, 0.17, color).box(0.036, 0.94, 0.036, x, 0, -0.18, color);
  for (const y of [0.6, 0.72, 0.84]) k.box(0.34, 0.055, 0.02, 0, y, -0.18, color, { surface: 'satin' });
  k.solid(0.4, 0.46, 0.4, 0, 0, 0).solid(0.4, 0.5, 0.05, 0, 0.45, -0.18);
}

export function sofa(k: Kit, w: number, color: number, cushions: number[]) {
  const dark = new THREE.Color(color).multiplyScalar(0.8).getHex();
  k.box(w, 0.24, 0.86, 0, 0.1, 0, dark, { bevel: 0.03 });
  for (const s of [-1, 1]) {
    k.box(0.2, 0.52, 0.88, s * (w / 2 - 0.1), 0.1, 0, color, { bevel: 0.07 });
    for (const z of [-0.36, 0.36]) k.cyl(0.025, 0.018, 0.1, s * (w / 2 - 0.08), 0, z, C.dark, {}, 8);
  }
  const n = Math.round((w - 0.4) / 0.62), cw = (w - 0.4) / n;
  k.box(w - 0.36, 0.5, 0.2, 0, 0.34, -0.33, dark, { bevel: 0.05 });
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.2 + (i + 0.5) * cw;
    k.box(cw - 0.015, 0.15, 0.62, x, 0.33, 0.08, color, { bevel: 0.045 }).box(cw - 0.02, 0.42, 0.17, x, 0.45, -0.22, color, { bevel: 0.06, rot: [-0.16, 0, 0] });
  }
  cushions.forEach((c, i) => k.box(0.36, 0.34, 0.12, (i % 2 ? 1 : -1) * (w / 2 - 0.4 - Math.floor(i / 2) * 0.3), 0.47, -0.05, c, { bevel: 0.05, rot: [-0.3, i % 2 ? -0.25 : 0.25, i % 2 ? 0.1 : -0.12] }));
  k.solid(w, 0.5, 0.86, 0, 0, 0).solid(w, 0.4, 0.26, 0, 0.5, -0.3);
}

export function table(k: Kit, w: number, h: number, d: number, color: number, solidTop = true) {
  k.box(w, 0.04, d, 0, h - 0.04, 0, color, { surface: 'satin' }).box(w - 0.14, 0.07, d - 0.14, 0, h - 0.11, 0, color);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    k.box(0.06, h - 0.05, 0.06, x * (w / 2 - 0.07), 0, z * (d / 2 - 0.07), color);
    k.solid(0.07, h, 0.07, x * (w / 2 - 0.07), 0, z * (d / 2 - 0.07));
  }
  if (solidTop) k.solid(w, 0.1, d, 0, h - 0.1, 0);
}

/** Pots of brass, a wall clock, and other small fittings shared by rooms. */
export function wallClock(k: Kit, r: number, color: number) {
  k.part(new THREE.CylinderGeometry(r, r, 0.035, 26), [0, 0, 0.017], color, { surface: 'satin', rot: [HALF, 0, 0] }).part(new THREE.CylinderGeometry(r * 0.87, r * 0.87, 0.004, 26), [0, 0, 0.036], C.white, { rot: [HALF, 0, 0] });
  for (let i = 0; i < 12; i++) k.box(0.005, r * 0.13, 0.003, Math.sin((i / 6) * Math.PI) * r * 0.74, Math.cos((i / 6) * Math.PI) * r * 0.74 - r * 0.065, 0.039, C.iron, { rot: [0, 0, -(i / 6) * Math.PI], bevel: 0 });
  const hand = (len: number, w: number) => k.prop(0, 0, 0.042, (p) => p.box(w, len, 0.003, 0, 0, 0, C.iron, { bevel: 0 }));
  const h = hand(r * 0.45, 0.009), m = hand(r * 0.7, 0.006);
  for (const g of [h, m]) g.rotation.order = 'YXZ';
  k.room.house.clockHands.push({ hour: h, minute: m });
}

export function radiator(k: Kit, w: number) {
  const n = Math.round(w / 0.065);
  for (let i = 0; i < n; i++) k.box(0.048, 0.55, 0.1, -w / 2 + (i + 0.5) * (w / n), 0.07, 0, 0xcfc9ba, { surface: 'satin', bevel: 0.02 });
  for (const s of [-1, 1]) k.box(0.05, 0.08, 0.09, s * (w / 2 - 0.05), 0, 0, 0xb9b2a2);
  k.cyl(0.012, 0.012, 0.18, w / 2 + 0.04, 0, 0, C.brass, { surface: 'metal' }, 8);
  k.solid(w, 0.62, 0.12, 0, 0, 0);
}

/** Bottles, jars and tins along a shelf. */
export function jars(k: Kit, x0: number, x1: number, y: number, z: number, seed: number, s = 1) {
  const rnd = makeRng(seed);
  for (let x = x0; x < x1; ) {
    const r = (0.025 + rnd() * 0.02) * s, h = (0.08 + rnd() * 0.12) * s, c = [0x93b9c9, C.mustard, C.red, C.cream, 0x6f9a5d, 0xb07a4a][Math.floor(rnd() * 6)];
    k.cyl(r, r, h, x + r, y, z, c, { surface: 'satin' }, 12).cyl(r * 0.8, r * 0.8, 0.018, x + r, y + h, z, rnd() < 0.5 ? C.brass : C.iron, { surface: 'metal' }, 12);
    x += r * 2 + 0.012 + rnd() * 0.03;
  }
}

/** Folded towels or linen. */
export function linens(k: Kit, x: number, y: number, z: number, w: number, d: number, colors: number[]) {
  colors.forEach((c, i) => k.box(w - (i % 2) * 0.02, 0.05, d, x, y + i * 0.051, z, c, { bevel: 0.02 }));
}

/** `sleepers` name the two halves of the quilt, which sink when nobody is under them. */
export function doubleBed(k: Kit, w: number, quilt: number[], sleepers: [string, string]) {
  const l = 2.1, under = 0.47;
  k.box(w + 0.1, 1.25, 0.07, 0, 0, -l / 2, C.dark, { surface: 'satin', bevel: 0.03 }).box(w - 0.1, 0.5, 0.03, 0, 0.66, -l / 2 + 0.045, C.wood, { surface: 'satin', bevel: 0.012 });
  k.box(w + 0.06, 0.55, 0.06, 0, 0.12, l / 2, C.dark, { surface: 'satin', bevel: 0.025 });
  for (const s of [-1, 1]) {
    k.box(0.04, 0.16, l, s * (w / 2 + 0.01), under - 0.03, 0, C.dark, { surface: 'satin' });
    for (const z of [-l / 2, l / 2]) k.box(0.08, z < 0 ? 1.32 : 0.74, 0.08, s * (w / 2 + 0.03), 0, z, C.dark, { surface: 'satin' }).solid(0.08, 0.7, 0.08, s * (w / 2 + 0.03), 0, z);
  }
  k.box(w, 0.2, l - 0.06, 0, under + 0.02, 0, C.cream, { bevel: 0.05 });
  k.solid(w + 0.06, 0.3, l, 0, under, 0).solid(w + 0.1, 0.55, 0.08, 0, 0.75, -l / 2);
  for (const s of [-1, 1]) k.box(w * 0.42, 0.13, 0.42, s * w * 0.24, under + 0.2, -l / 2 + 0.32, C.white, { bevel: 0.05, rot: [0.12, 0, 0] });
  // Quilt, with a lump for each sleeper.
  const cols = 10, rows = 9, sx = (w + 0.05) / cols, sz = 0.172;
  const halves = sleepers.map(() => [] as ((q: Kit) => void)[]);
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const x = -w / 2 - 0.025 + (i + 0.5) * sx, z = -0.48 + j * sz;
      const lump = 0.19 * Math.exp(-(((Math.abs(x) - w * 0.25) / 0.25) ** 2)) * (1 - 0.32 * (j / rows));
      halves[+(i >= cols / 2)].push((q) => q.box(sx, 0.07, sz, x, lump, z, quilt[(i + j) % quilt.length], { bevel: 0.024, rot: [0, 0, -Math.sign(x) * (Math.abs(x) - w * 0.25) * 0.9] }));
      if (i === 0 || i === cols - 1) k.box(0.05, 0.3, sz, x + Math.sign(x) * (sx / 2), under - 0.06, z, quilt[(i + j + 1) % quilt.length], { bevel: 0.022, rot: [0, 0, Math.sign(x) * 0.08] });
    }
  sleepers.forEach((id, i) => k.room.house.things.set(`quilt-${id}`, k.prop(0, under + 0.2, 0, (q) => halves[i].forEach((f) => f(q)))));
  k.room.house.hides.push({ ...hideBox(k, w - 0.1, l - 0.2), name: 'under the bed', low: true });
}

/** Box for a hiding place centred on the kit, on this floor. */
export function hideBox(k: Kit, w: number, d: number, x = 0, z = 0) {
  const b = k.bounds(w, 0.5, d, x, 0, z);
  return { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: k.floorY, y1: k.floorY + 0.5 };
}

export function basket(k: Kit, x: number, z: number, r: number, h: number, fill: number[]) {
  k.cyl(r, r * 0.85, h, x, 0, z, 0xa98352, {}, 16);
  for (let i = 0; i < 4; i++) k.part(new THREE.TorusGeometry(r * (0.87 + i * 0.045), 0.01, 5, 18), [x, h * (0.12 + i * 0.27), z], 0x8a6a3f, { rot: [HALF, 0, 0] });
  fill.forEach((c, i) => k.box(r * 0.95, 0.07, r * 0.75, x + Math.sin(i * 2.4) * r * 0.3, h - 0.03 + (i % 2) * 0.03, z + Math.cos(i * 2.4) * r * 0.3, c, { bevel: 0.03, rot: [0.2 * Math.sin(i), i, 0.15] }));
  k.solid(r * 1.8, h, r * 1.8, x, 0, z);
}

export function rugRect(k: Kit, w: number, d: number, colors: number[], fringe = true) {
  colors.forEach((c, i) => k.box(w - i * 0.16, 0.009 + i * 0.0014, d - i * 0.16, 0, 0.001, 0, c, { bevel: 0 }));
  if (fringe) for (const s of [-1, 1]) for (let i = 0; i < d / 0.05; i++) k.box(0.05, 0.005, 0.014, s * (w / 2 + 0.02), 0.001, -d / 2 + 0.025 + i * 0.05, C.cream, { bevel: 0 });
  const b = k.bounds(w, 0.1, d, 0, 0, 0);
  k.room.house.rugs.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y: k.floorY });
}
