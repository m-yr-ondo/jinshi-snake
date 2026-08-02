# Jinshi Snake

Jinshi Snake is an original multiplayer snake arena built for a trusted Jinshi friend group. The first human automatically starts one shared arena, every later human joins it, and exactly fifteen bots remain active while at least one human is connected. The arena is destroyed when the final human leaves.

The production build runs as a Discord Activity with server-side OAuth verification. Direct browser play remains available for local development only. Jinshi bot statistics integration is a later milestone.

## Features

- Endless shared arena with no room codes or match countdown
- Mouse steering and hold-to-boost controls
- Immediately responsive client-owned movement and body trails for human snakes
- Fifteen server-owned bots: five hunters, three leaderboard-focused growers and seven mixed personalities
- Fifteen active bots with hunter, scavenger, opportunist, survivor and balanced personalities
- Bot-on-human and bot-on-bot intercept attacks, predictive avoidance and committed goals
- Ambient food, boost pellets and larger nutrient-rich food dropped by dead snakes
- Smooth persistent capsule-chain bodies with equal head/body width and tail-only taper
- Twelve original multi-colour preset skins with player previews and random bot assignment
- Live mass and kills, top-ten leaderboard and minimap
- Area-of-interest enter/leave deltas and spatial-hash collision queries
- Fixed-step 30 Hz bot simulation with adaptive remote interpolation
- Original fixed 3.2 rad/s steering, viewport culling and no local reconciliation
- F3 overlay for FPS, frame time, network timing, extrapolation and message size
- Movement-history bodies and stable batched food rendering
- Verified Discord OAuth identity and Activity channel context in production
- Automatic cleanup when the last human disconnects
- Unit, lifecycle, simulation and browser multiplayer tests
- Configurable headless multiplayer load client

## Architecture

```text
apps/client      PixiJS + Vite browser client
apps/server      Colyseus shared-world server, bots and outcome simulation
packages/shared  Protocol, constants, geometry and integration-facing types
tests/e2e        Playwright multiplayer smoke test
docs             Rules, networking, bots and future integration notes
```

Each trusted human client simulates and renders its own position, angle and body trail, then sends that sequenced movement state to the server at 30 Hz. The server applies generous speed and bounds checks to catch corrupted states, but it never sends routine position corrections back into the local renderer. The server remains responsible for all shared outcomes and simulates the fifteen bots at 30 Hz.

Each client receives one area-of-interest initialization followed by 30 Hz movement, trail-head and entity deltas. Remote humans and bots use an adaptive 90–180 ms jitter buffer, up to 50 ms of bounded extrapolation during brief packet gaps, and a separately smoothed authoritative body path. Full trails are sent only on initialization, respawn or area re-entry.

The server loop uses its own monotonic fixed-step clock rather than Colyseus's mutable room-clock delta. This keeps bot speed and turning stable even if framework timers or the Node event loop fire early or late. The health endpoint exposes simulation steps, callbacks, snapshots, average/worst tick cost and discarded stall time.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- A modern desktop browser with WebGL

## Install and run

```bash
npm install
cp .env.example .env
npm run dev
```

Open <http://localhost:5174>. The Colyseus server and health endpoint run on <http://localhost:2568>.

Open several browser tabs and enter different names. All tabs join the same arena. Closing all human tabs disposes the arena; opening the game again creates a fresh world.

## Controls

- Move the mouse: steer
- Hold Space, the primary mouse button or the on-screen **BOOST** control: boost
- Boosting is available only above the minimum mass and consumes mass
- Press F3: toggle the performance overlay (or launch with `?debug`)

## Commands

```bash
npm run dev          # server and client
npm run typecheck    # strict TypeScript validation
npm test             # shared and server unit tests
npm run test:e2e     # two-browser multiplayer smoke test
npm run lint         # ESLint
npm run format:check # Prettier verification
npm run build        # production server and client
npm run loadtest     # headless clients against a running server
```

Install the Playwright browser once before the first browser smoke test:

```bash
npx playwright install chromium
```

Load-test options:

```bash
LOADTEST_CLIENTS=8 LOADTEST_DURATION_MS=30000 npm run loadtest
```

## Environment

| Variable          | Default                 | Purpose                                                    |
| ----------------- | ----------------------- | ---------------------------------------------------------- |
| `PORT`            | `2568`                  | Server port                                                |
| `HOST`            | `127.0.0.1`             | Server bind address                                        |
| `CLIENT_ORIGIN`   | `http://localhost:5174` | Development CORS origin                                    |
| `MAX_HUMANS`      | `32`                    | Operational safety limit; does not create another arena    |
| `NODE_ENV`        | `development`           | Enables production static serving when set to `production` |
| `GAME_SEED`       | random                  | Optional deterministic simulation seed                     |
| `VITE_SERVER_URL` | inferred                | Optional browser server endpoint                           |

Production also requires `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` and a long random `JWT_SECRET` in the server `.env`. Set `VITE_DISCORD_CLIENT_ID` in `apps/client/.env.production` before building the Activity frontend. Never commit either environment file.

`MAX_HUMANS` is a protection limit chosen for the host. The product has no fixed small-player game mode and does not split humans across multiple arenas.

## Production build

```bash
npm run build
```

Build only after `apps/client/.env.production` contains the public Discord client ID. The production server requires the Discord and JWT secrets documented below and rejects unverified local-browser identities.

## Validation checklist

1. Start `npm run dev`.
2. Choose a preset skin, join and confirm its pattern appears continuously along the snake.
3. Confirm fifteen bots are active with varied random preset skins.
4. Join from a second tab and confirm both players retain their selected skins.
5. Steer, eat, grow and boost.
6. Hit a body or boundary and confirm the death/respawn flow.
7. Close one tab and confirm the remaining player continues.
8. Close the final human tab and verify the room disappears from Colyseus matchmaking.
9. Join again and confirm mass, food and leaderboard begin from a fresh world.

## Security boundary

Production exchanges Discord OAuth codes on the server, verifies guild membership and signs a short-lived room token. The room derives the player ID and display name from that verified token rather than trusting browser-supplied identity fields. Movement is deliberately trust-based because this is a private friend-group game; clients still cannot submit mass, kills, deaths, food or leaderboard results. The game server must never write directly to MongoDB—future statistics will be delivered to Jinshi through a localhost-only secret-authenticated API with idempotent event IDs.

## License

MIT. The shipped game uses original procedural visuals and contains no Slither.io code, protocol, art, logos, maps or audio.
