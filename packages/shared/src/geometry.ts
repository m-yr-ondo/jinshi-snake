import type { Vec2 } from './entities.js';
import { GAME } from './constants.js';

export const TAU = Math.PI * 2;

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

export function normalizeAngle(angle: number): number {
  if (!Number.isFinite(angle)) return 0;
  let result = angle % TAU;
  if (result > Math.PI) result -= TAU;
  if (result < -Math.PI) result += TAU;
  return result;
}

export function rotateTowards(current: number, target: number, maximumDelta: number): number {
  const delta = normalizeAngle(target - current);
  return normalizeAngle(current + clamp(delta, -maximumDelta, maximumDelta));
}

export function distanceSquared(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.sqrt(distanceSquared(a, b));
}

export function pointSegmentDistanceSquared(point: Vec2, start: Vec2, end: Vec2): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return distanceSquared(point, start);
  const t = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared, 0, 1);
  const projected = { x: start.x + t * dx, y: start.y + t * dy };
  return distanceSquared(point, projected);
}

export function massToTrailPoints(mass: number, spacing = 8): number {
  return Math.max(8, Math.round((mass * 2.4) / spacing) + 10);
}

export function massToRadius(mass: number, base = 9): number {
  return base + Math.min(14, Math.log2(Math.max(1, mass) / 25) * 2.4);
}

/** Small snakes turn sharply; added mass and boost progressively widen the turn radius. */
export function advanceHead(
  state: Vec2 & { angle: number },
  targetAngle: number,
  boosting: boolean,
  deltaSeconds: number
): Vec2 & { angle: number } {
  const angle = rotateTowards(
    state.angle,
    targetAngle,
    GAME.maximumTurnRate * Math.max(0, deltaSeconds)
  );
  const speed = boosting ? GAME.boostSpeed : GAME.baseSpeed;
  return {
    x: state.x + Math.cos(angle) * speed * deltaSeconds,
    y: state.y + Math.sin(angle) * speed * deltaSeconds,
    angle: normalizeAngle(angle)
  };
}

export function finiteVec(value: unknown): value is Vec2 {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Vec2>;
  return Number.isFinite(candidate.x) && Number.isFinite(candidate.y);
}
