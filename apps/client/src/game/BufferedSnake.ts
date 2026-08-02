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
 * accepted server motion and consume authoritative trail nodes.
 */
export class BufferedSnake {
  private identity!: Pick<SnakeSnapshot, 'id' | 'name' | 'kind' | 'color'>;
  private latest!: SnakeMotionSnapshot;
  private readonly motions: TimedMotion[] = [];
  private readonly path: Vec2[] = [];
  private readonly displayPath: Vec2[] = [];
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
      color: snapshot.color
    };
    this.latest = toMotion(snapshot);
    this.motions.length = 0;
    this.motions.push({ ...this.latest, time: serverTime });
    this.path.length = 0;
    this.path.push(...snapshot.trail.map((point) => ({ ...point })));
    this.displayPath.length = 0;
    this.displayPath.push(...this.path.map((point) => ({ ...point })));
    this.localMotion = { ...this.latest };
    this.remoteTiming = { bufferLeadMs: 0, extrapolating: false };
  }

  ingest(motion: SnakeMotionSnapshot, serverTime: number, local: boolean): void {
    this.latest = motion;
    this.motions.push({ ...motion, time: serverTime });
    if (this.motions.length > 24) this.motions.splice(0, this.motions.length - 24);

    if (local) {
      if (!motion.alive) this.localMotion = { ...motion };
      return;
    }

    const first = this.path[0];
    if (!first || distanceSquared(first, motion.trailHead) >= (GAME.trailPointSpacing * 0.5) ** 2)
      this.path.unshift({ ...motion.trailHead });
    if (this.path.length > motion.trailLength) this.path.length = motion.trailLength;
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
    return {
      ...this.identity,
      ...motion,
      trail: (local ? this.path : this.smoothRemotePath(deltaSeconds)).map((point) => ({
        ...point
      }))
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
    this.recordLocalTrailPoint(this.localMotion);
    const desired = Math.min(
      GAME.maximumTrailPoints,
      massToTrailPoints(this.latest.mass, GAME.trailPointSpacing)
    );
    if (this.path.length > desired) this.path.length = desired;
    return this.localMotion;
  }

  private recordLocalTrailPoint(point: Vec2): void {
    const first = this.path[0];
    if (!first || distanceSquared(first, point) >= GAME.trailPointSpacing ** 2)
      this.path.unshift({ x: point.x, y: point.y });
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

  private smoothRemotePath(deltaSeconds: number): Vec2[] {
    if (this.displayPath.length > this.path.length) this.displayPath.length = this.path.length;
    while (this.displayPath.length < this.path.length) {
      const fallback = this.displayPath.at(-1) ??
        this.path[this.displayPath.length] ?? { x: 0, y: 0 };
      this.displayPath.push({ ...fallback });
    }
    const ratio = 1 - Math.exp(-18 * Math.max(0, deltaSeconds));
    for (let index = 0; index < this.path.length; index += 1) {
      const target = this.path[index];
      const display = this.displayPath[index];
      if (!target || !display) continue;
      display.x += (target.x - display.x) * ratio;
      display.y += (target.y - display.y) * ratio;
    }
    return this.displayPath;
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
