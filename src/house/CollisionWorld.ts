export interface Collider {
  x0: number; x1: number;
  y0: number; y1: number;
  z0: number; z1: number;
}

/** Axis-aligned boxes with height, so the player can crawl under beds and tables. */
export class CollisionWorld {
  readonly boxes: Collider[] = [];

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
