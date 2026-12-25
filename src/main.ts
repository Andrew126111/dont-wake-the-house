import './ui/style.css';
import { Game } from './core/Game';

const game = new Game(document.querySelector<HTMLCanvasElement>('#view')!, document.querySelector<HTMLElement>('#ui')!);
game.start();

// Handle for poking at the game from the console during development.
if (import.meta.env.DEV) Object.assign(window, { game });
