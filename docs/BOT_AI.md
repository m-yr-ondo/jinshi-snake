# Bot AI

The arena maintains exactly fifteen active bots whenever a human is present. Bots are simulation entities, not network clients, and never keep a room alive.

## Personalities

The fifteen profile slots are deliberate rather than evenly rotated:

- five hunters aggressively intercept both humans and bots, search farther for targets and boost earlier when an attack line opens;
- three growers avoid voluntary hunts and pursue dense food clusters with a strong preference for nutrient-rich death food, attempting to gain leaderboard mass;
- scavengers strongly prioritize nutrient-rich death food;
- opportunists alternate between valuable food and vulnerable snakes;
- survivors avoid dangerous size mismatches and boost mainly to escape;
- balanced bots use moderate values across every behaviour.

The remaining seven slots retain the previous mixture of scavenger, opportunist, survivor and balanced behaviour. Aggression, greed, bravery, reaction delay and goal commitment still vary slightly within each profile.

## Decisions

The AI uses a lightweight state machine rather than global pathfinding:

1. leave the lethal boundary zone;
2. predict nearby body hazards and commit to one evasive side;
3. continue a still-valid target briefly to prevent indecisive circling;
4. hunters search for attack opportunities before food, while growers search for rich food clusters and avoid voluntary combat;
5. seek high-value death food or challenge a closer rival for it;
6. intercept a human or bot ahead of its current heading;
7. forage normal food;
8. wander with small forward-biased course changes.

Attacks aim ahead and to one side of a moving target so the bot attempts a cut-off rather than chasing the target's stale position or forcing repeated head-to-head collisions. Aggressive bots boost when aligned with a viable intercept. Evasion uses forward projection and a short side lock, which prevents rapid left/right oscillation.

Bots use the same 30 Hz fixed-step movement, turn limits, speed, boost cost, collision rules, food system and spawn protection as humans. Decisions happen less frequently than physics steps and have randomized reaction delays, so movement remains smooth without making bots perfect.

Dead bots immediately respawn at a safe location with minimum mass. Dead human snakes respawn after the normal delay with the same minimum mass. The bot-count invariant is reconciled every simulation tick, and arena shutdown removes all bots and bot memory.
