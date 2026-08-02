import { describe, expect, it } from 'vitest';
import { GAME } from '@jinshi-snake/shared';
import { DeltaBuilder } from '../src/networking/DeltaBuilder.js';
import { ArenaSimulation } from '../src/simulation/ArenaSimulation.js';

function setup() {
  const simulation = new ArenaSimulation({ seed: 71 });
  simulation.start(1000);
  simulation.addHuman('human', { playerId: 'human_001', displayName: 'Network Human' }, 1000);
  return { simulation, builder: new DeltaBuilder(simulation) };
}

describe('event-delta networking', () => {
  it('sends one full initialization followed by compact motion and trail-head deltas', () => {
    const { simulation, builder } = setup();
    const first = builder.forClient('human', 1100);
    expect(first.kind).toBe('init');
    if (first.kind !== 'init') return;
    expect(first.payload.food.length).toBeGreaterThan(0);
    expect(first.payload.snakes[0]?.trail.length).toBeGreaterThan(0);

    simulation.step(1 / GAME.tickRate, 1200);
    const second = builder.forClient('human', 1200);
    expect(second.kind).toBe('delta');
    if (second.kind !== 'delta') return;
    expect(second.payload.snakeMotions.length).toBeGreaterThan(0);
    expect(second.payload.snakeMotions.every((motion) => !('trail' in motion))).toBe(true);
    expect(second.payload.snakeMotions.every((motion) => Number.isFinite(motion.trailHead.x))).toBe(
      true
    );
    expect(second.payload.foodAdds.length).toBeLessThan(first.payload.food.length);
  });

  it('reports food additions once and forgets client state on disconnect', () => {
    const { simulation, builder } = setup();
    builder.forClient('human', 1100);
    const human = simulation.snakes.get('human')!;
    const pellet = simulation.foodSystem.spawn({ x: human.x + 30, y: human.y + 30 }, 2, 'death');
    const firstDelta = builder.forClient('human', 1200);
    expect(firstDelta.kind).toBe('delta');
    if (firstDelta.kind !== 'delta') return;
    expect(firstDelta.payload.foodAdds.some((food) => food.id === pellet.id)).toBe(true);
    const nextDelta = builder.forClient('human', 1300);
    expect(nextDelta.kind).toBe('delta');
    if (nextDelta.kind !== 'delta') return;
    expect(nextDelta.payload.foodAdds.some((food) => food.id === pellet.id)).toBe(false);

    builder.forgetClient('human');
    expect(builder.forClient('human', 1400).kind).toBe('init');
  });

  it('acknowledges the latest accepted human movement', () => {
    const { simulation, builder } = setup();
    const human = simulation.snakes.get('human')!;
    expect(
      simulation.applyMovement(
        'human',
        {
          sequence: 7,
          x: human.x + 8,
          y: human.y,
          angle: human.angle,
          boosting: false,
          clientTime: 1110
        },
        1110
      )
    ).toBe(true);
    const initialization = builder.forClient('human', 1120);
    expect(initialization.kind).toBe('init');
    if (initialization.kind !== 'init') return;
    expect(
      initialization.payload.snakes.find((snake) => snake.id === 'human')?.acknowledgedMovement
    ).toBe(7);
  });
});
