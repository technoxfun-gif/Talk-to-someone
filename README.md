# Chat with Strangers — Free Anonymous Random Chat

Live: https://talk-to-someone.onrender.com

One-to-one anonymous random chat. No login, no email, no phone number.
Visitors create a quick chat name, choose Male/Female/Private, set free
filters (who they want to meet, country, language, interests), and tap
Random Chat to talk to a real stranger.

## How it works

- `index.html` — the whole website UI (landing, setup, chat).
- `server.js` — Node.js + WebSocket server. It serves the website,
  `ads.txt` and `sw.js`, and matches real visitors one-to-one.
- Filters are a preference: if no filter match is online within
  10 seconds, the visitor is matched with anyone waiting so nobody
  stays stuck in the queue.
- Next, Stop, Block and Report are supported. Blocked/reported pairs
  are never rematched in the same session.
- Chat messages are relayed only between the two paired visitors and
  are never stored or logged.
- `GET /health` returns `{ ok, online, waiting }`.

## Run / deploy

- Build: `npm install`
- Start: `node server.js`
- Health check path: `/health`
- Deployed on Render as a free Node web service from this repo
  (`render.yaml`), auto-deploy on commit to `main`.

## Test

`npm test` runs `test-server.js`: pairing, message relay both ways,
typing, Next, disconnect, Block, Stop, and filter-relax behaviour.


## Telegram bot

The server includes an anonymous Telegram bot connected to the same matching pool as the website. It supports 18+ confirmation, Male/Female/Private and Anyone/Male/Female preferences, Find, Next, Stop, Block, Report, text and stickers. Messages are relayed live and are not stored.

To activate it:

1. In Telegram, open **@BotFather**, send `/newbot`, choose a name and a username ending in `bot`.
2. Copy the bot token privately. Never commit or share it publicly.
3. In Render, open the `talk-to-someone` service → Environment and add `TELEGRAM_BOT_TOKEN` with that token.
4. Add `TELEGRAM_WEBHOOK_SECRET` with a long random value.
5. Redeploy. The server automatically registers `/telegram/webhook` using Render's external URL.
