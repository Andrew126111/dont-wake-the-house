import * as THREE from 'three';
import { makeRng } from '../../core/math';
import { StringLights } from '../../fx/StringLights';
import * as B from '../furniture/bedroom';
import * as D from '../furniture/bedroomDetails';
import * as F from '../furniture/common';
import { C } from '../furniture/common';
import * as S from '../furniture/service';
import type { House } from '../House';
import type { Kit } from '../Kit';
import type { RoomId } from '../layout';
import { against, dressWindows, skySpill, switchOn } from './shared';

const HALF = Math.PI / 2;

/** Planets that turn slowly over the rug. */
function mobile(kit: Kit, x: number, y: number, z: number) {
  const g = kit.at(0, 0).prop(x, y, z, (k) => {
    k.cyl(0.0015, 0.0015, 0.3, 0, -0.3, 0, 0xbcae90, {}, 4);
    const planets: [number, number, number, number][] = [[0xe0b04a, 0.062, 0, 0.3], [0xc0603f, 0.036, 0.2, 0.24], [0x5b8fc0, 0.042, 0.29, 0.36], [0xd8c295, 0.05, 0.36, 0.2]];
    planets.forEach(([c, r, d, drop], i) => {
      const a = i * 2.2, px = Math.cos(a) * d, pz = Math.sin(a) * d;
      if (d) k.box(d, 0.007, 0.007, px / 2, -0.303, pz / 2, 0xbcae90, { rot: [0, -a, 0], bevel: 0 });
      k.cyl(0.0015, 0.0015, drop, px, -0.3 - drop, pz, 0xbcae90, {}, 4).ball(r, px, -0.3 - drop, pz, c);
      if (i === 3) k.part(new THREE.TorusGeometry(0.078, 0.007, 4, 26).scale(1, 1, 0.3), [px, -0.3 - drop, pz], 0xb58d5e, { rot: [1.2, 0.3, 0] });
    });
  });
  kit.room.house.updaters.push((t) => { g.rotation.y = Math.sin(t * 0.13) * 1.6; });
}

function kidRoom(kit: Kit) {
  const R = kit.room.def, house = kit.room.house;
  B.bed(kit.at(3.1, 1.12));
  house.marks.set('bed', kit.at(0, 0).toWorld(3.1, 0.8, 1.2));
  B.teddy(kit.at(3.36, 0.62, -0.5, 0.75));
  B.nightstand(kit.at(2.27, 0.31));
  const lampAt = B.mushroomLamp(kit.at(2.2, 0.25, 0, 0.585));
  const lamp = kit.at(0, 0).light(lampAt.x, lampAt.y - R.floorY, lampAt.z, 0xff9a48, 2.6, 7);
  lamp.flicker = (t) => 1 + 0.035 * Math.sin(t * 2.1) + 0.02 * Math.sin(t * 5.3);
  B.alarmClock(kit.at(2.39, 0.36, -0.25, 0.585));
  B.slippers(kit.at(2.3, 1.3, 1.2));
  B.stocking(kit.at(2.585, 2.2, 0, 0.84));
  B.desk(kit.at(0.8, 0.36), 'kid-desk');
  B.deskClutter(kit.at(0.8, 0.36, 0, 0.717));
  B.chair(kit.at(0.72, 0.92, 0.35));
  B.toyChest(kit.at(0.29, 2.2, HALF));
  B.telescope(kit.at(0.62, 3.24, 1.15));
  F.wardrobe(kit.at(0.68, 3.83, Math.PI), 'your wardrobe', 1.1, 1.92, 0.55, 0x6c8794, 0x86a3b0, [C.red, C.blue, C.cream, C.green, C.mustard, 0x7d5a80, C.blue, C.red]);
  kit.at(0.68, 3.83, Math.PI).box(0.42, 0.2, 0.34, -0.26, 1.95, 0, 0xb08a5c, { rot: [0, 0.1, 0] }).box(0.44, 0.03, 0.36, -0.26, 2.13, 0, 0xc29c6b, { rot: [0, 0.1, 0] }).box(0.3, 0.13, 0.28, 0.27, 1.95, 0.02, C.red, { rot: [0, -0.2, 0] });
  B.dresser(kit.at(4.12, 3.9, Math.PI), 'kid-dresser');
  B.miniTree(kit.at(4.3, 3.92, 0, 0.8));
  B.bookshelf(kit.at(4.585, 1.2, -HALF));
  B.rug(kit.at(2.2, 2.95), 0.86);
  B.trainSet(kit.at(2.2, 2.95, 0, 0.012));
  B.blocks(kit.at(1.25, 1.75, 0.4));
  B.drawing(kit.at(1.62, 0.08, 0, 1.32), 'house', 0.05);
  B.drawing(kit.at(1.95, 0.08, 0, 1.55), 'tree', -0.06);
  B.drawing(kit.at(1.72, 4.12, Math.PI, 1.25), 'santa', 0.04);

  const horse = kit.prop(4.5, 0, 2.13, (k) => D.rockingHorse(k), HALF);
  house.things.set('rocking-horse', horse);
  kit.at(4.5, 2.13, HALF).solid(0.56, 0.5, 0.24, 0, 0, 0);
  D.radiator(kit.at(0.15, 1.07, HALF));
  D.wastebasket(kit.at(1.58, 0.22));
  D.backpack(kit.at(1.44, 3.99, Math.PI));
  D.skateboard(kit.at(1.86, 4.07, Math.PI));
  D.modelPlane(kit.at(4.0, 2.35, 2.5, 1.98), R.height);
  D.castle(kit.at(4.6, 1.42, -HALF, 1.35));
  D.snowGlobe(kit.at(3.8, 3.86, Math.PI, 0.8));
  D.piggyBank(kit.at(4.02, 3.92, 2.6, 0.8));
  D.bedsideThings(kit.at(2.27, 0.31, 0, 0.585));
  D.floorClutter(kit.at(0, 0));
  D.trainVillage(kit.at(2.2, 2.95, 0, 0.004));
  D.familyPortrait(kit.at(4.05, 4.115, Math.PI, 1.42));
  D.adventCalendar(kit.at(2.2, 4.12, Math.PI, 1.12));
  house.marks.set('advent', kit.at(2.2, 4.12, Math.PI, 1.12).toWorld(0.126, 0.058, 0.02));
  D.heightChart(kit.at(3.56, 4.125, Math.PI));
  D.robeOnHook(kit.at(4.72, 2.16, -HALF));
  D.wallPlate(kit.at(2.03, 0.075, 0, 0.24), 'outlet');
  for (const z of [1.62, 2.2, 2.78]) D.sillCandle(kit.at(0.03, z, 0, 0.78));
  D.sillCandle(kit.at(0.85, 0.03, 0, 1.02));
  for (const [z, r, drop] of [[1.75, 0.055, 0.3], [2.02, 0.042, 0.5], [2.4, 0.06, 0.22], [2.62, 0.04, 0.46]]) D.paperSnowflake(kit.at(0.045, z, HALF, 2.16 - drop), r, drop);
  D.pineGarland(kit.at(0, 0), [[0.19, 2.34, 1.2], [0.2, 2.2, 1.65], [0.19, 2.33, 2.2], [0.2, 2.2, 2.75], [0.19, 2.34, 3.2]], 12);
  D.bunting(kit.at(0, 0), new THREE.Vector3(4.7, 2.32, 2.3), new THREE.Vector3(4.7, 2.32, 3.95), 10);
  const rnd = makeRng(77);
  for (let i = 0; i < 22; i++)
    kit.at(0.9 + rnd() * 3.4, 0.7 + rnd() * 2.8, rnd() * 6).part(new THREE.CircleGeometry(0.018 + rnd() * 0.02, 5), [0, R.height - 0.004, 0], 0xb8ffb0, { surface: 'glow', rot: [HALF, 0, 0], boost: 0.35 });
  mobile(kit, 1.75, R.height, 1.75);
  dressWindows(kit, { 'kid-west': { short: 0x9c4a45, width: 0.36 }, 'kid-north': { short: 0x9c4a45, width: 0.24 } });

  // Fairy lights swagged over the bed and along the bookshelf wall.
  const y = R.floorY, path: THREE.Vector3[] = [];
  const pins = [[2.3, 2.0, 0.095], [3.1, 2.08, 0.095], [3.9, 2.04, 0.095], [4.69, 2.12, 0.11], [4.7, 2.04, 1.0], [4.7, 2.06, 1.95]].map(([px, h, z]) => new THREE.Vector3(px, y + h, z));
  for (let i = 0; i < pins.length - 1; i++)
    for (let j = 0; j < 4; j++) {
      const p = pins[i].clone().lerp(pins[i + 1], j / 4);
      p.y -= Math.sin((j / 4) * Math.PI) * 0.15;
      path.push(p);
    }
  path.push(pins[pins.length - 1]);
  const fairy = new StringLights(path, 42);
  kit.room.group.add(fairy.object);
  const glow = kit.at(0, 0).light(3.7, 1.8, 0.75, 0xffa862, 1.5, 4.2);
  house.updaters.push((t) => { if (kit.room.group.visible) fairy.update(t); glow.power = fairy.level; });
  skySpill(kit, 'kid-west', 2.4);
  switchOn(kit, 's', 2.44, F.ceilingLamp(kit, 3.0, 2.75, 11, 9, 'globe', 0.3));
}

function bathroom(kit: Kit) {
  S.bathtub(kit.at(5.75, 0.46));
  S.toilet(kit.at(7.06, 0.43));
  S.vanity(against(kit, 'w', 1.65, 0.24), 'bath-vanity');
  F.basket(kit.at(5.16, 3.84), 0, 0, 0.2, 0.5, [C.cream, 0x8fb5ae, C.red]);
  S.towelShelf(against(kit, 'e', 1.65));
  F.rugRect(kit.at(5.85, 1.22), 0.95, 0.55, [0x8fb5ae, C.cream, 0x8fb5ae], false);
  F.picture(against(kit, 'e', 2.18, 0, 1.4), 0.28, 0.34, 'sea', C.white);
  F.radiator(against(kit, 's', 6.95, 0.07), 0.5);
  F.plant(kit.at(0, 0), 7.18, 0, 1.05, 0.9, 4);
  // Bath toys along the edge, scales, loo roll.
  kit.at(5.28, 0.78).ball(0.04, 0, 0.56, 0, C.mustard, { surface: 'satin', scale: [1.2, 0.8, 1] }).ball(0.026, 0.03, 0.605, 0, C.mustard, { surface: 'satin' }).box(0.02, 0.008, 0.02, 0.06, 0.6, 0, 0xd9772f);
  kit.at(6.75, 3.0).box(0.3, 0.05, 0.3, 0, 0, 0, 0xdfe3e0, { surface: 'satin', bevel: 0.02 }).box(0.09, 0.004, 0.05, 0, 0.05, -0.08, 0x1c2023, { bevel: 0 });
  kit.at(7.25, 0.95).part(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 14), [0, 0.7, 0], C.white, { rot: [HALF, 0, 0] });
  for (let i = 0; i < 3; i++) against(kit, 'e', 3.55 + i * 0.12, 0, 1.4).cyl(0.007, 0.007, 0.05, 0, 0, 0.03, C.brass, { surface: 'metal', rot: [HALF, 0, 0] }, 7);
  against(kit, 'e', 3.62, 0, 0.85).box(0.24, 0.55, 0.07, 0, 0, 0.05, C.cream, { bevel: 0.03 });
  dressWindows(kit, { 'bath-north': { short: 0xe7dcd0, width: 0.2 } });
  skySpill(kit, 'bath-north', 1.9, 5);
  const plug = kit.at(0, 0).light(5.02, 0.9, 2.3, 0xffc27a, 0.45, 3);
  against(kit, 'w', 2.3, 0, 0.82).box(0.06, 0.08, 0.03, 0, 0, 0.015, 0xffdca0, { surface: 'glow', boost: 1.1, bevel: 0.01 });
  plug.flicker = (t) => 1 + 0.03 * Math.sin(t * 3.3);
  switchOn(kit, 's', 6.68, F.ceilingLamp(kit, 6.1, 2.1, 10, 7, 'globe', 0.12));
}

function siblingRoom(kit: Kit) {
  const house = kit.room.house;
  B.bed(kit.at(13.2, 1.14), [0xb58fa8, C.cream, 0x7d6a8c, 0xe0c2cf, 0x8fa3b8, C.cream], false);
  house.marks.set('sibling-bed', kit.at(0, 0).toWorld(13.2, 0.78, 1.14));
  B.nightstand(kit.at(12.35, 0.3), [undefined, 'sibling-nightstand']);
  F.tableLamp(kit.at(12.28, 0.25), 0, 0.585, 0, 0xb58fa8);
  B.desk(kit.at(10.6, 0.37), undefined, 0xc9b4c4);
  const d = kit.at(10.6, 0.37, 0, 0.717);
  d.box(0.42, 0.28, 0.03, -0.1, 0.06, -0.12, C.iron, { surface: 'satin' }).box(0.38, 0.24, 0.004, -0.1, 0.08, -0.102, 0x1b222c, { surface: 'metal', bevel: 0 }).box(0.2, 0.015, 0.12, -0.1, 0, -0.12, C.iron).box(0.36, 0.014, 0.12, -0.1, 0, 0.1, 0x3a3f48).box(0.055, 0.02, 0.09, 0.16, 0, 0.1, 0x3a3f48, { bevel: 0.009 });
  d.cyl(0.036, 0.032, 0.09, 0.38, 0, -0.12, 0xc97b9b, { surface: 'satin' });
  for (let i = 0; i < 6; i++) d.cyl(0.0045, 0.0045, 0.15, 0.365 + i * 0.006, 0.012, -0.12, F.BOOKS[i], { rot: [0.1 * (i - 2.5), 0, 0.09 * (2.5 - i)] }, 6);
  F.diningChair(kit.at(10.45, 0.95, Math.PI + 0.25), 0xe3d8d2, 0xb58fa8);
  F.wardrobe(kit.at(8.35, 0.38), "Ellie's wardrobe", 1.2, 1.95, 0.56, 0xcdbcc8, 0xe2d5de, [0xc97b9b, C.blue, C.red, 0x7d6a8c, C.mustard, C.green, 0xb58fa8, C.cream, C.iron]);
  F.bookcase(against(kit, 's', 12.7, 0.15), 1.25, 1.55, 0.28, 4, 90, 0xe2d5de);
  B.dresser(against(kit, 's', 8.95, 0.21), 'sibling-dresser', 0xe2d5de, 0xefe6ec);
  // Vanity clutter and a mirror above the dresser.
  const v = against(kit, 's', 8.95, 0.21, 0.8);
  v.box(0.5, 0.62, 0.025, 0, 0.12, -0.19, 0xcdbcc8, { surface: 'satin', bevel: 0.01 }).box(0.42, 0.54, 0.005, 0, 0.16, -0.177, 0x5b6c85, { surface: 'metal', bevel: 0 });
  F.jars(v, -0.4, -0.16, 0, 0.02, 44, 0.6);
  v.box(0.18, 0.08, 0.12, 0.28, 0, 0, 0xc97b9b, { bevel: 0.01 });
  // Dolls' house on a low table: a small copy of a house with one lit window.
  const t = against(kit, 'e', 3.25, 0.28);
  F.table(t, 0.9, 0.5, 0.5, 0xe2d5de);
  t.box(0.62, 0.42, 0.3, 0, 0.5, 0, 0xe9d6c4, { bevel: 0.004 }).part(new THREE.CylinderGeometry(0.24, 0.24, 0.68, 3).rotateX(HALF).rotateZ(Math.PI).rotateY(HALF).scale(1, 0.75, 1), [0, 1.0, 0], C.red);
  for (let i = 0; i < 6; i++) t.box(0.09, 0.1, 0.006, -0.2 + (i % 3) * 0.2, 0.56 + Math.floor(i / 3) * 0.19, 0.152, i === 4 ? 0xffb257 : 0x2b3140, i === 4 ? { surface: 'glow', boost: 0.8, bevel: 0 } : { bevel: 0 });
  // Jack-in-the-box with a lid and a clown that the director can spring.
  const box = kit.at(11.45, 3.95, Math.PI);
  box.box(0.2, 0.18, 0.2, 0, 0, 0, C.blue, { surface: 'satin' }).cyl(0.006, 0.006, 0.07, 0.13, 0.05, 0, C.brass, { surface: 'metal', rot: [0, 0, HALF] }, 6);
  for (const s of [-1, 1]) box.box(0.08, 0.08, 0.003, s * 0.04, 0.05, 0.101, C.mustard, { rot: [0, 0, 0.78], bevel: 0 });
  box.solid(0.22, 0.2, 0.22, 0, 0, 0);
  house.things.set('jack-lid', kit.prop(11.45, 0.18, 4.05, (k) => k.box(0.2, 0.016, 0.2, 0, 0, -0.1, C.blue, { surface: 'satin' })));
  const jack = kit.prop(11.45, 0.02, 3.95, (k) => {
    for (let i = 0; i < 7; i++) k.part(new THREE.TorusGeometry(0.04, 0.008, 5, 12), [0, i * 0.035, 0], C.steel, { surface: 'metal', rot: [HALF + 0.1, 0, 0] });
    k.ball(0.07, 0, 0.33, 0, C.white).ball(0.02, 0, 0.32, -0.07, C.red, {}, 1).part(new THREE.ConeGeometry(0.05, 0.13, 10), [0, 0.44, 0], C.red).ball(0.014, 0, 0.51, 0, C.mustard, {}, 1);
    for (const s of [-1, 1]) k.ball(0.012, s * 0.026, 0.35, -0.062, 0x101010, { surface: 'metal' }, 1).ball(0.032, s * 0.07, 0.34, 0.01, C.mustard, {}, 1);
    k.cyl(0.06, 0.03, 0.05, 0, 0.24, 0, C.mustard);
  });
  jack.scale.setScalar(0.01);
  house.things.set('jack', jack);
  house.marks.set('jack', kit.at(0, 0).toWorld(11.45, 0.3, 3.95));

  B.rug(kit.at(10.9, 2.35), 0.8, [0x7d6a8c, C.cream, 0xb58fa8, C.cream, 0xe0c2cf]);
  kit.at(11.95, 2.95).ball(0.36, 0, 0.24, 0, 0x8fa3b8, { scale: [1, 0.72, 1] }, 3).solid(0.55, 0.4, 0.55, 0, 0, 0);
  // Guitar, posters, bunting, fairy lights.
  const g = kit.at(9.75, 0.26, 0.3);
  g.cyl(0.17, 0.17, 0.08, 0, 0.2, 0, 0xb06a3c, { surface: 'satin', rot: [HALF - 0.12, 0, 0] }, 20).cyl(0.13, 0.13, 0.08, 0, 0.43, -0.03, 0xb06a3c, { surface: 'satin', rot: [HALF - 0.12, 0, 0] }, 20).box(0.045, 0.5, 0.02, 0, 0.55, -0.05, C.dark, { rot: [-0.12, 0, 0] }).box(0.075, 0.13, 0.02, 0, 1.03, -0.11, C.dark, { rot: [-0.12, 0, 0] });
  g.solid(0.3, 1.0, 0.16, 0, 0, 0);
  F.picture(against(kit, 'e', 2.0, 0, 1.35), 0.5, 0.65, 'cat', C.white);
  F.picture(against(kit, 'n', 12.3, 0, 1.45), 0.34, 0.42, 'flowers', C.white);
  F.picture(against(kit, 'w', 1.75, 0, 1.3), 0.45, 0.58, 'trees', C.white);
  D.bunting(kit.at(0, 0), new THREE.Vector3(13.9, 2.3, 2.4), new THREE.Vector3(13.9, 2.3, 4.0), 9);
  for (const [x, z, c] of [[9.6, 1.9, C.red], [12.4, 1.75, C.blue], [9.2, 2.7, C.cream]]) kit.at(x, z, x).box(0.32, 0.03, 0.24, 0, 0, 0, c, { bevel: 0.012 }).box(0.13, 0.025, 0.22, 0.2, 0, 0.05, c, { bevel: 0.01, rot: [0, 0.6, 0] });
  for (let i = 0; i < 4; i++) kit.at(11.3 + i * 0.05, 1.3, i * 0.4).box(0.2, 0.016, 0.27, 0, i * 0.016, 0, F.BOOKS[i], { bevel: 0.003 });
  const path = [9.2, 9.9, 10.6, 11.3, 12, 12.7, 13.8].map((x, i) => new THREE.Vector3(x, kit.floorY + 2.36 - (i % 2) * 0.09, 0.1));
  const fairy = new StringLights(path, 34);
  kit.room.group.add(fairy.object);
  const glow = kit.at(0, 0).light(11.6, 2.0, 0.7, 0xffa2b4, 1.3, 4.6);
  house.updaters.push((time) => { if (kit.room.group.visible) fairy.update(time + 30); glow.power = fairy.level; });
  dressWindows(kit, { 'sibling-north': { short: 0x8a5f7d, width: 0.32 } });
  skySpill(kit, 'sibling-north', 2.4);
  switchOn(kit, 's', 11.0, F.ceilingLamp(kit, 10.7, 2.3, 12, 9, 'shade', 0.4));
}

function hall(kit: Kit) {
  const house = kit.room.house;
  // Runner that stops short of the parents' door.
  F.rugRect(kit.at(5.6, 5.02), 5.0, 0.72, [0x8c2f33, C.mustard, 0x8c2f33]);
  const c = against(kit, 'n', 8.2, 0.16);
  c.box(0.92, 0.035, 0.31, 0, 0.74, 0, C.wood, { surface: 'satin' }).box(0.86, 0.17, 0.27, 0, 0.57, 0, C.wood);
  for (const x of [-0.4, 0.4]) for (const z of [-0.11, 0.11]) c.box(0.04, 0.58, 0.04, x, 0, z, C.dark);
  c.solid(0.92, 0.78, 0.31, 0, 0, 0);
  F.drawer(c, 'hall drawer', 0.4, 0.13, 0.24, -0.21, 0.59, 0.14, 0x9a6a42, 'hall-console');
  F.drawer(c, 'hall drawer', 0.4, 0.13, 0.24, 0.21, 0.59, 0.14, 0x9a6a42);
  F.tableLamp(c, -0.32, 0.775, 0, C.green);
  F.plant(c, 0.33, 0.775, 0, 0.7, 6);
  c.box(0.16, 0.21, 0.015, 0.02, 0.775, -0.06, C.brass, { surface: 'metal', rot: [-0.2, 0, 0] }).box(0.12, 0.17, 0.004, 0.02, 0.8, -0.048, 0xcdd6cf, { rot: [-0.2, 0, 0], bevel: 0 });
  // Linen press and the laundry chute at the east end.
  const l = against(kit, 'n', 12.75, 0.19);
  F.cupboard(l, 'linen cupboard', 0.95, 1.85, 0.36, 0, 0.06, 0, 0xcfc6ae, 0xe4dac4, { slot: 'linen', shelves: [0.5, 0.95, 1.4] });
  F.linens(l, -0.2, 0.09, 0, 0.36, 0.26, [C.cream, 0x8fb5ae, C.cream]);
  F.linens(l, 0.22, 0.58, 0, 0.38, 0.26, [C.red, C.cream]);
  F.linens(l, -0.1, 1.48, 0, 0.5, 0.26, [0x8fa3b8, C.cream, 0xb58fa8]);
  l.solid(0.97, 1.95, 0.38, 0, 0, 0).box(0.9, 0.06, 0.34, 0, 0, 0, C.dark);
  const h = against(kit, 'e', 5.0);
  h.box(0.74, 0.84, 0.03, 0, 0.3, 0.005, 0xf0e8d6, { surface: 'satin' }).box(0.6, 0.7, 0.01, 0, 0.37, 0.018, 0x0b0b0d, { bevel: 0 });
  const flap = h.prop(0, 1.07, 0.03, (p) => p.box(0.6, 0.7, 0.02, 0, -0.7, 0, 0xe4dac4, { surface: 'satin' }).box(0.2, 0.025, 0.03, 0, -0.62, 0.025, C.brass, { surface: 'metal' }).box(0.3, 0.07, 0.004, 0, -0.35, 0.012, C.brass, { surface: 'metal', bevel: 0 }));
  flap.rotation.order = 'YXZ';
  house.things.set('chute-flap', flap);
  house.marks.set('chute', h.toWorld(0, 0.7, 0.05));

  const plugLamp = against(kit, 'n', 6.95, 0, 0.3);
  plugLamp.box(0.06, 0.08, 0.03, 0, 0, 0.015, 0xffdca0, { surface: 'glow', boost: 1.2, bevel: 0.01 });
  kit.at(0, 0).light(6.95, 0.42, 4.6, 0xffb765, 0.75, 4.2);
  F.picture(against(kit, 'n', 4.1, 0, 1.3), 0.4, 0.5, 'portrait', C.brass);
  F.picture(against(kit, 'n', 5.0, 0, 1.35), 0.42, 0.34, 'hills');
  F.picture(against(kit, 'n', 9.35, 0, 1.3), 0.44, 0.36, 'sea');
  F.picture(against(kit, 's', 10.6, 0, 1.3), 0.4, 0.5, 'portrait', C.brass);
  F.picture(against(kit, 's', 11.7, 0, 1.38), 0.36, 0.3, 'flowers');
  D.wreath(against(kit, 's', 8.2, 0.01, 1.62), 0.15);
  // Reading chair and a tall plant by the window.
  F.diningChair(kit.at(1.75, 4.52), C.wood, C.red);
  F.plant(kit.at(0, 0), 0.32, 0, 4.5, 1.7, 9);
  F.radiator(against(kit, 's', 12.6, 0.07), 0.8);
  kit.at(3.55, 4.45, 0.2).box(0.3, 0.05, 0.2, 0, 0, 0, C.dark).box(0.05, 0.16, 0.05, 0.05, 0.05, 0, C.iron, { surface: 'satin' }).box(0.15, 0.06, 0.05, 0.02, 0.18, 0, C.iron, { surface: 'satin' });
  // Garland wound along the gallery rail.
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 16; i++) pts.push([1.3 + i * 0.39, 0.86 - (i % 2) * 0.13, 5.86]);
  D.pineGarland(kit.at(0, 0), pts, 31);
  for (let i = 1; i < 16; i += 2) kit.at(1.3 + i * 0.39, 5.9).ball(0.022, 0, 0.68, 0.02, C.red, { surface: 'metal' });
  dressWindows(kit, { 'hall-west': { short: 0x7b3a3a, width: 0.22 } });
  skySpill(kit, 'hall-west', 2.0, 6);
  switchOn(kit, 'n', 3.72, F.ceilingLamp(kit, 7.0, 5.0, 12, 10, 'shade', 0.35));
}

function parentsRoom(kit: Kit) {
  const house = kit.room.house;
  F.doubleBed(kit.at(12.82, 7.9, -HALF), 1.7, [0x7c8f9c, C.cream, 0x9fb0ba, 0xcfc8ba]);
  house.marks.set('dad-bed', kit.at(0, 0).toWorld(12.75, 0.78, 7.46));
  house.marks.set('mom-bed', kit.at(0, 0).toWorld(12.75, 0.78, 8.34));
  B.nightstand(kit.at(13.68, 6.72, -HALF), ['dad-nightstand']);
  B.nightstand(kit.at(13.68, 9.08, -HALF), [undefined, 'mom-nightstand']);
  F.tableLamp(kit.at(13.7, 6.68), 0, 0.585, 0.08, C.blue);
  F.tableLamp(kit.at(13.7, 9.1), 0, 0.585, 0.08, C.blue);
  kit.at(13.62, 6.58, -HALF, 0.585).box(0.12, 0.05, 0.08, 0, 0, 0, C.iron).box(0.09, 0.028, 0.002, 0, 0.011, 0.041, 0xff4a32, { surface: 'glow', boost: 0.8, bevel: 0 });
  kit.at(13.6, 9.0, 0, 0.585).box(0.12, 0.03, 0.17, 0, 0, 0, C.red, { rot: [0, 0.3, 0] }).box(0.13, 0.012, 0.03, 0, 0.032, 0, C.iron, { rot: [0, 0.6, 0] });
  F.wardrobe(against(kit, 's', 9.3, 0.31), "Mom and Dad's wardrobe", 1.5, 2.05, 0.58, 0x5d3a24, 0x7a4f32, [C.iron, C.blue, 0x3d4a5a, C.cream, C.red, 0x7c8f9c, C.iron, 0x6a5a44, C.green, C.cream]);
  B.dresser(against(kit, 'w', 7.7, 0.21), 'parents-dresser', C.wood, 0x9a6a42);
  const m = against(kit, 'w', 7.7, 0.21, 0.8);
  m.box(0.7, 0.8, 0.03, 0, 0.1, -0.19, C.dark, { surface: 'satin', bevel: 0.012 }).box(0.6, 0.7, 0.005, 0, 0.15, -0.174, 0x4a5a6b, { surface: 'metal', bevel: 0 });
  F.jars(m, -0.36, -0.1, 0, 0.03, 63, 0.7);
  m.box(0.22, 0.09, 0.15, 0.24, 0, 0, C.wood, { surface: 'satin' }).box(0.224, 0.03, 0.154, 0.24, 0.09, 0, C.dark, { surface: 'satin' });
  // Bench at the foot of the bed with tomorrow's clothes.
  const b = kit.at(11.42, 7.9, -HALF);
  b.box(1.2, 0.08, 0.38, 0, 0.36, 0, 0x7c8f9c, { bevel: 0.03 }).box(1.16, 0.05, 0.34, 0, 0.31, 0, C.wood);
  for (const x of [-0.52, 0.52]) for (const z of [-0.13, 0.13]) b.cyl(0.022, 0.016, 0.32, x, 0, z, C.dark, {}, 8);
  b.box(0.36, 0.05, 0.28, -0.3, 0.44, 0, C.red, { bevel: 0.02, rot: [0, 0.2, 0] }).box(0.34, 0.05, 0.26, 0.2, 0.44, 0, C.blue, { bevel: 0.02 });
  b.solid(1.2, 0.44, 0.38, 0, 0, 0);
  F.sofa(kit.at(13.2, 9.5, Math.PI), 0.9, 0x9fb0ba, [C.red]);
  F.basket(kit.at(7.95, 6.2), 0, 0, 0.21, 0.55, [C.cream, C.blue, 0x9fb0ba]);
  F.rugRect(kit.at(10.0, 7.4), 1.6, 1.1, [0x3f5260, 0x9fb0ba, 0x3f5260]);
  // Secret photograph propped on the dresser.
  house.marks.set('photo', m.toWorld(0.0, 0.1, 0.08));
  // Two pairs of slippers waiting by the bed.
  B.slippers(kit.at(12.3, 6.62, 2.8)); B.slippers(kit.at(12.3, 9.12, 0.2));
  F.picture(against(kit, 'e', 7.9, 0, 1.55), 0.9, 0.5, 'hills', C.brass);
  F.picture(against(kit, 'n', 11.0, 0, 1.3), 0.42, 0.52, 'portrait', C.brass);
  F.picture(against(kit, 'n', 12.0, 0, 1.4), 0.34, 0.28, 'flowers');
  F.radiator(against(kit, 'n', 10.4, 0.07), 0.7);
  F.plant(kit.at(0, 0), 10.45, 0, 9.65, 1.5, 21);
  dressWindows(kit, { 'parents-south': { drapes: 0x3f5260 } });
  skySpill(kit, 'parents-south', 2.2);
  switchOn(kit, 'n', 9.85, F.ceilingLamp(kit, 10.8, 7.9, 13, 10, 'shade', 0.4));
}

export function furnishUpstairs(_house: House, kit: (id: RoomId) => Kit) {
  kidRoom(kit('kid'));
  bathroom(kit('bath'));
  siblingRoom(kit('sibling'));
  hall(kit('hall'));
  parentsRoom(kit('parents'));
}
