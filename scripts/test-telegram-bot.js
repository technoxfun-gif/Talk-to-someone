'use strict';
/* ZEProX Telegram bot test: mocked Telegram API + real server webhook.
   Two fake telegram users: 18+ gate, gender, search, partner found,
   text/sticker/GIF relay, photo rejection, /next /stop /settings
   /rules /terms /myid /link /pay, daily limit, webhook secret. */
const { spawn } = require('child_process');
const assert = require('assert');
const http = require('http');
const path = require('path');

const TG_PORT = 34571, SRV_PORT = 34572;
const calls = [];
const tg = http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => body += c);
  req.on('end', () => { calls.push({ url: req.url, body: JSON.parse(body || '{}') }); res.end('{"ok":true}'); });
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function hook(update, secret = 'testsecret') {
  const r = await fetch(`http://127.0.0.1:${SRV_PORT}/telegram/webhook`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-telegram-bot-api-secret-token': secret },
    body: JSON.stringify(update),
  });
  await sleep(300); return r.status;
}
const msg = (uid, text, extra = {}) => ({ message: { message_id: 1, from: { id: uid, language_code: 'en' }, chat: { id: uid, type: 'private' }, text, ...extra } });
const cb = (uid, data) => ({ callback_query: { id: 'c' + uid + data, from: { id: uid }, data, message: { chat: { id: uid, type: 'private' } } } });
const sentTo = (uid) => calls.filter((c) => c.body.chat_id === uid);
const textsTo = (uid) => sentTo(uid).map((c) => c.body.text || '').join('\n---\n');

(async () => {
  await new Promise((r) => tg.listen(TG_PORT, r));
  const srv = spawn('node', ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(SRV_PORT), TELEGRAM_BOT_TOKEN: 'testtoken', TELEGRAM_WEBHOOK_SECRET: 'testsecret', TELEGRAM_API_BASE: `http://127.0.0.1:${TG_PORT}`, TELEGRAM_DAILY_LIMIT: '3', TELEGRAM_PROMO_INTERVAL_MS: '0', PUBLIC_BASE_URL: 'https://zeprox.cyou', SAFETY_DATA_DIR: require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'zx-tg-test-')) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    for (let i = 0; i < 40; i++) { try { const r = await fetch(`http://127.0.0.1:${SRV_PORT}/health`); if (r.ok) break; } catch {} await sleep(500); }
    // webhook secret fail-closed
    assert.strictEqual(await hook(msg(111, '/start'), 'wrong'), 401, 'bad secret rejected');
    // 18+ gate
    await hook(msg(111, '/start'));
    assert.ok(textsTo(111).includes('18+'), 'age gate shown');
    await hook(msg(111, '/search'));
    assert.ok(!textsTo(111).includes('Looking for a partner'), 'no search before 18+');
    await hook(cb(111, 'age_yes')); await hook(cb(111, 'gender_male')); await hook(cb(111, 'want_anyone'));
    assert.ok(textsTo(111).includes('Looking for a partner'), 'user1 searching');
    // user2 joins -> paired both
    await hook(msg(222, '/start')); await hook(cb(222, 'age_yes')); await hook(cb(222, 'gender_female')); await hook(cb(222, 'want_anyone'));
    assert.ok(textsTo(111).includes('Partner found'), 'user1 partner found');
    assert.ok(textsTo(222).includes('Partner found'), 'user2 partner found');
    assert.ok(textsTo(222).includes('/next'), 'next hint');
    // text relay + safety filter (phone hidden)
    await hook(msg(111, 'hello dost'));
    assert.ok(textsTo(222).includes('hello dost'), 'text relayed');
    await hook(msg(111, 'call me 9876543210'));
    assert.ok(!textsTo(222).includes('9876543210'), 'phone masked');
    // sticker + gif relay
    await hook(msg(222, '', { sticker: { file_id: 'STK1' } }));
    assert.ok(sentTo(111).some((c) => c.url.includes('sendSticker') && c.body.sticker === 'STK1'), 'sticker relayed');
    await hook(msg(222, '', { animation: { file_id: 'GIF1' } }));
    assert.ok(sentTo(111).some((c) => c.url.includes('sendAnimation') && c.body.animation === 'GIF1'), 'gif relayed');
    // photo rejected, not relayed
    const before = sentTo(111).length;
    await hook(msg(222, '', { photo: [{ file_id: 'PH1' }] }));
    assert.ok(textsTo(222).includes('paused for safety'), 'photo rejected msg');
    assert.ok(!sentTo(111).slice(before).some((c) => JSON.stringify(c.body).includes('PH1')), 'photo not relayed');
    // info commands
    for (const [cmd, needle] of [['/rules', 'Rules'], ['/terms', 'Terms'], ['/help', 'How to use'], ['/link', 'disabled for safety'], ['/pay', 'completely free'], ['/vip', 'no VIP'], ['/myid', '111']]) {
      await hook(msg(111, cmd));
      assert.ok(textsTo(111).includes(needle), cmd + ' works');
    }
    // invite share buttons
    await hook(msg(111, '/invite'));
    assert.ok(textsTo(111).includes('Invite friends to @ZEProXChatBot'), 'invite msg');
    assert.ok(sentTo(111).some((c) => JSON.stringify(c.body.reply_markup || {}).includes('t.me/share/url')), 'invite telegram share button');
    assert.ok(sentTo(111).some((c) => JSON.stringify(c.body.reply_markup || {}).includes('wa.me')), 'invite whatsapp share button');
    // settings + language Hindi
    await hook(msg(111, '/settings'));
    assert.ok(textsTo(111).includes('Settings'), 'settings shown');
    await hook(cb(111, 'lang_hi'));
    assert.ok(textsTo(111).includes('हिन्दी'), 'hindi set');
    // stop, then daily limit (limit=3 searches; user1 already searched 1)
    await hook(msg(111, '/stop'));
    assert.ok(textsTo(111).includes('चैट बंद'), 'hindi stopped msg');
    // promo ad after chat ends: labelled, Hindi, inline URL button (tools first)
    assert.ok(textsTo(111).includes('📣 Promo'), 'promo labelled');
    assert.ok(textsTo(111).includes('मुफ़्त टूल्स'), 'hindi promo text');
    assert.ok(sentTo(111).some((c) => JSON.stringify(c.body.reply_markup || {}).includes('https://zeprox.cyou/tools/')), 'promo button url');
    await hook(msg(111, '/search')); await hook(msg(111, '/stop'));
    assert.ok(textsTo(111).includes('मुफ़्त खेल'), 'promo rotates to games');
    await hook(msg(111, '/search')); await hook(msg(111, '/stop'));
    await hook(msg(111, '/search'));
    assert.ok(textsTo(111).includes('सीमा'), 'daily limit msg');
    console.log('telegram-bot test: ALL PASS (' + calls.length + ' mocked API calls)');
  } finally { srv.kill(); tg.close(); }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
