# Game rules

Jinshi Snake has one continuous shared arena. The world starts when the first human joins and persists only while at least one human remains.

## Movement and growth

Every snake moves continuously. For humans, the local client applies the original fixed turn rate immediately from pointer input and reports movement to the shared server. Holding Space, the primary mouse button or the bottom-center BOOST control increases speed while the server consumes mass. Expended mass becomes food behind the tail.

When a snake dies, samples of its body become visibly larger death-food particles worth substantially more mass than ambient pellets. Humans respawn after the normal delay and bots respawn immediately; both return at minimum mass rather than their original starting mass.

Players choose from twelve original preset skins before joining. Skins change only presentation—palette, repeating pattern, head colour and glow—and provide no gameplay advantage. Bots are assigned a random preset skin. Arbitrary uploads and remote skin assets are not supported.

Eating ambient, boost or death food increases mass. Mass determines body length and thickness. Body trails are sampled at fixed world-space spacing and capped to prevent unbounded memory use.

## Collisions

A snake dies when its head touches another snake's body or crosses the circular arena boundary. Self-collision is disabled. A simultaneous head-to-head collision kills both snakes. Newly spawned snakes receive brief collision protection.

Death converts sampled body points into food. Humans respawn after two seconds. Bots respawn immediately so fifteen are always active.

## Leaderboard

The live leaderboard uses current mass, then current-session kills, then current-life survival time. The arena is endless and has no final winner.
