import {
  GAME,
  type FoodEntity,
  type PlayerMovementMessage,
  type SnakeSnapshot,
  type WorldDelta,
  type WorldInit,
  type WorldMetadata
} from '@jinshi-snake/shared';
import { BufferedSnake, type SteeringInput } from './BufferedSnake.js';

export interface NetworkTimingStats {
  interpolationDelayMs: number;
  snapshotJitterMs: number;
  averageBufferLeadMs: number;
  extrapolatingSnakes: number;
  remoteSnakes: number;
}

export class WorldModel {
  readonly snakes = new Map<string, BufferedSnake>();
  readonly food = new Map<number, FoodEntity>();
  selfId = '';
  arenaRadius = 0;
  metadata: WorldMetadata = { leaderboard: [], humanCount: 0, botCount: 0 };
  foodRevision = 0;
  readonly timing: NetworkTimingStats = {
    interpolationDelayMs: GAME.interpolationDelayMs,
    snapshotJitterMs: 0,
    averageBufferLeadMs: 0,
    extrapolatingSnakes: 0,
    remoteSnakes: 0
  };
  private clockOffset = 0;
  private clockReady = false;
  private lastServerTime = 0;
  private lastReceivedAt = 0;

  initialize(message: WorldInit, receivedAt = Date.now()): void {
    this.selfId = message.selfId;
    this.arenaRadius = message.arenaRadius;
    this.metadata = message;
    this.snakes.clear();
    for (const snake of message.snakes)
      this.snakes.set(snake.id, new BufferedSnake(snake, message.serverTime));
    this.food.clear();
    for (const pellet of message.food) this.food.set(pellet.id, pellet);
    this.foodRevision += 1;
    this.updateClock(message.serverTime, receivedAt);
  }

  apply(message: WorldDelta, receivedAt = Date.now()): void {
    this.updateClock(message.serverTime, receivedAt);
    for (const snake of message.snakeEnters)
      this.snakes.set(snake.id, new BufferedSnake(snake, message.serverTime));
    for (const snake of message.snakeResets) this.resetSnake(snake, message.serverTime);
    for (const motion of message.snakeMotions)
      this.snakes.get(motion.id)?.ingest(motion, message.serverTime, motion.id === this.selfId);
    for (const id of message.snakeLeaves) this.snakes.delete(id);

    if (message.foodAdds.length || message.foodRemoves.length) {
      for (const pellet of message.foodAdds) this.food.set(pellet.id, pellet);
      for (const id of message.foodRemoves) this.food.delete(id);
      this.foodRevision += 1;
    }
    if (message.metadata) this.metadata = message.metadata;
  }

  movement(sequence: number, clientTime = Date.now()): PlayerMovementMessage | undefined {
    return this.snakes.get(this.selfId)?.movement(sequence, clientTime);
  }

  render(deltaSeconds: number, input?: SteeringInput): SnakeSnapshot[] {
    const serverNow = Date.now() - this.clockOffset;
    const rendered = [...this.snakes.entries()].map(([id, snake]) =>
      snake.render(
        serverNow,
        deltaSeconds,
        id === this.selfId,
        input,
        this.timing.interpolationDelayMs
      )
    );
    const remoteSamples = [...this.snakes.entries()]
      .filter(([id]) => id !== this.selfId)
      .map(([, snake]) => snake.timing());
    this.timing.remoteSnakes = remoteSamples.length;
    this.timing.extrapolatingSnakes = remoteSamples.filter((sample) => sample.extrapolating).length;
    this.timing.averageBufferLeadMs = remoteSamples.length
      ? remoteSamples.reduce((total, sample) => total + sample.bufferLeadMs, 0) /
        remoteSamples.length
      : 0;
    return rendered;
  }

  foodArray(): FoodEntity[] {
    return [...this.food.values()];
  }

  private resetSnake(snapshot: SnakeSnapshot, serverTime: number): void {
    const existing = this.snakes.get(snapshot.id);
    if (existing) existing.reset(snapshot, serverTime);
    else this.snakes.set(snapshot.id, new BufferedSnake(snapshot, serverTime));
  }

  private updateClock(serverTime: number, receivedAt: number): void {
    const sample = receivedAt - serverTime;
    if (this.lastServerTime > 0 && this.lastReceivedAt > 0) {
      const serverInterval = serverTime - this.lastServerTime;
      const receiveInterval = receivedAt - this.lastReceivedAt;
      if (serverInterval > 0 && serverInterval < 500 && receiveInterval > 0) {
        const jitterSample = Math.abs(receiveInterval - serverInterval);
        this.timing.snapshotJitterMs += (jitterSample - this.timing.snapshotJitterMs) * 0.12;
        const desiredDelay = Math.max(
          GAME.minimumInterpolationDelayMs,
          Math.min(
            GAME.maximumInterpolationDelayMs,
            serverInterval * 2 + this.timing.snapshotJitterMs * 2
          )
        );
        const adjustment = desiredDelay > this.timing.interpolationDelayMs ? 0.3 : 0.025;
        this.timing.interpolationDelayMs +=
          (desiredDelay - this.timing.interpolationDelayMs) * adjustment;
      }
    }
    this.lastServerTime = serverTime;
    this.lastReceivedAt = receivedAt;
    if (!this.clockReady) {
      this.clockOffset = sample;
      this.clockReady = true;
      return;
    }
    // Prefer the lowest observed delay and only drift slowly upward.
    this.clockOffset =
      sample < this.clockOffset ? sample : this.clockOffset + (sample - this.clockOffset) * 0.015;
  }
}
