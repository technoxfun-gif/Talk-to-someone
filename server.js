'use strict';

/*
 * Chat with Strangers — anonymous one-to-one random matching server.
 *
 * Protocol (JSON over WebSocket):
 *   Client -> server:
 *     { type: 'join', username, gender, wantGender, interests, language, country }
 *       gender:     'male' | 'female' | 'unspecified'
 *       wantGender: 'anyone' | 'male' | 'female'
 *     { type: 'message', text }
 *     { type: 'typing', isTyping: true|false }
 *     { type: 'next' }    leave partner, go back to the queue
 *     { type: 'stop' }    leave partner and the queue
 *     { type: 'block' }   leave partner, never rematch them this session, requeue
 *     { type: 'report' }  same as block, plus an in-memory report count
 *   Server -> client:
 *     { type: 'waiting' }
 *     { type: 'paired', peer: { username, gender, interests, language, country }, sharedInterests }
 *     { type: 'message', text }
 *     { type: 'typing', isTyping }
 *     { type: 'partner_left', reason: 'next'|'stop'|'disconnect'|'block'|'report' }
 *     { type: 'stopped' }
 *     { type: 'error', message }
 *
 * Privacy/safety: chat content is relayed only between the two paired
 * sockets. Nothing is stored or logged — no messages, no usernames.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PORT) || 3000;
const MAX_MESSAGE_LENGTH = 500;
const MAX_USERNAME_LENGTH = 20;
const MAX_INTERESTS = 10;
const RATE_LIMIT_COUNT = 20; // chat messages...
const RATE_LIMIT_WINDOW_MS = 10_000; // ...per 10 seconds, per connection
const TYPING_MIN_INTERVAL_MS = 300;
// Filters are a preference, not a hard wall: if no filter-matching
// partner appears within this time, match with anyone waiting so
// people are never stuck in the queue forever (e.g. many boys all
// filtering for girls when few girls are online).
const FILTER_RELAX_MS = Number(process.env.FILTER_RELAX_MS) || 10_000;

const GENDERS = new Set(['male', 'female', 'unspecified']);
const WANTS = new Set(['anyone', 'male', 'female']);
const ROOMS = ['Music','Movies','Gaming','Study','Travel','Cricket','Tech','Books'];
const GIFTS = new Set(['Rose','Coffee','Star','Heart']);

let nextId = 1;
const clients = new Set(); // every connected client object
const queue = []; // clients waiting for a partner, oldest first

function send(client, payload) {
  if (client.ws.readyState === WebSocket.OPEN) {
    client.ws.send(JSON.stringify(payload));
  }
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function parseProfile(msg) {
  const username = cleanText(msg.username, MAX_USERNAME_LENGTH);
  if (!/^[A-Za-z0-9_]{2,20}$/.test(username)) return null;

  const gender = GENDERS.has(msg.gender) ? msg.gender : 'unspecified';
  const wantGender = WANTS.has(msg.wantGender) ? msg.wantGender : 'anyone';

  let interests = [];
  if (Array.isArray(msg.interests)) {
    interests = [...new Set(
      msg.interests
        .map((item) => cleanText(item, 30))
        .filter(Boolean)
    )].slice(0, MAX_INTERESTS);
  }

  return {
    username,
    gender,
    wantGender,
    interests,
    language: cleanText(msg.language, 30),
    country: cleanText(msg.country, 40),
  };
}

function genderOk(want, gender) {
  return want === 'anyone' || want === gender;
}

function compatible(a, b) {
  if (a === b || a.partner || b.partner) return false;
  if (a.blocked.has(b.id) || b.blocked.has(a.id)) return false;
  if (!genderOk(a.profile.wantGender, b.profile.gender)) return false;
  if (!genderOk(b.profile.wantGender, a.profile.gender)) return false;
  // Language/country: if both named a specific one, they must agree.
  if (a.profile.language && b.profile.language &&
      a.profile.language.toLowerCase() !== b.profile.language.toLowerCase()) return false;
  if (a.profile.country && b.profile.country &&
      a.profile.country.toLowerCase() !== b.profile.country.toLowerCase()) return false;
  return true;
}

function sharedInterests(a, b) {
  const bSet = new Set(b.profile.interests.map((i) => i.toLowerCase()));
  return a.profile.interests.filter((i) => bSet.has(i.toLowerCase()));
}

function publicProfile(profile) {
  return {
    username: profile.username,
    gender: profile.gender,
    interests: profile.interests,
    language: profile.language,
    country: profile.country,
  };
}

function removeFromQueue(client) {
  const index = queue.indexOf(client);
  if (index !== -1) queue.splice(index, 1);
}

function pair(a, b) {
  removeFromQueue(a);
  removeFromQueue(b);
  a.partner = b;
  b.partner = a;
  const shared = sharedInterests(a, b);
  send(a, { type: 'paired', peer: publicProfile(b.profile), sharedInterests: shared });
  send(b, { type: 'paired', peer: publicProfile(a.profile), sharedInterests: shared });
}

/* Put a client in the queue, pairing immediately if someone compatible
 * is already waiting (most shared interests wins, then longest waiting). */
function enqueue(client, { excludeId = null } = {}) {
  if (client.partner || queue.includes(client)) return;
  let best = null;
  let bestShared = -1;
  for (const waiting of queue) {
    if (waiting.id === excludeId) continue; // just left them via Next/Block/Report
    if (!compatible(client, waiting)) continue;
    const shared = sharedInterests(client, waiting).length;
    if (shared > bestShared) {
      best = waiting;
      bestShared = shared;
    }
  }
  if (best) {
    pair(client, best);
  } else {
    client.queuedAt = Date.now();
    queue.push(client);
    send(client, { type: 'waiting' });
  }
}

/* Relaxed matching: anyone waiting longer than FILTER_RELAX_MS gets
 * paired with the best available person even if filters do not match
 * (blocked pairs still never rematch). Filter-matching partners are
 * still preferred when available. */
function matchRelaxed() {
  const now = Date.now();
  for (const client of [...queue]) {
    if (!queue.includes(client) || client.partner) continue;
    if (now - (client.queuedAt || now) < FILTER_RELAX_MS) continue;
    let best = null;
    let bestScore = -1;
    for (const waiting of queue) {
      if (waiting === client || waiting.partner) continue;
      if (client.blocked.has(waiting.id) || waiting.blocked.has(client.id)) continue;
      const score = (compatible(client, waiting) ? 100 : 0) +
        sharedInterests(client, waiting).length;
      if (score > bestScore) {
        best = waiting;
        bestScore = score;
      }
    }
    if (best) pair(client, best);
  }
}

const relaxTimer = setInterval(matchRelaxed, 1000);
relaxTimer.unref();

/* End the current pairing. The partner is told why and put back in the
 * queue (unless they have disconnected). */
function unpair(client, reason, { requeuePartner = true } = {}) {
  const partner = client.partner;
  client.partner = null;
  if (!partner) return null;
  partner.partner = null;
  send(partner, { type: 'partner_left', reason });
  if (requeuePartner && clients.has(partner)) enqueue(partner);
  return partner;
}

function handleJoin(client, msg) {
  const profile = parseProfile(msg);
  if (!profile) {
    send(client, { type: 'error', message: 'Please choose a username (2-20 letters, numbers or _).' });
    return;
  }
  // Re-joining while paired/queued starts fresh with the new profile.
  const previousPartnerId = client.partner ? client.partner.id : null;
  unpair(client, 'next');
  removeFromQueue(client);
  leaveRoom(client);
  client.profile = profile;
  enqueue(client, { excludeId: previousPartnerId });
}

function handleMessage(client, msg) {
  if (!client.partner) {
    send(client, { type: 'error', message: 'You are not connected to a stranger yet.' });
    return;
  }
  const text = typeof msg.text === 'string' ? msg.text.trim() : '';
  if (!text) return;
  if (text.length > MAX_MESSAGE_LENGTH) {
    send(client, { type: 'error', message: `Messages can be at most ${MAX_MESSAGE_LENGTH} characters.` });
    return;
  }
  const now = Date.now();
  client.messageTimes = client.messageTimes.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (client.messageTimes.length >= RATE_LIMIT_COUNT) {
    send(client, { type: 'error', message: 'You are sending messages too fast. Please slow down.' });
    return;
  }
  client.messageTimes.push(now);
  send(client.partner, { type: 'message', text });
}

function handleTyping(client, msg) {
  if (!client.partner) return;
  const now = Date.now();
  if (now - client.lastTypingAt < TYPING_MIN_INTERVAL_MS) return;
  client.lastTypingAt = now;
  send(client.partner, { type: 'typing', isTyping: msg.isTyping === true });
}

function handleLeave(client, action) {
  removeFromQueue(client);
  leaveRoom(client);
  if (action === 'block' || action === 'report') {
    const partner = client.partner;
    if (partner) {
      // Neither side is rematched with the other for this session.
      client.blocked.add(partner.id);
      partner.blocked.add(client.id);
      if (action === 'report') partner.reports += 1;
    }
  }
  const previousPartnerId = client.partner ? client.partner.id : null;
  unpair(client, action);
  if (action === 'stop') {
    send(client, { type: 'stopped' });
  } else if (client.profile) {
    enqueue(client, { excludeId: previousPartnerId });
  }
}


function roomMembers(room) { return [...clients].filter((c) => c.room === room); }
function broadcastRoom(room, payload, exceptId) {
  for (const member of roomMembers(room)) {
    if (member.id !== exceptId) send(member, payload);
  }
}
function leaveRoom(client) {
  if (!client.room) return;
  const room = client.room;
  client.room = null;
  broadcastRoom(room, { type: 'room_system', room, text: `${client.profile ? client.profile.username : 'Someone'} left the room.`, members: roomMembers(room).length });
}
function handleJoinRoom(client, msg) {
  const profile = parseProfile(msg);
  if (!profile || !ROOMS.includes(msg.room)) {
    send(client, { type: 'error', message: 'Please choose a username and a room.' });
    return;
  }
  unpair(client, 'next');
  removeFromQueue(client);
  leaveRoom(client);
  client.profile = profile;
  client.room = msg.room;
  send(client, { type: 'room_joined', room: msg.room, members: roomMembers(msg.room).length });
  broadcastRoom(msg.room, { type: 'room_system', room: msg.room, text: `${profile.username} joined the room.`, members: roomMembers(msg.room).length }, client.id);
}
function handleRoomMessage(client, msg) {
  if (!client.room || !client.profile) return;
  const text = typeof msg.text === 'string' ? msg.text.trim() : '';
  if (!text) return;
  if (text.length > MAX_MESSAGE_LENGTH) {
    send(client, { type: 'error', message: `Messages can be at most ${MAX_MESSAGE_LENGTH} characters.` });
    return;
  }
  const now = Date.now();
  client.messageTimes = client.messageTimes.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (client.messageTimes.length >= RATE_LIMIT_COUNT) {
    send(client, { type: 'error', message: 'You are sending messages too fast. Please slow down.' });
    return;
  }
  client.messageTimes.push(now);
  broadcastRoom(client.room, { type: 'room_message', room: client.room, from: client.profile.username, gender: client.profile.gender, text }, client.id);
}
function handleGift(client, msg) {
  if (!client.partner || !GIFTS.has(msg.gift)) return;
  send(client.partner, { type: 'gift', gift: msg.gift });
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    const body = JSON.stringify({
      ok: true,
      online: clients.size,
      waiting: queue.length,
      rooms: Object.fromEntries(ROOMS.map((r) => [r, [...clients].filter((c) => c.room === r).length])),
    });
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    });
    res.end(body);
    return;
  }
  if (req.method === 'GET' && req.url === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end('User-agent: *\nAllow: /\nDisallow: /health\nSitemap: https://talk-to-someone.onrender.com/sitemap.xml\n');
    return;
  }
  if (req.method === 'GET' && req.url === '/sitemap.xml') {
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>https://talk-to-someone.onrender.com/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>\n</urlset>\n');
    return;
  }
  // INDEXNOW key file for Bing/Yandex instant indexing
  if (req.method === 'GET' && req.url === '/256f189f783da6ebf092a0e2e4880eaf.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('256f189f783da6ebf092a0e2e4880eaf');
    return;
  }
  const staticFiles = {
    '/': ['index.html', 'text/html; charset=utf-8'],
    '/index.html': ['index.html', 'text/html; charset=utf-8'],
    '/ads.txt': ['ads.txt', 'text/plain; charset=utf-8'],
    '/sw.js': ['sw.js', 'application/javascript; charset=utf-8'],
    '/icon.svg': ['icon.svg', 'image/svg+xml'],
  };
  const entry = req.method === 'GET' ? staticFiles[req.url] : null;
  if (entry) {
    fs.readFile(path.join(__dirname, entry[0]), (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found\n');
        return;
      }
      res.writeHead(200, { 'Content-Type': entry[1], 'Cache-Control': 'no-cache' });
      res.end(data);
    });
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found\n');
});

const wss = new WebSocketServer({ server, maxPayload: 4096 });

wss.on('connection', (ws) => {
  const client = {
    id: nextId++,
    ws,
    profile: null,
    partner: null,
    blocked: new Set(),
    reports: 0,
    messageTimes: [],
    lastTypingAt: 0,
    alive: true,
    room: null,
  };
  clients.add(client);

  ws.on('pong', () => { client.alive = true; });

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      send(client, { type: 'error', message: 'Invalid message.' });
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;
    switch (msg.type) {
      case 'join': handleJoin(client, msg); break;
      case 'message': handleMessage(client, msg); break;
      case 'typing': handleTyping(client, msg); break;
      case 'join_room': handleJoinRoom(client, msg); break;
      case 'room_message': handleRoomMessage(client, msg); break;
      case 'leave_room': leaveRoom(client); send(client, { type: 'room_left' }); break;
      case 'gift': handleGift(client, msg); break;
      case 'next':
      case 'stop':
      case 'block':
      case 'report':
        handleLeave(client, msg.type);
        break;
      default:
        send(client, { type: 'error', message: 'Unknown message type.' });
    }
  });

  const cleanup = () => {
    if (!clients.has(client)) return;
    clients.delete(client);
    removeFromQueue(client);
    leaveRoom(client);
    unpair(client, 'disconnect');
  };
  ws.on('close', cleanup);
  ws.on('error', cleanup);
});

// Drop dead connections so their partners are not left hanging.
const heartbeat = setInterval(() => {
  for (const client of clients) {
    if (!client.alive) {
      client.ws.terminate();
      continue;
    }
    client.alive = false;
    if (client.ws.readyState === WebSocket.OPEN) client.ws.ping();
  }
}, 30_000);
heartbeat.unref();

server.listen(PORT, () => {
  console.log(`Chat server listening on port ${PORT} (health: /health)`);
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    clearInterval(heartbeat);
    for (const client of clients) client.ws.close(1001, 'Server shutting down');
    wss.close(() => server.close(() => process.exit(0)));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
