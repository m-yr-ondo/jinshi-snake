import type { SnakeSnapshot } from '@jinshi-snake/shared';

export class CameraController {
  x = 0;
  y = 0;
  zoom = 1;

  update(snake: SnakeSnapshot | undefined, deltaSeconds: number): void {
    if (!snake) return;
    const smoothing = 1 - Math.exp(-8 * deltaSeconds);
    this.x += (snake.x - this.x) * smoothing;
    this.y += (snake.y - this.y) * smoothing;
    const targetZoom = Math.max(0.52, 1.08 - Math.log2(Math.max(50, snake.mass) / 50) * 0.12);
    this.zoom += (targetZoom - this.zoom) * smoothing;
  }
}
