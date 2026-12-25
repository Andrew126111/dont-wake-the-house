import * as THREE from 'three';
import type { Kit } from '../Kit';
import type { Opening, RoomDef } from '../layout';
import { wallBar, wallFrame } from '../RoomShell';

/** Sash, glazing bars, snow on the sill and a brass latch, set into the wall opening. */
export function windowFittings(kit: Kit, r: RoomDef, o: Opening) {
  const c = r.colors.trim, depth = 0.09;
  const bar = (u: number, v: number, w: number, h: number, d = 0.035) => wallBar(kit, r, o.wall, u, v, w, h, d, c, depth, 'satin', 0.005);
  const [nx, ny] = o.panes ?? [2, 2];
  const h = o.top - o.bottom, f = 0.045;
  bar(o.at, o.bottom, o.width, f, 0.045);
  bar(o.at, o.top - f, o.width, f, 0.045);
  bar(o.at - o.width / 2 + f / 2, o.bottom, f, h, 0.045);
  bar(o.at + o.width / 2 - f / 2, o.bottom, f, h, 0.045);
  for (let i = 1; i < nx; i++) bar(o.at - o.width / 2 + (o.width * i) / nx, o.bottom, 0.026, h);
  for (let j = 1; j < ny; j++) bar(o.at, o.bottom + (h * j) / ny - 0.013, o.width, 0.026);
  // Inside sill, and snow heaped against the glass outside.
  wallBar(kit, r, o.wall, o.at, o.bottom - 0.03, o.width + 0.08, 0.03, 0.075, c, 0.03);
  const n = Math.round(o.width / 0.11);
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const u = o.at - o.width / 2 + (o.width * (i + 0.5)) / n;
    p.copy(wallFrame(r, o.wall).point(u, 0, 0.175));
    kit.at(0, 0).ball(0.085, p.x, o.bottom + 0.004, p.z, 0xc9d9f5, { scale: [1, 0.55 + 0.35 * Math.abs(Math.sin(i * 1.9)), 0.9] });
  }
}

/** A panelled door standing closed in its frame. */
export function closedDoor(kit: Kit, r: RoomDef, o: Opening, knobSide: 1 | -1) {
  const c = 0xe4dac4, h = o.top;
  const bar = (u: number, v: number, w: number, hh: number, d: number, inset: number, color: number, bevel = 0.006) => wallBar(kit, r, o.wall, u, v, w, hh, d, color, inset, 'satin', bevel);
  bar(o.at, 0.008, o.width - 0.012, h - 0.014, 0.04, 0.05, c);
  for (const s of [-1, 1])
    for (const [v, ph] of [[0.16, 0.62], [0.92, 0.92]]) {
      const u = o.at + s * o.width * 0.225, pw = o.width * 0.33;
      bar(u, v, pw, ph, 0.012, 0.013, 0xc9bea5, 0.004);
      bar(u, v + 0.035, pw - 0.07, ph - 0.07, 0.018, 0.013, c, 0.008);
    }
  const u = o.at + knobSide * (o.width / 2 - 0.075);
  const f = wallFrame(r, o.wall);
  bar(u, 0.88, 0.045, 0.17, 0.008, 0.01, 0xb08c46);
  const k = kit.at(0, 0);
  const p = f.point(u, 0, -0.032), stem = f.point(u, 0, -0.01);
  k.ball(0.031, p.x, 0.97, p.z, 0xc9a04e, { surface: 'metal' }).ball(0.016, stem.x, 0.97, stem.z, 0xc9a04e, { surface: 'metal' }, 1);
  const a = f.point(o.at - o.width / 2, 0, 0.01), b = f.point(o.at + o.width / 2, h, 0.05);
  kit.world.add({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: a.y, y1: b.y, z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) });
}

/** One hanging curtain panel that stirs in the draught. */
export class Curtain {
  readonly mesh: THREE.Mesh;
  private rest: Float32Array;

  constructor(r: RoomDef, o: Opening, side: -1 | 1, color: number, width = 0.34) {
    const f = wallFrame(r, o.wall);
    const top = o.top + 0.13, bottom = Math.max(0.03, o.bottom - 0.3), NU = 30, NV = 10;
    const g = new THREE.PlaneGeometry(1, 1, NU, NV);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const s = pos.getX(i) + 0.5, t = 0.5 - pos.getY(i);
      // Gathered by a tie two thirds of the way down.
      const pinch = 1 - 0.42 * Math.exp(-(((t - 0.62) / 0.16) ** 2));
      const u = o.at + side * (o.width / 2 + 0.13 - s * width * pinch);
      const fold = Math.sin(s * Math.PI * 2 * 4.5) * 0.024 * (0.5 + 0.5 * t);
      const p = f.point(u, top + (bottom - top) * t, -0.085 - fold);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    g.computeVertexNormals();
    this.rest = Float32Array.from(pos.array);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide }));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.normal = f.normal;
    this.phase = o.at * 3 + side;
  }
  private normal: THREE.Vector3;
  private phase: number;

  update(time: number) {
    const pos = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const row = 31, rows = pos.count / row;
    const gust = 0.5 + 0.5 * Math.sin(time * 0.37 + this.phase);
    for (let j = 1; j < rows; j++) {
      const t = j / (rows - 1);
      const d = Math.sin(time * 0.9 + this.phase - t * 2.2) * 0.011 * gust * t * t;
      for (let i = 0; i < row; i++) {
        const k = (j * row + i) * 3;
        pos.array[k] = this.rest[k] + this.normal.x * d;
        pos.array[k + 2] = this.rest[k + 2] + this.normal.z * d;
      }
    }
    pos.needsUpdate = true;
  }
}

export function curtainRod(kit: Kit, r: RoomDef, o: Opening) {
  wallBar(kit, r, o.wall, o.at, o.top + 0.12, o.width + 0.42, 0.022, 0.022, 0xb08c46, -0.075, 'metal', 0.01);
  for (const s of [-1, 1]) {
    const p = wallFrame(r, o.wall).point(o.at + s * (o.width / 2 + 0.22), 0, -0.086);
    kit.at(0, 0).ball(0.026, p.x, o.top + 0.131, p.z, 0xc9a04e, { surface: 'metal' });
  }
}
