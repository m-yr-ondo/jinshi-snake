# Networking and ownership

## Trusted friend-group model

Jinshi Snake is intended for a small private Discord friend group. Human movement therefore uses a deliberately simple client-owned model instead of rollback/replay prediction or continuous server reconciliation.

Each human client runs the shared `advanceHead` step at display-frame frequency using the original fixed turn rate, sends its current position, angle and boost state at 30 Hz, and renders that local state directly. Routine server motion snapshots never overwrite the local head or historical trail.

The server remains the only authority for:

- fifteen bot simulations;
- food creation and consumption;
- mass and boost cost;
- collision results;
- kills, deaths and respawns;
- arena lifecycle, leaderboard and future Jinshi result events.

Incoming human movement receives sequence, finite-number, generous speed and arena-bound checks. These checks protect against broken clients and accidental teleportation; they are not intended as competitive anti-cheat.

## Event-delta protocol

After registering its handlers, the client sends `ready`. The server then sends one `world-init` containing visible snakes with complete body trails, visible food, arena settings and metadata.

Later 30 Hz `world-delta` messages contain:

- accepted head motion and shared gameplay state;
- the newest authoritative trail point and current trail length;
- complete snake data on area entry or respawn;
- snake IDs leaving the area of interest;
- food additions and removals;
- leaderboard and player counts at 2 Hz or when counts change.

Complete trails and food collections are not retransmitted every update. WebSocket delivery is ordered and reliable, so remote clients can append authoritative trail heads and trim to the server-provided length.

## Rendering

The local human records its own movement trail at the original eight-world-unit spacing. Remote snakes interpolate accepted server head motions through an adaptive 90–180 ms buffer. The delay rises quickly when snapshot arrival jitter increases and falls slowly after the connection stabilizes. If the render clock briefly outruns the newest snapshot, motion is extrapolated for no more than 50 ms using bounded server velocity and turn rate, then held until new data arrives.

Remote authoritative body nodes are eased toward their latest positions independently of the head-motion queue. This hides trail-node stepping without changing server collision geometry. Local movement and its historical trail remain untouched.

## Server timing

Bots and shared outcomes run on a 30 Hz fixed timestep driven by a monotonic server clock. A maximum of five steps can be recovered after a late callback; longer host stalls are discarded instead of making snakes teleport through several seconds of movement. Snapshots are scheduled from completed simulation steps, not from a separate wall-clock sender.

Colyseus state patching is disabled only after the simulation interval is registered. This ordering prevents Colyseus from leaving a hidden clock-only timer active and producing truncated simulation deltas. `/health` exposes callback, fixed-step, snapshot, average/worst tick and discarded-time counters for regression diagnosis.

Snake bodies use persistent capsule links: rectangular bridges eliminate the scalloped gaps between trail samples, while circular joints keep bends rounded. Head and body use the same visual radius, and only the final 16% tapers toward the tail. Geometry is created once and reused; movement changes transforms and tints without rebuilding the shapes.

Clients submit one validated preset `skinId`. Snapshots distribute that ID with the snake, and every client resolves it through the same twelve-skin catalogue. Patterns are calculated by travelled body distance rather than accepting arbitrary colours or uploaded assets. Bots receive random preset IDs when created. The primary head colour remains available for minimap, effects and protocol compatibility.

Food remains in a persistent client map and its batch geometry is rebuilt only after food changes. Bot food decisions query the server spatial hash instead of scanning every pellet. Off-screen snakes are culled and render resolution is capped at 1.5 device pixels. Press F3, or add `?debug` to the URL, to inspect FPS, frame time, adaptive delay, jitter, buffer lead, extrapolating snakes, body segments and network message size.

## Discord and Jinshi boundary

Discord Activity authentication will later replace local identity without changing movement ownership. The singleton arena still begins with the first human, maintains exactly fifteen bots and disposes after the final human leaves. The game server will report idempotent events to Jinshi's localhost-only internal API; it will not write directly to MongoDB.
