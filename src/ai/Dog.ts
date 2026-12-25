import * as THREE from 'three';
import type { SoundName } from '../audio/sounds';
import { Hound } from '../characters/Hound';
import { CONFIG } from '../config';
import { damp } from '../core/math';
import type { Items } from '../items/Items';
import type { Listener, Noise, NoiseSystem } from '../noise/NoiseSystem';
import { Fsm } from './Fsm';
import { Mover } from './Mover';
import { NavGrid } from './NavGrid';
import type { World } from './Parent';

const T = CONFIG.ai.dog;
export type DogState = 'asleep' | 'waking' | 'alert' | 'growling' | 'barking' | 'happy' | 'moving';
const BEDS = ['dog-bed-living', 'dog-bed-kitchen', 'dog-bed-passage'];

/** Biscuit. Hears well, smells better, and can be bought. */
export class Dog implements Listener {
  readonly rig: Hound;
  readonly mover: Mover;
  readonly fsm: Fsm<DogState>;
  arousal = 0;
  /** Seconds of goodwill left from the last treat. */
  happy = 0;
  growl = 0;
  barks = 0;
  private memory: THREE.Vector3 | null = null;
  private breath = 1;
  private wander: number;
  private lost = 0;
  private barkT = 0;
  private bed: string;
  private follow = 0;
  private repath = 0;
  private settled = 0;

  constructor(private w: World, noise: NoiseSystem, items: Items, note: (t: string) => void) {
    const { house, audio, captions } = w;
    this.rig = new Hound(house);
    this.rig.onStep = (p) => w.foley.tread(p, 'paw', 0.7);
    this.mover = new Mover(house, new NavGrid(house, 0.17, 0.62, (_, y) => y < 0.05), this.rig, 5, false);
    this.mover.tidy = false;
    this.bed = BEDS[Math.floor(house.rnd() * BEDS.length)];
    const at = house.marks.get(this.bed)!;
    this.rig.place(at.clone().setY(0), house.rnd() * 6.28);
    this.wander = this.nextWander();
    const self = this;
    house.interactables.push({
      get pos() { return self.rig.head; },
      radius: 0.2, reach: 1.5, priority: 0.2,
      prompt: () => (this.happy > 0 ? 'Pet Biscuit' : this.rig.asleep ? null : items.bag.treat ? 'Give Biscuit a treat' : null),
      use: () => {
        if (this.happy <= 0) {
          items.spend('treat');
          this.happy = CONFIG.items.treatCalm;
          this.follow = 22;
          audio.play('crunch', { pos: this.rig.head, gain: 0.6 });
          captions.say('Biscuit crunches happily', this.rig.head);
          note('Biscuit is your best friend for a while.');
          this.fsm.go('happy');
        } else {
          audio.play('whine', { pos: this.rig.head, gain: 0.25, rate: 1.15 });
          this.rig.wag = 1;
          this.follow = Math.max(this.follow, 6);
        }
      },
    });
    this.fsm = new Fsm<DogState>({
      asleep: {
        enter: () => { this.rig.asleep = true; this.arousal = 0; this.rig.wag = 0; this.rig.lookAt = null; this.wander = this.nextWander(); },
        update: (dt) => {
          this.rig.up = Math.max(0, this.rig.up - dt / 1.6);
          this.arousal = Math.max(0, this.arousal - T.calm * dt);
          this.breath -= dt;
          if (this.breath < 0) { this.breath = 3.7; this.sound('dog-breath', 0.5, 1.6); captions.say('A dog breathing', this.rig.head, { gap: 45 }); }
          this.wander -= dt;
          if (this.arousal >= T.wakeAt) return 'waking';
          if (this.wander < 0) return 'moving';
        },
      },
      waking: {
        enter: () => { this.rig.asleep = false; this.sound('sniff', 0.5); captions.say('Biscuit lifts his head', this.rig.head); },
        update: (_, t) => {
          this.rig.lookAt = this.memory;
          if (t > 1.6) return this.happy > 0 ? 'happy' : 'alert';
        },
      },
      alert: {
        enter: () => { this.settled = 0; if (this.memory && Math.hypot(this.memory.x - this.rig.pos.x, this.memory.z - this.rig.pos.z) > 1.4) this.go(this.memory, T.walk); },
        update: (dt) => {
          this.stand(dt);
          if (this.notices()) return 'growling';
          if (this.mover.moving && !this.mover.blocked && this.mover.stuck < 2) { this.rig.sniff = 0; return; }
          this.mover.stop();
          if (!this.settled) this.sound('sniff', 0.45);
          this.settled += dt;
          this.rig.sniff = damp(this.rig.sniff, 1, 4, dt);
          this.rig.lookAt = null;
          if (this.settled > 4.5) return 'moving';
        },
        exit: () => { this.rig.sniff = 0; },
      },
      growling: {
        enter: () => {
          this.growl = 0;
          this.lost = 0;
          this.mover.stop();
          this.sound('growl', 0.7, 3);
          captions.say('Biscuit growls', this.rig.head, { seconds: 3 });
          if (items.bag.treat) note('A treat would calm him down.');
        },
        update: (dt) => {
          this.stand(dt);
          const k = w.kid, was = this.growl;
          this.rig.menace = 1;
          this.rig.lookAt = k.head;
          this.mover.facePoint(k.head, dt);
          this.growl += dt * (this.distance() < 1.6 ? 1.25 : 1);
          if (Math.floor(was / 1.5) !== Math.floor(this.growl / 1.5)) this.sound('growl', 0.8, 3);
          this.lost = this.notices(1.6) ? 0 : this.lost + dt;
          if (this.lost > 1.4) return 'alert';
          if (this.growl > T.growl) return 'barking';
        },
        exit: () => { this.rig.menace = 0; },
      },
      barking: {
        enter: () => { this.barks = 0; this.barkT = 0; },
        update: (dt) => {
          this.rig.menace = 0.6;
          this.rig.lookAt = w.kid.head;
          this.mover.facePoint(w.kid.head, dt);
          this.barkT -= dt;
          if (this.barkT < 0) {
            if (this.barks >= 4) { this.memory = null; return 'moving'; }
            this.barks++;
            this.barkT = this.barks % 2 ? 0.42 : 1.1;
            this.rig.jaw = 1.3;
            this.sound('bark', 1, 7);
            captions.say('Biscuit barks', this.rig.head, { gap: 3 });
            noise.emit(this.rig.head, T.bark, 'bark', 'dog');
          }
        },
        exit: () => { this.rig.menace = 0; },
      },
      happy: {
        enter: () => { this.mover.stop(); this.rig.sniff = 0; this.rig.asleep = false; this.rig.wag = 1; },
        update: (dt) => {
          this.stand(dt);
          this.follow -= dt;
          const d = this.distance();
          this.rig.lookAt = d < 4 ? w.kid.head : null;
          this.rig.wag = d < 2.5 ? 1 : 0.35;
          if (this.follow < 0) return 'moving';
          this.repath -= dt;
          if (d > 1.5 && this.repath < 0) { this.repath = 0.6; if (w.kid.player.pos.y < 1) this.go(w.kid.player.pos, d > 3 ? T.trot : T.walk); }
          if (d < 1.1) { this.mover.stop(); this.mover.facePoint(w.kid.head, dt); }
        },
      },
      moving: {
        enter: () => {
          // On his way to bed he noses doors open. Otherwise a shut door stops him.
          this.mover.opensDoors = true;
          this.rig.asleep = false;
          this.rig.lookAt = null;
          this.rig.wag = this.happy > 0 ? 0.4 : 0;
          const options = BEDS.filter((b) => b !== this.bed).sort(() => Math.random() - 0.5);
          for (const b of [...options, this.bed]) {
            const p = house.marks.get(b)!;
            if (this.go(p, T.walk) && !this.mover.blocked) { this.bed = b; break; }
            this.mover.stop();
          }
          if (this.rig.up < 0.3) captions.say('Claws click on the floor', this.rig.head, { gap: 20 });
        },
        update: (dt) => {
          this.stand(dt);
          if (this.happy <= 0 && this.notices()) return 'growling';
          if (this.mover.moving && !this.mover.blocked && this.mover.stuck < 3) return;
          this.mover.stop();
          return 'asleep';
        },
        exit: () => { this.mover.opensDoors = false; },
      },
    }, 'asleep');
  }

  get ears() {
    return this.rig.head;
  }
  private nextWander() {
    return T.wander[0] + Math.random() * (T.wander[1] - T.wander[0]);
  }
  private sound(name: SoundName, gain: number, near = 1.8) {
    this.w.audio.play(name, { pos: () => this.rig.head, gain, near, rate: 0.95 + Math.random() * 0.1 });
  }
  private distance() {
    const k = this.w.kid.player.pos, p = this.rig.pos;
    return Math.abs(k.y - p.y) > 1.2 ? 99 : Math.hypot(k.x - p.x, k.z - p.z);
  }
  /** Sees or smells the kid. Hiding places help, but not against a nose right outside. */
  private notices(more = 0) {
    const k = this.w.kid, d = this.distance();
    if (this.happy > 0 || d > T.notices + more) return false;
    if (k.hidden) return d < 0.7;
    return k.clear(this.rig.head, k.head) || k.clear(this.rig.head, k.body);
  }
  private go(p: THREE.Vector3, speed: number) {
    this.mover.speed = speed;
    return this.mover.goTo(p.clone().setY(0));
  }
  private stand(dt: number) {
    this.rig.up = Math.min(1, this.rig.up + dt / 1.1);
  }

  hear(n: Noise, strength: number) {
    if (n.by === 'dog') return;
    const s = this.fsm.current;
    // A nice noise in another room is worth a look, treat or no treat.
    if (n.pos.y < 2.5) this.memory = n.pos.clone();
    if (s === 'asleep') this.arousal += strength * T.gain * (this.happy > 0 ? 0.3 : 1);
    else if (n.by === 'thrown' && strength > 0.15 && (s === 'alert' || s === 'growling' || s === 'moving')) this.fsm.go('alert');
  }

  update(dt: number) {
    this.happy = Math.max(0, this.happy - dt);
    this.fsm.update(dt);
    if (this.rig.up >= 0.95) this.mover.update(dt);
    this.rig.update(dt);
  }
}
