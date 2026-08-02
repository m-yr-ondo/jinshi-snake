import {
  GAME,
  type SnakeMotionSnapshot,
  type SnakeSnapshot,
  type WorldDelta,
  type WorldInit,
  type WorldMetadata,
  type WorldSnapshot
} from '@jinshi-snake/shared';
import type { ArenaSimulation } from '../simulation/ArenaSimulation.js';

interface KnownSnake {
  alive: boolean;
  deaths: number;
}

interface ClientViewState {
  snakes: Map<string, KnownSnake>;
  food: Set<number>;
  lastMetadataAt: number;
  humanCount: number;
  botCount: number;
}

export type ClientWorldMessage =
  { kind: 'init'; payload: WorldInit } | { kind: 'delta'; payload: WorldDelta };

/**
 * Converts authoritative area-of-interest state into a one-time initialization
 * followed by compact event deltas. The client keeps stable food/body objects
 * locally instead of receiving the complete visible world every network tick.
 */
export class DeltaBuilder {
  private readonly clients = new Map<string, ClientViewState>();

  constructor(private readonly simulation: ArenaSimulation) {}

  forClient(snakeId: string, now = Date.now()): ClientWorldMessage {
    const snapshot = this.simulation.snapshotFor(snakeId, now);
    const previous = this.clients.get(snakeId);
    if (!previous) {
      this.clients.set(snakeId, this.capture(snapshot, now));
      return { kind: 'init', payload: snapshot };
    }

    const currentSnakeIds = new Set(snapshot.snakes.map((snake) => snake.id));
    const currentFoodIds = new Set(snapshot.food.map((food) => food.id));
    const snakeEnters: SnakeSnapshot[] = [];
    const snakeResets: SnakeSnapshot[] = [];
    const snakeMotions: SnakeMotionSnapshot[] = [];

    for (const snake of snapshot.snakes) {
      const known = previous.snakes.get(snake.id);
      if (!known) snakeEnters.push(snake);
      else if (snake.deaths !== known.deaths || (!known.alive && snake.alive))
        snakeResets.push(snake);
      else snakeMotions.push(toMotion(snake));
    }

    const snakeLeaves = [...previous.snakes.keys()].filter((id) => !currentSnakeIds.has(id));
    const foodAdds = snapshot.food.filter((food) => !previous.food.has(food.id));
    const foodRemoves = [...previous.food].filter((id) => !currentFoodIds.has(id));
    const metadataDue =
      now - previous.lastMetadataAt >= 1000 / GAME.metadataRate ||
      previous.humanCount !== snapshot.humanCount ||
      previous.botCount !== snapshot.botCount;
    const metadata = metadataDue ? toMetadata(snapshot) : undefined;

    this.clients.set(snakeId, {
      ...this.capture(snapshot, metadataDue ? now : previous.lastMetadataAt),
      lastMetadataAt: metadataDue ? now : previous.lastMetadataAt
    });

    return {
      kind: 'delta',
      payload: {
        serverTime: snapshot.serverTime,
        tick: snapshot.tick,
        snakeMotions,
        snakeEnters,
        snakeResets,
        snakeLeaves,
        foodAdds,
        foodRemoves,
        ...(metadata ? { metadata } : {})
      }
    };
  }

  forgetClient(snakeId: string): void {
    this.clients.delete(snakeId);
  }

  clear(): void {
    this.clients.clear();
  }

  private capture(snapshot: WorldSnapshot, now: number): ClientViewState {
    return {
      snakes: new Map(
        snapshot.snakes.map((snake) => [snake.id, { alive: snake.alive, deaths: snake.deaths }])
      ),
      food: new Set(snapshot.food.map((food) => food.id)),
      lastMetadataAt: now,
      humanCount: snapshot.humanCount,
      botCount: snapshot.botCount
    };
  }
}

function toMotion(snake: SnakeSnapshot): SnakeMotionSnapshot {
  return {
    id: snake.id,
    x: snake.x,
    y: snake.y,
    angle: snake.angle,
    mass: snake.mass,
    kills: snake.kills,
    deaths: snake.deaths,
    alive: snake.alive,
    boosting: snake.boosting,
    protected: snake.protected,
    respawnAt: snake.respawnAt,
    acknowledgedMovement: snake.acknowledgedMovement,
    trailHead: { ...(snake.trail[0] ?? { x: snake.x, y: snake.y }) },
    trailLength: snake.trail.length
  };
}

function toMetadata(snapshot: WorldSnapshot): WorldMetadata {
  return {
    leaderboard: snapshot.leaderboard,
    humanCount: snapshot.humanCount,
    botCount: snapshot.botCount
  };
}
