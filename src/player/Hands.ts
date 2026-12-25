import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { damp, Spring } from '../core/math';
import type { Player } from './Player';

const SKIN = 0xe0a583;
/** Drawn small and close to the lens, which looks identical but never pokes through walls. */
const SCALE = 0.3;
const ARM_PITCH = 0.62;

const mat = (color: number, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

function finger(length: number, radius: number, curl: number, material: THREE.Material) {
  // Two joints, each bent by `curl`.
  const root = new THREE.Group();
  const seg = new THREE.CapsuleGeometry(radius, length * 0.5, 3, 8);
  const a = new THREE.Mesh(seg, material);
  a.rotation.x = Math.PI / 2;
  a.position.z = -length * 0.25;
  const mid = new THREE.Group();
  mid.position.z = -length * 0.5;
  mid.rotation.x = -curl;
  const b = new THREE.Mesh(seg, material);
  b.scale.setScalar(0.92);
  b.rotation.x = Math.PI / 2;
  b.position.z = -length * 0.25;
  mid.add(b);
  root.rotation.x = -curl;
  root.add(a, mid);
  return root;
}

/** Bakes a posed group into one mesh with vertex colours, so each arm is a single draw call. */
function bake(group: THREE.Object3D, roughness: number) {
  group.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const src = o.geometry as THREE.BufferGeometry;
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(o.matrixWorld);
    g.deleteAttribute('uv');
    const c = (o.material as THREE.MeshStandardMaterial).color;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.getAttribute('position').count }, () => [c.r, c.g, c.b]).flat(), 3));
    parts.push(g);
  });
  return new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness }));
}

/** Built pointing down -z with the palm facing down. `side` is +1 for the right hand. */
function buildArm(side: 1 | -1, curl: number) {
  const arm = new THREE.Group();
  const skin = mat(SKIN, 0.7), red = mat(0xb23a3f), cream = mat(0xeadfc8);
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.066, 0.03, 0.072, 3, 0.014), skin);
  palm.position.z = -0.03;
  arm.add(palm);
  [0.036, 0.042, 0.04, 0.031].forEach((len, i) => {
    const f = finger(len, 0.0085, curl + i * 0.05, skin);
    f.position.set(side * (-0.0245 + i * 0.0163), 0.001, -0.062);
    arm.add(f);
  });
  const thumb = finger(0.036, 0.0095, curl * 0.5, skin);
  thumb.position.set(-side * 0.032, -0.004, -0.028);
  thumb.rotation.set(-0.25, side * 0.85, 0);
  arm.add(thumb);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 10, 22), cream);
  cuff.position.z = 0.014;
  arm.add(cuff);
  // Striped pyjama sleeve.
  for (let i = 0; i < 9; i++) {
    const r = 0.034 + i * 0.0016;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.0016, r, 0.03, 20, 1, true), i % 2 ? cream : red);
    ring.rotation.x = Math.PI / 2;
    ring.position.z = 0.03 + i * 0.03;
    arm.add(ring);
  }
  return bake(arm, 0.78);
}

function buildTorch() {
  const g = new THREE.Group();
  const body = mat(0xc8372f, 0.42, 0.1), dark = mat(0x23262d, 0.5, 0.3);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, z: number) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.rotation.x = -Math.PI / 2; // cylinder tops face -z
    mesh.position.z = z;
    g.add(mesh);
  };
  add(new THREE.CylinderGeometry(0.0165, 0.0165, 0.09, 16), body, -0.015);
  add(new THREE.CylinderGeometry(0.029, 0.0175, 0.034, 16), body, -0.077);
  add(new THREE.CylinderGeometry(0.0305, 0.0305, 0.013, 16), dark, -0.1);
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 16), dark, 0.032);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 18), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  lens.rotation.y = Math.PI;
  lens.position.z = -0.1075;
  const button = new THREE.Mesh(new RoundedBoxGeometry(0.009, 0.006, 0.018, 1, 0.002), dark);
  button.position.set(0, 0.018, -0.02);
  g.add(button);
  const group = new THREE.Group();
  group.add(bake(g, 0.42), lens);
  return { group, lens: lens.material as THREE.MeshBasicMaterial };
}

/** The kid's hands: they swing with each step, reach for balance on tiptoe and pad the floor in a crawl. */
export class Hands {
  readonly object = new THREE.Group();
  readonly torchTip = new THREE.Object3D();
  private left = buildArm(-1, 0.32);
  private right = buildArm(1, 1.25);
  private torch = buildTorch();
  private pose = { lx: -0.2, ly: -0.3, lz: -0.36, lrx: 0.35, lrz: 0.2, rx: 0.17, ry: -0.21, rz: -0.36, rrx: 0.2 };
  private swayX = new Spring(130, 13);
  private swayY = new Spring(130, 13);
  private lastYaw = 0;
  private lastPitch = 0;
  private click = 0;
  private reach = 0;
  /** Hand stays out while holding a door. */
  gripping = false;
  private grip = 0;
  private carried: THREE.Object3D | null = null;
  private carry = 0;
  private time = 0;

  constructor() {
    this.object.scale.setScalar(SCALE);
    this.torch.group.position.set(-0.002, -0.022, -0.06);
    this.torch.group.rotation.x = -ARM_PITCH; // the arm angles up, the torch stays level
    this.right.add(this.torch.group);
    this.torchTip.position.z = -0.115;
    this.torch.group.add(this.torchTip);
    this.object.add(this.left, this.right);
    this.object.traverse((o) => { o.frustumCulled = false; });
  }

  /** Thumb press when the switch is flicked. */
  press() {
    this.click = 1;
  }

  /** Stretch out to touch something. */
  touch() {
    this.reach = 1;
  }
  /** Rest an object on the left palm, or null to empty it. */
  hold(o: THREE.Object3D | null) {
    if (o) {
      // The arm turns over to show the palm, so "up" here is down.
      o.position.set(0.004, -0.058, -0.06);
      o.rotation.set(-0.3, 0.4, Math.PI);
      this.left.add(o);
      o.traverse((c) => { c.frustumCulled = false; });
    }
    this.carried = o;
  }

  update(dt: number, p: Player, lightLevel: number) {
    this.time += dt;
    this.torch.lens.color.setRGB(0.05 + lightLevel * 6, 0.05 + lightLevel * 5, 0.05 + lightLevel * 3.2);
    this.click = damp(this.click, 0, 11, dt);
    this.reach = damp(this.reach, 0, 4.5, dt);
    this.grip = damp(this.grip, this.gripping ? 1 : 0, 10, dt);
    this.carry = damp(this.carry, this.carried ? 1 : 0, 9, dt);
    const out = Math.max(this.grip, Math.sin(Math.min(1, this.reach) * Math.PI * 0.9));

    const lit = lightLevel > 0.02 ? 1 : 0;
    const crouch = p.stance === 'crouch', tiptoe = p.stance === 'tiptoe';
    const m = p.moveAmount;
    const swing = Math.sin(p.stride);
    const idle = Math.sin(this.time * 1.5) * 0.004;
    const t = {
      lx: -0.2 + (tiptoe ? -0.02 : 0),
      ly: (crouch ? -0.24 : tiptoe ? -0.19 : -0.235) - swing * 0.02 * m + idle,
      lz: (crouch ? -0.4 : -0.36) + swing * (crouch ? 0.13 : 0.075) * m,
      lrx: crouch ? 0.35 : tiptoe ? 0.78 : 0.62,
      lrz: tiptoe ? 0.42 : 0.15,
      rx: 0.17 + (tiptoe ? 0.015 : 0),
      ry: (lit ? -0.185 : -0.215) + (tiptoe ? 0.02 : 0) + swing * 0.012 * m + idle,
      rz: -0.36 - swing * 0.03 * m - this.click * 0.012,
      rrx: ARM_PITCH + (lit ? 0.02 : -0.24) + this.click * 0.1,
    };
    for (const k of Object.keys(t) as (keyof typeof t)[]) this.pose[k] = damp(this.pose[k], t[k], 9, dt);

    // Hands trail behind quick turns, then swing slightly past centre as they catch up.
    const rate = 1 / Math.max(dt, 0.001);
    const swayX = this.swayX.update(THREE.MathUtils.clamp((p.yaw - this.lastYaw) * rate * 0.012, -0.05, 0.05), dt);
    const swayY = this.swayY.update(THREE.MathUtils.clamp((p.pitch - this.lastPitch) * rate * 0.01, -0.035, 0.035), dt);
    this.lastYaw = p.yaw;
    this.lastPitch = p.pitch;

    const q = this.pose;
    this.left.position.set(q.lx + swayX + out * 0.12, q.ly - swayY + out * 0.1 + this.carry * 0.015, q.lz - out * 0.17);
    this.left.rotation.set(q.lrx - out * 0.35 - this.carry * 0.3, -0.28 + out * 0.1, q.lrz + this.carry * (Math.PI - 0.15));
    this.right.position.set(q.rx + swayX, q.ry - swayY, q.rz);
    this.right.rotation.set(q.rrx, 0.1, -0.1);
  }
}
