import * as THREE from 'three';
import { damp } from '../core/math';
import type { Route } from '../noise/Acoustics';
import { RECIPES, type SoundName } from './sounds';
import { filter, makeRng, noise, SR } from './synth';

/**
 * To use a recording instead of a generated sound, put the file in public/audio and list it here,
 * for example { 'step-wood': ['step-wood-1.ogg', 'step-wood-2.ogg'] }. Nothing else needs to change.
 */
export const OVERRIDES: Partial<Record<SoundName, string[]>> = {};

export type Bus = 'sfx' | 'ambience' | 'music';
export interface PlayOptions {
  /** Where it comes from. Pass a live vector or a function for things that move. Leave out for sounds in your own head. */
  pos?: THREE.Vector3 | (() => THREE.Vector3);
  gain?: number;
  rate?: number;
  loop?: boolean;
  bus?: Bus;
  /** Metres at which it has dropped to half. */
  near?: number;
  delay?: number;
}


/** One playing sound. */
export class Voice {
  over = false;
  private target: number;
  gainNow: number;
  constructor(private ctx: AudioContext, readonly src: AudioBufferSourceNode, private amp: GainNode, readonly lowpass: BiquadFilterNode, readonly panner: PannerNode | null, readonly at: (() => THREE.Vector3) | null, readonly near: number, gain: number) {
    this.target = this.gainNow = gain;
    src.onended = () => { this.over = true; amp.disconnect(); lowpass.disconnect(); panner?.disconnect(); };
  }
  set gain(v: number) { this.target = v; }
  get gain() { return this.target; }
  set rate(v: number) { this.src.playbackRate.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  stop(fade = 0.1) {
    if (this.over) return;
    this.amp.gain.cancelScheduledValues(this.ctx.currentTime);
    this.amp.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3);
    this.src.stop(this.ctx.currentTime + fade);
    this.over = true;
  }
  /** `reach` is how much of the sound survives the trip. */
  tick(dt: number, reach: number) {
    if (this.over) return;
    this.gainNow = damp(this.gainNow, this.target * reach, 14, dt);
    this.amp.gain.setTargetAtTime(this.gainNow, this.ctx.currentTime, 0.02);
  }
}

/** Mixer, sound bank and 3D placement. Works silently until the browser allows audio. */
export class AudioEngine {
  readonly ctx = new AudioContext({ latencyHint: 'interactive' });
  readonly ready: Promise<void>;
  private bank = new Map<SoundName, AudioBuffer[]>();
  private master = this.ctx.createGain();
  private buses = {} as Record<Bus, GainNode>;
  private reverb = this.ctx.createConvolver();
  private voices: Voice[] = [];
  private lastPick = new Map<SoundName, number>();
  private timer = 0;
  private routes = new WeakMap<Voice, Route>();
  private ears = new THREE.Vector3();
  private volume = 0.8;

  constructor() {
    const { ctx } = this;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 6;
    this.master.connect(limiter).connect(ctx.destination);
    this.master.gain.value = this.volume;
    for (const b of ['sfx', 'ambience', 'music'] as const) {
      this.buses[b] = ctx.createGain();
      this.buses[b].connect(this.master);
    }
    // Short, dark room echo.
    // Convolvers insist on the context's own sample rate.
    const r = makeRng(3), rate = ctx.sampleRate, ir = ctx.createBuffer(2, Math.floor(rate * 1.1), rate);
    for (let c = 0; c < 2; c++) {
      const b = filter(noise((1.1 * rate) / SR, r), 'low', (2600 * SR) / rate);
      for (let i = 0; i < b.length; i++) b[i] *= Math.exp((-i / rate) * 6.5) * 0.5;
      ir.copyToChannel(b.slice(0, ir.length) as Float32Array<ArrayBuffer>, c);
    }
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.2;
    this.buses.sfx.connect(this.reverb).connect(wet).connect(this.master);
    this.ready = this.build();
  }

  /** Renders the bank a little at a time so the title screen never stutters. */
  private async build() {
    let t = performance.now();
    for (const name of Object.keys(RECIPES) as SoundName[]) {
      const files = OVERRIDES[name];
      if (files) {
        const loaded = await Promise.allSettled(files.map(async (f) => this.ctx.decodeAudioData(await (await fetch(`${import.meta.env.BASE_URL}audio/${f}`)).arrayBuffer())));
        const ok = loaded.flatMap((l) => (l.status === 'fulfilled' ? [l.value] : []));
        if (ok.length) { this.bank.set(name, ok); continue; }
        console.warn(`Could not load audio for "${name}", using the built-in sound`);
      }
      const { make, variants = 1 } = RECIPES[name] as { make: (r: () => number) => Float32Array; variants?: number };
      const list: AudioBuffer[] = [];
      for (let i = 0; i < variants; i++) {
        const data = make(makeRng(i * 977 + name.length * 31 + name.charCodeAt(0)));
        const b = this.ctx.createBuffer(1, data.length, SR);
        b.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
        list.push(b);
        if (performance.now() - t > 7) { await new Promise((r) => setTimeout(r, 4)); t = performance.now(); }
      }
      this.bank.set(name, list);
    }
  }

  unlock() {
    if (this.ctx.state !== 'running') void this.ctx.resume();
  }
  setVolume(v: number) {
    this.volume = v;
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }
  /** Dip everything, for pausing. */
  hush(on: boolean) {
    this.master.gain.setTargetAtTime(on ? 0 : this.volume, this.ctx.currentTime, on ? 0.12 : 0.25);
  }
  setBus(b: Bus, v: number, time = 0.4) {
    this.buses[b].gain.setTargetAtTime(v, this.ctx.currentTime, time);
  }

  private pick(name: SoundName) {
    const list = this.bank.get(name);
    if (!list) return null;
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === this.lastPick.get(name)) i = (i + 1) % list.length;
    this.lastPick.set(name, i);
    return list[i];
  }

  play(name: SoundName, o: PlayOptions = {}): Voice | null {
    const buffer = this.pick(name);
    // While audio is still blocked, queued sounds would all fire at once later.
    if (!buffer || (this.ctx.state !== 'running' && !o.loop)) return null;
    const { ctx } = this, src = ctx.createBufferSource(), amp = ctx.createGain(), low = ctx.createBiquadFilter();
    src.buffer = buffer;
    src.loop = !!o.loop;
    src.playbackRate.value = o.rate ?? 1;
    low.type = 'lowpass';
    low.frequency.value = 18000;
    low.Q.value = 0.3;
    let panner: PannerNode | null = null;
    const p = o.pos, at = p ? (typeof p === 'function' ? p : () => p) : null;
    if (at) {
      panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.rolloffFactor = 0; // distance is worked out from the acoustics instead
    }
    src.connect(low).connect(amp);
    if (panner) amp.connect(panner).connect(this.buses[o.bus ?? 'sfx']);
    else amp.connect(this.buses[o.bus ?? 'sfx']);
    const v = new Voice(ctx, src, amp, low, panner, at, o.near ?? 2.2, o.gain ?? 1);
    const reach = this.place(v, true);
    amp.gain.value = o.loop ? 0 : (o.gain ?? 1) * reach;
    v.gainNow = amp.gain.value;
    src.start(ctx.currentTime + (o.delay ?? 0));
    this.voices.push(v);
    return v;
  }

  /** Set by the session so sounds bend round corners. */
  route: ((from: THREE.Vector3, to: THREE.Vector3) => Route) | null = null;

  private place(v: Voice, fresh: boolean): number {
    if (!v.at || !v.panner) return 1;
    const p = v.at(), now = this.ctx.currentTime;
    let route = this.routes.get(v);
    if (fresh || !route) {
      route = this.route?.(p, this.ears) ?? { direct: p.distanceTo(this.ears), heard: p.distanceTo(this.ears), via: null };
      this.routes.set(v, route);
      const lost = Math.max(0, route.heard - route.direct);
      v.lowpass.frequency.setTargetAtTime(Math.max(260, 17000 * Math.exp(-lost * 0.42)), now, 0.06);
    }
    const from = route.via ?? p;
    // Sounds round a corner seem to come from the doorway, but not entirely.
    const k = route.via ? 0.75 : 0;
    const x = p.x + (from.x - p.x) * k, y = p.y + (from.y - p.y) * k, z = p.z + (from.z - p.z) * k;
    v.panner.positionX.setTargetAtTime(x, now, 0.04);
    v.panner.positionY.setTargetAtTime(y, now, 0.04);
    v.panner.positionZ.setTargetAtTime(z, now, 0.04);
    const d = route.heard;
    return 1 / (1 + (d / v.near) ** 1.7);
  }

  update(dt: number, camera: THREE.Camera) {
    const l = this.ctx.listener, t = this.ctx.currentTime;
    camera.getWorldPosition(this.ears);
    const e = camera.matrixWorld.elements;
    if (l.positionX) {
      const set = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, 0.02);
      set(l.positionX, this.ears.x); set(l.positionY, this.ears.y); set(l.positionZ, this.ears.z);
      set(l.forwardX, -e[8]); set(l.forwardY, -e[9]); set(l.forwardZ, -e[10]);
      set(l.upX, e[4]); set(l.upY, e[5]); set(l.upZ, e[6]);
    } else {
      // Firefox still uses the older calls.
      l.setPosition(this.ears.x, this.ears.y, this.ears.z);
      l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
    }
    this.timer -= dt;
    const fresh = this.timer <= 0;
    if (fresh) this.timer = 0.12;
    this.voices = this.voices.filter((v) => !v.over);
    for (const v of this.voices) v.tick(dt, this.place(v, fresh));
  }

  stopAll(fade = 0.3) {
    for (const v of this.voices) v.stop(fade);
    this.voices = [];
  }
  get playing() {
    return this.voices.length;
  }
}
