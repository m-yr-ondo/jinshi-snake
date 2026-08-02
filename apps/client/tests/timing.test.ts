import { describe, expect, it } from 'vitest';
import { GAME, type WorldDelta, type WorldInit } from '@jinshi-snake/shared';
import { WorldModel } from '../src/game/WorldModel.js';

const initialization: WorldInit = {
  serverTime: 1000,
  tick: 0,
  selfId: 'self',
  arenaRadius: GAME.arenaRadius,
  snakes: [],
  food: [],
  leaderboard: [],
  humanCount: 1,
  botCount: GAME.botTarget
};

function delta(serverTime: number, tick: number): WorldDelta {
  return {
    serverTime,
    tick,
    snakeMotions: [],
    snakeEnters: [],
    snakeResets: [],
    snakeLeaves: [],
    foodAdds: [],
    foodRemoves: []
  };
}

describe('adaptive network timing', () => {
  it('increases interpolation delay after a large arrival-jitter sample', () => {
    const model = new WorldModel();
    model.initialize(initialization, 1000);
    model.apply(delta(1033, 1), 1200);
    expect(model.timing.snapshotJitterMs).toBeGreaterThan(15);
    expect(model.timing.interpolationDelayMs).toBeGreaterThan(GAME.interpolationDelayMs);
  });
});
