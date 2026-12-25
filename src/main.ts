import './ui/style.css';
import { App } from './core/App';

const ui = document.querySelector<HTMLElement>('#ui')!;
try {
  const app = new App(document.querySelector<HTMLCanvasElement>('#view')!, ui);
  app.start();
  // Handles for poking at the game from the console during development.
  if (import.meta.env.DEV) {
    Object.assign(window, { app });
    void import('./dev/Bot').then(({ Bot }) => Object.assign(window, { Bot }));
  }
} catch (e) {
  ui.innerHTML = '<p class="failed">The game could not start. It needs WebGL 2: try an up-to-date Chrome, Edge, Firefox or Safari with hardware acceleration switched on.</p>';
  throw e;
}
