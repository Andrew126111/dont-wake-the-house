import type { Settings, SettingValues } from './Settings';

const CONTROLS: [string, string][] = [
  ['W A S D', 'Move'], ['Mouse', 'Look'], ['Shift', 'Tiptoe'], ['Ctrl or C', 'Crouch'], ['Q and R', 'Lean'],
  ['F', 'Flashlight'], ['E', 'Interact'], ['Hold E', 'Swing doors with the mouse'], ['Click', 'Throw what you are carrying'], ['Esc or P', 'Pause'],
];
type Slider = 'sensitivity' | 'volume' | 'brightness';
type Toggle = 'subtitles' | 'headBob' | 'grain' | 'scares';
const SLIDERS: [Slider, string, number, number][] = [['sensitivity', 'Mouse sensitivity', 0.3, 2.5], ['volume', 'Volume', 0, 1], ['brightness', 'Brightness', 0.6, 1.8]];
const TOGGLES: [Toggle, string][] = [['subtitles', 'Subtitles'], ['headBob', 'Head bob'], ['grain', 'Film grain'], ['scares', 'Jump scares']];

export type EndKind = 'caught' | 'late' | 'home' | 'secret';
export interface Report {
  kind: EndKind;
  who: string;
  clock: string;
  played: number;
  noises: number;
  closeCalls: number;
  secrets: { found: boolean; name: string; hint: string }[];
}
const ENDINGS: Record<EndKind, [string, (r: Report) => string, string]> = {
  caught: ['Back to bed', (r) => `${r.who} found you at ${r.clock}.`, 'You are carried upstairs. The door is left open a crack, and somebody listens outside it for a long time.'],
  late: ['Too late', () => 'Six o’clock.', 'An alarm clock rings. Feet hit the floor all over the house, and your bed is empty.'],
  home: ['Nobody woke', (r) => `Back in bed at ${r.clock}.`, 'You pull the quilt up to your nose. In the morning you will have to act surprised.'],
  secret: ['Our secret', (r) => `Back in bed at ${r.clock}.`, 'You found every trace of him. As your eyes close, something heavy and careful crosses the roof, and a voice outside the window says your name, very kindly.'],
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/** Title, pause, settings and end screens. */
export class Menu {
  private root = el('section', 'card');
  private body = el('div', 'card-body');
  onPlay: () => void = () => {};
  onRestart: () => void = () => {};
  onTitle: () => void = () => {};
  private back: () => void = () => {};

  constructor(parent: HTMLElement, private settings: Settings) {
    this.root.append(this.body);
    parent.append(this.root);
  }

  get open() {
    return !this.root.classList.contains('hidden');
  }
  hide() {
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur();
  }

  private show(kind: string, ...children: HTMLElement[]) {
    this.root.dataset.kind = kind;
    this.body.replaceChildren(...children);
    this.root.classList.remove('hidden');
  }
  private button(text: string, go: () => void, main = false) {
    const b = el('button', main ? 'main' : '', text);
    b.type = 'button';
    b.addEventListener('click', go);
    return b;
  }
  private actions(...b: HTMLElement[]) {
    const nav = el('nav', 'actions');
    nav.append(...b);
    return nav;
  }
  private controls() {
    const dl = el('dl', 'controls');
    for (const [k, v] of CONTROLS) dl.append(el('dt', '', k), el('dd', '', v));
    return dl;
  }

  title() {
    this.back = () => this.title();
    this.show('title', el('p', 'time', '2:00 am, Christmas morning'), el('h1', '', 'Don’t Wake the House'), this.controls(), this.actions(this.button('Get out of bed', () => this.onPlay(), true), this.button('Settings', () => this.options())));
  }

  paused() {
    this.back = () => this.paused();
    this.show('paused', el('p', 'time', 'Holding your breath'), el('h1', '', 'Paused'), this.controls(),
      this.actions(this.button('Keep going', () => this.onPlay(), true), this.button('Settings', () => this.options()), this.button('Start the night over', () => this.onRestart())));
  }

  options() {
    const form = el('div', 'settings');
    for (const [key, label, min, max] of SLIDERS) {
      const l = el('label', 'slider'), i = el('input'), out = el('output');
      const show = () => { out.textContent = `${Math.round(this.settings.values[key] * 100)}%`; };
      Object.assign(i, { type: 'range', min: String(min), max: String(max), step: '0.05', value: String(this.settings.values[key]) });
      i.addEventListener('input', () => { this.settings.set(key, Number(i.value)); show(); });
      show();
      l.append(el('span', '', label), i, out);
      form.append(l);
    }
    for (const [key, label] of TOGGLES) {
      const l = el('label', 'toggle'), i = el('input');
      i.type = 'checkbox';
      i.checked = this.settings.values[key];
      i.addEventListener('change', () => this.settings.set(key as keyof SettingValues, i.checked));
      l.append(i, el('span', '', label));
      form.append(l);
    }
    this.show('settings', el('h1', '', 'Settings'), form, this.actions(this.button('Back', () => this.back(), true)));
  }

  ended(r: Report) {
    const [title, lead, story] = ENDINGS[r.kind], found = r.secrets.filter((s) => s.found).length;
    const mins = Math.floor(r.played / 60), secs = Math.floor(r.played % 60);
    const stats = el('dl', 'stats');
    for (const [k, v] of [['Time awake', `${mins}:${String(secs).padStart(2, '0')}`], ['Noises made', String(r.noises)], ['Close calls', String(r.closeCalls)], ['Secrets found', `${found} of ${r.secrets.length}`]]) stats.append(el('dt', '', k), el('dd', '', v));
    const list = el('ul', 'secrets');
    for (const s of r.secrets) list.append(el('li', s.found ? 'found' : '', s.found ? s.name : s.hint));
    this.back = () => this.ended(r);
    this.show(`end ${r.kind}`, el('p', 'time', lead(r)), el('h1', '', title), el('p', 'story', story), stats, list,
      this.actions(this.button(r.kind === 'home' || r.kind === 'secret' ? 'Play another night' : 'Try again', () => this.onPlay(), true), this.button('Settings', () => this.options()), this.button('Title screen', () => this.onTitle())));
  }
}
