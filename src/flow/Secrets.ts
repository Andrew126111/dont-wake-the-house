import * as THREE from 'three';
import type { House } from '../house/House';
import type { Kit } from '../house/Kit';
import { Items } from '../items/Items';

export type SecretId = 'advent' | 'bell' | 'list' | 'carrot' | 'photo' | 'visitor';
interface Info { name: string; hint: string; text: string }
const INFO: Record<SecretId, Info> = {
  advent: { name: 'Door twenty-five', hint: 'Something to open in your own room', text: 'Behind door twenty-five there is no chocolate. Only a note in curly writing: “See you tonight.”' },
  bell: { name: 'A sleigh bell', hint: 'Something small near the fire', text: 'A sleigh bell on the hearth. It is still warm.' },
  photo: { name: 'The old photograph', hint: 'Something in Mom and Dad’s room', text: 'Mom, small, beside this same tree. Someone very tall is waving from the doorway behind her.' },
  carrot: { name: 'A bitten carrot', hint: 'Something dropped in the laundry room', text: 'A carrot with one huge bite out of it. No person has teeth that wide.' },
  list: { name: 'The list', hint: 'Something behind a locked door', text: 'A list as long as your arm, and not in Dad’s handwriting. Beside your name is a tick, and then a question mark.' },
  visitor: { name: 'The visitor', hint: 'Someone who was there all along', text: '' },
};
const HALF = Math.PI / 2;

/** Six small signs that somebody else is in the house. Finding them all changes the ending. */
export class Secrets {
  readonly found = new Set<SecretId>();
  onFind: (id: SecretId, text: string, count: number, total: number) => void = () => {};

  constructor(private house: House) {
    const at = (id: string) => house.marks.get(id)!;
    this.place('advent', 'Open door twenty-five', at('advent'), 'kid', (k) => {
      k.box(0.03, 0.034, 0.003, 0, -0.017, 0, 0xd6a445, { surface: 'metal', bevel: 0.001 }).ball(0.004, 0.009, 0, 0.004, 0xb5303a, { surface: 'satin' }, 1);
    }, Math.PI, (o, t) => { o.rotation.y = Math.PI - t * 2.1; o.position.x = at('advent').x + t * 0.012; });
    this.place('bell', 'Pick up the sleigh bell', at('hearth').clone().add(new THREE.Vector3(0.28, 0.035, -0.62)), 'living', (k) => {
      k.ball(0.036, 0, 0, 0, 0xe0b04a, { surface: 'metal' }, 3).box(0.05, 0.006, 0.006, 0, -0.02, 0.028, 0x15120f, { bevel: 0 }).part(new THREE.TorusGeometry(0.014, 0.004, 6, 12), [0, 0.042, 0], 0xe0b04a, { surface: 'metal' }).box(0.16, 0.006, 0.028, 0.05, -0.034, -0.045, 0x8c2f33, { rot: [0, 0.4, 0], bevel: 0.002 });
    }, 0.5, (o, t) => { o.position.y += t > 0 ? 0.004 : 0; o.scale.setScalar(1 - t); });
    this.place('list', 'Read the long list', at('list'), 'study', (k) => {
      k.box(0.17, 0.002, 0.42, 0, 0, 0.04, 0xf0e4c4, { bevel: 0, rot: [0.03, 0, 0] }).cyl(0.018, 0.018, 0.19, -0.095, 0.014, -0.18, 0xe6d6ae, { rot: [0, 0, HALF] }, 12).cyl(0.012, 0.012, 0.18, -0.09, 0.012, 0.25, 0xe6d6ae, { rot: [0, 0, HALF] }, 12);
      for (let i = 0; i < 13; i++) k.box(0.09 + ((i * 37) % 5) * 0.008, 0.001, 0.005, -0.012, 0.0045, -0.13 + i * 0.027, i === 7 ? 0xb5303a : 0x3a3f55, { bevel: 0 });
      k.box(0.05, 0.003, 0.02, 0.06, 0.006, 0.055, 0xb5303a, { bevel: 0 });
    }, 0.12, (o, t) => { o.rotation.z = Math.sin(t * Math.PI) * 0.1; });
    this.place('carrot', 'Look at the carrot', at('carrot').clone().setY(0.025), 'laundry', (k) => {
      k.part(new THREE.CylinderGeometry(0.022, 0.012, 0.1, 9), [0, 0, 0], 0xe07b2c, { rot: [HALF, 0, 0.5] });
      for (let i = 0; i < 4; i++) k.ball(0.013, 0.028 + (i % 2) * 0.012, 0.004, 0.044 - i * 0.009, 0xf0a860, {}, 1);
      for (let i = 0; i < 6; i++) k.box(0.005, 0.005, 0.09, -0.024 + i * 0.002, 0.008, -0.08, 0x3f7a4a, { rot: [0.2 * Math.sin(i), 0.5 + (i - 3) * 0.12, 0], bevel: 0 });
      for (let i = 0; i < 9; i++) k.ball(0.012 + (i % 3) * 0.006, Math.sin(i * 2.4) * 0.1, -0.018, Math.cos(i * 2.4) * 0.12, 0xdfe9f5, { scale: [1, 0.35, 1] }, 1);
    }, 0.7, (o, t) => { o.rotation.y = 0.7 + Math.sin(t * Math.PI) * 0.5; });
    this.place('photo', 'Look at the photograph', at('photo'), 'parents', (k) => {
      const tilt = { rot: [-0.18, 0, 0] as [number, number, number], bevel: 0.002 };
      k.box(0.19, 0.15, 0.014, 0, -0.08, 0, 0xc9a04e, { ...tilt, surface: 'metal' }).box(0.155, 0.115, 0.004, 0, -0.063, 0.008, 0xcdb890, tilt);
      k.box(0.05, 0.085, 0.003, 0.042, -0.053, 0.012, 0x4b3a2b, tilt).box(0.019, 0.066, 0.003, 0.043, -0.051, 0.0145, 0x15100c, tilt).ball(0.009, 0.043, 0.02, 0.003, 0x15100c, { scale: [1, 1, 0.3] }, 1);
      k.part(new THREE.ConeGeometry(0.026, 0.07, 6), [-0.044, -0.018, 0.012], 0x3b5a41, tilt).ball(0.008, -0.008, -0.022, 0.012, 0xd9b08f, { scale: [1, 1, 0.4] }, 1).box(0.017, 0.028, 0.003, -0.008, -0.056, 0.016, 0xa8484a, tilt);
    }, -HALF, (o, t) => { o.position.y += 0; o.rotation.z = Math.sin(t * Math.PI) * 0.06; });
  }

  private place(id: SecretId, prompt: string, pos: THREE.Vector3, room: Parameters<House['rooms']['get']>[0], build: (k: Kit) => void, yaw: number, move: (o: THREE.Object3D, t: number) => void) {
    const o = Items.model(this.house, this.house.rooms.get(room)!.group, build);
    o.position.copy(pos);
    o.rotation.y = yaw;
    let t = -1;
    this.house.updaters.push((_, dt) => {
      if (t < 0 || t >= 1) return;
      t = Math.min(1, t + dt / 0.8);
      move(o, t);
    });
    this.house.interactables.push({ pos: pos.clone(), radius: 0.09, priority: 0.12, prompt: () => (this.found.has(id) ? null : prompt), use: () => { t = 0; this.find(id); } });
  }

  find(id: SecretId) {
    if (this.found.has(id)) return;
    this.found.add(id);
    this.onFind(id, INFO[id].text, this.found.size, Object.keys(INFO).length);
  }
  get all() {
    return this.found.size === Object.keys(INFO).length;
  }
  report() {
    return (Object.keys(INFO) as SecretId[]).map((id) => ({ found: this.found.has(id), name: INFO[id].name, hint: INFO[id].hint }));
  }
}
