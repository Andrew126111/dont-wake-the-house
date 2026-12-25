import * as THREE from 'three';
import type { House } from '../house/House';
import { HOUSE, STAIRS, UP } from '../house/layout';
import { onStairs, stairHeight } from '../house/Stairs';

const CELL = 0.2;
const W = Math.round((HOUSE.x1 - HOUSE.x0) / CELL), H = Math.round((HOUSE.z1 - HOUSE.z0) / CELL);
const LAYER = W * H;
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]] as const;

/**
 * Walkable floor for one body size: two grids, one per storey, joined by the stairs.
 * The staircase belongs to the upper grid; its bottom step links to the entry hall below.
 */
export class NavGrid {
  /** 0 blocked, otherwise 1 + how tight the cell is. */
  private cost = new Float32Array(LAYER * 2);

  constructor(private house: House, readonly radius: number, private height: number, private allowed: (x: number, y: number, z: number) => boolean = () => true) {
    this.scan();
  }

  /** Look at the house again, for example after a locked door opens. */
  scan() {
    const { house, radius, height, allowed } = this;
    this.cost.fill(0);
    const world = house.world;
    const solid = world.boxes.filter((b) => !b.moving);
    const free = (x: number, z: number, r: number, y0: number, y1: number) =>
      !solid.some((b) => {
        if (b.y1 <= y0 || b.y0 >= y1) return false;
        const dx = x - Math.min(b.x1, Math.max(b.x0, x)), dz = z - Math.min(b.z1, Math.max(b.z0, z));
        return dx * dx + dz * dz < r * r;
      });
    const locked = house.doors.filter((d) => d.locked || d.def.id === 'stair-cupboard');
    // Where each door will stand once open: walk around it, not through it.
    const leaves = house.doors.filter((d) => !locked.includes(d)).map((d) => ({ y: d.def.floorY, s: d.segment(1.5) }));
    const byLeaf = (x: number, y: number, z: number) =>
      leaves.some(({ y: fy, s: [ax, az, bx, bz] }) => {
        if (Math.abs(fy - y) > 0.5) return false;
        const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - ax - dx * t, z - az - dz * t) < radius + 0.02;
      });
    for (let layer = 0; layer < 2; layer++)
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
          const stair = onStairs(x, z);
          if (layer === 0 && (stair || (x < STAIRS.x0 && z > STAIRS.z0 && z < STAIRS.z1))) continue;
          if (layer === 1 && !stair && z > STAIRS.z1 && x < 7.6) continue; // open air above the entry hall
          const y = layer ? (stair ? stairHeight(x) : UP) : 0;
          if (!allowed(x, y, z) || !free(x, z, radius, y + 0.22, y + height)) continue;
          if (locked.some((d) => Math.abs(d.def.floorY - y) < 0.5 && Math.abs(d.center.x - x) < 0.5 && Math.abs(d.center.z - z) < 0.5)) continue;
          this.cost[layer * LAYER + j * W + i] = byLeaf(x, y, z) ? 9 : free(x, z, radius + 0.16, y + 0.22, y + height) ? 1 : 2.1;
        }
  }

  private index(x: number, y: number, z: number) {
    const i = Math.min(W - 1, Math.max(0, Math.floor(x / CELL))), j = Math.min(H - 1, Math.max(0, Math.floor(z / CELL)));
    const up = y > UP / 2 || (onStairs(x, z) && Math.abs(y - stairHeight(x)) < 0.6);
    return (up ? LAYER : 0) + j * W + i;
  }

  private point(n: number, out = new THREE.Vector3()) {
    const c = n % LAYER, x = ((c % W) + 0.5) * CELL, z = (Math.floor(c / W) + 0.5) * CELL;
    return out.set(x, n >= LAYER ? (onStairs(x, z) ? stairHeight(x) : UP) : 0, z);
  }

  walkable(x: number, y: number, z: number) {
    return this.cost[this.index(x, y, z)] > 0;
  }

  /** Closest open cell on the same floor, searching outwards. */
  nearest(x: number, y: number, z: number, max = 2): THREE.Vector3 | null {
    const n = this.closest(x, y, z, max);
    return n < 0 ? null : this.point(n);
  }

  private closest(x: number, y: number, z: number, max = 2) {
    const start = this.index(x, y, z);
    if (this.cost[start]) return start;
    const base = start >= LAYER ? LAYER : 0, c = start % LAYER, ci = c % W, cj = Math.floor(c / W);
    let best = -1, bestD = Infinity;
    const r = Math.ceil(max / CELL);
    for (let j = Math.max(0, cj - r); j <= Math.min(H - 1, cj + r); j++)
      for (let i = Math.max(0, ci - r); i <= Math.min(W - 1, ci + r); i++) {
        const n = base + j * W + i;
        if (!this.cost[n]) continue;
        const d = Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z);
        if (d < bestD && d <= max) { bestD = d; best = n; }
      }
    return best;
  }

  private neighbours(n: number, visit: (m: number, d: number) => void) {
    const layer = n >= LAYER ? LAYER : 0, c = n - layer, i = c % W, j = Math.floor(c / W);
    for (const [di, dj, d] of DIRS) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= W || b >= H) continue;
      let m = layer + b * W + a;
      const x = (i + 0.5) * CELL, nx = (a + 0.5) * CELL, z = (j + 0.5) * CELL, nz = (b + 0.5) * CELL;
      const s = onStairs(x, z), t = onStairs(nx, nz);
      // Step on or off the bottom of the stairs, changing layer.
      if (layer && s && !t && nx > STAIRS.x1) { if (dj) continue; m -= LAYER; }
      else if (!layer && t) { if (dj || x < STAIRS.x1) continue; m += LAYER; }
      else if (layer && s !== t && nx > STAIRS.x0 && x > STAIRS.x0) continue; // no climbing over the banister
      if (!this.cost[m]) continue;
      if (di && dj && (!this.cost[layer + j * W + a] || !this.cost[layer + b * W + i])) continue; // no cutting corners
      visit(m, d * CELL);
    }
  }

  /** A* followed by string pulling. Empty when unreachable. */
  path(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
    const a = this.closest(from.x, from.y, from.z), b = this.closest(to.x, to.y, to.z);
    if (a < 0 || b < 0) return [];
    const g = new Float32Array(LAYER * 2).fill(Infinity), prev = new Int32Array(LAYER * 2).fill(-1), done = new Uint8Array(LAYER * 2);
    const goal = this.point(b), p = new THREE.Vector3();
    const h = (n: number) => { this.point(n, p); return Math.hypot(p.x - goal.x, p.z - goal.z) + (n >= LAYER !== b >= LAYER ? 0.5 : 0); };
    // Binary heap of [priority, node].
    const heap: [number, number][] = [];
    const push = (f: number, n: number) => {
      let i = heap.push([f, n]) - 1;
      while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; }
    };
    const pop = () => {
      const top = heap[0][1], last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          let s = i; const l = i * 2 + 1;
          if (l < heap.length && heap[l][0] < heap[s][0]) s = l;
          if (l + 1 < heap.length && heap[l + 1][0] < heap[s][0]) s = l + 1;
          if (s === i) break;
          [heap[s], heap[i]] = [heap[i], heap[s]]; i = s;
        }
      }
      return top;
    };
    g[a] = 0;
    push(h(a), a);
    while (heap.length) {
      const n = pop();
      if (n === b) break;
      if (done[n]) continue;
      done[n] = 1;
      this.neighbours(n, (m, d) => {
        const c = g[n] + d * this.cost[m];
        if (c < g[m]) { g[m] = c; prev[m] = n; push(c + h(m), m); }
      });
    }
    if (a !== b && prev[b] < 0) return [];
    const cells: THREE.Vector3[] = [];
    for (let n = b; n >= 0; n = prev[n]) cells.unshift(this.point(n));
    // Pull the string tight wherever a straight walk is clear.
    const out: THREE.Vector3[] = [];
    let i = 0;
    while (i < cells.length - 1) {
      let k = i + 1;
      for (let j = Math.min(cells.length - 1, i + 40); j > i + 1; j--) if (this.straight(cells[i], cells[j])) { k = j; break; }
      out.push(cells[k]);
      i = k;
    }
    // Finish on the exact spot when it is open floor.
    if (this.cost[this.index(to.x, to.y, to.z)]) {
      if (out.length) out[out.length - 1] = new THREE.Vector3(to.x, goal.y, to.z);
      else out.push(new THREE.Vector3(to.x, goal.y, to.z));
    } else if (!out.length) out.push(goal);
    return out;
  }

  /** True if walking directly between two points stays on open floor of the same storey. */
  straight(a: THREE.Vector3, b: THREE.Vector3) {
    if (onStairs(a.x, a.z) !== onStairs(b.x, b.z)) return false;
    const layer = this.index(a.x, a.y, a.z) >= LAYER;
    if (layer !== this.index(b.x, b.y, b.z) >= LAYER) return false;
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.07);
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      const c = this.cost[(layer ? LAYER : 0) + Math.floor(z / CELL) * W + Math.floor(x / CELL)];
      if (c === 0 || c > 5 || (c > 1 && d > 0.9)) return false;
      if (layer && onStairs(x, z) !== onStairs(a.x, a.z)) return false;
    }
    return true;
  }

  static length(from: THREE.Vector3, path: THREE.Vector3[]) {
    let d = 0, p = from;
    for (const q of path) { d += Math.hypot(q.x - p.x, q.z - p.z); p = q; }
    return d;
  }
}
