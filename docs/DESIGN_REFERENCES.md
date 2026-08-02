# Design references

Jinshi Snake uses original TypeScript code, rules, protocol types and procedural visuals. The following open repositories were studied for established Slither-style design patterns; their source was not copied into this project.

- [whxaxes/slither](https://github.com/whxaxes/slither): movement queues, body movement history and rounded-path rendering. MIT licensed.
- [knagaitsev/slither.io-clone](https://github.com/knagaitsev/slither.io-clone): persistent body sections following a head path. Used as a conceptual single-player reference only because the repository does not declare a reusable license.
- [ClitherProject/Slither.io-Protocol](https://github.com/ClitherProject/Slither.io-Protocol): separation of direction, movement, snake enter/leave, growth, food and sector events in the historical Slither.io protocol.
- [iiegor/slither](https://github.com/iiegor/slither): compact binary message separation and server-side entity events. Used as an architectural reference only.
- [zukahai/slither.io](https://github.com/zukahai/slither.io): gameplay and Canvas rendering comparison; its single-player world loop was not adopted.

The resulting implementation uses trusted client-owned human movement while Colyseus owns bots and shared outcomes. Its original event-delta protocol is intentionally small and remains appropriate for later Discord Activity and Jinshi integration.
