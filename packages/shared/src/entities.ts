export interface Vec2 {
  x: number;
  y: number;
}

export type SnakeKind = 'human' | 'bot';

export interface SnakeEntity {
  id: string;
  playerId: string;
  name: string;
  kind: SnakeKind;
  skinId: string;
  color: number;
  x: number;
  y: number;
  angle: number;
  targetAngle: number;
  mass: number;
  kills: number;
  deaths: number;
  alive: boolean;
  boosting: boolean;
  protectedUntil: number;
  spawnedAt: number;
  respawnAt: number;
  lastMovementSequence: number;
  lastMovementAt: number;
  lastBoostPelletAt: number;
  trail: Vec2[];
}

export interface FoodEntity {
  id: number;
  x: number;
  y: number;
  mass: number;
  color: number;
  source: 'ambient' | 'death' | 'boost';
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  mass: number;
  kills: number;
  survivalMs: number;
  kind: SnakeKind;
}
