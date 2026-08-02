import { describe, expect, it } from 'vitest';
import { buildVisualRope } from '../src/rendering/VisualRope.js';

describe('visual rope resampling', () => {
  it('advances every body sample when the head moves between history insertions', () => {
    const trail = [
      { x: 0, y: 0 },
      { x: -8, y: 0 },
      { x: -16, y: 0 },
      { x: -24, y: 0 }
    ];
    const before = buildVisualRope({ x: 3, y: 0 }, trail, 4);
    const after = buildVisualRope({ x: 4, y: 0 }, trail, 4);

    expect(before).toHaveLength(4);
    expect(after).toHaveLength(4);
    for (let index = 0; index < before.length; index += 1) {
      expect((after[index]?.x ?? 0) - (before[index]?.x ?? 0)).toBeCloseTo(1, 4);
    }
  });

  it('does not jump when the newest history anchor is inserted', () => {
    const before = buildVisualRope(
      { x: 7.99, y: 0 },
      [
        { x: 0, y: 0 },
        { x: -8, y: 0 },
        { x: -16, y: 0 },
        { x: -24, y: 0 }
      ],
      4
    );
    const after = buildVisualRope(
      { x: 8, y: 0 },
      [
        { x: 8, y: 0 },
        { x: 0, y: 0 },
        { x: -8, y: 0 },
        { x: -16, y: 0 }
      ],
      4
    );

    for (let index = 0; index < before.length; index += 1) {
      expect(Math.abs((after[index]?.x ?? 0) - (before[index]?.x ?? 0))).toBeLessThan(0.02);
    }
  });

  it('keeps curved samples finite and approximately evenly spaced', () => {
    const points = buildVisualRope(
      { x: 8, y: 8 },
      [
        { x: 8, y: 0 },
        { x: 0, y: 0 },
        { x: -8, y: 0 },
        { x: -16, y: 0 }
      ],
      5
    );

    expect(points).toHaveLength(5);
    for (let index = 1; index < points.length; index += 1) {
      const before = points[index - 1];
      const after = points[index];
      expect(before && after).toBeTruthy();
      const distance = Math.hypot(
        (after?.x ?? 0) - (before?.x ?? 0),
        (after?.y ?? 0) - (before?.y ?? 0)
      );
      expect(Number.isFinite(distance)).toBe(true);
      expect(distance).toBeGreaterThan(6);
      expect(distance).toBeLessThanOrEqual(8.01);
    }
  });
});
