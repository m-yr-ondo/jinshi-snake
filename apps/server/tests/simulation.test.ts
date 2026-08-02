import { describe, expect, it } from 'vitest';
import { GAME, SNAKE_SKINS } from '@jinshi-snake/shared';
import { ArenaSimulation } from '../src/simulation/ArenaSimulation.js';

function create(seed = 12) {
  const simulation = new ArenaSimulation({ seed });
  simulation.start(1000);
  simulation.addHuman('human', { playerId: 'human_001', displayName: 'Human' }, 1000);
  return simulation;
}

describe('arena simulation', () => {
  it('accepts plausible client movement and rejects invalid or duplicate states', () => {
    const simulation = create();
    const snake = simulation.snakes.get('human')!;
    expect(
      simulation.applyMovement(
        'human',
        {
          sequence: 1,
          x: snake.x + 10,
          y: snake.y,
          angle: snake.angle,
          boosting: false,
          clientTime: 1
        },
        1100
      )
    ).toBe(true);
    expect(
      simulation.applyMovement(
        'human',
        {
          sequence: 1,
          x: snake.x + 10,
          y: snake.y,
          angle: snake.angle,
          boosting: false,
          clientTime: 2
        },
        1200
      )
    ).toBe(false);
    expect(
      simulation.applyMovement(
        'human',
        {
          sequence: 2,
          x: Number.NaN,
          y: snake.y,
          angle: snake.angle,
          boosting: false,
          clientTime: 3
        },
        1300
      )
    ).toBe(false);
  });

  it('accepts human movement, grows from food and consumes mass while boosting', () => {
    const simulation = create(22);
    const snake = simulation.snakes.get('human')!;
    const destination = { x: snake.x + 10, y: snake.y };
    simulation.foodSystem.spawn(destination, 10, 'death');
    simulation.applyMovement(
      'human',
      { sequence: 1, ...destination, angle: snake.angle, boosting: false, clientTime: 1900 },
      1900
    );
    simulation.step(1 / GAME.tickRate, 2000);
    expect(snake.x).toBe(destination.x);
    expect(snake.mass).toBeGreaterThan(GAME.initialMass);
    snake.mass = 100;
    snake.boosting = true;
    simulation.step(1, 3000);
    expect(snake.mass).toBeLessThan(100);
  });

  it('keeps the configured bot population active after repeated simulation', () => {
    const simulation = create(35);
    const bot = [...simulation.snakes.values()].find((snake) => snake.kind === 'bot')!;
    bot.alive = false;
    simulation.ensureBotCount(GAME.botTarget, 1900);
    expect(bot.alive).toBe(true);
    for (let tick = 0; tick < 150; tick += 1)
      simulation.step(1 / GAME.tickRate, 2000 + tick * (1000 / GAME.tickRate));
    expect(simulation.botCount).toBe(GAME.botTarget);
    const validSkinIds = new Set<string>(SNAKE_SKINS.map((skin) => skin.id));
    const botSkinIds = [...simulation.snakes.values()]
      .filter((snake) => snake.kind === 'bot')
      .map((snake) => snake.skinId);
    expect(botSkinIds.every((skinId) => validSkinIds.has(skinId))).toBe(true);
    expect(new Set(botSkinIds).size).toBeGreaterThan(1);
  });

  it("preserves a player's selected preset skin", () => {
    const simulation = new ArenaSimulation({ seed: 38 });
    simulation.start(1000);
    const human = simulation.addHuman(
      'styled-human',
      { playerId: 'styled_human', displayName: 'Styled Human', skinId: 'jinshi' },
      1000
    );
    expect(human.skinId).toBe('jinshi');
    expect(
      simulation.snapshotFor(human.id, 1100).snakes.find((snake) => snake.id === human.id)?.skinId
    ).toBe('jinshi');
  });

  it('caps food storage during long-running death and boost activity', () => {
    const simulation = create(41);
    for (let index = 0; index < GAME.maximumFood + 100; index += 1) {
      simulation.foodSystem.spawn({ x: index, y: 0 }, 1, 'death');
    }
    expect(simulation.foodSystem.food.size).toBe(GAME.maximumFood);
  });

  it('builds area-of-interest snapshots without exposing the full food world', () => {
    const simulation = create(44);
    const snapshot = simulation.snapshotFor('human', 2000);
    expect(snapshot.selfId).toBe('human');
    expect(snapshot.botCount).toBe(GAME.botTarget);
    expect(snapshot.food.length).toBeLessThan(simulation.foodSystem.food.size);
  });

  it('turns a dead body into rich food and respawns humans at minimum size', () => {
    const simulation = create(48);
    const human = simulation.snakes.get('human')!;
    human.x = GAME.arenaRadius;
    human.y = 0;
    simulation.step(1 / GAME.tickRate, 2000);
    const deathFood = [...simulation.foodSystem.food.values()].filter(
      (pellet) => pellet.source === 'death'
    );
    expect(deathFood.length).toBeGreaterThan(0);
    expect(deathFood.every((pellet) => pellet.mass >= GAME.deathFoodMinimumMass)).toBe(true);
    expect(human.alive).toBe(false);

    simulation.step(1 / GAME.tickRate, 2000 + GAME.respawnDelayMs);
    expect(human.alive).toBe(true);
    expect(human.mass).toBe(GAME.respawnMass);
  });
});
