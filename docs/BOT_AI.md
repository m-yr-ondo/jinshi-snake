# Bot AI

The arena maintains fifteen server-simulated bots whenever at least one human is present. Bots never keep an empty arena alive.

## Roles

- **Five hunters** prioritize interception opportunities against humans and bots.
- **Three growers** avoid voluntary combat and pursue dense food fields to climb the leaderboard.
- **Seven mixed bots** use scavenger, opportunist, survivor and balanced profiles.

Each profile varies aggression, greed, bravery, reaction delay, target commitment and boost discipline. Death-food clusters are more valuable than ordinary pellets, but cautious bots avoid heavily contested remains.

## Decisions

Bots use a lightweight state machine rather than grid pathfinding. Immediate boundary and body avoidance comes first, followed by committed evasion, hunting or food selection according to role. Hunters aim ahead and across a target's projected path instead of following its current position. Short target commitments and directional side locks prevent circling and rapid left-right oscillation.

Movement and collision physics run on the same 30 Hz fixed timestep used by the shared world. Bot decisions occur less frequently with small randomized delays, keeping movement smooth without making every bot react perfectly.

Dead bots respawn immediately at minimum mass. Arena shutdown removes every bot and its decision memory.
