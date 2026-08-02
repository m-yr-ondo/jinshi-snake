# Future Discord and Jinshi integration

This milestone is intentionally not implemented.

## Discord Activity

Follow the verified pattern in <https://github.com/m-yr-ondo/jinshi-checkers>:

- add the Discord Embedded App SDK;
- exchange OAuth authorization codes on the Node server;
- derive Discord IDs from verified Discord API responses;
- sign short-lived game claims containing user, guild and Activity context;
- block local/mock authentication in production;
- route HTTPS and secure WebSockets through nginx while keeping the Colyseus port private.

Every participant joins the same singleton arena. No Activity room-code UI is required.

## Jinshi bot

The Node game service must not connect to MongoDB. It will send idempotent life/session events to a localhost-only Jinshi endpoint such as:

```text
POST http://127.0.0.1:8090/internal/snake-event
X-Internal-Secret: <secret>
```

Shared result types already exist in `packages/shared/src/results.ts`. Jinshi should deduplicate `eventId`, `lifeId` and `sessionId` before updating statistics.

Likely statistics include kills, deaths, lives, peak mass, food consumed, survival time and connected time. Economy rewards must remain disabled until anti-farming rules for the continuous arena are agreed.

Likely commands are `/snakestats` and `/snakeleaderboard`.
