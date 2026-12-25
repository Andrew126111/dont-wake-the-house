import * as THREE from 'three';
import type { StringLights } from '../fx/StringLights';
import { makeRng, type Rng } from '../core/math';
import type { Interactable } from '../interaction/types';
import { CollisionWorld } from './CollisionWorld';
import { Door } from './Door';
import type { Fixture } from './Fixture';
import { Kit } from './Kit';
import { DOORS, ROOMS, STAIRS, UP, type FloorKind, type RoomId } from './layout';
import type { RoomLight } from './lights';
import { RoomContext } from './RoomContext';
import { buildRoomShell } from './RoomShell';
import { furnishDownstairs } from './rooms/downstairs';
import { furnishUpstairs } from './rooms/upstairs';
import { buildStairs, CLOSET, onLanding, onStairs, stairHeight, stepIndex } from './Stairs';

export interface CreakPatch { x0: number; x1: number; z0: number; z1: number }
export interface Rug extends CreakPatch { y: number }
/** A place where nobody can see you. */
export interface HideZone extends CreakPatch {
  name: string;
  y0: number; y1: number;
  /** Only works while crouched. */
  low: boolean;
  /** For curtains and the stair cupboard, which have to be closed first. */
  ready?: () => boolean;
}
/** A wardrobe you climb into. */
export interface Closet { name: string; inside: THREE.Vector3; outside: THREE.Vector3; yaw: number; doors: Fixture }
/** Somewhere an item can be placed this run. */
export interface ItemSpot { id: string; parent: THREE.Object3D; pos: THREE.Vector3; fixture?: Fixture }
export interface LightSwitch { room: RoomId; light: RoomLight; pos: THREE.Vector3; plate: THREE.Object3D }

/** Owns the building: geometry, doors, lights, and every question about space. */
export class House {
  readonly group = new THREE.Group();
  readonly world = new CollisionWorld();
  readonly rooms = new Map<RoomId, RoomContext>();
  readonly doors: Door[] = [];
  readonly fixtures: Fixture[] = [];
  readonly interactables: Interactable[] = [];
  readonly rugs: Rug[] = [];
  readonly creaks: (CreakPatch & { y: number })[] = [];
  readonly creakySteps = new Set<number>();
  readonly hides: HideZone[] = [];
  readonly closets: Closet[] = [];
  readonly spots: ItemSpot[] = [];
  readonly switches: LightSwitch[] = [];
  readonly clockHands: { hour: THREE.Object3D; minute: THREE.Object3D }[] = [];
  readonly updaters: ((time: number, dt: number) => void)[] = [];
  /** Named anchor points set by the room builders: beds, sinks, the tree and so on. */
  readonly marks = new Map<string, THREE.Vector3>();
  /** How far each window's drapes are open; missing means bare. */
  readonly windowOpen = new Map<string, number>();
  /** Named movable objects the horror director can play with. */
  readonly things = new Map<string, THREE.Object3D>();
  readonly rnd: Rng;
  tree!: { glow: RoomLight; lights: StringLights };
  embers!: RoomLight;
  furnace!: RoomLight;
  /** Set by the session, which adds noise and sound. */
  useFixture: (f: Fixture) => void = (f) => f.toggle(false);
  useSwitch: (s: LightSwitch) => void = (s) => { s.light.on = !s.light.on; };

  constructor(seed: number) {
    this.rnd = makeRng(seed);
    while (this.creakySteps.size < 4) this.creakySteps.add(1 + Math.floor(this.rnd() * (STAIRS.steps - 2)));
    for (const def of ROOMS) {
      const r = new RoomContext(def, this);
      this.rooms.set(def.id, r);
      this.group.add(r.group);
    }
    const kit = (id: RoomId) => new Kit(this.rooms.get(id)!);
    furnishUpstairs(this, kit);
    furnishDownstairs(this, kit);
    buildStairs(kit('entry'), this.creakySteps);
    for (const r of this.rooms.values()) {
      const creaks = r.def.floor === 'wood' ? this.placeCreaks(r) : [];
      buildRoomShell(new Kit(r), r.def, creaks);
      r.group.add(r.batch.build(r.surfaces));
    }
    for (const d of DOORS) if (d.kind === 'door') this.addDoor(new Door(d, this.world));
    this.addDoor(new Door({ id: 'stair-cupboard', kind: 'door', axis: 'x', line: STAIRS.z1 - 0.03, at: CLOSET.x, width: CLOSET.width, top: CLOSET.top, floorY: 0, rooms: ['entry', 'entry'], hinge: -1, into: 1 }, this.world));
  }

  private addDoor(d: Door) {
    this.doors.push(d);
    this.group.add(d.group);
  }
  door(id: string) {
    return this.doors.find((d) => d.def.id === id)!;
  }

  /** Scatter creaky boards over open floor, away from rugs and furniture. */
  private placeCreaks(r: RoomContext) {
    const { x0, x1, z0, z1, floorY } = r.def;
    const want = Math.min(6, Math.round(((x1 - x0) * (z1 - z0)) / 4.2));
    const out: CreakPatch[] = [];
    for (let tries = 0; tries < 400 && out.length < want; tries++) {
      const w = 0.8 + this.rnd() * 0.35, d = 0.27 + this.rnd() * 0.14;
      const x = x0 + 0.15 + this.rnd() * (x1 - x0 - 0.3 - w), z = z0 + 0.15 + this.rnd() * (z1 - z0 - 0.3 - d);
      const p = { x0: x, x1: x + w, z0: z, z1: z + d };
      const hit = (b: CreakPatch, m: number) => b.x0 < p.x1 + m && b.x1 > p.x0 - m && b.z0 < p.z1 + m && b.z1 > p.z0 - m;
      if (r.occluders.some((b) => b.y0 < floorY + 0.5 && hit(b, 0.03))) continue;
      if (this.rugs.some((b) => b.y === floorY && hit(b, 0.02)) || out.some((b) => hit(b, 0.5))) continue;
      if (r.def.id === 'entry' && hit({ x0: 0, x1: STAIRS.x1 + 0.2, z0: STAIRS.z0, z1: STAIRS.z1 }, 0.05)) continue;
      out.push(p);
      this.creaks.push({ ...p, y: floorY });
    }
    return out;
  }

  /** Floor height below someone standing near `y`. */
  groundAt(x: number, z: number, y: number) {
    const options: number[] = [0];
    if (onStairs(x, z)) options.push(stairHeight(x));
    else if (onLanding(x, z)) options.push(UP);
    else if (z < STAIRS.z0 + 0.05 || x > 7.6) options.push(UP);
    // The highest surface within a step up; anything taller is overhead.
    return Math.max(...options.filter((o) => o <= y + 0.4), Math.min(...options));
  }

  roomAt(x: number, y: number, z: number): RoomId {
    const up = y > UP - 0.25;
    for (const r of ROOMS) if (r.floorY === (up ? UP : 0) && x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return r.id;
    return up && x < 7.6 && z >= STAIRS.z0 ? 'entry' : up ? 'hall' : 'entry';
  }

  floorAt(x: number, y: number, z: number): FloorKind {
    if (onStairs(x, z) && y > 0.1) return 'wood';
    for (const r of this.rugs) if (Math.abs(r.y - y) < 0.3 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return 'carpet';
    return this.rooms.get(this.roomAt(x, y, z))!.def.floor;
  }

  isCreaky(x: number, y: number, z: number) {
    if (onStairs(x, z) && y > 0.1) return this.creakySteps.has(stepIndex(x));
    return this.creaks.some((c) => Math.abs(c.y - y) < 0.3 && x > c.x0 - 0.04 && x < c.x1 + 0.04 && z > c.z0 - 0.04 && z < c.z1 + 0.04);
  }

  hideAt(x: number, y: number, z: number, crouched: boolean): HideZone | null {
    return this.hides.find((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1 && y >= h.y0 - 0.1 && y < h.y1 && (!h.low || crouched) && (h.ready?.() ?? true)) ?? null;
  }

  /** Spill light through open doorways and push every room's lights to its materials. */
  updateLights(dt: number, time: number) {
    for (const r of this.rooms.values()) {
      for (const l of r.lights.lights) l.update(dt, time);
      r.lights.spill.intensity = 0;
    }
    const v = new THREE.Vector3();
    for (const d of DOORS) {
      const open = d.kind === 'arch' ? 1 : this.door(d.id).openness;
      if (open < 0.02) continue;
      v.set(d.axis === 'x' ? d.at : d.line, d.floorY + 1.4, d.axis === 'x' ? d.line : d.at);
      const [a, b] = d.rooms.map((id) => this.rooms.get(id)!);
      for (const [from, to] of [[a, b], [b, a]]) {
        let best: RoomLight | null = null, k = 0;
        for (const l of from.lights.lights) {
          const o = (l.output / (1 + l.pos.distanceToSquared(v) * 0.5)) * open;
          if (o > k) { k = o; best = l; }
        }
        const s = to.lights.spill;
        if (best && k > s.intensity) {
          s.intensity = k;
          s.color.copy(best.color);
          const n = from === a ? 1 : -1;
          s.pos.set(v.x + (d.axis === 'z' ? n * 0.25 : 0), v.y, v.z + (d.axis === 'x' ? n * 0.25 : 0));
        }
      }
    }
    // The gallery and entry hall share one tall space.
    for (const r of this.rooms.values()) r.lights.sync();
    for (const d of this.doors) {
      const [a, b] = d.def.rooms.map((id) => this.rooms.get(id)!.lights);
      for (let i = 0; i < 5; i++) {
        const src = i < 3 ? a : b, j = i < 3 ? i : i - 3;
        d.lights.uRLPos.value[i].copy(src.uRLPos.value[j]);
        d.lights.uRLCol.value[i].copy(src.uRLCol.value[j]);
      }
    }
  }

  /** Rooms you could see into: this one, and those reachable through open doors. */
  visibleRooms(eye: THREE.Vector3) {
    const seen = new Set<RoomId>([this.roomAt(eye.x, eye.y - 0.6, eye.z)]);
    const queue = [...seen];
    while (queue.length) {
      const id = queue.pop()!;
      const next: RoomId[] = id === 'hall' ? ['entry'] : id === 'entry' ? ['hall'] : [];
      for (const d of DOORS) if (d.rooms.includes(id) && (d.kind === 'arch' || !this.door(d.id).isShut)) next.push(d.rooms[0] === id ? d.rooms[1] : d.rooms[0]);
      for (const n of next) if (!seen.has(n)) { seen.add(n); queue.push(n); }
    }
    return seen;
  }

  showOnly(seen: Set<RoomId>) {
    for (const [id, r] of this.rooms) r.group.visible = seen.has(id);
    for (const d of this.doors) d.group.visible = d.def.rooms.some((id) => seen.has(id));
  }

  showAll() {
    for (const r of this.rooms.values()) r.group.visible = true;
    for (const d of this.doors) d.group.visible = true;
  }

  /** Turn every clock in the house. Minutes since midnight. */
  setClock(minutes: number) {
    for (const c of this.clockHands) {
      c.hour.rotation.z = -(minutes / 720) * Math.PI * 2;
      c.minute.rotation.z = -(minutes / 60) * Math.PI * 2;
    }
  }

  update(time: number, dt: number) {
    for (const d of this.doors) d.update(dt);
    for (const f of this.fixtures) f.update(dt);
    for (const u of this.updaters) u(time, dt);
    this.updateLights(dt, time);
  }

  /** Register a rug as quiet floor. */
  rug(x: number, z: number, w: number, d: number, y: number) {
    this.rugs.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y });
  }
}
