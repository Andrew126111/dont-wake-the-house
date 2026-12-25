import * as THREE from 'three';
import { chamferBox } from '../core/geometry';
import type { Collider, CollisionWorld } from './CollisionWorld';
import { Fixture, type FixtureKind } from './Fixture';
import type { RoomContext } from './RoomContext';
import { RoomLight } from './lights';
import { StaticBatch, type Surface } from './StaticBatch';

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

  private yaw = 0;

  constructor(
    readonly room: RoomContext,
    readonly batch: StaticBatch = room.batch,
    /** Movable parts skip the darkening near the floor. */
    private grounded = true,
  ) {}

  get floorY() {
    return this.grounded ? this.room.def.floorY : 0;
  }
  get world(): CollisionWorld {
    return this.room.house.world;
  }

  /** A copy of this kit whose origin is on the floor at (x, z). */
  at(x: number, z: number, rotY = 0, y = 0): Kit {
    const k = new Kit(this.room, this.batch, this.grounded);
    k.frame.makeRotationY(rotY).setPosition(x, this.floorY + y, z);
    k.yaw = rotY;
    return k;
  }

  /** A kit nested inside this one's frame. */
  sub(x: number, y: number, z: number, rotY = 0): Kit {
    const k = new Kit(this.room, this.batch, this.grounded);
    k.frame.makeRotationY(rotY).setPosition(x, y, z).premultiply(this.frame);
    k.yaw = this.yaw + rotY;
    return k;
  }

  /** A separate object that can move, modelled around its own origin at (x, y, z). */
  prop(x: number, y: number, z: number, build: (k: Kit) => void, rotY = 0): THREE.Group {
    const batch = new StaticBatch();
    build(new Kit(this.room, batch, false));
    const g = batch.build(this.room.surfaces, false);
    g.position.copy(this.toWorld(x, y, z));
    g.rotation.y = this.yaw + rotY;
    this.room.group.add(g);
    return g;
  }

  fixture(kind: FixtureKind, label: string, pos: THREE.Vector3, apply: (t: number) => void) {
    const f = new Fixture(kind, label, pos, apply);
    const house = this.room.house;
    house.fixtures.push(f);
    if (kind !== 'closet')
      house.interactables.push({ pos, radius: 0.16, prompt: () => `${f.open ? 'Close' : 'Open'} the ${label}`, use: () => house.useFixture(f) });
    return f;
  }

  light(x: number, y: number, z: number, color: number, intensity: number, range: number) {
    return this.room.lights.add(new RoomLight(this.toWorld(x, y, z), color, intensity, range));
  }

  /** Glowing mesh whose brightness follows a light. */
  bulb(light: RoomLight, geo: THREE.BufferGeometry, x: number, y: number, z: number, color: number, boost = 2) {
    const c = new THREE.Color(color).multiplyScalar(boost);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c }));
    mesh.position.copy(this.toWorld(x, y, z));
    mesh.rotation.y = this.yaw;
    light.bulbs.push({ mesh, color: c });
    this.room.group.add(mesh);
    return mesh;
  }

  /** Direction of this kit's local +z on the floor plan. */
  get front() {
    return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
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
    this.batch.add(geo, o.surface ?? 'matte', c, m.premultiply(this.frame), o.surface === 'glow' || !this.grounded ? undefined : this.floorY);
    return this;
  }

  /** Box centred on x and z, with its base at y. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: PartOptions = {}) {
    const r = Math.min(o.bevel ?? 0.012, Math.min(w, h, d) * 0.48);
    return this.part(chamferBox(w, h, d, r), [x, y + h / 2, z], color, o);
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

  bounds(w: number, h: number, d: number, x: number, y: number, z: number): Collider {
    const b = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2));
    b.applyMatrix4(this.frame);
    return { x0: b.min.x, x1: b.max.x, y0: b.min.y, y1: b.max.y, z0: b.min.z, z1: b.max.z };
  }

  /** Solid box, which also darkens the surfaces around it. */
  solid(w: number, h: number, d: number, x: number, y: number, z: number, seeThrough = false) {
    const c: Collider = { ...this.bounds(w, h, d, x, y, z), seeThrough };
    this.world.add(c);
    this.room.occluders.push(c);
    return this;
  }

  /** Soft contact shadow only, for things too small to bump into. */
  shade(w: number, h: number, d: number, x: number, y: number, z: number) {
    this.room.occluders.push(this.bounds(w, h, d, x, y, z));
    return this;
  }
}
