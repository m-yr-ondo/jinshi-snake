import { GAME, type FoodEntity, type SnakeEntity } from '@jinshi-snake/shared';
import { describe, expect, it } from 'vitest';
import { BotSystem } from '../src/simulation/BotSystem.js';
import { Random } from '../src/simulation/Random.js';

function snake(
  id: string,
  kind: SnakeEntity['kind'],
  x: number,
  y: number,
  angle = 0
): SnakeEntity {
  return {
    id,
    playerId: id,
    name: id,
    kind,
    skinId: 'neon-tide',
    color: 0x62e6ff,
    x,
    y,
    angle,
    targetAngle: angle,
    mass: 90,
    kills: 0,
    deaths: 0,
    alive: true,
    boosting: false,
    protectedUntil: 0,
    spawnedAt: 0,
    respawnAt: 0,
    lastMovementSequence: -1,
    lastMovementAt: 0,
    lastBoostPelletAt: 0,
    trail: Array.from({ length: 24 }, (_, index) => ({
      x: x - Math.cos(angle) * index * GAME.trailPointSpacing,
      y: y - Math.sin(angle) * index * GAME.trailPointSpacing
    }))
  };
}

function food(id: number, x: number, mass: number, source: FoodEntity['source']): FoodEntity {
  return { id, x, y: 0, mass, source, color: 0xff5ca8 };
}

describe('bot decision system', () => {
  it('assigns five hunters, three growers and seven standard personalities', () => {
    const system = new BotSystem(new Random(12));
    const bots = Array.from({ length: GAME.botTarget }, (_, index) =>
      snake(`bot-${index}`, 'bot', index * 20, 0)
    );
    for (const bot of bots) system.update(bot, [bot], [], 1000);
    const archetypes = bots.map((bot) => system.debugState(bot.id)?.profile.archetype);
    expect(archetypes.filter((archetype) => archetype === 'hunter')).toHaveLength(5);
    expect(archetypes.filter((archetype) => archetype === 'grower')).toHaveLength(3);
    expect(
      archetypes.filter((archetype) => archetype !== 'hunter' && archetype !== 'grower')
    ).toHaveLength(7);
  });

  it('has aggressive bots intercept humans and other snakes', () => {
    const system = new BotSystem(new Random(22));
    const hunter = snake('hunter', 'bot', 0, 0);
    const human = snake('human', 'human', 520, 0, Math.PI / 2);
    system.update(hunter, [hunter, human], [], 1000);
    const state = system.debugState(hunter.id);
    expect(state?.profile.archetype).toBe('hunter');
    expect(state?.mode).toBe('hunt');
    expect(state?.targetSnakeId).toBe(human.id);
    expect(Math.abs(hunter.targetAngle)).toBeGreaterThan(0.01);

    const secondHunter = snake('second-hunter', 'bot', 0, 200);
    const botPrey = snake('bot-prey', 'bot', 610, 200, Math.PI / 2);
    system.update(secondHunter, [secondHunter, botPrey], [], 1000);
    expect(system.debugState(secondHunter.id)?.profile.archetype).toBe('hunter');
    expect(system.debugState(secondHunter.id)?.targetSnakeId).toBe(botPrey.id);
  });

  it('strongly prefers rich death food and challenges a closer rival', () => {
    const system = new BotSystem(new Random(35));
    const hunter = snake('hunter', 'bot', 0, 0);
    const rival = snake('rival', 'bot', 510, 80, Math.PI / 2);
    const richFood = food(1, 620, GAME.deathFoodMinimumMass, 'death');
    const ambient = food(2, 75, GAME.foodMass, 'ambient');
    system.update(hunter, [hunter, rival], [ambient, richFood], 1000);
    expect(system.debugState(hunter.id)?.mode).toBe('hunt');
    expect(system.debugState(hunter.id)?.targetSnakeId).toBe(rival.id);

    const secondSystem = new BotSystem(new Random(35));
    for (let index = 0; index < 5; index += 1) {
      const slot = snake(`profile-slot-${index}`, 'bot', -1000, -1000);
      secondSystem.update(slot, [slot], [], 1000);
    }
    const grower = snake('grower', 'bot', 0, 0);
    secondSystem.update(grower, [grower], [ambient, richFood], 1000);
    expect(secondSystem.debugState(grower.id)?.profile.archetype).toBe('grower');
    expect(secondSystem.debugState(grower.id)?.mode).toBe('death-food');
    expect(secondSystem.debugState(grower.id)?.targetFoodId).toBe(richFood.id);
  });

  it('has growers ignore prey and pursue food-rich clusters', () => {
    const system = new BotSystem(new Random(48));
    for (let index = 0; index < 5; index += 1) {
      const slot = snake(`hunter-slot-${index}`, 'bot', -1000, -1000);
      system.update(slot, [slot], [], 1000);
    }

    const grower = snake('growth-slot', 'bot', 0, 0);
    const prey = snake('tempting-prey', 'human', 260, 300);
    const nearbyPellet = food(20, 90, GAME.foodMass, 'ambient');
    const cluster = Array.from({ length: 8 }, (_, index) =>
      food(30 + index, 355 + index * 8, GAME.foodMass, 'ambient')
    );
    system.update(grower, [grower, prey], [nearbyPellet, ...cluster], 1000);

    const state = system.debugState(grower.id);
    expect(state?.profile.archetype).toBe('grower');
    expect(state?.mode).toBe('forage');
    expect(state?.targetSnakeId).toBeUndefined();
    expect(cluster.some((pellet) => pellet.id === state?.targetFoodId)).toBe(true);
  });
});
