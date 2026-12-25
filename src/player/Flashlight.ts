import * as THREE from 'three';
import { CONFIG } from '../config';
import { damp } from '../core/math';
import { lightField } from '../fx/lightField';
import { flashlightCookie } from '../house/textures';

const F = CONFIG.flashlight;

/** Hand torch with a battery. The light always exists at zero strength, so toggling never recompiles shaders. */
export class Flashlight {
  readonly light = new THREE.SpotLight(F.color, 0, F.range, F.angle, F.penumbra, F.decay);
  on = false;
  /** 1 is full. */
  battery = 1;
  /** Smoothed 0..1 output, including flicker. */
  level = 0;
  private dir = new THREE.Vector3(0, 0, -1);
  private time = 0;

  constructor() {
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(1024, 1024);
    this.light.shadow.camera.near = 0.08;
    this.light.shadow.bias = -0.0004;
    this.light.shadow.normalBias = 0.012;
    this.light.shadow.autoUpdate = false;
    this.light.map = flashlightCookie();
  }

  /** Returns true if the switch did something. */
  toggle() {
    if (!this.on && this.battery <= 0) return false;
    this.on = !this.on;
    return true;
  }

  update(dt: number, camera: THREE.Camera, tip: THREE.Object3D) {
    this.time += dt;
    if (this.on) {
      this.battery = Math.max(0, this.battery - dt / F.batterySeconds);
      if (this.battery === 0) this.on = false;
    }
    let want = this.on ? 1 : 0;
    if (this.on && this.battery < F.lowBattery) {
      const k = this.battery / F.lowBattery;
      const flicker = Math.sin(this.time * 31) * Math.sin(this.time * 7.3) * Math.sin(this.time * 2.1);
      want = (0.35 + 0.65 * k) * (flicker > 0.35 ? 0.3 : 1);
    }
    this.level = damp(this.level, want, this.on ? 28 : 18, dt);
    if (this.level < 0.002) this.level = 0;

    // The beam trails the view a little, like a light held in the hand.
    const forward = camera.getWorldDirection(new THREE.Vector3());
    this.dir.lerp(forward, 1 - Math.exp(-F.lag * dt)).normalize();
    tip.getWorldPosition(this.light.position);
    this.light.target.position.copy(this.light.position).addScaledVector(this.dir, 3);
    this.light.target.updateMatrixWorld();
    this.light.intensity = F.intensity * this.level;
    this.light.shadow.needsUpdate = this.level > 0;

    lightField.uFlashPos.value[0].copy(this.light.position);
    lightField.uFlashDir.value[0].copy(this.dir);
    lightField.uFlashPower.value[0].x = this.level;
  }
}
