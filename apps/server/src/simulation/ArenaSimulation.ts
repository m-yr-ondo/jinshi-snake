import {
  BOT_NAMES,
  GAME,
  SNAKE_SKINS,
  distanceSquared,
  getSnakeSkin,
  massToRadius,
  normalizeAngle,
  skinColorAtDistance,
  type DeathMessage,
  type JoinOptions,
  type LeaderboardEntry,
  type PlayerMovementMessage,
  type SnakeEntity,
  type SnakeSnapshot,
  type WorldSnapshot
} from '@jinshi-snake/shared';
import { BotSystem } from './BotSystem.js';
import { CollisionSystem } from './CollisionSystem.js';
import { FoodSystem } from './FoodSystem.js';
import { Random } from './Random.js';
import { findSafeSpawn } from './SpawnSystem.js';
import { SnakeSystem } from './SnakeSystem.js';

interface SimulationOptions {
  seed?: number;
  botTarget?: number;
  onDeath?: (snakeId: string, message: DeathMessage) => void;
}

interface PendingDeath {
  reason: DeathMessage['reason'];
  killerId?: string;
}

export class ArenaSimulation {
  readonly snakes = new Map<string, SnakeEntity>();
  readonly random: Random;
  readonly foodSystem: FoodSystem;
  readonly collisionSystem = new CollisionSystem();
  readonly snakeSystem = new SnakeSystem();
  readonly botSystem: BotSystem;
  running = false;
  tick = 0;
  private readonly botTarget: number;
  private readonly onDeath: ((snakeId: string, message: DeathMessage) => void) | undefined;

  constructor(options: SimulationOptions = {}) {
    this.random = new Random(options.seed);
    this.foodSystem = new FoodSystem(this.random);
    this.botSystem = new BotSystem(this.random);
    this.botTarget = options.botTarget ?? GAME.botTarget;
    this.onDeath = options.onDeath;
  }

  start(now = Date.now()): void {
    if (this.running) return;
    this.running = true;
    this.foodSystem.fillAmbientTarget();
    this.ensureBotCount(this.botTarget, now);
  }

  stop(): void {
    this.running = false;
  }

  clear(): void {
    this.stop();
    this.snakes.clear();
    this.foodSystem.clear();
    this.botSystem.clear();
    this.tick = 0;
  }

  addHuman(id: string, options: JoinOptions, now = Date.now()): SnakeEntity {
    const existing = this.snakes.get(id);
    if (existing) return existing;
    const snake = this.createSnake(
      id,
      options.playerId,
      options.displayName,
      'human',
      options.skinId ?? SNAKE_SKINS[0].id,
      now
    );
    this.snakes.set(id, snake);
    return snake;
  }

  removeHuman(id: string): void {
    this.snakes.delete(id);
  }

  applyMovement(id: string, movement: PlayerMovementMessage, now = Date.now()): boolean {
    const snake = this.snakes.get(id);
    if (!snake || snake.kind !== 'human' || !snake.alive) return false;
    if (
      !Number.isInteger(movement.sequence) ||
      movement.sequence <= snake.lastMovementSequence ||
      !Number.isFinite(movement.x) ||
      !Number.isFinite(movement.y) ||
      !Number.isFinite(movement.angle) ||
      !Number.isFinite(movement.clientTime)
    )
      return false;
    if (now - snake.lastMovementAt < 1000 / GAME.movementRateLimit) return false;

    const elapsedSeconds =
      snake.lastMovementAt > 0
        ? Math.min(5, Math.max(1 / GAME.tickRate, (now - snake.lastMovementAt) / 1000))
        : 1 / GAME.tickRate;
    const maximumTravel = GAME.boostSpeed * elapsedSeconds + 32;
    if (distanceSquared(snake, movement) > maximumTravel ** 2) return false;
    if (Math.hypot(movement.x, movement.y) > GAME.arenaRadius + 64) return false;

    snake.lastMovementSequence = movement.sequence;
    snake.lastMovementAt = now;
    snake.x = movement.x;
    snake.y = movement.y;
    snake.angle = normalizeAngle(movement.angle);
    snake.targetAngle = snake.angle;
    snake.boosting = movement.boosting === true;
    this.snakeSystem.recordTrailPoint(snake);
    return true;
  }

  step(deltaSeconds = 1 / GAME.tickRate, now = Date.now()): void {
    if (!this.running) return;
    this.tick += 1;
    this.ensureBotCount(this.botTarget, now);

    for (const snake of this.snakes.values()) {
      if (!snake.alive && snake.kind === 'human' && now >= snake.respawnAt)
        this.respawn(snake, now);
    }

    for (const snake of this.snakes.values()) {
      if (snake.kind === 'bot' && snake.alive) {
        this.botSystem.update(
          snake,
          this.snakes.values(),
          this.foodSystem.nearby(snake, GAME.botAwarenessRadius),
          now
        );
      }
      this.snakeSystem.update(snake, deltaSeconds, now, this.foodSystem);
    }

    this.foodSystem.rebuildGrid();
    for (const snake of this.snakes.values()) {
      if (!snake.alive) continue;
      const consumed = this.foodSystem.consumeNear(snake, massToRadius(snake.mass, 13) + 7);
      if (consumed > 0) snake.mass += consumed;
    }

    const deaths = this.detectDeaths(now);
    for (const [snakeId, death] of deaths) this.killSnake(snakeId, death, now);

    if (this.tick % GAME.tickRate === 0) this.foodSystem.fillAmbientTarget();
  }

  ensureBotCount(target = this.botTarget, now = Date.now()): void {
    const bots = [...this.snakes.values()].filter((snake) => snake.kind === 'bot');
    for (const bot of bots) {
      if (!bot.alive) this.respawn(bot, now);
    }
    while (bots.length < target) {
      const index = bots.length;
      const id = `bot-${index}-${Math.floor(this.random.next() * 1_000_000)}`;
      const name = BOT_NAMES[index % BOT_NAMES.length] ?? `Bot ${index + 1}`;
      const skin = SNAKE_SKINS[this.random.integer(0, SNAKE_SKINS.length)] ?? SNAKE_SKINS[0];
      const bot = this.createSnake(id, id, name, 'bot', skin.id, now);
      this.snakes.set(id, bot);
      bots.push(bot);
    }
    while (bots.length > target) {
      const bot = bots.pop();
      if (bot) this.snakes.delete(bot.id);
    }
  }

  get humanCount(): number {
    return [...this.snakes.values()].filter((snake) => snake.kind === 'human').length;
  }

  get botCount(): number {
    return [...this.snakes.values()].filter((snake) => snake.kind === 'bot' && snake.alive).length;
  }

  leaderboard(now = Date.now()): LeaderboardEntry[] {
    return [...this.snakes.values()]
      .filter((snake) => snake.alive)
      .map((snake) => ({
        id: snake.id,
        name: snake.name,
        mass: Math.round(snake.mass * 10) / 10,
        kills: snake.kills,
        survivalMs: now - snake.spawnedAt,
        kind: snake.kind
      }))
      .sort((a, b) => b.mass - a.mass || b.kills - a.kills || b.survivalMs - a.survivalMs);
  }

  snapshotFor(selfId: string, now = Date.now()): WorldSnapshot {
    const self = this.snakes.get(selfId);
    const center = self ?? { x: 0, y: 0 };
    const interestSquared = (GAME.interestRadius + 500) ** 2;
    const snakes: SnakeSnapshot[] = [];
    for (const snake of this.snakes.values()) {
      if (snake.id !== selfId && distanceSquared(center, snake) > interestSquared) continue;
      snakes.push({
        id: snake.id,
        name: snake.name,
        kind: snake.kind,
        skinId: snake.skinId,
        color: snake.color,
        x: snake.x,
        y: snake.y,
        angle: snake.angle,
        mass: Math.round(snake.mass * 100) / 100,
        kills: snake.kills,
        deaths: snake.deaths,
        alive: snake.alive,
        boosting: snake.boosting,
        protected: now < snake.protectedUntil,
        respawnAt: snake.respawnAt,
        acknowledgedMovement: snake.lastMovementSequence,
        trail: snake.trail.map((point) => ({ ...point }))
      });
    }
    const food = [...this.foodSystem.food.values()].filter(
      (pellet) => distanceSquared(center, pellet) <= GAME.interestRadius ** 2
    );
    return {
      serverTime: now,
      tick: this.tick,
      selfId,
      arenaRadius: GAME.arenaRadius,
      snakes,
      food,
      leaderboard: this.leaderboard(now).slice(0, GAME.leaderboardSize),
      humanCount: this.humanCount,
      botCount: this.botCount
    };
  }

  private detectDeaths(now: number): Map<string, PendingDeath> {
    const deaths = new Map<string, PendingDeath>();
    const alive = [...this.snakes.values()].filter((snake) => snake.alive);

    for (const snake of alive) {
      if (Math.hypot(snake.x, snake.y) + massToRadius(snake.mass, 12) >= GAME.arenaRadius) {
        deaths.set(snake.id, { reason: 'boundary' });
      }
    }

    for (let firstIndex = 0; firstIndex < alive.length; firstIndex += 1) {
      const first = alive[firstIndex];
      if (!first || now < first.protectedUntil) continue;
      for (let secondIndex = firstIndex + 1; secondIndex < alive.length; secondIndex += 1) {
        const second = alive[secondIndex];
        if (!second || now < second.protectedUntil) continue;
        const radius = massToRadius(first.mass, 12) + massToRadius(second.mass, 12);
        if (distanceSquared(first, second) <= (radius * 0.82) ** 2) {
          deaths.set(first.id, { reason: 'head-to-head', killerId: second.id });
          deaths.set(second.id, { reason: 'head-to-head', killerId: first.id });
        }
      }
    }

    this.collisionSystem.rebuild(alive);
    for (const snake of alive) {
      if (deaths.has(snake.id) || now < snake.protectedUntil) continue;
      const ownerId = this.collisionSystem.bodyOwnerHit(snake, this.snakes);
      if (ownerId) deaths.set(snake.id, { reason: 'snake', killerId: ownerId });
    }

    return deaths;
  }

  private killSnake(id: string, death: PendingDeath, now: number): void {
    const snake = this.snakes.get(id);
    if (!snake?.alive) return;
    snake.alive = false;
    snake.deaths += 1;
    snake.boosting = false;
    snake.respawnAt = now + (snake.kind === 'bot' ? 0 : GAME.respawnDelayMs);

    const killer = death.killerId ? this.snakes.get(death.killerId) : undefined;
    if (killer && killer.id !== snake.id) killer.kills += 1;
    const deathSkin = getSnakeSkin(snake.skinId);
    for (let index = 0; index < snake.trail.length; index += GAME.deathFoodStep) {
      const point = snake.trail[index];
      if (point)
        this.foodSystem.spawn(
          point,
          this.random.range(GAME.deathFoodMinimumMass, GAME.deathFoodMaximumMass),
          'death',
          skinColorAtDistance(deathSkin, index * GAME.trailPointSpacing)
        );
    }

    const message: DeathMessage = {
      reason: death.reason,
      respawnAt: snake.respawnAt,
      ...(killer ? { killerName: killer.name } : {})
    };
    this.onDeath?.(snake.id, message);
    if (snake.kind === 'bot') this.respawn(snake, now);
  }

  private respawn(snake: SnakeEntity, now: number): void {
    const position = findSafeSpawn(this.snakes.values(), this.random);
    snake.x = position.x;
    snake.y = position.y;
    snake.angle = this.random.range(-Math.PI, Math.PI);
    snake.targetAngle = snake.angle;
    snake.mass = GAME.respawnMass;
    snake.alive = true;
    snake.boosting = false;
    snake.protectedUntil = now + GAME.spawnProtectionMs;
    snake.spawnedAt = now;
    snake.respawnAt = 0;
    snake.trail = this.initialTrail(position.x, position.y, snake.angle);
  }

  private createSnake(
    id: string,
    playerId: string,
    name: string,
    kind: SnakeEntity['kind'],
    skinId: string,
    now: number
  ): SnakeEntity {
    const position = findSafeSpawn(this.snakes.values(), this.random);
    const angle = this.random.range(-Math.PI, Math.PI);
    const skin = getSnakeSkin(skinId);
    return {
      id,
      playerId,
      name,
      kind,
      skinId: skin.id,
      color: skin.headColor,
      x: position.x,
      y: position.y,
      angle,
      targetAngle: angle,
      mass: GAME.initialMass,
      kills: 0,
      deaths: 0,
      alive: true,
      boosting: false,
      protectedUntil: now + GAME.spawnProtectionMs,
      spawnedAt: now,
      respawnAt: 0,
      lastMovementSequence: -1,
      lastMovementAt: 0,
      lastBoostPelletAt: 0,
      trail: this.initialTrail(position.x, position.y, angle)
    };
  }

  private initialTrail(x: number, y: number, angle: number) {
    return Array.from({ length: 18 }, (_, index) => ({
      x: x - Math.cos(angle) * index * GAME.trailPointSpacing,
      y: y - Math.sin(angle) * index * GAME.trailPointSpacing
    }));
  }
}
