import { Graphics } from 'pixi.js';

interface Ring {
  x: number;
  y: number;
  age: number;
  color: number;
}

export class EffectsRenderer {
  readonly graphics = new Graphics();
  private readonly rings: Ring[] = [];

  spawn(x: number, y: number, color: number): void {
    this.rings.push({ x, y, age: 0, color });
  }

  update(deltaSeconds: number): void {
    this.graphics.clear();
    for (const ring of this.rings) {
      ring.age += deltaSeconds;
      this.graphics
        .circle(ring.x, ring.y, 12 + ring.age * 90)
        .stroke({ color: ring.color, width: 4, alpha: Math.max(0, 1 - ring.age * 2) });
    }
    for (let index = this.rings.length - 1; index >= 0; index -= 1)
      if ((this.rings[index]?.age ?? 0) > 0.5) this.rings.splice(index, 1);
  }
}
