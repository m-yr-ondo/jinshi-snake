import type { SnakeSnapshot } from '@jinshi-snake/shared';

export class Minimap {
  private readonly context: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement) {
    canvas.width = 308;
    canvas.height = 308;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is unavailable');
    this.context = context;
  }

  render(snakes: SnakeSnapshot[], selfId: string, arenaRadius: number): void {
    const { context, canvas } = this;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = 'rgba(5,10,25,.9)';
    context.beginPath();
    context.arc(154, 154, 150, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,100,130,.65)';
    context.lineWidth = 4;
    context.stroke();
    for (const snake of snakes) {
      if (!snake.alive) continue;
      const x = 154 + (snake.x / arenaRadius) * 145;
      const y = 154 + (snake.y / arenaRadius) * 145;
      context.fillStyle =
        snake.id === selfId ? '#ffffff' : `#${snake.color.toString(16).padStart(6, '0')}`;
      context.beginPath();
      context.arc(x, y, snake.id === selfId ? 5 : 3, 0, Math.PI * 2);
      context.fill();
    }
  }
}
