import * as THREE from 'three';
import * as D from '../furniture/bedroomDetails';
import * as F from '../furniture/common';
import { C } from '../furniture/common';
import * as L from '../furniture/living';
import * as S from '../furniture/service';
import type { House } from '../House';
import type { Kit } from '../Kit';
import type { RoomId } from '../layout';
import { against, dressWindows, skySpill, switchOn } from './shared';

const HALF = Math.PI / 2;

function living(kit: Kit) {
  const house = kit.room.house;
  const tree = L.christmasTree(kit.at(1.2, 1.2));
  house.tree = tree;
  L.giftPile(kit.at(1.2, 1.2), 5, 9, 0.62, 0.95, 1.9, 5.2);
  house.embers = L.fireplace(against(kit, 'w', 3.6, 0.23));
  house.marks.set('hearth', kit.at(0, 0).toWorld(1.15, 0, 3.6));
  L.nutcracker(against(kit, 'w', 2.42, 0.2), C.red);
  L.nutcracker(against(kit, 'w', 4.78, 0.2), C.blue);
  F.rugRect(kit.at(2.35, 3.6, HALF), 2.3, 1.75, [0x5b2a2c, C.mustard, 0x7a3a38, 0x5b2a2c]);
  F.sofa(kit.at(3.75, 3.6, -HALF), 2.05, 0x4d6358, [C.red, C.mustard]);
  F.sofa(kit.at(1.95, 5.2, Math.PI), 0.98, 0x8c6a4a, [C.cream]);
  const t = kit.at(2.45, 3.6, HALF);
  F.table(t, 1.05, 0.42, 0.55, C.wood);
  L.santaSnack(t.sub(0.1, 0.42, 0));
  house.marks.set('snack', t.toWorld(0.1, 0.42, 0));
  for (let i = 0; i < 3; i++) t.box(0.21, 0.01, 0.27, -0.36, 0.42 + i * 0.01, 0.05, [C.cream, C.blue, C.red][i], { rot: [0, i * 0.2, 0], bevel: 0 });
  L.piano(against(kit, 'e', 4.2, 0.32));
  F.bookcase(against(kit, 'n', 3.55, 0.16), 0.75, 2.05, 0.3, 5, 140);
  // Low cabinet with the radio.
  const c = against(kit, 's', 3.6, 0.22);
  F.cupboard(c, 'cabinet', 1.2, 0.6, 0.38, 0, 0.06, 0, C.wood, 0x9a6a42, { slot: 'living-cabinet', shelves: [0.28] });
  c.box(1.26, 0.03, 0.42, 0, 0.66, 0, C.wood, { surface: 'satin' }).box(1.14, 0.06, 0.34, 0, 0, 0, C.dark).solid(1.26, 0.7, 0.42, 0, 0, 0);
  c.box(0.36, 0.22, 0.16, -0.32, 0.69, 0, 0x6a4028, { surface: 'satin', bevel: 0.04 }).part(new THREE.CylinderGeometry(0.065, 0.065, 0.01, 18), [-0.4, 0.8, 0.082], 0xb89a68, { rot: [HALF, 0, 0] }).box(0.1, 0.03, 0.004, -0.24, 0.84, 0.081, 0xffc070, { surface: 'glow', boost: 0.35, bevel: 0 });
  F.tableLamp(c, 0.42, 0.69, 0, C.mustard);
  D.snowGlobe(c.sub(0.12, 0.69, 0.04));
  F.basket(kit.at(5.75, 0.45), 0, 0, 0.23, 0.32, [C.dark, C.wood, C.dark, C.wood]);
  L.dogBed(kit.at(0.75, 5.25));
  house.marks.set('dog-bed-living', kit.at(0, 0).toWorld(0.75, 0, 5.25));
  F.plant(kit.at(0, 0), 5.8, 0, 3.2, 1.4, 14);
  F.picture(against(kit, 'e', 4.2, 0, 1.5), 0.7, 0.5, 'hills', C.brass);
  F.picture(against(kit, 's', 2.6, 0, 1.3), 0.5, 0.62, 'portrait', C.brass);
  F.picture(against(kit, 's', 4.45, 0, 1.4), 0.4, 0.32, 'trees');
  F.picture(kit.at(0.47, 3.6, HALF, 1.5), 0.85, 0.62, 'trees', C.brass);
  // Paper chains across the ceiling.
  for (const [ax, az, bx, bz] of [[0.2, 0.2, 6.0, 5.6], [6.0, 0.2, 0.2, 5.6]])
    for (let i = 0; i < 96; i++) {
      const s = i / 95, sag = Math.sin((s * 2 % 1) * Math.PI) * 0.22;
      kit.at(0, 0).part(new THREE.TorusGeometry(0.05, 0.007, 3, 7), [ax + (bx - ax) * s, 2.6 - sag, az + (bz - az) * s], [C.red, C.pine, C.mustard, C.cream][i % 4], { rot: [i % 2 ? HALF : 0.3, 0.75, 0] });
    }
  dressWindows(kit, { 'living-west': { short: 0x5b2a2c, width: 0.2 }, 'living-north-a': { drapes: 0x5b2a2c }, 'living-north-b': { drapes: 0x5b2a2c } });
  skySpill(kit, 'living-north-b', 2.2);
  switchOn(kit, 's', 4.93, F.ceilingLamp(kit, 3.1, 2.6, 15, 11, 'shade', 0.35));
}

function dining(kit: Kit) {
  const house = kit.room.house, t = kit.at(8.0, 1.95);
  F.table(t, 1.8, 0.74, 0.92, C.dark);
  // Cloth to the floor on the long sides: a good place to hide.
  t.box(1.86, 0.012, 0.98, 0, 0.742, 0, C.cream, { bevel: 0.004 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 16; i++) t.box(0.12, 0.5, 0.012, -0.87 + i * 0.116, 0.245, s * (0.49 + (i % 2) * 0.012), C.cream, { bevel: 0.003 });
    for (let i = 0; i < 8; i++) t.box(0.012, 0.5, 0.124, s * (0.93 + (i % 2) * 0.012), 0.245, -0.43 + i * 0.122, C.cream, { bevel: 0.003 });
    t.box(1.88, 0.03, 0.004, 0, 0.27, s * 0.512, C.red, { bevel: 0 });
  }
  t.box(0.4, 0.004, 1.0, 0, 0.754, 0, C.red, { bevel: 0 });
  // The cloth blocks sight lines but not a crawling kid.
  for (const s of [-1, 1]) house.world.add({ ...t.bounds(1.86, 0.5, 0.01, 0, 0.45, s * 0.5) });
  house.hides.push({ ...F.hideBox(t, 1.7, 0.85), name: 'under the table', low: true });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) F.diningChair(t.sub(-0.58 + i * 0.58, 0, s * 0.72, s > 0 ? Math.PI : 0), C.dark, C.green);
  for (let i = 0; i < 6; i++) {
    const x = -0.58 + (i % 3) * 0.58, z = i < 3 ? -0.3 : 0.3;
    t.cyl(0.12, 0.09, 0.012, x, 0.756, z, C.white, { surface: 'satin' }, 20).cyl(0.03, 0.018, 0.05, x + 0.17, 0.79, z * 0.7, 0x9fc0d6, { surface: 'metal' }, 12).cyl(0.004, 0.02, 0.035, x + 0.17, 0.756, z * 0.7, 0x9fc0d6, { surface: 'metal' }, 8);
    t.box(0.09, 0.012, 0.09, x, 0.769, z, C.pine, { rot: [0, 0.78, 0], bevel: 0.003 });
  }
  D.pineGarland(t, [[-0.45, 0.78, 0.02], [-0.2, 0.79, -0.03], [0, 0.78, 0.03], [0.2, 0.79, -0.03], [0.45, 0.78, 0.02]], 44);
  for (const x of [-0.25, 0, 0.25]) t.cyl(0.018, 0.018, 0.22, x, 0.77, 0, C.red, { surface: 'satin' }, 10);
  // China cabinet, sideboard, hatch of cutlery.
  const c = against(kit, 'e', 0.8, 0.2);
  F.cupboard(c, 'china cabinet', 1.0, 0.8, 0.38, 0, 0.06, 0, C.dark, C.wood, { slot: 'dining-cabinet', shelves: [0.38] });
  F.carcass(c, 1.0, 1.05, 0.28, 0, 0.9, -0.05, C.dark, [0.35, 0.7]);
  c.box(1.06, 0.04, 0.42, 0, 0.86, 0, C.dark, { surface: 'satin' }).box(0.96, 0.06, 0.34, 0, 0, 0, C.dark);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) c.part(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 18), [-0.36 + i * 0.18, 1.05 + r * 0.35, -0.13], r === 1 ? 0x7f9dbf : C.white, { surface: 'satin', rot: [HALF - 0.2, 0, 0] });
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) c.cyl(0.035, 0.025, 0.055, -0.38 + i * 0.15, 0.925 + r * 0.355, 0.02, r ? C.white : 0x7f9dbf, { surface: 'satin' }, 12);
  c.solid(1.02, 1.95, 0.4, 0, 0, 0);
  const s = against(kit, 'w', 3.5, 0.2);
  s.box(1.0, 0.04, 0.4, 0, 0.8, 0, C.dark, { surface: 'satin' }).box(0.96, 0.66, 0.35, 0, 0.12, 0, C.wood).solid(1.0, 0.84, 0.4, 0, 0, 0);
  for (const x of [-0.24, 0.24]) F.drawer(s, 'sideboard drawer', 0.45, 0.2, 0.33, x, 0.55, 0.18, 0x9a6a42, x < 0 ? 'dining-sideboard' : undefined);
  for (const x of [-0.24, 0.24]) s.box(0.44, 0.36, 0.014, x, 0.15, 0.178, 0x9a6a42, { surface: 'satin' });
  s.cyl(0.06, 0.08, 0.02, 0, 0.84, 0, C.brass, { surface: 'metal' }).cyl(0.014, 0.014, 0.24, 0, 0.86, 0, C.brass, { surface: 'metal' }, 8);
  for (const x of [-0.12, 0, 0.12]) s.cyl(0.013, 0.013, 0.12, x, 1.1, 0, C.cream, {}, 8).cyl(0.024, 0.016, 0.02, x, 1.085, 0, C.brass, { surface: 'metal' }, 10);
  s.box(0.26, 0.012, 0.008, 0, 1.08, 0, C.brass, { surface: 'metal', bevel: 0 });
  F.picture(against(kit, 'w', 3.5, 0, 1.45), 0.62, 0.46, 'flowers', C.brass);
  F.picture(against(kit, 'e', 3.4, 0, 1.4), 0.5, 0.62, 'portrait', C.brass);
  F.picture(against(kit, 's', 9.1, 0, 1.4), 0.42, 0.34, 'sea');
  F.plant(kit.at(0, 0), 9.5, 0, 3.88, 1.6, 33);
  F.radiator(against(kit, 'n', 8.0, 0.07), 1.0);
  dressWindows(kit, { 'dining-north': { short: 0x35524a, width: 0.34 } });
  skySpill(kit, 'dining-north', 2.3);
  switchOn(kit, 's', 7.4, F.ceilingLamp(kit, 8.0, 1.95, 14, 9, 'chandelier', 0.6));
}

function kitchen(kit: Kit) {
  const house = kit.room.house;
  const n = kit.at(11.68, 0.37);
  S.counter(n, [{ kind: 'drawers', slot: 'kitchen-drawer', label: 'cutlery drawer' }, { kind: 'doors', slot: 'kitchen-a' }, { kind: 'sink', slot: 'kitchen-sink', label: 'cupboard under the sink' }, { kind: 'doors' }, { kind: 'doors' }]);
  S.sinkTop(n);
  house.marks.set('sink', n.toWorld(0, 0, 0.62));
  kit.at(13.55, 0.37).box(0.76, 0.86, 0.58, 0, 0, 0, 0x8fa38a).box(0.78, 0.04, 0.62, 0, 0.82, 0.01, 0x6d4a34, { surface: 'satin' }).solid(0.76, 0.86, 0.58, 0, 0, 0);
  S.wallCupboards(kit.at(10.45, 0.22), 2, 'kitchen-b');
  S.wallCupboards(kit.at(13.2, 0.22), 2);
  const e = against(kit, 'e', 1.0, 0.3);
  S.counter(e, [{ kind: 'drawers' }]);
  S.stove(against(kit, 'e', 1.62, 0.3));
  S.counter(against(kit, 'e', 2.22, 0.3), [{ kind: 'doors' }]);
  S.fridge(against(kit, 'e', 2.95, 0.34));
  S.island(kit.at(11.75, 2.3));
  S.potRack(kit.at(11.75, 2.3), kit.room.def.height);
  // The cookie jar, a toaster, bread bin and knife block along the counter.
  const jar = kit.prop(10.42, 0.86, 0.42, (k) => k.ball(0.1, 0, 0.1, 0, C.cream, { surface: 'satin', scale: [1, 1, 1] }).cyl(0.07, 0.07, 0.03, 0, 0.18, 0, C.red, { surface: 'satin' }).ball(0.022, 0, 0.225, 0, C.red, { surface: 'satin' }, 1).box(0.1, 0.045, 0.004, 0, 0.075, 0.1, C.red, { rot: [-0.05, 0, 0], bevel: 0 }));
  house.things.set('cookie-jar', jar);
  house.marks.set('cookie-jar', kit.at(0, 0).toWorld(10.42, 0.98, 0.42));
  kit.at(12.85, 0.3).box(0.28, 0.18, 0.17, 0, 0.86, 0, C.steel, { surface: 'metal', bevel: 0.04 }).box(0.2, 0.006, 0.025, 0, 1.037, -0.03, 0x14181b, { bevel: 0 }).box(0.2, 0.006, 0.025, 0, 1.037, 0.03, 0x14181b, { bevel: 0 });
  kit.at(13.5, 0.35, -0.5).box(0.4, 0.2, 0.24, 0, 0.86, 0, C.cream, { surface: 'satin', bevel: 0.05 }).box(0.16, 0.05, 0.003, 0, 0.93, 0.121, C.wood, { bevel: 0 });
  // Pantry cupboard by the dining room door.
  const p = against(kit, 'w', 3.45, 0.22);
  F.cupboard(p, 'pantry', 0.95, 1.9, 0.4, 0, 0.06, 0, 0x8fa38a, 0xa5b89f, { slot: 'pantry', shelves: [0.75, 1.15, 1.5] });
  F.jars(p, -0.4, 0.38, 0.83, -0.05, 25, 1.1); F.jars(p, -0.4, 0.38, 1.23, -0.05, 26, 1.1); F.jars(p, -0.4, 0.35, 1.58, -0.05, 27);
  p.box(0.3, 0.38, 0.24, -0.25, 0.09, -0.03, 0xc9b48a, { bevel: 0.05 }).box(0.26, 0.3, 0.24, 0.15, 0.09, -0.03, C.cream, { bevel: 0.05 });
  p.solid(0.97, 2.0, 0.42, 0, 0, 0);
  // Dog bowls, wall clock, calendar, tea towel.
  for (const [x, c] of [[10.05, 0x7b5638], [10.32, 0x7f9dbf]]) kit.at(x, 1.15).cyl(0.09, 0.11, 0.05, 0, 0, 0, C.red, { surface: 'satin' }, 16).cyl(0.075, 0.075, 0.004, 0, 0.044, 0, c);
  F.wallClock(against(kit, 's', 11.4, 0, 1.75), 0.15, C.red);
  against(kit, 's', 10.75, 0, 1.2).box(0.3, 0.42, 0.006, 0, 0, 0, C.white, { bevel: 0 }).box(0.28, 0.18, 0.002, 0, 0.22, 0.004, 0x7f9dbf, { bevel: 0 });
  for (let i = 0; i < 25; i++) against(kit, 's', 10.75, 0, 1.2).box(0.026, 0.022, 0.001, -0.114 + (i % 7) * 0.038, 0.17 - Math.floor(i / 7) * 0.034, 0.004, i === 24 ? C.red : 0xcfcabb, { bevel: 0 });
  F.rugRect(kit.at(11.7, 1.2), 1.1, 0.55, [C.red, C.cream, C.red], false);
  house.marks.set('dog-bed-kitchen', kit.at(0, 0).toWorld(10.8, 0, 3.3));
  dressWindows(kit, { 'kitchen-north': { short: 0xe2d6b8, width: 0.24 } });
  skySpill(kit, 'kitchen-north', 2.3, 6);
  const clockGlow = kit.at(0, 0).light(13.25, 1.0, 1.62, 0x7dffa8, 0.22, 2.4);
  clockGlow.flicker = (t) => (Math.sin(t * Math.PI) > -0.2 ? 1 : 0.75);
  switchOn(kit, 's', 12.0, F.ceilingLamp(kit, 11.75, 1.5, 14, 9, 'globe', 0.1));
}

function passage(kit: Kit) {
  const house = kit.room.house;
  F.rugRect(kit.at(7.9, 5.0), 2.5, 0.7, [0x35524a, C.mustard, 0x35524a]);
  const c = against(kit, 's', 9.1, 0.16);
  c.box(0.95, 0.035, 0.3, 0, 0.74, 0, C.dark, { surface: 'satin' }).box(0.9, 0.18, 0.26, 0, 0.56, 0, C.dark).solid(0.95, 0.78, 0.3, 0, 0, 0);
  for (const x of [-0.42, 0.42]) for (const z of [-0.1, 0.1]) c.box(0.035, 0.57, 0.035, x, 0, z, C.dark);
  for (const x of [-0.22, 0.22]) F.drawer(c, 'passage drawer', 0.41, 0.13, 0.23, x, 0.585, 0.135, C.wood, x < 0 ? 'passage-a' : 'passage-b');
  // Telephone and an umbrella stand.
  c.box(0.2, 0.07, 0.17, 0.25, 0.775, 0, C.iron, { surface: 'satin', bevel: 0.025 }).box(0.24, 0.035, 0.05, 0.25, 0.86, -0.03, C.iron, { surface: 'satin', bevel: 0.016 }).part(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 18), [0.25, 0.85, 0.05], C.cream, { rot: [0.35, 0, 0] });
  F.plant(c, -0.3, 0.775, 0, 0.75, 51);
  const u = kit.at(6.5, 4.5);
  u.cyl(0.11, 0.1, 0.45, 0, 0, 0, C.brass, { surface: 'metal' }, 16);
  [C.red, C.iron, C.blue].forEach((col, i) => u.cyl(0.025, 0.012, 0.6, -0.03 + i * 0.03, 0.2, (i - 1) * 0.03, col, { rot: [(i - 1) * 0.12, 0, (1 - i) * 0.1] }, 8));
  u.solid(0.2, 0.45, 0.2, 0, 0, 0);
  F.picture(against(kit, 'n', 7.05, 0, 1.4), 0.36, 0.46, 'portrait', C.brass);
  F.picture(against(kit, 'n', 9.3, 0, 1.35), 0.5, 0.4, 'sea', C.brass);
  F.picture(against(kit, 'n', 10.2, 0, 1.42), 0.36, 0.46, 'trees');
  F.picture(against(kit, 's', 8.1, 0, 1.4), 0.4, 0.5, 'cat');
  F.picture(against(kit, 's', 10.2, 0, 1.4), 0.42, 0.34, 'hills');
  F.radiator(against(kit, 'n', 9.6, 0.07), 0.8);
  D.wreath(against(kit, 'w', 5.0, 0.01, 1.5), 0.17);
  house.marks.set('dog-bed-passage', kit.at(0, 0).toWorld(7.9, 0, 5.0));
  const plug = against(kit, 's', 7.75, 0, 0.3);
  plug.box(0.06, 0.08, 0.03, 0, 0, 0.015, 0xffdca0, { surface: 'glow', boost: 1.2, bevel: 0.01 });
  kit.at(0, 0).light(7.75, 0.42, 5.45, 0xffb765, 0.7, 4);
  switchOn(kit, 'e', 5.62, F.ceilingLamp(kit, 8.6, 5.0, 11, 8, 'shade', 0.35));
}

function laundry(kit: Kit) {
  const house = kit.room.house;
  S.washer(against(kit, 'e', 6.35, 0.31), false);
  S.washer(against(kit, 'e', 7.03, 0.31), true, 'dryer');
  against(kit, 'e', 6.69, 0.17, 1.35).box(1.4, 0.03, 0.28, 0, 0, 0, C.pale, { surface: 'satin' });
  F.jars(against(kit, 'e', 6.69, 0.17, 1.38), -0.62, 0.1, 0, 0, 81, 1.2);
  against(kit, 'e', 6.69, 0.17, 1.38).box(0.2, 0.26, 0.09, 0.32, 0, 0, C.blue, { bevel: 0.01 }).box(0.18, 0.24, 0.09, 0.54, 0, 0, C.mustard, { bevel: 0.01 });
  // Chute mouth and the basket that catches you.
  const ch = against(kit, 'e', 5.0, 0, 1.9);
  ch.box(0.8, 0.75, 0.5, 0, 0, 0.25, 0xb9c2c4, { surface: 'metal' }).box(0.66, 0.02, 0.44, 0, -0.012, 0.25, 0x0a0b0c, { bevel: 0 });
  const b = kit.at(13.42, 5.0);
  b.box(0.92, 0.5, 0.86, 0, 0, 0, 0xa98352, { bevel: 0.03 });
  for (let i = 0; i < 14; i++) b.box(0.34, 0.1, 0.28, Math.sin(i * 2.4) * 0.26, 0.46 + (i % 3) * 0.03, Math.cos(i * 2.4) * 0.24, [C.cream, 0x8fb5ae, C.red, C.blue, 0xb58fa8][i % 5], { bevel: 0.045, rot: [0.2 * Math.sin(i), i, 0.2 * Math.cos(i)] });
  b.solid(0.92, 0.5, 0.86, 0, 0, 0);
  house.marks.set('chute-out', kit.at(0, 0).toWorld(12.6, 0, 5.0));
  house.furnace = S.furnace(kit.at(13.4, 9.45, Math.PI));
  F.wardrobe(against(kit, 'w', 6.75, 0.3), 'the broom cupboard', 1.05, 1.95, 0.56, 0x8d9ba0, 0xb4c0c2, [C.iron, 0x6a5a44, C.cream, C.blue, C.red, C.iron]);
  // Tool shelf, utility sink, ironing board, boxes, boots by the back.
  const t = against(kit, 's', 11.95, 0.18);
  F.cupboard(t, 'tool cupboard', 1.0, 0.75, 0.32, 0, 0.06, 0, 0x7a858a, 0x93a0a5, { slot: 'tools', shelves: [0.36] });
  t.box(1.06, 0.04, 0.36, 0, 0.81, 0, C.pale, { surface: 'satin' }).solid(1.06, 0.85, 0.36, 0, 0, 0);
  F.jars(t, -0.45, 0.0, 0.85, -0.05, 95, 1.1);
  t.box(0.36, 0.14, 0.17, 0.26, 0.85, 0, C.red, { surface: 'metal' }).cyl(0.009, 0.009, 0.26, 0.26, 0.87, 0, C.iron, { rot: [0, 0, HALF] }, 6);
  against(kit, 's', 11.95, 0, 1.3).box(1.0, 0.5, 0.012, 0, 0, 0, C.pale);
  for (let i = 0; i < 7; i++) against(kit, 's', 11.95, 0, 1.35).box(0.025, 0.2 + (i % 3) * 0.07, 0.02, -0.4 + i * 0.13, 0.05, 0.02, i % 2 ? C.wood : C.steel, { surface: i % 2 ? 'satin' : 'metal' }).box(0.09, 0.04, 0.025, -0.4 + i * 0.13, 0.25 + (i % 3) * 0.07, 0.02, C.iron, { surface: 'metal' });
  S.ironingBoard(kit.at(12.45, 7.75, HALF - 0.12));
  S.clutterBoxes(kit.at(11.4, 4.6), 7, 1);
  S.clutterBoxes(kit.at(13.65, 8.35), 9, 3);
  L.shoes(against(kit, 'w', 9.35, 0.2), 2);
  // Washing line.
  kit.at(0, 0).tube([[11.1, 2.25, 6.2], [12.4, 2.15, 6.4], [13.9, 2.25, 6.6]], 0.004, C.cream);
  [[11.6, 0x8fb5ae], [12.0, C.red], [12.4, C.cream], [12.8, C.blue], [13.2, C.cream]].forEach(([x, c], i) => kit.at(x, 6.32 + i * 0.03).box(0.26, 0.42 + (i % 2) * 0.14, 0.02, 0, 1.74 - (i % 2) * 0.14, 0, c, { bevel: 0.008 }).box(0.016, 0.06, 0.03, 0.09, 2.14, 0, C.pale).box(0.016, 0.06, 0.03, -0.09, 2.14, 0, C.pale));
  house.marks.set('carrot', kit.at(0, 0).toWorld(13.75, 0.02, 7.85));
  dressWindows(kit, {});
  skySpill(kit, 'laundry-east', 2.0, 6);
  switchOn(kit, 'n', 11.95, F.ceilingLamp(kit, 12.4, 6.9, 13, 9, 'globe', 0.1));
}

function study(kit: Kit) {
  const house = kit.room.house;
  const d = kit.at(9.3, 8.2);
  d.box(1.5, 0.05, 0.75, 0, 0.72, 0, C.dark, { surface: 'satin' }).box(1.3, 0.004, 0.55, 0, 0.77, 0, 0x35524a, { bevel: 0 });
  for (const s of [-1, 1]) d.box(0.4, 0.7, 0.68, s * 0.53, 0.02, 0, C.dark, { surface: 'satin' });
  d.box(0.68, 0.5, 0.02, 0, 0.2, -0.3, C.dark).solid(1.5, 0.78, 0.75, 0, 0, 0);
  for (const s of [-1, 1]) for (const y of [0.1, 0.3, 0.5]) F.drawer(d, 'study drawer', 0.34, 0.18, 0.5, s * 0.53, y, 0.335, C.wood, s < 0 && y === 0.5 ? 'study-drawer' : undefined);
  // Banker's lamp, typewriter, ink, papers.
  const lamp = d.light(-0.5, 1.12, 0.05, 0x9be0a0, 0.9, 4);
  d.cyl(0.07, 0.08, 0.02, -0.5, 0.77, -0.1, C.brass, { surface: 'metal' }).cyl(0.01, 0.01, 0.3, -0.5, 0.79, -0.1, C.brass, { surface: 'metal' }, 7);
  d.bulb(lamp, new THREE.CylinderGeometry(0.06, 0.06, 0.3, 14, 1, false, 0, Math.PI).rotateZ(HALF), -0.5, 1.09, -0.06, 0x4fae6a, 0.8);
  d.box(0.34, 0.12, 0.3, 0.42, 0.77, -0.05, C.iron, { surface: 'satin', bevel: 0.03 }).cyl(0.025, 0.025, 0.38, 0.42, 0.72, -0.12, C.iron, { rot: [0, 0, HALF] }, 10).box(0.22, 0.2, 0.003, 0.42, 0.9, -0.13, C.white, { rot: [-0.15, 0, 0], bevel: 0 });
  house.marks.set('list', d.toWorld(-0.02, 0.79, 0.05));
  const ch = kit.at(9.3, 9.0, Math.PI);
  ch.cyl(0.03, 0.03, 0.4, 0, 0.05, 0, C.iron, { surface: 'metal' }, 8).box(0.5, 0.1, 0.48, 0, 0.42, 0, 0x5b2a2c, { bevel: 0.04 }).box(0.5, 0.65, 0.1, 0, 0.5, -0.22, 0x5b2a2c, { bevel: 0.045 });
  for (let i = 0; i < 5; i++) ch.box(0.3, 0.02, 0.05, 0, 0.02, 0, C.iron, { rot: [0, i * 1.256, 0] });
  for (const s of [-1, 1]) ch.box(0.06, 0.05, 0.36, s * 0.27, 0.65, -0.02, C.dark, { bevel: 0.02 });
  ch.solid(0.5, 0.9, 0.5, 0, 0, 0);
  F.bookcase(against(kit, 'n', 8.45, 0.17), 1.5, 2.3, 0.32, 6, 200, C.dark);
  F.bookcase(against(kit, 'n', 10.15, 0.17), 1.5, 2.3, 0.32, 6, 300, C.dark);
  F.bookcase(against(kit, 'e', 7.2, 0.17), 1.4, 2.3, 0.32, 6, 400, C.dark);
  // Floor globe, map, ticking clock, trophies.
  const g = kit.at(8.05, 9.45);
  g.ball(0.24, 0, 0.72, 0, 0x4c86b5, { surface: 'satin' }, 3).part(new THREE.TorusGeometry(0.28, 0.018, 6, 28), [0, 0.72, 0], C.brass, { surface: 'metal', rot: [HALF, 0, 0] });
  for (let i = 0; i < 14; i++) { const a = i * 2.4, v = Math.sin(i * 1.3) * 0.9; g.ball(0.075, Math.cos(a) * Math.cos(v) * 0.19, 0.72 + Math.sin(v) * 0.19, Math.sin(a) * Math.cos(v) * 0.19, 0x6f9a5d, {}, 1); }
  for (let i = 0; i < 3; i++) g.cyl(0.015, 0.02, 0.5, Math.cos(i * 2.09) * 0.2, 0, Math.sin(i * 2.09) * 0.2, C.dark, {}, 7);
  g.solid(0.5, 0.95, 0.5, 0, 0, 0);
  F.picture(against(kit, 'w', 6.7, 0, 1.25), 0.9, 0.65, 'hills', C.brass);
  F.wallClock(against(kit, 'w', 9.2, 0, 1.7), 0.16, C.dark);
  F.rugRect(kit.at(9.3, 8.3), 2.3, 1.9, [0x3b2b22, 0x8c6a4a, 0x3b2b22]);
  S.clutterBoxes(kit.at(10.62, 9.6), 17, 2);
  F.plant(kit.at(0, 0), 10.6, 0, 9.15, 1.0, 71);
  dressWindows(kit, { 'study-south': { drapes: 0x4a2a24 } });
  skySpill(kit, 'study-south', 2.0);
  switchOn(kit, 'w', 7.4, F.ceilingLamp(kit, 9.3, 7.4, 12, 8, 'shade', 0.4));
}

function entry(kit: Kit) {
  const house = kit.room.house;
  // Front door: locked, with a wreath and a bolt. Nobody comes in that way.
  const f = against(kit, 's', 4.5);
  f.box(1.0, 2.06, 0.05, 0, 0, 0.0, 0x35524a, { surface: 'satin' }).box(1.16, 0.1, 0.05, 0, 2.06, 0.01, 0xf0e8d6, { surface: 'satin' });
  for (const s of [-1, 1]) f.box(0.08, 2.06, 0.05, s * 0.54, 0, 0.01, 0xf0e8d6, { surface: 'satin' });
  for (const s of [-1, 1]) for (const [y, h] of [[0.15, 0.6], [0.9, 0.95]]) f.box(0.36, h, 0.012, s * 0.22, y, 0.03, 0x2b443d, { bevel: 0.005 }).box(0.29, h - 0.07, 0.016, s * 0.22, y + 0.035, 0.032, 0x3c5c52, { surface: 'satin', bevel: 0.006 });
  f.ball(0.034, -0.41, 0.98, 0.08, C.brass, { surface: 'metal' }).box(0.05, 0.2, 0.01, -0.41, 0.88, 0.03, C.brass, { surface: 'metal' }).box(0.22, 0.03, 0.03, -0.38, 1.5, 0.04, C.iron, { surface: 'metal' });
  for (let i = 0; i < 7; i++) f.tube([[-0.46 + i * 0.03, 1.36, 0.045], [-0.445 + i * 0.03, 1.33 - (i % 2) * 0.02, 0.05], [-0.43 + i * 0.03, 1.36, 0.045]], 0.004, C.steel, { surface: 'metal' }, false, 4);
  D.wreath(f.sub(0, 1.62, 0.035), 0.19);
  F.rugRect(kit.at(4.5, 9.35), 1.2, 0.75, [0x4a3a2c, 0x7a6248], false);
  F.rugRect(kit.at(5.3, 8.0), 1.9, 1.35, [0x8c2f33, C.mustard, 0x7a2a2e, 0x8c2f33]);
  L.grandfatherClock(against(kit, 'e', 6.75, 0.17));
  L.coatRack(against(kit, 's', 6.55));
  // Bench with a drawer, boots beneath.
  const b = against(kit, 's', 6.55, 0.2);
  b.box(1.2, 0.05, 0.36, 0, 0.44, 0, C.wood, { surface: 'satin' }).box(1.1, 0.15, 0.3, 0, 0.29, 0, C.dark).solid(1.2, 0.49, 0.36, 0, 0, 0);
  for (const s of [-1, 1]) b.box(0.05, 0.44, 0.32, s * 0.57, 0, 0, C.dark);
  F.drawer(b, 'bench drawer', 0.5, 0.13, 0.28, -0.27, 0.3, 0.155, C.wood, 'entry-bench');
  F.drawer(b, 'bench drawer', 0.5, 0.13, 0.28, 0.27, 0.3, 0.155, C.wood);
  L.shoes(b.sub(-0.48, 0, 0.02), 4);
  // Side table under the tall window, console mirror, plants.
  const s = kit.at(0.32, 8.45, HALF);
  F.table(s, 1.0, 0.72, 0.4, C.wood);
  s.cyl(0.07, 0.05, 0.26, 0, 0.72, 0, 0x7f9dbf, { surface: 'satin' }, 16);
  for (let i = 0; i < 9; i++) s.cyl(0.004, 0.005, 0.42, Math.sin(i * 2.4) * 0.05, 0.92, Math.cos(i * 2.4) * 0.05, C.dark, { rot: [Math.cos(i * 2.4) * 0.35, 0, -Math.sin(i * 2.4) * 0.35] }, 5).ball(0.012, Math.sin(i * 2.4) * 0.2, 1.28 + (i % 3) * 0.04, Math.cos(i * 2.4) * 0.2, C.red, { surface: 'satin' }, 1);
  s.box(0.3, 0.02, 0.2, 0.3, 0.72, 0, C.brass, { surface: 'metal' });
  for (let i = 0; i < 5; i++) s.box(0.12, 0.002, 0.08, 0.3 + (i % 2) * 0.02, 0.74 + i * 0.002, 0, C.white, { rot: [0, i * 0.4, 0], bevel: 0 });
  F.plant(kit.at(0, 0), 0.35, 0, 9.6, 1.9, 3);
  F.plant(kit.at(0, 0), 3.2, 0, 9.65, 1.3, 13);
  F.radiator(against(kit, 's', 2.2, 0.07), 1.0);
  F.picture(against(kit, 'e', 9.0, 0, 1.35), 0.5, 0.62, 'portrait', C.brass);
  F.picture(against(kit, 'e', 7.4, 0, 3.7), 0.9, 1.1, 'portrait', C.brass);
  F.picture(against(kit, 'e', 8.8, 0, 3.8), 0.8, 0.6, 'sea', C.brass);
  F.picture(against(kit, 's', 5.9, 0, 3.6), 0.9, 0.7, 'hills', C.brass);
  // Under the stairs: vacuum, coats, boxes.
  const u = kit.at(0, 0);
  S.clutterBoxes(kit.at(0.4, 6.15), 23, 3);
  S.clutterBoxes(kit.at(0.45, 6.62), 29, 2);
  u.cyl(0.13, 0.15, 0.2, 2.65, 0, 6.15, C.red, { surface: 'satin' }, 16).tube([[2.65, 0.2, 6.15], [2.5, 0.5, 6.2], [2.4, 0.2, 6.35], [2.45, 0.9, 6.1]], 0.02, C.iron, { surface: 'satin' });
  for (let i = 0; i < 4; i++) u.box(0.3, 0.7, 0.05, 1.0 + i * 0.3, 0.9, 5.93, [0x3d4a5a, C.red, 0x6a5a44, C.green][i], { bevel: 0.02 });
  F.spot(kit.at(0, 0), 'stair-hook', 2.15, 1.05, 5.95);
  house.hides.push({ x0: 0.7, x1: 2.9, z0: 5.87, z1: 6.8, y0: 0, y1: 0.5, low: false, name: 'in the cupboard under the stairs', ready: () => house.door('stair-cupboard').angle < 0.35 });
  D.pineGarland(kit.at(0, 0), [[1.3, 3.78, 6.95], [2.2, 3.0, 6.97], [3.1, 2.36, 6.95], [4.0, 1.6, 6.97], [4.95, 0.98, 6.95]], 77);

  dressWindows(kit, { 'entry-west': { short: 0x7b3a3a, width: 0.26 }, 'entry-south': { drapes: 0x7b3a3a } });
  skySpill(kit, 'entry-west-high', 3.4, 8);
  skySpill(kit, 'entry-south', 1.6, 5);
  const plug = against(kit, 'e', 8.75, 0, 0.3);
  plug.box(0.06, 0.08, 0.03, 0, 0, 0.015, 0xffdca0, { surface: 'glow', boost: 1.2, bevel: 0.01 });
  kit.at(0, 0).light(7.2, 0.42, 8.75, 0xffb765, 0.8, 4.4);
  switchOn(kit, 'n', 6.2, F.ceilingLamp(kit, 4.6, 8.3, 26, 11, 'chandelier', 2.1));
}

export function furnishDownstairs(_house: House, kit: (id: RoomId) => Kit) {
  living(kit('living'));
  dining(kit('dining'));
  kitchen(kit('kitchen'));
  passage(kit('passage'));
  laundry(kit('laundry'));
  study(kit('study'));
  entry(kit('entry'));
}
