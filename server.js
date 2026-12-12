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
const crypto = require('crypto');
const path = require('path');
const zlib = require('zlib');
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
const AVATARS = new Set(['😀','😎','🦊','🐼','🦁','🐯','🚀','⭐','🎧','⚽','🌙','🔥']);
const AVATAR_COLORS = new Set(['#D9342E','#3D4BFF','#F0C419','#4CE0B3','#9333EA','#EC4899']);
const MAX_IMAGE_LENGTH = 260000; // base64 chars (~195 KB)
const MAX_VOICE_LENGTH = 400000; // data-URL chars (~300 KB audio)
// Load guards: cap simultaneous connections so one instance cannot be
// exhausted; slow consumers are skipped/closed instead of buffering forever.
const MAX_CLIENTS = Number(process.env.MAX_CLIENTS) || 3000;
const MAX_BUFFERED_BYTES = 2_000_000; // per-socket send backlog before dropping
const MAX_BLOCKED_IDS = 500;
const dynamicRooms = new Map();
const roomPolls = new Map(); // id -> {id,name,private,code,createdAt}
let nextRoomId = 1;
const confessions = []; // in-memory only, max 50, lost on restart
const scrollxPosts = [];
let nextPostId = 1;
const DAILY_POLLS = [
  { question: 'What is the best way to start a chat?', options: ['Friendly hello', 'Funny joke', 'Interesting question'] },
  { question: 'Which chat do you like most?', options: ['Text chat', 'Voice chat', 'Video chat'] },
  { question: 'What topic is most fun with strangers?', options: ['Music', 'Movies', 'Cricket'] },
  { question: 'When do you like chatting most?', options: ['Morning', 'Evening', 'Late night'] },
  { question: 'Which room should be most active?', options: ['Global', 'Gaming', 'Study'] },
  { question: 'What makes a good stranger?', options: ['Kind words', 'Good humour', 'Interesting stories'] },
  { question: 'Tea, coffee, or cold drink?', options: ['Tea', 'Coffee', 'Cold drink'] },
];
let pollDay = '';
let pollVotes = [0,0,0];
const pollVoters = new Set();
function currentPoll() {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  if (day !== pollDay) { pollDay = day; pollVotes = [0,0,0]; pollVoters.clear(); }
  const index = Math.abs([...day].reduce((a,c)=>a+c.charCodeAt(0),0)) % DAILY_POLLS.length;
  return { day, ...DAILY_POLLS[index], votes: pollVotes, total: pollVotes.reduce((a,b)=>a+b,0) };
}
function handlePoll(client, msg) {
  if (msg.type === 'poll_vote') {
    currentPoll();
    const option = Number(msg.option);
    if (!Number.isInteger(option) || option < 0 || option > 2 || pollVoters.has(client.id)) {
      send(client, { type: 'poll_update', poll: currentPoll(), voted: pollVoters.has(client.id) }); return;
    }
    pollVoters.add(client.id); pollVotes[option] += 1;
    send(client, { type: 'poll_update', poll: currentPoll(), voted: true }); schedulePollBroadcast();
  } else send(client, { type: 'poll_update', poll: currentPoll(), voted: pollVoters.has(client.id) });
}
let pollBroadcastTimer = null;
function schedulePollBroadcast() {
  if (pollBroadcastTimer) return; // coalesce bursts into one broadcast/second
  pollBroadcastTimer = setTimeout(() => {
    pollBroadcastTimer = null;
    const poll = currentPoll();
    for (const c of clients) send(c, { type: 'poll_update', poll, voted: pollVoters.has(c.id) });
  }, 1000);
  pollBroadcastTimer.unref();
}
function handleFriend(client, msg) {
  if (!client.partner || !client.profile) return;
  if (msg.action === 'request') {
    const now = Date.now(); if (now - (client.lastFriendAt || 0) < 3000) return; client.lastFriendAt = now;
    send(client.partner, { type: 'friend_request', from: client.profile.username, avatar: client.profile.avatar });
  } else if (msg.action === 'accept' || msg.action === 'decline') {
    send(client.partner, { type: 'friend_response', from: client.profile.username, accepted: msg.action === 'accept' });
  }
}

let nextId = 1;
const clients = new Set(); // every connected client object
const queue = []; // clients waiting for a partner, oldest first

function sendRaw(client, raw) {
  const ws = client.ws;
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  // Backpressure: a client that cannot keep up must not grow server memory.
  // Telegram shim sockets have no bufferedAmount and are unaffected.
  if (typeof ws.bufferedAmount === 'number' && ws.bufferedAmount > MAX_BUFFERED_BYTES) {
    try { ws.terminate(); } catch {}
    return;
  }
  try { ws.send(raw); } catch {}
}
function send(client, payload) { sendRaw(client, JSON.stringify(payload)); }
function broadcastAll(payload) {
  const raw = JSON.stringify(payload); // stringify once, not per client
  for (const c of clients) sendRaw(c, raw);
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
    interestSet: new Set(interests.map((i) => i.toLowerCase())),
    username,
    gender,
    wantGender,
    interests,
    language: cleanText(msg.language, 30),
    country: cleanText(msg.country, 40),
    avatar: AVATARS.has(msg.avatar) ? msg.avatar : '😀',
    avatarColor: AVATAR_COLORS.has(msg.avatarColor) ? msg.avatarColor : '#D9342E',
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
  const bSet = b.profile.interestSet || new Set();
  return a.profile.interests.filter((i) => bSet.has(i.toLowerCase()));
}

function publicProfile(profile) {
  return {
    username: profile.username,
    gender: profile.gender,
    interests: profile.interests,
    language: profile.language,
    country: profile.country,
    avatar: profile.avatar,
    avatarColor: profile.avatarColor,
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
// Periodic housekeeping so in-memory maps cannot grow without bound.
const housekeeping = setInterval(() => {
  const now = Date.now();
  for (const [id, r] of dynamicRooms) {
    if (roomMembers(id).length === 0 && now - r.createdAt > 3600_000) {
      dynamicRooms.delete(id); roomPolls.delete(id);
    }
  }
  for (const room of [...roomPolls.keys()]) {
    if (roomMembers(room).length === 0) roomPolls.delete(room);
  }
  for (const [userId, c] of telegramClients) {
    if (!c.partner && !queue.includes(c) && now - (c.lastSeenAt || 0) > 7 * 24 * 3600_000) {
      telegramClients.delete(userId); clients.delete(c);
    }
  }
}, 60_000);
housekeeping.unref();

/* End the current pairing. The partner is told why and put back in the
 * queue (unless they have disconnected). */
function unpair(client, reason, { requeuePartner = true } = {}) {
  const partner = client.partner;
  client.partner = null;
  if (!partner) return null;
  partner.partner = null;
  const canReconnect = reason === 'next' || reason === 'stop';
  if (canReconnect) { client.lastPartnerId = partner.id; partner.lastPartnerId = client.id; }
  send(partner, { type: 'partner_left', reason, canReconnect });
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
  send(client.partner, { type: 'message', id: String(msg.id || '').slice(0, 40), text: safetyFilter(text), replyTo: safetyFilter(String(msg.replyTo || '').slice(0, 160)) });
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

function handleLeave(client, action, reason) {
  removeFromQueue(client);
  leaveRoom(client);
  if (action === 'block' || action === 'report') {
    const partner = client.partner;
    if (partner) {
      // Neither side is rematched with the other for this session.
      if (client.blocked.size < MAX_BLOCKED_IDS) client.blocked.add(partner.id);
      if (partner.blocked.size < MAX_BLOCKED_IDS) partner.blocked.add(client.id);
      if (action === 'report') { partner.reports += 1; partner.lastReportReason = ['spam','abuse','fake','unsafe','other'].includes(reason) ? reason : 'other'; }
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
  const raw = JSON.stringify(payload);
  for (const member of roomMembers(room)) {
    if (member.id !== exceptId) sendRaw(member, raw);
  }
}
function voiceMembers(room) { return roomMembers(room).filter((c) => c.voiceRoom); }
function publicVoiceMember(c) { return { id: c.id, username: c.profile ? c.profile.username : 'Someone', avatar: c.profile ? c.profile.avatar : '😀' }; }
function leaveVoiceRoom(client) {
  if (!client.voiceRoom || !client.room) { client.voiceRoom = false; return; }
  const room = client.room; client.voiceRoom = false;
  broadcastRoom(room, { type: 'voice_member_left', id: client.id, members: voiceMembers(room).map(publicVoiceMember) }, client.id);
}
function handleVoiceRoom(client, msg) {
  if (!client.room || !client.profile) return;
  if (msg.action === 'join') {
    const existing = voiceMembers(client.room).filter((c) => c.id !== client.id).map(publicVoiceMember);
    client.voiceRoom = true;
    send(client, { type: 'voice_joined', selfId: client.id, members: existing });
    broadcastRoom(client.room, { type: 'voice_member_joined', member: publicVoiceMember(client), members: voiceMembers(client.room).map(publicVoiceMember) }, client.id);
  } else if (msg.action === 'leave') {
    leaveVoiceRoom(client); send(client, { type: 'voice_left' });
  } else if (msg.action === 'signal' && client.voiceRoom) {
    const target = [...clients].find((c) => c.id === Number(msg.targetId));
    if (!target || target.room !== client.room || !target.voiceRoom) return;
    if (msg.signal && JSON.stringify(msg.signal).length > 24000) return;
    send(target, { type: 'voice_signal', fromId: client.id, signal: msg.signal });
  }
}
function leaveRoom(client) {
  leaveVoiceRoom(client);
  if (!client.room) return;
  const room = client.room;
  client.room = null;
  broadcastRoom(room, { type: 'room_system', room, text: `${client.profile ? client.profile.username : 'Someone'} left the room.`, members: roomMembers(room).length });
}
function publicRoomsList() {
  return [...dynamicRooms.values()].filter((r) => !r.private)
    .map((r) => ({ id: r.id, name: r.name, members: roomMembers(r.id).length }));
}
function broadcastRoomsList() { broadcastAll({ type: 'rooms_list', rooms: publicRoomsList() }); }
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
  send(client, { type: 'room_joined', room, name: roomDisplayName(room), members: roomMembers(room).length, selfId: client.id, voiceMembers: voiceMembers(room).map(publicVoiceMember) });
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
  broadcastRoom(client.room, { type: 'room_message', room: client.room, id: String(msg.id || '').slice(0, 40), from: client.profile.username, avatar: client.profile.avatar, gender: client.profile.gender, text: safetyFilter(text), replyTo: safetyFilter(String(msg.replyTo || '').slice(0, 160)) }, client.id);
}
function actionTooFast(client, ms) {
  const now = Date.now();
  if (now - (client.lastActionAt || 0) < ms) return true;
  client.lastActionAt = now; return false;
}
function handleGift(client, msg) {
  if (!client.partner || !GIFTS.has(msg.gift) || actionTooFast(client, 500)) return;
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
  else broadcastRoom(client.room, { ...payload, room: client.room, from: client.profile ? client.profile.username : 'Someone', avatar: client.profile ? client.profile.avatar : '😀' }, client.id);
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
  else broadcastRoom(client.room, { ...payload, room: client.room, from: client.profile ? client.profile.username : 'Someone', avatar: client.profile ? client.profile.avatar : '😀' }, client.id);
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
  const post = { id: nextPostId++, kind: msg.kind, text: safetyFilter(text), likes: 0, ts: now, comments: [] };
  store.unshift(post);
  if (store.length > 50) store.length = 50;
  broadcastAll({ type: 'feed_post', post });
}
function handleFeedReact(client, msg) {
  const store = feedStore(msg.kind);
  if (!store) return;
  const post = store.find((x) => x.id === msg.id);
  if (!post) return;
  client.reacted = client.reacted || new Set();
  const key = msg.kind + ':' + msg.id;
  if (client.reacted.has(key)) return;
  if (client.reacted.size > 200) client.reacted.clear();
  client.reacted.add(key);
  post.likes += 1;
  broadcastAll({ type: 'feed_react', kind: msg.kind, id: post.id, likes: post.likes });
}

function handleFeedComment(client, msg) {
  const store = feedStore(msg.kind);
  const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 300) : '';
  if (!store || !text) return;
  const post = store.find((x) => x.id === msg.id);
  if (!post) return;
  const now = Date.now();
  client.feedTimes = (client.feedTimes || []).filter((t) => now - t < 60000);
  if (client.feedTimes.length >= 20) { send(client, { type: 'error', message: 'Commenting too fast. Please wait a minute.' }); return; }
  client.feedTimes.push(now);
  if (moderationStrike(client, text)) return;
  post.comments = post.comments || [];
  const comment = { text: safetyFilter(text), ts: Date.now() };
  post.comments.push(comment);
  if (post.comments.length > 50) post.comments.shift();
  broadcastAll({ type: 'feed_comment', kind: msg.kind, id: post.id, comment, comments: post.comments });
}
function handleReaction(client, msg) {
  if (!['❤️','😂','🔥','👍','😮'].includes(msg.emoji) || actionTooFast(client, 200)) return;
  const payload = { type: 'reaction', id: String(msg.id || '').slice(0, 40), emoji: msg.emoji };
  if (client.partner) send(client.partner, payload);
  else if (client.room) broadcastRoom(client.room, payload, client.id);
}
function handleGame(client, msg) {
  if (!client.partner) return;
  if (!['ttt','rps'].includes(msg.game)) return;
  if (!['invite','accept','move','choice','reset'].includes(msg.action)) return;
  const payload = { type: 'game', game: msg.game, action: msg.action };
  if (msg.action === 'move') {
    const cell = Number(msg.cell);
    if (!Number.isInteger(cell) || cell < 0 || cell > 8) return;
    payload.cell = cell;
  }
  if (msg.action === 'choice') {
    if (!['rock','paper','scissors'].includes(msg.choice)) return;
    payload.choice = msg.choice;
  }
  send(client.partner, payload);
}
function handleReconnect(client, msg) {
  if (msg.action === 'request') {
    const target = [...clients].find((c) => c.id === client.lastPartnerId);
    if (!target || !target.profile || target.partner || client.partner || client.blocked.has(target.id) || target.blocked.has(client.id)) {
      send(client, { type: 'reconnect_response', accepted: false, message: 'That stranger is not available now.' });
      return;
    }
    target.reconnectFrom = client.id;
    send(target, { type: 'reconnect_request', from: client.profile ? client.profile.username : 'Stranger' });
    send(client, { type: 'reconnect_sent' });
  } else if (msg.action === 'accept') {
    const target = [...clients].find((c) => c.id === client.reconnectFrom);
    client.reconnectFrom = null;
    if (!target || !target.profile || !client.profile || target.partner || client.partner) return;
    removeFromQueue(client); removeFromQueue(target);
    leaveRoom(client); leaveRoom(target);
    pair(client, target);
  } else if (msg.action === 'decline') {
    const target = [...clients].find((c) => c.id === client.reconnectFrom);
    client.reconnectFrom = null;
    if (target) send(target, { type: 'reconnect_response', accepted: false, message: 'Stranger declined reconnect.' });
  }
}
function handleRoomPoll(client, msg) {
  if (!client.room || !client.profile) return;
  if (msg.action === 'create') {
    const question = cleanText(msg.question, 120);
    const options = Array.isArray(msg.options) ? msg.options.map((o) => cleanText(o, 60)).filter(Boolean).slice(0, 4) : [];
    if (question.length < 3 || options.length < 2) { send(client, { type: 'error', message: 'Poll needs a question and 2 options.' }); return; }
    const poll = { question: safetyFilter(question), options: options.map(safetyFilter), votes: options.map(() => 0), voters: new Set(), by: client.profile.username };
    roomPolls.set(client.room, poll);
    broadcastRoom(client.room, { type: 'room_poll', poll: { question: poll.question, options: poll.options, votes: poll.votes, by: poll.by } }, -1);
  } else if (msg.action === 'vote') {
    const poll = roomPolls.get(client.room);
    const index = Number(msg.index);
    if (!poll || !Number.isInteger(index) || index < 0 || index >= poll.options.length || poll.voters.has(client.id)) return;
    poll.voters.add(client.id); poll.votes[index] += 1;
    broadcastRoom(client.room, { type: 'room_poll', poll: { question: poll.question, options: poll.options, votes: poll.votes, by: poll.by } }, -1);
  }
}


// ---- Telegram bot (same anonymous matching pool as the website) ----
// Configure TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET in hosting env.
// The bot stays inactive until a token is provided; no token is stored in code.
const telegramClients = new Map(); // Telegram user id -> shared chat client
function telegramApi(method, payload) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || typeof fetch !== 'function') return Promise.resolve(null);
  return fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(5000),
  }).catch(() => null);
}
function telegramKeyboard(rows) { return { inline_keyboard: rows }; }
function telegramSend(chatId, text, replyMarkup) {
  return telegramApi('sendMessage', {
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}
const telegramMainKeyboard = () => telegramKeyboard([
  [{ text: '🎲 Find a stranger', callback_data: 'find' }],
  [{ text: '🌐 Open website', url: 'https://talk-to-someone.onrender.com/' }],
]);
const telegramChatKeyboard = () => telegramKeyboard([
  [{ text: '⏭ Next', callback_data: 'next' }, { text: '⏹ Stop', callback_data: 'stop' }],
  [{ text: '🚫 Block', callback_data: 'block' }, { text: '⚠ Report', callback_data: 'report' }],
]);
function telegramClientFor(userId, chatId) {
  let client = telegramClients.get(userId);
  if (client) { client.telegramChatId = chatId; client.lastSeenAt = Date.now(); return client; }
  client = {
    id: nextId++, profile: null, partner: null, blocked: new Set(), reports: 0,
    strikes: 0, banned: false, feedTimes: [], messageTimes: [], lastTypingAt: 0,
    alive: true, room: null, telegramUserId: userId, telegramChatId: chatId,
    lastSeenAt: Date.now(), telegramAgeConfirmed: false, telegramGender: 'unspecified', telegramWantGender: 'anyone',
    ws: null,
  };
  client.ws = {
    readyState: WebSocket.OPEN,
    send(raw) {
      let payload; try { payload = JSON.parse(raw); } catch { return; }
      const id = client.telegramChatId;
      if (payload.type === 'waiting') telegramSend(id, '🔎 Searching for a stranger…\nTap Stop anytime.', telegramKeyboard([[{ text: '⏹ Stop searching', callback_data: 'stop' }]]));
      else if (payload.type === 'paired') telegramSend(id, '✅ Connected to a stranger!\nSay hello. Never share personal information.', telegramChatKeyboard());
      else if (payload.type === 'message') telegramSend(id, `💬 ${payload.text}`, telegramChatKeyboard());
      else if (payload.type === 'partner_left') telegramSend(id, '👋 Stranger left. Searching for someone new…');
      else if (payload.type === 'stopped') telegramSend(id, '⏹ Chat stopped.', telegramMainKeyboard());
      else if (payload.type === 'warning' || payload.type === 'error') telegramSend(id, `⚠ ${payload.message}`);
      else if (payload.type === 'banned') telegramSend(id, `🚫 ${payload.message}`);
      else if (payload.type === 'gift') telegramSend(id, `🎁 Stranger sent you: ${payload.gift}`, telegramChatKeyboard());
    },
    ping() { client.alive = true; },
    close() { client.ws.readyState = WebSocket.CLOSED; },
    terminate() { client.ws.readyState = WebSocket.CLOSED; },
  };
  telegramClients.set(userId, client);
  clients.add(client);
  return client;
}
function telegramStart(client) {
  removeFromQueue(client); unpair(client, 'stop', { requeuePartner: true });
  return telegramSend(client.telegramChatId,
    '👋 Welcome to Talk-to-someone!\n\nFree anonymous one-to-one chat with strangers. No personal information is shown to your partner and messages are not stored.\n\nAdults 18+ only. Confirm your age to continue.',
    telegramKeyboard([
      [{ text: '✅ I am 18 or older', callback_data: 'age_yes' }],
      [{ text: '🌐 Open website', url: 'https://talk-to-someone.onrender.com/' }],
    ]));
}
function telegramAskGender(client) {
  return telegramSend(client.telegramChatId, 'Choose how you want to appear:', telegramKeyboard([
    [{ text: 'Male', callback_data: 'gender_male' }, { text: 'Female', callback_data: 'gender_female' }, { text: 'Private', callback_data: 'gender_unspecified' }],
  ]));
}
function telegramAskWant(client) {
  return telegramSend(client.telegramChatId, 'Who do you want to meet?', telegramKeyboard([
    [{ text: 'Anyone', callback_data: 'want_anyone' }, { text: 'Male', callback_data: 'want_male' }, { text: 'Female', callback_data: 'want_female' }],
  ]));
}
function telegramFind(client) {
  if (!client.telegramAgeConfirmed) return telegramStart(client);
  if (client.banned) return telegramSend(client.telegramChatId, '🚫 You were removed for breaking the safety rules.');
  handleJoin(client, {
    username: 'Stranger', gender: client.telegramGender,
    wantGender: client.telegramWantGender, interests: [], language: '', country: '',
  });
}
async function handleTelegramUpdate(update) {
  const callback = update && update.callback_query;
  const message = callback ? callback.message : update && update.message;
  const from = callback ? callback.from : message && message.from;
  if (!message || !from || !message.chat || message.chat.type !== 'private') return;
  const client = telegramClientFor(from.id, message.chat.id);
  if (callback) {
    await telegramApi('answerCallbackQuery', { callback_query_id: callback.id });
    const action = callback.data;
    if (action === 'age_yes') { client.telegramAgeConfirmed = true; return telegramAskGender(client); }
    if (action.startsWith('gender_')) { client.telegramGender = action.slice(7); return telegramAskWant(client); }
    if (action.startsWith('want_')) { client.telegramWantGender = action.slice(5); return telegramFind(client); }
    if (action === 'find') return telegramFind(client);
    if (['next', 'stop', 'block', 'report'].includes(action)) {
      if (!client.telegramAgeConfirmed) return telegramStart(client);
      handleLeave(client, action); return;
    }
    return;
  }
  const text = typeof message.text === 'string' ? message.text.trim() : '';
  const command = text.split(/\s+/)[0].split('@')[0].toLowerCase();
  if (command === '/start' || command === '/help') return telegramStart(client);
  if (command === '/find') return telegramFind(client);
  if (['/next', '/stop', '/block', '/report'].includes(command)) {
    if (!client.telegramAgeConfirmed) return telegramStart(client);
    handleLeave(client, command.slice(1)); return;
  }
  if (!client.telegramAgeConfirmed) return telegramStart(client);
  if (text) { handleMessage(client, { text }); return; }
  if (message.sticker && client.partner) {
    if (rateLimited(client)) return telegramSend(client.telegramChatId, '⚠ You are sending too fast. Please slow down.');
    const partner = client.partner;
    if (partner.telegramChatId) telegramApi('sendSticker', { chat_id: partner.telegramChatId, sticker: message.sticker.file_id });
    else send(partner, { type: 'sticker', sticker: '😂' });
    return;
  }
  return telegramSend(client.telegramChatId, 'Please send a text message or sticker, or tap Find a stranger.', telegramMainKeyboard());
}
function setupTelegramWebhook() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const base = process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL;
  if (!token || !base) return;
  telegramApi('setWebhook', {
    url: `${base.replace(/\/$/, '')}/telegram/webhook`,
    secret_token: process.env.TELEGRAM_WEBHOOK_SECRET || undefined,
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: false,
  });
  telegramApi('setMyCommands', { commands: [
    { command: 'start', description: 'Start anonymous chat' },
    { command: 'find', description: 'Find a stranger' },
    { command: 'next', description: 'Next stranger' },
    { command: 'stop', description: 'Stop chatting' },
    { command: 'block', description: 'Block and find another' },
    { command: 'report', description: 'Report and find another' },
    { command: 'help', description: 'Help and safety' },
  ] });
}

// ---- SEO landing pages + blog (server-rendered) ----
const SEO_PAGES = {"/anonymous-chat/": {"title": "Free Anonymous Chat Online \u2013 No Registration | Talk-to-someone", "desc": "Start a free anonymous chat with a stranger in one click. No account, email or phone number needed. Private one-to-one conversations for adults 18+.", "h1": "Free Anonymous Chat Online", "intro": ["Anonymous chat means you talk to a new person without revealing who you are. On Talk-to-someone you invent a chat name for the visit, choose who you would like to meet, and the matching system pairs you one-to-one with someone waiting. There is no profile to build and no account to create.", "Because nothing about your identity is required, a conversation can stay light and honest: talk about your day, a hobby, a film, or simply practise speaking with someone new. When the chat ends, it ends \u2014 messages are not stored on the server."], "how": ["Tap Start Random Chat on the homepage.", "Invent a chat name and pick Male, Female or Private, plus optional country, language and interests.", "You are paired with a waiting stranger. Say hello, and tap Next whenever you want someone new."], "fh": "Why people choose anonymous chat", "fp": ["Many people want company without the pressure of social media profiles, followers or real names. Anonymous one-to-one chat removes that pressure. Free filters still help you find a better match: choose a country or language, or add interests such as music, gaming or study so the system prefers someone who shares them.", "A safety filter masks abusive words, phone numbers, emails and links, and Block and Report are always one tap away. Talk-to-someone is for adults aged 18 and over."], "faq": [["Is anonymous chat really free?", "Yes. Matching, filters, group rooms and video are free, with no registration."], ["Do I need an account?", "No. No login, email or phone number is required; your chat name lasts only for the visit."], ["Are my messages stored?", "No. Chat messages are relayed live and are not stored on the server."]], "rel": ["chat-with-strangers", "chat-without-login", "random-chat"], "crumb": "Free Anonymous Chat Online"}, "/chat-with-strangers/": {"title": "Chat With Strangers Online Free \u2013 Meet New People | Talk-to-someone", "desc": "Chat with strangers online for free and meet new people one-to-one. Instant matching, free filters, no login or registration. Adults 18+.", "h1": "Chat With Strangers Online", "intro": ["Meeting strangers online used to mean signing up, verifying an email and filling in a profile. Here it takes one click: choose a chat name, say who you want to meet, and you are talking to a real person who is online right now.", "Every stranger is different. One conversation might be about cricket, the next about travel or learning a language. If a chat is not for you, Next connects you to someone else without any awkward goodbye."], "how": ["Open the homepage and tap Start Random Chat.", "Set a chat name and free filters for gender, country, language and interests.", "Chat one-to-one, send images or voice messages, or start a video call if you both agree."], "fh": "Making a good first impression", "fp": ["A friendly opening works best: ask about an interest you selected, or what the other person is doing today. Keep personal details private \u2014 never share your real name, address, phone number or passwords with a stranger.", "Filters are a preference, not a wall. If nobody matching is online within about ten seconds, you are connected with anyone waiting so you are never stuck on a searching screen."], "faq": [["How fast can I meet a stranger?", "Matching is instant when someone is waiting; filters relax after about ten seconds."], ["Can I choose who I meet?", "Yes, with free Male/Female, country, language and interest filters."], ["What if someone is rude?", "Tap Block or Report, or press Next to leave immediately."]], "rel": ["anonymous-chat", "random-chat", "india-chat"], "crumb": "Chat With Strangers Online"}, "/random-chat/": {"title": "Random Chat Online Free \u2013 Instant Stranger Matching | Talk-to-someone", "desc": "Try free random chat online with instant one-to-one matching. No registration, free filters and a Next button for a new stranger anytime. Adults 18+.", "h1": "Random Chat Online, Free", "intro": ["Random chat pairs you with whoever is waiting, which is exactly what makes it fun: you never know who you will meet or what you will talk about. Talk-to-someone keeps that surprise while letting you guide it with optional filters.", "Add interests and the system prefers a stranger who shares them; leave everything open and meet anyone in the world. Either way, starting takes seconds and costs nothing."], "how": ["Tap Start Random Chat.", "Choose a chat name; add interests if you want a closer match.", "Chat, and use Next for a fresh random stranger whenever you like."], "fh": "Random, but not careless", "fp": ["Random does not mean unsafe. A built-in filter hides abusive language, phone numbers, emails and links, repeated abuse or reports can remove a user from the session, and you can block anyone instantly.", "Your conversation is private between you and your partner and is not stored. Adults 18+ only."], "faq": [["What is random chat?", "A system that instantly pairs you one-to-one with a randomly chosen person who is online."], ["Can I skip to a new person?", "Yes. Next ends the chat and searches for someone new."], ["Does random chat cost anything?", "No, it is completely free and needs no account."]], "rel": ["chat-with-strangers", "video-chat", "anonymous-chat"], "crumb": "Random Chat Online, Free"}, "/chat-without-login/": {"title": "Chat Without Login or Registration \u2013 Free | Talk-to-someone", "desc": "Chat online without login, registration, email or phone number. Pick a chat name and talk to a stranger instantly and anonymously. Adults 18+.", "h1": "Chat Without Login", "intro": ["Most chat sites ask for an email, a password and personal details before you can say hello. Talk-to-someone asks for none of that. You choose a temporary chat name, and that is your whole identity for the visit.", "No account also means no password to forget, no inbox filling with notifications, and no profile following you around the internet. Close the tab and the visit is over."], "how": ["Tap Start Random Chat on the homepage.", "Invent any chat name \u2014 it does not need to be your real name.", "Pick your filters and start talking in seconds."], "fh": "What you still get without an account", "fp": ["Skipping registration does not mean skipping features. Free gender, country, language and interest filters, group rooms, gifts, voice messages, image sending and video calls are all available without signing up.", "Because there is no account, chats from your visit live only in your browser tab. Messages are not stored on the server, which protects your privacy. Adults 18+ only."], "faq": [["Do I need an email to chat?", "No email, phone number or registration is needed."], ["Is my chat name permanent?", "No, it lasts only for your visit."], ["Are features limited without login?", "No. Filters, rooms, voice, images and video are free without an account."]], "rel": ["anonymous-chat", "chat-with-strangers", "ai-friend"], "crumb": "Chat Without Login"}, "/video-chat/": {"title": "Free Random Video Chat With Strangers | Talk-to-someone", "desc": "Start a free random video chat with a stranger. Match anonymously first, then both allow camera for a peer-to-peer video call. No login. Adults 18+.", "h1": "Random Video Chat With Strangers", "intro": ["Text is a good start, but sometimes seeing a face makes a conversation real. On Talk-to-someone you first match anonymously in random chat, get comfortable, and only then tap Video. The call starts only if the other person accepts and both of you allow camera and microphone.", "Video is peer-to-peer between your browsers and is never recorded by the site. You can end the video at any time and continue by text, or tap Next for a new stranger."], "how": ["Match with a stranger in random chat first.", "Tap Video and allow camera and microphone.", "Your partner accepts, and the free video call begins."], "fh": "Video chat safety", "fp": ["Never feel pressured to turn your camera on. If someone asks for personal details or behaves badly, end the call, block and report them. Keep your background free of anything that identifies where you live.", "Video quality depends on both connections, and some strict networks may block peer-to-peer calls; text chat always remains available. Adults 18+ only."], "faq": [["Is video chat free?", "Yes, with no login or registration."], ["Is video recorded?", "No. Calls are peer-to-peer and not recorded by the site."], ["Must I use my camera?", "No. Video only starts if both people agree and allow camera."]], "rel": ["random-chat", "chat-with-strangers", "group-chat"], "crumb": "Random Video Chat With Strangers"}, "/india-chat/": {"title": "Anonymous Chat India \u2013 Talk to Strangers in India | Talk-to-someone", "desc": "Anonymous chat for India: meet Indian strangers online free with country and language filters, Hindi chat and no login. Adults 18+.", "h1": "Anonymous Chat India", "intro": ["India is full of people who love a good conversation, from cricket and Bollywood to studies, startups and travel. Talk-to-someone lets you meet strangers in India anonymously, or open your filters and talk to the whole world.", "Choose India as your country and Hindi, English or another language you prefer. Matching prefers people who fit your filters, and relaxes after about ten seconds so you still connect quickly."], "how": ["Tap Start Random Chat.", "Choose India as country and your preferred language.", "Chat one-to-one, or join a group room like Cricket, Movies or Study."], "fh": "Made for Indian conversations", "fp": ["Group rooms for cricket, movies, gaming and study give you an easy way to join a crowd, while one-to-one chat is there when you want a private conversation. Voice messages and message translation help when languages differ.", "As always, keep personal details private and use Block and Report for anyone rude. Adults 18+ only."], "faq": [["Can I chat only with people in India?", "Set the country filter to India; matching prefers Indian users and relaxes if none are waiting."], ["Can I chat in Hindi?", "Yes, choose Hindi as your language filter."], ["Is it free in India?", "Yes, completely free with no login."]], "rel": ["hindi-chat", "chat-with-strangers", "group-chat"], "crumb": "Anonymous Chat India"}, "/hindi-chat/": {"title": "Hindi Chat Online Free \u2013 Chat in Hindi With Strangers | Talk-to-someone", "desc": "Hindi chat online for free: talk to strangers in Hindi with language filters, voice messages and translation. No login needed. Adults 18+.", "h1": "Hindi Chat Online", "intro": ["Apni bhasha mein baat karna sabse aasan hota hai. Talk-to-someone par aap Hindi language filter chun kar un strangers se mil sakte hain jo Hindi mein chat karna chahte hain \u2014 bina login, bina email, bilkul free.", "Whether you write Hindi in Devanagari or in Hinglish, a shared language makes conversation flow. Add interests like Bollywood, cricket or music to find someone with common ground."], "how": ["Homepage par Start Random Chat dabayein.", "Chat name chunein aur language mein Hindi select karein.", "Stranger se chat karein, voice message bhejein, ya Next dabakar naye dost se milein."], "fh": "Hindi chat ke fayde", "fp": ["Voice messages let you speak instead of type, and the translate button under received messages helps if your partner switches to English. Group rooms are a friendly place to practise and meet many people at once.", "Apni personal jaankari kabhi share na karein. Rude logo ko Block aur Report karein. Yeh site sirf 18+ adults ke liye hai."], "faq": [["Kya Hindi chat free hai?", "Haan, bilkul free hai aur login bhi nahi chahiye."], ["Hinglish mein chat kar sakte hain?", "Haan, Devanagari ya Hinglish dono chalega."], ["Voice message bhej sakte hain?", "Haan, mic button se voice message bhej sakte hain."]], "rel": ["india-chat", "chat-with-strangers", "anonymous-chat"], "crumb": "Hindi Chat Online"}, "/group-chat/": {"title": "Free Group Chat Rooms Online \u2013 No Login | Talk-to-someone", "desc": "Join free group chat rooms online: Global, Music, Movies, Gaming, Study, Travel, Cricket, Tech and Books. Create public or private rooms. Adults 18+.", "h1": "Free Group Chat Rooms", "intro": ["Sometimes a crowd is better than a pair. Group rooms on Talk-to-someone bring many strangers together around a topic \u2014 music, movies, gaming, study, travel, cricket, tech or books \u2014 plus a Global room for everyone.", "You can also create your own room. Public rooms appear in the list for anyone to join; private rooms are joined only with a code you share with friends."], "how": ["Pick a chat name on the setup screen.", "Open Group Rooms and choose a topic, or create your own room.", "Join the conversation; room messages show your chat name."], "fh": "Group chat that stays friendly", "fp": ["The same safety filter masks abusive words, phone numbers, emails and links in rooms, and repeated abuse can remove a user from the session. Room messages are not stored.", "Private room codes should only be shared with people you trust. Adults 18+ only."], "faq": [["Which group rooms are available?", "Global, Music, Movies, Gaming, Study, Travel, Cricket, Tech and Books, plus user-created rooms."], ["Can I create a private room?", "Yes. Private rooms are joined only with a code."], ["Do I need an account for group chat?", "No login or registration is needed."]], "rel": ["chat-with-strangers", "india-chat", "ai-friend"], "crumb": "Free Group Chat Rooms"}, "/ai-friend/": {"title": "AI Friend Chat \u2013 Talk to a Friendly AI Bot | Talk-to-someone", "desc": "Chat with a friendly AI Friend bot when no stranger is online. Free, anonymous, no login. A non-romantic companion for conversation. Adults 18+.", "h1": "AI Friend Chat", "intro": ["Waiting for a stranger to come online? The AI Friend is a friendly bot you can talk to anytime. It is clearly labelled as a bot \u2014 it never pretends to be a human \u2014 and it is a companion for light conversation, jokes and ideas.", "The AI Friend is non-romantic and keeps conversation friendly and safe. For a real human conversation, random chat is always one tap away."], "how": ["Open AI Friend from the homepage.", "Say hello or tap a quick prompt.", "Chat as long as you like, then try random chat for a real stranger."], "fh": "An honest bot", "fp": ["The AI Friend is a simple rule-based bot, not a person and not a substitute for professional help. Do not share personal or sensitive information with it.", "When you are ready for a real conversation, anonymous random chat connects you with people worldwide. Adults 18+ only."], "faq": [["Is the AI Friend a real person?", "No, it is a clearly labelled friendly bot."], ["Is AI Friend chat free?", "Yes, and no login is needed."], ["Can it replace human chat?", "It is for light conversation; random chat connects you with real people."]], "rel": ["anonymous-chat", "chat-without-login", "group-chat"], "crumb": "AI Friend Chat"}, "/blog/what-is-anonymous-chat/": {"title": "What Is Anonymous Chat and How Does It Work? | Talk-to-someone Blog", "desc": "Learn what anonymous chat means, how random matching works, and how to start a private conversation without an account.", "h1": "What Is Anonymous Chat and How Does It Work?", "intro": ["Anonymous chat is a conversation where neither person knows the other's real identity. Instead of a profile with your name and photo, you use a temporary chat name. On Talk-to-someone there is no registration at all: the name you invent exists only for your visit.", "Matching is simple. When you press Start, you join a queue with your preferences \u2014 who you want to meet, country, language and interests. The system looks for someone waiting whose preferences also fit you, preferring shared interests. If nobody matching is online within about ten seconds, filters relax so you connect with anyone waiting rather than staring at a searching screen."], "how": [], "fh": "Keep reading", "fp": ["Once paired, messages travel directly between you and your partner through the server, which relays them live without storing them. Typing indicators, images, voice messages and even peer-to-peer video are available, and Next or Stop ends the conversation instantly.", "Anonymity is not the same as invisibility. Anything you type, you choose to share \u2014 so keep real names, addresses, phone numbers and passwords to yourself, and use Block and Report whenever someone crosses a line."], "faq": [], "rel": ["anonymous-chat", "chat-without-login", "blog/chat-with-strangers-safely"], "crumb": "What Is Anonymous Chat and How Does It Work?", "blog": true}, "/blog/chat-with-strangers-safely/": {"title": "How to Chat With Strangers Online Safely | Talk-to-someone Blog", "desc": "Practical safety tips for chatting with strangers online: protect personal information, use block and report, and spot red flags.", "h1": "How to Chat With Strangers Online Safely", "intro": ["Chatting with strangers can be fun and genuinely social, but it deserves the same common sense as meeting someone in a public place. The first rule is simple: never share information that identifies you. That means your real full name, home address, school or workplace, phone number, email, passwords and financial details stay private, no matter how friendly someone seems.", "Second, control the conversation. You never owe a stranger a photo, a video call or a move to another app. Pressure to share images or contact details is a red flag \u2014 end the chat. On Talk-to-someone, Next leaves instantly, Block prevents rematching in your session, and Report helps remove abusive users."], "how": [], "fh": "Keep reading", "fp": ["Third, be sceptical. People can claim to be anyone. Treat stories, offers of money and links with suspicion; a built-in filter masks links, emails and phone numbers, but your judgement is the real protection. Never send money or codes to someone you met in chat.", "Finally, remember the site is for adults 18+. If a conversation makes you uncomfortable, leave \u2014 there is always another stranger, and no conversation is worth feeling unsafe."], "faq": [], "rel": ["chat-with-strangers", "blog/protect-privacy-chatting-online", "anonymous-chat"], "crumb": "How to Chat With Strangers Online Safely", "blog": true}, "/blog/meet-people-without-account/": {"title": "How to Meet New People Without Creating an Account | Talk-to-someone Blog", "desc": "Meet new people online without signing up: how no-registration chat works and how to start good conversations.", "h1": "How to Meet New People Without Creating an Account", "intro": ["Creating accounts everywhere is tiring, and every profile is another copy of your personal data. Meeting people without an account flips that around: you arrive, choose a temporary name, and start talking. No email verification, no password, no profile photo required.", "On Talk-to-someone the whole setup is a chat name plus optional filters. Interests are the secret weapon for good conversations \u2014 pick music, gaming, books or travel and you are more likely to meet someone who shares them, which gives you an instant topic."], "how": [], "fh": "Keep reading", "fp": ["Good openers are specific and kind. Instead of a bare hello, ask what song they have on repeat, or what they are studying or watching. Questions invite answers; answers become conversations.", "When a chat clicks, you can add the person as a friend for your visit or send a gift. When it does not, Next is always there. Meeting people this way is low-pressure by design \u2014 that is the point."], "faq": [], "rel": ["chat-without-login", "random-chat", "group-chat"], "crumb": "How to Meet New People Without Creating an Account", "blog": true}, "/blog/protect-privacy-chatting-online/": {"title": "How to Protect Your Privacy While Chatting Online | Talk-to-someone Blog", "desc": "Protect your privacy in online chat: what not to share, how anonymous chat helps, and simple habits that keep you safe.", "h1": "How to Protect Your Privacy While Chatting Online", "intro": ["Privacy in chat starts with choosing services that ask for less. A platform with no registration cannot leak an email or password it never collected. Talk-to-someone needs no login, email or phone number, and chat messages are relayed live rather than stored.", "Your own habits matter just as much. Use a chat name that is not your real name or a username you use elsewhere. Avoid details that narrow down where you live, and be careful with photos: backgrounds, uniforms and landmarks can reveal more than you intend. Video is optional and only starts when both people agree."], "how": [], "fh": "Keep reading", "fp": ["Watch for social engineering. Anyone asking for verification codes, money, gift cards or to move quickly to another platform should be blocked and reported. Legitimate strangers do not need your personal data to have a conversation.", "Finally, close the tab when you are done. With no account and no stored messages, the visit ends when you leave \u2014 a clean, private way to meet new people. Adults 18+ only."], "faq": [], "rel": ["anonymous-chat", "blog/chat-with-strangers-safely", "ai-friend"], "crumb": "How to Protect Your Privacy While Chatting Online", "blog": true}, "/blog/": {"title": "Anonymous Chat Blog \u2013 Tips and Guides | Talk-to-someone", "desc": "Guides about anonymous chat, meeting strangers safely, privacy and starting conversations. From Talk-to-someone.", "h1": "Talk-to-someone Blog", "intro": ["Useful, honest guides about anonymous chatting: how it works, how to stay safe, and how to have better conversations with new people."], "how": [], "fh": "Latest articles", "fp": [], "faq": [], "rel": ["blog/what-is-anonymous-chat", "blog/chat-with-strangers-safely", "blog/meet-people-without-account", "blog/protect-privacy-chatting-online", "blog/best-anonymous-chat-sites", "blog/conversation-starters-with-strangers", "blog/online-chat-etiquette", "blog/hindi-chat-conversation-guide"], "crumb": "Blog", "blogindex": true}};
const SEO_LABELS = {"anonymous-chat": "Free Anonymous Chat Online", "chat-with-strangers": "Chat With Strangers Online", "random-chat": "Random Chat Online, Free", "chat-without-login": "Chat Without Login", "video-chat": "Random Video Chat With Strangers", "india-chat": "Anonymous Chat India", "hindi-chat": "Hindi Chat Online", "group-chat": "Free Group Chat Rooms", "ai-friend": "AI Friend Chat", "blog/what-is-anonymous-chat": "What Is Anonymous Chat and How Does It Work?", "blog/chat-with-strangers-safely": "How to Chat With Strangers Online Safely", "blog/meet-people-without-account": "How to Meet New People Without Creating an Account", "blog/protect-privacy-chatting-online": "How to Protect Your Privacy While Chatting Online", "blog": "Blog"};
SEO_PAGES["/omegle-alternative/"]={"title": "Free Omegle Alternative \u2013 Anonymous Chat With Strangers | Talk-to-someone", "desc": "Looking for an Omegle alternative? Talk-to-someone offers free anonymous one-to-one chat with strangers, free filters, group rooms and optional video. No login. Adults 18+.", "h1": "Free Omegle Alternative", "intro": ["Omegle shut down in 2023, leaving many people looking for a simple way to talk to a random stranger again. Talk-to-someone fills that gap: one click pairs you one-to-one with someone online, with no account, email or phone number required.", "Unlike the old Omegle experience, you also get free Male/Female, country, language and interest filters, group rooms, voice messages, image sending and an optional peer-to-peer video call that only starts if both people agree. Text chat works fully without a camera."], "how": ["Tap Start Random Chat on the homepage.", "Invent a chat name and set free filters if you want a closer match.", "Chat one-to-one, tap Next for a new stranger, or join a group room instead."], "fh": "How Talk-to-someone compares", "fp": ["The table below is an honest, general comparison. Features and pricing on other sites change over time, so check each site for its current rules before you rely on any detail.", "Whatever site you choose, stay safe: never share your real name, address, phone number or passwords, and leave any conversation that makes you uncomfortable. Talk-to-someone is for adults aged 18 and over, masks abusive words, phone numbers, emails and links, and does not store chat messages."], "table": {"head": ["Feature", "Talk-to-someone", "Omegle", "Emerald Chat", "Shagle"], "rows": [["Status", "Live", "Shut down in 2023", "Live", "Live"], ["Account needed", "No", "No, when it was live", "Optional; some features may need an account", "Basic chat without an account; some options may be premium"], ["Text chat", "Yes, no camera needed", "Yes", "Yes", "Video-focused; text options vary"], ["Video chat", "Yes, only if both agree", "Yes", "Yes", "Yes"], ["Gender / country / language filters", "Free", "Interest matching only", "Interest matching; some filters may be limited or premium", "Gender filter may be premium"], ["Group rooms", "Yes, plus create your own", "No", "Group features vary", "Not its main focus"], ["Messages stored", "No", "Not applicable now", "Check their privacy policy", "Check their privacy policy"]]}, "faq": [["Is Talk-to-someone really free?", "Yes. Matching, filters, group rooms and video are free, with no registration."], ["Do I need to sign up like on some alternatives?", "No. No login, email or phone number is required; your chat name lasts only for your visit."], ["Can I chat without a camera?", "Yes. Text chat is the default and video only starts if both people agree and allow camera."]], "rel": ["talk-to-strangers", "random-chat", "blog/best-anonymous-chat-sites"], "crumb": "Free Omegle Alternative"};
SEO_PAGES["/talk-to-strangers/"]={"title": "Talk to Strangers Online Free \u2013 Text Chat, No Camera Needed | Talk-to-someone", "desc": "Talk to strangers online for free with anonymous one-to-one text chat. No camera, no login, no registration. Free filters and instant matching. Adults 18+.", "h1": "Talk to Strangers Online", "intro": ["Sometimes you just want someone to talk to. Talk-to-someone pairs you one-to-one with a stranger who is online right now, starting with simple text chat \u2014 no camera, no microphone and no account needed.", "Choose a temporary chat name, add free filters for who you want to meet, your country, language and interests, and you are talking in seconds. If the conversation is not for you, Next connects you with someone new."], "how": ["Tap Start Random Chat on the homepage.", "Pick a chat name and optional free filters.", "Say hello by text; add voice, images or video only if you both want to."], "fh": "Text first, camera only if you want it", "fp": ["Many stranger-chat sites push video immediately. Here text is the default, which suits slow connections, shared rooms and anyone who prefers privacy. Voice messages, images and peer-to-peer video are available later in the chat, never forced.", "A safety filter masks abusive words, phone numbers, emails and links, and Block and Report are always available. Messages are relayed live and not stored. Adults 18+ only."], "faq": [["Is it really free to talk to strangers here?", "Yes, completely free with no registration."], ["Can I chat without a camera?", "Yes. Text chat needs no camera or microphone; video is optional and needs both people to agree."], ["Is anonymous chat safe?", "No site can guarantee safety, so keep personal details private, use Block and Report for rude people, and leave any chat that feels wrong."]], "rel": ["chat-with-strangers", "omegle-alternative", "anonymous-chat"], "crumb": "Talk to Strangers Online"};
SEO_PAGES["/blog/best-anonymous-chat-sites/"]={"title": "Best Anonymous Chat Sites Compared Honestly | Talk-to-someone Blog", "desc": "An honest comparison of anonymous chat sites including Talk-to-someone, Emerald Chat, Shagle and others: text vs video, filters, accounts and safety. Updated 10 December 2026.", "h1": "Best Anonymous Chat Sites, Compared Honestly", "intro": ["There is no single best anonymous chat site for everyone \u2014 it depends on whether you want text or video, filters or pure randomness, and how much sign-up you are willing to do. This guide compares well-known options honestly, including our own site, Talk-to-someone. The order below is not a ranking, and features on every site change over time, so check each site's current rules. Updated 10 December 2026.", "Talk-to-someone (this site) is built around free, no-login, one-to-one text chat with optional video, free gender, country, language and interest filters, group rooms, voice messages and translation. Messages are not stored and the site is for adults 18+. Its honest limitation is that, as a newer site, there may be fewer people online at quiet hours than on long-established platforms."], "how": [], "fh": "Other sites worth comparing", "fp": ["Emerald Chat is a long-running Omegle-style alternative known for interest-based matching and a karma system that rewards good behaviour. Some features may require an account or premium, so check what is free before you start.", "Shagle is a video-focused random chat site known for its gender filter, which may be a premium option. If you mainly want face-to-face video rather than text, it is a common choice; if you prefer no camera, a text-first site may suit you better.", "Newer sites such as talk2strangers.chat, strangertalk.in, chitmet.gg and chatduo.com each take their own angle \u2014 for example text-only chat with no camera, or an India and Hindi-language focus. Newer sites can feel fresher and less crowded, but always check their safety tools, age rules and privacy policy before chatting.", "Whichever site you pick, the safety basics are the same: use a chat name that is not your real name, never share your address, phone number, passwords or financial details, be sceptical of links and money requests, and leave or block anyone who pressures you. Anonymous chat sites are for adults 18+."], "faq": [["Which anonymous chat site is best for text only?", "Choose a text-first site such as Talk-to-someone, where video is optional and only starts if both people agree."], ["Do anonymous chat sites need sign-up?", "It varies. Talk-to-someone needs no login, email or phone number; some other sites offer optional accounts or premium features."]], "rel": ["omegle-alternative", "talk-to-strangers", "blog/chat-with-strangers-safely"], "crumb": "Best Anonymous Chat Sites, Compared Honestly", "blog": true};
SEO_LABELS["omegle-alternative"]="Free Omegle Alternative";
SEO_LABELS["talk-to-strangers"]="Talk to Strangers Online";
SEO_LABELS["blog/best-anonymous-chat-sites"]="Best Anonymous Chat Sites, Compared Honestly";
SEO_PAGES['/blog/'].rel.push('blog/best-anonymous-chat-sites');
SEO_PAGES['/blog/'].rel.push('blog/hindi-chat-conversation-guide');
SEO_PAGES['/blog/'].rel.push('blog/online-chat-etiquette');
SEO_PAGES['/blog/'].rel.push('blog/conversation-starters-with-strangers');
function seoEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
SEO_PAGES["/text-chat-with-strangers/"]={"title": "Text Chat With Strangers Online Free – No Camera | Talk-to-someone", "desc": "Start free text chat with strangers online. Anonymous one-to-one conversations with no camera, login, email or registration. Adults 18+.", "h1": "Text Chat With Strangers", "intro": ["Text chat is the simplest way to meet a stranger online. You do not need a camera, microphone, account or app: choose a temporary chat name, set optional filters, and Talk-to-someone pairs you one-to-one with someone who is online.", "Typing gives you time to think, works on slow connections, and keeps your face and voice private. If a conversation goes well, you can later send a voice message or image, or agree to video; none of that is required to begin."], "how": ["Tap Start Random Chat on the homepage.", "Choose a chat name and optional gender, country, language and interest filters.", "Say hello by text and tap Next whenever you want a new stranger."], "fh": "Why choose text-first stranger chat", "fp": ["Many random-chat sites push camera access immediately. Talk-to-someone starts with text, so you can chat from a shared room, while travelling, or whenever you prefer not to be seen. Free filters help you meet people by country, language or shared interests without creating a profile.", "A safety filter masks abusive words, phone numbers, emails and links. Block and Report are available in every chat, messages are relayed live rather than stored, and the service is for adults aged 18 and over."], "faq": [["Can I text chat with strangers without a camera?", "Yes. Text is the default and needs no camera or microphone."], ["Do I need to register for text chat?", "No login, email, phone number or registration is required."], ["Can I switch to voice or video later?", "You can send voice messages, and video only starts if both people agree and allow camera."]], "rel": ["talk-to-strangers", "anonymous-chat", "chat-without-login"], "crumb": "Text Chat With Strangers"};
SEO_LABELS["text-chat-with-strangers"]="Text Chat With Strangers";
SEO_PAGES["/meet-new-people-online/"]={"title": "Meet New People Online Free – Anonymous Chat | Talk-to-someone", "desc": "Meet new people online for free through anonymous one-to-one chat, group rooms and interest matching. No account or personal information needed. Adults 18+.", "h1": "Meet New People Online", "intro": ["Meeting new people online does not have to mean building another public profile. Talk-to-someone connects you directly with a stranger for a private one-to-one conversation, using only a temporary chat name.", "Interest matching gives the conversation a starting point. Choose topics such as music, gaming, books, travel, cricket or study, and the system prefers someone who selected similar interests. Country and language filters can make the match feel closer to home or deliberately international."], "how": ["Open the homepage and tap Start Random Chat.", "Pick a chat name and add interests, country or language if you wish.", "Start with a friendly question, join a group room, or tap Next for someone new."], "fh": "Low-pressure ways to connect", "fp": ["Group rooms are useful when one-to-one chat feels too direct: join Global, Music, Movies, Gaming, Study, Travel, Cricket, Tech or Books and follow the conversation before joining in. Confessions and ScrollX provide another anonymous way to read and react.", "Keep the experience safe by using a chat name that is not your real name and never sharing your address, phone number, passwords or financial details. Adults 18+ only."], "faq": [["How can I meet new people online for free?", "Use anonymous random chat or a topic group room; both are free and need no account."], ["Can I meet people with similar interests?", "Yes. Add interests during setup and matching prefers strangers who share them."], ["Do I need a profile photo?", "No profile, photo, email or phone number is required."]], "rel": ["chat-with-strangers", "group-chat", "india-chat"], "crumb": "Meet New People Online"};
SEO_LABELS["meet-new-people-online"]="Meet New People Online";
SEO_PAGES["/safety/"]={"title": "Anonymous Chat Safety – Block, Report and Privacy Tips | Talk-to-someone", "desc": "Learn how Talk-to-someone safety tools work: anonymous names, message filtering, block and report, optional video and tips for chatting with strangers safely.", "h1": "Anonymous Chat Safety", "intro": ["Anonymous chat can be enjoyable, but no stranger-chat service can guarantee that every person will behave well. Talk-to-someone is for adults aged 18 and over and gives you controls to leave, block and report at any time.", "You start with a temporary chat name rather than a public profile. A safety filter masks abusive words, phone numbers, emails and links in one-to-one and room messages. Repeated abuse or reports can remove a user from the session."], "how": ["Use a chat name that does not identify you.", "Keep your real name, address, school, workplace, phone number and passwords private.", "Tap Next to leave, Block to avoid rematching in the session, or Report abusive behaviour."], "fh": "Video, images and personal information", "fp": ["Video is optional and peer-to-peer; it starts only when both people agree and allow camera and microphone. Never feel pressured to turn on a camera, send a photo, move to another app, send money or share a verification code.", "Be sceptical of anyone claiming an emergency, offering money, or asking for financial or account details. If a conversation feels wrong, end it immediately. There is always another conversation, and your safety matters more than being polite."], "faq": [["Is anonymous chat completely safe?", "No online service can guarantee that. Use a temporary name, protect personal information and use Block and Report."], ["Are chat messages stored?", "Chat messages are relayed live and are not stored on the server."], ["What should I do if someone is abusive?", "Leave with Next, then use Block and Report where available."]], "rel": ["privacy", "blog/chat-with-strangers-safely", "anonymous-chat"], "crumb": "Anonymous Chat Safety"};
SEO_LABELS["safety"]="Anonymous Chat Safety";
SEO_PAGES["/privacy/"]={"title": "Privacy – Anonymous Chat Without an Account | Talk-to-someone", "desc": "How Talk-to-someone protects privacy: no login, email or phone number, temporary chat names, live message relay and no stored private conversations.", "h1": "Privacy on Talk-to-someone", "intro": ["Talk-to-someone is designed to ask for as little personal information as possible. You do not create an account and do not provide an email address, phone number, password or profile photo to start chatting.", "Your chat name and filter choices are used to match you during your visit. One-to-one and room messages are relayed live and are not stored on the server. Chats shown in your inbox during a visit are kept only in your browser tab."], "how": ["Choose a temporary chat name that is not your real name.", "Share only what you are comfortable sharing with a stranger.", "Close the tab when you finish; there is no account profile to delete."], "fh": "Your choices still matter", "fp": ["Anything you type, send as an image, say in a voice message or show on video is shared with the other person by your choice. Other people may remember or screenshot content, so avoid identifying details and sensitive information.", "Third-party vendors, including Google, use cookies to serve ads based on a user’s prior visits to this website or other websites. Google’s advertising cookies enable Google and its partners to serve ads based on visits to this and other sites. Users may opt out of personalised advertising by visiting Google Ads Settings. Other analytics and advertising partners may also use cookies or similar technologies under their own policies, and you can control cookies through your browser settings. Video calls are peer-to-peer after matching and are not recorded by Talk-to-someone. Adults 18+ only."], "faq": [["Do I need an account or email?", "No. No login, email, phone number or registration is required."], ["Are private messages stored?", "Private chat messages are relayed live and are not stored on the server."], ["Is video recorded?", "No. Video is peer-to-peer and is not recorded by the site."]], "rel": ["safety", "chat-without-login", "blog/protect-privacy-chatting-online"], "crumb": "Privacy"};
SEO_LABELS["privacy"]="Privacy";
SEO_PAGES["/about/"]={"title": "About Talk-to-someone – Free Anonymous Chat", "desc": "Learn about Talk-to-someone, a free anonymous chat platform for adults with one-to-one matching, group rooms, safety tools and no registration.", "h1": "About Talk-to-someone", "intro": ["Talk-to-someone is a free anonymous chat platform built for adults who want a simple conversation without creating another social-media profile. Visitors choose a temporary chat name, select optional preferences, and are matched one-to-one with a stranger or can join a topic group room.", "The service focuses on low-pressure conversation: text first, optional voice messages and images, and video only when both people agree. Free gender, country, language and interest filters help people find a suitable conversation without a paid account."], "how": ["Choose a temporary chat name.", "Set optional filters or join a group room.", "Chat anonymously and use Next, Block or Report whenever needed."], "fh": "Safety and editorial approach", "fp": ["Chat messages are relayed live and are not stored on the server. A safety filter masks abusive words, phone numbers, emails and links, while repeated abuse or reports can remove a user from the session. The AI Friend is clearly labelled as a bot and never pretends to be human.", "Our guides explain anonymous chat, privacy and online safety in plain language. We do not publish private conversations, fake reviews, invented user statistics or copied competitor content. Talk-to-someone is for adults aged 18 and over."], "faq": [["Who can use Talk-to-someone?", "Adults aged 18 and over."], ["Is an account required?", "No. There is no login, email or phone-number registration."], ["Are conversations published?", "No. Private conversations are not published or stored on the server."]], "rel": ["safety", "privacy", "contact"], "crumb": "About"};
SEO_LABELS["about"]="About";
SEO_PAGES["/contact/"]={"title": "Contact Talk-to-someone – Support and Feedback", "desc": "Contact Talk-to-someone for website feedback, technical problems, privacy questions or safety concerns. Never send passwords or private chat details.", "h1": "Contact Talk-to-someone", "intro": ["For website feedback, technical problems, accessibility issues, privacy questions or safety concerns, contact the project through its public GitHub issue tracker: https://github.com/technoxfun-gif/Talk-to-someone/issues", "Please describe the page, browser and problem clearly. Do not post passwords, verification codes, payment details, private conversations, personal information or another person's identity in a public issue."], "how": ["Open the GitHub issue tracker linked above.", "Choose a clear title and explain what happened.", "Include the page URL and browser, but remove all personal information."], "fh": "Urgent safety concerns", "fp": ["If someone is abusive during a chat, leave immediately and use Block and Report. If you believe a child is in immediate danger or a serious crime is occurring, contact your local emergency services or appropriate authorities.", "Talk-to-someone does not store private chat messages, so support cannot retrieve or review a past private conversation. Never share personal information with strangers."], "faq": [["Can support recover a deleted chat?", "No. Private messages are not stored on the server."], ["Should I send my password?", "Never. Support will never need your password or verification code."], ["Where do I report a website bug?", "Use the public GitHub issue tracker linked on this page."]], "rel": ["about", "safety", "privacy"], "crumb": "Contact"};
SEO_LABELS["contact"]="Contact";
SEO_PAGES["/terms/"]={"title": "Terms of Use – Talk-to-someone Anonymous Chat", "desc": "Talk-to-someone terms of use: adults 18+, respectful behaviour, prohibited content, safety controls, privacy and service limitations.", "h1": "Terms of Use", "intro": ["By using Talk-to-someone, you agree to these terms. The service is only for adults aged 18 and over. If you are under 18, do not use the website or Telegram bot.", "Talk-to-someone provides anonymous one-to-one chat, group rooms and related communication tools. You are responsible for what you send and for protecting your own personal information."], "how": ["Use a temporary chat name that does not identify you.", "Treat other people respectfully and follow the safety rules.", "Leave, block or report anyone who makes you uncomfortable."], "fh": "Prohibited behaviour", "fp": ["Harassment, threats, hate, sexual content involving minors, non-consensual intimate content, scams, spam, impersonation, illegal activity and attempts to obtain personal or financial information are prohibited. Do not share another person's private information.", "We may filter content, end sessions or remove users who break these rules. The service is provided as available; matching, video quality and availability are not guaranteed. Private messages are relayed live and are not stored, but other users may remember or screenshot what you choose to share."], "faq": [["What is the minimum age?", "You must be at least 18 years old."], ["Can abusive users be removed?", "Yes. Filtering, reports and repeated abuse can lead to removal from a session."], ["Are chats guaranteed private from screenshots?", "No. Never share anything you would not want another person to keep."]], "rel": ["privacy", "safety", "contact"], "crumb": "Terms of Use"};
SEO_LABELS["terms"]="Terms of Use";
SEO_PAGES["/blog/conversation-starters-with-strangers/"]={"title": "25 Conversation Starters for Chatting With Strangers | Talk-to-someone", "desc": "Friendly conversation starters and follow-up questions for anonymous chat, plus tips for respectful one-to-one conversations with new people.", "h1": "Conversation Starters for Chatting With Strangers", "intro": ["A good anonymous conversation usually begins with curiosity, not interrogation. Instead of asking where someone lives or what they do immediately, choose a light question that gives them an easy story to tell. For example: What made you smile today? What song have you had on repeat? If you could visit one place this year, where would you go?", "Interest filters make openers easier. If you both selected music, ask about a recent discovery. If you selected gaming, ask what they are playing and what makes it fun. Specific questions feel more genuine than a bare hello because they show you noticed the shared interest."], "how": ["Start with a friendly greeting and one open question.", "Listen to the answer and ask a natural follow-up.", "Share a small detail about your own interest without revealing personal information.", "Change topic or tap Next if the conversation is not enjoyable."], "fh": "Questions that keep conversation moving", "fp": ["Try: What is a small thing you are looking forward to? Which film could you watch again? What food would you recommend from your region? Are you learning anything new? What is your favourite way to spend a free evening? If you had one extra hour today, how would you use it?", "Avoid pressure. Do not demand photos, video, social-media accounts or personal details. A respectful conversation allows either person to skip a question or leave. The goal is not to extract information; it is to enjoy meeting someone new safely."], "faq": [["What is a good first message?", "A greeting plus a specific, light question about a shared interest."], ["What should I avoid asking?", "Avoid address, phone number, school, workplace, passwords and other identifying details."], ["What if they do not reply?", "Be patient briefly, then use Next rather than sending repeated messages."]], "rel": ["chat-with-strangers", "meet-new-people-online", "blog/chat-with-strangers-safely"], "crumb": "Conversation Starters for Chatting With Strangers", "blog": true};
SEO_LABELS["blog/conversation-starters-with-strangers"]="Conversation Starters for Chatting With Strangers";
SEO_PAGES["/blog/online-chat-etiquette/"]={"title": "Online Chat Etiquette: How to Be Respectful With Strangers", "desc": "Practical online chat etiquette for anonymous conversations: consent, boundaries, respectful language, reporting abuse and leaving safely.", "h1": "Online Chat Etiquette", "intro": ["Anonymous does not mean consequence-free. Behind every chat name is a real person, and respectful behaviour makes random chat better for everyone. Start politely, ask one question at a time, and give the other person space to answer.", "Consent matters online. Video, images, voice messages and personal topics should never be forced. If someone says no, changes the subject or stops replying, accept it. Repeated messages after silence are not friendly persistence; they are pressure."], "how": ["Use kind language and avoid insults or stereotypes.", "Ask before moving to video or sensitive topics.", "Respect privacy and never share another person's information.", "Use Next, Block or Report instead of arguing with abusive users."], "fh": "Boundaries protect both people", "fp": ["Do not share your full name, address, phone number, school, workplace, financial details or verification codes. Be careful with photos because backgrounds and landmarks can reveal location. If someone offers money, asks for codes or pushes you to another platform quickly, treat it as a warning sign.", "Good etiquette also means being honest about the basics: do not impersonate another person, pretend a bot is human, spam links or use anonymous chat for scams. Adults should model the same respect online that they expect in person."], "faq": [["Is it rude to tap Next?", "No. Either person may end an anonymous chat at any time."], ["Should I ask for social media?", "Avoid it. Keeping the conversation anonymous is safer."], ["What if someone is abusive?", "Leave, block and report them."]], "rel": ["safety", "terms", "blog/chat-with-strangers-safely"], "crumb": "Online Chat Etiquette", "blog": true};
SEO_LABELS["blog/online-chat-etiquette"]="Online Chat Etiquette";
SEO_PAGES["/blog/hindi-chat-conversation-guide/"]={"title": "Hindi Chat Guide: Friendly Hinglish Conversation Tips", "desc": "A practical Hindi and Hinglish chat guide with friendly openers, respectful phrases and safety tips for talking with strangers online.", "h1": "Hindi Chat Conversation Guide", "intro": ["Hindi ya Hinglish mein chat karna bahut natural lagta hai, especially jab dono log same language choose karte hain. Aap simple opener se start kar sakte hain: Namaste, aaj ka din kaisa raha? Aapko music, cricket ya movies mein sabse zyada kya pasand hai?", "Conversation ko friendly rakhne ke liye ek time par ek question poochhein aur answer ko dhyaan se padhein. Agar saamne wala kisi topic par comfortable nahi hai, topic change kar dein ya Next use karein."], "how": ["Hindi language filter choose karein.", "Ek friendly greeting aur shared interest par question bhejein.", "Personal jaankari share na karein.", "Rude behaviour par Block aur Report karein."], "fh": "Respectful Hinglish phrases", "fp": ["Useful phrases include: Aap kahan se chat kar rahe hain? ki jagah Aapko kis type ki jagah pasand hai, pahad ya samundar? Isse personal location poochhe bina conversation aage badhti hai. Dhanyavaad, bahut accha laga baat karke ek polite closing hai.", "Apna real name, address, phone number, school, workplace, password ya verification code kabhi share na karein. Video ya photo ke liye pressure na dein. Yeh service sirf adults 18+ ke liye hai."], "faq": [["Hinglish chat allowed hai?", "Haan, Hindi Devanagari ya Hinglish dono use kar sakte hain."], ["Hindi filter kaise milega?", "Setup mein language Hindi choose karein; matching us preference ko priority deta hai."], ["Personal information share karni chahiye?", "Nahi. Apni private jaankari hamesha safe rakhein."]], "rel": ["hindi-chat", "india-chat", "blog/conversation-starters-with-strangers"], "crumb": "Hindi Chat Conversation Guide", "blog": true};
SEO_LABELS["blog/hindi-chat-conversation-guide"]="Hindi Chat Conversation Guide";

// SEO_ENRICH_2026_12_12: deeper helpful content + FAQs + internal links for key
// landing pages (position/CTR round). Genuine product facts only.
function seoEnrich(path, paras, faqs, rels){
  const pg = SEO_PAGES[path]; if(!pg) return;
  pg.fp = (pg.fp||[]).concat(paras);
  pg.faq = (pg.faq||[]).concat(faqs);
  (rels||[]).forEach(r=>{ if(!pg.rel.includes(r)) pg.rel.push(r); });
}
seoEnrich('/anonymous-chat/', [
 "Unlike many random chat sites, the filters here are free: you can prefer Anyone, Male or Female and add country, language and interests without paying or creating an account. Filters are a preference, not a wall \u2014 if nobody matching is online within about ten seconds, you are connected with anyone waiting instead of staring at a searching screen.",
 "Anonymous does not have to mean careless. Keep your real name, phone number, school or workplace and address private, use the built-in safety filter, and leave any conversation instantly with Next, Block or Report. If no stranger is active, a clearly labelled AI Friend can keep you company until a real person arrives."
], [
 ["Can I chat anonymously without showing my face?", "Yes. Text chat is the default and the camera stays off unless both people agree to a video call."],
 ["Are the gender and country filters free?", "Yes. Gender, country, language and interest filters are free and need no account."]
], ['india-chat','hindi-chat','omegle-alternative','safety']);
seoEnrich('/chat-with-strangers/', [
 "What makes a stranger chat enjoyable is a good match and an easy start. Interest matching prefers people who picked the same topics \u2014 music, movies, gaming, study, travel, cricket, tech or books \u2014 so your first message can be about something you both like instead of a plain hello.",
 "You can also send images, voice messages, stickers and gifts, react to messages, play a mini game, or move into a group room when one-to-one chat feels too quiet. Everything works in the browser on phone or computer, with nothing to install."
], [
 ["What should I say first to a stranger?", "Ask about a shared interest or their day. Our conversation starters guide has friendly openers you can copy."],
 ["Can I chat with strangers from India?", "Yes. Choose India in the free country filter, or pick Hindi as your language."]
], ['talk-to-strangers','text-chat-with-strangers','meet-new-people-online','blog/conversation-starters-with-strangers']);
seoEnrich('/random-chat/', [
 "Random chat works best when leaving is as easy as joining. Here Next instantly ends the current chat and searches for a new stranger, Stop returns you home, and Block or Report removes rude people from your session. You are never locked into a conversation.",
 "Matching prefers shared interests first and then the person waiting longest, so chats feel less random in a good way. If the queue is quiet, group rooms and the labelled AI Friend give you someone to talk to while more people arrive."
], [
 ["How does random matching work?", "You join a queue with your free filter choices. The system prefers a compatible person with shared interests, then the longest-waiting person."],
 ["Can I skip to a new stranger?", "Yes. Tap Next at any time to end the chat and search for someone new."]
], ['omegle-alternative','talk-to-strangers','group-chat','chat-without-login']);
seoEnrich('/chat-without-login/', [
 "No login also means no password to leak, no email for spam and no profile that follows you around. Your chat name, avatar and Karma exist for the visit, and private chat messages are relayed live instead of being stored on the server.",
 "This is useful on a shared or borrowed device too: close the tab and the visit is over. The trade-off is honest \u2014 without an account, friends and inbox chats cannot follow you to another device, because there is nothing identifying you to restore."
], [
 ["Do I need an app to chat without login?", "No. Talk-to-someone runs in your phone or computer browser; nothing needs installing."],
 ["Will my chat name be saved?", "Your name is for the visit only. Pick a new one whenever you return."]
], ['anonymous-chat','random-chat','india-chat','privacy']);
seoEnrich('/india-chat/', [
 "India chat is built for how people here actually talk: choose India as country, Hindi or another Indian language, and interests like cricket, Bollywood, study or gaming. Voice messages help when typing is slow, and the translate button helps when your partner writes in a different language.",
 "Conversations can stay light \u2014 exam stress, a match, a film, your city \u2014 without sharing personal details. Group rooms such as Cricket, Study and Movies are a friendly way to meet several Indian strangers at once before trying one-to-one chat."
], [
 ["Can I chat in Hindi with Indian strangers?", "Yes. Set country to India and language to Hindi in the free filters before you start."],
 ["Is India chat free on mobile?", "Yes. It works free in a mobile browser with no login or app download."]
], ['hindi-chat','group-chat','blog/hindi-chat-conversation-guide','chat-with-strangers']);
seoEnrich('/hindi-chat/', [
 "Hindi chat yahan simple hai: language filter me Hindi chuno, apna chat name banao, aur kisi naye dost se baat shuru karo. Hinglish bhi chalega \u2014 bahut log Roman Hindi me hi type karte hain, aur voice message bhej kar bina type kiye baat ho sakti hai.",
 "Agar saamne wala English me likhe, to message ke neeche translate button dabao. Apna asli naam, number ya address kabhi mat batao; koi rude ho to Block ya Report karke Next dabao aur naye stranger se baat karo."
], [
 ["Kya Hindi chat bilkul free hai?", "Haan. Hindi chat, filters aur group rooms free hain, login bhi nahi chahiye."],
 ["Kya main Hinglish me chat kar sakta hoon?", "Haan, Hinglish bilkul chalega. Voice message bhi bhej sakte ho."]
], ['india-chat','blog/hindi-chat-conversation-guide','group-chat','anonymous-chat']);
seoEnrich('/omegle-alternative/', [
 "Omegle closed in November 2023, and many alternatives now charge for the gender and country filters Omegle users expected, or ask for an account before you can talk. Talk-to-someone keeps those filters free and lets you start with only a chat name \u2014 no login, email or phone number.",
 "It is also text-first: you meet in anonymous text chat and only turn cameras on if both people agree, instead of appearing on video immediately. Group rooms, interest matching, voice messages and a clearly labelled AI Friend for quiet moments go beyond the old one-button roulette."
], [
 ["What is the best free Omegle alternative without login?", "Look for free filters, text chat before video, and block/report tools. Talk-to-someone offers all three with no account."],
 ["Do I need a camera like on Omegle?", "No. Text chat is the default; video starts only when both people allow their cameras."]
], ['random-chat','chat-without-login','blog/best-anonymous-chat-sites','text-chat-with-strangers']);
seoEnrich('/talk-to-strangers/', [
 "Talking to strangers is easier when you control the pace. Start with text, share only a chat name, and decide later whether to send a voice message, join a group room or try video. There is no profile to judge and no follower count to impress.",
 "Good conversations usually start small: a shared interest, a question about their city or day, or a friendly joke. If replies turn rude or pushy, you owe nobody an explanation \u2014 Next, Block and Report end it immediately."
], [
 ["How can I talk to strangers safely?", "Use a chat name, never share personal details, and use Block or Report for anyone rude. Adults 18+ only."],
 ["Can I talk to strangers without a camera?", "Yes. Text chat needs no camera, and video is optional for both people."]
], ['chat-with-strangers','anonymous-chat','blog/conversation-starters-with-strangers','safety']);
seoEnrich('/text-chat-with-strangers/', [
 "Text chat suits people who think before they type, are in a quiet place, or simply do not want to be on camera. You still get images, stickers, voice messages, reactions and mini games, so a text conversation does not have to feel plain.",
 "Because messages are not stored, a text chat here is a moment, not a record. That makes it a relaxed way to practise a language, ask for a second opinion, or pass a boring evening with someone new."
], [
 ["Is text chat with strangers free?", "Yes, with free filters and no login, email or phone number."],
 ["Can I send photos in text chat?", "Yes. Images are blurred for the receiver until they tap to reveal them."]
], ['anonymous-chat','talk-to-strangers','chat-without-login','video-chat']);
seoEnrich('/video-chat/', [
 "Video here is consent-first: you first match anonymously in text, and a call starts only when one person invites and the other accepts and allows the camera. Either person can end the video and keep texting, or leave the chat completely.",
 "For the smoothest call, use a modern browser, good light and a stable connection. If video fails on a strict network, text chat, voice messages and group rooms still work \u2014 you never lose the conversation just because a camera would not connect."
], [
 ["Is random video chat free?", "Yes. Matching and peer-to-peer video are free, with no login."],
 ["Is my video recorded?", "No. Video is peer-to-peer between the two browsers and is not recorded by Talk-to-someone."]
], ['random-chat','text-chat-with-strangers','safety','anonymous-chat']);
seoEnrich('/group-chat/', [
 "Group rooms are the low-pressure way in: read the room, react to a message, then join the topic you like. Rooms cover Global, Music, Movies, Gaming, Study, Travel, Cricket, Tech and Books, and you can create your own public room or a private room with an invite code and QR link.",
 "Rooms have the same safety tools as one-to-one chat \u2014 a filter for abusive words, phone numbers, emails and links, plus reporting. Voice rooms inside group chat let members talk by microphone when typing is too slow."
], [
 ["Can I create my own group chat room?", "Yes. Create a public room anyone can join, or a private room shared by invite code or link."],
 ["Do group rooms need login?", "No. Pick a chat name and join free from your browser."]
], ['india-chat','chat-with-strangers','meet-new-people-online','anonymous-chat']);
seoEnrich('/meet-new-people-online/', [
 "Meeting new people online does not need a dating profile or a social media account. A short anonymous conversation, a group room about your hobby, or a shared interest match can be enough to make an evening less lonely \u2014 and you can leave whenever you like.",
 "Start with interests you genuinely enjoy, be curious about the other person, and keep personal details private until trust is earned. Friendly regulars often begin exactly this way: one good random chat at a time."
], [
 ["How can I meet new people online for free?", "Use anonymous one-to-one chat or topic group rooms with free interest filters and no account."],
 ["Is this a dating site?", "No. Talk-to-someone is for friendly conversation with new people, adults 18+."]
], ['chat-with-strangers','group-chat','india-chat','blog/meet-people-without-account']);
seoEnrich('/blog/what-is-anonymous-chat/', [], [
 ["Is anonymous chat the same as random chat?", "Random chat describes how you are matched; anonymous chat describes that you do not reveal your identity. Talk-to-someone is both."],
 ["Do anonymous chat sites store messages?", "Good ones should not need to. Here messages are relayed live and not stored on the server."]
], ['random-chat','safety']);
seoEnrich('/blog/chat-with-strangers-safely/', [], [
 ["What should I never share with a stranger online?", "Your real name, address, phone number, passwords, school or workplace, and financial details."],
 ["What if a stranger asks for personal photos?", "Refuse, then Block or Report them and tap Next. You never owe anyone a photo."]
], ['safety','privacy']);
seoEnrich('/blog/best-anonymous-chat-sites/', [], [
 ["Which anonymous chat sites have free gender filters?", "Many charge for filters. Talk-to-someone keeps gender, country, language and interest filters free with no account."],
 ["What matters most when choosing a chat site?", "Free filters, text before video, working block/report tools, no stored messages and honest labelling of bots."]
], ['omegle-alternative','anonymous-chat']);
seoEnrich('/blog/conversation-starters-with-strangers/', [], [
 ["What is a good first message to a stranger?", "A short question about a shared interest works better than a plain hello."],
 ["How do I keep a stranger chat going?", "Ask follow-up questions, share a little about your day, and react to what they say."]
], ['chat-with-strangers','talk-to-strangers']);
if(SEO_PAGES['/hindi-chat/']) SEO_PAGES['/hindi-chat/'].title = 'Hindi Chat Online Free \u2013 Talk in Hindi | Talk-to-someone';
if(SEO_PAGES['/random-chat/']) SEO_PAGES['/random-chat/'].title = 'Random Chat Online Free \u2013 Instant Matching | Talk-to-someone';


// Two helpful guides added 12 Dec 2026 (deep-research content gaps).
SEO_PAGES["/blog/interest-based-chat-guide/"]={"title": "Interest-Based Chat: Meet Strangers Who Like What You Like", "desc": "How interest-based matching works in anonymous chat, which interests to pick, and how shared topics make stranger conversations last longer.", "h1": "Interest-Based Chat: Meet Strangers Who Like What You Like", "intro": ["Pure random matching can feel like a lottery: one stranger loves cricket, the next only wants to talk about exams, and half the chats end after hello. Interest-based chat fixes the first minute. When you pick topics such as music, movies, gaming, study, travel, cricket, tech, books, anime, Bollywood, fitness or food, the matching system prefers a waiting stranger who picked some of the same things.", "That shared topic is a ready-made opening line. Instead of asking a stranger to invent a conversation from nothing, you can ask which team they support, what they are studying, or which film they watched last. Conversations that start with a real question last longer than conversations that start with a plain greeting."], "how": ["Tap Start Random Chat and invent a chat name.", "Pick two or three interests you genuinely enjoy, plus optional country and language.", "You are matched preferring shared interests; open with a question about the topic you share."], "fh": "Choosing interests that actually help", "fp": ["Pick interests you can talk about for five minutes, not every chip on the screen. Two or three honest topics give the matcher a clear signal and give you something real to say. If you are learning a language, add that language filter too; practising Hindi, English or Hinglish with a patient stranger is one of the friendliest uses of anonymous chat.", "Interests are a preference, not a promise. If nobody with your topics is online, filters relax after about ten seconds so you still meet someone instead of waiting forever. Group rooms are the other half of interest chat: the Cricket, Study, Music, Movies, Gaming, Travel, Tech and Books rooms collect people around one topic, so even a quiet one-to-one queue has somewhere lively to go.", "Keep the usual safety habits whatever the topic: use a chat name, never share your real name, number, address or passwords, and use Next, Block or Report the moment a chat turns rude. Shared interests make strangers friendlier; they do not make personal details safe to share."], "faq": [["Does interest matching cost anything?", "No. Interest, gender, country and language filters are free and need no account."], ["What if nobody shares my interests?", "After about ten seconds you are connected with anyone waiting, or you can join a topic group room."], ["Which interests should I pick?", "Pick two or three topics you can happily discuss, such as cricket, music, study or gaming."]], "rel": ["chat-with-strangers", "group-chat", "meet-new-people-online", "blog/conversation-starters-with-strangers"], "crumb": "Interest-Based Chat Guide", "blog": true};
SEO_LABELS["blog/interest-based-chat-guide"]="Interest-Based Chat Guide";
SEO_PAGES['/blog/'].rel.push("blog/interest-based-chat-guide");
SEO_PAGES["/blog/voice-chat-with-strangers/"]={"title": "Voice Chat With Strangers: Talk Without Typing or Camera", "desc": "How voice messages and voice rooms work in anonymous chat, when voice beats text, and how to stay safe talking to strangers by voice.", "h1": "Voice Chat With Strangers: Talk Without Typing or Camera", "intro": ["Typing is slow, and a camera can feel like too much. Voice sits in between: you hear a real person, laugh at the right moment and explain things in seconds, while your face and identity stay private. In anonymous chat you can send short voice messages in a one-to-one conversation, or join a voice room inside a group chat and talk with several people at once.", "Voice is especially helpful in India, where many people speak Hindi or Hinglish more comfortably than they type it. A ten-second voice note can carry tone, humour and warmth that a typed line loses, and it is a kind way to practise a language with a stranger who shares it."], "how": ["Start a random chat or join a group room with a chat name.", "Tap the microphone button, record up to 30 seconds, and send the voice message.", "In a group room, tap Join Voice Room and allow the microphone to talk live."], "fh": "Staying safe while talking by voice", "fp": ["Your voice can reveal clues typed text does not, such as your approximate age or region, so keep the same boundaries: no real name, address, school or workplace, phone number or passwords, whoever asks and however friendly they sound. If a voice chat turns rude or pushy, end it with Next, Block or Report; you never owe a stranger an explanation.", "Start with text, move to voice messages when the chat feels friendly, and treat live voice rooms like a public place: assume anyone in the room can hear you, because they can. Video is a separate step that only starts when both people agree and allow their cameras, so choosing voice never switches your camera on.", "For clear sound, use earphones, sit somewhere quiet and keep voice notes short. If a browser cannot record, text chat, stickers, images and translation still work, so the conversation never depends on one feature."], "faq": [["Can I voice chat with strangers for free?", "Yes. Voice messages and group voice rooms are free, with no login or app download."], ["Does voice chat turn my camera on?", "No. Voice uses only the microphone you allow; video needs separate agreement from both people."], ["Is voice chat anonymous?", "You use a chat name and no account, but your voice itself can hint at age or region, so keep personal details private."]], "rel": ["text-chat-with-strangers", "group-chat", "hindi-chat", "safety"], "crumb": "Voice Chat With Strangers", "blog": true};
SEO_LABELS["blog/voice-chat-with-strangers"]="Voice Chat With Strangers";
SEO_PAGES['/blog/'].rel.push("blog/voice-chat-with-strangers");


// SEO_ROUND3 12 Dec 2026: shorter click-focused titles, links to new guides.
const SEO_TITLES={'/chat-with-strangers/':'Chat With Strangers Online Free | Talk-to-someone','/india-chat/':'Anonymous Chat India Free | Talk-to-someone','/omegle-alternative/':'Free Omegle Alternative, No Login | Talk-to-someone','/talk-to-strangers/':'Talk to Strangers Online Free | Talk-to-someone','/anonymous-chat/':'Free Anonymous Chat, No Registration | Talk-to-someone','/text-chat-with-strangers/':'Text Chat With Strangers Free | Talk-to-someone','/meet-new-people-online/':'Meet New People Online Free | Talk-to-someone'};
Object.keys(SEO_TITLES).forEach(k=>{if(SEO_PAGES[k])SEO_PAGES[k].title=SEO_TITLES[k];});
[['/chat-with-strangers/','blog/interest-based-chat-guide'],['/group-chat/','blog/voice-chat-with-strangers'],['/hindi-chat/','blog/voice-chat-with-strangers'],['/meet-new-people-online/','blog/interest-based-chat-guide'],['/anonymous-chat/','blog/interest-based-chat-guide']].forEach(function(x){const pg=SEO_PAGES[x[0]];if(pg&&!pg.rel.includes(x[1]))pg.rel.push(x[1]);});
seoEnrich('/ai-friend/',[
 "The AI Friend exists for the honest quiet moments: late at night or in a new site's early days, a real stranger may not be waiting. Instead of a dead searching screen, Milo, Aisha, Priya and Sara \u2014 clearly labelled AI characters, never pretending to be real people \u2014 can chat, play word games, share a joke or help you practise Hindi or English until someone real arrives.",
 "It is a friendly companion, not a romantic partner, and it will say so. When a stranger connects, the real conversation always comes first; the AI simply makes sure nobody stares at an empty screen for sixty seconds with nothing to do."
],[
 ["Is the AI Friend a real person?","No. Milo, Aisha, Priya and Sara are clearly labelled AI characters (bots), not real people."],
 ["When does the AI Friend appear?","You can open it anytime, and it auto-connects if no stranger is active for 60 seconds."]
],['blog/conversation-starters-with-strangers','anonymous-chat']);
seoEnrich('/safety/',[
 "Safety here is built from simple, visible tools rather than promises: a chat name instead of your identity, a filter that masks abusive words, phone numbers, emails and links, image blur until you choose to reveal, and Next, Block and Report always within reach. Three reports or repeated abusive messages remove a person from the session.",
 "The strongest protection is still your own boundary. Never share your real name, address, phone number, passwords, school or workplace, or money details with a stranger, however friendly they seem. Anyone asking for personal photos, secrecy or payment is a red flag \u2014 leave and report."
],[
 ["What happens when I report someone?","The report is recorded against that session; repeated reports remove the person from chatting."],
 ["Can strangers see my location or number?","No. They see only your chat name and avatar, unless you type personal details yourself \u2014 please do not."]
],['blog/chat-with-strangers-safely','privacy','anonymous-chat']);



// QUERY_TARGET 12 Dec 2026: Search Console showed real query "talk to random
// people" (1 impression). /talk-to-strangers/ is the best-matching page, so it
// now answers that intent directly. Variants used naturally, no stuffing;
// /random-chat/ and /chat-with-strangers/ keep their own intents.
(function(){
  const pg = SEO_PAGES['/talk-to-strangers/']; if(!pg) return;
  pg.title = 'Talk to Random People Online Free \u2013 No Login | Talk-to-someone';
  pg.desc = 'Talk to random people online for free. Chat with random people one-to-one by text, no camera, login or registration. Free filters, instant matching. Adults 18+.';
  pg.h1 = 'Talk to Random People Online';
  pg.crumb = 'Talk to Random People Online';
  SEO_LABELS['talk-to-strangers'] = 'Talk to Random People Online';
  pg.intro = [
    'Want to talk to random people online without signing up for anything? Talk-to-someone pairs you one-to-one with a random person who is online right now. Pick a temporary chat name, tap start, and you are in a private text conversation in seconds \u2014 no login, email, phone number or camera needed.',
    'Chatting with random people is the simplest way to meet someone new: one chat might be about cricket or a film, the next about travel, study or learning Hindi. Free filters for gender, country, language and interests help you meet the kind of person you prefer, and Next instantly connects you to someone else whenever a conversation is not for you.'
  ].concat(pg.intro.slice(1));
  pg.fp = (pg.fp||[]).concat([
    'A random people chat here is text-first and anonymous. You share only a chat name, messages are relayed live and not stored, and voice messages, images or video happen only if both people want them. If nobody is waiting, group rooms and the clearly labelled AI Friend mean you never stare at an empty screen.'
  ]);
  pg.faq = (pg.faq||[]).concat([
    ['How can I talk to random people online for free?', 'Open the homepage, tap Start Random Chat, choose a chat name and optional free filters. You are matched one-to-one with a random person who is online, with no account or payment.'],
    ['Can I chat with random people without a camera?', 'Yes. Random people chat starts as anonymous text. Video only starts if both people agree and allow their cameras.'],
    ['Is talking to random people online safe?', 'No site can guarantee safety, so use a chat name, never share your real name, address, phone number or passwords, and use Next, Block or Report for anyone rude. Adults 18+ only.']
  ]);
  ['random-chat','meet-new-people-online'].forEach(r=>{ if(!pg.rel.includes(r)) pg.rel.push(r); });
  // Descriptive internal links into this page from related pages.
  ['/random-chat/','/chat-with-strangers/','/meet-new-people-online/','/blog/meet-people-without-account/','/blog/conversation-starters-with-strangers/','/anonymous-chat/'].forEach(function(path){
    const q = SEO_PAGES[path]; if(q && q.rel && !q.rel.includes('talk-to-strangers')) q.rel.push('talk-to-strangers');
  });
})();

function seoPage(path,p){
  const url='https://talk-to-someone.onrender.com'+path;
  const rel=p.rel.map(r=>'<li><a href="/'+r+'/">'+seoEsc(SEO_LABELS[r]||r)+'</a></li>').join('');
  const intro=p.intro.map(t=>'<p>'+seoEsc(t)+'</p>').join('');
  const how=p.how&&p.how.length?'<h2>How it works</h2><ol>'+p.how.map(t=>'<li>'+seoEsc(t)+'</li>').join('')+'</ol>':'';
  const fp=(p.fp||[]).map(t=>'<p>'+seoEsc(t)+'</p>').join('');
  const table=p.table?'<div style="overflow-x:auto"><table><thead><tr>'+p.table.head.map(h=>'<th>'+seoEsc(h)+'</th>').join('')+'</tr></thead><tbody>'+p.table.rows.map(r=>'<tr>'+r.map(c=>'<td>'+seoEsc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'';
  const faq=p.faq&&p.faq.length?'<h2>Frequently asked questions</h2>'+p.faq.map(q=>'<h3>'+seoEsc(q[0])+'</h3><p>'+seoEsc(q[1])+'</p>').join(''):'';
  const crumbs=[{"@type":"ListItem","position":1,"name":"Home","item":"https://talk-to-someone.onrender.com/"}];
  if(path.startsWith('/blog/')&&path!=='/blog/')crumbs.push({"@type":"ListItem","position":2,"name":"Blog","item":"https://talk-to-someone.onrender.com/blog/"});
  crumbs.push({"@type":"ListItem","position":crumbs.length+1,"name":p.crumb,"item":url});
  const pageType=p.blog?'Article':'WebPage'; const graph=[{"@type":"BreadcrumbList","itemListElement":crumbs},{"@type":pageType,"@id":url+'#webpage',"url":url,"name":p.title,"headline":p.h1,"description":p.desc,"inLanguage":path==='/hindi-chat/'?'hi':'en',"dateModified":"2026-12-12","author":{"@type":"Organization","name":"Talk-to-someone","url":"https://talk-to-someone.onrender.com/"},"mainEntityOfPage":url,"isPartOf":{"@type":"WebSite","name":"Talk-to-someone","url":"https://talk-to-someone.onrender.com/"},"publisher":{"@type":"Organization","name":"Talk-to-someone","url":"https://talk-to-someone.onrender.com/"}}]; if(p.faq&&p.faq.length)graph.push({"@type":"FAQPage","mainEntity":p.faq.map(q=>({"@type":"Question","name":q[0],"acceptedAnswer":{"@type":"Answer","text":q[1]}}))}); const ld=JSON.stringify({"@context":"https://schema.org","@graph":graph});
  return '<!doctype html><html lang="'+(path==='/hindi-chat/'?'hi':'en')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
  +'<title>'+seoEsc(p.title)+'</title><meta name="description" content="'+seoEsc(p.desc)+'">'
  +'<meta name="robots" content="index, follow"><link rel="canonical" href="'+url+'">'
  +'<meta property="og:type" content="website"><meta property="og:title" content="'+seoEsc(p.title)+'"><meta property="og:description" content="'+seoEsc(p.desc)+'"><meta property="og:url" content="'+url+'"><meta property="og:site_name" content="Talk-to-someone"><meta property="og:image" content="https://talk-to-someone.onrender.com/og-image.svg"><meta property="og:image:alt" content="Talk-to-someone free anonymous chat">'
  +'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://talk-to-someone.onrender.com/og-image.svg"><meta name="twitter:title" content="'+seoEsc(p.title)+'"><meta name="twitter:description" content="'+seoEsc(p.desc)+'">'
  +'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4955491745019521" crossorigin="anonymous"></script><link rel="icon" type="image/svg+xml" href="/icon.svg"><script type="application/ld+json">'+ld+'</script>'
  +'<style>body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#3D4BFF;color:#fff;line-height:1.65}header{background:#D9342E;padding:18px 20px}header a{color:#fff;font-weight:800;text-decoration:none;font-size:20px}main{max-width:820px;margin:0 auto;padding:28px 20px 48px}h1{font-size:clamp(30px,6vw,48px);line-height:1.12;margin:8px 0 18px}h2{margin-top:34px}h3{margin-bottom:4px}.cta{display:inline-block;background:#14121D;color:#fff;padding:14px 26px;border-radius:999px;font-weight:800;text-decoration:none;margin:18px 0}.card{background:#2A34B8;border-radius:20px;padding:22px;margin-top:28px}a{color:#F0C419}li{margin:6px 0}table{border-collapse:collapse;width:100%;margin:18px 0;background:#2A34B8}th,td{border:1px solid rgba(255,255,255,.35);padding:10px;text-align:left;vertical-align:top}th{background:#14121D}footer{padding:20px;text-align:center;opacity:.9;font-size:14px}</style></head><body>'
  +'<header><a href="/">Talk-to-someone</a></header><main><nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; '+seoEsc(p.crumb)+'</nav>'
  +'<h1>'+seoEsc(p.h1)+'</h1>'+intro+'<a class="cta" href="/">Start chatting free</a>'+how
  +'<h2>'+seoEsc(p.fh)+'</h2>'+fp+table+faq
  +'<div class="card"><h2>Related pages</h2><ul>'+rel+'</ul></div>'
  +'<p>Adults 18+ only. Never share personal information with strangers.</p></main>'
  +'<footer><nav aria-label="Explore"><a href="/anonymous-chat/">Free anonymous chat</a> · <a href="/chat-with-strangers/">Chat with strangers online</a> · <a href="/random-chat/">Random chat</a> · <a href="/chat-without-login/">Chat without login</a> · <a href="/text-chat-with-strangers/">Text chat with strangers</a> · <a href="/talk-to-strangers/">Talk to random people online</a> · <a href="/omegle-alternative/">Omegle alternative</a> · <a href="/india-chat/">India chat</a> · <a href="/hindi-chat/">Hindi chat</a> · <a href="/group-chat/">Group chat rooms</a> · <a href="/video-chat/">Video chat</a> · <a href="/safety/">Safety</a> · <a href="/privacy/">Privacy</a> · <a href="/about/">About</a> · <a href="/contact/">Contact</a> · <a href="/terms/">Terms</a> · <a href="/blog/">Blog</a></nav><p>Talk-to-someone · Free anonymous chat · Adults 18+</p></footer></body></html>';
}

function etagFor(body){return '"'+crypto.createHash('sha1').update(body).digest('hex').slice(0,20)+'"';}
// Rendered/static bodies are cached in memory with a precomputed ETag and a
// precompressed gzip copy, so repeat requests cost no disk read, hashing or
// compression CPU. Content only changes on deploy (new process).
const bodyCache = new Map();
function cachedBody(key, produce) {
  let entry = bodyCache.get(key);
  if (!entry) {
    const body = produce();
    if (body == null) return null;
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
    entry = { buf, etag: etagFor(buf), gz: buf.length > 1024 && !key.endsWith('.jpg') ? zlib.gzipSync(buf, { level: 6 }) : null };
    if (bodyCache.size < 64) bodyCache.set(key, entry);
  }
  return entry;
}
function sendCached(req,res,body,headers,key){
  const entry = key ? cachedBody(key, () => (typeof body === 'function' ? body() : body)) : null;
  const buf = entry ? entry.buf : (Buffer.isBuffer(body) ? body : Buffer.from(body));
  const etag = entry ? entry.etag : etagFor(buf);
  if(req.headers['if-none-match']===etag){res.writeHead(304,{ETag:etag,'Cache-Control':headers['Cache-Control']});res.end();return;}
  const useGz = entry && entry.gz && req.method!=='HEAD' && /\bgzip\b/.test(req.headers['accept-encoding']||'');
  const outHeaders = Object.assign({},headers,{ETag:etag,'Content-Length':useGz?entry.gz.length:buf.length});
  if (useGz) { outHeaders['Content-Encoding']='gzip'; outHeaders['Vary']='Accept-Encoding'; }
  res.writeHead(200,outHeaders);
  res.end(req.method==='HEAD'?undefined:(useGz?entry.gz:buf));
}
const server = http.createServer((req, res) => {
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'POST' && urlPath === '/telegram/webhook') {
    if (!process.env.TELEGRAM_BOT_TOKEN) { res.writeHead(503, {'Content-Type':'application/json'}); res.end('{"ok":false}'); return; }
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (secret && req.headers['x-telegram-bot-api-secret-token'] !== secret) { res.writeHead(401); res.end(); return; }
    let body = '';
    req.on('data', (chunk) => { body += chunk; if (body.length > 65536) req.destroy(); });
    req.on('end', async () => {
      try { await handleTelegramUpdate(JSON.parse(body || '{}')); } catch {}
      res.writeHead(200, {'Content-Type':'application/json'}); res.end('{"ok":true}');
    });
    return;
  }
  if (urlPath === '/api/poll' && (req.method === 'GET' || req.method === 'POST')) {
    const reply = (voted) => { res.writeHead(200, {'Content-Type':'application/json','Cache-Control':'no-store','X-Robots-Tag':'noindex'}); res.end(JSON.stringify({ poll: currentPoll(), voted: Boolean(voted) })); };
    if (req.method === 'GET') { reply(false); return; }
    let body=''; req.on('data',(chunk)=>{body+=chunk;if(body.length>4096)req.destroy();});
    req.on('end',()=>{ let data={}; try{data=JSON.parse(body||'{}')}catch{} currentPoll(); const token=typeof data.token==='string'?data.token.slice(0,80):''; const option=Number(data.option); if(token&&Number.isInteger(option)&&option>=0&&option<=2&&!pollVoters.has(token)){pollVoters.add(token);pollVotes[option]+=1;} reply(token&&pollVoters.has(token)); });
    return;
  }
  if (isRead && urlPath === '/health') {
    const body = JSON.stringify({
      ok: true,
      online: clients.size,
      waiting: queue.length,
      rooms: (() => { const counts = Object.fromEntries(ROOMS.map((r) => [r, 0])); for (const c of clients) if (c.room in counts) counts[c.room] += 1; return counts; })(),
      publicRooms: publicRoomsList(), telegramConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    });
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex',
    });
    res.end(body);
    return;
  }
  if (isRead && urlPath === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
    res.end('User-agent: *\nAllow: /\n\nUser-agent: Googlebot\nAllow: /\n\nSitemap: https://talk-to-someone.onrender.com/sitemap.xml\n');
    return;
  }
  if (isRead && urlPath === '/sitemap.xml') {
    const sitemapHeaders = { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' };
    const urls = ["/", "/anonymous-chat/", "/chat-with-strangers/", "/random-chat/", "/chat-without-login/", "/video-chat/", "/india-chat/", "/hindi-chat/", "/group-chat/", "/ai-friend/", "/blog/", "/blog/what-is-anonymous-chat/", "/blog/chat-with-strangers-safely/", "/blog/meet-people-without-account/", "/blog/protect-privacy-chatting-online/", "/omegle-alternative/", "/talk-to-strangers/", "/blog/best-anonymous-chat-sites/", "/text-chat-with-strangers/", "/meet-new-people-online/", "/safety/", "/privacy/", "/about/", "/contact/", "/terms/", "/blog/conversation-starters-with-strangers/", "/blog/online-chat-etiquette/", "/blog/hindi-chat-conversation-guide/", "/blog/interest-based-chat-guide/", "/blog/voice-chat-with-strangers/"];
    sendCached(req, res, '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => '<url><loc>https://talk-to-someone.onrender.com' + u + '</loc><lastmod>2026-12-12</lastmod></url>').join('\n') + '\n</urlset>\n');
    return;
  }

  if (isRead && urlPath === '/manifest.webmanifest') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'public, max-age=86400', 'X-Robots-Tag': 'noindex' });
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
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' });
    res.end('256f189f783da6ebf092a0e2e4880eaf');
    return;
  }
  if (isRead && urlPath === '/og-image.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#3D4BFF"/><circle cx="1010" cy="90" r="190" fill="#F0C419"/><circle cx="130" cy="560" r="170" fill="#D9342E"/><text x="80" y="245" font-family="Arial,sans-serif" font-size="82" font-weight="800" fill="#fff">Talk to Someone</text><text x="84" y="335" font-family="Arial,sans-serif" font-size="44" fill="#E0E4FF">Free anonymous chat with strangers</text><text x="84" y="410" font-family="Arial,sans-serif" font-size="34" fill="#F0C419">No login · One click · Adults 18+</text></svg>');
    return;
  }
  if (isRead && SEO_PAGES[urlPath]) {
    sendCached(req, res, () => seoPage(urlPath, SEO_PAGES[urlPath]), { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' }, 'seo:' + urlPath);
    return;
  }
  if (isRead && SEO_PAGES[urlPath + '/']) {
    res.writeHead(301, { Location: urlPath + '/' });
    res.end();
    return;
  }
  if (isRead && urlPath === '/index.html') {
    const qs = (req.url || '').includes('?') ? '?' + req.url.split('?').slice(1).join('?') : '';
    res.writeHead(301, { Location: '/' + qs });
    res.end();
    return;
  }
  const staticFiles = {
    '/': ['index.html', 'text/html; charset=utf-8'],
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
    const cache = urlPath === '/icon.svg' ? 'public, max-age=86400' : urlPath === '/ads.txt' ? 'public, max-age=3600' : 'no-cache';
    if (bodyCache.has('static:' + urlPath)) {
      sendCached(req, res, null, { 'Content-Type': entry[1], 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' }, 'static:' + urlPath);
      return;
    }
    fs.readFile(path.join(__dirname, entry[0]), (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found\n');
        return;
      }
      sendCached(req, res, data, { 'Content-Type': entry[1], 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' }, 'static:' + urlPath);
    });
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, follow', 'X-Content-Type-Options': 'nosniff' });
  res.end(req.method === 'HEAD' ? undefined : '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>Page Not Found | Talk-to-someone</title></head><body style="font-family:system-ui;background:#3D4BFF;color:#fff;padding:40px"><h1>Page not found</h1><p>This page does not exist.</p><p><a style="color:#F0C419" href="/">Start free anonymous chat</a> · <a style="color:#F0C419" href="/blog/">Read the blog</a></p></body></html>');
});

const wss = new WebSocketServer({ server, maxPayload: 600000 });

wss.on('connection', (ws) => {
  if (clients.size >= MAX_CLIENTS) { try { ws.close(1013, 'Server busy, try again shortly'); } catch {} return; }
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
    voiceRoom: false,
    lastFriendAt: 0,
    lastPartnerId: null,
    reconnectFrom: null,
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
    if (data.length > 8192 && !['image', 'voice', 'rtc_offer', 'rtc_answer', 'rtc_ice', 'voice_room'].includes(msg.type)) return;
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
      case 'feed_comment': handleFeedComment(client, msg); break;
      case 'reaction': handleReaction(client, msg); break;
      case 'game': handleGame(client, msg); break;
      case 'reconnect': handleReconnect(client, msg); break;
      case 'room_poll': handleRoomPoll(client, msg); break;
      case 'feed_list': send(client, { type: 'feed_list', confessions, scrollx: scrollxPosts }); break;
      case 'friend': handleFriend(client, msg); break;
      case 'poll_get':
      case 'poll_vote': handlePoll(client, msg); break;
      case 'voice_room': handleVoiceRoom(client, msg); break;
      case 'next':
      case 'stop':
      case 'block':
      case 'report':
        handleLeave(client, msg.type, msg.reason);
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
  setupTelegramWebhook();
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
