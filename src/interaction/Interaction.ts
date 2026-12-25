import * as THREE from 'three';
import type { Input } from '../core/Input';
import type { Door } from '../house/Door';
import type { House } from '../house/House';
import type { Player } from '../player/Player';
import type { Interactable } from './types';

const REACH = 1.45;

/** Works out what the player is pointing at, and turns E into presses, holds and door pushes. */
export class Interaction {
  focus: Interactable | null = null;
  /** Door currently in hand. */
  held: Door | null = null;
  enabled = true;
  private dir = new THREE.Vector3();
  private to = new THREE.Vector3();

  constructor(private house: House, private player: Player, private onLocked: (d: Door) => void) {
    for (const d of house.doors) {
      const pos = d.handle();
      house.interactables.push({
        pos, radius: 0.2, reach: 1.6, door: d,
        prompt: () => { d.handle(pos); return d.locked ? 'Locked' : this.held === d ? 'Push or pull the mouse, slowly' : 'Hold and move the mouse'; },
      });
    }
  }

  private pick(): Interactable | null {
    const eye = this.player.camera.position;
    this.player.camera.getWorldDirection(this.dir);
    let best: Interactable | null = null, score = 0.16;
    for (const it of this.house.interactables) {
      if (it.door) it.door.handle(it.pos);
      this.to.subVectors(it.pos, eye);
      const d = this.to.length();
      if (d > (it.reach ?? REACH) || d < 0.05) continue;
      const off = Math.max(0, Math.acos(Math.min(1, this.to.dot(this.dir) / d)) - Math.atan(it.radius / d)) - (it.priority ?? 0);
      if (off + (it.priority ?? 0) > 0.16 || off >= score || it.prompt() === null) continue;
      const hit = this.house.world.raycast(eye.x, eye.y, eye.z, it.pos.x, it.pos.y, it.pos.z);
      if (hit < d - 0.32) continue;
      best = it;
      score = off;
    }
    return best;
  }

  drop() {
    if (this.held) this.held.held = false;
    this.held = null;
  }

  /** E was pressed with nothing in reach. */
  onEmpty: () => void = () => {};

  update(input: Input) {
    if (this.held) {
      const d = this.held;
      const far = d.handle(this.to).distanceTo(this.player.camera.position) > 1.9;
      if (!input.held('KeyE') || !this.enabled || far) {
        this.drop();
      } else {
        // Forward always pushes away from you; which way that turns the door depends on your side.
        const [, dy] = input.takeLook();
        const p = d.def.axis === 'x' ? this.player.pos.z : this.player.pos.x;
        const inside = (p > d.def.line ? 1 : 0) === d.def.into;
        d.push(dy * (inside ? 1 : -1) * 7.5);
        this.focus = this.house.interactables.find((i) => i.door === d) ?? null;
        return;
      }
    }
    this.focus = this.enabled ? this.pick() : null;
    if (!input.justPressed('KeyE') || !this.enabled) return;
    if (!this.focus) return this.onEmpty();
    if (this.focus.door) {
      const d = this.focus.door;
      if (d.locked) this.onLocked(d);
      else {
        this.held = d;
        d.held = true;
        d.target = null;
      }
    } else this.focus.use?.();
  }
}
