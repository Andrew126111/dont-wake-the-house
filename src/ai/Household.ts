import * as THREE from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import type { Foley } from '../audio/Foley';
import { CONFIG } from '../config';
import { clamp, damp } from '../core/math';
import type { House } from '../house/House';
import { UP, type RoomId } from '../house/layout';
import type { NoiseSystem } from '../noise/NoiseSystem';
import type { Captions } from '../ui/Captions';
import { NavGrid } from './NavGrid';
import { Parent, type World } from './Parent';
import type { Visible } from './Sight';
import { TorchBeam } from './TorchBeam';

/** Everybody else at home. */
export class Household {
  readonly object = new THREE.Group();
  readonly dad: Parent;
  readonly parents: Parent[];
  readonly beam: TorchBeam;
  /** 0 safe, 1 about to be caught. Drives music, breathing and the edges of the screen. */
  danger = 0;
  onCaught: (by: Parent) => void = () => {};
  protected world: World;

  constructor(readonly house: House, audio: AudioEngine, captions: Captions, foley: Foley, noise: NoiseSystem, readonly kid: Visible) {
    const nav = new NavGrid(house, 0.22, 1.7);
    this.world = { house, nav, audio, captions, foley, kid, onCaught: (by) => this.onCaught(by) };
    this.beam = new TorchBeam(house);
    const bed = (id: string, stand: [number, number], out: number, edgeZ: number) => {
      const lie = house.marks.get(id)!.clone().setY(UP + 0.68);
      return { lie, edge: new THREE.Vector3(12.35, UP + 0.72, edgeZ), stand: new THREE.Vector3(stand[0], UP, stand[1]), along: -Math.PI / 2, out };
    };
    this.dad = new Parent(this.world, {
      id: 'dad', name: 'Dad', torch: true, step: 'slipper', tuning: CONFIG.ai.dad,
      bed: bed('dad-bed', [12.35, 6.5], Math.PI, 7.02),
      look: { height: 1.8, skin: 0xd9a283, hair: 0x4a3323, hairStyle: 'short', top: 0x6f8fb3, trim: 0xe9e0cb, bottoms: 0x5d7a9c, shoes: 0x5a3a2a, beard: 0x4a3323, build: 1.12, head: 1.12 },
      sleepSounds: { in: 'snore-in', out: 'snore-out', gain: 0.8, rate: 1, every: 4.2, caption: 'Dad snores' },
      lines: {
        stir: ['Hmf…', 'Mm? …wha…'],
        wake: ['Hello? Is somebody up?', 'What was that?', 'Did you hear that?'],
        noise: ['Hm? What was that?', 'Over there…', 'Now what?'],
        glimpse: ['Who’s there?', 'Hey. Is someone there?', 'I can see something…'],
        arrive: ['Hello…?', 'Anybody in here?', 'Hm.'],
        nothing: ['Must have been the pipes.', 'Just this old house.', 'I’m too tired for this.'],
        caught: ['And what do we think we’re doing?', 'Aha. Back to bed, you.', 'It is the middle of the night.'],
      },
    });
    this.parents = [this.dad];
    for (const p of this.parents) { this.object.add(p.rig.object); noise.listeners.push(p); }
    this.object.add(this.beam.light, this.beam.light.target);
  }

  update(dt: number, seen: Set<RoomId>) {
    this.kid.update();
    for (const p of this.parents) p.update(dt);
    this.show(seen);
    const d = this.dad.rig;
    this.beam.update(dt, d.torch > 0.5, d.torchTip, d.torchDir, seen.has(this.roomOf(d.pos)));
    this.danger = damp(this.danger, this.threat(), 2.5, dt);
  }

  protected roomOf(p: THREE.Vector3) {
    return this.house.roomAt(p.x, p.y, p.z);
  }
  protected show(seen: Set<RoomId>) {
    for (const p of this.parents) p.rig.object.visible = seen.has(this.roomOf(p.rig.pos));
  }

  protected threat() {
    let t = 0;
    for (const p of this.parents) {
      if (p.fsm.current === 'catching') return 1;
      if (p.fsm.current === 'stirring') t = Math.max(t, 0.3);
      if (!p.awake) continue;
      const { heard } = this.world.foley.routeToPlayer(p.rig.head);
      t = Math.max(t, 0.25, clamp(1 - heard / 9, 0, 0.75), 0.4 + p.suspicion * 0.6 * +(p.suspicion > 0.05));
    }
    return t;
  }
}
