import { CONFIG } from '../config';

/** Keyboard and mouse state. Falls back to drag-to-look where pointer lock is unavailable. */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private dx = 0;
  private dy = 0;
  private dragging = false;
  private crouchToggled = false;
  locked = false;
  onLockChange: (locked: boolean) => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      // Ctrl is crouch, so stop browser shortcuts such as Ctrl+S and Ctrl+D while playing.
      if (e.code !== 'Escape' && !e.metaKey && !/^F\d+$/.test(e.code)) e.preventDefault();
      if (e.metaKey || e.repeat) return;
      this.down.add(e.code);
      this.pressed.add(e.code);
      if (e.code === 'KeyC') this.crouchToggled = !this.crouchToggled;
      if (e.code.startsWith('Control')) this.crouchToggled = false;
    });
    addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      // macOS drops keyup events for other keys while Cmd is held.
      if (e.code.startsWith('Meta')) this.down.clear();
    });
    addEventListener('blur', () => this.down.clear());
    // Ctrl+W cannot be cancelled by a page, so ask before the tab closes mid-crouch.
    addEventListener('beforeunload', (e) => {
      if (this.active && this.held('ControlLeft', 'ControlRight')) e.preventDefault();
    });
    addEventListener('mousemove', (e) => {
      if (!this.locked && !this.dragging) return;
      // Some browsers report one huge delta right after locking; ignore it.
      if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
      this.dx += e.movementX;
      this.dy += e.movementY;
    });
    canvas.addEventListener('mousedown', (e) => {
      this.dragging = !this.locked;
      if (this.locked && this.active) this.pressed.add(`Mouse${e.button}`);
    });
    addEventListener('mouseup', () => (this.dragging = false));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) this.down.clear();
      this.onLockChange(this.locked);
    });
  }

  /** From the settings menu. */
  sensitivity = 1;

  /** Set by the game while the player is in control. */
  active = false;

  /** Resolves to false when the browser refuses pointer lock. */
  async lock(): Promise<boolean> {
    try {
      await this.canvas.requestPointerLock();
      return true;
    } catch {
      return false;
    }
  }

  held(...codes: string[]) {
    return codes.some((c) => this.down.has(c));
  }
  justPressed(code: string) {
    return this.pressed.has(code);
  }
  get crouch() {
    return this.crouchToggled || this.held('ControlLeft', 'ControlRight');
  }
  takeLook(): [number, number] {
    const s = CONFIG.player.mouseSensitivity * this.sensitivity;
    const out: [number, number] = [this.dx * s, this.dy * s];
    this.dx = this.dy = 0;
    return out;
  }
  endFrame() {
    this.pressed.clear();
  }
}
