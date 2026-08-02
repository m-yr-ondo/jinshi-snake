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
  it('assigns a deliberate mixture of personalities', () => {
    const system = new BotSystem(new Random(12));
    const bots = Array.from({ length: GAME.botTarget }, (_, index) =>
      snake(`bot-${index}`, 'bot', index * 20, 0)
    );
    for (const bot of bots) system.update(bot, [bot], [], 1000);
    const archetypes = new Set(
      bots.map((bot) => system.debugState(bot.id)?.profile.archetype).filter(Boolean)
    );
    expect(archetypes).toEqual(
      new Set(['hunter', 'scavenger', 'opportunist', 'survivor', 'balanced'])
    );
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
    const first = snake('profile-slot', 'bot', -1000, -1000);
    secondSystem.update(first, [first], [], 1000);
    const scavenger = snake('scavenger', 'bot', 0, 0);
    secondSystem.update(scavenger, [scavenger], [ambient, richFood], 1000);
    expect(secondSystem.debugState(scavenger.id)?.profile.archetype).toBe('scavenger');
    expect(secondSystem.debugState(scavenger.id)?.mode).toBe('death-food');
    expect(secondSystem.debugState(scavenger.id)?.targetFoodId).toBe(richFood.id);
  });
});
