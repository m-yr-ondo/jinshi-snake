import { GAME, type DeathMessage, type JoinOptions } from '@jinshi-snake/shared';
import { Application, Container } from 'pixi.js';
import { AudioManager } from '../audio/AudioManager.js';
import { SnakeClient } from '../network/SnakeClient.js';
import { ArenaRenderer } from '../rendering/ArenaRenderer.js';
import { EffectsRenderer } from '../rendering/EffectsRenderer.js';
import { FoodRenderer } from '../rendering/FoodRenderer.js';
import { SnakeRenderer } from '../rendering/SnakeRenderer.js';
import { DeathScreen } from '../ui/DeathScreen.js';
import { Leaderboard } from '../ui/Leaderboard.js';
import { Minimap } from '../ui/Minimap.js';
import { PerformanceMonitor } from '../ui/PerformanceMonitor.js';
import { CameraController } from './CameraController.js';
import { InputController } from './InputController.js';
import { WorldModel } from './WorldModel.js';

export class SnakeGame {
  private readonly app = new Application();
  private readonly world = new Container();
  private readonly camera = new CameraController();
  private readonly model = new WorldModel();
  private readonly audio = new AudioManager();
  private readonly arena = new ArenaRenderer(GAME.arenaRadius);
  private readonly food = new FoodRenderer();
  private readonly snakes = new SnakeRenderer();
  private readonly effects = new EffectsRenderer();
  private readonly network: SnakeClient;
  private readonly leaderboard: Leaderboard;
  private readonly minimap: Minimap;
  private readonly deathScreen: DeathScreen;
  private readonly performance = new PerformanceMonitor();
  private readonly hud: HTMLElement;
  private readonly connection: HTMLElement;
  private readonly massValue: HTMLElement;
  private readonly killsValue: HTMLElement;
  private input?: InputController;
  private selfId = '';
  private sequence = 0;
  private inputTimer?: number;
  private previousMass = 0;

  constructor(
    private readonly root: HTMLElement,
    endpoint: string,
    authToken?: string
  ) {
    this.hud = buildHud(root);
    this.connection = this.hud.querySelector('.connection') as HTMLElement;
    this.massValue = this.hud.querySelector('[data-mass]') as HTMLElement;
    this.killsValue = this.hud.querySelector('[data-kills]') as HTMLElement;
    this.leaderboard = new Leaderboard(this.hud.querySelector('.leaderboard') as HTMLElement);
    this.minimap = new Minimap(this.hud.querySelector('#minimap') as HTMLCanvasElement);
    this.deathScreen = new DeathScreen();
    this.hud.append(this.deathScreen.element);
    this.hud.append(this.performance.element);
    const mute = this.hud.querySelector('.mute') as HTMLButtonElement;
    mute.addEventListener('click', () => {
      mute.textContent = this.audio.toggle() ? '🔇' : '🔊';
    });
    this.network = new SnakeClient(endpoint, authToken, {
      welcome: (message) => {
        this.selfId = message.snakeId;
      },
      worldInit: (message) => this.onWorldInit(message),
      worldDelta: (message) => this.onWorldDelta(message),
      death: (message) => this.onDeath(message),
      disconnected: () => this.onDisconnected()
    });
  }

  async initialize(): Promise<void> {
    await this.app.init({
      resizeTo: this.root,
      backgroundAlpha: 0,
      antialias: true,
      resolution: Math.min(1.5, devicePixelRatio)
    });
    this.app.canvas.className = 'game-canvas';
    this.root.prepend(this.app.canvas);
    this.world.addChild(
      this.arena.container,
      this.food.graphics,
      this.snakes.container,
      this.effects.graphics
    );
    this.app.stage.addChild(this.world);
    this.input = new InputController(
      this.app.canvas,
      this.hud.querySelector('.boost-button') as HTMLButtonElement
    );
    this.app.ticker.add((ticker) => this.render(ticker.deltaMS / 1000));
  }

  async join(options: JoinOptions): Promise<void> {
    this.audio.unlock();
    this.connection.textContent = 'Connecting…';
    await this.network.join(options);
    this.hud.classList.add('visible');
    this.connection.textContent = '● Connected';
    this.connection.classList.remove('bad');
    this.inputTimer = window.setInterval(() => this.sendMovement(), 1000 / GAME.tickRate);
  }

  private sendMovement(): void {
    if (!this.input || !this.selfId) return;
    const movement = this.model.movement(++this.sequence);
    if (movement) this.network.sendMovement(movement);
  }

  private onWorldInit(message: Parameters<WorldModel['initialize']>[0]): void {
    this.performance.recordNetwork(message);
    this.model.initialize(message);
    this.selfId = message.selfId;
    this.updateInterface(message.snakes);
  }

  private onWorldDelta(message: Parameters<WorldModel['apply']>[0]): void {
    this.performance.recordNetwork(message);
    this.model.apply(message);
    const snakes = this.model.render(0);
    this.updateInterface(snakes);
  }

  private updateInterface(snakes: ReturnType<WorldModel['render']>): void {
    const self = snakes.find((snake) => snake.id === this.selfId);
    if (self && this.previousMass > 0 && self.mass > this.previousMass + 0.2) this.audio.playGrow();
    this.previousMass = self?.mass ?? 0;
    this.massValue.textContent = String(Math.round(self?.mass ?? 0));
    this.killsValue.textContent = String(self?.kills ?? 0);
    this.leaderboard.render(this.model.metadata.leaderboard, this.selfId);
    this.minimap.render(snakes, this.selfId, this.model.arenaRadius);
  }

  private onDeath(message: DeathMessage): void {
    this.audio.playDeath();
    const self = this.model.render(0).find((snake) => snake.id === this.selfId);
    if (self) this.effects.spawn(self.x, self.y, self.color);
    this.deathScreen.show(message);
  }

  private onDisconnected(): void {
    this.connection.textContent = '● Disconnected — refresh to rejoin';
    this.connection.classList.add('bad');
    if (this.inputTimer) window.clearInterval(this.inputTimer);
  }

  private render(deltaSeconds: number): void {
    if (!this.selfId) return;
    const now = Date.now();
    const renderSnakes = this.model.render(
      Math.min(deltaSeconds, 0.05),
      this.input
        ? { targetAngle: this.input.targetAngle, boosting: this.input.boosting }
        : undefined
    );
    const self = renderSnakes.find((snake) => snake.id === this.selfId);
    this.camera.update(self, deltaSeconds);
    this.world.position.set(
      this.app.screen.width / 2 - this.camera.x * this.camera.zoom,
      this.app.screen.height / 2 - this.camera.y * this.camera.zoom
    );
    this.world.scale.set(this.camera.zoom);
    this.food.render(this.model.foodArray(), this.model.foodRevision);
    const halfWidth = this.app.screen.width / (2 * this.camera.zoom);
    const halfHeight = this.app.screen.height / (2 * this.camera.zoom);
    const renderStats = this.snakes.render(renderSnakes, this.selfId, {
      minimumX: this.camera.x - halfWidth,
      maximumX: this.camera.x + halfWidth,
      minimumY: this.camera.y - halfHeight,
      maximumY: this.camera.y + halfHeight
    });
    this.performance.update(deltaSeconds, renderStats, this.model.timing);
    this.effects.update(deltaSeconds);
    this.deathScreen.update(now, self?.alive ?? false);
  }
}

function buildHud(root: HTMLElement): HTMLElement {
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML = `
    <div class="stats panel">
      <div class="stat"><span class="stat-label">Mass</span><span class="stat-value" data-mass>0</span></div>
      <div class="stat"><span class="stat-label">Kills</span><span class="stat-value" data-kills>0</span></div>
    </div>
    <div class="connection panel">Connecting…</div>
    <div class="leaderboard panel"></div>
    <div class="minimap-wrap panel"><canvas id="minimap"></canvas></div>
    <button class="boost-button" type="button" aria-label="Hold to boost" aria-pressed="false"><strong>BOOST</strong><span>Hold Space</span></button>
    <button class="mute" title="Toggle audio">🔊</button>`;
  root.append(hud);
  return hud;
}
