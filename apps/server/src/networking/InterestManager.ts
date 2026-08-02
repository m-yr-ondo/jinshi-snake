import { GAME, distanceSquared, type Vec2 } from '@jinshi-snake/shared';

export class InterestManager {
  contains(center: Vec2, entity: Vec2, padding = 0): boolean {
    return distanceSquared(center, entity) <= (GAME.interestRadius + padding) ** 2;
  }
}
