import * as THREE from 'three';
import type { NavGrid } from '../ai/NavGrid';
import type { AudioEngine } from '../audio/AudioEngine';
import type { Foley } from '../audio/Foley';
import type { Nerves } from '../audio/Nerves';
import { CONFIG } from '../config';
import { clamp, damp, smoothstep } from '../core/math';
import type { Presents } from '../flow/Presents';
import type { Secrets } from '../flow/Secrets';
import type { Door } from '../house/Door';
import type { House } from '../house/House';
import { ROOMS, UP, type RoomId } from '../house/layout';
import { RoomLight } from '../house/lights';
import { Items } from '../items/Items';
import type { NoiseSystem } from '../noise/NoiseSystem';
import type { Player } from '../player/Player';
import type { Captions } from '../ui/Captions';
import { reindeer } from './Reindeer';
import { Visitor } from './Visitor';

const H = CONFIG.horror, BULBS = 130;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

interface Scene {
  id: string;
  /** Seconds of play before it can happen, and how unsettling it is. */
  after: number;
  dread: number;
  /** One of the two real frights. */
  jump?: boolean;
  /** Works out whether the moment is right, and remembers the details. */
  ready(): boolean;
  start(): void;
  /** Return true when it is over. */
  update?(dt: number, t: number): boolean;
}

/**
 * Decides when the house does something it should not. Every scene waits for the right moment (where you are,
 * what you can and cannot see), and which ones happen, where and in what order changes every night.
 */
export class Director {
  readonly object = new THREE.Group();
  readonly visitor: Visitor;
  readonly played: string[] = [];
  /** 0..1, added to the danger the player feels, though nothing here can catch them. */
  dread = 0;
  jumpScares = true;
  /** After the present is open. */
  finale: 'no' | 'dark' | 'waiting' | 'seen' | 'leaving' | 'gone' = 'no';
  onGone: () => void = () => {};
  private want = 0;
  private scenes: Scene[];
  private now: Scene | null = null;
  private t = 0;
  private time = 0;
  private wait = H.first;
  private check = 0;
  private bulbs = BULBS;
  private beast = reindeer();
  private lateNote: { pos: THREE.Vector3; r: number; text: string }[] = [];
  private horse = 0;

  constructor(private house: House, private player: Player, private audio: AudioEngine, private captions: Captions, foley: Foley, private noise: NoiseSystem, private nav: NavGrid, private nerves: Nerves, private secrets: Secrets, presents: Presents, private note: (t: string) => void) {
    this.visitor = new Visitor(house, foley);
    this.object.add(this.visitor.rig.object, this.beast.object);
    this.beast.object.visible = false;
    const opened = presents.onOpen;
    presents.onOpen = () => { opened(); this.finale = 'dark'; this.t = 0; this.now = null; };
    this.scenes = [this.roof(), this.bells(), this.doorOpens(), this.treeDies(), this.shadow(), this.soot(), this.cookie(), this.rocking(), this.ashes(), this.jack(), this.face()];
  }

  // ---------- What the player can see ----------

  private get eye() {
    return this.player.camera.position;
  }
  private here(): RoomId {
    const p = this.player.pos;
    return this.house.roomAt(p.x, p.y, p.z);
  }
  private clear(p: THREE.Vector3) {
    const e = this.eye;
    return Math.abs(p.y - e.y) < 2.3 && this.house.world.raycast(e.x, e.y, e.z, p.x, p.y, p.z, true) === Infinity;
  }
  /** How far off the centre of the view something is, in radians. */
  private off(p: THREE.Vector3) {
    const d = this.player.camera.getWorldDirection(v());
    return p.clone().sub(this.eye).angleTo(d);
  }
  private watching(p: THREE.Vector3) {
    return this.off(p) < 0.95 && this.clear(p);
  }
  private near(p: THREE.Vector3, d: number) {
    return Math.abs(p.y - this.player.pos.y) < 1.6 && Math.hypot(p.x - this.player.pos.x, p.z - this.player.pos.z) < d;
  }

  // ---------- Scenes ----------

  private roof(): Scene {
    let a = v(), b = v(), n = 0, i = 0;
    return {
      id: 'roof', after: 25, dread: 0.3,
      ready: () => true,
      start: () => {
        const p = this.player.pos, w = Math.random() * 6.28;
        a = v(p.x + Math.cos(w) * 4, 6.1, p.z + Math.sin(w) * 4);
        b = v(p.x - Math.cos(w) * 4, 6.1, p.z - Math.sin(w) * 4);
        n = 5 + Math.floor(Math.random() * 3);
        i = 0;
        this.captions.say('Something heavy walks across the roof', a, { seconds: 4 });
      },
      update: (_, t) => {
        if (t > i * 0.95) { this.audio.play('roof', { pos: a.clone().lerp(b, i / n), gain: 0.85, near: 5, rate: 0.85 + Math.random() * 0.12 }); i++; }
        return i > n;
      },
    };
  }

  private bells(): Scene {
    return {
      id: 'bells', after: 40, dread: 0.12,
      ready: () => true,
      start: () => {
        const p = this.player.pos, a = Math.random() * 6.28, at = v(p.x + Math.cos(a) * 11, 5, p.z + Math.sin(a) * 11);
        for (let i = 0; i < 4; i++) this.audio.play('sleigh', { pos: at, gain: 0.5, near: 6, delay: i * 0.9, rate: 0.9 });
        this.captions.say('Sleigh bells, a long way off', at, { seconds: 4 });
      },
    };
  }

  /** A door you shut is not shut any more. */
  private doorOpens(): Scene {
    let d: Door | null = null;
    return {
      id: 'door', after: 45, dread: 0.4,
      ready: () => {
        const c = this.house.doors.filter((x) => x.closedByPlayer && x.isShut && !x.locked && !x.held && x.target === null && !this.near(x.center.clone().setY(x.def.floorY), 2.2) && this.near(x.center.clone().setY(x.def.floorY), 9) && !this.watching(x.center));
        d = c[Math.floor(Math.random() * c.length)] ?? null;
        return !!d;
      },
      start: () => {
        const x = d!;
        x.target = 0.75 + Math.random() * 0.4;
        x.closedByPlayer = false;
        this.audio.play('creak', { pos: x.handle(), gain: 0.7, rate: 0.7, near: 3 });
        this.captions.say('A door creaks open by itself', x.handle(), { seconds: 3 });
        this.lateNote.push({ pos: x.center.clone(), r: 1.9, text: 'You closed this door. You are sure you closed it.' });
      },
    };
  }

  /** Tree lights die bulb by bulb, then think better of it. */
  private treeDies(): Scene {
    const tree = this.house.marks.get('tree')!.clone().setY(1);
    return {
      id: 'tree', after: 60, dread: 0.5,
      ready: () => ['living', 'dining', 'entry'].includes(this.here()) && this.near(tree, 8) && this.clear(tree.clone().lerp(this.eye, 1.1 / Math.max(1.2, tree.distanceTo(this.eye)))),
      start: () => this.captions.say('The tree lights are going out', tree, { seconds: 3 }),
      update: (dt, t) => {
        if (t < 3.6) {
          const was = Math.ceil(this.bulbs / 10);
          this.bulbs = BULBS * (1 - smoothstep(0, 3.6, t));
          if (Math.ceil(this.bulbs / 10) !== was) this.audio.play('switch', { pos: tree, gain: 0.18, rate: 1.8 });
        } else if (t > 7.5) this.bulbs = Math.min(BULBS, this.bulbs + dt * 160);
        return this.bulbs >= BULBS && t > 8;
      },
    };
  }

  /** Someone crosses a doorway ahead. By the time you get there, nobody. */
  private shadow(): Scene {
    let route: THREE.Vector3[] = [];
    return {
      id: 'shadow', after: 70, dread: 0.75,
      ready: () => { route = this.crossing() ?? []; return route.length > 0; },
      start: () => {
        this.visitor.silhouette(true);
        this.visitor.show(route[0], route[1]);
        this.visitor.walk([route[1]], 1.7);
        this.audio.play('shiver', { pos: route[0], gain: 0.5, near: 4 });
        this.captions.say('Something moves, just out of sight', route[1], { seconds: 3 });
      },
      update: (_, t) => {
        const p = this.visitor.rig.pos;
        if (this.near(p, 1.5) || (!this.visitor.walking && !this.watching(p.clone().setY(p.y + 1.2))) || t > 9) { this.visitor.hide(); return true; }
        return false;
      },
    };
  }

  /** A walk from one place out of sight to another, passing through view on the way. Tries a few at random each time. */
  private crossing(tries = 10): THREE.Vector3[] | null {
    const { player: { pos }, nav, house } = this, y = pos.y > 2.5 ? UP : 0;
    if (Math.abs(pos.y - y) > 0.3) return null;
    const look = this.player.camera.getWorldDirection(v()), heading = Math.atan2(look.x, look.z);
    for (let n = 0; n < tries; n++) {
      const a0 = heading + (Math.random() - 0.5) * 1.5, r = 3 + Math.random() * 5;
      const m = nav.nearest(pos.x + Math.sin(a0) * r, y, pos.z + Math.cos(a0) * r, 0.3);
      if (!m || !this.near(m, 8.5) || this.near(m, 2.8) || !this.watching(m.clone().setY(y + 1.4))) continue;
      const w = Math.random() * Math.PI, ends = [w, w + Math.PI].map((a) => {
        for (const d of [0.8, 1.2, 1.7, 2.3, 3]) {
          const q = v(m.x + Math.sin(a) * d, y, m.z + Math.cos(a) * d);
          if (!nav.walkable(q.x, y, q.z) || house.world.raycast(m.x, y + 1, m.z, q.x, y + 1, q.z) < Infinity) return null;
          if (!this.sees(q)) return this.near(q, 2.4) ? null : q;
        }
        return null;
      });
      if (ends[0] && ends[1]) return ends as THREE.Vector3[];
    }
    return null;
  }
  private sees(p: THREE.Vector3) {
    return [0.4, 1.1, 1.8].some((h) => this.clear(p.clone().setY(p.y + h)));
  }

  /** Boot prints from the hearth, much bigger than Dad's. */
  private soot(): Scene {
    const room = this.house.rooms.get('living')!.group, prints = [[1.22, 3.02], [1.42, 2.72], [1.4, 2.36], [1.66, 2.1], [1.62, 1.84], [1.95, 1.92], [2.24, 2.12], [2.6, 2.02], [2.94, 2.24], [3.3, 2.16]].map(([x, z], i, all) => {
      const n = all[Math.min(all.length - 1, i + 1)], m = all[Math.max(0, i - 1)];
      const g = Items.model(this.house, room, (k) => { k.cyl(0.052, 0.052, 0.0016, 0, 0, 0.07, 0x15110f, { scale: [1, 1, 1.75] }, 16).cyl(0.04, 0.04, 0.0016, 0, 0, -0.075, 0x15110f, { scale: [1, 1, 1.1] }, 12); for (let j = 0; j < 4; j++) k.box(0.085 - Math.abs(j - 1.4) * 0.014, 0.0009, 0.009, 0, 0.0014, 0.018 + j * 0.034, 0x4a3324, { bevel: 0 }); for (let j = 0; j < 4; j++) k.cyl(0.004 + (j % 2) * 0.003, 0.006, 0.0012, Math.sin(j * 2.4 + i) * 0.085, 0, Math.cos(j * 2.4 + i) * 0.16, 0x1c1613, {}, 6); });
      g.position.set(x, 0.0145, z);
      g.rotation.y = Math.atan2(n[0] - m[0], n[1] - m[1]) + (i % 2 ? 0.14 : -0.14);
      g.visible = false;
      return g;
    });
    return {
      id: 'soot', after: 35, dread: 0.15,
      ready: () => this.here() !== 'living' && !this.watching(v(1.6, 0.2, 2.3)),
      start: () => {
        prints.forEach((p) => { p.visible = true; });
        this.audio.play('settle', { pos: v(0.6, 1.5, 3.6), gain: 0.7, rate: 0.7, near: 4 });
        if (this.near(v(1.6, 0, 2.3), 9)) this.captions.say('A slither and a thump in the chimney', v(0.6, 1.5, 3.6), { seconds: 3 });
        this.lateNote.push({ pos: v(1.7, 0, 2.2), r: 1.7, text: 'Sooty boot prints, coming out of the fireplace. They are twice the size of Dad’s.' });
      },
    };
  }

  /** The plate by the sofa. */
  private cookie(): Scene {
    const at = this.house.marks.get('snack')!, room = this.house.rooms.get('living')!.group;
    const make = (bitten: boolean) => Items.model(this.house, room, (k) => {
      if (!bitten) k.cyl(0.036, 0.038, 0.012, 0, 0, 0, 0xa9683a, {}, 16);
      else { k.part(new THREE.CylinderGeometry(0.036, 0.038, 0.012, 16, 1, false, 0, 4.1), [0, 0.006, 0], 0xa9683a); for (let i = 0; i < 9; i++) k.ball(0.004 + (i % 3) * 0.0015, 0.03 + Math.sin(i * 2.4) * 0.04, 0.003, Math.cos(i * 2.4) * 0.05, 0xb97a48, {}, 1); }
      for (let i = 0; i < 4; i++) k.ball(0.0045, Math.cos(i * 1.1 + 0.6) * 0.02, 0.012, Math.sin(i * 1.1 + 0.6) * 0.02, [0xb5303a, 0x3f6b50][i % 2], {}, 1);
    });
    const whole = [[-0.03, 0.012, 0.02], [0.035, 0.012, -0.025], [0.0, 0.024, 0.0]].map(([x, y, z]) => { const c = make(false); c.position.set(at.x + x, at.y + y, at.z + z); return c; });
    const left = make(true);
    left.position.set(at.x + 0.01, at.y + 0.012, at.z);
    left.visible = false;
    return {
      id: 'cookie', after: 50, dread: 0.2,
      ready: () => !this.watching(at) && this.player.pos.y < 1.5,
      start: () => {
        whole.forEach((c) => { c.visible = false; });
        left.visible = true;
        if (this.near(at, 10)) { for (const d of [0, 0.7, 1.5]) this.audio.play('ellie-munch', { pos: at, gain: 0.55, rate: 0.62, near: 3, delay: d }); this.captions.say('Someone is chewing', at, { seconds: 3 }); }
        this.lateNote.push({ pos: at.clone().setY(0), r: 1.5, text: 'There were three cookies. Now there is half of one.' });
      },
    };
  }

  private rocking(): Scene {
    const horse = this.house.things.get('rocking-horse')!;
    return {
      id: 'horse', after: 55, dread: 0.35,
      ready: () => this.player.pos.y > 2.5 && this.near(horse.position, 7) && !this.near(horse.position, 1.2) && !this.watching(horse.position.clone().setY(3.4)),
      start: () => { this.horse = 1; this.captions.say('Something is rocking, slowly', horse.position, { seconds: 3 }); },
      update: (dt, t) => {
        this.horse = Math.max(0, this.horse - dt * 0.07);
        const was = horse.rotation.x;
        horse.rotation.x = Math.sin(t * 2.6) * 0.16 * this.horse;
        if (was < 0 !== horse.rotation.x < 0) this.audio.play('creak', { pos: horse.position, gain: 0.3 * this.horse, rate: 1.3, near: 1.8 });
        return this.horse <= 0;
      },
    };
  }

  /** The fire breathes in. */
  private ashes(): Scene {
    const hearth = this.house.marks.get('hearth')!, e = this.house.embers;
    let base = 1;
    return {
      id: 'ashes', after: 60, dread: 0.4,
      ready: () => this.here() === 'living' && this.near(hearth, 5),
      start: () => { base = e.intensity; this.audio.play('settle', { pos: hearth, gain: 0.8, rate: 0.6, near: 3 }); this.captions.say('Soot patters down the chimney', hearth, { seconds: 3 }); },
      update: (_, t) => { e.intensity = base * (1 - 0.85 * smoothstep(0, 0.6, t) * (1 - smoothstep(3, 5, t))); return t > 5; },
    };
  }

  // ---------- The two real frights ----------

  private jack(): Scene {
    const at = this.house.marks.get('jack')!, jack = this.house.things.get('jack')!, lid = this.house.things.get('jack-lid')!;
    const glow = new RoomLight(at.clone().add(v(0, 0.32, -0.25)), 0xffb060, 1.6, 3.2).startOff();
    this.house.rooms.get('sibling')!.lights.add(glow);
    let out = 0, fast = true;
    return {
      id: 'jack', after: 15, dread: 0.5, jump: true,
      ready: () => this.here() === 'sibling' && this.near(at.clone().setY(UP), 2.6) && this.clear(at) && this.off(at) < 0.9,
      start: () => {
        fast = this.jumpScares;
        out = 0;
        for (const [i, n] of [0, 4, 7, 4, 0, 4, 7, 12, 11].entries()) this.audio.play('celesta', { pos: at, gain: 0.16, rate: 2 ** ((n + 5) / 12) * (1 - i * 0.012), delay: i * (0.3 + i * 0.012), near: 1.5 });
        this.captions.say('A music box winds itself', at, { seconds: 3 });
      },
      update: (dt, t) => {
        if (t < 3.7) { lid.rotation.x = Math.sin(t * 40) * 0.012 * smoothstep(1.5, 3.6, t); return false; }
        if (!out) {
          if (fast) { this.audio.play('spring', { pos: at, gain: 0.9, near: 4 }); this.audio.play('sting', { gain: 0.5 }); this.noise.emit(at, 3.4, 'spring', 'house'); this.want = 1; }
          this.captions.say(fast ? 'BOING!' : 'The lid lifts, very gently', at);
        }
        out += dt * (fast ? 1 : 0.16);
        const k = fast ? 1 - Math.exp(-out * 9) * Math.cos(out * 26) : smoothstep(0, 0.5, out);
        glow.on = out < 4;
        lid.rotation.x = -2.1 * Math.min(1, out * (fast ? 14 : 2));
        jack.scale.set(1, Math.max(0.05, k), 1);
        jack.rotation.z = fast ? Math.sin(out * 13) * 0.22 * Math.exp(-out * 1.3) : 0;
        return out > (fast ? 5 : 1);
      },
    };
  }

  /** Something in the garden would like to see who is up. */
  private face(): Scene {
    const { object, head, blink } = this.beast, windows = ROOMS.filter((r) => ['living', 'kitchen', 'dining'].includes(r.id)).flatMap((r) => r.openings.filter((o) => o.kind === 'window').map((o) => {
      const alongX = o.wall === 'n' || o.wall === 's', plane = { n: r.z0, s: r.z1, w: r.x0, e: r.x1 }[o.wall], out = o.wall === 'n' || o.wall === 'w' ? -1 : 1;
      return { id: o.id, room: r.id, at: v(alongX ? o.at : plane, (o.bottom + o.top) / 2, alongX ? plane : o.at), out: alongX ? v(0, 0, out) : v(out, 0, 0), low: o.bottom };
    }));
    let w = windows[0], fast = true;
    return {
      id: 'face', after: 80, dread: 0.5, jump: true,
      ready: () => {
        const c = windows.find((x) => x.room === this.here() && (this.house.windowOpen.get(x.id) ?? 1) > 0.6 && this.near(x.at.clone().setY(0), 2.7) && this.off(x.at) < 0.55 && this.clear(x.at.clone().addScaledVector(x.out, -0.25)));
        if (c) w = c;
        return !!c;
      },
      start: () => {
        fast = this.jumpScares;
        object.visible = true;
        object.rotation.y = Math.atan2(-w.out.x, -w.out.z);
        object.position.copy(w.at).addScaledVector(w.out, 0.36).setY(w.low - 0.75);
        if (fast) { this.audio.play('sting', { gain: 0.6 }); this.audio.play('whoosh', { pos: w.at, gain: 0.6 }); this.want = 1; }
        this.captions.say(fast ? 'A FACE AT THE WINDOW' : 'Something large looks in through the window', w.at, { seconds: 3 });
      },
      update: (dt, t) => {
        const rise = fast ? 1 - Math.exp(-t * 16) : smoothstep(0, 3, t), leave = smoothstep(5, 6.4, t);
        object.position.y = w.low - 0.75 + (rise - leave) * 1.0;
        const e = this.eye.clone().sub(object.position), yaw = Math.atan2(e.x, e.z) - object.rotation.y;
        head.rotation.y = damp(head.rotation.y, clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -0.6, 0.6), 5, dt);
        head.rotation.z = smoothstep(1.6, 2.2, t) * 0.28 * (1 - leave);
        blink(1 - Math.abs(clamp((t - 2.6) / 0.12, -1, 1)));
        if (t > 1.5 && t - dt <= 1.5) { this.audio.play('sniff', { pos: w.at, gain: 0.8, rate: 0.6 }); this.captions.say('It snorts. The glass fogs up.', w.at); }
        if (t > 3.6 && t - dt <= 3.6) this.note('It is only a reindeer. It is only a reindeer?');
        if (t < 6.6) return false;
        object.visible = false;
        this.audio.play('sleigh', { pos: w.at.clone().addScaledVector(w.out, 4), gain: 0.4, near: 4 });
        return true;
      },
    };
  }

  // ---------- The visitor ----------

  /** He is somewhere behind you, if there is a behind. */
  private waitingSpot() {
    const p = this.player.pos;
    const spots = [[1.75, 4.55], [5.4, 5.2], [5.2, 2.1], [4.9, 0.9], [5.0, 4.2]].map(([x, z]) => this.nav.nearest(x, 0, z, 0.7)).filter((q): q is THREE.Vector3 => !!q && this.clear(q.clone().setY(1.6)) && Math.hypot(q.x - p.x, q.z - p.z) > 2 && this.off(q.clone().setY(1.5)) > 0.9);
    return spots.sort((a, b) => this.off(b.clone().setY(1.5)) - this.off(a.clone().setY(1.5)))[Math.random() < 0.6 ? 0 : Math.min(1, spots.length - 1)] ?? null;
  }
  private hallSpot() {
    return this.near(v(4, UP, 5), 5) ? this.nav.nearest(11.2, UP, 5, 1.2) : null;
  }

  private visit(dt: number) {
    const { visitor, audio, captions } = this, face = visitor.rig.head;
    this.t += dt;
    if (this.finale === 'dark') {
      if (this.t < 5) return;
      // Every light goes, slowly enough to count.
      const was = Math.ceil(this.bulbs / 9), upstairs = this.player.pos.y > 2.5;
      this.bulbs = Math.max(0, this.bulbs - dt * 34);
      this.want = 0.55;
      if (!upstairs && Math.ceil(this.bulbs / 9) !== was) audio.play('switch', { pos: this.house.marks.get('tree')!, gain: 0.2, rate: 1.7 });
      if (this.t - dt < 5 && !upstairs) captions.say('One by one, the tree lights go out', this.house.marks.get('tree')!, { seconds: 3 });
      this.house.embers.power = 0.25;
      if (this.bulbs > 0) return;
      this.check -= dt;
      if (this.check > 0) return;
      this.check = 0.4;
      const at = this.here() === 'living' ? this.waitingSpot() : upstairs ? this.hallSpot() : null;
      if (!at || (upstairs && this.watching(at.clone().setY(UP + 1.4)))) return;
      visitor.silhouette(true);
      visitor.show(at, this.player.pos);
      this.finale = 'waiting';
      this.t = 0;
      audio.play('creak', { pos: at, gain: 0.9, rate: 0.6, near: 3 });
      captions.say('A floorboard creaks behind you', at, { seconds: 4 });
      return;
    }
    if (this.finale === 'waiting') {
      this.want = 0.7;
      visitor.rig.lookAt = this.eye;
      const k = visitor.rig;
      k.yaw += Math.atan2(Math.sin(Math.atan2(this.eye.x - k.pos.x, this.eye.z - k.pos.z) - k.yaw), Math.cos(Math.atan2(this.eye.x - k.pos.x, this.eye.z - k.pos.z) - k.yaw)) * (1 - Math.exp(-dt * 2));
      if (this.t % 7 < dt && this.t > 4) { audio.play('breath-out', { pos: face, gain: 0.8, rate: 0.6, near: 3 }); captions.say('Slow, enormous breathing', face, { seconds: 3, gap: 5 }); }
      if (this.off(face) < 0.5 && this.clear(face)) { this.finale = 'seen'; this.t = 0; audio.play('shiver', { gain: 0.55 }); return; }
      // Walked away without looking: he will be upstairs instead.
      if (!this.near(k.pos, 9) || (this.t > 6 && !this.clear(face) && !this.near(k.pos, 5))) { visitor.hide(); this.finale = 'dark'; this.t = 5; }
      return;
    }
    if (this.finale === 'seen') {
      const t = this.t, at = (s: number) => t >= s && t - dt < s;
      this.want = t < 1.4 ? 0.85 : 0;
      visitor.rig.lookAt = this.eye;
      if (at(1.5)) { visitor.shush(true); audio.play('hush', { pos: face, gain: 0.9, near: 4 }); captions.say('Shhhh.', face, { seconds: 3 }); }
      // The lights come back, and he is only an old man in a red coat.
      visitor.glow.intensity = 2.2 * smoothstep(2.8, 4.4, t);
      if (at(2.8)) { visitor.silhouette(false); this.nerves.warm = true; audio.play('chimes', { gain: 0.5 }); }
      if (t > 2.8) this.bulbs = Math.min(BULBS, this.bulbs + dt * 70);
      this.house.embers.power = 0.25 + 0.75 * smoothstep(2.8, 4.5, t);
      if (at(4.6)) { audio.play('chuckle', { pos: face, gain: 0.7, near: 4 }); captions.say('A low, warm chuckle', face, { seconds: 3 }); visitor.rig.talking = 1.2; }
      if (at(5.2)) visitor.shush(false);
      if (at(6)) this.secrets.find('visitor');
      if (at(6.2)) this.note('He will not tell if you don’t.');
      if (t > 7.6) {
        this.finale = 'leaving';
        this.t = 0;
        const p = visitor.rig.pos, up = p.y > 2.5, goal = up ? v(13.2, UP, 5) : v(1.55, 0, 3.05);
        visitor.rig.lookAt = null;
        visitor.walk(this.nav.path(p, goal), 1.15);
      }
      return;
    }
    if (this.finale === 'leaving') {
      this.bulbs = Math.min(BULBS, this.bulbs + dt * 70);
      if (visitor.walking && this.t < 14) return;
      // A blink of darkness, and nobody is there.
      this.bulbs = 0;
      const p = visitor.rig.pos.clone();
      visitor.hide();
      this.finale = 'gone';
      this.onGone();
      this.t = 0;
      audio.play('whoosh', { pos: p, gain: 0.7, near: 4 });
      audio.play('sleigh', { pos: v(p.x, 6, p.z), gain: 0.7, near: 6, delay: 0.7 });
      captions.say('Bells, going up', v(p.x, 6, p.z), { seconds: 4 });
      return;
    }
    this.bulbs = Math.min(BULBS, this.bulbs + dt * 90);
    if (this.t > 8 && this.t - dt <= 8) for (let i = 0; i < 4; i++) audio.play('roof', { pos: v(4 + i * 1.6, 6.1, 5), gain: 0.6, near: 5, delay: i * 0.8 });
  }

  /** Back in bed with every secret found. */
  farewell() {
    const at = v(1, 5.5, -2);
    for (let i = 0; i < 4; i++) this.audio.play('roof', { pos: v(5 - i, 6, 3 - i), gain: 0.8, near: 5, delay: 1.2 + i * 0.75 });
    this.audio.play('chuckle', { pos: at, gain: 0.8, near: 6, delay: 4.4 });
    for (let i = 0; i < 3; i++) this.audio.play('sleigh', { pos: at, gain: 0.8, near: 6, delay: 5 + i });
    this.captions.say('Sleigh bells, right outside your window', at, { seconds: 6 });
  }

  // ---------- Timing ----------

  update(dt: number, busy: boolean, seen: Set<RoomId>) {
    this.time += dt;
    this.want = 0;
    if (this.finale !== 'no') this.visit(dt);
    if (this.now) {
      this.t += this.finale === 'no' ? dt : 0;
      this.want = Math.max(this.want, this.now.dread);
      if (!this.now.update || this.now.update(dt, this.t)) this.now = null;
    } else if (this.finale === 'no') {
      this.wait -= dt;
      this.check -= dt;
      if (this.check <= 0 && !busy) {
        this.check = 0.35;
        this.pick();
      }
    }
    for (const n of [...this.lateNote]) if (this.near(n.pos, n.r)) { this.note(n.text); this.lateNote.splice(this.lateNote.indexOf(n), 1); this.after = 2; }
    this.after = Math.max(0, this.after - dt);
    if (this.after > 0) this.want = Math.max(this.want, 0.3);
    this.dread = damp(this.dread, this.want, this.want > this.dread ? 4 : 0.8, dt);
    this.house.tree.lights.lit = this.bulbs >= BULBS ? Infinity : this.bulbs;
    const p = this.visitor.rig.pos;
    this.visitor.update(dt, seen.has(this.house.roomAt(p.x, p.y, p.z)));
  }
  private after = 0;

  private pick() {
    const open = this.scenes.filter((s) => !this.played.includes(s.id) && this.time > s.after);
    // Frights depend on being in one exact place, so they may skip the queue.
    const fright = open.find((s) => s.jump && this.wait < H.gap[0] * 0.6 && s.ready());
    const s = fright ?? (this.wait <= 0 ? open.filter((x) => !x.jump && x.ready()).sort(() => Math.random() - 0.5)[0] : undefined);
    if (!s) return;
    this.played.push(s.id);
    this.now = s;
    this.t = 0;
    this.wait = H.gap[0] + Math.random() * (H.gap[1] - H.gap[0]);
    s.start();
  }
}

