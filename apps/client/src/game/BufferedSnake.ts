import {
  advanceHead,
  GAME,
  distanceSquared,
  massToTrailPoints,
  type PlayerMovementMessage,
  type SnakeMotionSnapshot,
  type SnakeSnapshot,
  type Vec2
} from '@jinshi-snake/shared';

interface TimedMotion extends SnakeMotionSnapshot {
  time: number;
}

export interface SteeringInput {
  targetAngle: number;
  boosting: boolean;
}

export interface RemoteTimingSample {
  bufferLeadMs: number;
  extrapolating: boolean;
}

/**
 * The local human owns its rendered motion. Server updates only contribute shared
 * game outcomes such as mass, death and protection. Remote snakes interpolate
 * accepted server motion. Both use the same client-side visual trail, recorded
 * from the already-smoothed rendered head.
 */
export class BufferedSnake {
  private identity!: Pick<SnakeSnapshot, 'id' | 'name' | 'kind' | 'skinId' | 'color'>;
  private latest!: SnakeMotionSnapshot;
  private readonly motions: TimedMotion[] = [];
  private readonly path: Vec2[] = [];
  private localMotion?: SnakeMotionSnapshot;
  private remoteTiming: RemoteTimingSample = { bufferLeadMs: 0, extrapolating: false };

  constructor(snapshot: SnakeSnapshot, serverTime: number) {
    this.reset(snapshot, serverTime);
  }

  reset(snapshot: SnakeSnapshot, serverTime: number): void {
    this.identity = {
      id: snapshot.id,
      name: snapshot.name,
      kind: snapshot.kind,
      skinId: snapshot.skinId,
      color: snapshot.color
    };
    this.latest = toMotion(snapshot);
    this.motions.length = 0;
    this.motions.push({ ...this.latest, time: serverTime });
    this.path.length = 0;
    this.path.push(...snapshot.trail.map((point) => ({ ...point })));
    this.localMotion = { ...this.latest };
    this.remoteTiming = { bufferLeadMs: 0, extrapolating: false };
  }

  ingest(motion: SnakeMotionSnapshot, serverTime: number, local: boolean): void {
    this.latest = motion;
    this.motions.push({ ...motion, time: serverTime });
    if (this.motions.length > 24) this.motions.splice(0, this.motions.length - 24);

    if (local && !motion.alive) this.localMotion = { ...motion };
  }

  render(
    serverNow: number,
    deltaSeconds: number,
    local: boolean,
    input?: SteeringInput,
    interpolationDelayMs: number = GAME.interpolationDelayMs
  ): SnakeSnapshot {
    const motion = local
      ? this.advanceLocal(deltaSeconds, input)
      : this.interpolateRemote(serverNow - interpolationDelayMs);
    this.updateVisualTrail(motion, local);
    return {
      ...this.identity,
      ...motion,
      trail: this.path.map((point) => ({ ...point }))
    };
  }

  timing(): RemoteTimingSample {
    return { ...this.remoteTiming };
  }

  movement(sequence: number, clientTime: number): PlayerMovementMessage | undefined {
    if (!this.localMotion?.alive) return undefined;
    return {
      sequence,
      x: this.localMotion.x,
      y: this.localMotion.y,
      angle: this.localMotion.angle,
      boosting: this.localMotion.boosting,
      clientTime
    };
  }

  private advanceLocal(deltaSeconds: number, input?: SteeringInput): SnakeMotionSnapshot {
    if (!this.localMotion || !this.latest.alive) {
      this.localMotion = { ...this.latest };
      return this.localMotion;
    }

    const boosting = Boolean(input?.boosting && this.latest.mass > GAME.minimumBoostMass);
    const next = advanceHead(
      this.localMotion,
      input?.targetAngle ?? this.localMotion.angle,
      boosting,
      deltaSeconds
    );
    this.localMotion = {
      ...this.latest,
      ...next,
      boosting
    };
    return this.localMotion;
  }

  private updateVisualTrail(motion: SnakeMotionSnapshot, local: boolean): void {
    if (!motion.alive) return;
    this.recordVisualTrailPoint(motion);
    const desired = Math.min(
      GAME.maximumTrailPoints,
      local
        ? massToTrailPoints(motion.mass, GAME.trailPointSpacing)
        : Math.max(2, motion.trailLength)
    );
    if (this.path.length > desired) this.path.length = desired;
  }

  private recordVisualTrailPoint(point: Vec2): void {
    const first = this.path[0];
    if (!first) {
      this.path.unshift({ x: point.x, y: point.y });
      return;
    }

    const dx = point.x - first.x;
    const dy = point.y - first.y;
    const distance = Math.sqrt(distanceSquared(first, point));
    const additions = Math.min(
      GAME.maximumTrailPoints,
      Math.floor(distance / GAME.trailPointSpacing)
    );
    if (additions === 0 || distance === 0) return;

    const newestFirst: Vec2[] = [];
    for (let step = additions; step >= 1; step -= 1) {
      const ratio = (step * GAME.trailPointSpacing) / distance;
      newestFirst.push({ x: first.x + dx * ratio, y: first.y + dy * ratio });
    }
    this.path.unshift(...newestFirst);
  }

  private interpolateRemote(targetTime: number): SnakeMotionSnapshot {
    const newest = this.motions.at(-1);
    if (!newest) return this.latest;
    const bufferLeadMs = newest.time - targetTime;
    if (this.motions.length === 1) {
      this.remoteTiming = { bufferLeadMs, extrapolating: bufferLeadMs < 0 };
      return this.latest;
    }

    if (targetTime >= newest.time) return this.extrapolateRemote(targetTime);

    let before = this.motions[0] ?? { ...this.latest, time: targetTime };
    let after = newest;
    for (let index = 1; index < this.motions.length; index += 1) {
      const candidate = this.motions[index];
      if (!candidate) continue;
      if (candidate.time >= targetTime) {
        after = candidate;
        before = this.motions[index - 1] ?? candidate;
        break;
      }
    }
    const span = Math.max(1, after.time - before.time);
    const ratio = Math.max(0, Math.min(1, (targetTime - before.time) / span));
    this.remoteTiming = { bufferLeadMs, extrapolating: false };
    return {
      ...after,
      x: before.x + (after.x - before.x) * ratio,
      y: before.y + (after.y - before.y) * ratio,
      angle: interpolateAngle(before.angle, after.angle, ratio),
      mass: before.mass + (after.mass - before.mass) * ratio
    };
  }

  private extrapolateRemote(targetTime: number): SnakeMotionSnapshot {
    const newest = this.motions.at(-1) ?? { ...this.latest, time: targetTime };
    const previous = this.motions.at(-2);
    const requestedMs = Math.max(0, targetTime - newest.time);
    const extrapolationMs = Math.min(requestedMs, GAME.maximumExtrapolationMs);
    this.remoteTiming = { bufferLeadMs: -requestedMs, extrapolating: requestedMs > 0 };
    if (!previous || !newest.alive || extrapolationMs === 0) return newest;

    const sampleMs = Math.max(1, newest.time - previous.time);
    const ratio = extrapolationMs / sampleMs;
    const maximumDistance =
      (newest.boosting ? GAME.boostSpeed : GAME.baseSpeed) * (extrapolationMs / 1000) * 1.2;
    const rawX = (newest.x - previous.x) * ratio;
    const rawY = (newest.y - previous.y) * ratio;
    const rawDistance = Math.hypot(rawX, rawY);
    const distanceScale = rawDistance > maximumDistance ? maximumDistance / rawDistance : 1;
    const angularDelta = angleDelta(previous.angle, newest.angle);
    const maximumAngle = GAME.maximumTurnRate * (extrapolationMs / 1000);
    const projectedAngle =
      newest.angle + Math.max(-maximumAngle, Math.min(maximumAngle, angularDelta * ratio));
    return {
      ...newest,
      x: newest.x + rawX * distanceScale,
      y: newest.y + rawY * distanceScale,
      angle: projectedAngle
    };
  }
}

function toMotion(snake: SnakeSnapshot): SnakeMotionSnapshot {
  return {
    id: snake.id,
    x: snake.x,
    y: snake.y,
    angle: snake.angle,
    mass: snake.mass,
    kills: snake.kills,
    deaths: snake.deaths,
    alive: snake.alive,
    boosting: snake.boosting,
    protected: snake.protected,
    respawnAt: snake.respawnAt,
    acknowledgedMovement: snake.acknowledgedMovement,
    trailHead: { ...(snake.trail[0] ?? { x: snake.x, y: snake.y }) },
    trailLength: snake.trail.length
  };
}

function interpolateAngle(before: number, after: number, ratio: number): number {
  return before + angleDelta(before, after) * ratio;
}

function angleDelta(before: number, after: number): number {
  let delta = (after - before) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}
