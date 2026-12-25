export interface Collider {
  x0: number; x1: number;
  y0: number; y1: number;
  /** Things you can see past, such as railings and glass. */
  seeThrough?: boolean;
  z0: number; z1: number;
  /** Doors, which route planning ignores because people can open them. */
  moving?: boolean;
}

/** Axis-aligned boxes with height, so the player can crawl under beds and tables. */
export class CollisionWorld {
  readonly boxes: Collider[] = [];
  /** Goes up whenever a moving part changes, so cached queries know to refresh. */
  version = 0;

  touch() {
    this.version++;
  }

  add(c: Collider): Collider {
    this.boxes.push(c);
    return c;
  }

  private static hits(b: Collider, x: number, z: number, r: number) {
    const dx = x - Math.min(b.x1, Math.max(b.x0, x));
    const dz = z - Math.min(b.z1, Math.max(b.z0, z));
    return dx * dx + dz * dz < r * r;
  }

  /** True if an upright cylinder overlaps nothing. */
  isFree(x: number, z: number, r: number, y0: number, y1: number) {
    return !this.boxes.some((b) => b.y1 > y0 && b.y0 < y1 && CollisionWorld.hits(b, x, z, r));
  }

  /** Distance along the segment to the first solid box, or Infinity. */
  raycast(ax: number, ay: number, az: number, bx: number, by: number, bz: number, sightOnly = false) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    let best = Infinity;
    for (const b of this.boxes) {
      if (sightOnly && b.seeThrough) continue;
      let t0 = 0, t1 = 1;
      let miss = false;
      for (const [o, d, lo, hi] of [[ax, dx, b.x0, b.x1], [ay, dy, b.y0, b.y1], [az, dz, b.z0, b.z1]] as const) {
        if (Math.abs(d) < 1e-9) {
          if (o < lo || o > hi) { miss = true; break; }
          continue;
        }
        let p = (lo - o) / d, q = (hi - o) / d;
        if (p > q) [p, q] = [q, p];
        if (p > t0) t0 = p;
        if (q < t1) t1 = q;
        if (t0 > t1) { miss = true; break; }
      }
      if (!miss && t0 < best) best = t0;
    }
    return best === Infinity ? Infinity : best * Math.hypot(dx, dy, dz);
  }

  /** Height of the lowest underside above a crawling player, or Infinity. */
  clearance(x: number, z: number, r: number, feet: number, minGap: number) {
    let best = Infinity;
    for (const b of this.boxes) {
      const gap = b.y0 - feet;
      if (gap >= minGap && gap < best && CollisionWorld.hits(b, x, z, r)) best = gap;
    }
    return best;
  }

  /** Move a cylinder and slide along whatever it touches. */
  move(x: number, z: number, dx: number, dz: number, r: number, y0: number, y1: number) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.5)));
    for (let i = 0; i < steps; i++) {
      x += dx / steps;
      z += dz / steps;
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        for (const b of this.boxes) {
          if (b.y1 <= y0 || b.y0 >= y1) continue;
          const cx = Math.min(b.x1, Math.max(b.x0, x));
          const cz = Math.min(b.z1, Math.max(b.z0, z));
          let nx = x - cx;
          let nz = z - cz;
          const d2 = nx * nx + nz * nz;
          if (d2 >= r * r - 1e-9) continue;
          moved = true;
          if (d2 > 1e-10) {
            const d = Math.sqrt(d2);
            nx /= d; nz /= d;
            x = cx + nx * r;
            z = cz + nz * r;
          } else {
            // Centre is inside the box: leave through the nearest face.
            const l = x - b.x0, ri = b.x1 - x, n = z - b.z0, s = b.z1 - z;
            const m = Math.min(l, ri, n, s);
            if (m === l) x = b.x0 - r;
            else if (m === ri) x = b.x1 + r;
            else if (m === n) z = b.z0 - r;
            else z = b.z1 + r;
          }
        }
        if (!moved) break;
      }
    }
    return { x, z };
  }
}
