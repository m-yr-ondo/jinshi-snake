import { Client, type Room } from '@colyseus/sdk';
import {
  advanceHead,
  GAME,
  MESSAGE,
  type SnakeSnapshot,
  type WorldDelta,
  type WorldInit
} from '@jinshi-snake/shared';

const endpoint = process.env.LOADTEST_ENDPOINT ?? 'http://localhost:2568';
const clientCount = Math.max(1, Number(process.env.LOADTEST_CLIENTS ?? 8));
const durationMs = Math.max(1000, Number(process.env.LOADTEST_DURATION_MS ?? 30_000));
const rooms: Room[] = [];
let initializations = 0;
let deltas = 0;
let initializationBytes = 0;
let deltaBytes = 0;
let maximumHumansSeen = 0;
let invalidBotMessages = 0;
const roomIds = new Set<string>();
const movementTimers: ReturnType<typeof setInterval>[] = [];

for (let index = 0; index < clientCount; index += 1) {
  const client = new Client(endpoint);
  const room = await client.joinOrCreate('snake', {
    playerId: `loadtest_${index.toString().padStart(3, '0')}`,
    displayName: `Load ${index + 1}`
  });
  let sequence = 0;
  let state: { x: number; y: number; angle: number } | undefined;
  let startingAngle = 0;
  const acceptReset = (snake: SnakeSnapshot | undefined) => {
    if (!snake) return;
    state = { x: snake.x, y: snake.y, angle: snake.angle };
    startingAngle = snake.angle;
  };
  roomIds.add(room.roomId);
  room.onMessage(MESSAGE.worldInit, (message: WorldInit) => {
    initializations += 1;
    initializationBytes += Buffer.byteLength(JSON.stringify(message));
    maximumHumansSeen = Math.max(maximumHumansSeen, message.humanCount);
    if (message.botCount !== GAME.botTarget) invalidBotMessages += 1;
    acceptReset(message.snakes.find((snake) => snake.id === message.selfId));
  });
  room.onMessage(MESSAGE.worldDelta, (message: WorldDelta) => {
    deltas += 1;
    deltaBytes += Buffer.byteLength(JSON.stringify(message));
    if (message.metadata) {
      maximumHumansSeen = Math.max(maximumHumansSeen, message.metadata.humanCount);
      if (message.metadata.botCount !== GAME.botTarget) invalidBotMessages += 1;
    }
    acceptReset(message.snakeResets.find((snake) => snake.id === room.sessionId));
  });
  room.onMessage(MESSAGE.death, () => undefined);
  movementTimers.push(
    setInterval(() => {
      if (!state) return;
      const targetAngle = startingAngle + Math.sin(sequence / 90) * 1.5;
      state = advanceHead(state, targetAngle, false, 1 / GAME.tickRate);
      room.send(MESSAGE.movement, {
        sequence: ++sequence,
        ...state,
        boosting: false,
        clientTime: Date.now()
      });
    }, 1000 / GAME.tickRate)
  );
  room.send(MESSAGE.ready);
  rooms.push(room);
}

console.log(`Connected ${rooms.length} load clients to ${endpoint} for ${durationMs}ms.`);
await new Promise((resolve) => setTimeout(resolve, durationMs));
const activeHealthResponse = await fetch(`${endpoint}/health`);
const activeHealth = (await activeHealthResponse.json()) as {
  arena: {
    active: boolean;
    humans: number;
    bots: number;
    tickAverageMs: number;
    tickWorstMs: number;
    catchUpSteps: number;
    discardedTimeMs: number;
    simulationCallbacks: number;
    simulationSteps: number;
    snapshotsSent: number;
  };
};
for (const timer of movementTimers) clearInterval(timer);
await Promise.all(rooms.map((room) => room.leave()));
await new Promise((resolve) => setTimeout(resolve, 250));
const healthResponse = await fetch(`${endpoint}/health`);
const health = (await healthResponse.json()) as {
  arena: { active: boolean; humans: number; bots: number };
};
if (roomIds.size !== 1) throw new Error(`Expected one arena; observed ${roomIds.size}`);
if (initializations !== clientCount)
  throw new Error(`Expected ${clientCount} initializations; observed ${initializations}`);
if (deltas === 0) throw new Error('No world deltas were received');
if (maximumHumansSeen !== clientCount)
  throw new Error(`Expected ${clientCount} humans in one arena; observed ${maximumHumansSeen}`);
if (invalidBotMessages > 0)
  throw new Error(`${invalidBotMessages} messages did not contain ${GAME.botTarget} active bots`);
if (health.arena.active || health.arena.humans !== 0 || health.arena.bots !== 0)
  throw new Error('Arena remained active after every human left');

console.log(
  [
    `Load test complete: one arena, ${maximumHumansSeen} humans, ${GAME.botTarget} bots, clean disposal.`,
    `${initializations} initializations averaging ${Math.round(initializationBytes / initializations)} bytes;`,
    `${deltas} deltas averaging ${Math.round(deltaBytes / deltas)} bytes.`,
    `Server ticks averaged ${activeHealth.arena.tickAverageMs.toFixed(2)}ms`,
    `(worst ${activeHealth.arena.tickWorstMs.toFixed(2)}ms; ${activeHealth.arena.discardedTimeMs.toFixed(1)}ms discarded).`,
    `${activeHealth.arena.simulationSteps} fixed steps from`,
    `${activeHealth.arena.simulationCallbacks} callbacks; ${activeHealth.arena.snapshotsSent} snapshots sent.`
  ].join(' ')
);
