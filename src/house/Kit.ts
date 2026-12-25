import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Collider, CollisionWorld } from './CollisionWorld';
import type { StaticBatch, Surface } from './StaticBatch';

export interface PartOptions {
  surface?: Surface;
  rot?: [number, number, number];
  /** Bevel radius for boxes. */
  bevel?: number;
  scale?: [number, number, number];
  /** Multiplies the colour; use above 1 with the glow surface to feed the bloom. */
  boost?: number;
}
type V3 = [number, number, number];

/** Modelling helper: builds shapes in a local frame, then drops them into the batch. */
export class Kit {
  private frame = new THREE.Matrix4();

  constructor(
    readonly batch: StaticBatch,
    readonly world: CollisionWorld,
    readonly floorY: number,
    /** Boxes that darken nearby walls and floor. */
    readonly occluders: Collider[] = [],
  ) {}

  /** A copy of this kit whose origin is on the floor at (x, z). */
  at(x: number, z: number, rotY = 0, y = 0): Kit {
    const k = new Kit(this.batch, this.world, this.floorY, this.occluders);
    k.frame.makeRotationY(rotY).setPosition(x, this.floorY + y, z);
    return k;
  }

  toWorld(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.frame);
  }

  part(geo: THREE.BufferGeometry, pos: V3, color: number, o: PartOptions = {}) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0]))),
      new THREE.Vector3(...(o.scale ?? [1, 1, 1])),
    );
    const c = new THREE.Color(color).multiplyScalar(o.boost ?? 1);
    this.batch.add(geo, o.surface ?? 'matte', c, m.premultiply(this.frame), o.surface === 'glow' ? undefined : this.floorY);
    return this;
  }

  /** Box centred on x and z, with its base at y. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: PartOptions = {}) {
    const r = Math.min(o.bevel ?? 0.012, Math.min(w, h, d) * 0.48);
    return this.part(new RoundedBoxGeometry(w, h, d, 1, r), [x, y + h / 2, z], color, o);
  }

  /** Cylinder with its base at y (before rotation). */
  cyl(rTop: number, rBottom: number, h: number, x: number, y: number, z: number, color: number, o: PartOptions = {}, sides = 14) {
    return this.part(new THREE.CylinderGeometry(rTop, rBottom, h, sides), [x, y + h / 2, z], color, o);
  }

  ball(r: number, x: number, y: number, z: number, color: number, o: PartOptions = {}, detail = 2) {
    return this.part(new THREE.IcosahedronGeometry(r, detail), [x, y, z], color, { ...o });
  }

  tube(points: V3[], r: number, color: number, o: PartOptions = {}, closed = false, segments = 40) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
    return this.part(new THREE.TubeGeometry(curve, segments, r, 6, closed), [0, 0, 0], color, o);
  }

  private bounds(w: number, h: number, d: number, x: number, y: number, z: number): Collider {
    const b = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2));
    b.applyMatrix4(this.frame);
    return { x0: b.min.x, x1: b.max.x, y0: b.min.y, y1: b.max.y, z0: b.min.z, z1: b.max.z };
  }

  /** Solid box, which also darkens the surfaces around it. */
  solid(w: number, h: number, d: number, x: number, y: number, z: number) {
    const c = this.bounds(w, h, d, x, y, z);
    this.world.add(c);
    this.occluders.push(c);
    return this;
  }

  /** Soft contact shadow only, for things too small to bump into. */
  shade(w: number, h: number, d: number, x: number, y: number, z: number) {
    this.occluders.push(this.bounds(w, h, d, x, y, z));
    return this;
  }
}
