'use strict';

/*
 * Local smoke test: starts server.js on a test port and checks pairing,
 * message relay both ways, typing, next, disconnect and block behaviour
 * with real WebSocket clients. Run with: npm test
 */

const { spawn } = require('child_process');
const assert = require('assert');
const WebSocket = require('ws');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const PORT = 34567;
const URL = `ws://127.0.0.1:${PORT}`;

function connect(name) {
  const token = crypto.randomBytes(32).toString('base64url');
  const ws = new WebSocket(URL, { headers: { Cookie: 'zeprox_sid=' + token } });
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
    env: { ...process.env, PORT: String(PORT), FILTER_RELAX_MS: '600',
      SAFETY_DISABLE_VIDEO: '0', SAFETY_DISABLE_VOICE: '0', SAFETY_DISABLE_PHOTO: '0',
      SAFETY_DISABLE_CONFESSIONS: '0', SAFETY_DISABLE_PUBLIC_ROOMS: '0',
      SAFETY_DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'zeprox-test-safety-')) },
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
    a.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Alice_1', gender: 'female', wantGender: 'anyone', interests: ['Music', 'Cricket'], language: 'Hindi', country: 'India' });
    await a.waitFor('waiting');
    b.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Bob_2', gender: 'male', wantGender: 'female', interests: ['Music'], language: '', country: '' });
    const [pairedAvatarA, pairedAvatarB] = await Promise.all([a.waitFor('paired'), b.waitFor('paired')]);
    assert.strictEqual(pairedAvatarA.peer.username, 'Bob_2');
    assert.strictEqual(pairedAvatarB.peer.username, 'Alice_1');
    assert.deepStrictEqual(pairedAvatarA.sharedInterests, ['Music']);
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
    c.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Cara_3', gender: 'female', wantGender: 'anyone', interests: ['Music'], language: '', country: '' });
    const [pairedC, pairedAvatarB2] = await Promise.all([c.waitFor('paired'), b.waitFor('paired')]);
    assert.strictEqual(pairedC.peer.username, 'Bob_2');
    assert.strictEqual(pairedAvatarB2.peer.username, 'Cara_3');
    console.log('ok - next requeues and rematches');

    // Disconnect: C drops, B is told and requeued, then pairs with A again.
    c.close();
    assert.strictEqual((await b.waitFor('partner_left')).reason, 'disconnect');
    const [pairedAvatarB3, pairedAvatarA2] = await Promise.all([b.waitFor('paired'), a.waitFor('paired')]);
    assert.strictEqual(pairedAvatarB3.peer.username, 'Alice_1');
    assert.strictEqual(pairedAvatarA2.peer.username, 'Bob_2');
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
    d.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Dev_1', gender: 'male', wantGender: 'female', interests: [], language: '', country: '' });
    await d.waitFor('waiting');
    e.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Eshan_2', gender: 'male', wantGender: 'female', interests: [], language: '', country: '' });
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
    f.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: 'Music', username: 'Farah_1', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '' });
    assert.strictEqual((await f.waitFor('room_joined')).members, 1);
    g.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: 'Music', username: 'Gopal_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    assert.strictEqual((await g.waitFor('room_joined')).members, 2);
    await f.waitFor('room_system');
    g.send({ type: 'room_message', text: 'hello room' });
    const roomMsg = await f.waitFor('room_message');
    assert.strictEqual(roomMsg.from, 'Gopal_2');
    assert.strictEqual(roomMsg.text, 'hello room');
    console.log('ok - group room join + broadcast');
    f.close();
    g.close();


    // Global room + safety filter masking.
    const h = connect('H'); const i2 = connect('I');
    await Promise.all([new Promise((r) => h.ws.on('open', r)), new Promise((r) => i2.ws.on('open', r))]);
    h.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: 'Global', username: 'Hina_1', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '' });
    assert.strictEqual((await h.waitFor('room_joined')).room, 'Global');
    i2.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: 'Global', username: 'Imran_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    await i2.waitFor('room_joined'); await h.waitFor('room_system');
    i2.send({ type: 'room_message', text: 'call me 9876543210 you bitch' });
    const masked = await h.waitFor('room_message');
    assert.ok(!masked.text.includes('9876543210') && !/bitch/i.test(masked.text), 'safety filter masks number+abuse: ' + masked.text);
    assert.strictEqual((await i2.waitFor('warning')).strikes, 1);
    console.log('ok - global room + safety filter + warning');
    h.close(); i2.close();

    // Image, sticker and RTC signaling relay only to partner.
    const j = connect('J'); const k = connect('K'); const outsider = connect('Out');
    await Promise.all([j, k, outsider].map((c) => new Promise((r) => c.ws.on('open', r))));
    j.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Jaya_1', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '' });
    await j.waitFor('waiting');
    k.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Kiran_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    await Promise.all([j.waitFor('paired'), k.waitFor('paired')]);
    outsider.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Omar_3', gender: 'male', wantGender: 'female', interests: [], language: '', country: '' });
    await outsider.waitFor('waiting');
    const img = 'data:image/jpeg;base64,' + Buffer.from([0xff,0xd8,0xff,0xe0,0,0x10,0x4a,0x46,0x49,0x46,0]).toString('base64');
    j.send({ type: 'image', data: img });
    assert.strictEqual((await k.waitFor('image')).data, img);
    j.send({ type: 'sticker', sticker: '😂' });
    assert.strictEqual((await k.waitFor('sticker')).sticker, '😂');
    j.send({ type: 'image', data: 'data:text/html;base64,PHNjcmlwdD4=' });
    await j.waitFor('error');
    j.send({ type: 'rtc_offer', sdp: { type: 'offer', sdp: 'v=0 fake-sdp' } });
    assert.strictEqual((await k.waitFor('rtc_offer')).sdp.sdp, 'v=0 fake-sdp');
    k.send({ type: 'rtc_answer', sdp: { type: 'answer', sdp: 'v=0 answer' } });
    assert.strictEqual((await j.waitFor('rtc_answer')).sdp.type, 'answer');
    j.send({ type: 'rtc_ice', candidate: { candidate: 'candidate:1', sdpMid: '0' } });
    await k.waitFor('rtc_ice');
    j.send({ type: 'rtc_end' });
    await k.waitFor('rtc_end');
    await sleep(150);
    assert.strictEqual(outsider.has('rtc_offer'), false, 'rtc must relay only to partner');
    assert.strictEqual(outsider.has('image'), false);
    console.log('ok - image + sticker + rtc signaling partner-only');
    j.close(); k.close(); outsider.close();

    // Create private room, join by code only; public room listed.
    const m = connect('M'); const n = connect('N');
    await Promise.all([m, n].map((c) => new Promise((r) => c.ws.on('open', r))));
    m.send({ type: 'create_room', ageDeclaration: true, birthYear: 1990, name: 'Secret Club', private: true, username: 'Meera_1', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '' });
    const created = await m.waitFor('room_created');
    assert.ok(created.code && created.private);
    await m.waitFor('room_joined');
    n.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: created.room, username: 'Nikhil_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    await n.waitFor('error'); // no code -> rejected
    n.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: '', code: 'WRONG1', username: 'Nikhil_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    await n.waitFor('error');
    n.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: '', code: created.code, username: 'Nikhil_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    assert.strictEqual((await n.waitFor('room_joined')).name, 'Secret Club');
    n.send({ type: 'create_room', ageDeclaration: true, birthYear: 1990, name: 'Cricket Fans', private: false, username: 'Nikhil_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    const pub = await n.waitFor('room_created');
    assert.strictEqual(pub.private, false);
    await n.waitFor('room_joined');
    m.send({ type: 'rooms_list' });
    const list = await m.waitFor('rooms_list');
    assert.ok(list.rooms.some((r) => r.name === 'Cricket Fans'));
    assert.ok(!list.rooms.some((r) => r.name === 'Secret Club'), 'private room must not be listed');
    console.log('ok - create private/public rooms + join by code');

    // Confessions + ScrollX broadcast, react, list.
    m.send({ type: 'feed_post', kind: 'confession', text: 'I secretly love old songs' });
    const [postM, postN] = await Promise.all([m.waitFor('feed_post'), n.waitFor('feed_post')]);
    assert.strictEqual(postM.post.text, 'I secretly love old songs');
    assert.strictEqual(postN.post.id, postM.post.id);
    n.send({ type: 'feed_react', kind: 'confession', id: postM.post.id });
    assert.strictEqual((await m.waitFor('feed_react')).likes, 1);
    n.send({ type: 'feed_post', kind: 'scrollx', text: 'Hello ScrollX world' });
    await m.waitFor('feed_post');
    m.send({ type: 'feed_list' });
    const feed = await m.waitFor('feed_list');
    assert.ok(feed.confessions.length >= 1 && feed.scrollx.length >= 1);
    console.log('ok - confessions + scrollx feed');
    m.close(); n.close();


    // Voice relay (partner + room) and validation; PWA manifest + sitemap.
    const manifestRes = await fetch(`http://127.0.0.1:${PORT}/manifest.webmanifest`);
    assert.strictEqual(manifestRes.status, 200);
    const manifest = await manifestRes.json();
    assert.strictEqual(manifest.display, 'standalone');
    assert.ok(manifest.icons.some((i) => i.src === '/icon.svg'));
    const sitemap = await (await fetch(`http://127.0.0.1:${PORT}/sitemap.xml`)).text();
    assert.ok(!sitemap.includes('<lastmod>'), 'sitemap omits unverified blanket lastmod');
    const v = connect('V'); const w = connect('W'); const vOut = connect('VOut');
    await Promise.all([v, w, vOut].map((c) => new Promise((r) => c.ws.on('open', r))));
    v.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Veena_1', gender: 'female', wantGender: 'anyone', interests: ['Anime'], language: 'Hindi', country: 'India' });
    await v.waitFor('waiting');
    w.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Wasim_2', gender: 'male', wantGender: 'anyone', interests: ['Anime'], language: 'Hindi', country: 'India' });
    await Promise.all([v.waitFor('paired'), w.waitFor('paired')]);
    const voice = 'data:audio/webm;codecs=opus;base64,' + Buffer.from([0x1a,0x45,0xdf,0xa3,0x93,0x42,0x82,0x88]).toString('base64');
    v.send({ type: 'voice', data: voice, duration: 5 });
    const gotVoice = await w.waitFor('voice');
    assert.strictEqual(gotVoice.data, voice);
    assert.strictEqual(gotVoice.duration, 5);
    v.send({ type: 'voice', data: 'data:text/html;base64,PHNjcmlwdD4=', duration: 1 });
    await v.waitFor('error'); // wrong mime rejected
    v.send({ type: 'voice', data: 'data:audio/webm;base64,' + 'A'.repeat(400001), duration: 1 });
    await v.waitFor('error'); // oversize rejected
    await sleep(150);
    assert.strictEqual(vOut.has('voice'), false, 'voice must relay only to partner');
    v.close(); w.close(); vOut.close();
    const vr1 = connect('VR1'); const vr2 = connect('VR2');
    await Promise.all([vr1, vr2].map((c) => new Promise((r) => c.ws.on('open', r))));
    vr1.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: 'Global', username: 'Vani_1', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '' });
    await vr1.waitFor('room_joined');
    vr2.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: 'Global', username: 'Vikram_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    await vr2.waitFor('room_joined'); await vr1.waitFor('room_system');
    vr2.send({ type: 'voice', data: voice, duration: 99 });
    const roomVoice = await vr1.waitFor('voice');
    assert.strictEqual(roomVoice.from, 'Vikram_2');
    assert.strictEqual(roomVoice.duration, 30, 'duration clamped to 30');
    console.log('ok - voice relay + validation + manifest/sitemap');
    vr1.close(); vr2.close();


    // Avatar, friend requests, daily poll, voice-room signaling.
    const fa = connect('FA'); const fb = connect('FB');
    await Promise.all([fa, fb].map((c) => new Promise((r) => c.ws.on('open', r))));
    fa.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Asha_1', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '', avatar: '🦊', avatarColor: '#9333EA' });
    await fa.waitFor('waiting');
    fb.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Bala_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '', avatar: '🚀', avatarColor: '#3D4BFF' });
    const [avatarPairA, avatarPairB] = await Promise.all([fa.waitFor('paired'), fb.waitFor('paired')]);
    assert.strictEqual(avatarPairA.peer.avatar, '🚀');
    assert.strictEqual(avatarPairB.peer.avatar, '🦊');
    fa.send({ type: 'friend', action: 'request' });
    assert.strictEqual((await fb.waitFor('friend_request')).from, 'Asha_1');
    fb.send({ type: 'friend', action: 'accept' });
    assert.strictEqual((await fa.waitFor('friend_response')).accepted, true);
    const pollBefore = await (await fetch(`http://127.0.0.1:${PORT}/api/poll`)).json();
    const pollAfter = await (await fetch(`http://127.0.0.1:${PORT}/api/poll`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ option: 1, token: 'test-token-1' }) })).json();
    assert.strictEqual(pollAfter.poll.total, pollBefore.poll.total + 1);
    assert.strictEqual(pollAfter.voted, true);
    fa.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: 'Global', username: 'Asha_1', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '', avatar: '🦊' });
    const roomA = await fa.waitFor('room_joined');
    fb.send({ type: 'join_room', ageDeclaration: true, birthYear: 1990, room: 'Global', username: 'Bala_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '', avatar: '🚀' });
    const roomB = await fb.waitFor('room_joined'); await fa.waitFor('room_system');
    fa.send({ type: 'voice_room', action: 'join' });
    await fa.waitFor('voice_joined');
    fb.send({ type: 'voice_room', action: 'join' });
    const voiceB = await fb.waitFor('voice_joined');
    assert.ok(voiceB.members.some((m) => m.id === roomA.selfId));
    await fa.waitFor('voice_member_joined');
    fb.send({ type: 'voice_room', action: 'signal', targetId: roomA.selfId, signal: { kind: 'offer', sdp: { type: 'offer', sdp: 'fake' } } });
    assert.strictEqual((await fa.waitFor('voice_signal')).fromId, roomB.selfId);
    console.log('ok - avatar + friend request + daily poll + voice room');
    fa.close(); fb.close();

    // Strike ban: 3 abusive messages = removed.
    const o = connect('O'); const q = connect('Q');
    await Promise.all([o, q].map((c) => new Promise((r) => c.ws.on('open', r))));
    o.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Ovi_1', gender: 'female', wantGender: 'anyone', interests: [], language: '', country: '' });
    await o.waitFor('waiting');
    q.send({ type: 'join', ageDeclaration: true, birthYear: 1990, username: 'Quinn_2', gender: 'male', wantGender: 'anyone', interests: [], language: '', country: '' });
    await Promise.all([o.waitFor('paired'), q.waitFor('paired')]);
    o.send({ type: 'message', text: 'you bitch' });
    assert.strictEqual((await o.waitFor('warning')).strikes, 1);
    await q.waitFor('message');
    o.send({ type: 'message', text: 'bitch again' });
    assert.strictEqual((await o.waitFor('warning')).strikes, 2);
    await q.waitFor('message');
    o.send({ type: 'message', text: 'bitch third' });
    await o.waitFor('banned');
    await q.waitFor('partner_left');
    console.log('ok - 3 strikes ban');
    o.close(); q.close();

    // Aggregate metrics: counters only, no usernames/IDs, noindex.
    const metricsRes = await fetch(`http://127.0.0.1:${PORT}/api/metrics`);
    assert.strictEqual(metricsRes.status, 200);
    assert.strictEqual(metricsRes.headers.get('x-robots-tag'), 'noindex');
    const metricsBody = await metricsRes.json();
    assert.ok(metricsBody.metrics.chatStarts >= 2);
    assert.ok(metricsBody.metrics.matches >= 1);
    assert.ok(metricsBody.metrics.queueJoins >= 1);
    assert.ok(metricsBody.metrics.waitSamples >= 2);
    assert.ok(!JSON.stringify(metricsBody).includes('Alice_1'));
    const health2 = await (await fetch(`http://127.0.0.1:${PORT}/health`)).json();
    assert.ok(health2.metrics && health2.metrics.resetsOnRestart === true);
    console.log('ok - aggregate metrics (privacy-safe, noindex)');

    // Streaming geo search (Infinity3 W3T6): totals pinned to shipped dataset.
    const geo = async (qs) => (await fetch(`http://127.0.0.1:${PORT}/api/geo?${qs}`)).json();
    const gDelhi = await geo('q=delhi&limit=5');
    assert.strictEqual(gDelhi.total, 8);
    assert.strictEqual(gDelhi.records, 172394);
    assert.strictEqual(gDelhi.results[0].name, 'Delhi');
    assert.strictEqual(gDelhi.results[0].country, 'IN');
    const gDelhiPage2 = await geo('q=delhi&limit=5&page=1');
    assert.strictEqual(gDelhiPage2.results.length, 3);
    const gIn = await geo('cc=IN&limit=5'); // 7245, not 7598 (admin1 "IN"=Indiana must not match)
    assert.strictEqual(gIn.total, 7245);
    assert.strictEqual(gIn.results[0].name, 'Mumbai');
    const gSao = await geo('q=sao&limit=3'); // diacritic-insensitive
    assert.strictEqual(gSao.total, 497);
    assert.strictEqual(gSao.results[0].name, 'São Paulo');
    const gNone = await geo('q=xyzqq&limit=5');
    assert.strictEqual(gNone.total, 0);
    assert.deepStrictEqual(gNone.results, []);
    const worldRes = await fetch(`http://127.0.0.1:${PORT}/world/`);
    assert.strictEqual(worldRes.status, 200);
    assert.ok((await worldRes.text()).includes('geoQ'));
    console.log('ok - streaming geo search + /world/');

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
