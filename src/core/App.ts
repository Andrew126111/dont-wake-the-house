import * as THREE from 'three';
import { AudioEngine } from '../audio/AudioEngine';
import { CONFIG } from '../config';
import { Captions } from '../ui/Captions';
import { Hud } from '../ui/Hud';
import { Menu, type Report } from '../ui/Menu';
import { Settings } from '../ui/Settings';
import { Input } from './Input';
import { Pipeline } from './Pipeline';
import { Quality } from './Quality';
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
  readonly settings = new Settings();
  readonly menu: Menu;
  private hud: Hud;
  private started = false;
  /** Rebuild the house once this frame is finished. */
  private fresh = false;
  private last = 0;
  private quality = new Quality();

  constructor(private canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.pipeline = new Pipeline(canvas);
    this.input = new Input(canvas);
    this.hud = new Hud(ui);
    this.input.onLockChange = (locked) => { if (!locked && this.playing) this.pause(); };
    this.captions = new Captions(ui);
    this.session = this.newSession();
    this.menu = new Menu(ui, this.settings);
    this.menu.onPlay = () => void this.play();
    this.menu.onTitle = () => this.menu.title();
    this.menu.onRestart = () => { this.renew(); void this.play(); };
    this.menu.title();
    this.settings.onChange = () => this.apply();
    this.apply();
    addEventListener('keydown', (e) => {
      if ((e.code === 'KeyP' || e.code === 'Escape') && this.playing && !e.repeat) { document.exitPointerLock?.(); this.pause(); }
    });
    addEventListener('blur', () => { if (this.playing && this.input.locked) this.pause(); });
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  private newSession() {
    const { camera, input, audio, captions } = this;
    return new Session({ camera, input, audio, captions, note: (t) => this.hud.note(t), onEnd: (r) => this.over(r) }, (Math.random() * 1e9) | 0);
  }

  private async play() {
    this.audio.unlock();
    this.audio.hush(false);
    this.started = true;
    this.playing = true;
    this.apply();
    this.input.active = true;
    this.input.takeLook();
    this.menu.hide();
    this.hud.show(true);
    await this.input.lock(); // if refused, dragging the mouse still looks around
  }

  private over(r: Report) {
    this.halt();
    this.menu.ended(r);
    // Rebuild the house once this frame is finished, so the menu sits over a fresh bedroom.
    this.fresh = true;
  }

  private pause() {
    if (!this.playing) return;
    this.halt();
    this.menu.paused();
  }

  private halt() {
    this.playing = false;
    this.input.active = false;
    document.exitPointerLock?.();
    this.audio.hush(true);
    this.hud.show(false);
  }

  private renew() {
    this.fresh = false;
    this.started = false;
    this.session.dispose();
    this.hud.reset();
    this.session = this.newSession();
    this.apply();
  }

  /** Push the settings out to everything that cares. */
  private apply() {
    const v = this.settings.values;
    this.input.sensitivity = v.sensitivity;
    this.audio.setVolume(v.volume);
    if (!this.playing) this.audio.hush(true);
    this.captions.enabled = v.subtitles && this.started;
    if (!v.subtitles) this.captions.clear();
    this.session.player.headBob = v.headBob;
    this.session.jumpScares = v.scares;
    this.pipeline.setLook({ brightness: v.brightness });
  }

  private resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.pipeline.resize(innerWidth, innerHeight, this.quality.scale);
  }

  /** Advance one frame. Separate from the loop so tests can drive it directly. */
  step(dt: number) {
    const s = this.session;
    if (this.playing) s.play(dt);
    else if (!this.started) s.titleCamera(s.time);
    if (this.playing || !this.started) s.ambient(dt, this.canvas.height);
    this.hud.update(this.playing ? dt : 0, s);
    const p = CONFIG.post, d = this.playing ? s.danger : 0;
    this.pipeline.setLook({ vignette: p.vignette + d * p.dangerVignette, grain: this.settings.values.grain ? p.grain + d * p.dangerGrain : 0 });
    this.input.endFrame();
    this.pipeline.render(s.scene, this.camera, s.time);
    if (this.fresh) this.renew();
  }

  start() {
    const frame = (now: number) => {
      requestAnimationFrame(frame);
      const real = (now - this.last) / 1000, dt = Math.min(real, 0.05);
      this.last = now;
      this.step(Math.max(dt, 0));
      if (this.playing && !document.hidden && this.quality.sample(real)) this.resize();
    };
    requestAnimationFrame((now) => { this.last = now; frame(now); });
  }
}
