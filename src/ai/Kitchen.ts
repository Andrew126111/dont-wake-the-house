import * as THREE from 'three';
import type { Voice } from '../audio/AudioEngine';
import { Items } from '../items/Items';
import { damp } from '../core/math';
import type { Parent } from './Parent';

/** Mom's midnight glass of water: up, down the stairs, tap, a long drink, and back to bed. */
export class WaterTrip {
  private stage: 'rise' | 'go' | 'fill' | 'drink' = 'rise';
  private t = 0;
  private tap: Voice | null = null;
  private glass: THREE.Object3D;
  private hand = new THREE.Vector3();

  constructor(private mom: Parent) {
    this.glass = Items.model(mom.w.house, mom.rig.object, (k) => k.cyl(0.034, 0.028, 0.1, 0, 0, 0, 0xbfe0f0, { surface: 'satin' }, 14).cyl(0.029, 0.026, 0.07, 0, 0.032, 0, 0x7fb4d8, { surface: 'satin' }, 14));
    this.glass.visible = false;
  }

  run(dt: number): boolean {
    const { mom } = this, { house, audio, captions } = mom.w, sink = house.marks.get('sink')!;
    this.t += dt;
    if (this.stage === 'rise') {
      if (this.t === dt) mom.say('yawn', 'So thirsty…');
      if (mom.rise(dt)) {
        const at = mom.w.nav.nearest(sink.x, 0, sink.z, 1.6);
        if (!at || !mom.mover.goTo(at)) return true;
        this.stage = 'go';
      }
      return false;
    }
    if (this.stage === 'go') {
      if (mom.mover.stuck > 4) return true;
      if (mom.mover.moving) return false;
      if (mom.mover.facePoint(sink, dt) > 0.15) return false;
      mom.lightUp();
      this.stage = 'fill';
      this.t = 0;
      this.glass.visible = true;
      this.tap = audio.play('water', { pos: sink, gain: 0.5, loop: true, near: 2.4 });
      captions.say('Water runs in the kitchen', sink, { seconds: 4 });
      mom.w.foley.cover('The tap is covering your noise', 0.45, 3.4);
      return false;
    }
    const { rig } = mom, front = new THREE.Vector3(Math.sin(rig.yaw), 0, Math.cos(rig.yaw)), right = new THREE.Vector3(-front.z, 0, front.x);
    const low = rig.pos.clone().addScaledVector(front, 0.42).addScaledVector(right, 0.08).setY(1.08);
    const mouth = rig.head.clone().addScaledVector(front, 0.2).addScaledVector(right, 0.03).add(new THREE.Vector3(0, -0.09, 0));
    if (this.stage === 'fill') {
      rig.lookAt = low;
      this.hand.copy(low);
      if (this.t > 3.2) { this.tap?.stop(0.2); this.tap = null; this.stage = 'drink'; this.t = 0; }
    } else {
      rig.lookAt = null;
      const up = this.t % 2.6 < 1.5;
      this.hand.lerp(up ? mouth : low.clone().lerp(mouth, 0.45), 1 - Math.exp(-dt * 4));
      this.glass.rotation.x = damp(this.glass.rotation.x, up ? -0.7 : 0, 5, dt);
    }
    rig.reachRight = this.hand;
    this.glass.position.copy(this.hand).add(new THREE.Vector3(0, -0.02, 0)).addScaledVector(front, 0.05);
    this.glass.rotation.y = rig.yaw;
    return this.stage === 'drink' && this.t > 7.5;
  }

  done() {
    this.tap?.stop(0.2);
    this.mom.dark();
    this.mom.rig.reachRight = null;
    this.mom.rig.lookAt = null;
    this.glass.removeFromParent();
  }
}
