# Networking and ownership

## Game authority

Jinshi Snake is designed for a small trusted Discord group. Each human client renders its own movement immediately and reports sequenced position, angle, boost and trail updates at 30 Hz. Routine server snapshots never pull the local head or body backward.

The server remains authoritative for bots, food, mass, boost cost, collisions, kills, deaths, respawns, leaderboard data and arena lifecycle. Human movement receives finite-number, speed and arena-bound checks to reject corrupted states; this is not competitive anti-cheat.

## World updates

After the client registers its handlers, the server sends one `world-init` containing the visible world. Continuing `world-delta` messages carry motion, trail heads, entity entry/exit, food changes and periodic leaderboard metadata instead of retransmitting complete world snapshots.

Remote snakes use an adaptive 90–180 ms interpolation buffer with up to 50 ms of bounded extrapolation during short packet gaps. Their cosmetic bodies are reconstructed from the smoothly rendered head, curved and resampled by distance each frame. The authoritative server trail remains unchanged for collision and death-food calculations.

Bots and shared outcomes run on a monotonic 30 Hz fixed timestep. Limited catch-up prevents delayed host callbacks from creating giant movement jumps. `/health` exposes timing and snapshot counters for diagnosis.

## Discord boundary

Production starts with the Discord Embedded App SDK. The Node server exchanges the OAuth code, verifies the Discord profile and guild membership, then signs a short-lived room token containing the user, guild and channel context. Room joins derive identity from that verified token rather than browser-supplied names or IDs.

Local identities are accepted only outside production. Public HTTPS and secure WebSockets are routed through Nginx and Cloudflare Tunnel while the Colyseus port stays bound to localhost.
