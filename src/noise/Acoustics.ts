import * as THREE from 'three';
import { CONFIG } from '../config';
import type { House } from '../house/House';
import { DOORS, UP, type RoomId } from '../house/layout';

const N = CONFIG.noise;
/** The gallery and the entry hall share one tall space, so sound treats them as one room. */
const space = (r: RoomId) => (r === 'entry' ? 'hall' : r);

export interface Route {
  /** Straight-line metres. */
  direct: number;
  /** Metres after paying for walls, floors and shut doors. */
  heard: number;
  /** Doorway the sound appears to come from, or null if it arrives straight. */
  via: THREE.Vector3 | null;
}

/**
 * Finds the easiest way for sound to get from one point to another: straight through walls and floors at a cost,
 * or round through the doorways, where a shut door costs extra. The same answer drives hearing and playback.
 */
export class Acoustics {
  private nodes;


  constructor(private house: House) {
    this.nodes = DOORS.map((d) => ({
      def: d,
      pos: d.axis === 'x' ? new THREE.Vector3(d.at, d.floorY + 1, d.line) : new THREE.Vector3(d.line, d.floorY + 1, d.at),
      rooms: d.rooms.map(space),
      door: d.kind === 'door' ? this.house.door(d.id) : null,
    }));
  }

  travel(from: THREE.Vector3, to: THREE.Vector3): Route {
    const h = this.house, a = space(h.roomAt(from.x, from.y - 0.05, from.z)), b = space(h.roomAt(to.x, to.y - 0.05, to.z));
    const direct = from.distanceTo(to);
    if (a === b) return { direct, heard: direct, via: null };

    let walls = 0;
    const fa = from.y > UP - 0.25, fb = to.y > UP - 0.25;
    if (fa === fb) {
      let last = a;
      for (let i = 1; i <= 24; i++) {
        const t = i / 24, r = space(h.roomAt(from.x + (to.x - from.x) * t, from.y - 0.05, from.z + (to.z - from.z) * t));
        if (r !== last) { walls++; last = r; }
      }
    }
    const through = direct + walls * N.wall + (fa !== fb ? N.floor : 0);

    // Dijkstra over doorways.
    const { nodes } = this, cost = nodes.map(() => Infinity), first = nodes.map((_, i) => i), done = new Set<number>();
    const toll = (i: number) => (nodes[i].door ? (1 - nodes[i].door!.openness) * N.shutDoor : 0);
    // Search from the listener so `first` ends up being the doorway nearest their ears.
    nodes.forEach((n, i) => { if (n.rooms.includes(b)) cost[i] = to.distanceTo(n.pos) + toll(i); });
    let best = Infinity, via = -1;
    for (;;) {
      let c = -1;
      for (let i = 0; i < nodes.length; i++) if (!done.has(i) && cost[i] < Infinity && (c < 0 || cost[i] < cost[c])) c = i;
      if (c < 0 || cost[c] >= best) break;
      done.add(c);
      if (nodes[c].rooms.includes(a)) {
        const total = cost[c] + from.distanceTo(nodes[c].pos);
        if (total < best) { best = total; via = first[c]; }
      }
      for (let i = 0; i < nodes.length; i++) {
        if (done.has(i) || !nodes[i].rooms.some((r) => nodes[c].rooms.includes(r))) continue;
        const d = cost[c] + nodes[c].pos.distanceTo(nodes[i].pos) + toll(i);
        if (d < cost[i]) { cost[i] = d; first[i] = first[c]; }
      }
    }
    return best < through ? { direct, heard: best, via: nodes[via].pos } : { direct, heard: through, via: null };
  }
}
