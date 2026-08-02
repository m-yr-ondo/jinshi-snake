# Validation record

Validation performed on 2026-08-02 with Node.js 24.

## Passed

- Prettier formatting check
- ESLint
- TypeScript type checking across all workspaces
- Production builds for the shared package, server and client
- 35 Vitest tests covering movement ownership, fixed-step timing, adaptive interpolation, collisions, lifecycle, the fixed hunter/grower bot roster, attack and growth priorities, rich death food, visual-rope continuity, the twelve-skin catalogue, skin validation and preset propagation
- Real Colyseus load run with 8 simultaneous human clients, one shared arena, exactly 15 randomly skinned bots and clean disposal after all humans disconnected
- Development readiness checks for the Vite client and Colyseus health endpoint
- Production static-client serving through the Node server

## Network comparison

The original full-snapshot implementation averaged approximately 42,881 bytes for every 15 Hz update in a one-client diagnostic.

The hunter/grower roster implementation's 5-second, 8-client load run produced:

- one shared arena containing 8 humans and exactly 15 bots, followed by clean disposal;
- 151 fixed simulation steps from 152 callbacks, with no discarded host time;
- server work averaging 1.54 ms per fixed step, with a measured 2.09 ms worst step;
- 8 one-time initializations averaging 47,397 bytes;
- 1,195 continuing deltas averaging 3,842 bytes;
- approximately 91.0% smaller continuing payloads than the measured original full snapshot;
- approximately 82.1% less continuing bandwidth even at the increased 30 Hz cadence.

Exact sizes vary with the number and length of visible snakes and the number of food events.

The F3 overlay reports actual browser FPS, worst/average frame time, adaptive interpolation delay, snapshot jitter, average buffer lead, extrapolating snake count, persistent body-segment count and latest network message size on the target PC.

## Browser test note

The Playwright multiplayer smoke test is included at `tests/e2e/multiplayer.spec.ts`. The build environment used for this release did not provide a runnable Chromium binary, so that browser-driven test could not be executed here. Install Chromium locally and run:

```bash
npx playwright install chromium
npm run test:e2e
```

The server/network path was exercised successfully by the real 8-client Colyseus load test. Deterministic client tests verify that routine server updates cannot overwrite or reconcile the locally owned human position, angle or body trail.
