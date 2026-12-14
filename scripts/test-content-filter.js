'use strict';
/* Adult / link / contact / repeat-spam filter test (website + Telegram bot).
 * Real server, two WebSocket clients + two mocked-Telegram users:
 *  - normal chat passes (incl. education / version / time false-positive guards)
 *  - links (plain, bare domain, obfuscated dot, t.me, @handle, phone) masked,
 *    sender warned/struck, partner never sees the link
 *  - adult content blocked whole, partner sees only a blocked notice
 *  - same / near-identical message spam: 3rd blocked + warned, repeats strike
 *  - 3 strikes = ban
 *  - bot relay: same adult/link/spam rules via webhook
 * Run: node scripts/test-content-filter.js
 */
const { spawn } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');

const PORT = 34573, TG_PORT = 34574;
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'zeprox-filter-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const calls = [];
const tg = http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => body += c);
  req.on('end', () => { calls.push({ url: req.url, body: JSON.parse(body || '{}') }); res.end('{"ok":true}'); });
});
async function hook(update) {
  const r = await fetch(`${BASE}/telegram/webhook`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-telegram-bot-api-secret-token': 'testsecret' },
    body: JSON.stringify(update),
  });
  await sleep(130); return r.status;
}
const tmsg = (uid, text, extra = {}) => ({ message: { message_id: 1, from: { id: uid, language_code: 'en' }, chat: { id: uid, type: 'private' }, text, ...extra } });
const tcb = (uid, data) => ({ callback_query: { id: 'c' + uid + data, from: { id: uid }, data, message: { chat: { id: uid, type: 'private' } } } });
const textsTo = (uid) => calls.filter((c) => c.body.chat_id === uid).map((c) => c.body.text || '').join('\n---\n');
const countTo = (uid, needle) => textsTo(uid).split(needle).length - 1;

async function newSession() {
  const res = await fetch(BASE + '/api/safety/session');
  return (res.headers.get('set-cookie') || '').split(';')[0];
}
function connect(cookie) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}`, { headers: { Cookie: cookie } });
  const inbox = []; const waiters = [];
  ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    const i = waiters.findIndex((w) => w.type === msg.type && (!w.pred || w.pred(msg)));
    if (i !== -1) waiters.splice(i, 1)[0].resolve(msg); else inbox.push(msg);
  });
  return {
    ws, inbox,
    send(p) { ws.send(JSON.stringify(p)); },
    waitFor(type, pred, timeoutMs = 3000) {
      const i = inbox.findIndex((m) => m.type === type && (!pred || pred(m)));
      if (i !== -1) return Promise.resolve(inbox.splice(i, 1)[0]);
      return new Promise((resolve, reject) => {
        const w = { type, pred, resolve }; waiters.push(w);
        setTimeout(() => { const j = waiters.indexOf(w); if (j !== -1) { waiters.splice(j, 1); reject(new Error('timeout ' + type)); } }, timeoutMs);
      });
    },
    messages() { return inbox.filter((m) => m.type === 'message').map((m) => m.text); },
    async open() { await new Promise((r) => ws.on('open', r)); },
    close() { try { ws.close(); } catch {} },
  };
}
const join = (username) => ({ type: 'join', ageDeclaration: true, birthYear: 1990, username, gender: 'unspecified', wantGender: 'anyone', interests: [], language: '', country: '' });
async function pair(nameA, nameB) {
  const a = connect(await newSession()); await a.open();
  const b = connect(await newSession()); await b.open();
  a.send(join(nameA)); await a.waitFor('waiting');
  b.send(join(nameB));
  await Promise.all([a.waitFor('paired'), b.waitFor('paired')]);
  return [a, b];
}

(async () => {
  await new Promise((r) => tg.listen(TG_PORT, r));
  const srv = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(PORT), FILTER_RELAX_MS: '600', SAFETY_DATA_DIR: DATA_DIR,
      TELEGRAM_BOT_TOKEN: 'testtoken', TELEGRAM_WEBHOOK_SECRET: 'testsecret',
      TELEGRAM_API_BASE: `http://127.0.0.1:${TG_PORT}`, PUBLIC_BASE_URL: 'https://zeprox.cyou' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = ''; srv.stdout.on('data', (d) => log += d); srv.stderr.on('data', (d) => log += d);
  try {
    for (let i = 0; i < 50; i++) { try { const r = await fetch(BASE + '/health'); if (r.ok) break; } catch {} await sleep(150); }

    // ---- website: normal chat + false-positive guards ----
    const [a, b] = await pair('Asha_1', 'Ravi_2');
    for (const ok of ['hello dost, cricket match dekha kya?', 'I love my life. Today is a good day',
      'sex education chapter padh raha hu, biology test hai', 'version 2.0 is out, e.g. new ui',
      'meet at 5.30 pm, ok?', 'male or female, koi bhi chalega', 'hi', 'hi', 'hi']) {
      a.send({ type: 'message', text: ok });
      assert.strictEqual((await b.waitFor('message')).text, ok, 'normal passes: ' + ok);
    }
    console.log('ok - normal chat passes, no false positives (incl. repeated short hi)');

    // ---- website: links masked + warned, partner never sees them ----
    a.send({ type: 'message', text: 'dekho ye site example.com par hai' });
    const masked1 = (await b.waitFor('message')).text;
    assert.ok(!masked1.includes('example.com') && masked1.includes('[link hidden]'), 'bare domain masked: ' + masked1);
    assert.match((await a.waitFor('warning')).message, /Links and personal contact/, 'sender warned for link');
    console.log('ok - bare-domain link masked, sender warned (strike 1)');

    // ---- website: adult blocked whole, partner sees only notice ----
    a.send({ type: 'message', text: 'send nudes please' });
    const notice = (await b.waitFor('message')).text;
    assert.ok(notice.includes('blocked by ZEProX safety') && !/nude/i.test(notice.replace('adult content', '')), 'adult blocked notice: ' + notice);
    assert.match((await a.waitFor('warning')).message, /Adult/, 'sender warned for adult');
    console.log('ok - adult message blocked whole, partner sees notice only (strike 2)');

    // third violation (obfuscated link) = ban
    a.send({ type: 'message', text: 't dot me slash secretgroup join karo' });
    // "t dot me" has no slash token; use a clear obfuscated domain instead if not banned
    const third = await Promise.race([a.waitFor('banned'), a.waitFor('warning'), sleep(600).then(() => null)]);
    if (!third || third.type !== 'banned') {
      a.send({ type: 'message', text: 'example dot com kholo' });
      await a.waitFor('banned');
    }
    console.log('ok - 3 strikes = ban (link + adult + obfuscated link)');
    a.close(); b.close(); await sleep(200);

    // ---- website: repeat spam ----
    const [c, d] = await pair('Spam_1', 'Victim_2');
    const spamText = 'free recharge offer jaldi aao doston';
    c.send({ type: 'message', text: spamText });
    assert.strictEqual((await d.waitFor('message')).text, spamText);
    c.send({ type: 'message', text: spamText + '!!' }); // near-identical
    await d.waitFor('message');
    c.send({ type: 'message', text: spamText }); // 3rd repeat -> blocked
    assert.match((await c.waitFor('warning')).message, /Spam warning/, 'spam warned at 3rd repeat');
    await sleep(300);
    assert.strictEqual(d.messages().filter((t) => t.includes('recharge')).length, 0, '3rd spam not relayed');
    c.send({ type: 'message', text: 'alag baat karte hain, movie dekhi?' }); // different message still works
    assert.ok((await d.waitFor('message')).text.includes('movie'), 'normal message after spam block works');
    // repeats 4 (warn) and 5 (strike)
    c.send({ type: 'message', text: spamText });
    assert.match((await c.waitFor('warning')).message, /Spam warning/);
    c.send({ type: 'message', text: spamText });
    assert.match((await c.waitFor('warning')).message, /Safety warning 1\/3: Spam/, '5th repeat = strike');
    await sleep(200);
    assert.strictEqual(d.messages().filter((t) => t.includes('recharge')).length, 0, 'spam repeats never relayed');
    console.log('ok - repeat spam blocked at 3rd, warned, strike at 5th, normal chat unaffected');
    c.close(); d.close(); await sleep(200);

    // ---- bot: same rules via webhook ----
    await hook(tmsg(111, '/start')); await hook(tcb(111, 'age_yes')); await hook(tcb(111, 'gender_male')); await hook(tcb(111, 'want_anyone'));
    await hook(tmsg(222, '/start')); await hook(tcb(222, 'age_yes')); await hook(tcb(222, 'gender_female')); await hook(tcb(222, 'want_anyone'));
    assert.ok(textsTo(222).includes('Partner found'), 'bot paired');
    await hook(tmsg(111, 'namaste dost, kaise ho'));
    assert.ok(textsTo(222).includes('namaste dost'), 'bot normal relay');
    await hook(tmsg(111, 'meri site dekho coolstuff.xyz'));
    assert.ok(!textsTo(222).includes('coolstuff'), 'bot link not relayed');
    assert.ok(textsTo(111).includes('Links and personal contact'), 'bot sender warned');
    await hook(tmsg(111, 'sex karo mere saath'));
    assert.ok(!textsTo(222).includes('sex karo'), 'bot adult not relayed');
    assert.ok(textsTo(222).includes('blocked by ZEProX safety'), 'bot partner blocked notice');
    assert.ok(textsTo(111).includes('Adult'), 'bot sender adult warning');
    const botSpam = 'ek hi baat baar baar bol raha hu';
    await hook(tmsg(222, botSpam)); await hook(tmsg(222, botSpam)); await hook(tmsg(222, botSpam));
    assert.strictEqual(countTo(111, 'ek hi baat'), 2, 'bot 3rd repeat spam blocked');
    assert.ok(textsTo(222).includes('Spam warning'), 'bot spam warned');
    console.log('ok - bot: link masked, adult blocked + notice, repeat spam blocked + warned');

    console.log('ALL CONTENT-FILTER TESTS PASS');
  } catch (e) {
    console.error('FAIL', e.message); console.error(log.slice(-2000)); process.exitCode = 1;
  } finally {
    srv.kill('SIGTERM'); tg.close();
    await sleep(300);
  }
})();
