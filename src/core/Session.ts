import * as THREE from 'three';
import { Household } from '../ai/Household';
import type { Parent } from '../ai/Parent';
import { Visible } from '../ai/Sight';
import type { AudioEngine } from '../audio/AudioEngine';
import { Foley } from '../audio/Foley';
import { Nerves } from '../audio/Nerves';
import { CONFIG } from '../config';
import { Night } from '../flow/Night';
import { Director } from '../horror/Director';
import { Presents } from '../flow/Presents';
import { Secrets } from '../flow/Secrets';
import { setMoonWindows } from '../fx/lightField';
import { Dust, Snow } from '../fx/Particles';
import { House } from '../house/House';
import { HOUSE, ROOMS, UP, type RoomId } from '../house/layout';
import { buildOutside } from '../house/Outside';
import { Interaction } from '../interaction/Interaction';
import { Items } from '../items/Items';
import { Throwables } from '../items/Throwables';
import { Acoustics } from '../noise/Acoustics';
import { NoiseSystem } from '../noise/NoiseSystem';
import { Flashlight } from '../player/Flashlight';
import { Hands } from '../player/Hands';
import { Hiding } from '../player/Hiding';
import { Player } from '../player/Player';
import type { Captions } from '../ui/Captions';
import type { EndKind, Report } from '../ui/Menu';
import type { Input } from './Input';
import { smoothstep } from './math';

const L = CONFIG.light;

/** What a playthrough needs from the outside world. */
export interface Services {
  camera: THREE.PerspectiveCamera;
  input: Input;
  audio: AudioEngine;
  captions: Captions;
  /** Short note at the top of the screen. */
  note: (text: string) => void;
  onEnd: (report: Report) => void;
}

/** One playthrough: the house and everybody in it. Thrown away and rebuilt on restart. */
export class Session {
  readonly scene = new THREE.Scene();
  readonly house: House;
  readonly player: Player;
  readonly flashlight = new Flashlight();
  readonly hands = new Hands();
  readonly interaction: Interaction;
  readonly acoustics: Acoustics;
  readonly noise: NoiseSystem;
  readonly foley: Foley;
  readonly items: Items;
  readonly throwables: Throwables;
  readonly hiding: Hiding;
  readonly family: Household;
  readonly presents: Presents;
  readonly secrets: Secrets;
  readonly night: Night;
  readonly nerves: Nerves;
  readonly director: Director;
  /** Set once the night is over one way or another. */
  ending: { how: EndKind; t: number; by?: Parent; told: boolean } | null = null;
  /** Seconds since the title appeared, and seconds of actual play. */
  time = 0;
  played = 0;
  /** 0..1, everything frightening at once, for the edges of the screen. */
  danger = 0;
  /** Off turns the two real frights into quiet ones. */
  jumpScares = true;
  /** Screen darkness for quick transitions, 0 clear to 1 black. */
  black = 0;
  private dust = new Dust();
  private snow: Snow;
  private moon: THREE.DirectionalLight;
  private moonStale = 0;
  /** Rooms the player could see into this frame. */
  private seen = new Set<RoomId>();
  private lastVersion = -1;
  private windowTimer = 0;
  private handPos = new THREE.Vector3();

  constructor(readonly services: Services, seed: number) {
    const { camera, audio, captions, note } = services;
    this.house = new House(seed);
    this.player = new Player(camera, this.house);
    this.acoustics = new Acoustics(this.house);
    this.noise = new NoiseSystem(this.acoustics);
    audio.route = (a, b) => this.acoustics.travel(a, b);
    this.squeakyDoors();
    this.foley = new Foley(this.house, audio, this.noise, captions, this.player, this.acoustics);
    this.items = new Items(this.house);
    this.throwables = new Throwables(this.house, this.scene);
    this.hiding = new Hiding(this.house, this.player);
    this.family = new Household(this.house, audio, captions, this.foley, this.noise, this.items, note, new Visible(this.house, this.player, this.flashlight, this.hiding));
    this.family.onCaught = (by) => this.caught(by);
    this.scene.add(this.family.object);
    this.presents = new Presents(this.house, this.player, audio, this.noise, this.items);
    this.presents.onNote = note;
    this.secrets = new Secrets(this.house);
    this.secrets.onFind = (_, text, n, of) => {
      this.hands.touch();
      for (const [i, r] of [1, 1.2599, 1.4983, 2].entries()) audio.play('celesta', { gain: 0.16, rate: r, delay: i * 0.13, bus: 'music' });
      if (text) note(text);
      note(`Secret ${n} of ${of}`);
    };
    this.night = new Night(this.house, this.player, this.family, this.flashlight, this.presents, this.secrets, audio, this.items);
    this.night.onNote = note;
    this.night.onBed = () => { this.ending = { how: this.night.ending, t: 0, told: false }; if (this.night.ending === 'secret') this.director.farewell(); };
    this.night.onLate = () => { if (!this.ending) { this.ending = { how: 'late', t: 0, told: false }; this.presents.stop(); audio.play('chime', { gain: 0.6 }); captions.say('An alarm clock rings upstairs', null, { seconds: 4 }); } };
    this.nerves = new Nerves(audio);
    this.director = new Director(this.house, this.player, audio, captions, this.foley, this.noise, this.family.nav, this.nerves, this.secrets, this.presents, note);
    // Bells and hooves on the roof are enough to wake a light sleeper.
    this.director.onGone = () => this.family.thirsty();
    this.scene.add(this.director.object);
    this.interaction = new Interaction(this.house, this.player, (d) => this.tryLock(d));
    this.wire();

    this.scene.fog = new THREE.FogExp2(L.fogColor, L.fogDensity);
    this.scene.add(new THREE.HemisphereLight(L.ambientSky, L.ambientGround, L.ambientIntensity));
    this.scene.add(buildOutside(), this.house.group, this.dust.object);
    this.scene.add(camera, this.flashlight.light, this.flashlight.light.target);
    camera.clear();
    camera.add(this.hands.object);
    const box = new THREE.Box3(new THREE.Vector3(HOUSE.x0, 0, HOUSE.z0), new THREE.Vector3(HOUSE.x1, UP + 2.6, HOUSE.z1));
    this.snow = new Snow(box.clone().expandByScalar(0.12));
    this.moon = this.makeMoon(box);
    this.scene.add(this.snow.object, this.moon, this.moon.target);
    for (const d of this.house.doors) d.setBlockers(() => [{ x: this.player.pos.x, z: this.player.pos.z, r: CONFIG.player.radius, y: this.player.pos.y }]);
    this.player.place(2.02, UP, 1.75, 1.75, -0.02);
    this.house.setClock(this.minutes);
    this.house.update(0, 0);
  }

  /** Minutes since midnight. */
  get minutes() {
    return Math.min(CONFIG.clock.end, CONFIG.clock.start + this.played / CONFIG.clock.secondsPerMinute);
  }

  /** A few doors complain loudly; which ones changes every time. */
  private squeakyDoors() {
    const doors = this.house.doors.filter((d) => d.def.id !== 'kid-hall').sort(() => this.house.rnd() - 0.5);
    doors.forEach((d, i) => { d.squeak = i < 6 ? 0.65 + this.house.rnd() * 0.35 : 0.05 + this.house.rnd() * 0.15; });
    this.house.door('kid-hall').squeak = 0.75;
    for (const d of this.house.doors) {
      const pos = d.hingePoint();
      this.house.interactables.push({
        get pos() { return pos.copy(d.hingePoint()); },
        radius: 0.12, reach: 1.3, priority: 0.03,
        prompt: () => (d.squeak > 0.3 && this.items.bag.oil > 0 && !d.held ? 'Oil the squeaky hinge' : null),
        use: () => {
          this.items.spend('oil');
          d.squeak = 0;
          this.services.audio.play('oil', { pos: d.hingePoint(), gain: 0.6 });
          this.services.note('The hinge is as quiet as a mouse now.');
        },
      });
    }
  }

  private tryLock(d: House['doors'][number]) {
    const { audio, note } = this.services;
    if (!this.items.bag.key) {
      this.foley.locked(d);
      return note('Locked. The key must be somewhere in the house.');
    }
    d.locked = false;
    this.family.rescan();
    audio.play('unlock', { pos: d.handle(), gain: 0.6 });
    this.noise.emit(d.handle(), 2.4, 'lock');
    note('The study is unlocked.');
  }

  /** Connect what the player does to sound, noise and hands. */
  private wire() {
    const { audio, note } = this.services, { player, hands, items, throwables, noise, house } = this;
    player.onFootstep = (stance, speed) => this.foley.footstep(stance, speed);
    items.onTake = (kind, text) => {
      hands.touch();
      audio.play(kind === 'key' ? 'shake-bells' : 'pickup', { gain: 0.5 });
      audio.play('chimes', { gain: 0.35, delay: 0.08 });
      noise.emit(player.pos, 0.8, 'pickup');
      if (kind === 'socks') this.foley.socks = true;
      note(text);
    };
    items.onJar = (pos) => {
      audio.play('hit-glass', { pos, gain: 0.25, rate: 0.6 });
      noise.emit(pos, player.stance === 'walk' ? 4 : 1.8, 'jar');
    };
    throwables.onPick = (t) => {
      hands.touch();
      hands.hold(t.object);
      audio.play('pickup', { gain: 0.4 });
      noise.emit(player.pos, 0.8, 'pickup');
      if (!this.toldThrow) { this.toldThrow = true; note(`Click to throw it, or E to put it down. A noise over there can keep people away from here.`); }
    };
    throwables.onImpact = (t, speed) => this.foley.impact(t, speed);
    this.hiding.onRustle = (pos, quiet) => {
      audio.play('cupboard', { pos, gain: quiet ? 0.25 : 0.6, rate: quiet ? 0.7 : 1 });
      noise.emit(pos, quiet ? 1.4 : 3.6, 'closet');
    };
    this.interaction.onEmpty = () => {
      if (this.hiding.closet) this.hiding.leave();
      else if (throwables.held) this.letGo(0.7, -0.3);
    };
    const flap = house.things.get('chute-flap')!;
    house.updaters.push((_, dt) => { this.flapT += dt; flap.rotation.x = -Math.exp(-this.flapT * 1.6) * Math.abs(Math.sin(this.flapT * 4.2)) * 1.1; });
    const chute = house.marks.get('chute')!, out = house.marks.get('chute-out')!;
    house.interactables.push({
      pos: chute, radius: 0.25,
      prompt: () => (player.gliding ? null : 'Slide down the laundry chute'),
      use: () => this.slideDown(chute, out),
    });
  }
  private toldThrow = false;

  private slideDown(chute: THREE.Vector3, out: THREE.Vector3) {
    const { player, services: { audio } } = this;
    audio.play('chute', { gain: 0.6 });
    this.flapT = 0;
    const y = UP - 0.35;
    player.glideTo([new THREE.Vector3(chute.x - 0.35, UP, chute.z), new THREE.Vector3(chute.x + 0.05, y, chute.z), new THREE.Vector3(chute.x - 0.3, 0.9, chute.z), new THREE.Vector3(chute.x - 0.5, 0.45, chute.z), out], 2.5, -Math.PI / 2, () => {});
    setTimeout(() => this.noise.emit(new THREE.Vector3(13.4, 0.5, 5), 5, 'thud'), 1500);
  }
  private flapT = 9;

  /** Throw or drop what is in the left hand. */
  private letGo(speed: number, up: number) {
    const t = this.throwables.held, cam = this.services.camera;
    if (!t) return;
    const dir = cam.getWorldDirection(new THREE.Vector3());
    const from = cam.position.clone().addScaledVector(dir, 0.35).add(new THREE.Vector3(0, -0.08, 0));
    // Never start inside a wall.
    if (!this.house.world.isFree(from.x, from.z, t.kind.r, from.y - t.kind.r, from.y + t.kind.r)) from.copy(cam.position);
    this.hands.hold(null);
    this.scene.add(t.object);
    this.throwables.release(from, dir.multiplyScalar(speed).add(new THREE.Vector3(0, up, 0)));
    if (speed > 2) this.services.audio.play('whoosh', { gain: 0.5 });
  }

  /** One light for the whole house. Its large shadow map is redrawn only when a door or curtain moves. */
  private makeMoon(house: THREE.Box3) {
    const moon = new THREE.DirectionalLight(L.moonColor, L.moonIntensity);
    const sphere = house.getBoundingSphere(new THREE.Sphere());
    moon.target.position.copy(sphere.center);
    moon.position.copy(sphere.center).addScaledVector(new THREE.Vector3(...L.moonDir).normalize(), -(sphere.radius + 4));
    moon.castShadow = true;
    moon.shadow.mapSize.set(4096, 4096);
    moon.shadow.radius = 2;
    moon.shadow.bias = -0.0005;
    moon.shadow.normalBias = 0.018;
    const c = moon.shadow.camera;
    c.left = c.bottom = -sphere.radius;
    c.right = c.top = sphere.radius;
    c.near = 1;
    c.far = sphere.radius * 2 + 6;
    moon.shadow.autoUpdate = false;
    moon.shadow.needsUpdate = true;
    return moon;
  }

  /** The lights come on, somebody is standing there, and that is that. */
  private caught(by: Parent) {
    if (this.ending) return;
    this.ending = { how: 'caught', t: 0, by, told: false };
    const { audio, captions } = this.services, { x, y, z } = by.rig.pos;
    by.fsm.go('catching');
    this.presents.stop();
    this.player.perch = null;
    this.interaction.drop();
    this.flashlight.on = false;
    const lamp = this.house.switches.find((s) => s.room === this.house.roomAt(x, y, z));
    if (lamp) { lamp.light.on = true; audio.play('switch', { pos: lamp.pos, gain: 0.9 }); }
    audio.play('gasp', { gain: 0.7 });
    captions.say('You gasp', null);
  }

  private finish(dt: number) {
    const e = this.ending!;
    e.t += dt;
    if (e.by) {
      const h = e.by.rig.head, c = this.services.camera.position;
      this.player.lookTowards(Math.atan2(-(h.x - c.x), -(h.z - c.z)), Math.atan2(h.y - 0.12 - c.y, Math.hypot(h.x - c.x, h.z - c.z)));
      if (e.t > 0.9 && !e.told) { e.told = true; const l = e.by.setup.lines.caught; e.by.say('caught', l[Math.floor(Math.random() * l.length)]); }
      this.black = smoothstep(3.2, 4.6, e.t);
      if (e.t > 5) this.over(e);
      return;
    }
    const late = e.how === 'late';
    if (!late && !e.told && e.t > 2.4) { e.told = true; this.services.note('You pull the quilt up to your nose.'); }
    this.black = late ? smoothstep(0.6, 2.4, e.t) : smoothstep(4.6, 7.4, e.t);
    if (e.t > (late ? 3 : 8)) this.over(e);
  }

  private over(e: NonNullable<Session['ending']>) {
    e.t = -1e9;
    const m = Math.floor(this.minutes);
    this.black = 1;
    this.services.onEnd({
      kind: e.how, who: e.by?.setup.name ?? '', clock: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`,
      played: this.played, noises: this.noise.count, closeCalls: this.family.closeCalls, secrets: this.secrets.report(),
    });
  }

  /** Slow drifting view of the bedroom behind the title. */
  titleCamera(time: number) {
    const { camera } = this.services;
    this.hands.object.visible = false;
    camera.position.set(4.05 + Math.sin(time * 0.17) * 0.06, 4.42 + Math.sin(time * 0.23) * 0.03, 3.3);
    camera.lookAt(1.55, 3.82, 1.05);
    camera.updateMatrixWorld();
  }

  /** Advance the playthrough. */
  play(dt: number) {
    const { player, services: { input, audio, note } } = this;
    if (this.ending) this.finish(dt);
    else { this.played += dt; this.night.update(dt, this.minutes); }
    if (!this.ending) this.presents.update(dt, input, this.family.danger);
    this.hands.object.visible = true;
    if (!this.ending && input.justPressed('KeyF') && this.flashlight.toggle()) { this.hands.press(); audio.play('torch', { gain: 0.35 }); this.noise.emit(player.pos, 0.6, 'torch'); }
    if (this.flashlight.battery <= 0 && this.items.spend('battery')) {
      this.flashlight.battery = CONFIG.items.batteryCharge;
      audio.play('battery', { gain: 0.5 });
      note('You click in a fresh battery.');
    }
    this.interaction.enabled = !player.gliding && !this.ending && !this.presents.peeling;
    player.held = !!this.ending?.by || this.ending?.how === 'late' || !!this.presents.peeling;
    this.interaction.update(input);
    this.hands.gripping = !!this.interaction.held;
    if (this.throwables.held && !player.gliding && (input.justPressed('Mouse0') || input.justPressed('KeyG'))) this.letGo(CONFIG.items.throwSpeed, 1.5);
    player.update(dt, input);
    this.hiding.update(dt);
    this.hands.update(dt, player, this.flashlight.level);
    this.hands.object.updateWorldMatrix(true, true);
    this.throwables.held?.relight(this.handPos.copy(player.pos).setY(player.pos.y + 0.5));
    this.throwables.update(dt);
    this.flashlight.update(dt, this.services.camera, this.hands.torchTip);
    this.house.setClock(this.minutes);
    this.foley.clock(this.minutes);
    const danger = Math.max(this.family.danger, this.director.dread);
    this.director.jumpScares = this.jumpScares;
    this.director.update(dt, this.family.danger > 0.45 || !!this.presents.peeling || !!this.ending, this.seen);
    this.danger = danger;
    this.nerves.update(dt, danger, !!this.hiding.hidden, player.moveAmount);
  }

  /** Keep the world alive; also runs behind the title. */
  ambient(dt: number, pixelHeight: number) {
    const { camera, audio, captions } = this.services;
    this.time += dt;
    this.house.update(this.time, dt);
    this.noise.update(dt);
    this.foley.update(dt);
    audio.update(dt, camera);
    captions.update(dt, camera);
    this.dust.update(this.time, pixelHeight);
    this.snow.update(this.time, pixelHeight);
    this.windowTimer -= dt;
    if (this.windowTimer <= 0) {
      this.windowTimer = 0.2;
      setMoonWindows(ROOMS, camera.position, this.house.windowOpen);
    }
    this.updateMoonShadow(dt);
    this.family.update(dt, this.seen, this.played > 0);
  }

  private updateMoonShadow(dt: number) {
    this.moonStale -= dt;
    const v = this.house.world.version + this.house.fixtures.reduce((s, f) => s + (f.kind === 'curtain' ? f.t : 0), 0);
    const redraw = v !== this.lastVersion && this.moonStale <= 0;
    if (redraw) {
      this.lastVersion = v;
      this.moonStale = 0.12;
      this.moon.shadow.needsUpdate = true;
      this.house.showAll(); // hidden rooms still shape the moonlight
    }
    this.seen = this.house.visibleRooms(this.services.camera.position);
    if (!redraw) this.house.showOnly(this.seen);
  }

  dispose() {
    this.nerves.dispose();
    this.foley.dispose();
    this.services.audio.stopAll();
    this.services.captions.clear();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach((x) => x.dispose());
      if (o instanceof THREE.Light) o.dispose();
    });
    this.services.camera.clear();
  }
}
