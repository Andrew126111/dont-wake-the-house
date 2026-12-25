import * as THREE from 'three';
import { CONFIG } from '../config';
import { Dust, Snow } from '../fx/Particles';
import { setMoonWindows } from '../fx/lightField';
import { CollisionWorld } from '../house/CollisionWorld';
import { ROOMS } from '../house/layout';
import { buildOutside } from '../house/Outside';
import { buildKidBedroom } from '../house/rooms/kidBedroom';
import { Flashlight } from '../player/Flashlight';
import { Hands } from '../player/Hands';
import { Player } from '../player/Player';
import { Hud } from '../ui/Hud';
import { Input } from './Input';
import { Pipeline } from './Pipeline';

const L = CONFIG.light;

export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(CONFIG.render.fov, 1, CONFIG.render.near, CONFIG.render.far);
  readonly world = new CollisionWorld();
  readonly pipeline: Pipeline;
  readonly input: Input;
  readonly player: Player;
  readonly flashlight = new Flashlight();
  readonly hands = new Hands();
  playing = false;
  private hud: Hud;
  private started = false;
  private dust = new Dust();
  private snow: Snow;
  private room = buildKidBedroom(this.world);
  private time = 0;
  private last = 0;

  constructor(private canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.pipeline = new Pipeline(canvas);
    this.input = new Input(canvas);
    this.player = new Player(this.camera, this.world);
    this.hud = new Hud(ui, () => this.play());
    this.input.onLockChange = (locked) => { if (!locked && this.playing) this.pause(); };

    this.scene.fog = new THREE.FogExp2(L.fogColor, L.fogDensity);
    this.scene.add(new THREE.HemisphereLight(L.ambientSky, L.ambientGround, L.ambientIntensity));
    this.scene.add(buildOutside(), this.room.object, this.dust.object);
    this.scene.add(this.camera, this.flashlight.light, this.flashlight.light.target);
    this.camera.add(this.hands.object);
    setMoonWindows(ROOMS);

    const box = new THREE.Box3();
    for (const r of ROOMS) box.expandByPoint(new THREE.Vector3(r.x0, r.floorY, r.z0)).expandByPoint(new THREE.Vector3(r.x1, r.floorY + r.height, r.z1));
    this.snow = new Snow(box.clone().expandByScalar(0.12));
    this.scene.add(this.snow.object, ...this.makeMoon(box));

    this.player.place(2.02, 3, 1.75, 1.75, -0.02);
    this.setTitleCamera();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  /** One light for the whole house. Its large shadow map is drawn once and reused. */
  private makeMoon(house: THREE.Box3) {
    const moon = new THREE.DirectionalLight(L.moonColor, L.moonIntensity);
    const sphere = house.getBoundingSphere(new THREE.Sphere());
    const dir = new THREE.Vector3(...L.moonDir).normalize();
    moon.target.position.copy(sphere.center);
    moon.position.copy(sphere.center).addScaledVector(dir, -(sphere.radius + 4));
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.radius = 2.5;
    moon.shadow.bias = -0.0006;
    moon.shadow.normalBias = 0.015;
    const c = moon.shadow.camera;
    c.left = c.bottom = -sphere.radius;
    c.right = c.top = sphere.radius;
    c.near = 1;
    c.far = sphere.radius * 2 + 6;
    moon.shadow.autoUpdate = false;
    moon.shadow.needsUpdate = true;
    return [moon, moon.target];
  }

  private async play() {
    this.started = true;
    this.playing = true;
    this.input.active = true;
    this.input.takeLook();
    this.hands.object.visible = true;
    this.hud.hideCard();
    await this.input.lock(); // if refused, dragging the mouse still looks around
  }

  private pause() {
    this.playing = false;
    this.input.active = false;
    this.hud.showCard('paused');
  }

  private setTitleCamera() {
    const t = this.time;
    this.hands.object.visible = false;
    this.camera.position.set(4.05 + Math.sin(t * 0.17) * 0.06, 4.42 + Math.sin(t * 0.23) * 0.03, 3.4);
    this.camera.lookAt(1.55, 3.82, 1.05);
  }

  private resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.pipeline.resize(innerWidth, innerHeight);
  }

  /** Advance one frame. Separate from the loop so tests can drive it directly. */
  step(dt: number) {
    if (this.playing || !this.started) this.time += dt;
    if (this.playing) {
      if (this.input.justPressed('KeyF') && this.flashlight.toggle()) this.hands.press();
      this.player.update(dt, this.input);
      this.hands.update(dt, this.player, this.flashlight.level);
      this.hands.object.updateWorldMatrix(true, true);
      this.flashlight.update(dt, this.camera, this.hands.torchTip);
      this.hud.update(dt, this.flashlight);
    } else if (!this.started) this.setTitleCamera();
    this.input.endFrame();
    this.room.update(this.time);
    this.dust.update(this.time, this.canvas.height);
    this.snow.update(this.time, this.canvas.height);
    this.pipeline.render(this.scene, this.camera, this.time);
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
