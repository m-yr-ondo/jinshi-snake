import {
  GAME,
  SNAKE_COLORS,
  distanceSquared,
  type FoodEntity,
  type SnakeEntity,
  type Vec2
} from '@jinshi-snake/shared';
import type { Random } from './Random.js';
import { SpatialHash } from './SpatialHash.js';

export class FoodSystem {
  readonly food = new Map<number, FoodEntity>();
  private readonly grid = new SpatialHash<number>(GAME.spatialCellSize);
  private nextId = 1;

  constructor(private readonly random: Random) {}

  fillAmbientTarget(): void {
    while (this.food.size < GAME.foodTarget) {
      const angle = this.random.range(-Math.PI, Math.PI);
      const radius = Math.sqrt(this.random.next()) * (GAME.arenaRadius - 60);
      this.spawn(
        { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius },
        GAME.foodMass * this.random.range(0.75, 1.35),
        'ambient'
      );
    }
    this.rebuildGrid();
  }

  spawn(position: Vec2, mass: number, source: FoodEntity['source'], color?: number): FoodEntity {
    if (this.food.size >= GAME.maximumFood) {
      const oldest = this.food.keys().next().value as number | undefined;
      if (oldest !== undefined) this.food.delete(oldest);
    }
    const pellet: FoodEntity = {
      id: this.nextId++,
      x: position.x,
      y: position.y,
      mass,
      source,
      color: color ?? SNAKE_COLORS[this.random.integer(0, SNAKE_COLORS.length)] ?? 0xffffff
    };
    this.food.set(pellet.id, pellet);
    return pellet;
  }

  rebuildGrid(): void {
    this.grid.clear();
    for (const pellet of this.food.values()) {
      this.grid.insert(pellet.id, {
        minX: pellet.x,
        minY: pellet.y,
        maxX: pellet.x,
        maxY: pellet.y
      });
    }
  }

  consumeNear(snake: SnakeEntity, radius: number): number {
    let consumed = 0;
    const candidates = this.grid.query({
      minX: snake.x - radius,
      minY: snake.y - radius,
      maxX: snake.x + radius,
      maxY: snake.y + radius
    });
    for (const id of candidates) {
      const pellet = this.food.get(id);
      if (!pellet) continue;
      if (distanceSquared(snake, pellet) <= radius * radius) {
        consumed += pellet.mass;
        this.food.delete(id);
      }
    }
    return consumed;
  }

  nearby(position: Vec2, radius: number): FoodEntity[] {
    const radiusSquared = radius * radius;
    const ids = this.grid.query({
      minX: position.x - radius,
      minY: position.y - radius,
      maxX: position.x + radius,
      maxY: position.y + radius
    });
    const result: FoodEntity[] = [];
    for (const id of ids) {
      const pellet = this.food.get(id);
      if (pellet && distanceSquared(position, pellet) <= radiusSquared) result.push(pellet);
    }
    return result;
  }

  clear(): void {
    this.food.clear();
    this.grid.clear();
    this.nextId = 1;
  }
}
