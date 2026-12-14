# ZEProX safety containment (P0, staging)

Implemented in `safety.js` + hooks in `server.js` / `index.html`.
**No deploy has been done from this workstream.**

## Feature flags (fail-closed)

| Env var | Default | Set to `0` to re-enable |
|---|---|---|
| `SAFETY_DISABLE_VIDEO` | disabled | WebRTC video signalling (`rtc_offer/answer/ice`; `rtc_end` cleanup still relayed) |
| `SAFETY_DISABLE_VOICE` | disabled | Voice messages + voice-room join/signalling |
| `SAFETY_DISABLE_PHOTO` | disabled | Image sending (preset stickers still work) |
| `SAFETY_DISABLE_CONFESSIONS` | disabled | Confessions post/react/comment/list (ScrollX untouched) |
| `SAFETY_DISABLE_PUBLIC_ROOMS` | disabled | Built-in + public dynamic rooms; private invite-code rooms still work |

Unset or unrecognised values stay **disabled**, so staging with no env
config is contained. Enforcement is server-side (error
`{code:"feature_disabled", feature}`); the client also hides/disables the
buttons and shows a safety notice. Flags are exposed at
`GET /api/safety/session`, in the WebSocket `safety` hello, and in
`/health` as `safetyFlags`.

Staging config example (explicit, same as defaults):

```
SAFETY_DISABLE_VIDEO=1
SAFETY_DISABLE_VOICE=1
SAFETY_DISABLE_PHOTO=1
SAFETY_DISABLE_CONFESSIONS=1
SAFETY_DISABLE_PUBLIC_ROOMS=1
```

## 18+ gate

Setup screen requires an explicit "I am 18 or older" declaration plus a
birth year; the server re-checks (`ageDeclaration` + `birthYear` on
join/room/feed entry, or `POST /api/safety/age`) and persists an
age-verified flag on the hashed session. Copy states honestly that this
is self-declaration, not ID verification. Year-only check: someone
turning 18 later this calendar year passes, and anyone can lie.

## Sessions, ban/block/report persistence

- `GET /api/safety/session` issues a crypto-random token in an httpOnly
  `zeprox_sid` cookie (SameSite=Lax, Secure on HTTPS, 180 days). Only
  its SHA-256 hash is persisted. Chat entry without a session cookie is
  rejected (`session_required`); Telegram clients get a hashed
  telegram-id session identity with the existing age declaration.
- Records live in `data/safety-state.json` (bans with 7-day expiry,
  mutual blocks, strikes with 24h decay, age flags, distinct-reporter
  sets) and `data/reports.json` (report queue: time, reason, context,
  chat names, session hashes — **no message text**; the web client sends
  no excerpt). `data/` is gitignored. Override with `SAFETY_DATA_DIR`;
  ban length with `SAFETY_BAN_MS`.
- Enforcement: banned sessions are closed on reconnect and rejected at
  chat entry; blocked session pairs never rematch (including relaxed
  matching and reconnect requests, and a session never pairs with
  itself); 3 strikes or reports from 3 distinct sessions ban the session.
  All of this survives refresh and server restart locally.

## Tests

- `npm test` — existing suite; it explicitly opts back in
  (`SAFETY_DISABLE_*=0`, temp `SAFETY_DATA_DIR`, per-client cookies, age
  declaration on entry payloads).
- `npm run test:safety` (`scripts/test-safety.js`) — staging defaults:
  pairing, age-gate rejection, disabled signalling/media/confession/
  public-room rejection with no relay, block persistence across
  reconnect and restart, metadata-only report queue, ban persistence.

## Honest limitations

- Self-declared age only; no ID/document verification.
- Cookie bans/blocks are evaded by clearing cookies or another
  browser/device; no IP/device fingerprinting was added.
- Local JSON store: fine for staging/single instance, not shared across
  instances and lost if the host disk is ephemeral (e.g. free-tier
  redeploy) — production needs a real database.
- ScrollX feed, AI Friend, gifts/games/stickers remain enabled; only the
  five flagged surfaces are contained. Private rooms remain available to
  age-declared sessions.
- No moderation UI for the report queue yet; `data/reports.json` must be
  reviewed manually, and there is still no grievance contact published.
