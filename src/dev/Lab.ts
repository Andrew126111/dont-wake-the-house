import * as THREE from 'three';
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
  draw() {
    this.s.family.beam.light.shadow.needsUpdate = true;
    this.a.pipeline.render(this.s.scene, this.a.camera, this.s.time);
  }
  live() {
    this.a.step = this.frame;
  }
}
