import * as THREE from 'three';
import { CONFIG } from '../config';
import { clamp } from '../core/math';
import type { Door } from '../house/Door';
import type { Fixture } from '../house/Fixture';
import type { House } from '../house/House';
import type { Throwable } from '../items/Throwables';
import type { Acoustics } from '../noise/Acoustics';
import type { NoiseSystem } from '../noise/NoiseSystem';
import type { Player, Stance } from '../player/Player';
import type { Captions } from '../ui/Captions';
import type { AudioEngine, Voice } from './AudioEngine';
import type { SoundName } from './sounds';

const N = CONFIG.noise;
/** Westminster quarters, as steps of the bell's playback rate. */
const E = 1.2599, D = 1.1225, C = 1, G = 0.7492;
const PHRASES = [[E, D, C, G], [C, E, D, G], [C, D, E, C], [E, C, D, G], [G, D, E, C]];
const QUARTERS = [[0], [1, 2], [3, 4, 0], [1, 2, 3, 4]];

/** Turns things that happen into sound for the player and noise for everybody else. */
export class Foley {
  /** Wool socks. */
  socks = false;
  private doors = new Map<Door, { voice: Voice | null; speed: number; quiet: number; emit: number; mine: number }>();
  private loops: { voice: Voice | null; start: () => Voice | null }[] = [];
  private furnaceIn: number;
  private furnaceOn = 0;
  private furnaceVoice: Voice | null = null;
  private lastQuarter = -1;
  private second = 0;
  private nextOdd = 12;
  private fridgeVoice: Voice | null = null;
  /** Set when the end is near or the music wants silence. */
  time = 0;

  constructor(private house: House, private audio: AudioEngine, private noise: NoiseSystem, private captions: Captions, private player: Player, private acoustics: Acoustics) {
    this.furnaceIn = 28 + house.rnd() * 25;
    for (const d of house.doors) {
      const s = { voice: null as Voice | null, speed: 0, quiet: 0, emit: 0, mine: -9 };
      this.doors.set(d, s);
      d.onEvent = (kind, speed) => this.doorEvent(d, s, kind, speed);
    }
    house.useFixture = (f) => this.fixture(f);
    house.useSwitch = (s) => {
      s.light.on = !s.light.on;
      audio.play('switch', { pos: s.pos, gain: 0.5 });
      noise.emit(s.pos, N.lightSwitch, 'switch');
    };
    const m = (id: string) => house.marks.get(id)!;
    const loop = (start: () => Voice | null) => this.loops.push({ voice: null, start });
    loop(() => audio.play('wind', { gain: 0.13, loop: true, bus: 'ambience' }));
    loop(() => audio.play('fire', { pos: m('hearth'), gain: 0.4, loop: true, bus: 'ambience', near: 1.6 }));
    loop(() => audio.play('fridge', { pos: m('fridge'), gain: 0.13, loop: true, bus: 'ambience', near: 1.3 }));
    loop(() => audio.play('furnace', { pos: m('furnace'), gain: 0.2, loop: true, bus: 'ambience', near: 1.8 }));
  }

  /** Squeal follows how fast the door moves; other people only hear it if you did it. */
  private doorEvent(d: Door, s: { voice: Voice | null; speed: number; quiet: number; emit: number; mine: number }, kind: string, speed: number) {
    const { audio, noise } = this, pos = d.handle(), by = d.target === null && this.time - s.mine < 2.5;
    if (d.held) s.mine = this.time;
    if (d.held && kind === 'shut') d.closedByPlayer = true;
    if (kind === 'latch' || (kind === 'swing' && d.held)) d.closedByPlayer = false;
    const mine = by || d.held;
    if (kind === 'swing') { s.speed = speed; s.quiet = 0; }
    if (kind === 'latch') {
      audio.play('latch', { pos, gain: 0.35 + Math.min(0.5, speed * 0.25) });
      if (mine) noise.emit(pos, N.door.latch + speed * 0.6, 'door');
    } else if (kind === 'shut') {
      audio.play('door-shut', { pos, gain: clamp(0.12 + speed * 0.32, 0, 1), rate: 1.15 - Math.min(0.25, speed * 0.08) });
      if (mine) noise.emit(pos, Math.min(N.door.max + 2, N.door.shut + speed * 2.6), 'door');
      if (speed > 1.5) this.captions.say('A door bangs shut', pos);
    } else if (kind === 'bump') {
      audio.play('door-bump', { pos, gain: Math.min(0.7, speed * 0.25) });
      if (mine) noise.emit(pos, 2 + speed, 'door');
    }
  }

  locked(d: Door) {
    const pos = d.handle();
    this.audio.play('door-locked', { pos, gain: 0.5 });
    this.noise.emit(pos, 3, 'door');
  }

  private fixture(f: Fixture) {
    const slow = this.player.stance !== 'walk';
    f.toggle(slow);
    const name: SoundName = f.kind === 'drawer' ? 'drawer' : f.kind === 'curtain' ? 'curtain' : f.kind === 'fridge' ? (f.open ? 'fridge-open' : 'door-bump') : 'cupboard';
    this.audio.play(name, { pos: f.pos, gain: slow ? 0.22 : 0.7, rate: slow ? 0.62 : 1 });
    this.noise.emit(f.pos, slow ? N.fixture.slow : N.fixture.fast * (f.kind === 'curtain' ? 0.6 : 1), f.kind);
    if (f.kind === 'fridge') {
      this.fridgeVoice?.stop(0.4);
      this.fridgeVoice = f.open ? this.audio.play('fridge', { pos: f.pos, gain: 0.4, loop: true, near: 1.4 }) : null;
    }
  }

  footstep(stance: Stance, speed: number) {
    const { house, audio, noise, player } = this, { x, y, z } = player.pos;
    const floor = house.floorAt(x, y, z), hard = stance === 'walk' ? 1 : stance === 'tiptoe' ? 0.36 : 0.26;
    const sock = this.socks ? N.socks : 1, hustle = 0.6 + 0.4 * clamp(speed / CONFIG.player.speed[stance], 0, 1);
    audio.play(`step-${floor}`, { gain: hard * sock * 0.42 * hustle, rate: 1.12 + Math.random() * 0.12 });
    let radius = N.step[floor] * N.stance[stance] * sock * hustle;
    if (house.isCreaky(x, y, z)) {
      radius += N.creak[stance];
      audio.play(y > 0.1 && y < 2.95 ? 'creak-stair' : 'creak', { gain: stance === 'walk' ? 0.8 : 0.45, rate: 0.9 + Math.random() * 0.2 });
      this.captions.say(y > 0.1 && y < 2.95 ? 'The stair creaks' : 'The floorboard creaks', null, { gap: 1 });
    }
    noise.emit(player.pos.clone().setY(y + 0.1), radius, 'step');
  }

  /** How far away something sounds from where the kid is standing. */
  routeToPlayer(from: THREE.Vector3) {
    return this.acoustics.travel(from, this.player.camera.position);
  }

  /** Something else in the house is making a racket. */
  cover(name: string, amount: number, seconds: number) {
    this.noise.mask(name, amount, seconds);
  }

  /** Somebody else walking. Heard by the player only. */
  tread(pos: THREE.Vector3, kind: 'slipper' | 'paw' | 'bare', gain = 1) {
    const floor = this.house.floorAt(pos.x, pos.y, pos.z);
    if (kind === 'paw') return void this.audio.play(floor === 'carpet' ? 'step-carpet' : 'nails', { pos: pos.clone(), gain: 0.3 * gain, near: 1.6 });
    if (kind === 'slipper') this.audio.play('step-slipper', { pos: pos.clone(), gain: 0.55 * gain, rate: 0.95 + Math.random() * 0.1, near: 2.4 });
    this.audio.play(`step-${floor}`, { pos: pos.clone(), gain: 0.42 * gain, rate: (kind === 'bare' ? 1.05 : 0.74) + Math.random() * 0.06, near: 2.4 });
    if (this.house.isCreaky(pos.x, pos.y, pos.z)) this.audio.play('creak', { pos: pos.clone(), gain: 0.5 * gain, rate: 0.78 });
  }

  impact(t: Throwable, speed: number) {
    const k = clamp(speed / 5, 0.05, 1), floor = this.house.floorAt(t.pos.x, t.pos.y, t.pos.z);
    const soft = t.pos.y - this.house.groundAt(t.pos.x, t.pos.z, t.pos.y) < 0.15 ? { carpet: 0.65, wood: 1, tile: 1.2 }[floor] : 1;
    this.audio.play(t.kind.sound, { pos: t.pos.clone(), gain: k * soft * 0.9, rate: 0.94 + Math.random() * 0.12, near: 3 });
    this.noise.emit(t.pos, t.kind.loud * soft * Math.sqrt(k), 'thud', 'thrown');
  }

  /** `minutes` since midnight on the grandfather clock. */
  clock(minutes: number) {
    const q = Math.floor(minutes / 15);
    if (this.lastQuarter < 0) this.lastQuarter = q;
    if (q === this.lastQuarter) return;
    this.lastQuarter = q;
    const pos = this.house.marks.get('clock')!, quarter = (q + 3) % 4;
    let t = 0.2;
    for (const p of QUARTERS[quarter]) {
      for (const n of PHRASES[p]) { this.audio.play('chime', { pos, rate: n, gain: 0.5, delay: t, near: 5 }); t += 0.5; }
      t += 0.25;
    }
    if (quarter === 3) {
      t += 0.5;
      const hour = (q / 4) % 12 || 12;
      for (let i = 0; i < hour; i++) { this.audio.play('strike', { pos, gain: 0.8, delay: t, near: 6 }); t += 1.5; }
      this.captions.say(`The grandfather clock strikes ${['', 'one', 'two', 'three', 'four', 'five', 'six'][hour] ?? hour}`, pos, { seconds: 4 });
    } else this.captions.say('The grandfather clock chimes', pos, { seconds: 3 });
    this.noise.mask('The clock is covering your noise', N.mask.chime, t + 0.8);
  }

  update(dt: number) {
    this.time += dt;
    const { audio, house, noise } = this;
    for (const l of this.loops) if (!l.voice) l.voice = l.start();

    for (const [d, s] of this.doors) {
      s.quiet += dt;
      if (s.quiet > 0.08) s.speed = 0;
      if (s.speed > 0.05) {
        s.voice ??= audio.play('door-creak', { pos: () => d.hingePoint(), gain: 0, loop: true, near: 2 });
        if (s.voice) {
          s.voice.gain = clamp((0.05 + d.squeak * 0.75) * s.speed ** 0.8 * 0.75, 0, 0.9);
          s.voice.rate = 0.55 + Math.min(1.1, s.speed * 0.42);
        }
        s.emit -= dt;
        if (s.emit <= 0 && d.target === null && (d.held || this.time - s.mine < 2.5)) {
          s.emit = 0.2;
          noise.emit(d.handle(), Math.min(N.door.max, s.speed * N.door.perSpeed * (1 + d.squeak * N.door.squeak)), 'door');
        }
      } else if (s.voice) { s.voice.stop(0.12); s.voice = null; }
    }

    // Tick, tock.
    const was = Math.floor(this.second);
    this.second += dt;
    if (Math.floor(this.second) !== was) audio.play(was % 2 ? 'tock' : 'tick', { pos: house.marks.get('clock')!, gain: 0.55, near: 1.8 });

    // The furnace kicks in now and then.
    this.furnaceIn -= dt;
    if (this.furnaceIn <= 0) {
      const [a, b] = N.furnace.every, pos = house.marks.get('furnace')!;
      this.furnaceIn = a + Math.random() * (b - a);
      this.furnaceOn = N.furnace.lasts;
      audio.play('furnace-start', { pos, gain: 1, near: 7 });
      this.furnaceVoice = audio.play('furnace', { gain: 0.34, loop: true });
      noise.mask('The furnace is covering your noise', N.mask.furnace, N.furnace.lasts);
      this.captions.say('The furnace rumbles to life', pos, { seconds: 4 });
    }
    if (this.furnaceOn > 0) {
      this.furnaceOn -= dt;
      if (this.furnaceOn <= 0) { this.furnaceVoice?.stop(1.6); this.furnaceVoice = null; }
    }
    house.furnace.power = 1 + Math.min(1, Math.max(0, this.furnaceOn)) * 2.2 + 0.12 * Math.sin(this.time * 9) * Math.sin(this.time * 5.7);

    // Old houses talk to themselves.
    this.nextOdd -= dt;
    if (this.nextOdd <= 0) {
      this.nextOdd = 14 + Math.random() * 22;
      const a = Math.random() * 6.28, p = this.player.pos;
      const pos = new THREE.Vector3(p.x + Math.cos(a) * 5, p.y + (Math.random() < 0.5 ? 2.6 : 0.5), p.z + Math.sin(a) * 5);
      const pipes = Math.random() < 0.45;
      audio.play(pipes ? 'pipes' : 'settle', { pos: () => pos, gain: 0.4, rate: 0.8 + Math.random() * 0.3, near: 4, bus: 'ambience' });
      this.captions.say(pipes ? 'Pipes knock inside the wall' : 'The house settles', pos, { gap: 30 });
    }
  }

  dispose() {
    for (const l of this.loops) l.voice?.stop();
    for (const s of this.doors.values()) s.voice?.stop();
    this.furnaceVoice?.stop();
    this.fridgeVoice?.stop();
  }
}
