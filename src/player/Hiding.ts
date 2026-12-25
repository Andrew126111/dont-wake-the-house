import * as THREE from 'three';
import type { Closet, HideZone, House } from '../house/House';
import type { Player } from './Player';

/** Keeps track of whether the kid is tucked away somewhere, and climbs in and out of wardrobes. */
export class Hiding {
  closet: Closet | null = null;
  zone: HideZone | null = null;
  /** Seconds spent hidden so far. */
  time = 0;
  busy = false;
  onRustle: (pos: THREE.Vector3, quiet: boolean) => void = () => {};

  constructor(private house: House, private player: Player) {
    for (const c of house.closets) {
      house.interactables.push({
        pos: c.outside.clone().lerp(c.inside, 0.55).setY(c.outside.y + 1),
        radius: 0.35,
        prompt: () => (this.busy ? null : this.closet ? null : `Hide in ${c.name}`),
        use: () => this.enter(c),
      });
    }
  }

  get hidden() {
    return !!this.closet && !this.busy ? this.closet.name : this.zone && !this.busy ? this.zone.name : null;
  }

  private enter(c: Closet) {
    const p = this.player, quiet = p.stance !== 'walk';
    this.busy = true;
    this.onRustle(c.outside, quiet);
    c.doors.moveTo(1, quiet ? 1.1 : 0.55);
    p.glideTo([c.outside, c.inside], quiet ? 1.9 : 1.15, c.yaw, () => {
      this.closet = c;
      this.busy = false;
      p.perch = { yaw: c.yaw, range: 0.75, eye: 1.02 };
      // Pulled to, with a crack to peek through.
      c.doors.moveTo(0.24, 0.9);
    });
  }

  leave() {
    const c = this.closet, p = this.player;
    if (!c || this.busy) return;
    const quiet = p.stance !== 'walk';
    this.busy = true;
    this.onRustle(c.outside, quiet);
    c.doors.moveTo(1, quiet ? 1.1 : 0.5);
    p.perch = null;
    p.glideTo([c.inside, c.outside], quiet ? 1.5 : 0.9, null, () => {
      this.closet = null;
      this.busy = false;
      c.doors.moveTo(0, quiet ? 1.6 : 0.8);
    });
  }

  update(dt: number) {
    const { x, y, z } = this.player.pos;
    this.zone = this.house.hideAt(x, y, z, this.player.isLow);
    this.time = this.hidden ? this.time + dt : 0;
  }
}
