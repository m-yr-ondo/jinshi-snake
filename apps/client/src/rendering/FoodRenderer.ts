import type { FoodEntity } from '@jinshi-snake/shared';
import { Graphics } from 'pixi.js';

/** Food is static between server deltas, so its batched geometry is rebuilt only on change. */
export class FoodRenderer {
  readonly graphics = new Graphics();
  private revision = -1;

  render(food: FoodEntity[], revision: number): void {
    if (revision === this.revision) return;
    this.revision = revision;
    this.graphics.clear();
    for (const pellet of food) {
      const radius = Math.min(10, 3.2 + pellet.mass * 1.15);
      this.graphics
        .circle(pellet.x, pellet.y, radius * 1.65)
        .fill({ color: pellet.color, alpha: 0.08 });
      this.graphics.circle(pellet.x, pellet.y, radius).fill({ color: pellet.color, alpha: 0.92 });
    }
  }
}
