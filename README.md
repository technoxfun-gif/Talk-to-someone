# Talk to Someone — Chat with Strangers

Free anonymous one-to-one chat website, with a real chat server ready to host.

## What is included

- Separate landing page and separate chat page
- Start chatting first asks for a username and Male/Female, then opens chat
- Purple three-column chat UI: sidebar, Chats and Groups lists, open chat window
- Inbox, friends, group rooms, interests, filters, gifts and Karma
- Next, Stop, Block and Report controls
- Safety rules and FAQ
- 18 labelled ad-space placeholders in different formats, plus the owner's
  Monetag and AdSense code in the page head, `sw.js` and `ads.txt`
- SEO title, meta description, Open Graph/Twitter tags and Schema.org structured data
- `server.js` — Node.js WebSocket server for anonymous one-to-one random
  matching (username, gender + wanted-gender filter, interests, language,
  country; text messages and typing indicators; next/stop/block/report;
  message length and rate limits; no chat content stored or logged;
  `GET /health` endpoint)

## Current state: demo until the server is hosted

The live static site is still a **demo**: it pairs visitors with sample
people only, and the demo labelling must stay. Real matching switches on
only after the steps below are done and tested. Do not remove the demo
labelling before that — it would falsely show sample people as real.

Note: group rooms, the sample Inbox and friends are still demo features.
Even after real one-to-one chat is live, keep honest labelling on those
until they are built for real.

## Host the real chat server

The static site (Wasmer) cannot run the chat server. Host `server.js`
on a service that runs Node.js, for example Render, Railway or Fly.io:

1. Create a new **Web Service** (Render) / service (Railway, Fly.io) from
   this GitHub repository.
2. Build command: `npm install`
3. Start command: `npm start` (runs `node server.js`)
4. The server reads its port from the `PORT` environment variable, which
   these hosts set automatically. No other environment variables are needed.
5. After deploy, open `https://<your-server-host>/health` in a browser.
   It should reply like `{"ok":true,"online":0,"waiting":0}`.
6. In `index.html`, find `const CHAT_SERVER_URL = '';` near the top of the
   chat script and set it to the secure WebSocket address of your server:
   `const CHAT_SERVER_URL = 'wss://<your-server-host>';`
   (same host as the health URL, with `wss://` instead of `https://` —
   the site is HTTPS, so plain `ws://` will be blocked by browsers.)
7. Push/commit the change so the static site redeploys with the new code.

## Test before removing demo labels

1. Open the live site on **two different devices** (or two browsers).
2. On both: Start chatting, create different usernames, continue to chat.
3. Check: both connect to each other, messages go both ways, the typing
   indicator shows, and Next / Stop / Block / Report behave correctly.
4. Only after this two-device test passes, remove the demo labelling
   (demo notes, sample-stranger wording and FAQ answers) and update the
   README. Keep safety rules and Block/Report prominent.

## Other launch notes

- Replace the canonical URL in `index.html` with the final live domain.
- SEO tags help search engines understand the page, but no one can
  guarantee Google rank 1.

## Run locally

Static site: open `index.html` in a browser, or serve this folder with
any static file server. With `CHAT_SERVER_URL` empty it runs as the demo.

Chat server:

```bash
npm install
npm start          # listens on PORT (default 3000), health at /health
npm test           # two-client WebSocket smoke test
```

To try real matching locally, set `CHAT_SERVER_URL` to
`ws://localhost:3000` temporarily and open the site in two browsers.
