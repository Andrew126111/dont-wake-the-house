import * as THREE from 'three';
import type { AudioEngine, Voice } from '../audio/AudioEngine';
import type { SoundName } from '../audio/sounds';
import { CONFIG } from '../config';
import { clamp, smoothstep } from '../core/math';
import type { Input } from '../core/Input';
import type { House } from '../house/House';
import type { Kit } from '../house/Kit';
import { Items, SCISSORS } from '../items/Items';
import type { NoiseSystem } from '../noise/NoiseSystem';
import type { Player } from '../player/Player';

const P = CONFIG.present, HALF = Math.PI / 2;
interface Gift {
  object: THREE.Group;
  home: THREE.Vector3;
  yaw: number;
  colour: string;
  mine: boolean;
  shaken: boolean;
  tag: string;
  sound: SoundName;
  size: [number, number, number];
  shakeT: number;
}
const PAPERS: [string, number, number][] = [['red', 0xb23a3c, 0xe9e0cb], ['green', 0x3f6b50, 0xd6a445], ['blue', 0x3d5f92, 0xe9e0cb], ['gold', 0xcf9a3c, 0xb23a3c], ['white', 0xe9e2d2, 0x3f6b50]];
const OTHERS: { tag: string; sound: SoundName; size: [number, number, number] }[] = [
  { tag: 'For Dad. Something soft. It is socks. It is always socks.', sound: 'shake-soft', size: [0.3, 0.1, 0.22] },
  { tag: 'For Mom. A quiet clink, wrapped twice.', sound: 'hit-glass', size: [0.17, 0.22, 0.17] },
  { tag: 'For Ellie. Definitely bricks.', sound: 'shake-bricks', size: [0.3, 0.14, 0.24] },
  { tag: 'For Biscuit. It squeaks if you squeeze it. Do not squeeze it.', sound: 'shake-soft', size: [0.24, 0.09, 0.12] },
];
const MINE: [number, number, number] = [0.26, 0.2, 0.26];

/** Presents under the tree. Shake them to find yours, then peel three strips of tape without letting one snap. */
export class Presents {
  readonly gifts: Gift[] = [];
  /** The one being unwrapped. */
  peeling: Gift | null = null;
  /** Which strip, and how far along it, 0..1. */
  tape = 0;
  progress = 0;
  /** Where the hand has drifted, -1 to 1. Beyond that the tape snaps. */
  drift = 0;
  pulling = false;
  opened = 0;
  found = false;
  /** Mom ties a knot like a sailor. */
  knotted = true;
  /** She also leaves notes for Dad. */
  noteRead = false;
  onNote: (t: string) => void = () => {};
  onFound: () => void = () => {};
  onOpen: () => void = () => {};
  onKnot: (where: string) => void = () => {};
  onCut: () => void = () => {};
  private bow!: THREE.Group;
  private cut = 0;
  private strips: THREE.Object3D[] = [];
  private lid!: THREE.Object3D;
  private globe!: THREE.Object3D;
  private voice: Voice | null = null;
  private t = 0;
  private hiss = 0;
  private jolt = 0;
  private push = 0;

  constructor(private house: House, private player: Player, private audio: AudioEngine, private noise: NoiseSystem, private items: Items) {
    const tree = house.marks.get('tree')!, papers = [...PAPERS].sort(() => house.rnd() - 0.5);
    const places: [number, number][] = [[0.98, -0.3], [1.06, 0.28], [0.6, 0.86], [0.02, 1.02], [1.36, -0.02]];
    const mine = Math.floor(house.rnd() * 5);
    const others = [...OTHERS].sort(() => house.rnd() - 0.5);
    places.forEach(([x, z], i) => {
      const own = i === mine, o = own ? { tag: 'For you. Something slides, and then something chimes.', sound: 'shake-bells' as SoundName, size: MINE } : others.pop()!;
      const home = new THREE.Vector3(tree.x + x, 0.012, tree.z + z), yaw = house.rnd() * 0.8 - 0.4 + (own ? HALF : 0);
      const object = this.model(o.size, papers[i], own);
      object.position.copy(home);
      object.rotation.y = yaw;
      const g: Gift = { object, home, yaw, colour: papers[i][0], mine: own, shaken: false, tag: o.tag, sound: o.sound, size: o.size, shakeT: -1 };
      this.gifts.push(g);
      house.interactables.push({
        pos: home.clone().setY(0.12), radius: 0.13, reach: 1.7, priority: 0.05,
        prompt: () => {
          if (this.peeling || g.shakeT >= 0) return null;
          if (!g.shaken) return `Shake the ${g.colour} present`;
          if (!g.mine || this.opened) return null;
          return !this.knotted ? 'Peel the tape' : items.bag.scissors ? 'Cut the ribbon' : 'Pull at the knot';
        },
        use: () => (!g.shaken ? this.shake(g) : this.knotted ? this.untie(g) : this.begin(g)),
      });
    });
    house.updaters.push((_, dt) => this.animate(dt));
  }

  private model([w, h, d]: [number, number, number], [, paper, ribbon]: [string, number, number], mine: boolean) {
    const { house } = this, room = house.rooms.get('living')!.group, tag = (k: Kit, y: number) => k.box(0.05, 0.002, 0.032, w * 0.3, y, d * 0.22, 0xf4eeda, { rot: [0, 0.5, 0.06], bevel: 0 }).cyl(0.0015, 0.0015, 0.05, w * 0.18, y, d * 0.12, ribbon, { rot: [0, 0, HALF] }, 5);
    if (!mine) {
      return Items.model(house, room, (k) => {
        k.box(w, h, d, 0, 0, 0, paper, { surface: 'satin', bevel: 0.006 }).box(0.024, h + 0.004, d + 0.004, 0, 0, 0, ribbon, { surface: 'satin', bevel: 0 }).box(w + 0.004, h + 0.004, 0.024, 0, 0, 0, ribbon, { surface: 'satin', bevel: 0 });
        for (const s of [-1, 1]) k.part(new THREE.TorusGeometry(0.03, 0.009, 6, 14), [s * 0.03, h + 0.014, 0], ribbon, { surface: 'satin', rot: [0.9, 0, s * 0.5], scale: [1, 0.7, 1] });
        for (let i = 0; i < 6; i++) k.ball(0.007, Math.sin(i * 2.4) * w * 0.36, h, Math.cos(i * 2.4) * d * 0.36, ribbon, { scale: [1, 0.2, 1] }, 1);
        tag(k, h + 0.002);
      });
    }
    const g = Items.model(house, room, (k) => {
      // Open box: four sides and a floor, tissue paper inside.
      const t = 0.008;
      k.box(w, t, d, 0, 0, 0, paper, { bevel: 0 });
      for (const s of [-1, 1]) k.box(t, h, d, s * (w / 2 - t / 2), 0, 0, paper, { surface: 'satin', bevel: 0.002 }).box(w, h, t, 0, 0, s * (d / 2 - t / 2), paper, { surface: 'satin', bevel: 0.002 });
      for (let i = 0; i < 16; i++) k.box(0.06, 0.004, 0.05, Math.sin(i * 2.4) * w * 0.32, h * (0.42 + (i % 3) * 0.05), Math.cos(i * 2.4) * d * 0.32, 0xf3e6ea, { rot: [Math.sin(i) * 0.8, i, Math.cos(i) * 0.8], bevel: 0 });
      for (let i = 0; i < 14; i++) k.part(new THREE.OctahedronGeometry(0.009), [(i % 2 ? 1 : -1) * w * 0.501, h * (0.2 + (i % 5) * 0.16), d * (((i * 0.37) % 1) - 0.5) * 0.8], ribbon, { scale: [0.2, 1, 1] });
    });
    this.lid = Items.model(house, g, (k) => {
      k.box(w + 0.006, 0.01, d + 0.006, 0, 0, d / 2, paper, { surface: 'satin', bevel: 0.002 });
      for (let i = 0; i < 9; i++) k.part(new THREE.OctahedronGeometry(0.01), [Math.sin(i * 2.4) * w * 0.38, 0.011, d / 2 + Math.cos(i * 2.4) * d * 0.38], ribbon, { scale: [1, 0.2, 1] });
      tag(k, 0.012);
    });
    this.lid.position.set(0, h, -d / 2);
    for (let i = 0; i < 3; i++) {
      const s = Items.model(house, g, (k) => k.box(0.03, 0.0016, 0.1, 0, 0, -0.05, 0xf6f3e6, { surface: 'satin', bevel: 0 }));
      s.position.set((i - 1) * w * 0.33, h + 0.012, d / 2 + 0.002);
      this.strips.push(s);
    }
    this.globe = Items.model(house, g, (k) => {
      k.cyl(0.06, 0.07, 0.035, 0, 0, 0, 0x5d3a24, { surface: 'satin' }, 20).cyl(0.063, 0.063, 0.006, 0, 0.033, 0, 0xc9a04e, { surface: 'metal' }, 20);
      k.cyl(0.058, 0.052, 0.012, 0, 0.036, 0, 0xeaf2ff, {}, 20);
      // The very house you are standing in, with one window lit.
      k.box(0.05, 0.03, 0.034, 0, 0.046, 0, 0x9c4f43, { bevel: 0.001 }).part(new THREE.CylinderGeometry(0.0, 0.036, 0.024, 4, 1).rotateY(Math.PI / 4).scale(1.05, 1, 0.75), [0, 0.088, 0], 0xf4f7ff).box(0.007, 0.016, 0.007, 0.013, 0.084, 0, 0x7a4034, { bevel: 0 });
      k.box(0.008, 0.009, 0.002, -0.013, 0.062, 0.0175, 0xffc061, { surface: 'glow', boost: 3, bevel: 0 });
      for (const x of [-0.001, 0.013]) k.box(0.008, 0.009, 0.002, x, 0.062, 0.0175, 0x1b2540, { bevel: 0 });
      for (const [x, z] of [[-0.036, 0.012], [0.036, -0.006], [0.03, 0.022]]) k.part(new THREE.ConeGeometry(0.009, 0.03, 6), [x, 0.061, z], 0x3b5a41);
    });
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.066, 24, 18), new THREE.MeshPhysicalMaterial({ color: 0xbcd6ff, transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false }));
    // The ribbon, in two halves that spring apart when it is cut.
    this.bow = new THREE.Group();
    g.add(this.bow);
    for (const s of [-1, 1]) {
      const half = Items.model(house, this.bow, (k) => {
        const r = 0xb23a3c, x = (s * w) / 4;
        k.box(w / 2 + 0.006, 0.004, 0.026, x, h + 0.013, 0, r, { surface: 'satin', bevel: 0 }).box(0.004, h + 0.014, 0.026, s * (w / 2 + 0.004), 0, 0, r, { surface: 'satin', bevel: 0 });
        k.box(0.026, 0.004, d / 2 + 0.006, 0, h + 0.014, (s * d) / 4, r, { surface: 'satin', bevel: 0 }).box(0.026, h + 0.014, 0.004, 0, 0, s * (d / 2 + 0.005), r, { surface: 'satin', bevel: 0 });
        k.part(new THREE.TorusGeometry(0.036, 0.01, 6, 16), [s * 0.036, h + 0.03, 0], r, { surface: 'satin', rot: [0.9, 0, s * 0.5], scale: [1, 0.7, 1] }).box(0.018, 0.003, 0.07, s * 0.02, h + 0.018, 0.045, r, { surface: 'satin', rot: [0.12, s * 0.5, 0], bevel: 0 });
        if (s > 0) for (let i = 0; i < 5; i++) k.ball(0.012, Math.sin(i * 2.4) * 0.008, h + 0.02 + i * 0.004, Math.cos(i * 2.4) * 0.008, r, { surface: 'satin' }, 1);
        else k.box(0.062, 0.001, 0.05, -0.07, h + 0.019, 0.05, 0xf6e9a8, { rot: [0.05, 0.3, 0], bevel: 0 });
      });
      half.userData.side = s;
    }
    glass.position.y = 0.092;
    this.globe.add(glass);
    this.globe.position.set(0, 0.02, 0);
    return g;
  }

  private shake(g: Gift) {
    g.shakeT = 0;
    this.audio.play('paper', { pos: g.home, gain: 0.4 });
  }

  private untie(g: Gift) {
    if (this.items.bag.scissors) {
      this.knotted = false;
      this.cut = 0.001;
      this.audio.play('snap', { pos: g.home, gain: 0.35, rate: 1.7 });
      this.audio.play('paper', { pos: g.home, gain: 0.3, rate: 1.4 });
      this.noise.emit(g.home, 1.6, 'scissors');
      this.onCut();
      return;
    }
    this.audio.play('paper', { pos: g.home, gain: 0.35, rate: 0.8 });
    this.noise.emit(g.home, 1.4, 'paper');
    this.noteRead = true;
    this.onKnot(SCISSORS[this.items.placed.find((p) => p.kind === 'scissors')!.spot]);
  }

  /** Lift, rattle, set down. */
  private animate(dt: number) {
    for (const g of this.gifts) {
      if (g.shakeT < 0) continue;
      const was = g.shakeT, t = (g.shakeT += dt / 1.9), up = smoothstep(0, 0.28, t) * (1 - smoothstep(0.75, 1, t)), rattle = smoothstep(0.28, 0.36, t) * (1 - smoothstep(0.64, 0.72, t));
      const eye = this.player.camera.position;
      g.object.position.copy(g.home).lerp(new THREE.Vector3(eye.x, eye.y - 0.42, eye.z), up * 0.52);
      g.object.position.x += Math.sin(t * 95) * 0.014 * rattle;
      g.object.position.y += Math.cos(t * 82) * 0.012 * rattle;
      g.object.rotation.set(Math.sin(t * 70) * 0.09 * rattle, g.yaw, Math.sin(t * 61) * 0.12 * rattle);
      if (was < 0.3 && t >= 0.3) { this.audio.play(g.sound, { pos: g.home, gain: 0.5 }); this.noise.emit(g.home, P.shake, 'present'); }
      if (was < 0.52 && t >= 0.52) this.audio.play(g.sound, { pos: g.home, gain: 0.4, rate: 1.08 });
      if (t >= 1) {
        g.shakeT = -1;
        g.shaken = true;
        g.object.position.copy(g.home);
        g.object.rotation.set(0, g.yaw, 0);
        this.audio.play('hit-soft', { pos: g.home, gain: 0.25 });
        this.onNote(g.tag);
        if (g.mine) { this.found = true; this.onFound(); }
      }
    }
    if (this.cut > 0 && this.cut < 1) {
      this.cut = Math.min(1, this.cut + dt / 0.9);
      const k = 1 - (1 - this.cut) ** 3;
      for (const half of this.bow.children) {
        const s = half.userData.side as number;
        half.position.set(s * k * 0.3, -k * k * 0.2 + Math.sin(k * Math.PI) * 0.06, -k * 0.06);
        half.rotation.z = -s * k * 0.5;
        half.scale.y = 1 - k * 0.93;
        half.position.y = Math.max(half.position.y, 0) * (1 - k);
      }
    }
    if (this.opened > 0 && this.opened < 1) this.opened = Math.min(1, this.opened + dt / 3.2);
    if (this.opened) {
      this.lid.rotation.x = -smoothstep(0, 0.42, this.opened) * 2.1;
      const rise = smoothstep(0.35, 1, this.opened);
      this.globe.position.y = 0.02 + rise * 0.17;
      this.globe.rotation.y += dt * 0.35 * rise;
    }
    this.strips.forEach((s, i) => {
      const k = this.opened || i < this.tape ? 1 : i === this.tape && this.peeling ? this.progress : 0;
      s.rotation.x = k * 1.9;
      s.position.y = MINE[1] + 0.012 + k * 0.012;
      s.scale.set(1, 1, 1 - k * 0.25);
      s.visible = !(this.opened > 0.15);
    });
  }

  private begin(g: Gift) {
    const p = this.player, dx = p.pos.x - g.home.x, dz = p.pos.z - g.home.z, d = Math.hypot(dx, dz) || 1;
    let x = g.home.x + (dx / d) * 0.62, z = g.home.z + (dz / d) * 0.62;
    if (!this.house.world.isFree(x, z, 0.18, 0.1, 1)) { x = p.pos.x; z = p.pos.z; }
    this.peeling = g;
    this.t = 0;
    this.drift = 0;
    p.glideTo([new THREE.Vector3(x, 0, z)], 0.7, null, () => { if (this.peeling) p.perch = { yaw: p.yaw, range: 9, eye: 0.64 }; });
  }

  stop() {
    this.voice?.stop(0.1);
    this.voice = null;
    this.peeling = null;
    this.pulling = false;
    this.player.perch = null;
  }

  /** The hold-steady part. Runs before the player looks around, and takes the mouse for itself. */
  update(dt: number, input: Input, danger: number) {
    const g = this.peeling;
    if (!g) return;
    this.t += dt;
    const c = this.player.camera.position, at = g.home;
    this.player.lookTowards(Math.atan2(-(at.x - c.x), -(at.z - c.z)), Math.atan2(at.y + 0.16 - c.y, Math.hypot(at.x - c.x, at.z - c.z)));
    const [dx] = input.takeLook();
    if (this.player.gliding || this.t < 0.75) return;
    if (['KeyS', 'KeyW', 'KeyA', 'KeyD', 'ArrowDown'].some((k) => input.justPressed(k))) return this.stop();
    this.pulling = input.held('KeyE') && this.jolt <= 0;
    this.jolt = Math.max(0, this.jolt - dt);
    if (this.pulling) {
      // A slow, wandering tremble that gets worse with each strip and with company nearby.
      const s = this.t, shaky = P.tremble * (1 + this.tape * 0.32 + danger * 0.8);
      this.push = Math.sin(s * 1.9 + this.tape * 2) * 0.6 + Math.sin(s * 3.7 + 1.3) * 0.5 + Math.sin(s * 0.83) * 0.7;
      this.drift += this.push * shaky * dt + this.drift * P.slip * dt;
      this.progress += (dt / P.seconds) * (1 - 0.45 * Math.abs(this.drift));
      this.hiss -= dt;
      if (this.hiss <= 0) { this.hiss = 0.35; this.noise.emit(at, P.hiss + Math.abs(this.drift) * 1.3, 'tape'); }
    } else {
      this.drift *= Math.exp(-dt * 4);
    }
    this.drift = clamp(this.drift - dx * P.steer, -1.2, 1.2);
    this.voice ??= this.audio.play('tape', { pos: at, gain: 0, loop: true, near: 1.4 });
    if (this.voice) { this.voice.gain = this.pulling ? 0.14 + Math.abs(this.drift) * 0.4 : 0; this.voice.rate = 0.7 + Math.abs(this.drift) * 0.5; }
    if (Math.abs(this.drift) >= 1 && this.pulling) {
      this.audio.play('snap', { pos: at, gain: 0.8 });
      this.audio.play('paper', { pos: at, gain: 0.8 });
      this.noise.emit(at, P.snap, 'tape');
      this.progress = Math.max(0, this.progress - 0.35);
      this.drift = 0;
      this.jolt = 0.7;
    }
    if (this.progress >= 1) {
      this.progress = 0;
      this.drift = 0;
      this.tape++;
      this.audio.play('paper', { pos: at, gain: 0.25 });
      this.audio.play('celesta', { gain: 0.2, rate: [1, 1.2599, 1.4983][this.tape - 1], bus: 'music' });
      if (this.tape >= 3) {
        this.opened = 0.001;
        this.stop();
        this.audio.play('unwrap', { pos: at, gain: 0.5 });
        this.noise.emit(at, 2.2, 'paper');
        this.onOpen();
      }
    }
  }
}
