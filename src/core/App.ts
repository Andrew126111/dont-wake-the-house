import * as THREE from 'three';
import { AudioEngine } from '../audio/AudioEngine';
import { CONFIG } from '../config';
import { Captions } from '../ui/Captions';
import { Hud } from '../ui/Hud';
import { Input } from './Input';
import { Pipeline } from './Pipeline';
import { Session } from './Session';

/** Owns the things that outlive a playthrough: renderer, input and interface. */
export class App {
  readonly camera = new THREE.PerspectiveCamera(CONFIG.render.fov, 1, CONFIG.render.near, CONFIG.render.far);
  readonly pipeline: Pipeline;
  readonly input: Input;
  readonly audio = new AudioEngine();
  readonly captions: Captions;
  session: Session;
  playing = false;
  private hud: Hud;
  private started = false;
  /** Rebuild the house once this frame is finished. */
  private fresh = false;
  private last = 0;

  constructor(private canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.pipeline = new Pipeline(canvas);
    this.input = new Input(canvas);
    this.hud = new Hud(ui, () => this.play());
    this.input.onLockChange = (locked) => { if (!locked && this.playing) this.pause(); };
    this.captions = new Captions(ui);
    this.session = this.newSession();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  private newSession() {
    const { camera, input, audio, captions } = this;
    return new Session({ camera, input, audio, captions, note: (t) => this.hud.note(t), onEnd: (_, who) => this.over(who) }, (Math.random() * 1e9) | 0);
  }

  private async play() {
    this.audio.unlock();
    this.audio.hush(false);
    this.started = true;
    this.playing = true;
    this.input.active = true;
    this.input.takeLook();
    this.hud.hideCard();
    await this.input.lock(); // if refused, dragging the mouse still looks around
  }

  private over(who?: string) {
    this.playing = false;
    this.input.active = false;
    document.exitPointerLock?.();
    this.audio.hush(true);
    this.hud.showCard('caught', who);
    this.fresh = true;
  }

  private pause() {
    this.playing = false;
    this.input.active = false;
    this.audio.hush(true);
    this.hud.showCard('paused');
  }

  private resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.pipeline.resize(innerWidth, innerHeight);
  }

  /** Advance one frame. Separate from the loop so tests can drive it directly. */
  step(dt: number) {
    const s = this.session;
    if (this.playing) s.play(dt);
    else if (!this.started) s.titleCamera(s.time);
    if (this.playing || !this.started) s.ambient(dt, this.canvas.height);
    this.hud.update(this.playing ? dt : 0, s);
    const p = CONFIG.post, d = this.playing ? s.family.danger : 0;
    this.pipeline.setLook({ vignette: p.vignette + d * p.dangerVignette, grain: p.grain + d * p.dangerGrain });
    this.input.endFrame();
    this.pipeline.render(s.scene, this.camera, s.time);
    if (this.fresh) {
      this.fresh = false;
      this.started = false;
      s.dispose();
      this.session = this.newSession();
    }
  }

  start() {
    const frame = (now: number) => {
      requestAnimationFrame(frame);
      const dt = Math.min((now - this.last) / 1000, 0.05);
      this.last = now;
      this.step(Math.max(dt, 0));
    };
    requestAnimationFrame((now) => { this.last = now; frame(now); });
  }
}
