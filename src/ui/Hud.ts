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
];

/** Start and pause card, prompts and the battery gauge. */
export class Hud {
  private card = document.createElement('button');
  private battery = document.createElement('div');
  private fill = document.createElement('i');
  private shownFor = 0;
  private prompt = document.createElement('div');
  private dot = document.createElement('div');

  constructor(root: HTMLElement, onPlay: () => void) {
    this.card.className = 'card';
    this.battery.className = 'battery';
    this.battery.setAttribute('role', 'img');
    this.battery.append(this.fill);
    this.prompt.className = 'prompt';
    this.dot.className = 'dot';
    root.append(this.dot, this.prompt, this.battery, this.card);
    this.card.addEventListener('click', onPlay);
    this.showCard('title');
  }

  showCard(kind: 'title' | 'paused') {
    const keys = CONTROLS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    this.card.innerHTML = `
      <span class="time">${kind === 'title' ? '2:00 am, Christmas morning' : 'Holding your breath'}</span>
      <span class="title">${kind === 'title' ? 'Don’t Wake the House' : 'Paused'}</span>
      <dl>${keys}</dl>
      <span class="go">${kind === 'title' ? 'Click to get out of bed' : 'Click to keep going'}</span>`;
    this.card.classList.remove('hidden');
  }

  hideCard() {
    this.card.classList.add('hidden');
    this.card.blur();
  }

  update(dt: number, s: Session) {
    const f = s.flashlight;
    const text = s.interaction.focus?.prompt() ?? '';
    if (this.prompt.dataset.text !== text) {
      this.prompt.dataset.text = text;
      this.prompt.innerHTML = text ? `<kbd>E</kbd> ${text}` : '';
    }
    this.prompt.classList.toggle('visible', !!text);
    this.dot.classList.toggle('active', !!text);
    this.shownFor = f.on ? 1.5 : Math.max(0, this.shownFor - dt);
    this.battery.classList.toggle('visible', this.shownFor > 0);
    this.battery.classList.toggle('low', f.battery < 0.15);
    this.fill.style.transform = `scaleX(${f.battery.toFixed(3)})`;
    this.battery.setAttribute('aria-label', `Flashlight battery ${Math.round(f.battery * 100)}%`);
  }
}
