import * as THREE from 'three';
import { ROOMS, UP } from '../house/layout';
import type { Fsm } from '../ai/Fsm';
import type { App } from '../core/App';
import { Bot } from './Bot';

/** Development only. Freezes the real loop, runs the night at full speed without drawing, and takes stills from anywhere. */
export class Lab extends Bot {
  log: string[] = [];
  private frame: App['step'];
  constructor(private a: App) {
    super(a);
    this.frame = a.step.bind(a);
    a.step = () => {};
  }
  get s() {
    return this.a.session;
  }
  /** Note every change of state. */
  spy(name: string, fsm: Fsm<string>) {
    const old = fsm.onChange;
    fsm.onChange = (from, to) => { old(from, to); this.log.push(`${this.s.played.toFixed(1)} ${name}: ${from} > ${to}`); };
  }
  /** Skip ahead without drawing, stopping early if `until` says so. */
  sim(seconds: number, until?: () => unknown) {
    const p = this.a.pipeline, r = p.render;
    p.render = () => {};
    let t = 0;
    for (; t < seconds && !until?.(); t += 1 / 60) this.frame(1 / 60);
    p.render = r;
    return +t.toFixed(1);
  }
  override run(seconds: number, each?: () => void) {
    this.sim(seconds, each && (() => { each(); return false; }));
  }
  /** Bot helpers step the app directly. */
  quick<T>(f: () => T): T {
    const p = this.a.pipeline, r = p.render;
    p.render = () => {};
    this.a.step = this.frame;
    const out = f();
    this.a.step = () => {};
    p.render = r;
    return out;
  }
  /** Draw one still. */
  shot(eye: [number, number, number], at: [number, number, number] | THREE.Vector3) {
    const c = this.a.camera, keep = c.matrix.clone();
    c.position.set(...eye);
    c.lookAt(at instanceof THREE.Vector3 ? at : new THREE.Vector3(...at));
    c.updateMatrixWorld();
    const hands = this.s.hands.object;
    hands.visible = false;
    this.s.house.showOnly(this.s.house.visibleRooms(c.position));
    this.s.family.object.children.forEach((o) => { o.visible = true; });
    this.s.family.beam.light.shadow.needsUpdate = true;
    this.a.pipeline.render(this.s.scene, c, this.s.time);
    hands.visible = true;
    keep.decompose(c.position, c.quaternion, c.scale);
    c.updateMatrixWorld();
  }
  /** Use something by its prompt, wherever it is. */
  use(match: RegExp) {
    const it = this.s.house.interactables.find((i) => match.test(i.prompt() ?? ''));
    it?.use?.();
    return it?.prompt() ?? !!it;
  }
  /** Peel the tape with a hand as steady as `skill` (1 perfect, 0 not steering at all). */
  peel(skill = 1) {
    const p = this.s.presents, input = this.a.input, real = input.takeLook.bind(input);
    let snaps = 0, last = 0;
    input.takeLook = () => (real(), [p.drift * 0.05 * skill, 0]);
    this.key('KeyE', true);
    const t = this.sim(120, () => { if (p.progress < last - 0.3 && p.progress > 0) snaps++; last = p.progress; return !p.peeling; });
    this.key('KeyE', false);
    input.takeLook = real;
    return { t, snaps, tapes: p.tape, opened: p.opened > 0 };
  }
  /** Stand somewhere, facing a point. */
  stand(x: number, y: number, z: number, at: [number, number, number]) {
    const pl = this.s.player;
    pl.place(x, y, z, Math.atan2(-(at[0] - x), -(at[2] - z)), Math.atan2(at[1] - y - 1.12, Math.hypot(at[0] - x, at[2] - z)));
    this.sim(0.05);
  }
  /** Force one strange thing, if its moment is right. */
  scare(id: string) {
    const d = this.s.director as unknown as { scenes: { id: string; ready(): boolean; start(): void }[]; now: unknown; t: number; played: string[] };
    const s = d.scenes.find((x) => x.id === id)!;
    if (!s.ready()) return false;
    d.played.push(id);
    d.now = s;
    d.t = 0;
    s.start();
    return true;
  }
  /** Keep the house awake with noises in random places and report anybody who gets stuck or walks through things. */
  soak(minutes: number, every = 20) {
    const S = this.s, f = S.family, who = { dad: f.dad, mom: f.mom, ellie: f.ellie, dog: f.dog } as unknown as Record<string, { rig: { pos: THREE.Vector3; up?: number }; mover: { stuck: number }; fsm: { current: string } }>;
    const spots = ROOMS.map((r) => new THREE.Vector3((r.x0 + r.x1) / 2, r.floorY + 0.5, (r.z0 + r.z1) / 2)), stuck: string[] = [], inside: string[] = [], states: Record<string, Set<string>> = {};
    let next = 1, time = 0;
    const t0 = performance.now(), noted: Record<string, number> = {};
    this.sim(minutes * 60, () => {
      time += 1 / 60;
      if (time > next) { next = time + every * (0.4 + Math.random() * 1.6); S.noise.emit(spots[Math.floor(Math.random() * spots.length)], 5 + Math.random() * 14, 'soak', 'thrown'); }
      for (const [k, a] of Object.entries(who)) {
        (states[k] ??= new Set()).add(a.fsm.current);
        const p = a.rig.pos, at = `${k} ${a.fsm.current} ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} @${time.toFixed(0)}s`;
        if (a.mover.stuck > 3 && time - (noted[k] ?? -99) > 20) { noted[k] = time; stuck.push(at); }
        if (a.mover.stuck === 0 && !(p.y > 0.02 && p.y < UP - 0.02) && (a.rig.up ?? 1) > 0.95 && !f.nav.nearest(p.x, p.y, p.z, 0.35) && time - (noted[k + 'in'] ?? -99) > 20) { noted[k + 'in'] = time; inside.push(at); }
      }
      return !!S.ending;
    });
    return { stuck, inside, states: Object.fromEntries(Object.entries(states).map(([k, s]) => [k, [...s].join(' ')])), scenes: S.director.played.join(' '), ended: S.ending?.how ?? null, time: Math.round(time), wall: Math.round(performance.now() - t0) };
  }
  /** Point at something and press E on it, as a player would. Returns the prompt that was showing. */
  press(match: RegExp) {
    const it = this.s.house.interactables.find((i) => match.test(i.prompt() ?? ''));
    if (!it) return null;
    for (let i = 0; i < 3; i++) { this.quick(() => this.aim(it.pos)); this.sim(0.07); }
    const seen = this.s.interaction.focus?.prompt() ?? 'nothing';
    if (this.s.interaction.focus === it) this.quick(() => this.tap('KeyE'));
    return seen;
  }
  draw() {
    this.s.family.beam.light.shadow.needsUpdate = true;
    this.a.pipeline.render(this.s.scene, this.a.camera, this.s.time);
  }
  live() {
    this.a.step = this.frame;
  }
}
