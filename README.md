# ZEProX — Free Anonymous Random Chat With Strangers, No Login

**Live: https://zeprox.cyou** · Telegram bot: [@ZEProXChatBot](https://t.me/ZEProXChatBot)

ZEProX is a free anonymous one-to-one random chat website: talk to
strangers online by text, with no login, no email, no phone number and
no camera. It is a text-first Omegle alternative built for adults (18+),
with free gender, country, language and interest filters, a 60-language
homepage, Hindi/Hinglish support, and a safety filter that masks abuse,
links, phone numbers and emails. Chat messages are relayed live and are
never stored.

Video, voice, photo sharing and public rooms are currently **paused
server-side for safety**; private invite rooms and one-to-one text chat
work. Matching is honest: if nobody suitable is waiting, filters widen
after about ten seconds, and online counts are never faked.

## Useful pages

- [Random chat without login](https://zeprox.cyou/chat-without-login/)
- [Talk to random people](https://zeprox.cyou/talk-to-strangers/)
- [Text chat without camera](https://zeprox.cyou/text-chat-with-strangers/)
- [Chat with strangers in India](https://zeprox.cyou/india-chat/) ·
  [Hindi chat with strangers](https://zeprox.cyou/hindi-chat/)
- [Omegle alternatives](https://zeprox.cyou/omegle-alternative/) ·
  [OmeTV alternative without camera](https://zeprox.cyou/ometv-alternative/)
- [25 conversation starters for strangers](https://zeprox.cyou/blog/conversation-starters-with-strangers/)
- [Safety centre](https://zeprox.cyou/safety/) ·
  [Telegram bot](https://zeprox.cyou/telegram-bot/)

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
`npm run test:honesty` crawls every sitemap URL and fails if any page
promises a paused feature as available.

## Telegram bot

The server includes an anonymous Telegram bot connected to the same
matching pool as the website. It supports 18+ confirmation,
Male/Female/Private and Anyone/Male/Female preferences, Find, Next,
Stop, Block, Report, text and stickers. Messages are relayed live and
are not stored.

To activate it:

1. In Telegram, open **@BotFather**, send `/newbot`, choose a name and a username ending in `bot`.
2. Copy the bot token privately. Never commit or share it publicly.
3. In Render, open the `talk-to-someone` service → Environment and add `TELEGRAM_BOT_TOKEN` with that token.
4. Add `TELEGRAM_WEBHOOK_SECRET` with a long random value.
5. Redeploy. The server automatically registers `/telegram/webhook` using Render's external URL.
