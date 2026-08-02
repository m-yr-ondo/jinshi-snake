import { describe, expect, it } from 'vitest';
import {
  advanceHead,
  GAME,
  massToTrailPoints,
  normalizeAngle,
  pointSegmentDistanceSquared,
  rotateTowards
} from '../src/index.js';

describe('shared geometry', () => {
  it('normalizes angles and rejects non-finite input', () => {
    expect(normalizeAngle(Math.PI * 3)).toBeCloseTo(Math.PI);
    expect(normalizeAngle(Number.NaN)).toBe(0);
  });

  it('rotates no faster than the configured delta', () => {
    expect(rotateTowards(0, Math.PI, 0.2)).toBeCloseTo(0.2);
    expect(rotateTowards(0, -Math.PI / 2, 0.3)).toBeCloseTo(-0.3);
  });

  it('computes point-to-segment distance', () => {
    expect(pointSegmentDistanceSquared({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(9);
    expect(pointSegmentDistanceSquared({ x: -2, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(4);
  });

  it('maps mass to a bounded positive trail length', () => {
    expect(massToTrailPoints(50)).toBeGreaterThan(10);
    expect(massToTrailPoints(100)).toBeGreaterThan(massToTrailPoints(50));
  });
});

describe('original head movement', () => {
  it('uses the original fixed turn rate and forward speed', () => {
    const next = advanceHead({ x: 0, y: 0, angle: 0 }, Math.PI / 2, false, 0.1);
    expect(next.angle).toBeCloseTo(GAME.maximumTurnRate * 0.1);
    expect(Math.hypot(next.x, next.y)).toBeCloseTo(GAME.baseSpeed * 0.1);
  });
});
