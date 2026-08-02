import {
  getSnakeSkin,
  massToRadius,
  skinColorAtDistance,
  type SnakeSnapshot,
  type Vec2
} from '@jinshi-snake/shared';
import { Container, Graphics, Text } from 'pixi.js';
import { buildVisualRope } from './VisualRope.js';

const VISUAL_BASE_RADIUS = 10;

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

interface CapsuleLayer {
  container: Container;
  linkContainer: Container;
  jointContainer: Container;
  links: Graphics[];
  joints: Graphics[];
}

interface SnakeView {
  container: Container;
  shadow: CapsuleLayer;
  body: CapsuleLayer;
  details: Graphics;
  label: Text;
  bodyDirty: boolean;
  renderedTrailLength: number;
  renderedHeadX: number;
  renderedHeadY: number;
  renderedTrailHeadX: number;
  renderedTrailHeadY: number;
  renderedMass: number;
  renderedSkinId: string;
  renderedProtected: boolean;
}

/**
 * Persistent rectangles bridged by circular joints form true rounded capsules.
 * Sparse history anchors are curved and resampled from the live head every frame.
 */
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

      const radius = massToRadius(snake.mass, VISUAL_BASE_RADIUS);
      view.label.text = snake.id === selfId ? `${snake.name} • you` : snake.name;
      view.label.position.set(snake.x, snake.y - radius - 18);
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
    const shadow = createCapsuleLayer();
    const body = createCapsuleLayer();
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
    container.addChild(shadow.container, body.container, details, label);
    this.container.addChild(container);

    const view: SnakeView = {
      container,
      shadow,
      body,
      details,
      label,
      bodyDirty: true,
      renderedTrailLength: -1,
      renderedHeadX: Number.NaN,
      renderedHeadY: Number.NaN,
      renderedTrailHeadX: Number.NaN,
      renderedTrailHeadY: Number.NaN,
      renderedMass: Number.NaN,
      renderedSkinId: '',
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
      view.renderedHeadX === snake.x &&
      view.renderedHeadY === snake.y &&
      view.renderedTrailHeadX === first?.x &&
      view.renderedTrailHeadY === first?.y &&
      view.renderedMass === snake.mass &&
      view.renderedSkinId === snake.skinId &&
      view.renderedProtected === snake.protected;
    if (unchanged) return;

    const points = buildVisualRope(
      { x: snake.x, y: snake.y },
      snake.trail,
      Math.max(2, snake.trail.length)
    );
    const linkCount = Math.max(0, points.length - 1);
    ensureCapsuleCount(view.shadow, linkCount);
    ensureCapsuleCount(view.body, linkCount);

    const baseRadius = massToRadius(snake.mass, VISUAL_BASE_RADIUS);
    const skin = getSnakeSkin(snake.skinId);
    const bodyAlpha = snake.protected ? 0.55 : 0.98;
    let travelled = 0;

    for (let index = 0; index < view.body.links.length; index += 1) {
      const start = points[index];
      const end = points[index + 1];
      const active = index < linkCount && start !== undefined && end !== undefined;
      setCapsuleVisible(view.shadow, index, active);
      setCapsuleVisible(view.body, index, active);
      if (!active || !start || !end) continue;

      const length = Math.hypot(end.x - start.x, end.y - start.y);
      const startRadius = baseRadius * tailScale(index, linkCount);
      const endRadius = baseRadius * tailScale(index + 1, linkCount);
      const linkRadius = (startRadius + endRadius) / 2;
      const linkColor =
        index === 0 ? skin.headColor : skinColorAtDistance(skin, travelled + length / 2);
      travelled += length;
      const jointColor = skinColorAtDistance(skin, travelled);

      positionCapsule(view.shadow, index, start, end, linkRadius + 1.6, 3, 5, endRadius + 1.6);
      tintCapsule(view.shadow, index, 0x000000, 0x000000, 0.24);

      positionCapsule(view.body, index, start, end, linkRadius, 0, 0, endRadius);
      tintCapsule(view.body, index, linkColor, jointColor, bodyAlpha);
    }

    view.bodyDirty = false;
    view.renderedTrailLength = snake.trail.length;
    view.renderedHeadX = snake.x;
    view.renderedHeadY = snake.y;
    view.renderedTrailHeadX = first?.x ?? Number.NaN;
    view.renderedTrailHeadY = first?.y ?? Number.NaN;
    view.renderedMass = snake.mass;
    view.renderedSkinId = snake.skinId;
    view.renderedProtected = snake.protected;
  }

  private drawHead(graphics: Graphics, snake: SnakeSnapshot): void {
    graphics.clear();
    const radius = massToRadius(snake.mass, VISUAL_BASE_RADIUS);
    const skin = getSnakeSkin(snake.skinId);
    const alpha = snake.protected ? 0.55 : 1;

    graphics.circle(snake.x + 3, snake.y + 5, radius + 1.5).fill({
      color: 0x000000,
      alpha: 0.24
    });
    graphics.circle(snake.x, snake.y, radius + 1.8).fill({
      color: skin.glowColor,
      alpha: snake.protected ? 0.07 : 0.14
    });
    graphics.circle(snake.x, snake.y, radius).fill({ color: skin.headColor, alpha });

    const sideX = Math.cos(snake.angle + Math.PI / 2) * radius * 0.4;
    const sideY = Math.sin(snake.angle + Math.PI / 2) * radius * 0.4;
    const frontX = Math.cos(snake.angle) * radius * 0.55;
    const frontY = Math.sin(snake.angle) * radius * 0.55;
    for (const side of [-1, 1]) {
      const eyeX = snake.x + frontX + sideX * side;
      const eyeY = snake.y + frontY + sideY * side;
      graphics.circle(eyeX, eyeY, radius * 0.24).fill({ color: 0xffffff, alpha });
      graphics
        .circle(eyeX + Math.cos(snake.angle) * 2, eyeY + Math.sin(snake.angle) * 2, radius * 0.11)
        .fill({ color: 0x07101f, alpha });
    }
  }
}

function createCapsuleLayer(): CapsuleLayer {
  const container = new Container();
  const linkContainer = new Container();
  const jointContainer = new Container();
  container.addChild(linkContainer, jointContainer);
  return { container, linkContainer, jointContainer, links: [], joints: [] };
}

function ensureCapsuleCount(layer: CapsuleLayer, count: number): void {
  while (layer.links.length < count) {
    const link = new Graphics().rect(0, -1, 1, 2).fill(0xffffff);
    const joint = new Graphics().circle(0, 0, 1).fill(0xffffff);
    layer.linkContainer.addChild(link);
    layer.jointContainer.addChild(joint);
    layer.links.push(link);
    layer.joints.push(joint);
  }
}

function setCapsuleVisible(layer: CapsuleLayer, index: number, visible: boolean): void {
  const link = layer.links[index];
  const joint = layer.joints[index];
  if (link) link.visible = visible;
  if (joint) joint.visible = visible;
}

function positionCapsule(
  layer: CapsuleLayer,
  index: number,
  start: Vec2,
  end: Vec2,
  linkRadius: number,
  offsetX: number,
  offsetY: number,
  jointRadius = linkRadius
): void {
  const link = layer.links[index];
  const joint = layer.joints[index];
  if (!link || !joint) return;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  link.position.set(start.x + offsetX, start.y + offsetY);
  link.rotation = Math.atan2(dy, dx);
  link.scale.set(Math.max(0.01, Math.hypot(dx, dy)), linkRadius);
  joint.position.set(end.x + offsetX, end.y + offsetY);
  joint.scale.set(jointRadius);
}

function tintCapsule(
  layer: CapsuleLayer,
  index: number,
  linkColor: number,
  jointColor: number,
  alpha: number
): void {
  const link = layer.links[index];
  const joint = layer.joints[index];
  if (!link || !joint) return;
  link.tint = linkColor;
  link.alpha = alpha;
  joint.tint = jointColor;
  joint.alpha = alpha;
}

function tailScale(index: number, linkCount: number): number {
  if (linkCount <= 1) return 1;
  const progress = index / linkCount;
  if (progress <= 0.84) return 1;
  const tail = Math.min(1, (progress - 0.84) / 0.16);
  const smooth = tail * tail * (3 - 2 * tail);
  return 1 - smooth * 0.68;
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
