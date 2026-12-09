# Talk to Someone — Chat with Strangers

Free anonymous one-to-one chat website with a Node.js WebSocket server.

## What is included

- Website and chat interface served by `server.js`
- Anonymous one-to-one random matching
- Username, gender preference, interests, language and country filters
- Real-time text messages and typing indicators
- Next, Stop, Block and Report actions
- Message length and rate limits
- `GET /health` health endpoint
- SEO metadata, safety information and advertisement placeholders

The server relays messages between paired sockets. It does not persist chat messages or usernames. The in-memory report counter and block list reset when a client disconnects or the server restarts.

## Deployment: use one Node.js web service

**Important:** the frontend derives its WebSocket address from the page's own hostname. The website and WebSocket server must therefore be deployed together on the same host. Do not deploy only `index.html` as a static site while expecting the real chat to work.

### Render

This repository includes a `render.yaml` Blueprint configuration.

1. In Render, choose **New → Blueprint** and connect this GitHub repository.
2. Let Render read `render.yaml` and create the `talk-to-someone` web service.
3. The service installs dependencies with `npm install` and starts with `npm start`.
4. Wait for deployment to finish.
5. Open `https://YOUR-SERVICE.onrender.com/health`. It should return JSON similar to:
   `{"ok":true,"online":0,"waiting":0}`.
6. Open the website on two different devices or browsers, start a chat on each, and verify that they are paired and can exchange messages.

No separate WebSocket URL or manual edit to `index.html` is needed for this same-host deployment. The frontend automatically uses `wss://` on HTTPS and `ws://` on local HTTP.

### Railway or another Node.js host

Configure the service with:

- Build command: `npm install`
- Start command: `npm start`
- Node.js: 24 (or a supported modern Node.js release)
- Health check path: `/health`

Deploy the repository as one web service so the website and WebSocket endpoint share the same hostname. The host should provide the `PORT` environment variable.

## Local development

Requires Node.js and npm.

```bash
npm install
npm start
```

Open `http://localhost:3000`. The page and WebSocket server share the same local origin.

Run the WebSocket smoke tests in a separate terminal:

```bash
npm test
```

The tests cover health, pairing, two-way messages, typing, Next, disconnect, Block and Stop.

## Feature status

The server implements real one-to-one matching. Group rooms, persistent friends and Inbox functionality are not implemented as server-backed features; keep those features clearly labelled as demos until they are built and tested.

Do not remove demo labels or advertise features as live until the corresponding end-to-end tests pass.

## Launch checklist

- [ ] Confirm `/health` returns `ok: true`.
- [ ] Test two real devices or independent browsers.
- [ ] Confirm two-way messaging and typing indicators.
- [ ] Test Next, Stop, Block, Report and disconnect handling.
- [ ] Replace the canonical URL and social metadata with the production domain.
- [ ] Review privacy, moderation and abuse-report handling before public launch.

No deployment is considered verified until the live two-device test passes.
