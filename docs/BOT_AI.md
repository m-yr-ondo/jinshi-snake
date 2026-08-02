# Bot AI

The arena maintains exactly fifteen active bots whenever a human is present. Bots are simulation entities, not network clients, and never keep a room alive.

## Personalities

Every bot keeps one profile for its lifetime:

- hunters aggressively intercept both humans and bots;
- scavengers strongly prioritize nutrient-rich death food;
- opportunists alternate between valuable food and vulnerable snakes;
- survivors avoid dangerous size mismatches and boost mainly to escape;
- balanced bots use moderate values across every behaviour.

Aggression, greed, bravery, reaction delay and goal commitment vary slightly within each profile. Fifteen bots guarantee three representatives of each broad archetype.

## Decisions

The AI uses a lightweight state machine rather than global pathfinding:

1. leave the lethal boundary zone;
2. predict nearby body hazards and commit to one evasive side;
3. continue a still-valid target briefly to prevent indecisive circling;
4. seek high-value death food or challenge a closer rival for it;
5. intercept a human or bot ahead of its current heading;
6. forage normal food;
7. wander with small forward-biased course changes.

Attacks aim ahead and to one side of a moving target so the bot attempts a cut-off rather than chasing the target's stale position or forcing repeated head-to-head collisions. Aggressive bots boost when aligned with a viable intercept. Evasion uses forward projection and a short side lock, which prevents rapid left/right oscillation.

Bots use the same 30 Hz fixed-step movement, turn limits, speed, boost cost, collision rules, food system and spawn protection as humans. Decisions happen less frequently than physics steps and have randomized reaction delays, so movement remains smooth without making bots perfect.

Dead bots immediately respawn at a safe location with minimum mass. Dead human snakes respawn after the normal delay with the same minimum mass. The bot-count invariant is reconciled every simulation tick, and arena shutdown removes all bots and bot memory.
