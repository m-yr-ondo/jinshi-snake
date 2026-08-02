import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import cors from 'cors';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { arenaMetrics } from './lifecycle/ArenaMetrics.js';
import { SnakeRoom } from './rooms/SnakeRoom.js';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(currentDirectory, '../../client/dist');

const gameServer = new Server({
  transport: new WebSocketTransport({ pingInterval: 10_000, pingMaxRetries: 3 }),
  gracefullyShutdown: false,
  greet: false,
  express: (app) => {
    app.disable('x-powered-by');
    app.use(cors({ origin: config.nodeEnv === 'production' ? false : config.clientOrigin }));
    app.use(express.json({ limit: '8kb' }));
    app.get('/health', (_request, response) => {
      response.json({
        ok: true,
        service: 'jinshi-snake',
        time: new Date().toISOString(),
        arena: arenaMetrics
      });
    });
    if (config.nodeEnv === 'production') {
      app.use(express.static(clientDist));
      app.get('/{*path}', (_request, response) =>
        response.sendFile(path.join(clientDist, 'index.html'))
      );
    }
  }
});

gameServer.define('snake', SnakeRoom);
gameServer.onShutdown(() => console.log('Jinshi Snake server stopped cleanly.'));

await gameServer.listen(config.port);
console.log(`Jinshi Snake server listening on http://localhost:${config.port}`);

const shutdown = async (signal: string) => {
  console.log(`Received ${signal}; shutting down.`);
  await gameServer.gracefullyShutdown(false);
  process.exit(0);
};

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
