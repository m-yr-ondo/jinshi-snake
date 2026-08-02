# Changelog

## Unreleased — bot behaviour milestone

- Increased the persistent population from ten bots to fifteen and added five unique names.
- Added five personality archetypes with varied aggression, greed, bravery, reaction time and goal commitment.
- Added predictive body avoidance, persistent evasive direction and forward-biased wandering to prevent circling.
- Added intercept attacks against humans and other bots, including personality-dependent pursuit boosting.
- Made bots strongly prefer rich death food and let aggressive bots challenge nearby rivals for it.
- Increased death-food mass and made both humans and bots respawn at minimum mass after dying.
- Removed the human-count stat from the player HUD; internal lifecycle counting remains in place so the arena still shuts down correctly.

### Snake silhouette and skins

- Replaced isolated body circles with persistent rectangle-and-round-joint capsule chains.
- Made the rendered head and body exactly equal in width and limited tapering to the final 16% of the tail.
- Added a head-to-first-trail capsule so the head no longer appears detached from the body.
- Added twelve original multi-colour preset skins: Neon Tide, Ember Coil, Toxic Circuit, Sakura, Arctic, Jinshi, Kenya, Solar, Glitch, Void, Candy and Chrome.
- Replaced colour dots with miniature skin previews and remembers the player's last selection locally.
- Added validated `skinId` propagation and random preset selection for bots.
- Death food now inherits the defeated snake's palette pattern rather than a single flat colour.

## 0.5.0 — 2026-08-02

### Bot-motion timing recovery

- Fixed a Colyseus initialization-order bug that left a hidden clock-only timer active and starved the bot simulation of elapsed time.
- Made the server's 30 Hz simulation use its own monotonic fixed-step clock, independent of mutable framework timing.
- Added bounded five-step catch-up and discarded-stall accounting so late host callbacks cannot cause giant movement jumps.
- Increased remote movement snapshots from 15 Hz to 30 Hz.

### Remote presentation and diagnostics

- Replaced the fixed interpolation delay with an adaptive 90–180 ms jitter buffer.
- Added at most 50 ms of speed/turn-bounded extrapolation during brief snapshot gaps.
- Smoothed remote authoritative body-node presentation without changing collision paths or local-human movement.
- Added client buffer/jitter/extrapolation diagnostics and server callback/step/snapshot/tick metrics.
- Replaced bot-wide pellet scans with nearby spatial-hash food queries.

The bot count remains ten and the existing bot decision algorithm is intentionally unchanged. Aggression, personalities, death-food prioritization and the planned increase to fifteen bots remain the next separate milestone. Discord Activity and Jinshi bot integration remain deferred.

## 0.4.0 — 2026-08-02

### Recovery architecture

- Restored v0.1's fixed 3.2 rad/s turning and removed mass/boost-dependent steering.
- Made each trusted human client the owner of its rendered position, angle and body trail.
- Removed incomplete pending-input acknowledgement/replay scaffolding and all routine local reconciliation.
- Kept the server responsible for ten bots and every shared outcome: mass, food, collisions, kills, deaths, respawns, leaderboard and arena lifecycle.
- Added generous server movement sanity checks for broken-state protection rather than competitive anti-cheat.

### Body and networking

- Removed the broken one-pixel `MeshRope`, Catmull-Rom transform and cosmetic undulation.
- Restored v0.1's thick overlapping-circle body with taper and shadow using persistent reusable segments.
- Full authoritative trails are sent on initialization, respawn and area entry; continuing deltas carry only the newest trail head and current length.
- Remote snakes retain buffered head interpolation while the local snake never consumes stale server coordinates.

Discord Activity and Jinshi bot integration remain intentionally deferred.

## 0.3.0 — 2026-08-02

### Snake feel and prediction

- Added server acknowledgements for sequenced steering input so delayed snapshots do not fight current local input.
- Reconciliation now corrects the head strongly and tapers correction along the historical body instead of translating the whole snake rigidly.
- Increased base steering response and added mass-aware turn rate with a small boost-turn penalty.
- Preserved a slow safety correction only for abnormally large authoritative angle errors.

### Curved body rendering

- Replaced per-frame polyline Graphics rebuilding with persistent fixed-capacity PixiJS rope meshes.
- Added curvature-adaptive centripetal Catmull-Rom interpolation with exact head and tail endpoints.
- Added subtle, tapered cosmetic undulation without changing authoritative collision geometry.
- Added viewport culling and capped spline output for predictable grown-snake rendering cost.

### Diagnostics and verification

- Added an F3/`?debug` overlay for FPS, frame time, visible snakes, rope point count and network message size.
- Added input-acknowledgement, steering, spline-safety and ten-grown-snake preprocessing tests.
- Expanded the deterministic suite to 22 passing tests and repeated the eight-human/ten-bot load validation.

Discord Activity and Jinshi bot integration remain intentionally deferred.

## 0.2.0 — 2026-08-02

### Movement and networking

- Replaced repeated full-world network updates with one `world-init` followed by compact `world-delta` messages.
- Added a ready handshake so one-time initialization cannot arrive before client handlers are registered.
- Added per-client snake and food enter/leave tracking.
- Added timestamped remote movement queues with a 100 ms interpolation buffer.
- Added display-frame local prediction using current steering and boost input.
- Added gradual authoritative reconciliation instead of position snapping.
- Reconstructs presentation trails locally from head movement history.

### Rendering

- Replaced per-segment circle rebuilding with stable per-snake Pixi containers and rounded path strokes.
- Food is kept in a persistent client map and batch geometry is rebuilt only after food changes.
- Reduced maximum render resolution from 2 to 1.5 device pixels.

### Verification

- Added client interpolation and reconciliation tests.
- Added server delta-generation and food-event tests.
- Load test now measures initialization and continuing delta sizes.
- Eight-client validation observed approximately 95.4% smaller continuing messages than the measured original full snapshots.

Discord Activity and Jinshi bot integration remain intentionally deferred.
