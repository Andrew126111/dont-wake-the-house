import * as THREE from 'three';
import { Humanoid } from '../characters/Humanoid';
import { CONFIG } from '../config';
import { damp } from '../core/math';
import { UP } from '../house/layout';
import type { Items } from '../items/Items';
import type { Listener, Noise, NoiseSystem } from '../noise/NoiseSystem';
import { Fsm } from './Fsm';
import { Mover } from './Mover';
import { NavGrid } from './NavGrid';
import type { World } from './Parent';

const T = CONFIG.ai.ellie, LIE = 3.4;
export type SisterState = 'asleep' | 'stirring' | 'confronting' | 'waiting' | 'munching' | 'telling' | 'returning';

/** Ellie, six. Cannot be fought or fooled, only bribed. */
export class Sister implements Listener {
  readonly rig: Humanoid;
  readonly mover: Mover;
  readonly fsm: Fsm<SisterState>;
  arousal = 0;
  /** Seconds left before she tells. */
  patience = 0;
  paidOff = false;
  told = false;
  private cookie: THREE.Object3D;
  private breath = 2;
  private crunch = 0;
  private reminded = 0;
  private bed;

  constructor(private w: World, noise: NoiseSystem, items: Items, note: (t: string) => void) {
    const { house } = w, lie = house.marks.get('sibling-bed')!.clone().setY(UP + 0.7);
    // Her bed stands with its head to the north; she climbs out on the west side.
    this.bed = { lie, edge: new THREE.Vector3(12.7, UP + 0.72, 1.35), stand: new THREE.Vector3(12.3, UP, 1.35), along: 0, out: -Math.PI / 2 };
    this.rig = new Humanoid(house, { height: 1.12, skin: 0xf0c3a2, hair: 0xb5633a, hairStyle: 'braids', top: 0xd98fa8, trim: 0xf6ead6, bottoms: 0xe6b9c6, shoes: 0xc56b8a, robe: 0xd98fa8, build: 1.12, head: 1.5 });
    this.rig.bed = this.bed;
    this.rig.quilt = house.things.get('quilt-ellie') ?? null;
    this.rig.up = 0;
    this.rig.asleep = true;
    this.rig.place(this.bed.stand, this.bed.out);
    this.rig.onStep = (p) => w.foley.tread(p, 'bare', 0.6);
    this.mover = new Mover(house, new NavGrid(house, 0.18, 1.1), this.rig, 4.2);
    this.mover.speed = T.walk;
    this.cookie = this.rig.lit.part((k) => {
      k.cyl(0.035, 0.035, 0.012, 0, 0, 0, 0xb9733f, { rot: [Math.PI / 2, 0, 0] }, 16);
      for (let i = 0; i < 6; i++) k.ball(0.0045, Math.cos(i) * 0.02, Math.sin(i * 1.7) * 0.02, 0.013, [0xb5303a, 0x3f6b50, 0xf4f1ea][i % 3], {}, 1);
    });
    this.cookie.visible = false;
    this.rig.object.add(this.cookie);
    const self = this;
    house.interactables.push({
      get pos() { return self.rig.head; },
      radius: 0.24, reach: 1.6, priority: 0.2,
      prompt: () => (!this.awake || this.paidOff ? null : items.bag.cookie ? 'Give Ellie the cookie' : 'Whisper to Ellie'),
      use: () => {
        if (!items.bag.cookie) return this.say('mutter', 'No cookie, no deal.');
        items.spend('cookie');
        this.fsm.go('munching');
      },
    });
    this.fsm = new Fsm<SisterState>({
      asleep: {
        enter: () => { this.rig.asleep = true; this.rig.up = 0; this.arousal = 0; },
        update: (dt) => {
          this.arousal = Math.max(0, this.arousal - T.calm * dt);
          this.breath -= dt;
          if (this.breath < 0) { this.breath = 3.6; w.audio.play('breath-out', { pos: this.rig.head, gain: 0.3, rate: 1.3, near: 1 }); }
          if (this.arousal >= T.stirAt) return 'stirring';
        },
      },
      stirring: {
        enter: () => this.say('hm', 'Mmm…?'),
        update: (dt, t) => {
          this.rig.up = damp(this.rig.up, 0.34, 3, dt);
          if (t > 1.1) this.rig.asleep = false;
          this.rig.scan = Math.sin(t * 1.5) * 0.9;
          if (t < 1.8) return;
          if (this.canSee()) return 'confronting';
          if (t > 6) { this.say('yawn', 'Must be dreaming…'); return 'returning'; }
        },
      },
      confronting: {
        enter: () => {
          this.rig.scan = 0;
          this.rig.asleep = false;
          this.say('ask', 'Hey! Why are you up?');
        },
        update: (dt, t) => {
          if (!this.rise(dt)) return;
          if (this.chase(dt, 1.15) || t > 14) return 'waiting';
        },
      },
      waiting: {
        enter: () => {
          this.patience = T.patience;
          this.reminded = 0;
          this.say('caught', 'Bring me a cookie or I’m telling Mom!');
          note('Ellie wants a cookie from the jar in the kitchen.');
        },
        update: (dt) => {
          this.patience -= dt;
          this.rig.handsOnHips = 1;
          this.rig.lookAt = this.near(5) ? w.kid.head : null;
          if (this.near(3)) this.mover.facePoint(w.kid.head, dt);
          if (this.patience < 40 && this.reminded < 1) { this.reminded = 1; this.say('ask', 'I’m still waiting!'); }
          if (this.patience < 14 && this.reminded < 2) { this.reminded = 2; this.say('ask', 'I’m counting to ten…'); note('Ellie is about to tell.'); }
          if (this.patience <= 0) return 'telling';
        },
        exit: () => { this.rig.handsOnHips = 0; },
      },
      munching: {
        enter: () => {
          this.paidOff = true;
          this.mover.stop();
          this.cookie.visible = true;
          this.crunch = 0.9;
          this.say('yawn', 'Deal. I saw nothing.');
          note('Ellie will keep quiet now.');
        },
        update: (dt, t) => {
          const { rig } = this, f = new THREE.Vector3(Math.sin(rig.yaw), 0, Math.cos(rig.yaw));
          const at = rig.head.clone().addScaledVector(f, 0.15).add(new THREE.Vector3(0, -0.07 + Math.min(0, Math.sin(t * 4)) * 0.05, 0));
          rig.reachRight = at;
          this.cookie.position.copy(at).addScaledVector(f, 0.02);
          this.cookie.rotation.y = rig.yaw;
          this.cookie.scale.setScalar(Math.max(0.3, 1 - t * 0.13));
          this.crunch -= dt;
          if (this.crunch < 0) { this.crunch = 0.75; rig.talking = 0.8; w.audio.play('ellie-munch', { pos: rig.head, gain: 0.45 }); }
          if (t > 5) return 'returning';
        },
        exit: () => { this.rig.reachRight = null; this.cookie.visible = false; },
      },
      telling: {
        enter: () => {
          this.told = true;
          this.rig.handsOnHips = 0;
          w.audio.play('ellie-yell', { pos: this.rig.head, gain: 1, near: 7 });
          w.captions.say('MOM! DAD! Somebody’s out of bed!', this.rig.head, { who: 'Ellie', seconds: 4 });
          this.rig.talking = 1.4;
          noise.emit(this.rig.head, T.yell, 'yell', 'sibling');
        },
        update: (_, t) => {
          if (t > 1.6 && t - _ <= 1.6) noise.emit(this.rig.head, T.yell, 'yell', 'sibling');
          if (t > 3) return 'returning';
        },
      },
      returning: {
        enter: () => { this.rig.scan = 0; this.rig.lookAt = null; if (this.rig.up >= 1) this.mover.goTo(this.bed.stand); },
        update: (dt) => {
          if (this.rig.up >= 1 && this.mover.moving && this.mover.stuck < 5) return;
          if (this.rig.up >= 1 && this.mover.face(this.bed.out, dt) > 0.2) return;
          this.rig.up = Math.max(0, this.rig.up - dt / LIE);
          if (!this.rig.up) return 'asleep';
        },
      },
    }, 'asleep');
  }

  get ears() {
    return this.rig.head;
  }
  get awake() {
    return !this.rig.asleep && this.rig.up > 0.2;
  }
  get wantsCookie() {
    return this.fsm.current === 'waiting';
  }

  private say(kind: 'hm' | 'ask' | 'mutter' | 'caught' | 'yawn', text: string) {
    this.w.audio.play(`ellie-${kind}`, { pos: () => this.rig.head, gain: 0.6, near: 2.4 });
    this.w.captions.say(text, this.rig.head, { who: 'Ellie', seconds: 3 });
    this.rig.talking = 1;
  }

  hear(n: Noise, strength: number) {
    // Fed sisters sleep like stones, and nobody hears a yell they made themselves.
    if (this.paidOff || this.told || n.by === 'sibling' || this.fsm.current !== 'asleep') return;
    this.arousal += strength * T.gain;
  }

  private near(d: number) {
    const k = this.w.kid;
    return Math.abs(k.head.y - this.rig.head.y) < 1.6 && Math.hypot(k.head.x - this.rig.pos.x, k.head.z - this.rig.pos.z) < d;
  }
  private canSee() {
    const k = this.w.kid;
    return !k.hidden && this.near(T.sees) && (k.clear(this.rig.head, k.head) || k.clear(this.rig.head, k.body));
  }

  private rise(dt: number) {
    if (this.rig.up >= 1) return true;
    this.rig.up = Math.min(1, this.rig.up + dt / 2.6);
    if (this.rig.up >= 1) this.rig.place(this.bed.stand, this.bed.out);
    return false;
  }

  private repath = 0;
  /** Pad over to the kid, staying upstairs. True once close. */
  private chase(dt: number, stop: number) {
    const k = this.w.kid.player.pos;
    this.rig.lookAt = this.near(4) ? this.w.kid.head : null;
    if (this.near(stop)) { this.mover.stop(); return true; }
    this.repath -= dt;
    if (this.repath <= 0) { this.repath = 0.5; if (k.y > UP - 0.3) this.mover.goTo(k); }
    return !this.mover.moving && k.y < UP - 0.3;
  }

  update(dt: number) {
    this.fsm.update(dt);
    if (this.rig.up >= 1) this.mover.update(dt);
    this.rig.update(dt);
  }
}
