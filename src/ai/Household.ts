import * as THREE from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import type { Foley } from '../audio/Foley';
import { CONFIG } from '../config';
import { clamp, damp } from '../core/math';
import type { House } from '../house/House';
import { UP, type RoomId } from '../house/layout';
import type { NoiseSystem } from '../noise/NoiseSystem';
import type { Captions } from '../ui/Captions';
import type { Items } from '../items/Items';
import { Dog } from './Dog';
import { WaterTrip } from './Kitchen';
import { NavGrid } from './NavGrid';
import { Parent, type World } from './Parent';
import type { Visible } from './Sight';
import { Sister } from './Sister';
import { TorchBeam } from './TorchBeam';

/** Everybody else at home. */
export class Household {
  readonly object = new THREE.Group();
  readonly dad: Parent;
  readonly mom: Parent;
  readonly parents: Parent[];
  readonly ellie: Sister;
  readonly dog: Dog;
  /** Times somebody nearly had you. */
  closeCalls = 0;
  private worried = false;
  private water: number;
  readonly beam: TorchBeam;
  /** 0 safe, 1 about to be caught. Drives music, breathing and the edges of the screen. */
  danger = 0;
  onCaught: (by: Parent) => void = () => {};
  protected world: World;
  get nav() {
    return this.world.nav;
  }

  constructor(readonly house: House, audio: AudioEngine, captions: Captions, foley: Foley, noise: NoiseSystem, items: Items, note: (t: string) => void, readonly kid: Visible) {
    const nav = new NavGrid(house, 0.22, 1.7);
    this.world = { house, nav, audio, captions, foley, kid, onCaught: (by) => this.onCaught(by) };
    this.beam = new TorchBeam(house);
    const bed = (id: string, stand: [number, number], out: number, edgeZ: number) => {
      const lie = house.marks.get(id)!.clone().setY(UP + 0.68);
      return { lie, edge: new THREE.Vector3(12.35, UP + 0.72, edgeZ), stand: new THREE.Vector3(stand[0], UP, stand[1]), along: -Math.PI / 2, out };
    };
    this.dad = new Parent(this.world, {
      id: 'dad', name: 'Dad', torch: true, lamps: false, step: 'slipper', tuning: CONFIG.ai.dad,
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
    this.mom = new Parent(this.world, {
      id: 'mom', name: 'Mom', torch: false, lamps: true, step: 'bare', tuning: CONFIG.ai.mom,
      bed: bed('mom-bed', [12.35, 9.25], 0, 8.76),
      look: { height: 1.68, skin: 0xe6b594, hair: 0x7a3f24, hairStyle: 'bun', top: 0xe9dfcf, trim: 0xf3e9d6, bottoms: 0xe9dfcf, shoes: 0xa86a72, robe: 0xa3566a, build: 1, head: 1.12, glasses: true },
      sleepSounds: { in: 'breath-in', out: 'breath-out', gain: 0.4, rate: 0.8, every: 4.8, caption: 'Mom breathes softly' },
      lines: {
        stir: ['Mm…?', 'Hm…'],
        wake: ['I heard something.', 'Is that you, sweetheart?', 'What’s that noise?'],
        noise: ['What was that?', 'Hm? Over there?'],
        glimpse: ['Who is that?', 'Sweetheart?', 'Is someone there?'],
        arrive: ['Hello?', 'Anyone up?'],
        nothing: ['I’m hearing things.', 'It’s only the wind.', 'Back to bed.'],
        caught: ['Oh no you don’t. Bed.', 'And where are you going?', 'It’s not morning yet, sweetheart.'],
      },
    });
    this.parents = [this.dad, this.mom];
    this.water = CONFIG.ai.mom.water[0] + house.rnd() * (CONFIG.ai.mom.water[1] - CONFIG.ai.mom.water[0]);
    this.ellie = new Sister(this.world, noise, items, note);
    this.dog = new Dog(this.world, noise, items, note);
    for (const p of [this.ellie, this.dog]) { this.object.add(p.rig.object); noise.listeners.push(p); }
    for (const p of this.parents) { this.object.add(p.rig.object); noise.listeners.push(p); }
    this.object.add(this.beam.light, this.beam.light.target);
  }

  update(dt: number, seen: Set<RoomId>, playing = true) {
    this.kid.update();
    // One worried grown-up at a time: the other mostly leaves it to them.
    this.dad.heed = this.mom.awake ? 0.3 : 1;
    this.mom.heed = this.dad.awake ? 0.25 : 1;
    if (playing) this.water -= dt;
    if (this.water <= 0 && this.mom.fsm.current === 'asleep' && this.dad.fsm.current === 'asleep' && this.mom.arousal < 0.1) {
      this.water = CONFIG.ai.mom.water[0] + Math.random() * (CONFIG.ai.mom.water[1] - CONFIG.ai.mom.water[0]) + 60;
      this.mom.errand = new WaterTrip(this.mom);
    }
    for (const p of [...this.parents, this.ellie, this.dog]) p.update(dt);
    const s = Math.max(...this.parents.map((p) => p.suspicion));
    if (s > 0.45) this.worried = true;
    else if (s < 0.05 && this.worried) { this.worried = false; this.closeCalls++; }
    this.show(seen);
    const d = this.dad.rig;
    this.beam.update(dt, d.torch > 0.5, d.torchTip, d.torchDir, seen.has(this.roomOf(d.pos)));
    this.danger = damp(this.danger, this.threat(), 2.5, dt);
  }

  /** Something woke Mom gently. She will want a glass of water. */
  thirsty() {
    this.water = Math.min(this.water, 2.5);
  }

  protected roomOf(p: THREE.Vector3) {
    return this.house.roomAt(p.x, p.y, p.z);
  }
  protected show(seen: Set<RoomId>) {
    for (const p of [...this.parents, this.ellie, this.dog]) p.rig.object.visible = seen.has(this.roomOf(p.rig.pos));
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
    const d = this.dog.fsm.current;
    if (d === 'growling' || d === 'barking') t = Math.max(t, 0.45 + this.dog.growl * 0.1);
    if (this.ellie.wantsCookie) t = Math.max(t, this.ellie.patience < 15 ? 0.5 : 0.15);
    return Math.min(t, 1);
  }

  /** A locked door opened: there is more house to search. */
  rescan() {
    this.world.nav.scan();
    this.dog.mover.nav.scan();
    this.ellie.mover.nav.scan();
  }
}
