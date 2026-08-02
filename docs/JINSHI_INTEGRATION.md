# Future Jinshi bot integration

Discord Activity authentication is complete. Direct integration with the Jinshi Discord bot remains a future milestone.

The game service must not connect directly to MongoDB. It should send idempotent events to a localhost-only Jinshi endpoint:

```text
POST http://127.0.0.1:8090/internal/snake-event
X-Internal-Secret: <secret>
```

Shared result types already exist in `packages/shared/src/results.ts`. Jinshi should deduplicate `eventId`, `lifeId` and `sessionId` before recording statistics.

Potential statistics include:

- kills and deaths;
- peak mass and food consumed;
- survival and connected time;
- lives played.

Likely commands are `/snakestats` and `/snakeleaderboard`. Economy rewards should remain disabled until anti-farming rules for the continuous arena are agreed.
