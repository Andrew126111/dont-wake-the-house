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
  live() {
    this.a.step = this.frame;
  }
}
