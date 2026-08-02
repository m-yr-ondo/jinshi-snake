import {
  GAME,
  clamp,
  distanceSquared,
  normalizeAngle,
  type FoodEntity,
  type SnakeEntity,
  type Vec2
} from '@jinshi-snake/shared';
import type { Random } from './Random.js';

export type BotMode = 'evade' | 'hunt' | 'death-food' | 'forage' | 'wander';
export type BotArchetype =
  'hunter' | 'grower' | 'scavenger' | 'opportunist' | 'survivor' | 'balanced';

export interface BotProfile {
  archetype: BotArchetype;
  aggression: number;
  greed: number;
  bravery: number;
  reactionMinimumMs: number;
  reactionMaximumMs: number;
  commitmentMs: number;
}

export interface BotDebugState {
  mode: BotMode;
  profile: BotProfile;
  targetSnakeId?: string;
  targetFoodId?: number;
}

interface BotMemory extends BotDebugState {
  nextDecisionAt: number;
  committedUntil: number;
  wanderAngle: number;
  evasionSide: -1 | 1;
  evasionUntil: number;
  attackSide: -1 | 1;
}

const ARCHETYPES: Readonly<Record<BotArchetype, BotProfile>> = {
  hunter: {
    archetype: 'hunter',
    aggression: 0.99,
    greed: 0.42,
    bravery: 0.94,
    reactionMinimumMs: 60,
    reactionMaximumMs: 110,
    commitmentMs: 1450
  },
  grower: {
    archetype: 'grower',
    aggression: 0.12,
    greed: 1,
    bravery: 0.3,
    reactionMinimumMs: 75,
    reactionMaximumMs: 125,
    commitmentMs: 1450
  },
  scavenger: {
    archetype: 'scavenger',
    aggression: 0.4,
    greed: 0.98,
    bravery: 0.5,
    reactionMinimumMs: 105,
    reactionMaximumMs: 190,
    commitmentMs: 1250
  },
  opportunist: {
    archetype: 'opportunist',
    aggression: 0.74,
    greed: 0.82,
    bravery: 0.7,
    reactionMinimumMs: 85,
    reactionMaximumMs: 155,
    commitmentMs: 950
  },
  survivor: {
    archetype: 'survivor',
    aggression: 0.2,
    greed: 0.56,
    bravery: 0.22,
    reactionMinimumMs: 115,
    reactionMaximumMs: 210,
    commitmentMs: 800
  },
  balanced: {
    archetype: 'balanced',
    aggression: 0.56,
    greed: 0.68,
    bravery: 0.58,
    reactionMinimumMs: 95,
    reactionMaximumMs: 175,
    commitmentMs: 900
  }
};

const PROFILE_SLOTS: readonly BotArchetype[] = [
  'hunter',
  'hunter',
  'hunter',
  'hunter',
  'hunter',
  'grower',
  'grower',
  'grower',
  'scavenger',
  'opportunist',
  'survivor',
  'balanced',
  'opportunist',
  'survivor',
  'balanced'
] as const;

/**
 * Lightweight state-machine AI. It deliberately plans only every few server
 * ticks, then lets the shared turn-rate physics carry out that plan smoothly.
 */
export class BotSystem {
  private readonly memory = new Map<string, BotMemory>();

  constructor(private readonly random: Random) {}

  update(
    bot: SnakeEntity,
    snakes: Iterable<SnakeEntity>,
    food: Iterable<FoodEntity>,
    now: number
  ): void {
    const memory = this.memoryFor(bot);
    if (now < memory.nextDecisionAt) return;
    memory.nextDecisionAt =
      now + this.random.range(memory.profile.reactionMinimumMs, memory.profile.reactionMaximumMs);

    const rivals = [...snakes].filter((snake) => snake.alive && snake.id !== bot.id);
    const nearbyFood = [...food];

    if (this.steerFromBoundary(bot, memory)) return;

    const threat = this.findImmediateThreat(bot, rivals);
    if (threat) {
      this.evade(bot, memory, threat, now);
      return;
    }

    if (now < memory.committedUntil && this.continueCommittedPlan(bot, memory, rivals, nearbyFood))
      return;

    if (memory.profile.archetype === 'hunter') {
      const opportunity = this.selectPrey(bot, rivals, memory.profile);
      if (opportunity) {
        this.hunt(bot, memory, opportunity, now);
        return;
      }
    }

    const deathFood =
      memory.profile.archetype === 'grower'
        ? this.selectGrowthFood(bot, nearbyFood, true)
        : this.selectFood(bot, nearbyFood, memory.profile, true);
    if (deathFood) {
      const challenger = this.findDeathFoodChallenger(bot, deathFood, rivals);
      const willChallenge =
        challenger && memory.profile.aggression * 0.65 + memory.profile.bravery * 0.35 >= 0.58;
      if (willChallenge) {
        this.hunt(bot, memory, challenger, now);
        return;
      }
      this.seekFood(bot, memory, deathFood, now, 'death-food');
      return;
    }

    if (memory.profile.archetype === 'grower') {
      const growthFood = this.selectGrowthFood(bot, nearbyFood, false);
      if (growthFood) {
        this.seekFood(bot, memory, growthFood, now, 'forage');
        return;
      }
      this.wander(bot, memory, now);
      return;
    }

    const prey = this.selectPrey(bot, rivals, memory.profile);
    const huntImpulse = memory.profile.aggression * (0.72 + this.random.next() * 0.5);
    if (prey && huntImpulse >= 0.58) {
      this.hunt(bot, memory, prey, now);
      return;
    }

    const normalFood = this.selectFood(bot, nearbyFood, memory.profile, false);
    if (normalFood) {
      this.seekFood(bot, memory, normalFood, now, 'forage');
      return;
    }

    this.wander(bot, memory, now);
  }

  debugState(botId: string): BotDebugState | undefined {
    const memory = this.memory.get(botId);
    if (!memory) return undefined;
    return {
      mode: memory.mode,
      profile: { ...memory.profile },
      ...(memory.targetSnakeId ? { targetSnakeId: memory.targetSnakeId } : {}),
      ...(memory.targetFoodId !== undefined ? { targetFoodId: memory.targetFoodId } : {})
    };
  }

  clear(): void {
    this.memory.clear();
  }

  private memoryFor(bot: SnakeEntity): BotMemory {
    const existing = this.memory.get(bot.id);
    if (existing) return existing;
    const archetype = PROFILE_SLOTS[this.memory.size % PROFILE_SLOTS.length] ?? 'balanced';
    const template = ARCHETYPES[archetype];
    const vary = () => this.random.range(-0.045, 0.045);
    const profile: BotProfile = {
      ...template,
      aggression: clamp(template.aggression + vary(), 0.08, 1),
      greed: clamp(template.greed + vary(), 0.15, 1),
      bravery: clamp(template.bravery + vary(), 0.08, 1)
    };
    const memory: BotMemory = {
      mode: 'wander',
      profile,
      nextDecisionAt: 0,
      committedUntil: 0,
      wanderAngle: bot.angle,
      evasionSide: this.random.next() < 0.5 ? -1 : 1,
      evasionUntil: 0,
      attackSide: this.random.next() < 0.5 ? -1 : 1
    };
    this.memory.set(bot.id, memory);
    return memory;
  }

  private steerFromBoundary(bot: SnakeEntity, memory: BotMemory): boolean {
    const distanceFromCenter = Math.hypot(bot.x, bot.y);
    if (distanceFromCenter <= GAME.arenaRadius - 440) return false;
    const inward = Math.atan2(-bot.y, -bot.x);
    bot.targetAngle = normalizeAngle(inward + this.random.range(-0.1, 0.1));
    bot.boosting = false;
    this.setMode(memory, 'evade');
    return true;
  }

  private findImmediateThreat(bot: SnakeEntity, rivals: SnakeEntity[]): Vec2 | undefined {
    const headingX = Math.cos(bot.angle);
    const headingY = Math.sin(bot.angle);
    const lookAhead = bot.boosting ? 135 : 105;
    const projected = { x: bot.x + headingX * lookAhead, y: bot.y + headingY * lookAhead };
    let threat: Vec2 | undefined;
    let nearestScore = Number.POSITIVE_INFINITY;

    for (const rival of rivals) {
      for (let index = 2; index < rival.trail.length; index += 3) {
        const point = rival.trail[index];
        if (!point) continue;
        const dx = point.x - bot.x;
        const dy = point.y - bot.y;
        const forward = dx * headingX + dy * headingY;
        if (forward < -35 || forward > 210) continue;
        const score = Math.min(
          distanceSquared(bot, point),
          distanceSquared(projected, point) * 0.7
        );
        if (score < 105 * 105 && score < nearestScore) {
          nearestScore = score;
          threat = point;
        }
      }
    }
    return threat;
  }

  private evade(bot: SnakeEntity, memory: BotMemory, threat: Vec2, now: number): void {
    if (now >= memory.evasionUntil) {
      const dx = threat.x - bot.x;
      const dy = threat.y - bot.y;
      const cross = Math.cos(bot.angle) * dy - Math.sin(bot.angle) * dx;
      memory.evasionSide = cross >= 0 ? -1 : 1;
      memory.evasionUntil = now + 520;
    }
    bot.targetAngle = normalizeAngle(bot.angle + memory.evasionSide * 1.12);
    bot.boosting = bot.mass > GAME.minimumBoostMass + 24;
    memory.committedUntil = now + 260;
    this.setMode(memory, 'evade');
  }

  private continueCommittedPlan(
    bot: SnakeEntity,
    memory: BotMemory,
    rivals: SnakeEntity[],
    food: FoodEntity[]
  ): boolean {
    if (memory.targetSnakeId) {
      const target = rivals.find((snake) => snake.id === memory.targetSnakeId);
      if (target) {
        this.steerIntercept(bot, memory, target);
        return true;
      }
    }
    if (memory.targetFoodId !== undefined) {
      const target = food.find((pellet) => pellet.id === memory.targetFoodId);
      if (target) {
        this.steerToFood(bot, memory, target);
        return true;
      }
    }
    memory.committedUntil = 0;
    delete memory.targetSnakeId;
    delete memory.targetFoodId;
    return false;
  }

  private selectFood(
    bot: SnakeEntity,
    food: FoodEntity[],
    profile: BotProfile,
    deathOnly: boolean
  ): FoodEntity | undefined {
    let best: FoodEntity | undefined;
    let bestScore = 0;
    for (const pellet of food) {
      if (deathOnly !== (pellet.source === 'death')) continue;
      const distance = Math.sqrt(distanceSquared(bot, pellet));
      if (distance > (deathOnly ? GAME.botAwarenessRadius : 660)) continue;
      const sourceValue =
        pellet.source === 'death'
          ? GAME.deathFoodBotAttraction * (0.65 + profile.greed * 0.7)
          : pellet.source === 'boost'
            ? 0.72
            : 1;
      const score = (pellet.mass * sourceValue) / (distance + 90);
      if (score > bestScore) {
        bestScore = score;
        best = pellet;
      }
    }
    return best;
  }

  private selectGrowthFood(
    bot: SnakeEntity,
    food: FoodEntity[],
    deathOnly: boolean
  ): FoodEntity | undefined {
    const candidates = food.filter((pellet) => deathOnly === (pellet.source === 'death'));
    const clusterMass = new Map<string, number>();
    const clusterSize = 170;
    for (const pellet of candidates) {
      const key = `${Math.floor(pellet.x / clusterSize)}:${Math.floor(pellet.y / clusterSize)}`;
      const sourceValue = pellet.source === 'death' ? GAME.deathFoodBotAttraction : 1;
      clusterMass.set(key, (clusterMass.get(key) ?? 0) + pellet.mass * sourceValue);
    }

    let best: FoodEntity | undefined;
    let bestScore = 0;
    for (const pellet of candidates) {
      const distance = Math.sqrt(distanceSquared(bot, pellet));
      if (distance > GAME.botAwarenessRadius) continue;
      const key = `${Math.floor(pellet.x / clusterSize)}:${Math.floor(pellet.y / clusterSize)}`;
      const sourceValue = pellet.source === 'death' ? GAME.deathFoodBotAttraction : 1;
      const localMass = clusterMass.get(key) ?? pellet.mass * sourceValue;
      const score = (localMass * 0.7 + pellet.mass * sourceValue * 1.8) / (distance + 105);
      if (score > bestScore) {
        bestScore = score;
        best = pellet;
      }
    }
    return best;
  }

  private findDeathFoodChallenger(
    bot: SnakeEntity,
    target: FoodEntity,
    rivals: SnakeEntity[]
  ): SnakeEntity | undefined {
    const botDistance = Math.sqrt(distanceSquared(bot, target));
    let challenger: SnakeEntity | undefined;
    let challengerDistance = Math.min(360, botDistance + 90);
    for (const rival of rivals) {
      const distance = Math.sqrt(distanceSquared(rival, target));
      if (distance < challengerDistance) {
        challenger = rival;
        challengerDistance = distance;
      }
    }
    return challenger;
  }

  private selectPrey(
    bot: SnakeEntity,
    rivals: SnakeEntity[],
    profile: BotProfile
  ): SnakeEntity | undefined {
    let prey: SnakeEntity | undefined;
    let bestScore = 0;
    const awareness =
      profile.archetype === 'hunter' ? GAME.botAwarenessRadius * 1.42 : GAME.botAwarenessRadius;
    for (const rival of rivals) {
      const squared = distanceSquared(bot, rival);
      if (squared > awareness ** 2 || squared < 95 * 95) continue;
      const relativeMass = rival.mass / Math.max(1, bot.mass);
      if (relativeMass > 1.35 + profile.bravery * 1.2) continue;
      const distance = Math.sqrt(squared);
      const humanInterest = rival.kind === 'human' ? 1.16 : 1;
      const vulnerability = relativeMass < 0.85 ? 1.18 : 1;
      const headingAlignment =
        1 +
        Math.max(
          0,
          Math.cos(normalizeAngle(Math.atan2(rival.y - bot.y, rival.x - bot.x) - bot.angle))
        ) *
          0.24;
      const score = (humanInterest * vulnerability * headingAlignment) / (distance + 120);
      if (score > bestScore) {
        bestScore = score;
        prey = rival;
      }
    }
    return prey;
  }

  private hunt(bot: SnakeEntity, memory: BotMemory, prey: SnakeEntity, now: number): void {
    memory.targetSnakeId = prey.id;
    delete memory.targetFoodId;
    memory.committedUntil = now + memory.profile.commitmentMs;
    this.setMode(memory, 'hunt');
    this.steerIntercept(bot, memory, prey);
  }

  private steerIntercept(bot: SnakeEntity, memory: BotMemory, prey: SnakeEntity): void {
    const distance = Math.sqrt(distanceSquared(bot, prey));
    const lead = clamp(distance * 0.36, 65, 220);
    const preyHeadingX = Math.cos(prey.angle);
    const preyHeadingY = Math.sin(prey.angle);
    const perpendicularX = -preyHeadingY;
    const perpendicularY = preyHeadingX;
    const flank = 42 + memory.profile.aggression * 42;
    const aimX = prey.x + preyHeadingX * lead + perpendicularX * memory.attackSide * flank;
    const aimY = prey.y + preyHeadingY * lead + perpendicularY * memory.attackSide * flank;
    const targetAngle = Math.atan2(aimY - bot.y, aimX - bot.x);
    const alignment = Math.abs(normalizeAngle(targetAngle - bot.angle));
    const isHunter = memory.profile.archetype === 'hunter';
    bot.targetAngle = targetAngle;
    bot.boosting =
      memory.profile.aggression >= 0.55 &&
      distance > (isHunter ? 125 : 170) &&
      distance < (isHunter ? 850 : 650) &&
      alignment < (isHunter ? 0.92 : 0.72) &&
      bot.mass > GAME.minimumBoostMass + (isHunter ? 18 : 30);
  }

  private seekFood(
    bot: SnakeEntity,
    memory: BotMemory,
    target: FoodEntity,
    now: number,
    mode: 'death-food' | 'forage'
  ): void {
    memory.targetFoodId = target.id;
    delete memory.targetSnakeId;
    memory.committedUntil =
      now + memory.profile.commitmentMs * (mode === 'death-food' ? 1.25 : 0.7);
    this.setMode(memory, mode);
    this.steerToFood(bot, memory, target);
  }

  private steerToFood(bot: SnakeEntity, memory: BotMemory, target: FoodEntity): void {
    const distance = Math.sqrt(distanceSquared(bot, target));
    bot.targetAngle = Math.atan2(target.y - bot.y, target.x - bot.x);
    bot.boosting =
      target.source === 'death' &&
      memory.profile.greed >= 0.62 &&
      distance > 220 &&
      bot.mass > GAME.minimumBoostMass + 28;
  }

  private wander(bot: SnakeEntity, memory: BotMemory, now: number): void {
    const correction = normalizeAngle(bot.angle - memory.wanderAngle);
    memory.wanderAngle = normalizeAngle(
      memory.wanderAngle + correction * 0.3 + this.random.range(-0.24, 0.24)
    );
    bot.targetAngle = memory.wanderAngle;
    bot.boosting = false;
    memory.committedUntil = now + 420;
    delete memory.targetSnakeId;
    delete memory.targetFoodId;
    this.setMode(memory, 'wander');
  }

  private setMode(memory: BotMemory, mode: BotMode): void {
    memory.mode = mode;
    if (mode !== 'hunt') delete memory.targetSnakeId;
    if (mode !== 'death-food' && mode !== 'forage') delete memory.targetFoodId;
  }
}
