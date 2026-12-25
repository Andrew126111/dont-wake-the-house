import * as THREE from 'three';

interface Line { el: HTMLElement; arrow: HTMLElement; pos: THREE.Vector3 | null; left: number }

/** Subtitles for sounds and speech, with an arrow towards wherever each one came from. */
export class Captions {
  enabled = true;
  private lines: Line[] = [];
  private recent = new Map<string, number>();
  private time = 0;
  private root = document.createElement('div');

  constructor(parent: HTMLElement) {
    this.root.className = 'captions';
    this.root.setAttribute('aria-live', 'polite');
    parent.append(this.root);
  }

  /** `gap` stops the same caption repeating too soon. */
  say(text: string, pos: THREE.Vector3 | null = null, opts: { who?: string; seconds?: number; gap?: number } = {}) {
    if (!this.enabled) return;
    const last = this.recent.get(text);
    if (last !== undefined && this.time - last < (opts.gap ?? 2)) return;
    this.recent.set(text, this.time);
    const el = document.createElement('p'), arrow = document.createElement('i');
    arrow.textContent = '➤';
    if (pos) el.append(arrow);
    if (opts.who) {
      const b = document.createElement('b');
      b.textContent = opts.who;
      el.append(b, ` ${text}`);
    } else {
      el.classList.add('sound');
      el.append(text);
    }
    this.root.append(el);
    this.lines.push({ el, arrow, pos: pos?.clone() ?? null, left: opts.seconds ?? 2.4 + text.length * 0.03 });
    if (this.lines.length > 3) this.lines.shift()!.el.remove();
  }

  update(dt: number, camera: THREE.Camera) {
    this.time += dt;
    const e = camera.matrixWorld.elements;
    for (const l of this.lines) {
      l.left -= dt;
      l.el.classList.toggle('leaving', l.left < 0.35);
      if (l.pos) {
        const x = l.pos.x - e[12], z = l.pos.z - e[14];
        const right = x * e[0] + z * e[2], ahead = -(x * e[8] + z * e[10]);
        l.arrow.style.transform = `rotate(${Math.atan2(-ahead, right).toFixed(2)}rad)`;
      }
      if (l.left <= 0) l.el.remove();
    }
    this.lines = this.lines.filter((l) => l.left > 0);
  }

  clear() {
    this.lines.forEach((l) => l.el.remove());
    this.lines = [];
    this.recent.clear();
  }
}
