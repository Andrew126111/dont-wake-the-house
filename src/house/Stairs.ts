import * as THREE from 'three';
import type { Kit } from './Kit';
import { STAIRS as S, UP } from './layout';

const RUN = (S.x1 - S.x0) / S.steps;
const RISE = UP / (S.steps + 1);
const T = 0.07;

/** Height of the walking surface on the stairs, as a smooth ramp so the camera glides. */
export function stairHeight(x: number) {
  return UP * Math.min(1, Math.max(0, (S.x1 - x) / (S.x1 - S.x0)));
}
export const onStairs = (x: number, z: number) => x > S.x0 && x < S.x1 && z > S.z0 && z < S.z1;
export const onLanding = (x: number, z: number) => x <= S.x0 && z >= S.z0 && z < S.z1;

/** Where a foot lands: flat treads rather than the smooth ramp the camera uses. */
export const treadHeight = (x: number) => UP - (stepIndex(x) + 1) * RISE;

/** Which tread somebody is standing on, counted from the top. */
export const stepIndex = (x: number) => Math.min(S.steps - 1, Math.max(0, Math.floor((x - S.x0) / RUN)));

export const CLOSET = { x: 1.62, width: 0.74, top: 1.74 };

/** Treads, banister, gallery railing and the cupboard underneath. */
export function buildStairs(kit: Kit, creaky: Set<number>) {
  const k = kit.at(0, 0);
  const wood = 0x8f5f3c, cream = 0xe4dac4, rail = 0x5d3a24;
  const z0 = S.z0 + T, z1 = S.z1, mid = (z0 + z1) / 2, depth = z1 - z0;
  const tread = (i: number) => ({ x: S.x0 + (i + 0.5) * RUN, y: UP - (i + 1) * RISE });

  for (let i = 0; i < S.steps; i++) {
    const { x, y } = tread(i);
    const bad = creaky.has(i);
    const c = new THREE.Color(wood).offsetHSL(bad ? 0.012 : 0, bad ? -0.18 : 0, (i % 3) * 0.008 + (bad ? 0.055 : 0));
    k.box(RUN + 0.03, 0.035, depth + 0.03, x, y - 0.035, mid, c.getHex(), { surface: 'satin', bevel: 0.01, rot: bad ? [0.014, 0, -0.018] : [0, 0, 0] });
    if (bad) for (const s of [-1, 1]) k.cyl(0.007, 0.007, 0.005, x + 0.06, y - 0.001, mid + s * (depth / 2 - 0.12), 0x2a2a2c, { surface: 'metal' }, 7).box(0.1, 0.002, 0.012, x - 0.05, y, mid + s * 0.2, 0x3a2415, { rot: [0, 0.4 * s, 0], bevel: 0 });
    k.box(0.02, RISE, depth, x - RUN / 2 + 0.01, y - 0.02, mid, cream);
    // Runner held by brass rods.
    k.box(RUN + 0.034, 0.008, 0.52, x + 0.002, y, mid - 0.02, 0x8c2f33, { bevel: 0.002 }).box(0.008, RISE - 0.03, 0.52, x - RUN / 2 + 0.025, y + 0.006, mid - 0.02, 0x8c2f33, { bevel: 0.002 });
    for (const s of [-1, 1]) k.box(RUN + 0.036, 0.0085, 0.03, x + 0.002, y, mid - 0.02 + s * 0.23, 0xd6a445, { bevel: 0 });
    k.cyl(0.006, 0.006, 0.6, x - RUN / 2 + 0.034, y - 0.28, mid - 0.02, 0xc9a04e, { surface: 'metal', rot: [Math.PI / 2, 0, 0] }, 7);
    // Balusters.
    for (const o of [-0.07, 0.07]) k.cyl(0.014, 0.018, 0.82 - o * 0.7, x + o, y, z1 - 0.03, cream, { surface: 'satin' }, 7);
    // You can walk under the high end, so only the slab itself is solid.
    kit.world.add({ x0: x - RUN / 2, x1: x + RUN / 2, y0: x > 2.9 ? 0 : y - 0.2, y1: Math.max(0.001, stairHeight(x + RUN / 2 + 0.24)), z0, z1 });
    kit.world.add({ x0: x - RUN / 2, x1: x + RUN / 2, y0: y - 0.35, y1: y + 0.95, z0: z1 - 0.06, z1, seeThrough: true });
    kit.world.add({ x0: x - RUN / 2, x1: x + RUN / 2, y0: Math.max(0, y - 0.35), y1: y, z0: z1 - 0.06, z1 });
  }
  const handrail = (a: [number, number, number], b: [number, number, number]) => k.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], 0.028, rail, { surface: 'satin' }, false, 6);
  handrail([S.x0 + 0.05, UP + 0.84, z1 - 0.03], [S.x1 - 0.02, 0.98, z1 - 0.03]);
  const post = (x: number, y: number, z: number) => k.box(0.085, 1.06, 0.085, x, y, z, rail, { surface: 'satin', bevel: 0.012 }).ball(0.052, x, y + 1.1, z, rail, { surface: 'satin' });
  post(S.x1 + 0.02, 0, z1 - 0.03);
  kit.world.add({ x0: S.x1 - 0.04, x1: S.x1 + 0.07, y0: 0, y1: 1.1, z0: z1 - 0.08, z1: z1 + 0.02, seeThrough: true });
  post(S.x0 + 0.02, UP, z1 - 0.03);

  // Landing.
  const lx = (T + S.x0) / 2, lw = S.x0 - T;
  for (let i = 0; i < 9; i++) {
    const w = (z1 - S.z0 + T) / 9;
    k.box(lw, 0.03, w - 0.003, lx, UP - 0.03, S.z0 - T + (i + 0.5) * w, new THREE.Color(wood).offsetHSL(0, 0, ((i * 7) % 5) * 0.012 - 0.02).getHex(), { surface: 'satin', bevel: 0.003 });
  }
  k.box(lw + 0.02, 0.24, depth + T, lx, UP - 0.27, mid, cream);
  kit.world.add({ x0: 0, x1: S.x0, y0: UP - 0.3, y1: UP - 0.2, z0: S.z0, z1 });

  // Railings: along the gallery, and across the landing's open side.
  const railing = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 0.13);
    for (let i = 1; i < n; i++) k.cyl(0.014, 0.018, 0.8, ax + ((bx - ax) * i) / n, UP + 0.05, az + ((bz - az) * i) / n, cream, { surface: 'satin' }, 7);
    const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
    k.box(alongX ? len : 0.07, 0.05, alongX ? 0.07 : len, (ax + bx) / 2, UP + 0.84, (az + bz) / 2, rail, { surface: 'satin', bevel: 0.02 });
    k.box(alongX ? len : 0.05, 0.05, alongX ? 0.05 : len, (ax + bx) / 2, UP, (az + bz) / 2, rail, { surface: 'satin' });
    kit.world.add({ x0: Math.min(ax, bx) - 0.03, x1: Math.max(ax, bx) + 0.03, y0: UP - 0.2, y1: UP + 1.2, z0: Math.min(az, bz) - 0.03, z1: Math.max(az, bz) + 0.03, seeThrough: true });
  };
  railing(S.x0 + 0.06, S.z0, 7.53, S.z0);
  railing(T, z1 - 0.03, S.x0, z1 - 0.03);
  post(S.x0 + 0.02, UP, S.z0);
  // Beam where the two ceilings meet above the gallery.
  k.box(7.6, 0.2, 0.2, 3.8, UP + 2.48, S.z0, cream, { surface: 'satin', bevel: 0.012 });
  // Edge of the upstairs floor, seen from below.
  k.box(7.46, 0.31, 0.15, 3.8, UP - 0.31, S.z0, cream, { bevel: 0.004 });

  // Panelled side of the staircase with the cupboard doorway cut out.
  const shape = new THREE.Shape();
  shape.moveTo(T, 0).lineTo(S.x1 + 0.01, 0);
  for (let i = S.steps - 1; i >= 0; i--) {
    const { x, y } = tread(i);
    shape.lineTo(x + RUN / 2, y - 0.03).lineTo(x - RUN / 2, y - 0.03);
  }
  shape.lineTo(T, UP - 0.2).closePath();
  const hole = new THREE.Path();
  const c0 = CLOSET.x - CLOSET.width / 2, c1 = CLOSET.x + CLOSET.width / 2;
  hole.moveTo(c0, 0.001).lineTo(c1, 0.001).lineTo(c1, CLOSET.top).lineTo(c0, CLOSET.top).closePath();
  shape.holes.push(hole);
  k.part(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false }), [0, 0, z1 - 0.055], cream, { surface: 'satin' });
  for (const [x, w, h] of [[0.62, 0.9, 2.3], [2.5, 0.62, 1.35], [3.2, 0.55, 0.85]]) k.box(w, h, 0.012, x, 0.2, z1 + 0.002, 0xd3c8ae, { bevel: 0.004 }).box(w - 0.08, h - 0.08, 0.016, x, 0.24, z1 + 0.003, cream, { bevel: 0.006 });
  for (const x of [c0 - 0.03, c1 + 0.03]) k.box(0.06, CLOSET.top, 0.075, x, 0, z1 - 0.03, 0xf0e8d6, { surface: 'satin' });
  k.box(CLOSET.width + 0.16, 0.07, 0.08, CLOSET.x, CLOSET.top, z1 - 0.03, 0xf0e8d6, { surface: 'satin' });
  const wall = (x0: number, x1: number, y0: number, y1: number) => kit.world.add({ x0, x1, y0, y1, z0: z1 - 0.06, z1 });
  wall(0, c0, 0, UP - 0.2);
  wall(c1, 2.95, 0, 1.45);
  wall(c0, c1, CLOSET.top, 1.95);
}
