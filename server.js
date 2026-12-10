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
const MAX_INTERESTS = 20;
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
const ROOMS = ['Global','Music','Movies','Gaming','Study','Travel','Cricket','Tech','Books'];
const GIFTS = new Set(['Rose','Coffee','Star','Heart']);
const STICKERS = new Set(['😂','❤️','🔥','👍','🎉','😍','😮','👏']);
const MAX_IMAGE_LENGTH = 260000; // base64 chars (~195 KB)
const MAX_VOICE_LENGTH = 400000; // data-URL chars (~300 KB audio)
const dynamicRooms = new Map(); // id -> {id,name,private,code,createdAt}
let nextRoomId = 1;
const confessions = []; // in-memory only, max 50, lost on restart
const scrollxPosts = [];
let nextPostId = 1;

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
  if (rateLimited(client)) {
    send(client, { type: 'error', message: 'You are sending messages too fast. Please slow down.' });
    return;
  }
  if (moderationStrike(client, text)) return;
  send(client.partner, { type: 'message', text: safetyFilter(text) });
}


// Safety filter: mask abusive words, phone numbers, emails and links
// so strangers cannot share personal details or abuse others.
const BAD_WORDS = ['fuck','shit','bitch','bastard','asshole','dick','pussy','porn','sexchat','nude','nudes','madarchod','bhenchod','chutiya','gandu','randi','lund','chut'];
function safetyFilter(text) {
  let out = text;
  out = out.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[hidden]');
  out = out.replace(/(https?:\/\/|www\.)\S+/gi, '[link hidden]');
  out = out.replace(/(\+?\d[\d\s-]{7,}\d)/g, '[number hidden]');
  for (const w of BAD_WORDS) {
    out = out.replace(new RegExp('\\b' + w + '\\w*', 'gi'), '***');
  }
  return out;
}

function containsBadWord(text) {
  return BAD_WORDS.some((w) => new RegExp('\\b' + w + '\\w*', 'i').test(text));
}
function rateLimited(client) {
  const now = Date.now();
  client.messageTimes = client.messageTimes.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (client.messageTimes.length >= RATE_LIMIT_COUNT) return true;
  client.messageTimes.push(now);
  return false;
}
function banClient(client, reason) {
  if (client.banned) return;
  client.banned = true;
  send(client, { type: 'banned', message: reason || 'You have been removed for breaking the safety rules.' });
  removeFromQueue(client);
  leaveRoom(client);
  unpair(client, 'disconnect');
  try { client.ws.close(4003, 'Banned'); } catch {}
}
// Returns true if client was banned (caller must stop processing).
function moderationStrike(client, text) {
  if (!containsBadWord(text)) return false;
  client.strikes = (client.strikes || 0) + 1;
  if (client.strikes >= 3) { banClient(client, 'Removed: repeated abusive language (3 strikes).'); return true; }
  send(client, { type: 'warning', strikes: client.strikes, message: `Safety warning ${client.strikes}/3: abusive words are hidden. 3 warnings = removal.` });
  return false;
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
  const reportedPartner = action === 'report' ? client.partner : null;
  unpair(client, action);
  if (action === 'stop') {
    send(client, { type: 'stopped' });
  } else if (client.profile) {
    enqueue(client, { excludeId: previousPartnerId });
  }
  if (reportedPartner && reportedPartner.reports >= 3) {
    banClient(reportedPartner, 'Removed: reported by 3 people.');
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
function publicRoomsList() {
  return [...dynamicRooms.values()].filter((r) => !r.private)
    .map((r) => ({ id: r.id, name: r.name, members: roomMembers(r.id).length }));
}
function broadcastRoomsList() {
  const payload = { type: 'rooms_list', rooms: publicRoomsList() };
  for (const c of clients) send(c, payload);
}
function roomDisplayName(room) {
  const dyn = dynamicRooms.get(room);
  return dyn ? dyn.name : room;
}
function handleCreateRoom(client, msg) {
  const profile = parseProfile(msg) || client.profile;
  const name = cleanText(msg.name, 40).replace(/[<>"']/g, '');
  if (!profile || name.length < 2) {
    send(client, { type: 'error', message: 'Please choose a username and a room name (2-40 characters).' });
    return;
  }
  if (containsBadWord(name)) { send(client, { type: 'error', message: 'Please choose a kind room name.' }); return; }
  // Prune old empty dynamic rooms, cap total.
  const now = Date.now();
  for (const [id, r] of dynamicRooms) {
    if (roomMembers(id).length === 0 && now - r.createdAt > 3600_000) dynamicRooms.delete(id);
  }
  if (dynamicRooms.size >= 200) { send(client, { type: 'error', message: 'Too many rooms right now. Try again later.' }); return; }
  const id = 'room_' + (nextRoomId++);
  const isPrivate = msg.private === true;
  const code = isPrivate ? Math.random().toString(36).slice(2, 8).toUpperCase() : null;
  dynamicRooms.set(id, { id, name, private: isPrivate, code, createdAt: now });
  client.profile = profile;
  send(client, { type: 'room_created', room: id, name, private: isPrivate, code });
  if (!isPrivate) broadcastRoomsList();
  handleJoinRoom(client, { ...msg, room: id, code });
}
function handleJoinRoom(client, msg) {
  const profile = parseProfile(msg) || client.profile;
  let room = typeof msg.room === 'string' ? msg.room : '';
  // Private rooms are joinable only by code.
  if (msg.code) {
    const code = String(msg.code).trim().toUpperCase();
    const found = [...dynamicRooms.values()].find((r) => r.private && r.code === code);
    if (!found) { send(client, { type: 'error', message: 'Private room code not found.' }); return; }
    room = found.id;
  }
  const dyn = dynamicRooms.get(room);
  if (!profile || (!ROOMS.includes(room) && !dyn)) {
    send(client, { type: 'error', message: 'Please choose a username and a room.' });
    return;
  }
  if (dyn && dyn.private && String(msg.code || '').trim().toUpperCase() !== dyn.code) {
    send(client, { type: 'error', message: 'This is a private room. Enter its code to join.' });
    return;
  }
  unpair(client, 'next');
  removeFromQueue(client);
  leaveRoom(client);
  client.profile = profile;
  client.room = room;
  send(client, { type: 'room_joined', room, name: roomDisplayName(room), members: roomMembers(room).length });
  broadcastRoom(room, { type: 'room_system', room, text: `${profile.username} joined the room.`, members: roomMembers(room).length }, client.id);
}
function handleRoomMessage(client, msg) {
  if (!client.room || !client.profile) return;
  const text = typeof msg.text === 'string' ? msg.text.trim() : '';
  if (!text) return;
  if (text.length > MAX_MESSAGE_LENGTH) {
    send(client, { type: 'error', message: `Messages can be at most ${MAX_MESSAGE_LENGTH} characters.` });
    return;
  }
  if (rateLimited(client)) {
    send(client, { type: 'error', message: 'You are sending messages too fast. Please slow down.' });
    return;
  }
  if (moderationStrike(client, text)) return;
  broadcastRoom(client.room, { type: 'room_message', room: client.room, from: client.profile.username, gender: client.profile.gender, text: safetyFilter(text) }, client.id);
}
function handleGift(client, msg) {
  if (!client.partner || !GIFTS.has(msg.gift)) return;
  send(client.partner, { type: 'gift', gift: msg.gift });
}
// Image / animated sticker relay to partner or room. Nothing stored.
function handleMedia(client, msg) {
  const isImage = msg.type === 'image';
  if (isImage) {
    if (typeof msg.data !== 'string' || msg.data.length > MAX_IMAGE_LENGTH ||
        !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(msg.data)) {
      send(client, { type: 'error', message: 'Image too large or not supported.' });
      return;
    }
  } else if (!STICKERS.has(msg.sticker)) return;
  if (!client.partner && !client.room) return;
  if (rateLimited(client)) {
    send(client, { type: 'error', message: 'You are sending too fast. Please slow down.' });
    return;
  }
  const payload = isImage
    ? { type: 'image', data: msg.data }
    : { type: 'sticker', sticker: msg.sticker };
  if (client.partner) send(client.partner, payload);
  else broadcastRoom(client.room, { ...payload, room: client.room, from: client.profile ? client.profile.username : 'Someone' }, client.id);
}

// Voice message relay to partner or room. Nothing stored.
function handleVoice(client, msg) {
  if (typeof msg.data !== 'string' || msg.data.length > MAX_VOICE_LENGTH ||
      !/^data:audio\/(webm|ogg|mp4|mpeg|wav|x-m4a|aac)(;codecs=[^;,]+)?;base64,[A-Za-z0-9+/=]+$/.test(msg.data)) {
    send(client, { type: 'error', message: 'Voice message too large or not supported.' });
    return;
  }
  if (!client.partner && !client.room) return;
  if (rateLimited(client)) {
    send(client, { type: 'error', message: 'You are sending too fast. Please slow down.' });
    return;
  }
  const duration = Math.min(30, Math.max(0, Number(msg.duration) || 0));
  const payload = { type: 'voice', data: msg.data, duration };
  if (client.partner) send(client.partner, payload);
  else broadcastRoom(client.room, { ...payload, room: client.room, from: client.profile ? client.profile.username : 'Someone' }, client.id);
}
// WebRTC signaling relay: only between paired partners, size-guarded.
function handleRtc(client, msg) {
  if (!client.partner) return;
  if (msg.type === 'rtc_offer' || msg.type === 'rtc_answer') {
    if (!msg.sdp || typeof msg.sdp.sdp !== 'string' || msg.sdp.sdp.length > 20000) return;
    send(client.partner, { type: msg.type, sdp: { type: msg.sdp.type, sdp: msg.sdp.sdp } });
  } else if (msg.type === 'rtc_ice') {
    if (!msg.candidate || JSON.stringify(msg.candidate).length > 4000) return;
    send(client.partner, { type: 'rtc_ice', candidate: msg.candidate });
  } else if (msg.type === 'rtc_end') {
    send(client.partner, { type: 'rtc_end' });
  }
}
// Confessions + ScrollX feed: anonymous, in-memory only (max 50 each).
function feedStore(kind) { return kind === 'confession' ? confessions : kind === 'scrollx' ? scrollxPosts : null; }
function handleFeedPost(client, msg) {
  const store = feedStore(msg.kind);
  const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, MAX_MESSAGE_LENGTH) : '';
  if (!store || !text) return;
  const now = Date.now();
  client.feedTimes = (client.feedTimes || []).filter((t) => now - t < 60000);
  if (client.feedTimes.length >= 10) { send(client, { type: 'error', message: 'Posting too fast. Please wait a minute.' }); return; }
  client.feedTimes.push(now);
  if (moderationStrike(client, text)) return;
  const post = { id: nextPostId++, kind: msg.kind, text: safetyFilter(text), likes: 0, ts: now };
  store.unshift(post);
  if (store.length > 50) store.length = 50;
  for (const c of clients) send(c, { type: 'feed_post', post });
}
function handleFeedReact(client, msg) {
  const store = feedStore(msg.kind);
  if (!store) return;
  const post = store.find((x) => x.id === msg.id);
  if (!post) return;
  client.reacted = client.reacted || new Set();
  const key = msg.kind + ':' + msg.id;
  if (client.reacted.has(key)) return;
  client.reacted.add(key);
  post.likes += 1;
  for (const c of clients) send(c, { type: 'feed_react', kind: msg.kind, id: post.id, likes: post.likes });
}

const server = http.createServer((req, res) => {
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  const urlPath = (req.url || '/').split('?')[0];
  if (isRead && urlPath === '/health') {
    const body = JSON.stringify({
      ok: true,
      online: clients.size,
      waiting: queue.length,
      rooms: Object.fromEntries(ROOMS.map((r) => [r, [...clients].filter((c) => c.room === r).length])),
      publicRooms: publicRoomsList(),
    });
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    });
    res.end(body);
    return;
  }
  if (isRead && urlPath === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end('User-agent: *\nAllow: /\n\nUser-agent: Googlebot\nAllow: /\n\nSitemap: https://talk-to-someone.onrender.com/sitemap.xml\n');
    return;
  }
  if (isRead && urlPath === '/sitemap.xml') {
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-cache' });
    const lastmod = new Date().toISOString().slice(0, 10);
    res.end('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>https://talk-to-someone.onrender.com/</loc><lastmod>' + lastmod + '</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>\n</urlset>\n');
    return;
  }

  if (isRead && urlPath === '/manifest.webmanifest') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify({
      name: 'Chat with Strangers — Free Anonymous Random Chat',
      short_name: 'Chat Strangers',
      description: 'Free anonymous random chat, video chat and group rooms. No login, no email, no phone number. Adults 18+.',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#fff3d6',
      theme_color: '#3a0d16',
      icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    }));
    return;
  }
  // INDEXNOW key file for Bing/Yandex instant indexing
  if (isRead && urlPath === '/256f189f783da6ebf092a0e2e4880eaf.txt') {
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
    '/assets/hero-lounge.jpg': ['assets/hero-lounge.jpg', 'image/jpeg'],
    '/assets/video-preview.jpg': ['assets/video-preview.jpg', 'image/jpeg'],
    '/assets/camera-preview.jpg': ['assets/camera-preview.jpg', 'image/jpeg'],
    '/assets/solar-studio.jpg': ['assets/solar-studio.jpg', 'image/jpeg'],
  };
  const entry = isRead ? staticFiles[urlPath] : null;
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

const wss = new WebSocketServer({ server, maxPayload: 600000 });

wss.on('connection', (ws) => {
  const client = {
    id: nextId++,
    ws,
    profile: null,
    partner: null,
    blocked: new Set(),
    reports: 0,
    strikes: 0,
    banned: false,
    feedTimes: [],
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
    if (!msg || typeof msg.type !== 'string' || client.banned) return;
    if (data.length > 8192 && !['image', 'voice', 'rtc_offer', 'rtc_answer', 'rtc_ice'].includes(msg.type)) return;
    switch (msg.type) {
      case 'join': handleJoin(client, msg); break;
      case 'message': handleMessage(client, msg); break;
      case 'typing': handleTyping(client, msg); break;
      case 'join_room': handleJoinRoom(client, msg); break;
      case 'room_message': handleRoomMessage(client, msg); break;
      case 'leave_room': leaveRoom(client); send(client, { type: 'room_left' }); break;
      case 'gift': handleGift(client, msg); break;
      case 'image':
      case 'sticker': handleMedia(client, msg); break;
      case 'voice': handleVoice(client, msg); break;
      case 'rtc_offer':
      case 'rtc_answer':
      case 'rtc_ice':
      case 'rtc_end': handleRtc(client, msg); break;
      case 'create_room': handleCreateRoom(client, msg); break;
      case 'rooms_list': send(client, { type: 'rooms_list', rooms: publicRoomsList() }); break;
      case 'feed_post': handleFeedPost(client, msg); break;
      case 'feed_react': handleFeedReact(client, msg); break;
      case 'feed_list': send(client, { type: 'feed_list', confessions, scrollx: scrollxPosts }); break;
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
