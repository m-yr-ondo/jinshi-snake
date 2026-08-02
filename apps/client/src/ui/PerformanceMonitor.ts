import type { SnakeRenderStats } from '../rendering/SnakeRenderer.js';
import type { NetworkTimingStats } from '../game/WorldModel.js';

export class PerformanceMonitor {
  readonly element = document.createElement('div');
  private elapsed = 0;
  private frames = 0;
  private worstFrameMs = 0;
  private lastNetworkBytes = 0;
  private stats: SnakeRenderStats = { visibleSnakes: 0, bodySegments: 0 };
  private timing: NetworkTimingStats = {
    interpolationDelayMs: 0,
    snapshotJitterMs: 0,
    averageBufferLeadMs: 0,
    extrapolatingSnakes: 0,
    remoteSnakes: 0
  };

  constructor() {
    this.element.className = 'performance panel';
    this.element.classList.toggle('visible', new URLSearchParams(location.search).has('debug'));
    window.addEventListener('keydown', (event) => {
      if (event.code === 'F3') {
        event.preventDefault();
        this.element.classList.toggle('visible');
      }
    });
  }

  recordNetwork(message: unknown): void {
    this.lastNetworkBytes = new TextEncoder().encode(JSON.stringify(message)).byteLength;
  }

  update(deltaSeconds: number, stats: SnakeRenderStats, timing: NetworkTimingStats): void {
    const frameMs = deltaSeconds * 1000;
    this.elapsed += deltaSeconds;
    this.frames += 1;
    this.worstFrameMs = Math.max(this.worstFrameMs, frameMs);
    this.stats = stats;
    this.timing = timing;
    if (this.elapsed < 0.5) return;
    const fps = Math.round(this.frames / this.elapsed);
    const averageFrameMs = (this.elapsed * 1000) / this.frames;
    this.element.innerHTML = [
      `<strong>${fps} FPS</strong> · ${averageFrameMs.toFixed(1)} ms avg`,
      `${this.worstFrameMs.toFixed(1)} ms worst`,
      `${this.stats.visibleSnakes} snakes · ${this.stats.bodySegments} body segments`,
      `${this.timing.interpolationDelayMs.toFixed(0)} ms delay · ${this.timing.snapshotJitterMs.toFixed(1)} ms jitter`,
      `${this.timing.averageBufferLeadMs.toFixed(0)} ms buffer · ${this.timing.extrapolatingSnakes}/${this.timing.remoteSnakes} extrapolating`,
      `${this.lastNetworkBytes.toLocaleString()} B latest network message`,
      '<span>F3 toggles diagnostics</span>'
    ].join('<br>');
    this.elapsed = 0;
    this.frames = 0;
    this.worstFrameMs = 0;
  }
}
