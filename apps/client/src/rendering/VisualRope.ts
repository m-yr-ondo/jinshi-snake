import { GAME, type Vec2 } from '@jinshi-snake/shared';

const CURVE_STEP = 3;
const MINIMUM_DISTANCE_SQUARED = 0.0001;

/**
 * Converts sparse head-history anchors into stable, evenly spaced render points.
 * Sampling starts at the live head, so every body point advances every frame even
 * while no new history anchor has been recorded.
 */
export function buildVisualRope(
  head: Vec2,
  trail: readonly Vec2[],
  maximumPoints = Math.max(2, trail.length),
  spacing = GAME.trailPointSpacing
): Vec2[] {
  const anchors = removeConsecutiveDuplicates([head, ...trail]);
  if (anchors.length <= 1) return anchors;

  const curve = smoothCenterline(anchors);
  return resampleByDistance(curve, Math.max(1, spacing), Math.max(2, maximumPoints));
}

function removeConsecutiveDuplicates(points: readonly Vec2[]): Vec2[] {
  const result: Vec2[] = [];
  for (const point of points) {
    const previous = result.at(-1);
    if (!previous || squaredDistance(previous, point) > MINIMUM_DISTANCE_SQUARED)
      result.push({ x: point.x, y: point.y });
  }
  return result;
}

function smoothCenterline(points: readonly Vec2[]): Vec2[] {
  if (points.length <= 2) return points.map((point) => ({ ...point }));
  const result: Vec2[] = [{ ...(points[0] ?? { x: 0, y: 0 }) }];

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    if (!start || !end) continue;
    const before = points[index - 1] ?? extrapolate(end, start);
    const after = points[index + 2] ?? extrapolate(start, end);
    const subdivisions = Math.max(
      1,
      Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / CURVE_STEP)
    );

    for (let step = 1; step <= subdivisions; step += 1) {
      result.push(centripetalCatmullRom(before, start, end, after, step / subdivisions));
    }
  }
  return result;
}

function resampleByDistance(
  points: readonly Vec2[],
  spacing: number,
  maximumPoints: number
): Vec2[] {
  const first = points[0];
  if (!first) return [];
  const result: Vec2[] = [{ ...first }];
  let previous = first;
  let distanceUntilSample = spacing;

  for (let index = 1; index < points.length && result.length < maximumPoints; index += 1) {
    const segmentEnd = points[index];
    if (!segmentEnd) continue;
    let dx = segmentEnd.x - previous.x;
    let dy = segmentEnd.y - previous.y;
    let segmentLength = Math.hypot(dx, dy);

    while (segmentLength >= distanceUntilSample && result.length < maximumPoints) {
      const ratio = distanceUntilSample / segmentLength;
      previous = { x: previous.x + dx * ratio, y: previous.y + dy * ratio };
      result.push(previous);
      dx = segmentEnd.x - previous.x;
      dy = segmentEnd.y - previous.y;
      segmentLength = Math.hypot(dx, dy);
      distanceUntilSample = spacing;
    }

    distanceUntilSample -= segmentLength;
    previous = segmentEnd;
  }

  return result;
}

function centripetalCatmullRom(
  point0: Vec2,
  point1: Vec2,
  point2: Vec2,
  point3: Vec2,
  ratio: number
): Vec2 {
  const time0 = 0;
  const time1 = time0 + knotDistance(point0, point1);
  const time2 = time1 + knotDistance(point1, point2);
  const time3 = time2 + knotDistance(point2, point3);
  const time = time1 + (time2 - time1) * ratio;

  const a1 = interpolateAt(point0, point1, time0, time1, time);
  const a2 = interpolateAt(point1, point2, time1, time2, time);
  const a3 = interpolateAt(point2, point3, time2, time3, time);
  const b1 = interpolateAt(a1, a2, time0, time2, time);
  const b2 = interpolateAt(a2, a3, time1, time3, time);
  return interpolateAt(b1, b2, time1, time2, time);
}

function knotDistance(start: Vec2, end: Vec2): number {
  return Math.max(0.001, Math.sqrt(Math.hypot(end.x - start.x, end.y - start.y)));
}

function interpolateAt(
  start: Vec2,
  end: Vec2,
  startTime: number,
  endTime: number,
  time: number
): Vec2 {
  const ratio = (time - startTime) / Math.max(0.001, endTime - startTime);
  return {
    x: start.x + (end.x - start.x) * ratio,
    y: start.y + (end.y - start.y) * ratio
  };
}

function extrapolate(from: Vec2, through: Vec2): Vec2 {
  return { x: through.x * 2 - from.x, y: through.y * 2 - from.y };
}

function squaredDistance(start: Vec2, end: Vec2): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return dx * dx + dy * dy;
}
