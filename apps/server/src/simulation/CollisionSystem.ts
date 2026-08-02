import {
  GAME,
  massToRadius,
  pointSegmentDistanceSquared,
  type SnakeEntity,
  type Vec2
} from '@jinshi-snake/shared';
import { SpatialHash } from './SpatialHash.js';

export interface BodySegment {
  ownerId: string;
  start: Vec2;
  end: Vec2;
}

export class CollisionSystem {
  private readonly bodyGrid = new SpatialHash<BodySegment>(GAME.spatialCellSize);

  rebuild(snakes: Iterable<SnakeEntity>): void {
    this.bodyGrid.clear();
    for (const snake of snakes) {
      if (!snake.alive) continue;
      for (let index = 3; index < snake.trail.length - 1; index += 1) {
        const start = snake.trail[index];
        const end = snake.trail[index + 1];
        if (!start || !end) continue;
        const segment = { ownerId: snake.id, start, end };
        const padding = massToRadius(snake.mass);
        this.bodyGrid.insert(segment, {
          minX: Math.min(start.x, end.x) - padding,
          minY: Math.min(start.y, end.y) - padding,
          maxX: Math.max(start.x, end.x) + padding,
          maxY: Math.max(start.y, end.y) + padding
        });
      }
    }
  }

  bodyOwnerHit(victim: SnakeEntity, snakes: ReadonlyMap<string, SnakeEntity>): string | undefined {
    const victimRadius = massToRadius(victim.mass, GAME.headBaseRadius);
    const candidates = this.bodyGrid.query({
      minX: victim.x - victimRadius - 20,
      minY: victim.y - victimRadius - 20,
      maxX: victim.x + victimRadius + 20,
      maxY: victim.y + victimRadius + 20
    });
    for (const segment of candidates) {
      if (segment.ownerId === victim.id) continue;
      const owner = snakes.get(segment.ownerId);
      if (!owner?.alive) continue;
      const collisionRadius = victimRadius + massToRadius(owner.mass) * 0.72;
      if (pointSegmentDistanceSquared(victim, segment.start, segment.end) <= collisionRadius ** 2) {
        return segment.ownerId;
      }
    }
    return undefined;
  }
}
