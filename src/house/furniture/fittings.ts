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

/** One hanging curtain panel that stirs in the draught. */
export class Curtain {
  private mesh: THREE.Mesh;
  private rest: Float32Array;

  constructor(kit: Kit, r: RoomDef, o: Opening, side: -1 | 1, color: number, width = 0.34) {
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
    this.mesh = new THREE.Mesh(g, kit.room.material({ color, roughness: 0.95, side: THREE.DoubleSide }));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.normal = f.normal;
    this.phase = o.at * 3 + side;
    kit.room.group.add(this.mesh);
    kit.room.house.updaters.push((t) => { if (kit.room.group.visible) this.update(t); });
  }
  private normal: THREE.Vector3;
  private phase: number;

  private update(time: number) {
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

/** Floor-length drapes on a deep pole. Drawn shut, they are a hiding place. */
export class Drapes {
  private meshes: { mesh: THREE.Mesh; side: -1 | 1 }[] = [];
  private shut = 0;
  private sway = 0;
  private readonly f;

  constructor(kit: Kit, private r: RoomDef, private o: Opening, color: number, private depth = 0.42) {
    this.f = wallFrame(r, o.wall);
    const mat = kit.room.material({ color, roughness: 0.95, side: THREE.DoubleSide });
    for (const side of [-1, 1] as const) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 40, 8), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      kit.room.group.add(mesh);
      this.meshes.push({ mesh, side });
    }
    const top = r.height - 0.22;
    wallBar(kit, r, o.wall, o.at, top, o.width + 0.9, 0.026, 0.026, 0xb08c46, -depth, 'metal', 0.01);
    for (const s of [-1, 1]) {
      const a = this.f.point(o.at + s * (o.width / 2 + 0.42), 0, 0), b = this.f.point(o.at + s * (o.width / 2 + 0.42), 0, -depth);
      kit.at(0, 0).tube([[a.x, top + 0.013, a.z], [(a.x + b.x) / 2, top + 0.013, (a.z + b.z) / 2], [b.x, top + 0.013, b.z]], 0.01, 0xb08c46, { surface: 'metal' }, false, 4);
    }
    const house = kit.room.house;
    const pos = this.f.point(o.at, 1.05, -depth);
    const fix = kit.fixture('curtain', 'curtains', pos, (t) => { this.shut = 1 - t; this.shape(0); });
    fix.open = true;
    fix.set(1);
    fix.onMove = (t) => house.windowOpen.set(o.id, t);
    const a = this.f.point(o.at - o.width / 2 - 0.3, 0, 0), b = this.f.point(o.at + o.width / 2 + 0.3, 0, -depth + 0.02);
    house.hides.push({ name: 'behind the curtains', low: false, y0: r.floorY, y1: r.floorY + 0.5, x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), ready: () => !fix.open && fix.t < 0.1 });
    house.updaters.push((time) => {
      // Stir in the draught, and bulge if the player brushes past.
      this.sway = Math.sin(time * 0.8 + o.at) * 0.012;
      if (kit.room.group.visible) this.shape(time);
    });
  }

  private shape(time: number) {
    const { o, r, f } = this;
    const top = r.height - 0.23, bottom = 0.02;
    for (const { mesh, side } of this.meshes) {
      const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const span = 0.32 + (o.width / 2 + 0.06) * this.shut;
      const folds = 7, amp = 0.05 - 0.028 * this.shut;
      for (let j = 0; j <= 8; j++)
        for (let i = 0; i <= 40; i++) {
          const s = i / 40, t = j / 8;
          const p = f.point(o.at + side * (o.width / 2 + 0.38 - s * span), top + (bottom - top) * t, -this.depth - Math.sin(s * Math.PI * 2 * folds) * amp * (0.6 + 0.4 * t) - this.sway * t * t * Math.sin(s * 3 + time * 0.3));
          pos.setXYZ(j * 41 + i, p.x, p.y, p.z);
        }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingSphere();
    }
  }
}
