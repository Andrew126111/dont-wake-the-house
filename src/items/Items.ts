import * as THREE from 'three';
import { CONFIG } from '../config';
import { C } from '../house/furniture/common';
import type { House, ItemSpot } from '../house/House';
import { Kit } from '../house/Kit';
import { StaticBatch } from '../house/StaticBatch';

export type ItemKind = 'treat' | 'battery' | 'oil' | 'key' | 'socks' | 'cookie' | 'scissors';
const HALF = Math.PI / 2;

const INFO: Record<ItemKind, { name: string; many?: string; take: string; note: string }> = {
  treat: { name: 'Dog treat', many: 'Dog treats', take: 'Take the dog treat', note: 'A dog treat. Biscuit will forgive a lot for one of these.' },
  battery: { name: 'Battery', many: 'Batteries', take: 'Take the battery', note: 'A spare battery. It goes in when the flashlight runs out.' },
  oil: { name: 'Oil can', take: 'Take the oil can', note: 'Oil. Press E on a squeaky hinge to quiet it.' },
  key: { name: 'Study key', take: 'Take the brass key', note: 'A brass key. It must be for the study.' },
  socks: { name: 'Wool socks', take: 'Put on the wool socks', note: 'Wool socks on. Your steps are quieter now.' },
  scissors: { name: 'Scissors', take: 'Take the scissors', note: 'Round-nosed scissors. Mom’s good ones. Do not run.' },
  cookie: { name: 'Cookie', many: 'Cookies', take: 'Take a cookie', note: 'A gingerbread cookie. Ellie would do anything for one.' },
};

/** Where Dad might have left the scissors, as Mom would put it. */
export const SCISSORS: Record<string, string> = {
  'kitchen-drawer': 'the CUTLERY drawer, in the KITCHEN',
  'dining-cabinet': 'the china cabinet, in the DINING ROOM',
  'passage-a': 'the drawer in the back PASSAGE',
  tools: 'the tool cupboard, in the LAUNDRY',
  'entry-bench': 'the shoe bench, by the FRONT DOOR',
  linen: 'the linen cupboard, UPSTAIRS',
  'bath-vanity': 'the BATHROOM, upstairs',
};

const MODELS: Record<ItemKind, (k: Kit) => void> = {
  scissors: (k) => {
    for (const s of [-1, 1]) k.box(0.012, 0.004, 0.085, s * 0.004, 0.004 + (s > 0 ? 0.004 : 0), 0.045, C.steel, { surface: 'metal', rot: [0, s * 0.07, 0], bevel: 0.001 }).part(new THREE.TorusGeometry(0.019, 0.0055, 7, 16), [s * 0.021, 0.008, -0.034], 0xb23a3c, { surface: 'satin', rot: [HALF, 0, 0], scale: [0.85, 1.25, 1] });
    k.cyl(0.005, 0.005, 0.012, 0, 0.002, 0.006, C.brass, { surface: 'metal' }, 10);
  },
  treat: (k) => { k.box(0.07, 0.022, 0.028, 0, 0, 0, 0xb9773f, { bevel: 0.008 }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.ball(0.019, x * 0.038, 0.011, z * 0.012, 0xb9773f, { scale: [1, 0.62, 1] }, 1); },
  battery: (k) => { k.cyl(0.013, 0.013, 0.055, 0, 0.013, -0.028, 0xd6a445, { surface: 'metal', rot: [HALF, 0, 0] }, 14).cyl(0.0132, 0.0132, 0.036, 0, 0.013, -0.028, 0x23262d, { surface: 'satin', rot: [HALF, 0, 0] }, 14).cyl(0.005, 0.005, 0.006, 0, 0.013, 0.027, C.steel, { surface: 'metal', rot: [HALF, 0, 0] }, 8); },
  oil: (k) => { k.cyl(0.036, 0.04, 0.05, 0, 0, 0, C.red, { surface: 'metal' }, 18).cyl(0.012, 0.036, 0.03, 0, 0.05, 0, C.red, { surface: 'metal' }, 18).tube([[0, 0.078, 0], [0.015, 0.11, 0], [0.06, 0.14, 0]], 0.004, C.steel, { surface: 'metal' }); },
  key: (k) => { k.part(new THREE.TorusGeometry(0.017, 0.0042, 6, 18), [0, 0.005, -0.03], C.brass, { surface: 'metal', rot: [HALF, 0, 0] }).box(0.007, 0.006, 0.06, 0, 0.002, 0.016, C.brass, { surface: 'metal', bevel: 0.002 }).box(0.018, 0.005, 0.007, 0.01, 0.002, 0.04, C.brass, { surface: 'metal', bevel: 0 }).box(0.013, 0.005, 0.007, 0.008, 0.002, 0.027, C.brass, { surface: 'metal', bevel: 0 }).box(0.03, 0.002, 0.045, -0.02, 0, -0.07, C.cream, { rot: [0, 0.6, 0], bevel: 0 }); },
  socks: (k) => { for (const s of [-1, 1]) { k.box(0.05, 0.028, 0.11, s * 0.032, 0.004 + (s > 0 ? 0.006 : 0), 0, C.mustard, { bevel: 0.013, rot: [0, s * 0.12, 0] }).box(0.054, 0.032, 0.028, s * 0.032 - s * 0.005, 0.003 + (s > 0 ? 0.006 : 0), -0.05, C.red, { bevel: 0.012, rot: [0, s * 0.12, 0] }).box(0.052, 0.03, 0.02, s * 0.036, 0.003 + (s > 0 ? 0.006 : 0), 0.052, C.red, { bevel: 0.01, rot: [0, s * 0.12, 0] }); } },
  cookie: (k) => { k.cyl(0.035, 0.037, 0.011, 0, 0, 0, 0xa9683a, {}, 16); for (let i = 0; i < 6; i++) k.ball(0.0045, Math.cos(i) * 0.02, 0.011, Math.sin(i * 1.7) * 0.02, [C.red, C.pine, C.white][i % 3], {}, 1); },
};

/** Where each thing might be this time, and how many there are. */
const HIDDEN: { kind: ItemKind; n: number; spots: string[] }[] = [
  { kind: 'scissors', n: 1, spots: Object.keys(SCISSORS) },
  { kind: 'socks', n: 1, spots: ['kid-dresser', 'dryer', 'linen'] },
  { kind: 'oil', n: 1, spots: ['tools', 'kitchen-sink', 'bath-vanity'] },
  { kind: 'key', n: 1, spots: ['dad-nightstand', 'stair-hook', 'passage-b', 'parents-dresser'] },
  { kind: 'treat', n: 3, spots: ['pantry', 'kitchen-a', 'entry-bench', 'living-cabinet', 'sibling-nightstand'] },
  { kind: 'battery', n: 3, spots: ['kid-desk', 'hall-console', 'kitchen-drawer', 'dining-sideboard', 'passage-a'] },
];

/** What the kid is carrying in pyjama pockets, and the things still waiting in drawers. */
export class Items {
  readonly bag: Record<ItemKind, number> = { treat: 0, battery: 0, oil: 0, key: 0, socks: 0, cookie: 0, scissors: 0 };
  readonly placed: { kind: ItemKind; spot: string }[] = [];
  onTake: (kind: ItemKind, note: string, pos: THREE.Vector3) => void = () => {};
  /** Quiet clatter from the cookie jar. */
  onJar: (pos: THREE.Vector3) => void = () => {};

  constructor(private house: House) {
    const free = new Map(house.spots.map((s) => [s.id, s]));
    for (const { kind, n, spots } of HIDDEN) {
      const options = spots.filter((s) => free.has(s));
      for (let i = 0; i < n && options.length; i++) {
        const id = options.splice(Math.floor(house.rnd() * options.length), 1)[0];
        this.place(kind, free.get(id)!);
        free.delete(id);
        this.placed.push({ kind, spot: id });
      }
    }
    const jar = house.marks.get('cookie-jar');
    if (jar)
      house.interactables.push({
        pos: jar, radius: 0.1,
        prompt: () => (this.bag.cookie < 2 ? INFO.cookie.take : null),
        use: () => { this.onJar(jar); this.give('cookie', jar); },
      });
  }

  /** Built from the room's own materials so it catches the same lamps. */
  static model(house: House, parent: THREE.Object3D, build: (k: Kit) => void) {
    let o: THREE.Object3D | null = parent;
    const rooms = [...house.rooms.values()];
    let room = rooms[0];
    while (o) { const r = rooms.find((x) => x.group === o); if (r) { room = r; break; } o = o.parent; }
    const batch = new StaticBatch();
    build(new Kit(room, batch, false));
    const g = batch.build(room.surfaces, false);
    parent.add(g);
    return g;
  }

  private place(kind: ItemKind, spot: ItemSpot) {
    const g = Items.model(this.house, spot.parent, MODELS[kind]);
    if (!spot.fixture) g.position.set(0, 0, 0);
    const pos = spot.pos.clone();
    this.house.interactables.push({
      get pos() { return g.getWorldPosition(pos); },
      radius: 0.09,
      priority: 0.12,
      prompt: () => (g.visible && (!spot.fixture || spot.fixture.t > 0.45) ? INFO[kind].take : null),
      use: () => { g.visible = false; this.give(kind, g.getWorldPosition(pos)); },
    });
  }

  give(kind: ItemKind, pos: THREE.Vector3) {
    this.bag[kind] += kind === 'oil' ? CONFIG.items.oilUses : 1;
    this.onTake(kind, INFO[kind].note, pos);
  }

  /** Uses one up. False if there are none. */
  spend(kind: ItemKind) {
    if (!this.bag[kind]) return false;
    this.bag[kind]--;
    return true;
  }

  /** For the display: only what is carried. */
  list() {
    return (Object.keys(this.bag) as ItemKind[]).filter((k) => this.bag[k] > 0).map((kind) => {
      const n = this.bag[kind], i = INFO[kind];
      return { kind, text: kind === 'oil' ? `Oil can (${n} left)` : n > 1 && i.many ? `${n} ${i.many.toLowerCase()}` : i.name };
    });
  }
}
