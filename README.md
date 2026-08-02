# Jinshi Snake

Jinshi Snake is a multiplayer snake arena built primarily as a Discord Activity. Players grow by collecting food, boost by spending mass, compete for the live leaderboard and share the arena with fifteen personality-driven bots.

The game can also run directly in a browser for local development and testing.

![Jinshi Snake gameplay](docs/assets/gameplay.png)

## Features

- One continuous shared arena with automatic cleanup when the last player leaves
- Responsive mouse steering and hold-to-boost controls
- Fifteen bots: five hunters, three growth-focused competitors and seven mixed personalities
- Rich death food, bot-versus-player combat and bot-versus-bot combat
- Twelve original preset skins with randomized bot appearances
- Live mass, kills, leaderboard, minimap and performance diagnostics

## Stack

TypeScript, PixiJS, Colyseus, Express and Vite.

## Run locally

Requirements: Node.js 22+, npm 10+ and a modern browser with WebGL.

```bash
npm ci
cp .env.example .env
npm run dev
```

Open <http://localhost:5174>. Multiple browser tabs join the same local arena using development-only local identities.

## Controls

- Move the mouse to steer
- Hold Space, primary click or the on-screen **BOOST** button to boost
- Press F3 to toggle performance diagnostics

## Useful commands

```bash
npm run build
npm run typecheck
npm test
npm run lint
npm run test:e2e
```

## Discord Activity

Production uses the Discord Embedded App SDK, server-side OAuth verification and secure WebSockets. Deployment instructions are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Additional documentation:

- [Game rules](docs/GAME_RULES.md)
- [Bot AI](docs/BOT_AI.md)
- [Networking and ownership](docs/NETWORKING.md)
- [Design references](docs/DESIGN_REFERENCES.md)
- [Future Jinshi bot integration](docs/JINSHI_INTEGRATION.md)

## License

MIT. The game uses original code, protocol types and procedural visuals; it contains no Slither.io code or assets.
