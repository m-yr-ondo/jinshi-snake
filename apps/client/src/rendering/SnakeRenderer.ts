import { GAME, massToRadius, type SnakeSnapshot, type Vec2 } from '@jinshi-snake/shared';
import { Container, Graphics, Text } from 'pixi.js';

export interface SnakeViewport {
  minimumX: number;
  maximumX: number;
  minimumY: number;
  maximumY: number;
}

export interface SnakeRenderStats {
  visibleSnakes: number;
  bodySegments: number;
}

interface SnakeView {
  container: Container;
  shadowLayer: Container;
  bodyLayer: Container;
  shadowSegments: Graphics[];
  bodySegments: Graphics[];
  details: Graphics;
  label: Text;
  bodyDirty: boolean;
  renderedTrailLength: number;
  renderedHeadX: number;
  renderedHeadY: number;
  renderedMass: number;
  renderedColor: number;
  renderedProtected: boolean;
}

/** Persistent overlapping circles preserve the original thick, tapered body. */
export class SnakeRenderer {
  readonly container = new Container();
  private readonly views = new Map<string, SnakeView>();

  render(snakes: SnakeSnapshot[], selfId: string, viewport: SnakeViewport): SnakeRenderStats {
    const activeIds = new Set<string>();
    let visibleSnakes = 0;
    let bodySegments = 0;

    for (const snake of snakes) {
      activeIds.add(snake.id);
      const view = this.getView(snake);
      const visible = snake.alive && intersectsViewport(snake, viewport);
      view.container.visible = visible;
      if (!visible) {
        view.bodyDirty = true;
        continue;
      }

      visibleSnakes += 1;
      bodySegments += snake.trail.length;
      this.drawBody(view, snake);
      this.drawHead(view.details, snake);

      const headRadius = massToRadius(snake.mass, GAME.headBaseRadius);
      view.label.text = snake.id === selfId ? `${snake.name} • you` : snake.name;
      view.label.position.set(snake.x, snake.y - headRadius - 18);
    }

    for (const [id, view] of this.views) {
      if (activeIds.has(id)) continue;
      view.container.destroy({ children: true });
      this.views.delete(id);
    }
    return { visibleSnakes, bodySegments };
  }

  private getView(snake: SnakeSnapshot): SnakeView {
    const existing = this.views.get(snake.id);
    if (existing) return existing;

    const container = new Container();
    const shadowLayer = new Container();
    const bodyLayer = new Container();
    const details = new Graphics();
    const label = new Text({
      text: snake.name,
      style: {
        fill: 0xffffff,
        fontSize: 13,
        fontWeight: '600',
        dropShadow: { color: 0x000000, alpha: 0.8, distance: 2, blur: 3 }
      }
    });
    label.anchor.set(0.5);
    container.addChild(shadowLayer, bodyLayer, details, label);
    this.container.addChild(container);

    const view = {
      container,
      shadowLayer,
      bodyLayer,
      shadowSegments: [],
      bodySegments: [],
      details,
      label,
      bodyDirty: true,
      renderedTrailLength: -1,
      renderedHeadX: Number.NaN,
      renderedHeadY: Number.NaN,
      renderedMass: Number.NaN,
      renderedColor: -1,
      renderedProtected: false
    };
    this.views.set(snake.id, view);
    return view;
  }

  private drawBody(view: SnakeView, snake: SnakeSnapshot): void {
    const first = snake.trail[0];
    const unchanged =
      !view.bodyDirty &&
      view.renderedTrailLength === snake.trail.length &&
      view.renderedHeadX === first?.x &&
      view.renderedHeadY === first?.y &&
      view.renderedMass === snake.mass &&
      view.renderedColor === snake.color &&
      view.renderedProtected === snake.protected;
    if (unchanged) return;

    this.ensureSegmentCount(view, snake.trail.length);
    const bodyRadius = massToRadius(snake.mass, GAME.bodyBaseRadius);
    const alpha = snake.protected ? 0.55 : 0.96;

    for (let index = 0; index < view.bodySegments.length; index += 1) {
      const body = view.bodySegments[index]!;
      const shadow = view.shadowSegments[index]!;
      const point = snake.trail[index];
      const active = index < snake.trail.length && point !== undefined;
      body.visible = active;
      shadow.visible = active;
      if (!active || !point) continue;

      const taper = Math.max(0.35, 1 - (index / Math.max(8, snake.trail.length)) * 0.45);
      const radius = bodyRadius * taper;
      body.position.set(point.x, point.y);
      body.scale.set(radius);
      body.tint = snake.color;
      body.alpha = alpha;
      shadow.position.set(point.x + 3, point.y + 5);
      shadow.scale.set(radius);
    }

    view.bodyDirty = false;
    view.renderedTrailLength = snake.trail.length;
    view.renderedHeadX = first?.x ?? Number.NaN;
    view.renderedHeadY = first?.y ?? Number.NaN;
    view.renderedMass = snake.mass;
    view.renderedColor = snake.color;
    view.renderedProtected = snake.protected;
  }

  private ensureSegmentCount(view: SnakeView, count: number): void {
    while (view.bodySegments.length < count) {
      const shadow = new Graphics().circle(0, 0, 1).fill({ color: 0x000000, alpha: 0.22 });
      const body = new Graphics().circle(0, 0, 1).fill(0xffffff);
      view.shadowLayer.addChild(shadow);
      view.bodyLayer.addChild(body);
      view.shadowSegments.push(shadow);
      view.bodySegments.push(body);
    }
  }

  private drawHead(graphics: Graphics, snake: SnakeSnapshot): void {
    graphics.clear();
    const headRadius = massToRadius(snake.mass, GAME.headBaseRadius);
    graphics.circle(snake.x + 3, snake.y + 5, headRadius).fill({
      color: 0x000000,
      alpha: 0.24
    });
    graphics.circle(snake.x, snake.y, headRadius).fill({ color: snake.color });

    const sideX = Math.cos(snake.angle + Math.PI / 2) * headRadius * 0.42;
    const sideY = Math.sin(snake.angle + Math.PI / 2) * headRadius * 0.42;
    const frontX = Math.cos(snake.angle) * headRadius * 0.58;
    const frontY = Math.sin(snake.angle) * headRadius * 0.58;
    for (const side of [-1, 1]) {
      const eyeX = snake.x + frontX + sideX * side;
      const eyeY = snake.y + frontY + sideY * side;
      graphics.circle(eyeX, eyeY, headRadius * 0.26).fill(0xffffff);
      graphics
        .circle(
          eyeX + Math.cos(snake.angle) * 2,
          eyeY + Math.sin(snake.angle) * 2,
          headRadius * 0.12
        )
        .fill(0x07101f);
    }
  }
}

function intersectsViewport(snake: SnakeSnapshot, viewport: SnakeViewport): boolean {
  const margin = 160;
  return [snake, ...snake.trail].some((point: Vec2) => inside(point, viewport, margin));
}

function inside(point: Vec2, viewport: SnakeViewport, margin: number): boolean {
  return (
    point.x >= viewport.minimumX - margin &&
    point.x <= viewport.maximumX + margin &&
    point.y >= viewport.minimumY - margin &&
    point.y <= viewport.maximumY + margin
  );
}
