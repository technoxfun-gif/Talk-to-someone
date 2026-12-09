'use strict';

/*
 * Local smoke test: starts server.js on a test port and checks pairing,
 * message relay both ways, typing, next, disconnect and block behaviour
 * with real WebSocket clients. Run with: npm test
 */

const { spawn } = require('child_process');
const assert = require('assert');
const WebSocket = require('ws');

const PORT = 34567;
const URL = `ws://127.0.0.1:${PORT}`;

function connect(name) {
  const ws = new WebSocket(URL);
  const inbox = [];
  const waiters = [];
  ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    const index = waiters.findIndex((w) => w.type === msg.type);
    if (index !== -1) {
      const [waiter] = waiters.splice(index, 1);
      waiter.resolve(msg);
    } else {
      inbox.push(msg);
    }
  });
  return {
    name,
    ws,
    send(payload) { ws.send(JSON.stringify(payload)); },
    waitFor(type, timeoutMs = 3000) {
      const index = inbox.findIndex((m) => m.type === type);
      if (index !== -1) return Promise.resolve(inbox.splice(index, 1)[0]);
      return new Promise((resolve, reject) => {
        const waiter = { type, resolve };
        waiters.push(waiter);
        setTimeout(() => {
          const i = waiters.indexOf(waiter);
          if (i !== -1) {
            waiters.splice(i, 1);
            reject(new Error(`${name}: timed out waiting for "${type}"`));
          }
        }, timeoutMs);
      });
    },
    has(type) { return inbox.some((m) => m.type === type); },
    close() { ws.close(); },
  };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForHealth() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/health`);
      if (res.ok) return res.json();
    } catch { /* server not up yet */ }
    await sleep(100);
  }
  throw new Error('server did not become healthy');
}

async function main() {
  const server = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(PORT), FILTER_RELAX_MS: '600' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d; });
  server.stderr.on('data', (d) => { serverLog += d; });

  try {
    const health = await waitForHealth();
    assert.strictEqual(health.ok, true);
    console.log('ok - GET /health');

    const a = connect('A');
    const b = connect('B');
    await Promise.all([
      new Promise((r) => a.ws.on('open', r)),
      new Promise((r) => b.ws.on('open', r)),
    ]);

    // A waits alone, then B joins and they pair (shared interest: Music).
    a.send({ type: 'join', username: 'Alice_1', gender: 'female', wantGender: 'anyone', interests: ['Music', 'Cricket'], language: 'Hindi', country: 'India' });
    await a.waitFor('waiting');
    b.send({ type: 'join', username: 'Bob_2', gender: 'male', wantGender: 'female', interests: ['Music'], language: '', country: '' });
    const [pairedA, pairedB] = await Promise.all([a.waitFor('paired'), b.waitFor('paired')]);
    assert.strictEqual(pairedA.peer.username, 'Bob_2');
    assert.strictEqual(pairedB.peer.username, 'Alice_1');
    assert.deepStrictEqual(pairedA.sharedInterests, ['Music']);
    console.log('ok - pairing with shared interests');

    // Messages relay both ways; over-long messages are rejected.
    a.send({ type: 'message', text: 'hello from A' });
    assert.strictEqual((await b.waitFor('message')).text, 'hello from A');
    b.send({ type: 'message', text: 'hello from B' });
    assert.strictEqual((await a.waitFor('message')).text, 'hello from B');
    a.send({ type: 'message', text: 'x'.repeat(501) });
    await a.waitFor('error');
    await sleep(150);
    assert.strictEqual(b.has('message'), false);
    console.log('ok - message relay both ways + length limit');

    // Typing indicator relays.
    a.send({ type: 'typing', isTyping: true });
    assert.strictEqual((await b.waitFor('typing')).isTyping, true);
    console.log('ok - typing indicator');

    // Next: A requeues, B is told and requeued. C then pairs with B
    // (longest waiting, shared interest), leaving A waiting.
    a.send({ type: 'next' });
    await a.waitFor('waiting');
    assert.strictEqual((await b.waitFor('partner_left')).reason, 'next');
    await b.waitFor('waiting');

    const c = connect('C');
    await new Promise((r) => c.ws.on('open', r));
    c.send({ type: 'join', username: 'Cara_3', gender: 'female', wantGender: 'anyone', interests: ['Music'], language: '', country: '' });
    const [pairedC, pairedB2] = await Promise.all([c.waitFor('paired'), b.waitFor('paired')]);
    assert.strictEqual(pairedC.peer.username, 'Bob_2');
    assert.strictEqual(pairedB2.peer.username, 'Cara_3');
    console.log('ok - next requeues and rematches');

    // Disconnect: C drops, B is told and requeued, then pairs with A again.
    c.close();
    assert.strictEqual((await b.waitFor('partner_left')).reason, 'disconnect');
    const [pairedB3, pairedA2] = await Promise.all([b.waitFor('paired'), a.waitFor('paired')]);
    assert.strictEqual(pairedB3.peer.username, 'Alice_1');
    assert.strictEqual(pairedA2.peer.username, 'Bob_2');
    console.log('ok - disconnect notifies partner and rematches');

    // Block: B blocks A; both requeue but must NOT be rematched together.
    b.send({ type: 'block' });
    await b.waitFor('waiting');
    assert.strictEqual((await a.waitFor('partner_left')).reason, 'block');
    await a.waitFor('waiting');
    await sleep(400);
    assert.strictEqual(a.has('paired'), false, 'blocked pair must not rematch');
    assert.strictEqual(b.has('paired'), false, 'blocked pair must not rematch');
    console.log('ok - blocked pair is not rematched');

    // Stop: A leaves the queue entirely.
    a.send({ type: 'stop' });
    await a.waitFor('stopped');
    console.log('ok - stop leaves the queue');

    a.close();
    b.close();

    // Filter relax: two boys both filtering for girls must not stay
    // stuck forever; after the relax time they pair with each other.
    const d = connect('D');
    const e = connect('E');
    await Promise.all([
      new Promise((r) => d.ws.on('open', r)),
      new Promise((r) => e.ws.on('open', r)),
    ]);
    d.send({ type: 'join', username: 'Dev_1', gender: 'male', wantGender: 'female', interests: [], language: '', country: '' });
    await d.waitFor('waiting');
    e.send({ type: 'join', username: 'Eshan_2', gender: 'male', wantGender: 'female', interests: [], language: '', country: '' });
    await e.waitFor('waiting');
    const [pairedD, pairedE] = await Promise.all([d.waitFor('paired', 5000), e.waitFor('paired', 5000)]);
    assert.strictEqual(pairedD.peer.username, 'Eshan_2');
    assert.strictEqual(pairedE.peer.username, 'Dev_1');
    console.log('ok - filter relaxes so nobody stays stuck');
    // Gift relay between paired strangers.
    d.send({ type: 'gift', gift: 'Rose' });
    assert.strictEqual((await e.waitFor('gift')).gift, 'Rose');
    console.log('ok - gift relay');

    d.close();
    e.close();
    // Group room: two people join, room message broadcasts.
    const f = connect('F');
    const g = connect('G');
    await Promise.all([
      new Promise((r) => f.ws.on('open', r)),
      new Promise((r) => g.ws.on('open', r)),
    ]);
    f.send({ type: 'join_room', room: 'Music', username: 'Farah_1', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '' });
    assert.strictEqual((await f.waitFor('room_joined')).members, 1);
    g.send({ type: 'join_room', room: 'Music', username: 'Gopal_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    assert.strictEqual((await g.waitFor('room_joined')).members, 2);
    await f.waitFor('room_system');
    g.send({ type: 'room_message', text: 'hello room' });
    const roomMsg = await f.waitFor('room_message');
    assert.strictEqual(roomMsg.from, 'Gopal_2');
    assert.strictEqual(roomMsg.text, 'hello room');
    console.log('ok - group room join + broadcast');
    f.close();
    g.close();

    console.log('\nAll chat server tests passed.');
  } finally {
    server.kill('SIGTERM');
    await sleep(200);
    if (server.exitCode === null) server.kill('SIGKILL');
    if (process.exitCode) console.error(serverLog);
  }
}

main().catch((err) => {
  console.error('TEST FAILED:', err.message);
  process.exitCode = 1;
});
