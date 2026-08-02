import {
  advanceHead,
  GAME,
  distanceSquared,
  massToTrailPoints,
  normalizeAngle,
  type SnakeEntity
} from '@jinshi-snake/shared';
import type { FoodSystem } from './FoodSystem.js';

export class SnakeSystem {
  update(snake: SnakeEntity, deltaSeconds: number, now: number, food: FoodSystem): void {
    if (!snake.alive) return;
    const canBoost = snake.boosting && snake.mass > GAME.minimumBoostMass;
    if (snake.kind === 'bot') {
      const next = advanceHead(snake, snake.targetAngle, canBoost, deltaSeconds);
      snake.x = next.x;
      snake.y = next.y;
      snake.angle = next.angle;
      this.recordTrailPoint(snake);
    }

    if (canBoost) {
      snake.mass = Math.max(GAME.minimumMass, snake.mass - GAME.boostMassPerSecond * deltaSeconds);
      if (now - snake.lastBoostPelletAt >= GAME.boostPelletIntervalMs) {
        const tail = snake.trail.at(-1) ?? snake;
        food.spawn(tail, 0.75, 'boost', snake.color);
        snake.lastBoostPelletAt = now;
      }
    }

    const desired = Math.min(
      GAME.maximumTrailPoints,
      massToTrailPoints(snake.mass, GAME.trailPointSpacing)
    );
    if (snake.trail.length > desired) snake.trail.length = desired;
    snake.boosting = canBoost;
    snake.angle = normalizeAngle(snake.angle);
  }

  recordTrailPoint(snake: SnakeEntity): void {
    const head = { x: snake.x, y: snake.y };
    const first = snake.trail[0];
    if (!first || distanceSquared(head, first) >= GAME.trailPointSpacing ** 2)
      snake.trail.unshift(head);
  }
}
