# Discord Activity deployment

The production layout uses Node.js 22, systemd, Nginx and a Cloudflare Tunnel. The Colyseus service binds to localhost; no game port should be exposed through the host firewall.

## Environment

Create an untracked root `.env`:

```env
HOST=127.0.0.1
PORT=2568
CLIENT_ORIGIN=https://your-activity.example.com
MAX_HUMANS=32
NODE_ENV=production
DISCORD_CLIENT_ID=<application-id>
DISCORD_CLIENT_SECRET=<client-secret>
JWT_SECRET=<long-random-secret>
```

Create `apps/client/.env.production` before building:

```env
VITE_DISCORD_CLIENT_ID=<application-id>
```

Never commit either environment file.

## Build and services

```bash
npm ci
npm run build
sudo cp deploy/jinshi-snake.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now jinshi-snake
```

Copy `apps/client/dist/` into the document root configured in `deploy/nginx.conf`, install that Nginx site and reload Nginx. The `/colyseus/` location proxies HTTP and WebSocket traffic to `127.0.0.1:2568`.

Publish the Nginx listener through Cloudflare Tunnel, for example:

```text
snake.example.com -> http://127.0.0.1:8081
```

## Discord Developer Portal

1. Add `https://127.0.0.1` as the OAuth redirect.
2. Map `/` to the public Activity hostname without `https://`.
3. Enable Activities.
4. Enable Guild Install and User Install with the `applications.commands` scope.
5. Install the application in the target Discord server.

## Verify

```bash
systemctl is-active jinshi-snake
curl http://127.0.0.1:2568/health
curl https://your-activity.example.com/colyseus/health
```

Launch the Activity from Discord and test with at least two accounts. After everyone leaves, `/health` should report an inactive arena with zero humans and bots.
