import * as THREE from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import type { Foley } from '../audio/Foley';
import type { SoundName } from '../audio/sounds';
import { Humanoid, type BedPose, type Look } from '../characters/Humanoid';
import { CONFIG } from '../config';
import { clamp, damp, smoothstep } from '../core/math';
import type { House } from '../house/House';
import type { RoomLight } from '../house/lights';
import type { Noise, Listener } from '../noise/NoiseSystem';
import type { Captions } from '../ui/Captions';
import { Fsm } from './Fsm';
import { Mover } from './Mover';
import type { NavGrid } from './NavGrid';
import { sees, type Visible } from './Sight';

const AI = CONFIG.ai;
export type ParentState = 'asleep' | 'stirring' | 'investigating' | 'searching' | 'returning' | 'routine' | 'catching';
type Line = 'hm' | 'ask' | 'mutter' | 'caught' | 'yawn';

export interface ParentSetup {
  id: 'dad' | 'mom';
  name: string;
  look: Look;
  bed: BedPose;
  tuning: { gain: number; stirAt: number; wakeAt: number; calm: number; walk: number; looks: number; tired: number };
  torch: boolean;
  /** Switches the room light on to look around, instead of carrying a torch. */
  lamps: boolean;
  step: 'slipper' | 'bare';
  sleepSounds: { in: SoundName; out: SoundName; gain: number; rate: number; every: number; caption: string };
  lines: Record<'stir' | 'wake' | 'noise' | 'glimpse' | 'arrive' | 'nothing' | 'caught', string[]>;
  wardrobe?: (parts: Record<string, THREE.Group>) => void;
}

export interface World {
  house: House;
  nav: NavGrid;
  audio: AudioEngine;
  captions: Captions;
  foley: Foley;
  kid: Visible;
  onCaught: (by: Parent) => void;
}

const any = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** A sleeping grown-up: wakes to noise, comes looking, and goes back to bed if there is nothing to find. */
export class Parent implements Listener {
  readonly rig: Humanoid;
  readonly mover: Mover;
  readonly fsm: Fsm<ParentState>;
  /** 0 fast asleep. Reaching `stirAt` makes them stir, `wakeAt` gets them up. */
  arousal = 0;
  /** 0..1, how sure they are that they can see somebody. */
  suspicion = 0;
  /** Where they think the trouble is. */
  memory: THREE.Vector3 | null = null;
  /** Times they have been woken; each one makes them a slightly lighter sleeper. */
  woken = 0;
  /** Runs instead of sleeping when something is due, such as a glass of water. */
  errand: { run(dt: number, t: number): boolean; done(): void } | null = null;
  /** Below 1 while somebody else is already up and dealing with it. */
  heed = 1;
  private lamp: RoomLight | null = null;
  private checkedLamp = '';
  private breathT = 0;
  private breathOut = false;
  private looks: { stand: THREE.Vector3; at: THREE.Vector3; stoop: number }[] = [];
  private lookT = 0;
  private heardAt = -9;
  private time = 0;
  private saidGlimpse = -99;
  private senseT = Math.random() * 0.1;
  private view = 0;
  private startled = 0;

  constructor(readonly w: World, readonly setup: ParentSetup) {
    const { bed, look, tuning } = setup;
    this.rig = new Humanoid(w.house, look, (p) => setup.wardrobe?.(p));
    this.rig.bed = bed;
    this.rig.quilt = w.house.things.get(`quilt-${setup.id}`) ?? null;
    this.rig.up = 0;
    this.rig.asleep = true;
    this.rig.place(bed.stand, bed.out);
    this.rig.onStep = (p) => w.foley.tread(p, setup.step);
    this.mover = new Mover(w.house, w.nav, this.rig);
    this.mover.speed = tuning.walk;
    this.mover.home = w.house.door('parents-hall');
    this.fsm = new Fsm<ParentState>({
      asleep: { enter: () => { this.rig.asleep = true; this.rig.up = 0; this.suspicion = 0; this.memory = null; this.breathT = 1.5; }, update: (dt) => this.asleep(dt) },
      stirring: { enter: () => this.stir(), update: (dt, t) => this.stirring(dt, t) },
      investigating: { enter: (from) => this.setOff(from), update: (dt) => this.investigating(dt) },
      searching: { enter: () => this.planSearch(), update: (dt) => this.searching(dt), exit: (to) => { this.rig.stoop = 0; this.rig.scan = 0; if (to !== 'catching') this.dark(); } },
      returning: { enter: () => this.headHome(), update: (dt) => this.returning(dt) },
      routine: { enter: () => { this.rig.asleep = false; }, update: (dt, t) => this.routine(dt, t), exit: () => { this.errand?.done(); this.errand = null; } },
      catching: { enter: () => { this.mover.stop(); this.rig.stoop = 0; }, update: (dt, t) => this.catching(dt, t) },
    }, 'asleep');
  }

  get ears() {
    return this.rig.head;
  }
  get awake() {
    return !this.rig.asleep && this.rig.up > 0.25;
  }
  get upright() {
    return this.rig.up >= 1;
  }

  say(kind: Line, text: string, rate = 1) {
    this.w.audio.play(`${this.setup.id}-${kind}`, { pos: () => this.rig.head, gain: 0.8, rate, near: 3.4 });
    this.w.captions.say(text, this.rig.head, { who: this.setup.name, seconds: 2.8 });
    this.rig.talking = 1;
  }

  // ---------- Hearing ----------

  hear(n: Noise, strength: number) {
    const { tuning } = this.setup, s = this.fsm.current;
    if (s === 'catching') return;
    if (!this.awake) {
      this.arousal += strength * tuning.gain * this.heed * (s === 'stirring' ? 1.35 : 1) * (1 + this.woken * (1 / tuning.tired - 1));
      this.memory = n.pos.clone();
      return;
    }
    if (strength < AI.notice) return;
    // A distraction replaces an old idea of where the noise was.
    this.memory = n.pos.clone();
    if (this.time - this.heardAt > 3.5) this.say('hm', any(this.setup.lines.noise));
    this.heardAt = this.time;
    if (this.upright && s !== 'investigating') this.fsm.go('investigating');
    else if (s === 'investigating' && this.upright) this.route();
  }

  // ---------- States ----------

  private asleep(dt: number): ParentState | void {
    const { tuning, sleepSounds: z } = this.setup;
    this.arousal = Math.max(0, this.arousal - tuning.calm * dt);
    this.breathT -= dt;
    if (this.breathT <= 0) {
      this.breathOut = !this.breathOut;
      this.w.audio.play(this.breathOut ? z.in : z.out, { pos: this.rig.head, gain: z.gain * (this.breathOut ? 1 : 0.6), rate: z.rate * (0.97 + Math.random() * 0.06), near: 2.6 });
      if (this.breathOut) this.w.captions.say(z.caption, this.rig.head, { gap: 40 });
      this.breathT = z.every * (this.breathOut ? 0.42 : 0.58);
    }
    if (this.arousal >= tuning.stirAt) return 'stirring';
    if (this.errand) return 'routine';
  }

  private stir() {
    this.w.audio.play('step-carpet', { pos: this.rig.pos, gain: 0.5, rate: 0.6 });
    this.say('hm', any(this.setup.lines.stir));
  }

  private stirring(dt: number, t: number): ParentState | void {
    const { tuning } = this.setup;
    // Propped on one elbow, listening.
    this.rig.up = damp(this.rig.up, 0.17, 3, dt);
    if (t > 0.9) this.rig.asleep = false;
    this.rig.scan = Math.sin(t * 1.3) * 0.7;
    this.arousal = Math.max(0, this.arousal - tuning.calm * 1.6 * dt);
    if (this.arousal >= tuning.wakeAt && t > AI.stirLasts) return 'investigating';
    if (t > 6.5 && this.arousal < tuning.wakeAt) {
      this.rig.up = 0;
      this.arousal = Math.min(this.arousal, tuning.stirAt * 0.55);
      return 'asleep';
    }
  }

  private setOff(from: ParentState | null) {
    this.rig.scan = 0;
    this.rig.asleep = false;
    if (from === 'stirring') { this.woken++; this.say('ask', any(this.setup.lines.wake)); }
    if (this.upright) this.route();
  }

  /** Sleepy legs: off the bed over a few seconds, torch in hand. */
  private getUp(dt: number) {
    this.rig.up = Math.min(1, this.rig.up + dt / AI.getUp);
    if (this.rig.up >= 1) {
      this.rig.place(this.setup.bed.stand, this.setup.bed.out);
      this.rig.torch = this.setup.torch ? 1 : 0;
      return true;
    }
    return false;
  }

  private route() {
    const to = this.memory && this.w.nav.nearest(this.memory.x, this.memory.y > 2.75 ? 3 : 0, this.memory.z, 2.5);
    if (!to || !this.mover.goTo(to)) this.mover.stop();
  }

  private investigating(dt: number): ParentState | void {
    if (!this.upright) {
      if (this.getUp(dt)) this.route();
      return;
    }
    if (this.startled > 0) {
      // Freeze and stare at whatever that was.
      this.startled -= dt;
      this.mover.stop();
      if (this.memory) this.mover.facePoint(this.memory, dt);
      if (this.startled <= 0) this.route();
      return;
    }
    this.rig.lookAt = null;
    this.rig.torchTarget = this.memory && this.memory.distanceTo(this.rig.head) < 4 && this.w.kid.clear(this.rig.head, this.memory.clone().setY(this.memory.y + 0.4)) ? this.memory : null;
    if (!this.mover.moving || this.mover.stuck > 2.5) return 'searching';
  }

  /** The light switch of the room they are standing in. */
  private switchHere() {
    const p = this.rig.pos, room = this.w.house.roomAt(p.x, p.y, p.z);
    return this.w.house.switches.find((s) => s.room === room);
  }
  lightUp() {
    const s = this.switchHere();
    if (!s || s.light.on) return;
    s.light.on = true;
    this.lamp = s.light;
    this.w.audio.play('switch', { pos: s.pos, gain: 0.7 });
  }
  dark() {
    if (!this.lamp) return;
    this.lamp.on = false;
    this.lamp = null;
    this.w.audio.play('switch', { pos: this.rig.head, gain: 0.6 });
  }
  /** Lights left burning get switched off, and grumbled about. */
  private saveElectricity() {
    const p = this.rig.pos, room = this.w.house.roomAt(p.x, p.y, p.z);
    if (room === this.checkedLamp) return;
    this.checkedLamp = room;
    const s = this.switchHere();
    if (!s?.light.on) return;
    s.light.on = false;
    this.w.audio.play('switch', { pos: s.pos, gain: 0.7 });
    this.say('mutter', any(['Who left this on?', 'Lights off. Honestly.']));
  }

  /** Pick a few places to look around where the noise was, preferring ones with somewhere to hide. */
  private planSearch() {
    const { house, nav } = this.w, p = this.rig.pos, room = house.roomAt(p.x, p.y, p.z);
    this.say('ask', any(this.setup.lines.arrive), 0.96);
    if (this.setup.lamps) this.lightUp();
    this.looks = [];
    const near = (x: number, z: number) => Math.hypot(x - p.x, z - p.z);
    const hides = [
      ...house.hides.filter((h) => Math.abs(h.y0 - p.y) < 1).map((h) => ({ at: new THREE.Vector3((h.x0 + h.x1) / 2, h.y0 + (h.low ? 0.3 : 1), (h.z0 + h.z1) / 2), stoop: h.low ? 1 : 0 })),
      ...house.closets.filter((c) => Math.abs(c.outside.y - p.y) < 1).map((c) => ({ at: c.inside.clone().setY(c.inside.y + 1), stoop: 0 })),
    ].filter((h) => house.roomAt(h.at.x, p.y + 0.1, h.at.z) === room && near(h.at.x, h.at.z) < 5);
    if (hides.length) {
      const h = any(hides), stand = nav.nearest(h.at.x + (p.x - h.at.x) * 0.25, p.y, h.at.z + (p.z - h.at.z) * 0.25, 1.8);
      if (stand) this.looks.push({ stand, ...h });
    }
    for (let tries = 0; tries < 60 && this.looks.length < this.setup.tuning.looks; tries++) {
      const a = Math.random() * 6.28, r = 0.8 + Math.random() * 3, s = nav.nearest(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, 0.5);
      if (!s || house.roomAt(s.x, s.y, s.z) !== room) continue;
      this.looks.push({ stand: s, at: s.clone().add(new THREE.Vector3(Math.cos(a) * 2, 0.8, Math.sin(a) * 2)), stoop: 0 });
    }
    this.lookT = 1.6;
    this.mover.stop();
  }

  private searching(dt: number): ParentState | void {
    if (this.startled > 0) return 'investigating';
    if (this.mover.moving && this.mover.stuck < 2) { this.rig.stoop = 0; this.rig.scan = Math.sin(this.time * 1.6) * 0.5; this.rig.lookAt = null; return; }
    if (this.lookT > 0) {
      const l = this.looks[0];
      this.lookT -= dt;
      if (l && this.lookT < 2.3 && l.stand.distanceTo(this.rig.pos) < 0.5) {
        this.mover.facePoint(l.at, dt);
        this.rig.stoop = l.stoop * smoothstep(0, 0.4, this.lookT);
        this.rig.lookAt = l.at;
        this.rig.torchTarget = l.at;
      } else {
        this.rig.scan = Math.sin(this.time * 1.9) * 1.1;
        this.rig.torchTarget = this.rig.head.clone().add(new THREE.Vector3(Math.sin(this.rig.yaw + this.rig.scan * 0.8) * 3, -1 + Math.sin(this.time * 1.1) * 0.4, Math.cos(this.rig.yaw + this.rig.scan * 0.8) * 3));
      }
      if (this.lookT > 0) return;
      if (l && l.stand.distanceTo(this.rig.pos) < 0.5) this.looks.shift();
    }
    this.rig.stoop = 0;
    this.rig.lookAt = null;
    this.rig.torchTarget = null;
    const next = this.looks[0];
    if (!next) return 'returning';
    if (!this.mover.goTo(next.stand)) this.looks.shift();
    this.lookT = 2.3 + Math.random();
  }

  private headHome() {
    this.say('mutter', any(this.setup.lines.nothing));
    this.memory = null;
    this.mover.goTo(this.setup.bed.stand);
  }

  private returning(dt: number): ParentState | void {
    if (this.mover.moving) {
      this.saveElectricity();
      if (this.mover.stuck > 3) this.mover.goTo(this.setup.bed.stand);
      return;
    }
    if (this.upright && this.mover.face(this.setup.bed.out, dt) > 0.15) return;
    return this.lieDown(dt) ? 'asleep' : undefined;
  }

  /** Back under the quilt. True when settled. */
  lieDown(dt: number) {
    this.rig.torch = 0;
    this.rig.up = Math.max(0, this.rig.up - dt / AI.lieDown);
    if (this.rig.up > 0) return false;
    this.arousal = 0.1;
    return true;
  }

  private routine(dt: number, t: number): ParentState | void {
    if (!this.errand || this.errand.run(dt, t)) return 'returning';
  }
  /** Shared by errands: get out of bed, returning true once standing. */
  rise(dt: number) {
    return this.upright || this.getUp(dt);
  }

  private catching(dt: number, t: number) {
    const kid = this.w.kid, d = Math.hypot(kid.head.x - this.rig.pos.x, kid.head.z - this.rig.pos.z);
    this.mover.facePoint(kid.head, dt);
    this.rig.lookAt = kid.head;
    this.rig.torchTarget = kid.body;
    if (t > 0.7) {
      this.rig.handsOnHips = 1;
      if (d > 1.35 && this.upright && kid.clear(this.rig.head, kid.head)) {
        const p = this.rig.pos, s = Math.min(dt * 1.1, d - 1.3);
        const nx = p.x + ((kid.head.x - p.x) / d) * s, nz = p.z + ((kid.head.z - p.z) / d) * s;
        if (this.w.nav.walkable(nx, p.y, nz)) { p.x = nx; p.z = nz; p.y = this.w.house.groundAt(nx, nz, p.y); }
      }
    }
  }

  // ---------- Seeing ----------

  private watch(dt: number) {
    if (!this.awake || this.fsm.current === 'catching') { this.view = 0; return; }
    this.senseT -= dt;
    if (this.senseT <= 0) {
      this.senseT = 0.09;
      const beam = this.rig.torch > 0.5 ? { pos: this.rig.torchTip, dir: this.rig.torchDir } : null;
      this.view = sees(this.w.kid, this.rig.head, this.rig.headDir, beam);
      this.noticeTorch();
    }
    const S = AI.sight, was = this.suspicion;
    this.suspicion = clamp(this.suspicion + (this.view > 0.02 ? ((this.view * dt) / S.quickest) * (this.suspicion > S.noticed ? S.grace : 1) : -S.forget * dt), 0, 1);
    if (this.view > 0.02) {
      if (this.suspicion > 0.12) this.memory = this.w.kid.player.pos.clone();
      if (this.suspicion > S.noticed) { this.rig.lookAt = this.w.kid.head; this.w.kid.exposed = true; }
    }
    if (was < S.noticed && this.suspicion >= S.noticed) {
      if (this.time - this.saidGlimpse > 4) { this.say('ask', any(this.setup.lines.glimpse), 1.08); this.saidGlimpse = this.time; }
      this.startled = 1.1;
      if (this.upright && this.fsm.current !== 'investigating') this.fsm.go('investigating');
    }
    if (this.suspicion >= 1) this.w.onCaught(this);
  }

  /** A flashlight beam wandering about is hard to miss, even if the kid holding it is not in view. */
  private noticeTorch() {
    const s = this.w.kid.spot;
    if (!s || this.w.kid.hidden || this.time - this.heardAt < 2 || !this.upright) return;
    const to = s.clone().sub(this.rig.head), d = to.length();
    if (d > 8 || to.normalize().dot(this.rig.headDir) < 0.5 || !this.w.kid.clear(this.rig.head, s)) return;
    this.heardAt = this.time;
    this.memory = this.w.kid.player.pos.clone();
    this.say('ask', 'Is that a light?');
    this.startled = 0.9;
    if (this.fsm.current !== 'investigating') this.fsm.go('investigating');
  }

  update(dt: number) {
    this.time += dt;
    this.fsm.update(dt);
    if (this.upright && this.fsm.current !== 'catching') this.mover.update(dt);
    this.watch(dt);
    this.rig.update(dt);
  }
}
