import { Container, Graphics } from 'pixi.js';

export class ArenaRenderer {
  readonly container = new Container();
  private readonly graphics = new Graphics();

  constructor(radius: number) {
    this.container.addChild(this.graphics);
    this.graphics.circle(0, 0, radius).fill({ color: 0x000000, alpha: 1 });
    for (let ring = 400; ring < radius; ring += 400) {
      this.graphics.circle(0, 0, ring).stroke({ color: 0x334155, width: 1.5, alpha: 0.16 });
    }
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
      this.graphics
        .moveTo(Math.cos(angle) * 120, Math.sin(angle) * 120)
        .lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
        .stroke({ color: 0x334155, width: 1, alpha: 0.11 });
    }
    this.graphics.circle(0, 0, radius).stroke({ color: 0xff557d, width: 18, alpha: 0.75 });
    this.graphics.circle(0, 0, radius - 24).stroke({ color: 0xffb3c5, width: 3, alpha: 0.55 });
  }
}
