import { describe, expect, it } from 'vitest';
import { GAME, type SnakeMotionSnapshot, type SnakeSnapshot } from '@jinshi-snake/shared';
import { BufferedSnake } from '../src/game/BufferedSnake.js';

function snake(x = 0): SnakeSnapshot {
  return {
    id: 'snake',
    name: 'Snake',
    kind: 'human',
    skinId: 'neon-tide',
    color: 0x62e6ff,
    x,
    y: 0,
    angle: 0,
    mass: 50,
    kills: 0,
    deaths: 0,
    alive: true,
    boosting: false,
    protected: false,
    respawnAt: 0,
    acknowledgedMovement: -1,
    trail: Array.from({ length: 18 }, (_, index) => ({ x: x - index * 8, y: 0 }))
  };
}

function motion(x: number, trailX = x): SnakeMotionSnapshot {
  const source = snake(x);
  return {
    id: source.id,
    x,
    y: source.y,
    angle: source.angle,
    mass: source.mass,
    kills: source.kills,
    deaths: source.deaths,
    alive: source.alive,
    boosting: source.boosting,
    protected: source.protected,
    respawnAt: source.respawnAt,
    acknowledgedMovement: source.acknowledgedMovement,
    trailHead: { x: trailX, y: 0 },
    trailLength: source.trail.length
  };
}

describe('trusted-client movement', () => {
  it('records the interpolated remote head instead of chasing authoritative trail indices', () => {
    const buffered = new BufferedSnake(snake(0), 1000);
    buffered.ingest(motion(100, -500), 1100, false);
    const rendered = buffered.render(1050 + GAME.interpolationDelayMs, 1 / 60, false);
    expect(rendered.x).toBeCloseTo(50, 4);
    expect(rendered.trail[0]?.x).toBeGreaterThan(40);
    expect(rendered.trail[0]?.x).toBeLessThan(50);
  });

  it('briefly extrapolates instead of freezing when the remote buffer underruns', () => {
    const buffered = new BufferedSnake(snake(0), 1000);
    buffered.ingest(motion(10, 8), 1100, false);
    const rendered = buffered.render(1220 + GAME.interpolationDelayMs, 1 / 60, false);
    expect(rendered.x).toBeCloseTo(15, 4);
    expect(buffered.timing().extrapolating).toBe(true);
    expect(buffered.timing().bufferLeadMs).toBe(-120);
  });

  it('keeps local motion responsive and never pulls it toward stale server coordinates', () => {
    const buffered = new BufferedSnake(snake(0), 1000);
    const first = buffered.render(1000, 0.1, true, { targetAngle: 0, boosting: false });
    expect(first.x).toBeCloseTo(GAME.baseSpeed * 0.1, 4);

    buffered.ingest({ ...motion(5), angle: 1, mass: 80 }, 1100, true);
    const second = buffered.render(1100, 0.1, true, { targetAngle: 0, boosting: false });
    expect(second.x).toBeCloseTo(GAME.baseSpeed * 0.2, 4);
    expect(second.angle).toBeCloseTo(0, 4);
    expect(second.mass).toBe(80);
  });

  it('serializes the locally rendered state for the server', () => {
    const buffered = new BufferedSnake(snake(0), 1000);
    const rendered = buffered.render(1000, 0.1, true, {
      targetAngle: Math.PI / 2,
      boosting: false
    });
    const movement = buffered.movement(4, 1200);
    expect(movement?.sequence).toBe(4);
    expect(movement?.x).toBeCloseTo(rendered.x, 4);
    expect(movement?.y).toBeCloseTo(rendered.y, 4);
    expect(movement?.angle).toBeCloseTo(rendered.angle, 4);
  });
});
