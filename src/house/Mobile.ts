import * as THREE from 'three';
import type { House } from './House';
import { Kit } from './Kit';
import { ROOMS } from './layout';
import { SPILL_SLOT, type RoomLight } from './lights';
import { RoomContext } from './RoomContext';
import { StaticBatch } from './StaticBatch';

/** For things that travel between rooms: modelled with the same kit, lit by whichever room they are in. */
export class Mobile {
  private ctx: RoomContext;
  /** A lamp that travels with this thing and lights only it. */
  glow: RoomLight | null = null;

  constructor(private house: House) {
    this.ctx = new RoomContext(ROOMS[0], house);
  }

  /** One movable piece, modelled around its own origin. */
  part(build: (k: Kit) => void): THREE.Group {
    const batch = new StaticBatch();
    build(new Kit(this.ctx, batch, false));
    return batch.build(this.ctx.surfaces, false);
  }

  lightFrom(p: THREE.Vector3) {
    this.ctx.lights.copy(this.house.rooms.get(this.house.roomAt(p.x, p.y, p.z))!.lights);
    if (this.glow) this.ctx.lights.write(SPILL_SLOT, this.glow);
  }
}
