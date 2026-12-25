import './ui/style.css';
import { App } from './core/App';

const app = new App(document.querySelector<HTMLCanvasElement>('#view')!, document.querySelector<HTMLElement>('#ui')!);
app.start();

// Handle for poking at the game from the console during development.
if (import.meta.env.DEV) void import('./dev/Bot').then(({ Bot }) => Object.assign(window, { app, Bot }));
