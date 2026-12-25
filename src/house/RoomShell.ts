import * as THREE from 'three';
import { makeRng } from '../core/math';
import type { Collider } from './CollisionWorld';
import type { Kit } from './Kit';
import { HALF_WALL as T, HOUSE, type Opening, type RoomDef, type WallSide } from './layout';
import type { CreakPatch } from './House';
import type { Surface } from './StaticBatch';

const OUTER = 0.16; // extra depth of outside walls, seen in window reveals

interface WallFrame {
  /** World position from distance along the wall, height above floor, and depth into the wall. */
  point(u: number, v: number, depth?: number): THREE.Vector3;
  normal: THREE.Vector3;
  u0: number;
  u1: number;
}

export function wallFrame(r: RoomDef, side: WallSide): WallFrame {
  const y = r.floorY;
  const V = THREE.Vector3;
  switch (side) {
    case 'n': return { u0: r.x0 + T, u1: r.x1 - T, normal: new V(0, 0, 1), point: (u, v, d = 0) => new V(u, y + v, r.z0 + T - d) };
    case 's': return { u0: r.x0 + T, u1: r.x1 - T, normal: new V(0, 0, -1), point: (u, v, d = 0) => new V(u, y + v, r.z1 - T + d) };
    case 'w': return { u0: r.z0 + T, u1: r.z1 - T, normal: new V(1, 0, 0), point: (u, v, d = 0) => new V(r.x0 + T - d, y + v, u) };
    case 'e': return { u0: r.z0 + T, u1: r.z1 - T, normal: new V(-1, 0, 0), point: (u, v, d = 0) => new V(r.x1 - T + d, y + v, u) };
  }
}

/** Baked ambient occlusion: darker near room corners and close to furniture. */
function occlusion(p: THREE.Vector3, r: RoomDef, boxes: Collider[]) {
  let ao = 1;
  const planes = [p.x - r.x0 - T, r.x1 - T - p.x, p.z - r.z0 - T, r.z1 - T - p.z, p.y - r.floorY, r.floorY + r.height - p.y];
  // The surface's own plane has distance 0 for every point on it, so skip exact zeros.
  for (const d of planes) if (d > 0.002) ao *= 1 - 0.34 * Math.exp(-d / 0.2);
  for (const b of boxes) {
    const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1);
    const dy = Math.max(b.y0 - p.y, 0, p.y - b.y1);
    const dz = Math.max(b.z0 - p.z, 0, p.z - b.z1);
    const d = Math.hypot(dx, dy, dz);
    if (d < 1.5) ao *= 1 - 0.42 * Math.exp(-d / 0.09) - 0.2 * Math.exp(-d / 0.4);
  }
  return Math.max(ao, 0.12);
}

/** Which of the room's lamps reach this point, for soft baked shadows. */
function lampVisibility(p: THREE.Vector3, n: THREE.Vector3, kit: Kit): number[] {
  const out = [255, 255, 255, 255];
  kit.room.lights.lights.forEach((l, i) => {
    const dx = l.pos.x - p.x, dy = l.pos.y - p.y, dz = l.pos.z - p.z;
    if (dx * dx + dy * dy + dz * dz > l.range * l.range) return;
    const ox = p.x + n.x * 0.02, oy = p.y + n.y * 0.02, oz = p.z + n.z * 0.02;
    let shade = 1;
    for (const b of kit.room.occluders) {
      if (b.seeThrough) continue;
      // Ignore the piece of furniture the lamp stands on or in.
      if (l.pos.x > b.x0 - 0.02 && l.pos.x < b.x1 + 0.02 && l.pos.y > b.y0 - 0.02 && l.pos.y < b.y1 + 0.02 && l.pos.z > b.z0 - 0.02 && l.pos.z < b.z1 + 0.02) continue;
      let t0 = 0, t1 = 1;
      for (const [o, d, lo, hi] of [[ox, dx, b.x0, b.x1], [oy, dy, b.y0, b.y1], [oz, dz, b.z0, b.z1]] as const) {
        const q = Math.abs(d) < 1e-6 ? 1e-6 : d;
        const a = (lo - o) / q, c = (hi - o) / q;
        t0 = Math.max(t0, Math.min(a, c));
        t1 = Math.min(t1, Math.max(a, c));
      }
      // Longer paths through a box make a deeper shadow, which softens its edges.
      if (t1 > t0) shade *= Math.exp(-(t1 - t0) * Math.hypot(dx, dy, dz) * 9);
    }
    out[i] = Math.round(255 * Math.max(0.08, shade));
  });
  return out;
}

function lines(a: number, b: number, step: number, extra: number[] = []) {
  const s = [a, b, a + 0.05, b - 0.05, ...extra.filter((e) => e > a && e < b)];
  const n = Math.max(1, Math.round((b - a) / step));
  for (let i = 1; i < n; i++) s.push(a + ((b - a) * i) / n);
  s.sort((p, q) => p - q);
  return s.filter((v, i) => i === 0 || v - s[i - 1] > 1e-4);
}

/** Tessellated flat surface with occlusion baked into its vertex colours. */
function surface(
  kit: Kit, r: RoomDef, kind: Surface, color: THREE.Color, normal: THREE.Vector3,
  us: number[], vs: number[], point: (u: number, v: number) => THREE.Vector3,
  uv: (u: number, v: number) => [number, number], hole?: (u: number, v: number) => boolean,
) {
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], col: number[] = [], vis: number[] = [];
  const grid = us.map((u) => vs.map((v) => {
    const p = point(u, v);
    return { p, ao: occlusion(p, r, kit.room.occluders), t: uv(u, v), v: lampVisibility(p, normal, kit) };
  }));
  const a = point(us[0], vs[0]);
  const facing = point(us[1], vs[0]).sub(a).cross(point(us[0], vs[1]).sub(a)).dot(normal) > 0;
  for (let i = 0; i < us.length - 1; i++)
    for (let j = 0; j < vs.length - 1; j++) {
      if (hole?.((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) continue;
      const q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
      for (const k of facing ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
        const { p, ao, t, v } = q[k];
        vis.push(...v);
        pos.push(p.x, p.y, p.z);
        nor.push(normal.x, normal.y, normal.z);
        uvs.push(t[0], t[1]);
        col.push(color.r * ao, color.g * ao, color.b * ao);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('vis', new THREE.BufferAttribute(Uint8Array.from(vis), 4, true));
  kit.batch.add(g, kind);
}

function plankFloor(kit: Kit, r: RoomDef, creaks: CreakPatch[]) {
  const rnd = makeRng(r.id.length * 977 + r.x0 * 31 + r.z0 * 7 + 5);
  const x0 = r.x0 + T, x1 = r.x1 - T, z0 = r.z0 + T, z1 = r.z1 - T;
  const rows = Math.round((z1 - z0) / 0.135);
  const w = (z1 - z0) / rows;
  const up = new THREE.Vector3(0, 1, 0);
  surface(kit, r, 'matte', new THREE.Color(0x120b08), up, [x0, x1], [z0, z1],
    (u, v) => new THREE.Vector3(u, r.floorY - 0.004, v), () => [0, 0]);
  for (let i = 0; i < rows; i++) {
    let x = x0 - rnd() * 1.1;
    const mid = z0 + (i + 0.5) * w;
    while (x < x1) {
      const end = x + 0.9 + rnd() * 0.9;
      const a = Math.max(x, x0), b = Math.min(end, x1);
      if (b - a > 0.02) {
        const c = new THREE.Color(r.colors.floor);
        c.offsetHSL((rnd() - 0.5) * 0.016, (rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.085);
        const off = rnd() * 7;
        surface(kit, r, 'plank', c, up, lines(a + 0.0015, b - 0.0015, 0.16), [mid - w / 2, mid, mid + w / 2],
          (u, v) => new THREE.Vector3(u, r.floorY, v), (u, v) => [u / 1.5 + off, (v - z0 - i * w) / w]);
      }
      x = end;
    }
  }
  // Creaky boards: greyer, slightly sprung out of line, with popped nail heads.
  const up3 = kit.at(0, 0);
  for (const p of creaks) {
    const n = Math.max(2, Math.round((p.z1 - p.z0) / w));
    for (let i = 0; i < n; i++) {
      const z = p.z0 + ((i + 0.5) * (p.z1 - p.z0)) / n, len = p.x1 - p.x0;
      const c = new THREE.Color(r.colors.floor).offsetHSL(0.01, -0.2, 0.05 - (i % 2) * 0.07);
      up3.box(len - 0.01, 0.012, w - 0.012, (p.x0 + p.x1) / 2, -0.004, z, c.getHex(), { surface: 'satin', bevel: 0.005, rot: [0.02 * (i % 2 ? 1 : -1), (i % 2 ? 1 : -1) * 0.007, 0.004] });
      for (const s of [-1, 1]) up3.cyl(0.006, 0.006, 0.004, (p.x0 + p.x1) / 2 + s * (len / 2 - 0.05), 0.0075, z, 0x2a2a2c, { surface: 'metal' }, 7);
    }
  }
}

function tileFloor(kit: Kit, r: RoomDef) {
  const x0 = r.x0 + T, x1 = r.x1 - T, z0 = r.z0 + T, z1 = r.z1 - T;
  const size = r.id === 'bath' ? 0.22 : 0.34;
  const nx = Math.round((x1 - x0) / size), nz = Math.round((z1 - z0) / size);
  const sx = (x1 - x0) / nx, sz = (z1 - z0) / nz, rnd = makeRng(nx * 71 + nz);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const c = new THREE.Color((i + j) % 2 ? (r.colors.floor2 ?? r.colors.floor) : r.colors.floor).offsetHSL(0, 0, (rnd() - 0.5) * 0.035);
      const a = x0 + i * sx, b = z0 + j * sz;
      surface(kit, r, 'tile', c, up, [a, a + sx / 2, a + sx], [b, b + sz / 2, b + sz], (u, v) => new THREE.Vector3(u, r.floorY, v), (u, v) => [(u - a) / sx, (v - b) / sz]);
    }
}

function carpetFloor(kit: Kit, r: RoomDef) {
  surface(kit, r, 'carpet', new THREE.Color(r.colors.floor), new THREE.Vector3(0, 1, 0), lines(r.x0 + T, r.x1 - T, 0.14), lines(r.z0 + T, r.z1 - T, 0.14),
    (u, v) => new THREE.Vector3(u, r.floorY, v), (u, v) => [u / 0.7, v / 0.7]);
}

/** Pieces of a wall left over between openings that cross a given height. */
function spans(f: WallFrame, openings: Opening[], height: number, margin: number): [number, number][] {
  const cuts = openings
    .filter((o) => o.bottom - margin < height && o.top + margin > height)
    .map((o) => [o.at - o.width / 2 - margin, o.at + o.width / 2 + margin])
    .sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let u = f.u0;
  for (const [a, b] of cuts) {
    if (a > u) out.push([u, a]);
    u = b;
  }
  if (u < f.u1) out.push([u, f.u1]);
  return out;
}

/** A bar fixed to a wall, given in wall coordinates. */
export function wallBar(kit: Kit, r: RoomDef, side: WallSide, u: number, v: number, w: number, h: number, depth: number, color: number, inset = 0, kind: Surface = 'satin', bevel = 0.008) {
  const f = wallFrame(r, side);
  const p = f.point(u, v, inset - depth / 2);
  const alongX = side === 'n' || side === 's';
  kit.at(0, 0).box(alongX ? w : depth, h, alongX ? depth : w, p.x, v, p.z, color, { surface: kind, bevel });
}

const isOutside = (r: RoomDef, side: WallSide) =>
  ({ n: r.z0 === HOUSE.z0, s: r.z1 === HOUSE.z1, w: r.x0 === HOUSE.x0, e: r.x1 === HOUSE.x1 })[side];

function buildWall(kit: Kit, r: RoomDef, side: WallSide) {
  const f = wallFrame(r, side);
  const ops = r.openings.filter((o) => o.wall === side);
  const inHole = (u: number, v: number) =>
    ops.some((o) => Math.abs(u - o.at) < o.width / 2 && v > o.bottom && v < o.top);
  const us = lines(f.u0, f.u1, 0.14, ops.flatMap((o) => [o.at - o.width / 2, o.at + o.width / 2]));
  const vCuts = ops.flatMap((o) => [o.bottom, o.top]);
  const point = (u: number, v: number) => f.point(u, v);
  surface(kit, r, 'matte', new THREE.Color(r.colors.lower), f.normal, us, lines(0, r.wainscot, 0.14, vCuts), point, () => [0, 0], inHole);
  surface(kit, r, 'paper', new THREE.Color(r.colors.upper), f.normal, us, lines(r.wainscot, r.height, 0.14, vCuts), point, (u, v) => [u / 0.95, v / 0.95], inHole);

  const trim = r.colors.trim;
  for (const [a, b] of spans(f, ops, 0.05, 0.075)) {
    wallBar(kit, r, side, (a + b) / 2, 0, b - a, 0.12, 0.018, trim);
    // Beadboard battens on the lower wall.
    const n = Math.max(1, Math.round((b - a) / 0.3));
    for (let i = 1; i < n; i++) {
      const u = a + ((b - a) * i) / n;
      if (!ops.some((o) => Math.abs(o.at - u) < o.width / 2 + 0.07 && o.bottom < r.wainscot)) wallBar(kit, r, side, u, 0.12, 0.035, r.wainscot - 0.12, 0.009, trim, 0, 'matte', 0.003);
    }
  }
  for (const [a, b] of spans(f, ops, r.wainscot, 0.075)) wallBar(kit, r, side, (a + b) / 2, r.wainscot - 0.025, b - a, 0.05, 0.03, trim);
  for (const [a, b] of spans(f, ops, r.height - 0.05, 0)) wallBar(kit, r, side, (a + b) / 2, r.height - 0.07, b - a, 0.07, 0.045, trim, 0, 'satin', 0.02);

  for (const o of ops) {
    if (o.kind === 'void') continue;
    const depth = o.kind === 'window' ? T + OUTER : T;
    const c = new THREE.Color(trim).multiplyScalar(0.85);
    const u0 = o.at - o.width / 2, u1 = o.at + o.width / 2;
    const reveal = (n: THREE.Vector3, p: (a: number, d: number) => THREE.Vector3, a0: number, a1: number) =>
      surface(kit, r, 'matte', c, n, [a0, a1], [0, depth], p, () => [0, 0]);
    const along = f.point(1, 0).sub(f.point(0, 0));
    reveal(along.clone(), (a, d) => f.point(u0, a, d), o.bottom, o.top);
    reveal(along.clone().negate(), (a, d) => f.point(u1, a, d), o.bottom, o.top);
    reveal(new THREE.Vector3(0, -1, 0), (a, d) => f.point(a, o.top, d), u0, u1);
    if (o.bottom > 0) reveal(new THREE.Vector3(0, 1, 0), (a, d) => f.point(a, o.bottom, d), u0, u1);
    // Casing around the opening.
    const h = o.top - o.bottom;
    wallBar(kit, r, side, u0 - 0.035, o.bottom, 0.07, h, 0.026, trim);
    wallBar(kit, r, side, u1 + 0.035, o.bottom, 0.07, h, 0.026, trim);
    wallBar(kit, r, side, o.at, o.top, o.width + 0.18, 0.085, 0.034, trim);
  }

  // Collision: solid wall, split wherever there is a way through.
  const alongX = side === 'n' || side === 's';
  const thick = isOutside(r, side) ? 0.3 : T;
  const solid = (a: number, b: number, y0: number, y1: number, seeThrough = false) => {
    if (b - a < 0.001 || y1 - y0 < 0.001) return;
    const p = f.point(a, y0), q = f.point(b, y1, thick);
    kit.world.add(alongX
      ? { x0: a, x1: b, y0: p.y, y1: q.y, z0: Math.min(p.z, q.z), z1: Math.max(p.z, q.z), seeThrough }
      : { z0: a, z1: b, y0: p.y, y1: q.y, x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), seeThrough });
  };
  // Openings can sit above one another, so work through the wall column by column.
  const gaps = ops.filter((o) => o.kind !== 'window');
  const cuts = [f.u0 - T, f.u1 + T, ...gaps.flatMap((o) => [o.at - o.width / 2, o.at + o.width / 2])].sort((a, b) => a - b);
  for (let i = 0; i < cuts.length - 1; i++) {
    const mid = (cuts[i] + cuts[i + 1]) / 2;
    let y = 0;
    for (const o of gaps.filter((o) => Math.abs(mid - o.at) < o.width / 2).sort((a, b) => a.bottom - b.bottom)) {
      solid(cuts[i], cuts[i + 1], y, o.bottom);
      y = o.top;
    }
    solid(cuts[i], cuts[i + 1], y, r.height);
  }
}


/** Floor, ceiling, walls, trim and wall colliders. Call after furnishing so the contact shadows know what is there. */
export function buildRoomShell(kit: Kit, r: RoomDef, creaks: CreakPatch[]) {
  if (r.floor === 'wood') plankFloor(kit, r, creaks);
  else if (r.floor === 'tile') tileFloor(kit, r);
  else carpetFloor(kit, r);
  surface(kit, r, 'matte', new THREE.Color(r.colors.ceiling), new THREE.Vector3(0, -1, 0),
    lines(r.x0 + T, r.x1 - T, 0.3), lines(r.z0 + T, r.z1 - T, 0.3),
    (u, v) => new THREE.Vector3(u, r.floorY + r.height, v), () => [0, 0]);
  for (const s of ['n', 's', 'e', 'w'] as const) buildWall(kit, r, s);
}
