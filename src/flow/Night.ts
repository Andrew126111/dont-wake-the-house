import * as THREE from 'three';
import type { Household } from '../ai/Household';
import type { AudioEngine } from '../audio/AudioEngine';
import { CONFIG } from '../config';
import type { House } from '../house/House';
import { UP } from '../house/layout';
import type { Items } from '../items/Items';
import type { Flashlight } from '../player/Flashlight';
import type { Player } from '../player/Player';
import type { Presents } from './Presents';
import type { Secrets } from './Secrets';

export type Stage = 'sneak' | 'find' | 'cut' | 'snip' | 'peel' | 'back' | 'bed';
const GOALS: Record<Stage, string> = {
  sneak: 'Creep down to the Christmas tree',
  find: 'Shake the presents. Which one is yours?',
  cut: 'The ribbon is knotted tight. Look at it closely.',
  snip: 'Take the scissors to your present',
  peel: 'Peel the tape. Slowly.',
  back: 'Get back to bed before six',
  bed: '',
};

/** One objective at a time, and a few quiet hints for the first few minutes. */
export class Night {
  stage: Stage = 'sneak';
  /** Where Mom’s note says the scissors are. */
  private where = '';
  /** Shown until the player has done what it says. */
  hint = '';
  private t = 0;
  private tiptoed = 0;
  private hints: { text: string; when: () => boolean; done: () => boolean; seen: number }[];
  private warned = 0;
  onBed: () => void = () => {};
  onLate: () => void = () => {};
  onNote: (t: string) => void = () => {};
  onStage: (s: Stage) => void = () => {};

  constructor(private house: House, private player: Player, family: Household, private flashlight: Flashlight, presents: Presents, private secrets: Secrets, private audio: AudioEngine, private items: Items) {
    const kidDoor = house.door('kid-hall'), lit = { used: false }, near = (p: THREE.Vector3, d: number) => p.distanceTo(player.camera.position) < d;
    this.hints = [
      { text: '<kbd>Shift</kbd> to tiptoe. The meter in the corner shows how loud you are.', when: () => this.t > 2.5, done: () => this.tiptoed > 1.6 },
      { text: 'Point at the door handle, hold <kbd>E</kbd>, and move the mouse slowly.', when: () => this.tiptoed > 1.6 && near(kidDoor.handle(), 1.9), done: () => kidDoor.angle > 0.7 },
      { text: 'Pale, crooked boards creak. Step around them.', when: () => player.pos.z > 4.3 && player.pos.y > 2.5, done: () => player.pos.y < 2.7 },
      { text: '<kbd>F</kbd> for your flashlight. Other people can see it too.', when: () => { lit.used ||= flashlight.on; return player.pos.y < 0.5 && !lit.used; }, done: () => (lit.used ||= flashlight.on) },
      { text: 'Someone is awake. Get out of sight: under a bed, behind a curtain, in a wardrobe.', when: () => family.parents.some((p) => p.upright && p.fsm.current !== 'returning'), done: () => !family.parents.some((p) => p.awake && p.fsm.current !== 'returning') },
    ].map((h) => ({ ...h, seen: 0 }));
    presents.onFound = () => this.go(items.bag.scissors ? 'snip' : 'cut');
    presents.onKnot = (where) => {
      this.where = where;
      this.onNote(`A yellow note in Mom’s writing: “Put the scissors BACK this time. They live in ${where}.”`);
    };
    presents.onCut = () => this.go('peel');
    presents.onOpen = () => {
      this.onNote('A snow globe. Inside is a tiny house. It is your house, and there is a light on in your window.');
      this.go('back');
    };
    const bed = house.marks.get('bed')!;
    house.interactables.push({ pos: bed.clone(), radius: 0.4, reach: 1.7, prompt: () => (this.stage === 'back' ? 'Climb into bed' : null), use: () => this.climbIn() });
  }

  get goal() {
    return this.stage === 'cut' && this.where ? `Find the scissors. The note says: ${this.where}` : GOALS[this.stage];
  }

  private go(s: Stage) {
    if (this.stage === s) return;
    this.stage = s;
    this.audio.play('chimes', { gain: 0.25 });
    this.onStage(s);
  }

  private climbIn() {
    const p = this.player, side = new THREE.Vector3(2.45, UP, 1.0), pillow = new THREE.Vector3(3.1, UP + 0.4, 0.55);
    this.stage = 'bed';
    this.audio.play('step-carpet', { gain: 0.5, rate: 0.6 });
    this.flashlight.on = false;
    p.glideTo([side, pillow], 2.2, Math.PI, () => { p.perch = { yaw: Math.PI, range: 0.5, eye: 0.52 }; });
    this.onBed();
  }

  update(dt: number, minutes: number) {
    this.t += dt;
    const { player, house } = this, { x, y, z } = player.pos;
    if (player.stance === 'tiptoe' && player.moveAmount > 0.2) this.tiptoed += dt;
    if (this.stage === 'sneak' && y < 0.5 && house.roomAt(x, y, z) === 'living') this.go('find');
    if (this.stage === 'cut' && this.items.bag.scissors) this.go('snip');

    // One hint at a time, never for more than twenty seconds.
    this.hint = '';
    for (const h of this.hints) {
      if (h.seen < 0) continue;
      if (h.done()) { if (h.seen > 0) h.seen = -1; continue; }
      if (!h.when() && h.seen === 0) continue;
      h.seen += dt;
      if (h.seen > 20) h.seen = -1;
      this.hint = h.text;
      break;
    }

    const left = CONFIG.clock.end - minutes;
    for (const [i, m, text] of [[1, 60, 'Five o’clock. One hour until everybody is up.'], [2, 20, 'Twenty minutes to six. Hurry.'], [3, 6, 'It is almost six!']] as const)
      if (this.warned < i && left <= m) { this.warned = i; this.onNote(text); }
    if (left <= 0 && this.stage !== 'bed') this.onLate();
  }

  /** Everything found: the night ends differently. */
  get ending() {
    return this.secrets.all ? 'secret' as const : 'home' as const;
  }
}
