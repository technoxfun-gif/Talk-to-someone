'use strict';

/*
 * P0 safety containment test (staging defaults): starts server.js with NO
 * SAFETY_DISABLE_* overrides (so video/voice/photo/confessions/public
 * rooms must be disabled) and an isolated SAFETY_DATA_DIR, then proves
 * with real WebSocket clients:
 *   1. /api/safety/session sets an httpOnly cookie + reports disabled flags
 *   2. 18+ gate: join without declaration and with an underage birth year
 *      are rejected; valid declaration pairs two clients
 *   3. disabled video signalling / photo / voice / confession / public
 *      room are rejected server-side and not relayed
 *   4. block persists after reconnect with the same cookie, and after a
 *      server restart with the same data dir
 *   5. report writes a metadata-only record to reports.json (no message text)
 *   6. 3-strike ban persists after reconnect and after restart
 * Run with: node scripts/test-safety.js   (or npm run test:safety)
 */

const { spawn } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');

const PORT = 34568;
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'zeprox-safety-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer() {
  const env = { ...process.env, PORT: String(PORT), FILTER_RELAX_MS: '600', SAFETY_DATA_DIR: DATA_DIR };
  for (const k of Object.keys(env)) if (k.startsWith('SAFETY_DISABLE_')) delete env[k];
  const proc = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'), env, stdio: ['ignore', 'pipe', 'pipe'],
  });
  proc.log = '';
  proc.stdout.on('data', (d) => { proc.log += d; });
  proc.stderr.on('data', (d) => { proc.log += d; });
  return proc;
}
async function waitHealth() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(BASE + '/health'); if (r.ok) return r.json(); } catch {}
    await sleep(100);
  }
  throw new Error('server did not become healthy');
}
async function stopServer(proc) {
  proc.kill('SIGTERM');
  await sleep(300);
  if (proc.exitCode === null) proc.kill('SIGKILL');
  await sleep(100);
}

/* Get a fresh browser-like session cookie from the real endpoint. */
async function newSession() {
  const res = await fetch(BASE + '/api/safety/session');
  assert.strictEqual(res.status, 200);
  const setCookie = res.headers.get('set-cookie') || '';
  assert.match(setCookie, /zeprox_sid=[A-Za-z0-9_-]{43}/, 'session cookie issued');
  assert.match(setCookie, /HttpOnly/i, 'cookie is httpOnly');
  const body = await res.json();
  return { cookie: setCookie.split(';')[0], flags: body.flags };
}

function connect(name, cookie) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}`, cookie ? { headers: { Cookie: cookie } } : {});
  const inbox = []; const waiters = [];
  ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    const i = waiters.findIndex((w) => w.type === msg.type && (!w.pred || w.pred(msg)));
    if (i !== -1) waiters.splice(i, 1)[0].resolve(msg); else inbox.push(msg);
  });
  return {
    name, ws, inbox,
    send(p) { ws.send(JSON.stringify(p)); },
    waitFor(type, pred, timeoutMs = 3000) {
      const i = inbox.findIndex((m) => m.type === type && (!pred || pred(m)));
      if (i !== -1) return Promise.resolve(inbox.splice(i, 1)[0]);
      return new Promise((resolve, reject) => {
        const w = { type, pred, resolve }; waiters.push(w);
        setTimeout(() => {
          const j = waiters.indexOf(w);
          if (j !== -1) { waiters.splice(j, 1); reject(new Error(`${name}: timeout waiting "${type}"`)); }
        }, timeoutMs);
      });
    },
    has(type) { return inbox.some((m) => m.type === type); },
    async open() { await new Promise((r) => ws.on('open', r)); },
    close() { try { ws.close(); } catch {} },
  };
}
const joinMsg = (username, extra = {}) => ({
  type: 'join', ageDeclaration: true, birthYear: 1990, username,
  gender: 'unspecified', wantGender: 'anyone', interests: [], language: '', country: '', ...extra,
});

async function main() {
  let server = startServer();
  try {
    const health = await waitHealth();
    assert.deepStrictEqual(health.safetyFlags, {
      videoDisabled: true, voiceDisabled: true, photoDisabled: true,
      confessionsDisabled: true, publicRoomsDisabled: true,
    });
    console.log('ok - staging defaults: all five features disabled');

    const sessA = await newSession();
    const sessB = await newSession();
    assert.strictEqual(sessA.flags.videoDisabled, true);
    console.log('ok - /api/safety/session sets httpOnly cookie + flags');

    // --- 18+ gate ---
    const a = connect('A', sessA.cookie); await a.open();
    a.send({ type: 'join', username: 'Alice_1', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '' });
    assert.strictEqual((await a.waitFor('error')).code, 'age_gate');
    a.send(joinMsg('Alice_1', { birthYear: new Date().getFullYear() - 15 }));
    assert.strictEqual((await a.waitFor('error')).code, 'age_gate');
    console.log('ok - 18+ gate rejects missing declaration and underage birth year');

    // No cookie at all -> no persistent session -> chat entry rejected.
    const anon = connect('Anon', null); await anon.open();
    anon.send(joinMsg('Anon_1'));
    assert.strictEqual((await anon.waitFor('error')).code, 'session_required');
    anon.close();
    console.log('ok - join without session cookie rejected');

    // --- pairing (two clients) ---
    const b = connect('B', sessB.cookie); await b.open();
    a.send(joinMsg('Alice_1'));
    await a.waitFor('waiting');
    b.send(joinMsg('Bob_2'));
    const [pa, pb] = await Promise.all([a.waitFor('paired'), b.waitFor('paired')]);
    assert.strictEqual(pa.peer.username, 'Bob_2');
    assert.strictEqual(pb.peer.username, 'Alice_1');
    a.send({ type: 'message', text: 'hello from A' });
    assert.strictEqual((await b.waitFor('message')).text, 'hello from A');
    console.log('ok - two-client pairing + text relay');

    // --- disabled surfaces rejected server-side, nothing relayed ---
    a.send({ type: 'rtc_offer', sdp: { type: 'offer', sdp: 'v=0 fake' } });
    const rtcErr = await a.waitFor('error');
    assert.strictEqual(rtcErr.code, 'feature_disabled'); assert.strictEqual(rtcErr.feature, 'video');
    a.send({ type: 'image', data: 'data:image/jpeg;base64,' + Buffer.from('x').toString('base64') });
    assert.strictEqual((await a.waitFor('error')).feature, 'photo');
    a.send({ type: 'voice', data: 'data:audio/webm;base64,' + Buffer.from('x').toString('base64'), duration: 2 });
    assert.strictEqual((await a.waitFor('error')).feature, 'voice');
    a.send({ type: 'feed_post', kind: 'confession', text: 'a secret' });
    assert.strictEqual((await a.waitFor('error')).feature, 'confessions');
    await sleep(200);
    assert.strictEqual(b.has('rtc_offer'), false, 'video signalling must not relay');
    assert.strictEqual(b.has('image'), false);
    assert.strictEqual(b.has('voice'), false);
    assert.strictEqual(b.has('feed_post'), false);
    console.log('ok - disabled video/photo/voice/confession rejected, not relayed');

    const sessC = await newSession();
    const c = connect('C', sessC.cookie); await c.open();
    c.send({ type: 'join_room', room: 'Global', ageDeclaration: true, birthYear: 1990, username: 'Cara_3', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '' });
    assert.strictEqual((await c.waitFor('error')).feature, 'public_rooms');
    c.close();
    console.log('ok - public room join rejected');

    // --- block persistence across reconnect (same cookies) ---
    a.send({ type: 'block' });
    await a.waitFor('waiting');
    assert.strictEqual((await b.waitFor('partner_left')).reason, 'block');
    await b.waitFor('waiting');
    await sleep(900); // past FILTER_RELAX_MS: relaxed matching must still respect block
    assert.strictEqual(a.has('paired'), false, 'blocked pair must not rematch (same connection)');
    assert.strictEqual(b.has('paired'), false);
    a.close(); b.close(); await sleep(200);

    const a2 = connect('A2', sessA.cookie); await a2.open();
    const b2 = connect('B2', sessB.cookie); await b2.open();
    a2.send(joinMsg('Alice_1')); // age flag persisted: no declaration needed, but sent anyway
    await a2.waitFor('waiting');
    b2.send({ type: 'join', username: 'Bob_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    await b2.waitFor('waiting'); // proves persisted age flag lets B back in
    await sleep(900);
    assert.strictEqual(a2.has('paired'), false, 'block must survive reconnect');
    assert.strictEqual(b2.has('paired'), false, 'block must survive reconnect');
    console.log('ok - block + age flag persist after reconnect with same cookie');
    a2.close(); b2.close(); await sleep(200);

    // --- report queue: metadata only, no message text ---
    const sessF = await newSession(); const sessG = await newSession();
    const f = connect('F', sessF.cookie); await f.open();
    const g = connect('G', sessG.cookie); await g.open();
    f.send(joinMsg('Farah_1')); await f.waitFor('waiting');
    g.send(joinMsg('Gopal_2'));
    await Promise.all([f.waitFor('paired'), g.waitFor('paired')]);
    g.send({ type: 'message', text: 'SECRET_MESSAGE_TEXT_XYZ' });
    await f.waitFor('message');
    f.send({ type: 'report', reason: 'unsafe' });
    await f.waitFor('waiting');
    await sleep(150);
    const reportsRaw = fs.readFileSync(path.join(DATA_DIR, 'reports.json'), 'utf8');
    const reports = JSON.parse(reportsRaw);
    assert.strictEqual(reports.length, 1);
    assert.strictEqual(reports[0].reason, 'unsafe');
    assert.strictEqual(reports[0].reportedName, 'Gopal_2');
    assert.ok(reports[0].reportedSession && reports[0].reporterSession, 'evidence session hashes present');
    assert.ok(!reportsRaw.includes('SECRET_MESSAGE_TEXT_XYZ'), 'no private message text stored');
    assert.ok(!reportsRaw.includes(sessG.cookie.split('=')[1]), 'raw session token not stored');
    console.log('ok - report queue file: metadata only, no message text, no raw token');
    f.close(); g.close(); await sleep(200);

    // --- ban: 3 strikes, persists after reconnect ---
    const sessD = await newSession(); const sessE = await newSession();
    const d = connect('D', sessD.cookie); await d.open();
    const e = connect('E', sessE.cookie); await e.open();
    d.send(joinMsg('Dev_1')); await d.waitFor('waiting');
    e.send(joinMsg('Eshan_2'));
    await Promise.all([d.waitFor('paired'), e.waitFor('paired')]);
    for (let i = 1; i <= 3; i++) {
      d.send({ type: 'message', text: 'you bitch ' + i });
      if (i < 3) { await d.waitFor('warning'); await e.waitFor('message'); }
    }
    await d.waitFor('banned');
    await e.waitFor('partner_left');
    d.close(); e.close(); await sleep(200);
    const d2 = connect('D2', sessD.cookie); await d2.open();
    await d2.waitFor('banned'); // enforced on reconnect, before any join
    d2.close();
    console.log('ok - 3-strike ban enforced on reconnect with same cookie');

    // --- restart: block + ban survive with same data dir ---
    await stopServer(server);
    server = startServer();
    await waitHealth();
    const a3 = connect('A3', sessA.cookie); await a3.open();
    const b3 = connect('B3', sessB.cookie); await b3.open();
    a3.send(joinMsg('Alice_1')); await a3.waitFor('waiting');
    b3.send(joinMsg('Bob_2')); await b3.waitFor('waiting');
    await sleep(900);
    assert.strictEqual(a3.has('paired'), false, 'block must survive server restart');
    assert.strictEqual(b3.has('paired'), false, 'block must survive server restart');
    const d3 = connect('D3', sessD.cookie); await d3.open();
    await d3.waitFor('banned');
    console.log('ok - block + ban persist after server restart (local JSON store)');
    a3.close(); b3.close(); d3.close();

    console.log('\nAll safety containment tests passed. Data dir:', DATA_DIR);
  } finally {
    await stopServer(server);
    if (process.exitCode) console.error(server.log);
  }
}

main().catch((err) => { console.error('SAFETY TEST FAILED:', err.message); process.exitCode = 1; });
