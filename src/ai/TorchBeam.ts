import * as THREE from 'three';
import { CONFIG } from '../config';
import { damp } from '../core/math';
import { lightField } from '../fx/lightField';
import type { House } from '../house/House';
import { flashlightCookie } from '../house/textures';

const F = CONFIG.flashlight;

/** The one other shadow-casting flashlight in the house. Always present at zero strength so shaders never rebuild. */
export class TorchBeam {
  readonly light = new THREE.SpotLight(0xfff0d8, 0, F.range, F.angle, F.penumbra, F.decay);
  level = 0;
  private odd = false;

  constructor(private house: House) {
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(512, 512);
    this.light.shadow.camera.near = 0.12;
    this.light.shadow.bias = -0.0006;
    this.light.shadow.normalBias = 0.02;
    this.light.shadow.autoUpdate = false;
    this.light.map = flashlightCookie();
  }

  /** `visible` is whether the player could see the room it is in. */
  update(dt: number, on: boolean, pos: THREE.Vector3, dir: THREE.Vector3, visible: boolean) {
    this.level = damp(this.level, on && visible ? 1 : 0, 9, dt);
    if (this.level < 0.004) this.level = 0;
    const { light } = this;
    light.position.copy(pos);
    light.target.position.copy(pos).addScaledVector(dir, 3);
    light.target.updateMatrixWorld();
    light.intensity = F.intensity * 1.9 * this.level;
    // Every other frame is plenty for somebody else's shadows.
    this.odd = !this.odd;
    light.shadow.needsUpdate = this.level > 0 && this.odd;
    const hit = this.level ? this.house.world.raycast(pos.x, pos.y, pos.z, pos.x + dir.x * 9, pos.y + dir.y * 9, pos.z + dir.z * 9, true) : 9;
    lightField.uFlashPos.value[1].copy(pos);
    lightField.uFlashDir.value[1].copy(dir);
    lightField.uFlashPower.value[1].set(this.level, Math.min(hit, 9));
  }
}
