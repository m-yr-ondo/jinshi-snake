import type { FoodEntity, LeaderboardEntry, SnakeKind, Vec2 } from './entities.js';

export interface JoinOptions {
  playerId: string;
  displayName: string;
  skinId?: string;
  guildId?: string;
  channelId?: string;
}

export interface PlayerMovementMessage {
  sequence: number;
  x: number;
  y: number;
  angle: number;
  boosting: boolean;
  clientTime: number;
}

export interface SnakeSnapshot {
  id: string;
  name: string;
  kind: SnakeKind;
  skinId: string;
  color: number;
  x: number;
  y: number;
  angle: number;
  mass: number;
  kills: number;
  deaths: number;
  alive: boolean;
  boosting: boolean;
  protected: boolean;
  respawnAt: number;
  acknowledgedMovement: number;
  trail: Vec2[];
}

export interface WorldSnapshot {
  serverTime: number;
  tick: number;
  selfId: string;
  arenaRadius: number;
  snakes: SnakeSnapshot[];
  food: FoodEntity[];
  leaderboard: LeaderboardEntry[];
  humanCount: number;
  botCount: number;
}

export interface SnakeMotionSnapshot {
  id: string;
  x: number;
  y: number;
  angle: number;
  mass: number;
  kills: number;
  deaths: number;
  alive: boolean;
  boosting: boolean;
  protected: boolean;
  respawnAt: number;
  acknowledgedMovement: number;
  trailHead: Vec2;
  trailLength: number;
}

export interface WorldMetadata {
  leaderboard: LeaderboardEntry[];
  humanCount: number;
  botCount: number;
}

export interface WorldInit extends WorldMetadata {
  serverTime: number;
  tick: number;
  selfId: string;
  arenaRadius: number;
  snakes: SnakeSnapshot[];
  food: FoodEntity[];
}

export interface WorldDelta {
  serverTime: number;
  tick: number;
  snakeMotions: SnakeMotionSnapshot[];
  snakeEnters: SnakeSnapshot[];
  snakeResets: SnakeSnapshot[];
  snakeLeaves: string[];
  foodAdds: FoodEntity[];
  foodRemoves: number[];
  metadata?: WorldMetadata;
}

export interface WelcomeMessage {
  snakeId: string;
  playerId: string;
  arenaRadius: number;
}

export interface DeathMessage {
  reason: 'snake' | 'head-to-head' | 'boundary' | 'invalid-state';
  killerName?: string;
  respawnAt: number;
}

export interface ServerNotice {
  message: string;
  level: 'info' | 'warning' | 'error';
}

export const MESSAGE = {
  ready: 'ready',
  movement: 'movement',
  worldInit: 'world-init',
  worldDelta: 'world-delta',
  welcome: 'welcome',
  death: 'death',
  notice: 'notice'
} as const;
