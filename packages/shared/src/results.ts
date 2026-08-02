export interface SnakeLifeResult {
  eventId: string;
  lifeId: string;
  sessionId: string;
  playerId: string;
  killerPlayerId?: string;
  deathReason: 'snake' | 'head-to-head' | 'boundary' | 'invalid-state';
  massAtDeath: number;
  peakMass: number;
  kills: number;
  foodMassConsumed: number;
  survivalMs: number;
  startedAt: string;
  endedAt: string;
}

export interface SnakeSessionResult {
  eventId: string;
  sessionId: string;
  playerId: string;
  lives: number;
  kills: number;
  deaths: number;
  peakMass: number;
  foodMassConsumed: number;
  connectedMs: number;
  startedAt: string;
  endedAt: string;
}
