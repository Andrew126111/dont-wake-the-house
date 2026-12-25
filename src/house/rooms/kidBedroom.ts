import * as THREE from 'three';
import { makeRng } from '../../core/math';
import { StringLights } from '../../fx/StringLights';
import type { CollisionWorld } from '../CollisionWorld';
import * as B from '../furniture/bedroom';
import * as D from '../furniture/bedroomDetails';
import { closedDoor, Curtain, curtainRod, windowFittings } from '../furniture/fittings';
import { Kit } from '../Kit';
import { KID_BEDROOM as R } from '../layout';
import { buildRoomShell } from '../RoomShell';
import { StaticBatch } from '../StaticBatch';

export interface BuiltRoom {
  object: THREE.Group;
  update(time: number): void;
}

/** Planets that turn slowly over the rug. */
function mobile(at: THREE.Vector3) {
  const g = new THREE.Group();
  g.position.copy(at);
  const thread = new THREE.MeshStandardMaterial({ color: 0xbcae90, roughness: 0.9 });
  const line = (h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, h, 4), thread);
    m.position.set(x, y + h / 2, z);
    g.add(m);
  };
  line(0.3, 0, -0.3, 0);
  const planets: [number, number, number, number][] = [[0xe0b04a, 0.062, 0, 0.3], [0xc0603f, 0.036, 0.2, 0.24], [0x5b8fc0, 0.042, 0.29, 0.36], [0xd8c295, 0.05, 0.36, 0.2]];
  planets.forEach(([color, r, d, drop], i) => {
    const a = i * 2.2, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (d) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, d, 6), thread);
      arm.position.set(x / 2, -0.3, z / 2);
      arm.rotation.set(0, -a, Math.PI / 2);
      g.add(arm);
    }
    line(drop, x, -0.3 - drop, z);
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
    p.position.set(x, -0.3 - drop, z);
    g.add(p);
    if (i === 3) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.007, 4, 26).scale(1, 1, 0.3), new THREE.MeshStandardMaterial({ color: 0xb58d5e }));
      ring.position.copy(p.position);
      ring.rotation.set(1.2, 0.3, 0);
      g.add(ring);
    }
  });
  return g;
}

/** The small stuff that makes it somebody's room. */
function furnishDetails(kit: Kit) {
  const half = Math.PI / 2;
  D.rockingHorse(kit.at(4.5, 2.13, half));
  D.radiator(kit.at(0.15, 1.07, half));
  D.wastebasket(kit.at(1.58, 0.22));
  D.backpack(kit.at(1.44, 3.99, Math.PI));
  D.skateboard(kit.at(1.86, 4.07, Math.PI));
  D.paperLantern(kit.at(3.0, 2.75), R.height);
  D.modelPlane(kit.at(4.0, 2.35, 2.5, 1.98), R.height);
  D.castle(kit.at(4.6, 1.42, -half, 1.35));
  D.snowGlobe(kit.at(3.8, 3.86, Math.PI, 0.8));
  D.piggyBank(kit.at(4.02, 3.92, 2.6, 0.8));
  D.bedsideThings(kit.at(2.27, 0.31, 0, 0.585));
  D.floorClutter(kit.at(0, 0));
  D.trainVillage(kit.at(2.2, 2.95, 0, 0.004));

  D.familyPortrait(kit.at(4.05, 4.115, Math.PI, 1.42));
  D.adventCalendar(kit.at(2.2, 4.12, Math.PI, 1.12));
  D.heightChart(kit.at(3.56, 4.125, Math.PI));
  D.robeOnHook(kit.at(4.72, 2.16, -half));
  D.wreath(kit.at(3.0, 4.105, Math.PI, 1.42));
  D.wallPlate(kit.at(2.44, 4.125, Math.PI, 1.0), 'switch');
  D.wallPlate(kit.at(2.03, 0.075, 0, 0.24), 'outlet');

  // Windows: candles, paper snowflakes and a pine swag.
  for (const z of [1.62, 2.2, 2.78]) D.sillCandle(kit.at(0.03, z, 0, 0.78));
  D.sillCandle(kit.at(0.85, 0.03, 0, 1.02));
  for (const [z, r, drop] of [[1.75, 0.055, 0.3], [2.02, 0.042, 0.5], [2.4, 0.06, 0.22], [2.62, 0.04, 0.46]])
    D.paperSnowflake(kit.at(0.045, z, half, 2.16 - drop), r, drop);
  D.pineGarland(kit.at(0, 0), [[0.19, 2.34, 1.2], [0.2, 2.2, 1.65], [0.19, 2.33, 2.2], [0.2, 2.2, 2.75], [0.19, 2.34, 3.2]], 12);
  D.bunting(kit.at(0, 0), new THREE.Vector3(4.7, 2.32, 2.3), new THREE.Vector3(4.7, 2.32, 3.95), 10);
}

export function buildKidBedroom(world: CollisionWorld): BuiltRoom {
  const object = new THREE.Group();
  const batch = new StaticBatch();
  const kit = new Kit(batch, world, R.floorY);
  const opening = (id: string) => R.openings.find((o) => o.id === id)!;
  const west = opening('kid-west'), north = opening('kid-north');

  B.bed(kit.at(3.1, 1.12));
  B.teddy(kit.at(3.36, 0.62, -0.5, 0.75));
  B.nightstand(kit.at(2.27, 0.31));
  const lampAt = B.mushroomLamp(kit.at(2.2, 0.25, 0, 0.585));
  B.alarmClock(kit.at(2.39, 0.36, -0.25, 0.585));
  B.slippers(kit.at(2.3, 1.3, 1.2));
  B.stocking(kit.at(2.585, 2.2, 0, 0.84));

  B.desk(kit.at(0.8, 0.36));
  B.deskClutter(kit.at(0.8, 0.36, 0, 0.717));
  B.chair(kit.at(0.72, 0.92, 0.35));

  B.toyChest(kit.at(0.29, 2.2, Math.PI / 2));
  B.telescope(kit.at(0.62, 3.24, 1.15));
  B.wardrobe(kit.at(0.68, 3.83, Math.PI));
  B.dresser(kit.at(4.12, 3.9, Math.PI));
  B.miniTree(kit.at(4.3, 3.92, 0, 0.8));
  B.bookshelf(kit.at(4.585, 1.2, -Math.PI / 2));

  const rug = kit.at(2.2, 2.95);
  B.rug(rug, 0.86);
  B.trainSet(kit.at(2.2, 2.95, 0, 0.012));
  B.blocks(kit.at(1.25, 1.75, 0.4));

  B.drawing(kit.at(1.62, 0.08, 0, 1.32), 'house', 0.05);
  B.drawing(kit.at(1.95, 0.08, 0, 1.55), 'tree', -0.06);
  B.drawing(kit.at(1.72, 4.12, Math.PI, 1.25), 'santa', 0.04);

  furnishDetails(kit);

  // Plastic glow stars on the ceiling.
  const rnd = makeRng(77);
  for (let i = 0; i < 22; i++)
    kit.at(0.9 + rnd() * 3.4, 0.7 + rnd() * 2.8, rnd() * 6).part(new THREE.CircleGeometry(0.018 + rnd() * 0.02, 5), [0, R.height - 0.004, 0], 0xb8ffb0, { surface: 'glow', rot: [Math.PI / 2, 0, 0], boost: 0.35 });

  for (const o of [west, north]) {
    windowFittings(kit, R, o);
    curtainRod(kit, R, o);
  }
  closedDoor(kit, R, opening('kid-hall'), -1);
  closedDoor(kit, R, opening('kid-bath'), -1);
  buildRoomShell(kit, R);
  object.add(batch.build());

  const curtains = ([-1, 1] as const).flatMap((s) => [new Curtain(R, west, s, 0x9c4a45, 0.36), new Curtain(R, north, s, 0x9c4a45, 0.24)]);
  curtains.forEach((c) => object.add(c.mesh));

  const planets = mobile(new THREE.Vector3(1.75, R.floorY + R.height, 1.75));
  object.add(planets);

  // Fairy lights swagged over the bed and along the bookshelf wall.
  const y = R.floorY, path: THREE.Vector3[] = [];
  const swag = (a: THREE.Vector3, b: THREE.Vector3) => {
    for (let i = 0; i < 4; i++) {
      const t = i / 4, p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * 0.15;
      path.push(p);
    }
  };
  const pins = [[2.3, 2.0, 0.095], [3.1, 2.08, 0.095], [3.9, 2.04, 0.095], [4.69, 2.12, 0.11], [4.7, 2.04, 1.0], [4.7, 2.06, 1.95]].map(([x, h, z]) => new THREE.Vector3(x, y + h, z));
  for (let i = 0; i < pins.length - 1; i++) swag(pins[i], pins[i + 1]);
  path.push(pins[pins.length - 1]);
  const fairy = new StringLights(path, 42, 1.5, new THREE.Vector3(3.7, y + 1.8, 0.75));
  object.add(fairy.object);

  const lamp = new THREE.PointLight(0xff9a48, 2.6, 7, 1.7);
  lamp.position.copy(lampAt);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.radius = 3;
  lamp.shadow.camera.near = 0.05;
  lamp.shadow.bias = -0.002;
  lamp.shadow.normalBias = 0.02;
  lamp.shadow.autoUpdate = false; // nothing near it moves, so draw its shadows once
  lamp.shadow.needsUpdate = true;
  object.add(lamp);

  // Blue spill from the sky through the big window.
  const spill = new THREE.PointLight(0x7ba0f0, 2.4, 6.5, 1.3);
  spill.position.set(0.55, y + 1.65, 2.2);
  object.add(spill);

  return {
    object,
    update(time) {
      curtains.forEach((c) => c.update(time));
      planets.rotation.y = Math.sin(time * 0.13) * 1.6;
      fairy.update(time);
      lamp.intensity = 2.6 * (1 + 0.035 * Math.sin(time * 2.1) + 0.02 * Math.sin(time * 5.3));
    },
  };
}
