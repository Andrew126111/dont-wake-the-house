import type { Flashlight } from '../player/Flashlight';

const CONTROLS: [string, string][] = [
  ['W A S D', 'Move'],
  ['Mouse', 'Look'],
  ['Shift', 'Tiptoe'],
  ['Ctrl or C', 'Crouch'],
  ['Q and R', 'Lean'],
  ['F', 'Flashlight'],
];

/** Start and pause card, plus the battery gauge. */
export class Hud {
  private card = document.createElement('button');
  private battery = document.createElement('div');
  private fill = document.createElement('i');
  private shownFor = 0;

  constructor(root: HTMLElement, onPlay: () => void) {
    this.card.className = 'card';
    this.battery.className = 'battery';
    this.battery.setAttribute('role', 'img');
    this.battery.append(this.fill);
    root.append(this.card, this.battery);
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

  update(dt: number, f: Flashlight) {
    this.shownFor = f.on ? 1.5 : Math.max(0, this.shownFor - dt);
    this.battery.classList.toggle('visible', this.shownFor > 0);
    this.battery.classList.toggle('low', f.battery < 0.15);
    this.fill.style.transform = `scaleX(${f.battery.toFixed(3)})`;
    this.battery.setAttribute('aria-label', `Flashlight battery ${Math.round(f.battery * 100)}%`);
  }
}
