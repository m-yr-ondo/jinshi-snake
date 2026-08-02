import { GAME, distanceSquared, type SnakeEntity, type Vec2 } from '@jinshi-snake/shared';
import type { Random } from './Random.js';

export function findSafeSpawn(snakes: Iterable<SnakeEntity>, random: Random): Vec2 {
  let best = { x: 0, y: 0 };
  let bestDistance = -1;
  const active = [...snakes].filter((snake) => snake.alive);

  for (let attempt = 0; attempt < 24; attempt += 1) {
    const angle = random.range(-Math.PI, Math.PI);
    const radius = Math.sqrt(random.next()) * (GAME.arenaRadius - 260);
    const candidate = { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
    let nearest = Number.POSITIVE_INFINITY;
    for (const snake of active) nearest = Math.min(nearest, distanceSquared(candidate, snake));
    if (nearest > bestDistance) {
      bestDistance = nearest;
      best = candidate;
    }
    if (nearest > 360 * 360) return candidate;
  }

  return best;
}
