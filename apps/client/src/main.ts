import './styles.css';
import { SnakeGame } from './game/SnakeGame.js';
import { JoinScreen } from './ui/JoinScreen.js';

const root = document.querySelector<HTMLElement>('#game-root');
if (!root) throw new Error('Missing #game-root');

const endpoint =
  import.meta.env.VITE_SERVER_URL ||
  (location.port === '5174' ? `${location.protocol}//${location.hostname}:2568` : location.origin);
const game = new SnakeGame(root, endpoint);
await game.initialize();
const join = new JoinScreen((options) => game.join(options));
root.append(join.element);
