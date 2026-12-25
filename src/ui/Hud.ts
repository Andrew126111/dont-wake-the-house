import type { Session } from '../core/Session';

const CONTROLS: [string, string][] = [
  ['W A S D', 'Move'],
  ['Mouse', 'Look'],
  ['Shift', 'Tiptoe'],
  ['Ctrl or C', 'Crouch'],
  ['Q and R', 'Lean'],
  ['F', 'Flashlight'],
  ['E', 'Interact'],
  ['Hold E', 'Swing doors with the mouse'],
  ['Click', 'Throw what you are carrying'],
];
const BARS = 14;

const div = (cls: string, parent: HTMLElement) => {
  const d = document.createElement('div');
  d.className = cls;
  parent.append(d);
  return d;
};

/** Everything drawn over the game while playing: prompts, noise meter, battery, pockets and notes. */
export class Hud {
  private card = document.createElement('button');
  private play: HTMLElement;
  private black: HTMLElement;
  private battery: HTMLElement;
  private fill = document.createElement('i');
  private prompt: HTMLElement;
  private dot: HTMLElement;
  private meter: HTMLElement;
  private bars: HTMLElement[] = [];
  private cover: HTMLElement;
  private hidden: HTMLElement;
  private pockets: HTMLElement;
  private noteBox: HTMLElement;
  private shownFor = 0;
  private noteLeft = 0;
  private notes: string[] = [];
  private peak = 0;

  constructor(root: HTMLElement, onPlay: () => void) {
    this.play = div('play', root);
    this.black = div('black', root);
    this.dot = div('dot', this.play);
    this.prompt = div('prompt', this.play);
    this.noteBox = div('note', this.play);
    this.noteBox.setAttribute('role', 'status');
    this.meter = div('meter', this.play);
    this.meter.setAttribute('role', 'meter');
    this.meter.setAttribute('aria-label', 'Your noise');
    this.meter.setAttribute('aria-valuemin', '0');
    this.meter.setAttribute('aria-valuemax', '100');
    this.meter.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9.5a5 5 0 0 1 10 0c0 4-3.6 4.4-3.6 7.6a2.9 2.9 0 0 1-5.4 1.4M9.8 9.6a2.3 2.3 0 0 1 4.5 0c0 1.7-1.9 1.9-1.9 3.4"/></svg>';
    const row = div('bars', this.meter);
    for (let i = 0; i < BARS; i++) {
      const b = document.createElement('i');
      b.style.height = `${5 + i * 1.25}px`;
      row.append(b);
      this.bars.push(b);
    }
    this.cover = div('cover', this.play);
    this.hidden = div('hidden-tag', this.play);
    this.battery = div('battery', this.play);
    this.battery.setAttribute('role', 'img');
    this.battery.append(this.fill);
    this.pockets = div('pockets', this.play);
    this.card.className = 'card';
    root.append(this.card);
    this.card.addEventListener('click', onPlay);
    this.showCard('title');
  }

  showCard(kind: 'title' | 'paused' | 'caught', who = '') {
    const keys = CONTROLS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    this.card.innerHTML = `
      <span class="time">${{ title: '2:00 am, Christmas morning', paused: 'Holding your breath', caught: `${who} found you` }[kind]}</span>
      <span class="title">${{ title: 'Don’t Wake the House', paused: 'Paused', caught: 'Back to bed' }[kind]}</span>
      <dl>${keys}</dl>
      <span class="go">${{ title: 'Click to get out of bed', paused: 'Click to keep going', caught: 'Click to try again' }[kind]}</span>`;
    this.card.classList.remove('hidden');
    this.play.classList.remove('visible');
  }

  hideCard() {
    this.card.classList.add('hidden');
    this.card.blur();
    this.play.classList.add('visible');
  }

  /** Queue a short message. */
  note(text: string) {
    if (this.notes.includes(text) || this.noteBox.textContent === text) return;
    this.notes.push(text);
    if (this.noteLeft > 1.2) this.noteLeft = 1.2;
  }

  private text(el: HTMLElement, html: string) {
    if (el.dataset.html === html) return;
    el.dataset.html = html;
    if (html) el.innerHTML = html;
    el.classList.toggle('visible', !!html);
  }

  update(dt: number, s: Session) {
    const { flashlight: f, noise } = s;
    const text = s.hiding.closet ? 'Climb out' : s.player.gliding ? '' : (s.interaction.focus?.prompt() ?? '');
    this.text(this.prompt, text && `<kbd>E</kbd> ${text}`);
    this.dot.classList.toggle('active', !!text);

    this.noteLeft -= dt;
    if (this.noteLeft <= 0) {
      const next = this.notes.shift() ?? '';
      this.text(this.noteBox, next);
      this.noteLeft = next ? 2.6 + next.length * 0.045 : 0;
    }

    this.black.style.opacity = String(s.black);

    // The tallest recent bar lingers so quick sounds can be read.
    this.peak = Math.max(noise.level, this.peak - dt * 0.35);
    const lit = Math.ceil(noise.level * BARS - 0.15), top = Math.ceil(this.peak * BARS - 0.15) - 1;
    this.bars.forEach((b, i) => { b.className = i < lit ? (i > 9 ? 'loud' : i > 5 ? 'mid' : 'on') : i === top ? 'peak' : ''; });
    this.meter.setAttribute('aria-valuenow', String(Math.round(noise.level * 100)));
    this.meter.classList.toggle('covered', noise.cover > 0.1);
    this.text(this.cover, noise.cover > 0.1 ? noise.coverName : '');
    this.text(this.hidden, s.hiding.hidden ? `Hidden ${s.hiding.hidden.startsWith('in ') || s.hiding.hidden.startsWith('un') || s.hiding.hidden.startsWith('be') ? '' : 'in '}${s.hiding.hidden}` : '');

    this.shownFor = f.on ? 1.5 : Math.max(0, this.shownFor - dt);
    this.battery.classList.toggle('visible', this.shownFor > 0);
    this.battery.classList.toggle('low', f.battery < 0.15);
    this.fill.style.transform = `scaleX(${f.battery.toFixed(3)})`;
    this.battery.setAttribute('aria-label', `Flashlight battery ${Math.round(f.battery * 100)}%`);
    this.text(this.pockets, s.items.list().map((i) => `<span>${i.text}</span>`).join(''));
  }
}
