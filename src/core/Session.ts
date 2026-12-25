import * as THREE from 'three';
import { CONFIG } from '../config';
import { setMoonWindows } from '../fx/lightField';
import { Dust, Snow } from '../fx/Particles';
import { House } from '../house/House';
import { HOUSE, ROOMS, UP } from '../house/layout';
import { buildOutside } from '../house/Outside';
import { Interaction } from '../interaction/Interaction';
import { Flashlight } from '../player/Flashlight';
import { Hands } from '../player/Hands';
import { Player } from '../player/Player';
import type { Input } from './Input';

const L = CONFIG.light;

/** One playthrough: the house and everybody in it. Thrown away and rebuilt on restart. */
export class Session {
  readonly scene = new THREE.Scene();
  readonly house: House;
  readonly player: Player;
  readonly flashlight = new Flashlight();
  readonly hands = new Hands();
  readonly interaction: Interaction;
  time = 0;
  private dust = new Dust();
  private snow: Snow;
  private moon: THREE.DirectionalLight;
  private moonStale = 0;
  private lastVersion = -1;
  private windowTimer = 0;

  constructor(readonly camera: THREE.PerspectiveCamera, private input: Input, seed: number) {
    this.house = new House(seed);
    this.player = new Player(camera, this.house);
    this.interaction = new Interaction(this.house, this.player, () => {});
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
    this.house.setClock(120);
    this.house.update(0, 0);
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

  /** Slow drifting view of the bedroom behind the title. */
  titleCamera(time: number) {
    this.hands.object.visible = false;
    this.camera.position.set(4.05 + Math.sin(time * 0.17) * 0.06, 4.42 + Math.sin(time * 0.23) * 0.03, 3.3);
    this.camera.lookAt(1.55, 3.82, 1.05);
    this.camera.updateMatrixWorld();
  }

  /** Advance the playthrough. */
  play(dt: number) {
    const { input, player } = this;
    this.hands.object.visible = true;
    if (input.justPressed('KeyF') && this.flashlight.toggle()) this.hands.press();
    this.interaction.update(input);
    player.update(dt, input);
    this.hands.update(dt, player, this.flashlight.level);
    this.hands.object.updateWorldMatrix(true, true);
    this.flashlight.update(dt, this.camera, this.hands.torchTip);
  }

  /** Keep the world alive; also runs behind the title. */
  ambient(dt: number, pixelHeight: number) {
    this.time += dt;
    this.house.update(this.time, dt);
    this.dust.update(this.time, pixelHeight);
    this.snow.update(this.time, pixelHeight);
    this.windowTimer -= dt;
    if (this.windowTimer <= 0) {
      this.windowTimer = 0.2;
      setMoonWindows(ROOMS, this.camera.position, this.house.windowOpen);
    }
    this.updateMoonShadow(dt);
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
    } else this.house.updateVisibility(this.camera.position);
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach((x) => x.dispose());
      if (o instanceof THREE.Light) o.dispose();
    });
    this.camera.clear();
  }
}
