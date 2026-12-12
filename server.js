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


// ---- PHASE 2 SEO (12 Dec 2026): trust, keywords, new pages, languages ----
// Top-15 keyword clustering (one primary page per intent, no stuffing):
// 1,2,3,5,6,10,11,13 -> /chat-without-login/ ; 4 -> /anonymous-chat/ ;
// 7 -> /video-chat/ ; 8 -> /text-chat-with-strangers/ ;
// 9 -> /omegle-alternative/ ; 12 -> /group-chat/ ; 14 -> /india-chat/ ;
// 15 -> /talk-to-strangers/ . Homepage only supports with anchors.
const SEO_LANG_ALT = [['en','https://talk-to-someone.onrender.com/'],['hi','https://talk-to-someone.onrender.com/hi/'],['es','https://talk-to-someone.onrender.com/es/'],['pt','https://talk-to-someone.onrender.com/pt/'],['x-default','https://talk-to-someone.onrender.com/']];
function seoSet(path, obj){ if(SEO_PAGES[path]) Object.assign(SEO_PAGES[path], obj); }
function seoAdd(path, obj, label){ SEO_PAGES[path] = obj; if(label) SEO_LABELS[path.replace(/^\//,'').replace(/\/$/,'')] = label; }

// Keyword-primary titles/H1s/descriptions (all titles <=60, descs <=160).
seoSet('/chat-without-login/', {
  title: "Random Chat Without Login or Registration | Talk-to-someone",
  desc: "Random chat without login, registration, phone number or email. One click, no app to download: pick a chat name and talk to strangers without signup. 18+.",
  h1: "Random Chat Without Login", crumb: "Random Chat Without Login",
  intro: [
    "This is random chat without login and without registration: there is no account to create, no password to remember and no profile to fill in. You pick a temporary chat name, choose free filters if you want them, and one click pairs you with a stranger who is online now.",
    "It is also random chat without a phone number and without an email address, so there is no verification code, no inbox spam and nothing to leak. And because everything runs in your browser, it is random chat without downloading an app \u2014 on a phone, tablet or computer, you simply open the page and start."
  ],
  faq: [
    ["Can I really chat without login or registration?", "Yes. Random chat without login or registration is the whole design: choose a chat name and you are matched one-to-one with a stranger."],
    ["Do I need a phone number to chat?", "No. This is random chat without a phone number \u2014 no number, OTP or verification is asked for at any point."],
    ["Do I need an email address?", "No. Random chat without email means no signup form and no confirmation link; your chat name lasts only for the visit."],
    ["Can I talk to strangers without signup?", "Yes. Talk to strangers without signup by tapping Start Random Chat, inventing a name and picking optional free filters."],
    ["Is it one click random chat?", "Almost: one click to start, a chat name, and you are in the queue. Filters for gender, country, language and interests are optional and free."],
    ["Do I have to download an app?", "No. It is random chat without downloading an app \u2014 it works in a mobile or desktop browser with nothing to install."],
    ["Is anonymous chat without an account really anonymous?", "You share only a temporary chat name, messages are relayed live and not stored, and closing the tab ends the visit. Never type personal details into a chat."]
  ]
});
SEO_LABELS['chat-without-login'] = "Random Chat Without Login";
seoSet('/anonymous-chat/', {
  title: "Free Anonymous Chat Without Login | Talk-to-someone",
  desc: "Free anonymous chat without login: one click to a one-to-one stranger chat. No account, email or phone number, free filters, messages not stored. Adults 18+.",
  h1: "Free Anonymous Chat Without Login", crumb: "Free Anonymous Chat Without Login"
});
SEO_LABELS['anonymous-chat'] = "Free Anonymous Chat Without Login";
seoSet('/video-chat/', {
  title: "Free Random Video Chat Without Login | Talk-to-someone",
  desc: "Free random video chat without login: meet in anonymous text first, then video only if both agree. No account, email or phone number. Adults 18+.",
  h1: "Free Random Video Chat Without Login", crumb: "Free Random Video Chat Without Login"
});
SEO_LABELS['video-chat'] = "Free Random Video Chat Without Login";
seoSet('/text-chat-with-strangers/', {
  title: "Random Text Chat Without Registration | Talk-to-someone",
  desc: "Random text chat without registration: anonymous one-to-one conversations with strangers, no camera and no account. Free filters, instant matching. 18+.",
  h1: "Random Text Chat With Strangers", crumb: "Random Text Chat With Strangers"
});
SEO_LABELS['text-chat-with-strangers'] = "Random Text Chat Without Registration";
seoSet('/omegle-alternative/', {
  title: "Omegle Alternative Without Login, Free | Talk-to-someone",
  desc: "A free Omegle alternative without login: anonymous text chat first, optional video, free gender/country filters and group rooms. No account needed. 18+.",
  h1: "Free Omegle Alternative Without Login", crumb: "Omegle Alternative Without Login"
});
SEO_LABELS['omegle-alternative'] = "Omegle Alternative Without Login";
seoSet('/group-chat/', {
  title: "Free Group Chat Without Registration | Talk-to-someone",
  desc: "Free group chat without registration: join topic rooms for music, movies, gaming, study, travel and cricket, or create your own room. No login. 18+.",
  h1: "Free Group Chat Without Registration", crumb: "Free Group Chat Without Registration"
});
SEO_LABELS['group-chat'] = "Free Group Chat Without Registration";
seoSet('/india-chat/', {
  title: "Random Chat Website India, Free | Talk-to-someone",
  desc: "A free random chat website for India: chat with Indian strangers in Hindi, Hinglish or English, no login or app download. Free filters, mobile friendly. 18+.",
  h1: "Random Chat Website for India", crumb: "Random Chat Website India"
});
SEO_LABELS['india-chat'] = "Random Chat Website India";
seoSet('/talk-to-strangers/', {
  title: "Talk to Random People Online Free | Talk-to-someone",
  desc: "Talk to random people online free: anonymous one-to-one text chat with no camera, login or registration. Free filters and instant matching. Adults 18+."
});

// Shorten long titles / fix descriptions (audit P1/P2).
seoSet('/safety/', { title: "Anonymous Chat Safety Tips | Talk-to-someone" });
seoSet('/privacy/', { title: "Privacy Policy, No Account Needed | Talk-to-someone",
  desc: "Talk-to-someone privacy: no login, email or phone number, messages not stored, plus cookies, analytics, local storage and your rights explained. 18+." });
seoSet('/blog/', { desc: "Honest guides to anonymous chat: how it works, staying safe, privacy, conversation starters, Hindi chat tips and choosing a chat site. Adults 18+." });
seoSet('/blog/what-is-anonymous-chat/', { title: "What Is Anonymous Chat? | Talk-to-someone Blog",
  desc: "What anonymous chat is, how random matching works, what stays private, and how to stay safe talking to strangers without an account. Adults 18+." });
seoSet('/blog/chat-with-strangers-safely/', { title: "Chat With Strangers Safely | Talk-to-someone Blog" });
seoSet('/blog/meet-people-without-account/', { title: "Meet People Without an Account | Talk-to-someone",
  desc: "How to meet new people online without creating an account: anonymous chat, group rooms and interest matching, with privacy tips. Adults 18+." });
seoSet('/blog/protect-privacy-chatting-online/', { title: "Protect Your Privacy Chatting Online | Talk-to-someone",
  desc: "Practical privacy tips for chatting online: chat names, what never to share, screenshots, cookies and choosing sites that store no messages. 18+." });
seoSet('/blog/best-anonymous-chat-sites/', { title: "Best Anonymous Chat Sites Compared | Talk-to-someone",
  desc: "An honest comparison of anonymous chat sites: free vs paid filters, login requirements, text-first vs video-first, safety tools and privacy. 18+." });
seoSet('/blog/conversation-starters-with-strangers/', { title: "25 Conversation Starters With Strangers | Talk-to-someone" });
seoSet('/blog/online-chat-etiquette/', { title: "Online Chat Etiquette Guide | Talk-to-someone" });
seoSet('/blog/hindi-chat-conversation-guide/', { title: "Hindi Chat Guide: Hinglish Tips | Talk-to-someone" });
seoSet('/blog/interest-based-chat-guide/', { title: "Interest-Based Chat Guide | Talk-to-someone" });
seoSet('/blog/voice-chat-with-strangers/', { title: "Voice Chat With Strangers Guide | Talk-to-someone" });
// /hindi-chat/ copy is English/Hinglish, so lang=en; real Hindi lives at /hi/.
if(SEO_PAGES['/hindi-chat/']) SEO_PAGES['/hindi-chat/'].lang = 'en';

// FAQs for the two blog posts that had none.
seoEnrich('/blog/meet-people-without-account/', [], [
  ["Can I meet people online without an account?", "Yes. Anonymous one-to-one chat and group rooms here need only a temporary chat name \u2014 no email, phone number or profile."],
  ["Is meeting people without an account safe?", "It can be, if you keep personal details private, use Block and Report, and never move to another app or send money when asked."]
], ['meet-new-people-online','chat-without-login']);
seoEnrich('/blog/protect-privacy-chatting-online/', [], [
  ["What is the biggest privacy risk in stranger chat?", "Sharing identifying details yourself \u2014 real name, address, phone number, school or workplace. A chat name protects you only if you keep it that way."],
  ["Are chat messages stored here?", "No. Private messages are relayed live and are not stored on the server, so there is no chat history to leak or recover."]
], ['privacy','safety']);

// ---- Trust expansion: privacy / safety / contact / terms ----
// No operator email is published yet, so none is invented here; contact stays
// in-app Report + the public GitHub issue tracker, with the gap stated openly.
seoEnrich('/privacy/', [
  "Effective date: 12 December 2026. This page explains what data Talk-to-someone does and does not handle. The short version: no account, no email, no phone number, and private chat messages are relayed live and not stored on the server.",
  "Analytics and tag management: the homepage and these guide pages load Google Tag Manager (container GTM-PD57N8JW), which may load Google analytics and advertising tags. Those tags can set cookies and collect usage data such as pages visited, device and browser type, and approximate location derived from your IP address, under Google policies. You can block or delete cookies in your browser settings, and opt out of personalised advertising in Google Ads Settings.",
  "Advertising cookies: third-party vendors, including Google AdSense, use cookies to serve ads based on prior visits to this and other websites. Google advertising cookies enable Google and its partners to serve ads based on those visits. Where consent is required (for example in the EEA/UK), ad personalisation depends on the consent choices presented by Google and your browser; you can also control cookies directly in your browser.",
  "IP addresses and hosting logs: like almost every website, our hosting provider (Render) automatically receives technical log data when your browser connects, which can include your IP address, request time, page requested and browser user-agent. This is used for security, abuse prevention and keeping the service running. Your IP address is not shown to other chat users.",
  "Local storage on your device: the chat app saves three small values in your browser localStorage \u2014 ttsStreak and ttsLastDay (your daily visit streak) and ttsPollToken (a random token so a daily poll vote counts once). They contain no name, email or chat content, stay on your device, and you can delete them anytime by clearing site data in your browser.",
  "Telegram bot: if you use the optional Telegram bot, Telegram sends the bot your Telegram chat ID and the messages you send it so it can relay them to your matched stranger and confirm you are 18+. Bot messages are relayed live like web chats and are not stored by Talk-to-someone; Telegram handles your account data under its own privacy policy.",
  "Your rights and grievances: because there is no account and messages are not stored, there is usually no personal profile for us to access, correct or delete \u2014 closing the tab and clearing site data removes what is on your device. For privacy questions or grievances (including under India IT Rules), contact us through the public GitHub issue tracker linked on the contact page. Please never post personal information in a public issue; a dedicated private contact email is not published yet, and that gap is noted honestly rather than hidden. If a child is in danger, contact local emergency services first."
], [
  ["Does Talk-to-someone use cookies and analytics?", "Yes. Google Tag Manager, analytics and AdSense may set cookies; the app itself stores only a visit streak and poll token in localStorage. You can control cookies in your browser."],
  ["Can other users see my IP address?", "No. Your IP address is visible to the hosting infrastructure for security and logs, but it is never shown to strangers you chat with."]
], ['community-guidelines','contact','terms']);
seoEnrich('/safety/', [
  "Age rule and reporting: Talk-to-someone is strictly for adults aged 18 and over, on the website and the Telegram bot. Age is self-confirmed, so if someone tells you they are under 18, or you believe they are a minor, stop the conversation immediately, do not ask for photos or personal details, and use Block and Report. Adults must never seek sexual conversation with minors \u2014 that is prohibited, ends access, and is reported where the law requires.",
  "Child safety and illegal content: if you encounter child sexual abuse material (CSAM) or a child being groomed or exploited, do not download, save, screenshot or forward it. Leave the chat, use Report, and report it to your local police or emergency number (112 in India), to India National Cyber Crime Reporting Portal at cybercrime.gov.in, or to the NCMEC CyberTipline at report.cybertip.org. In an emergency or immediate danger, always contact local emergency services first.",
  "How reporting works: Report ends the chat, stops that session rematching with you, and records a report count against the session; three reports or repeated abusive messages remove a person from chatting. Because private messages are not stored, reports act on the live session \u2014 we cannot retrieve or review a past private conversation, so reporting during the chat matters."
], [
  ["What should I do if someone says they are under 18?", "End the chat at once, do not share or request photos or details, and tap Block and Report. This service is adults 18+ only."],
  ["Where do I report child exploitation or CSAM?", "Do not download or forward it. Report in the chat, then contact local police/emergency (112 in India), cybercrime.gov.in, or report.cybertip.org."]
], ['community-guidelines','contact','terms']);
seoEnrich('/contact/', [
  "Honest contact limits: Talk-to-someone does not publish a contact email address yet, so the routes that exist today are the in-app Report button during a chat (fastest for abuse) and the public GitHub issue tracker for bugs, feedback, privacy questions and grievances. GitHub issues are public, so never include personal information, private conversations, passwords or another person identity in an issue. Adding a private contact email is a known gap we intend to close.",
  "Child safety and emergencies: if a child is in immediate danger, call your local emergency number (112 in India) first. To report child exploitation or CSAM, do not download or forward the material; report the user in the chat and contact local police, India cybercrime.gov.in portal, or the NCMEC CyberTipline at report.cybertip.org. For abuse inside a live chat, Block and Report work immediately without waiting for a reply."
], [
  ["Is there a contact email address?", "Not yet \u2014 no email is published today. Use in-app Report for abuse and the public GitHub issue tracker for everything else, without posting personal details."],
  ["How do I report a user quickly?", "Tap Report inside the chat. It ends the conversation, prevents rematching in your session, and repeated reports remove the person from chatting."]
], ['community-guidelines','safety','privacy']);
seoEnrich('/terms/', [
  "Age and conduct: by using Talk-to-someone you confirm you are 18 or older; under-18s must not use the website or Telegram bot. The community guidelines page forms part of these terms. Sexual content involving minors, grooming, non-consensual intimate images, harassment, threats, hate, scams, spam, impersonation, doxxing and illegal activity are prohibited and may lead to filtering, session removal and reporting to authorities where required by law.",
  "Enforcement and appeals: automated filters mask abusive words, phone numbers, emails and links; reports and repeated abuse can remove a session from chatting. Because there are no accounts, enforcement acts on live sessions rather than profiles. If you believe a removal was a mistake, you may raise it through the public GitHub issue tracker without posting personal information. The service is provided as available, without guarantees of matching, availability or other users behaviour."
], [
  ["What rules must I follow?", "Be 18+, be respectful, never share personal details, and follow the community guidelines. Abuse, scams and any content involving minors are prohibited."],
  ["Can I appeal being removed?", "Yes, via the public GitHub issue tracker \u2014 describe what happened without posting personal information or private conversations."]
], ['community-guidelines','safety','privacy']);

// ---- New page: community guidelines ----
seoAdd('/community-guidelines/', {
  title: "Community Guidelines | Talk-to-someone",
  desc: "Talk-to-someone community guidelines: adults 18+ only, respect, consent, no harassment, scams or content involving minors, and how reporting works.",
  h1: "Community Guidelines", crumb: "Community Guidelines",
  intro: [
    "Talk-to-someone is a place for adults to have friendly, anonymous conversations with strangers. These community guidelines keep it that way. They apply to one-to-one chat, group rooms, voice and video, images, confessions, and the Telegram bot, and they form part of the terms of use.",
    "The spirit is simple: talk to people the way you would want to be talked to, respect a no the first time, and leave any conversation that stops feeling good. Nobody owes anyone a reply, a photo, a video call or personal details."
  ],
  how: ["Be 18 or older \u2014 this service is strictly for adults.", "Use a chat name, never your real identity, and keep personal details private.", "Use Next to leave, Block to avoid someone, and Report abuse as it happens."],
  fh: "The rules",
  fp: [
    "1. Adults only. You must be 18+. If someone says or appears to be under 18, end the chat immediately and report them. Any sexual content involving minors, grooming, or requesting photos from a minor is absolutely prohibited, ends access, and is reported to authorities where the law requires.",
    "2. Respect and consent. No harassment, threats, hate speech, stalking, or repeated unwanted contact. Sexual conversation, images or video only with clear consent from another adult, and consent can be withdrawn at any time. Non-consensual intimate images are prohibited.",
    "3. Privacy. Never share or ask for real names, addresses, phone numbers, emails, passwords, school or workplace details, financial information or verification codes \u2014 yours or anyone else. Do not screenshot or record people to embarrass, threaten or expose them.",
    "4. Honesty. No scams, fraud, spam, advertising, impersonation, or pretending to be staff. The AI Friend characters (Milo, Aisha, Priya and Sara) are clearly labelled AI, and humans must not pretend to be them or claim the AI is a real person.",
    "5. Safety first. Do not encourage self-harm, violence or illegal activity. If someone is in immediate danger, urge them to contact local emergency services (112 in India) and report the situation. For child exploitation or CSAM: do not download or forward it; report in the chat and to local police, cybercrime.gov.in, or report.cybertip.org.",
    "Enforcement: an automated filter masks abusive words, phone numbers, emails and links. Block prevents rematching in your session, Report records abuse against a session, and three reports or repeated abusive messages remove a person from chatting. Because private messages are not stored, reporting during the live chat is what makes enforcement possible. Appeals can be raised on the public GitHub issue tracker without posting personal information."
  ],
  faq: [
    ["Who do these guidelines apply to?", "Everyone using Talk-to-someone \u2014 one-to-one chat, group rooms, video, confessions and the Telegram bot. Adults 18+ only."],
    ["What happens if I break the rules?", "Messages may be filtered, and reports or repeated abuse remove your session from chatting. Serious illegal behaviour is reported where required."],
    ["How do I report someone?", "Tap Report inside the chat. It ends the conversation immediately and repeated reports remove the person. For emergencies, contact local emergency services."]
  ],
  rel: ['safety','terms','privacy','contact'], crumb2: true
}, "Community Guidelines");

// ---- New page: bored / late-night / vent ----
seoAdd('/bored-chat/', {
  title: "Bored? Chat With Someone Online Free | Talk-to-someone",
  desc: "Bored, lonely or awake late at night? Chat with someone online free and anonymously, vent to a stranger, or join a topic room. No login. Adults 18+.",
  h1: "Bored? Talk to Someone Online", crumb: "Bored Chat",
  intro: [
    "Boredom hits hardest when everyone you know is busy or asleep. Talk-to-someone pairs you one-to-one with a stranger who is online right now, so a boring evening, a long commute or a sleepless night can turn into a real conversation in seconds \u2014 free, anonymous and without login.",
    "Sometimes you do not need entertainment, you need to vent: say the thing you cannot say to people who know you, to someone who will never meet you. A temporary chat name and messages that are not stored make that easier, as long as you keep identifying details to yourself."
  ],
  how: ["Tap Start Random Chat and pick a chat name.", "Add interests like music, gaming, cricket or study, or keep it fully random.", "Talk, vent or joke around \u2014 tap Next whenever you want someone new."],
  fh: "Late-night chat, venting and passing the time",
  fp: [
    "Late-night chat works because time zones differ: when it is 2 a.m. for you, it is evening somewhere else, and the country and language filters help you find people who are awake. If the queue is quiet, group rooms such as Global, Music and Movies usually have someone around, and the clearly labelled AI Friend (Milo, Aisha, Priya and Sara) keeps you company until a real stranger connects \u2014 it is a bot, never disguised as a person.",
    "Venting to a stranger can genuinely help you feel heard, but it is not therapy and strangers are not counsellors. If you are in crisis or thinking of harming yourself, please contact local emergency services (112 in India), a trusted person, or a helpline in your country such as Tele-MANAS on 14416 in India. You deserve support from people trained to give it.",
    "Good boredom cures here are small: ask what song is stuck in their head, trade unpopular opinions, play a mini game, send a voice message, or join a room about your hobby. Interest matching prefers people who picked the same topics, so bored chat often becomes a conversation you would not have had anywhere else. Adults 18+ only, and Block and Report are always one tap away."
  ],
  faq: [
    ["Can I chat with someone when I am bored, for free?", "Yes. One click pairs you with a stranger online now \u2014 free, anonymous, no login, email or phone number."],
    ["Is late-night chat available?", "Yes, the site is open around the clock. Different time zones mean someone is usually awake; group rooms and the labelled AI Friend cover quiet moments."],
    ["Can I vent anonymously to a stranger?", "Yes. Use a chat name, keep identifying details private, and messages are not stored. For a crisis, contact emergency services or a helpline instead."],
    ["What if nobody is online?", "Join a group room, or talk to the clearly labelled AI Friend until a real person connects. Filters relax after about ten seconds so you are not stuck waiting."]
  ],
  rel: ['talk-to-strangers','group-chat','ai-friend','anonymous-chat']
}, "Bored? Chat With Someone");

// ---- New page: international ----
seoAdd('/international-chat/', {
  title: "International Chat With Strangers Free | Talk-to-someone",
  desc: "International chat with strangers from other countries: free country and language filters, anonymous text first, no login or app download. Adults 18+.",
  h1: "International Chat With Strangers", crumb: "International Chat",
  intro: [
    "International chat is the simplest way to hear how life sounds somewhere else: a student in another time zone, someone practising your language, a fan of the same team on another continent. Talk-to-someone matches you one-to-one with strangers worldwide, free and without login.",
    "Use the free country and language filters to prefer people from a particular place or speaking a particular language, or leave them open and let the world surprise you. Filters are a preference, not a wall: if nobody matching is online within about ten seconds, you are connected with anyone waiting so you never stare at a searching screen."
  ],
  how: ["Tap Start Random Chat and choose a chat name.", "Pick a country and language filter, or leave both open for anyone worldwide.", "Chat by text first; use the translate button on messages, and try voice or video only if you both agree."],
  fh: "Talking across countries and languages",
  fp: [
    "Language practice is one of the best reasons to chat internationally. Tell your partner you are learning, keep sentences short, and use voice messages to hear pronunciation. The built-in translate button helps when a message arrives in a language you do not read, and interest matching \u2014 music, movies, gaming, travel, study, cricket, tech, books \u2014 gives you something in common before you share a language perfectly.",
    "Honest expectations: how many people are online from a specific country depends on the time of day there. Evenings in that country are busiest, and smaller countries may have nobody waiting at quiet hours, which is exactly why filters relax instead of leaving you unmatched. Group rooms, especially Global, are a good international fallback, and the labelled AI Friend covers truly quiet moments.",
    "Crossing cultures works best with curiosity and respect: ask about food, festivals, weather and daily life; avoid stereotypes; and remember norms differ. The same safety rules apply everywhere \u2014 adults 18+ only, never share personal details, money or codes, and use Next, Block or Report the moment a conversation feels wrong."
  ],
  faq: [
    ["Can I chat with strangers from other countries for free?", "Yes. International one-to-one chat is free with no login; country and language filters are free too."],
    ["Can I choose a specific country?", "You can prefer one with the country filter. If nobody from there is online within about ten seconds, matching widens to anyone waiting."],
    ["What if we do not share a language?", "Use the translate button under messages, short sentences and voice messages. Language practice is a popular reason to chat here."],
    ["Do I need an app for international chat?", "No. It runs in your browser on phone or computer, with nothing to download and no account to create."]
  ],
  rel: ['india-chat','hindi-chat','chat-with-strangers','group-chat']
}, "International Chat");

// ---- New language pages (genuine native copy, honest about the app UI) ----
seoAdd('/hi/', {
  lang: 'hi', alt: SEO_LANG_ALT, cta: "\u092e\u0941\u092b\u093c\u094d\u0924 \u091a\u0948\u091f \u0936\u0941\u0930\u0942 \u0915\u0930\u0947\u0902",
  title: "\u0905\u091c\u0928\u092c\u093f\u092f\u094b\u0902 \u0938\u0947 \u092e\u0941\u092b\u093c\u094d\u0924 \u091a\u0948\u091f \u2013 \u092c\u093f\u0928\u093e \u0932\u0949\u0917\u093f\u0928 | Talk-to-someone",
  desc: "\u0905\u091c\u0928\u092c\u093f\u092f\u094b\u0902 \u0938\u0947 \u0939\u093f\u0928\u094d\u0926\u0940 \u092e\u0947\u0902 \u092e\u0941\u092b\u093c\u094d\u0924 \u091a\u0948\u091f \u0915\u0930\u0947\u0902 \u2014 \u092c\u093f\u0928\u093e \u0932\u0949\u0917\u093f\u0928, \u092c\u093f\u0928\u093e \u0928\u0902\u092c\u0930 \u0926\u093f\u090f\u0964 \u090f\u0915 \u0915\u094d\u0932\u093f\u0915 \u092e\u0947\u0902 \u0928\u090f \u0926\u094b\u0938\u094d\u0924 \u0938\u0947 \u092c\u093e\u0924 \u0915\u0930\u0947\u0902\u0964 \u0915\u0947\u0935\u0932 18+ \u0935\u092f\u0938\u094d\u0915\u0964",
  h1: "\u0905\u091c\u0928\u092c\u093f\u092f\u094b\u0902 \u0938\u0947 \u0939\u093f\u0928\u094d\u0926\u0940 \u092e\u0947\u0902 \u091a\u0948\u091f \u0915\u0930\u0947\u0902", crumb: "\u0939\u093f\u0928\u094d\u0926\u0940 \u091a\u0948\u091f",
  intro: [
    "\u092c\u094b\u0930 \u0939\u094b \u0930\u0939\u0947 \u0939\u0948\u0902 \u092f\u093e \u0930\u093e\u0924 \u0915\u094b \u0928\u0940\u0902\u0926 \u0928\u0939\u0940\u0902 \u0906 \u0930\u0939\u0940? Talk-to-someone \u092a\u0930 \u0906\u092a \u090f\u0915 \u0905\u091c\u0928\u092c\u0940 \u0938\u0947 \u0939\u093f\u0928\u094d\u0926\u0940 \u092e\u0947\u0902 \u092c\u093e\u0924 \u0915\u0930 \u0938\u0915\u0924\u0947 \u0939\u0948\u0902 \u2014 \u092c\u093f\u0928\u093e \u0932\u0949\u0917\u093f\u0928, \u092c\u093f\u0928\u093e \u0908\u092e\u0947\u0932, \u092c\u093f\u0928\u093e \u092b\u094b\u0928 \u0928\u0902\u092c\u0930 \u0926\u093f\u090f\u0964 \u092c\u0938 \u090f\u0915 \u091a\u0948\u091f \u0928\u093e\u092e \u091a\u0941\u0928\u0947\u0902, \u092d\u093e\u0937\u093e \u092e\u0947\u0902 Hindi \u091a\u0941\u0928\u0947\u0902, \u0914\u0930 \u090f\u0915 \u0915\u094d\u0932\u093f\u0915 \u092e\u0947\u0902 \u092c\u093e\u0924 \u0936\u0941\u0930\u0942 \u0915\u0930\u0947\u0902\u0964",
    "\u0906\u092a \u0939\u093f\u0928\u094d\u0926\u0940 (\u0926\u0947\u0935\u0928\u093e\u0917\u0930\u0940) \u092e\u0947\u0902 \u0932\u093f\u0916 \u0938\u0915\u0924\u0947 \u0939\u0948\u0902 \u092f\u093e Hinglish \u092e\u0947\u0902 \u2014 \u091c\u0948\u0938\u0947 \u092c\u0939\u0941\u0924 \u0938\u0947 \u0932\u094b\u0917 \u0930\u094b\u091c\u093c \u091f\u093e\u0907\u092a \u0915\u0930\u0924\u0947 \u0939\u0948\u0902\u0964 \u0905\u0917\u0930 \u0938\u093e\u092e\u0928\u0947 \u0935\u093e\u0932\u093e \u0905\u0902\u0917\u094d\u0930\u0947\u091c\u0940 \u092e\u0947\u0902 \u0932\u093f\u0916\u0947, \u0924\u094b \u092e\u0948\u0938\u0947\u091c \u0915\u0947 \u0928\u0940\u091a\u0947 \u0926\u093f\u090f translate \u092c\u091f\u0928 \u0938\u0947 \u0909\u0938\u0947 \u0905\u092a\u0928\u0940 \u092d\u093e\u0937\u093e \u092e\u0947\u0902 \u092a\u0922\u093c \u0938\u0915\u0924\u0947 \u0939\u0948\u0902\u0964"
  ],
  how: ["\u0939\u094b\u092e\u092a\u0947\u091c \u092a\u0930 Start Random Chat \u0926\u092c\u093e\u090f\u0902\u0964", "\u090f\u0915 \u091a\u0948\u091f \u0928\u093e\u092e \u092c\u0928\u093e\u090f\u0902, \u0926\u0947\u0936 \u092e\u0947\u0902 India \u0914\u0930 \u092d\u093e\u0937\u093e \u092e\u0947\u0902 Hindi \u091a\u0941\u0928\u0947\u0902\u0964", "\u0905\u091c\u0928\u092c\u0940 \u0938\u0947 \u092c\u093e\u0924 \u0915\u0930\u0947\u0902; \u092e\u0928 \u0928 \u0932\u0917\u0947 \u0924\u094b Next \u0926\u092c\u093e\u0915\u0930 \u0928\u090f \u0935\u094d\u092f\u0915\u094d\u0924\u093f \u0938\u0947 \u091c\u0941\u0921\u093c\u0947\u0902\u0964"],
  fh: "\u0939\u093f\u0928\u094d\u0926\u0940 \u091a\u0948\u091f \u0915\u0948\u0938\u0947 \u0915\u093e\u092e \u0915\u0930\u0924\u0940 \u0939\u0948",
  fp: [
    "\u092f\u0939\u093e\u0901 \u092c\u093e\u0924\u091a\u0940\u0924 \u091f\u0947\u0915\u094d\u0938\u094d\u091f \u0938\u0947 \u0936\u0941\u0930\u0942 \u0939\u094b\u0924\u0940 \u0939\u0948, \u0907\u0938\u0932\u093f\u090f \u0915\u0948\u092e\u0930\u093e \u0926\u093f\u0916\u093e\u0928\u0947 \u0915\u0940 \u0915\u094b\u0908 \u092e\u091c\u092c\u0942\u0930\u0940 \u0928\u0939\u0940\u0902\u0964 \u0935\u0949\u0907\u0938 \u092e\u0948\u0938\u0947\u091c, \u0924\u0938\u094d\u0935\u0940\u0930\u0947\u0902 \u0914\u0930 \u0935\u0940\u0921\u093f\u092f\u094b \u0915\u0949\u0932 \u0924\u092d\u0940 \u0939\u094b\u0924\u0947 \u0939\u0948\u0902 \u091c\u092c \u0926\u094b\u0928\u094b\u0902 \u0932\u094b\u0917 \u091a\u093e\u0939\u0947\u0902\u0964 Cricket, Music, Movies, Study \u091c\u0948\u0938\u0947 \u0917\u094d\u0930\u0941\u092a \u0930\u0942\u092e \u092e\u0947\u0902 \u090f\u0915 \u0938\u093e\u0925 \u0915\u0908 \u0932\u094b\u0917\u094b\u0902 \u0938\u0947 \u092c\u093e\u0924 \u092d\u0940 \u0939\u094b \u0938\u0915\u0924\u0940 \u0939\u0948\u0964",
    "\u090f\u0915 \u0908\u092e\u093e\u0928\u0926\u093e\u0930 \u092c\u093e\u0924: \u091a\u0948\u091f \u090f\u092a \u0915\u0947 \u092c\u091f\u0928 \u0905\u092d\u0940 \u0905\u0902\u0917\u094d\u0930\u0947\u091c\u0940 \u092e\u0947\u0902 \u0939\u0948\u0902, \u0932\u0947\u0915\u093f\u0928 \u092c\u093e\u0924\u091a\u0940\u0924 \u0906\u092a \u092a\u0942\u0930\u0940 \u0939\u093f\u0928\u094d\u0926\u0940 \u092f\u093e Hinglish \u092e\u0947\u0902 \u0915\u0930 \u0938\u0915\u0924\u0947 \u0939\u0948\u0902\u0964 \u0905\u0917\u0930 \u0909\u0938 \u0938\u092e\u092f \u0915\u094b\u0908 \u0905\u091c\u0928\u092c\u0940 \u0909\u092a\u0932\u092c\u094d\u0927 \u0928 \u0939\u094b, \u0924\u094b \u0938\u094d\u092a\u0937\u094d\u091f \u0930\u0942\u092a \u0938\u0947 \u0932\u0947\u092c\u0932 \u0915\u093f\u092f\u093e \u0917\u092f\u093e AI Friend \u0938\u093e\u0925 \u0926\u0947\u0924\u093e \u0939\u0948 \u2014 \u0935\u0939 \u090f\u0915 \u092c\u0949\u091f \u0939\u0948, \u0905\u0938\u0932\u0940 \u0907\u0902\u0938\u093e\u0928 \u0928\u0939\u0940\u0902\u0964",
    "\u0938\u0941\u0930\u0915\u094d\u0937\u093e \u0906\u092a\u0915\u0947 \u0939\u093e\u0925 \u092e\u0947\u0902 \u0939\u0948: \u0905\u092a\u0928\u093e \u0905\u0938\u0932\u0940 \u0928\u093e\u092e, \u092a\u0924\u093e, \u0928\u0902\u092c\u0930 \u092f\u093e \u092a\u093e\u0938\u0935\u0930\u094d\u0921 \u0915\u092d\u0940 \u092e\u0924 \u092c\u0924\u093e\u090f\u0902\u0964 \u0915\u094b\u0908 \u092c\u0926\u0924\u092e\u0940\u091c\u093c\u0940 \u0915\u0930\u0947 \u0924\u094b Block \u092f\u093e Report \u0926\u092c\u093e\u090f\u0902\u0964 \u092e\u0948\u0938\u0947\u091c \u0938\u0930\u094d\u0935\u0930 \u092a\u0930 \u0938\u0947\u0935 \u0928\u0939\u0940\u0902 \u0939\u094b\u0924\u0947\u0964 \u092f\u0939 \u0938\u0947\u0935\u093e \u0915\u0947\u0935\u0932 18 \u0935\u0930\u094d\u0937 \u092f\u093e \u0909\u0938\u0938\u0947 \u0905\u0927\u093f\u0915 \u0909\u092e\u094d\u0930 \u0915\u0947 \u0932\u094b\u0917\u094b\u0902 \u0915\u0947 \u0932\u093f\u090f \u0939\u0948\u0964"
  ],
  faq: [
    ["\u0915\u094d\u092f\u093e \u0939\u093f\u0928\u094d\u0926\u0940 \u091a\u0948\u091f \u092c\u093f\u0932\u094d\u0915\u0941\u0932 \u092e\u0941\u092b\u093c\u094d\u0924 \u0939\u0948?", "\u0939\u093e\u0901\u0964 \u0939\u093f\u0928\u094d\u0926\u0940 \u091a\u0948\u091f, \u092b\u093f\u0932\u094d\u091f\u0930 \u0914\u0930 \u0917\u094d\u0930\u0941\u092a \u0930\u0942\u092e \u092e\u0941\u092b\u093c\u094d\u0924 \u0939\u0948\u0902, \u0932\u0949\u0917\u093f\u0928 \u092d\u0940 \u0928\u0939\u0940\u0902 \u091a\u093e\u0939\u093f\u090f\u0964"],
    ["\u0915\u094d\u092f\u093e \u092e\u0948\u0902 Hinglish \u092e\u0947\u0902 \u092c\u093e\u0924 \u0915\u0930 \u0938\u0915\u0924\u093e \u0939\u0942\u0901?", "\u0939\u093e\u0901, Hinglish \u092c\u093f\u0932\u094d\u0915\u0941\u0932 \u091a\u0932\u0947\u0917\u093e\u0964 \u0935\u0949\u0907\u0938 \u092e\u0948\u0938\u0947\u091c \u092d\u0940 \u092d\u0947\u091c \u0938\u0915\u0924\u0947 \u0939\u0948\u0902\u0964"],
    ["\u0915\u094d\u092f\u093e \u092e\u094b\u092c\u093e\u0907\u0932 \u0928\u0902\u092c\u0930 \u0926\u0947\u0928\u093e \u092a\u0921\u093c\u0947\u0917\u093e?", "\u0928\u0939\u0940\u0902\u0964 \u0928 \u0928\u0902\u092c\u0930, \u0928 \u0908\u092e\u0947\u0932, \u0928 \u090f\u092a \u0921\u093e\u0909\u0928\u0932\u094b\u0921 \u2014 \u092c\u094d\u0930\u093e\u0909\u091c\u093c\u0930 \u092e\u0947\u0902 \u0939\u0940 \u091a\u0948\u091f \u0939\u094b\u0924\u0940 \u0939\u0948\u0964"],
    ["\u0915\u094b\u0908 \u092c\u0926\u0924\u092e\u0940\u091c\u093c\u0940 \u0915\u0930\u0947 \u0924\u094b \u0915\u094d\u092f\u093e \u0915\u0930\u0942\u0901?", "Block \u092f\u093e Report \u0926\u092c\u093e\u090f\u0902 \u0914\u0930 Next \u0938\u0947 \u0928\u090f \u0935\u094d\u092f\u0915\u094d\u0924\u093f \u0938\u0947 \u091c\u0941\u0921\u093c\u0947\u0902\u0964 \u0905\u092a\u0928\u0940 \u0928\u093f\u091c\u0940 \u091c\u093e\u0928\u0915\u093e\u0930\u0940 \u0915\u092d\u0940 \u0928 \u0926\u0947\u0902\u0964"]
  ],
  rel: ['hindi-chat','india-chat','anonymous-chat','safety']
}, "\u0939\u093f\u0928\u094d\u0926\u0940 \u091a\u0948\u091f");
seoAdd('/es/', {
  lang: 'es', alt: SEO_LANG_ALT, cta: "Empezar a chatear gratis",
  title: "Chat aleatorio gratis sin registro | Talk-to-someone",
  desc: "Chat aleatorio gratis y an\u00f3nimo con desconocidos, sin registro, sin correo y sin n\u00famero de tel\u00e9fono. Un clic y a hablar en espa\u00f1ol. Solo adultos 18+.",
  h1: "Chat aleatorio con desconocidos", crumb: "Chat aleatorio en espa\u00f1ol",
  intro: [
    "Hablar con desconocidos en espa\u00f1ol es f\u00e1cil: Talk-to-someone te empareja uno a uno con una persona que est\u00e1 en l\u00ednea ahora mismo, gratis y sin registro. Elige un nombre de chat temporal, selecciona Espa\u00f1ol como idioma si quieres, y empieza a conversar en segundos.",
    "No pedimos correo electr\u00f3nico, n\u00famero de tel\u00e9fono ni contrase\u00f1a, y no hay ninguna aplicaci\u00f3n que descargar: todo funciona en el navegador del m\u00f3vil o del ordenador. La conversaci\u00f3n empieza por texto, as\u00ed que nadie tiene que mostrar su cara."
  ],
  how: ["Pulsa Start Random Chat en la p\u00e1gina principal.", "Inventa un nombre de chat y elige idioma Espa\u00f1ol y tus intereses.", "Habla con un desconocido; pulsa Next cuando quieras conocer a otra persona."],
  fh: "C\u00f3mo funciona el chat an\u00f3nimo en espa\u00f1ol",
  fp: [
    "Los filtros de g\u00e9nero, pa\u00eds, idioma e intereses son gratuitos. Son una preferencia, no un muro: si nadie que coincida est\u00e1 en l\u00ednea en unos diez segundos, te conectamos con cualquier persona en espera para que nunca te quedes mirando una pantalla de b\u00fasqueda. Tambi\u00e9n hay salas de grupo por temas \u2014 m\u00fasica, cine, juegos, estudio, viajes \u2014 y mensajes de voz e im\u00e1genes si ambos quieren.",
    "Una nota honesta: los botones de la aplicaci\u00f3n est\u00e1n todav\u00eda en ingl\u00e9s, pero la conversaci\u00f3n puede ser completamente en espa\u00f1ol, y el bot\u00f3n de traducci\u00f3n bajo cada mensaje ayuda si la otra persona escribe en otro idioma. Si en ese momento no hay nadie esperando, el AI Friend, claramente etiquetado como inteligencia artificial (Milo, Aisha, Priya y Sara), te hace compa\u00f1\u00eda; nunca se hace pasar por una persona real.",
    "La seguridad es sencilla: usa un nombre de chat, nunca compartas tu nombre real, direcci\u00f3n, tel\u00e9fono, contrase\u00f1as ni datos bancarios, y usa Block o Report ante cualquier abuso. Los mensajes privados se transmiten en vivo y no se guardan en el servidor. Servicio solo para adultos de 18 a\u00f1os o m\u00e1s."
  ],
  faq: [
    ["\u00bfEl chat aleatorio es realmente gratis?", "S\u00ed. El emparejamiento, los filtros, las salas de grupo y el v\u00eddeo son gratuitos y sin registro."],
    ["\u00bfNecesito correo o n\u00famero de tel\u00e9fono?", "No. Solo un nombre de chat temporal; sin correo, sin tel\u00e9fono y sin descargar ninguna aplicaci\u00f3n."],
    ["\u00bfPuedo chatear solo en espa\u00f1ol?", "Elige Espa\u00f1ol en el filtro de idioma para preferir hispanohablantes. Si no hay nadie en unos diez segundos, el emparejamiento se ampl\u00eda."],
    ["\u00bfTengo que usar la c\u00e1mara?", "No. Todo empieza por texto an\u00f3nimo; el v\u00eddeo solo comienza si ambas personas aceptan y activan su c\u00e1mara."]
  ],
  rel: ['international-chat','anonymous-chat','chat-without-login','safety']
}, "Chat aleatorio en espa\u00f1ol");
seoAdd('/pt/', {
  lang: 'pt', alt: SEO_LANG_ALT, cta: "Come\u00e7ar a conversar gr\u00e1tis",
  title: "Chat aleat\u00f3rio gr\u00e1tis sem cadastro | Talk-to-someone",
  desc: "Chat aleat\u00f3rio gr\u00e1tis e an\u00f4nimo com estranhos, sem cadastro, sem e-mail e sem n\u00famero de telefone. Um clique para conversar em portugu\u00eas. Adultos 18+.",
  h1: "Chat aleat\u00f3rio com estranhos", crumb: "Chat aleat\u00f3rio em portugu\u00eas",
  intro: [
    "Conversar com estranhos em portugu\u00eas \u00e9 simples: o Talk-to-someone conecta voc\u00ea, um a um, com uma pessoa que est\u00e1 online agora, gr\u00e1tis e sem cadastro. Escolha um nome de chat tempor\u00e1rio, selecione Portugu\u00eas como idioma se quiser, e comece a conversar em segundos.",
    "N\u00e3o pedimos e-mail, n\u00famero de telefone nem senha, e n\u00e3o h\u00e1 aplicativo para baixar: tudo funciona no navegador do celular ou do computador. A conversa come\u00e7a por texto, ent\u00e3o ningu\u00e9m precisa mostrar o rosto."
  ],
  how: ["Toque em Start Random Chat na p\u00e1gina inicial.", "Invente um nome de chat e escolha o idioma Portugu\u00eas e seus interesses.", "Converse com um estranho; toque em Next quando quiser conhecer outra pessoa."],
  fh: "Como funciona o chat an\u00f4nimo em portugu\u00eas",
  fp: [
    "Os filtros de g\u00eanero, pa\u00eds, idioma e interesses s\u00e3o gratuitos. Eles s\u00e3o uma prefer\u00eancia, n\u00e3o uma parede: se ningu\u00e9m compat\u00edvel estiver online em cerca de dez segundos, voc\u00ea \u00e9 conectado com qualquer pessoa esperando, para nunca ficar preso numa tela de busca. Tamb\u00e9m h\u00e1 salas de grupo por temas \u2014 m\u00fasica, filmes, jogos, estudos, viagens \u2014 al\u00e9m de mensagens de voz e imagens, se os dois quiserem.",
    "Uma observa\u00e7\u00e3o honesta: os bot\u00f5es do aplicativo ainda est\u00e3o em ingl\u00eas, mas a conversa pode ser totalmente em portugu\u00eas, e o bot\u00e3o de tradu\u00e7\u00e3o embaixo de cada mensagem ajuda se a outra pessoa escrever em outro idioma. Se n\u00e3o houver ningu\u00e9m esperando naquele momento, o AI Friend, claramente identificado como intelig\u00eancia artificial (Milo, Aisha, Priya e Sara), faz companhia; ele nunca se passa por uma pessoa real.",
    "Seguran\u00e7a sem complica\u00e7\u00e3o: use um nome de chat, nunca compartilhe nome real, endere\u00e7o, telefone, senhas ou dados banc\u00e1rios, e use Block ou Report diante de qualquer abuso. As mensagens privadas s\u00e3o transmitidas ao vivo e n\u00e3o ficam salvas no servidor. Servi\u00e7o apenas para adultos com 18 anos ou mais."
  ],
  faq: [
    ["O chat aleat\u00f3rio \u00e9 realmente gr\u00e1tis?", "Sim. A conex\u00e3o, os filtros, as salas de grupo e o v\u00eddeo s\u00e3o gratuitos e sem cadastro."],
    ["Preciso de e-mail ou n\u00famero de telefone?", "N\u00e3o. Apenas um nome de chat tempor\u00e1rio; sem e-mail, sem telefone e sem baixar aplicativo."],
    ["Posso conversar s\u00f3 em portugu\u00eas?", "Escolha Portugu\u00eas no filtro de idioma para preferir quem fala portugu\u00eas. Se n\u00e3o houver ningu\u00e9m em cerca de dez segundos, a busca se amplia."],
    ["Preciso usar a c\u00e2mera?", "N\u00e3o. Tudo come\u00e7a por texto an\u00f4nimo; o v\u00eddeo s\u00f3 come\u00e7a se os dois aceitarem e ligarem a c\u00e2mera."]
  ],
  rel: ['international-chat','anonymous-chat','chat-without-login','safety']
}, "Chat aleat\u00f3rio em portugu\u00eas");

// Blog index summaries (visible, updated date) + dedupe related lists.
const SEO_BLOG_META = {
  'blog/what-is-anonymous-chat': "What anonymous chat means, how random matching works, and what stays private.",
  'blog/chat-with-strangers-safely': "A practical safety checklist: chat names, red flags, and using Block and Report.",
  'blog/meet-people-without-account': "Meeting new people with no account, email or profile \u2014 and the trade-offs.",
  'blog/protect-privacy-chatting-online': "What never to share, screenshot risks, cookies, and choosing no-storage sites.",
  'blog/best-anonymous-chat-sites': "Free vs paid filters, login walls and safety tools compared honestly.",
  'blog/conversation-starters-with-strangers': "Friendly openers and follow-up questions that keep a stranger chat going.",
  'blog/online-chat-etiquette': "Consent, boundaries and manners for respectful anonymous conversations.",
  'blog/hindi-chat-conversation-guide': "Hindi and Hinglish openers, respectful phrases and conversation tips.",
  'blog/interest-based-chat-guide': "How interest matching works and which interests start the best chats.",
  'blog/voice-chat-with-strangers': "Voice messages and voice rooms: when voice beats typing or camera."
};
if(SEO_PAGES['/blog/']) SEO_PAGES['/blog/'].rel = Object.keys(SEO_BLOG_META);

// In-content contextual internal links: [before, href, anchor, after]
const SEO_CTX = {
  '/anonymous-chat/': [["If you specifically want ", "/chat-without-login/", "random chat without login or registration", ", that page explains exactly what is and is not asked for."],["New to this? Read ", "/blog/what-is-anonymous-chat/", "what anonymous chat is and how it works", " before your first conversation."]],
  '/chat-with-strangers/': [["Prefer typing to talking? Try ", "/text-chat-with-strangers/", "random text chat without registration", " instead."],["Bored right now? Our ", "/bored-chat/", "bored chat page", " is made for exactly that moment."]],
  '/random-chat/': [["No account is needed: see ", "/chat-without-login/", "random chat without a phone number or email", "."],["Want people from a specific place? Try ", "/international-chat/", "international chat with strangers", " with free country filters."]],
  '/chat-without-login/': [["For the privacy side, read how ", "/anonymous-chat/", "free anonymous chat without login", " keeps messages unstored."],["Or meet several people at once in ", "/group-chat/", "free group chat without registration", "."]],
  '/video-chat/': [["Camera-shy? Start with ", "/text-chat-with-strangers/", "text chat with strangers, no camera needed", "."],["Before any call, check the ", "/safety/", "anonymous chat safety tips", " for video consent and red flags."]],
  '/india-chat/': [["Hindi speakers can read our ", "/hi/", "Hindi chat page in Devanagari", " for a fully Hindi introduction."],["See also ", "/hindi-chat/", "Hindi chat online with Hinglish welcome", " and free language filters."]],
  '/hindi-chat/': [["\u0939\u093f\u0928\u094d\u0926\u0940 \u092e\u0947\u0902 \u092a\u0922\u093c\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f ", "/hi/", "\u0905\u091c\u0928\u092c\u093f\u092f\u094b\u0902 \u0938\u0947 \u0939\u093f\u0928\u094d\u0926\u0940 \u091a\u0948\u091f", " \u092a\u0947\u091c \u0926\u0947\u0916\u0947\u0902\u0964"],["For openers that work, see the ", "/blog/hindi-chat-conversation-guide/", "Hindi and Hinglish conversation guide", "."]],
  '/group-chat/': [["Prefer one person at a time? ", "/talk-to-strangers/", "Talk to random people online free", " one-to-one instead."],["Rooms work best with shared topics \u2014 read the ", "/blog/interest-based-chat-guide/", "interest-based chat guide", "."]],
  '/ai-friend/': [["When you want a real person, ", "/chat-with-strangers/", "chat with strangers online free", " is one click away."],["Quiet night? The ", "/bored-chat/", "bored and late-night chat page", " explains how matching works after dark."]],
  '/omegle-alternative/': [["Compare options in ", "/blog/best-anonymous-chat-sites/", "best anonymous chat sites compared honestly", "."],["No signup here either: ", "/chat-without-login/", "talk to strangers without signup", " in your browser."]],
  '/talk-to-strangers/': [["Stuck for a first line? Use these ", "/blog/conversation-starters-with-strangers/", "conversation starters for chatting with strangers", "."],["Want a crowd instead? Join ", "/group-chat/", "free group chat rooms", " by topic."]],
  '/text-chat-with-strangers/': [["Ready to be heard? Read about ", "/blog/voice-chat-with-strangers/", "voice chat with strangers", " without a camera."],["Text-first is also why this works as an ", "/omegle-alternative/", "Omegle alternative without login", "."]],
  '/meet-new-people-online/': [["No profile needed: ", "/blog/meet-people-without-account/", "meet people without creating an account", "."],["Shared hobbies help \u2014 try ", "/blog/interest-based-chat-guide/", "interest-based matching", " for better conversations."]],
  '/safety/': [["Everyone here follows the ", "/community-guidelines/", "community guidelines", " \u2014 read what is and is not allowed."],["For a step-by-step checklist, see ", "/blog/chat-with-strangers-safely/", "how to chat with strangers safely", "."]],
  '/privacy/': [["Practical tips live in ", "/blog/protect-privacy-chatting-online/", "protect your privacy while chatting online", "."],["Conduct rules are in the ", "/community-guidelines/", "community guidelines", " and terms of use."]],
  '/about/': [["Start with ", "/anonymous-chat/", "free anonymous chat without login", " in one click."],["Our rules are public: ", "/community-guidelines/", "community guidelines", " and safety pages explain enforcement."]],
  '/contact/': [["Abuse in a live chat is fastest via Report; the ", "/safety/", "safety page", " explains reporting and child-safety routes."],["Rules and appeals are covered in the ", "/community-guidelines/", "community guidelines", "."]],
  '/terms/': [["The ", "/community-guidelines/", "community guidelines", " form part of these terms."],["Data handling is explained in the ", "/privacy/", "privacy policy", ", including cookies and analytics."]],
  '/blog/what-is-anonymous-chat/': [["Ready to try it? ", "/anonymous-chat/", "Free anonymous chat without login", " takes one click."],["Then read ", "/blog/chat-with-strangers-safely/", "how to chat with strangers safely", "."]],
  '/blog/chat-with-strangers-safely/': [["The full rules are in our ", "/community-guidelines/", "community guidelines", "."],["Privacy specifics: ", "/blog/protect-privacy-chatting-online/", "protect your privacy chatting online", "."]],
  '/blog/meet-people-without-account/': [["That is exactly how ", "/chat-without-login/", "random chat without registration", " works here."],["Or browse ", "/meet-new-people-online/", "meet new people online free", " for room ideas."]],
  '/blog/protect-privacy-chatting-online/': [["Our own handling is in the ", "/privacy/", "privacy policy", ", including local storage and analytics."],["Pair it with ", "/safety/", "anonymous chat safety tips", " before chatting."]],
  '/blog/best-anonymous-chat-sites/': [["Our own entry is the ", "/omegle-alternative/", "free Omegle alternative without login", " \u2014 judge it by the same criteria."],["Text-first fans should see ", "/text-chat-with-strangers/", "random text chat without registration", "."]],
  '/blog/conversation-starters-with-strangers/': [["Use them to ", "/talk-to-strangers/", "talk to random people online free", " right now."],["Manners matter too: ", "/blog/online-chat-etiquette/", "online chat etiquette guide", "."]],
  '/blog/online-chat-etiquette/': [["Good openers: ", "/blog/conversation-starters-with-strangers/", "25 conversation starters with strangers", "."],["Site rules: ", "/community-guidelines/", "community guidelines", "."]],
  '/blog/hindi-chat-conversation-guide/': [["Start a ", "/hindi-chat/", "Hindi chat online", " and try an opener."],["\u0926\u0947\u0935\u0928\u093e\u0917\u0930\u0940 \u092e\u0947\u0902: ", "/hi/", "\u0905\u091c\u0928\u092c\u093f\u092f\u094b\u0902 \u0938\u0947 \u0939\u093f\u0928\u094d\u0926\u0940 \u091a\u0948\u091f", "\u0964"]],
  '/blog/interest-based-chat-guide/': [["Try it in ", "/group-chat/", "free group chat without registration", " topic rooms."],["Or one-to-one via ", "/chat-with-strangers/", "chat with strangers online", " and shared interests."]],
  '/blog/voice-chat-with-strangers/': [["Prefer typing? ", "/text-chat-with-strangers/", "Random text chat without registration", " needs no microphone."],["Ready for faces? ", "/video-chat/", "Free random video chat without login", " is consent-first."]],
  '/bored-chat/': [["Awake while your city sleeps? ", "/international-chat/", "International chat", " finds people in other time zones."],["Need an opener? ", "/blog/conversation-starters-with-strangers/", "Conversation starters with strangers", " help."]],
  '/international-chat/': [["India-focused? See our ", "/india-chat/", "random chat website for India", " with Hindi and Hinglish."],["En espa\u00f1ol: ", "/es/", "chat aleatorio gratis sin registro", ". Em portugu\u00eas: "],["Em portugu\u00eas: ", "/pt/", "chat aleat\u00f3rio gr\u00e1tis sem cadastro", "."]],
  '/community-guidelines/': [["Reporting routes, including child safety, are detailed on the ", "/safety/", "safety page", "."],["Questions or appeals: ", "/contact/", "contact Talk-to-someone", " via the public issue tracker."]],
  '/hi/': [["\u092d\u093e\u0930\u0924 \u0915\u0947 \u0932\u094b\u0917\u094b\u0902 \u0938\u0947 \u092c\u093e\u0924 \u0915\u0947 \u0932\u093f\u090f ", "/india-chat/", "India random chat", " \u092a\u0947\u091c \u0926\u0947\u0916\u0947\u0902\u0964"],["\u0938\u0941\u0930\u0915\u094d\u0937\u093e \u0928\u093f\u092f\u092e: ", "/community-guidelines/", "community guidelines", " (English)\u0964"]],
  '/es/': [["Conoce gente de otros pa\u00edses en ", "/international-chat/", "international chat with strangers", " (en ingl\u00e9s)."],["Reglas de la comunidad: ", "/community-guidelines/", "community guidelines", " (en ingl\u00e9s)."]],
  '/pt/': [["Conhe\u00e7a pessoas de outros pa\u00edses no ", "/international-chat/", "international chat with strangers", " (em ingl\u00eas)."],["Regras da comunidade: ", "/community-guidelines/", "community guidelines", " (em ingl\u00eas)."]]
};
Object.keys(SEO_CTX).forEach(function(k){ if(SEO_PAGES[k]) SEO_PAGES[k].ctx = SEO_CTX[k]; });

// Dedupe FAQs (by question) and related links on every page; add new pages to
// related lists of their closest siblings.
Object.keys(SEO_PAGES).forEach(function(k){
  const pg = SEO_PAGES[k];
  if(pg.faq){ const seen = {}; pg.faq = pg.faq.filter(function(q){ const key = q[0].toLowerCase(); if(seen[key]) return false; seen[key] = 1; return true; }); }
  if(pg.rel){ pg.rel = pg.rel.filter(function(r, i){ return pg.rel.indexOf(r) === i && ('/' + r + '/') !== k; }); }
});
[['/talk-to-strangers/','bored-chat'],['/chat-with-strangers/','international-chat'],['/india-chat/','hi'],['/safety/','community-guidelines'],['/terms/','community-guidelines'],['/anonymous-chat/','bored-chat']].forEach(function(pair){
  const pg = SEO_PAGES[pair[0]]; if(pg && pg.rel && !pg.rel.includes(pair[1])) pg.rel.push(pair[1]);
});


function seoPage(path,p){
  const url='https://talk-to-someone.onrender.com'+path;
  const lang=p.lang||'en';
  const locale={en:'en_IN',hi:'hi_IN',es:'es_ES',pt:'pt_BR'}[lang]||'en_IN';
  const altLinks=p.alt?p.alt.map(a=>'<link rel="alternate" hreflang="'+a[0]+'" href="'+a[1]+'">').join(''):'';
  const ctx=(p.ctx||[]).map(c=>'<p>'+seoEsc(c[0])+'<a href="'+c[1]+'">'+seoEsc(c[2])+'</a>'+seoEsc(c[3])+'</p>').join('');
  const blogList=path==='/blog/'?Object.keys(SEO_BLOG_META).map(r=>'<div class="card"><h3><a href="/'+r+'/">'+seoEsc(SEO_LABELS[r]||r)+'</a></h3><p>'+seoEsc(SEO_BLOG_META[r])+'</p><p>Updated 12 December 2026</p></div>').join(''):'';
  const gtmHead="<!-- Google Tag Manager --><script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-PD57N8JW');</script><!-- End Google Tag Manager -->";
  const gtmBody='<!-- Google Tag Manager (noscript) --><noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-PD57N8JW" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript><!-- End Google Tag Manager (noscript) -->';
  const rel=p.rel.map(r=>'<li><a href="/'+r+'/">'+seoEsc(SEO_LABELS[r]||r)+'</a></li>').join('');
  const intro=p.intro.map(t=>'<p>'+seoEsc(t)+'</p>').join('');
  const how=p.how&&p.how.length?'<h2>How it works</h2><ol>'+p.how.map(t=>'<li>'+seoEsc(t)+'</li>').join('')+'</ol>':'';
  const fp=(p.fp||[]).map(t=>'<p>'+seoEsc(t)+'</p>').join('');
  const table=p.table?'<div style="overflow-x:auto"><table><thead><tr>'+p.table.head.map(h=>'<th>'+seoEsc(h)+'</th>').join('')+'</tr></thead><tbody>'+p.table.rows.map(r=>'<tr>'+r.map(c=>'<td>'+seoEsc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'';
  const faq=p.faq&&p.faq.length?'<h2>Frequently asked questions</h2>'+p.faq.map(q=>'<h3>'+seoEsc(q[0])+'</h3><p>'+seoEsc(q[1])+'</p>').join(''):'';
  const crumbs=[{"@type":"ListItem","position":1,"name":"Home","item":"https://talk-to-someone.onrender.com/"}];
  if(path.startsWith('/blog/')&&path!=='/blog/')crumbs.push({"@type":"ListItem","position":2,"name":"Blog","item":"https://talk-to-someone.onrender.com/blog/"});
  crumbs.push({"@type":"ListItem","position":crumbs.length+1,"name":p.crumb,"item":url});
  const pageType=p.blog?'Article':'WebPage'; const graph=[{"@type":"BreadcrumbList","itemListElement":crumbs},{"@type":pageType,"@id":url+'#webpage',"url":url,"name":p.title,"headline":p.h1,"description":p.desc,"inLanguage":lang,"dateModified":"2026-12-12","image":"https://talk-to-someone.onrender.com/og-image.png","author":{"@type":"Organization","name":"Talk-to-someone","url":"https://talk-to-someone.onrender.com/"},"mainEntityOfPage":url,"isPartOf":{"@type":"WebSite","name":"Talk-to-someone","url":"https://talk-to-someone.onrender.com/"},"publisher":{"@type":"Organization","name":"Talk-to-someone","url":"https://talk-to-someone.onrender.com/"}}]; if(p.faq&&p.faq.length)graph.push({"@type":"FAQPage","mainEntity":p.faq.map(q=>({"@type":"Question","name":q[0],"acceptedAnswer":{"@type":"Answer","text":q[1]}}))}); const ld=JSON.stringify({"@context":"https://schema.org","@graph":graph});
  return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
  +'<title>'+seoEsc(p.title)+'</title><meta name="description" content="'+seoEsc(p.desc)+'">'
  +'<meta name="robots" content="index, follow"><link rel="canonical" href="'+url+'">'+altLinks+'<meta name="theme-color" content="#3D4BFF">'+gtmHead
  +'<meta property="og:type" content="'+(p.blog?'article':'website')+'"><meta property="og:locale" content="'+locale+'"><meta property="og:title" content="'+seoEsc(p.title)+'"><meta property="og:description" content="'+seoEsc(p.desc)+'"><meta property="og:url" content="'+url+'"><meta property="og:site_name" content="Talk-to-someone"><meta property="og:image" content="https://talk-to-someone.onrender.com/og-image.png"><meta property="og:image:alt" content="Talk-to-someone free anonymous chat"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'
  +'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://talk-to-someone.onrender.com/og-image.png"><meta name="twitter:title" content="'+seoEsc(p.title)+'"><meta name="twitter:description" content="'+seoEsc(p.desc)+'">'
  +'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4955491745019521" crossorigin="anonymous"></script><link rel="icon" type="image/svg+xml" href="/icon.svg"><script type="application/ld+json">'+ld+'</script>'
  +'<style>body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#3D4BFF;color:#fff;line-height:1.65}header{background:#D9342E;padding:18px 20px}header a{color:#fff;font-weight:800;text-decoration:none;font-size:20px}main{max-width:820px;margin:0 auto;padding:28px 20px 48px}h1{font-size:clamp(30px,6vw,48px);line-height:1.12;margin:8px 0 18px}h2{margin-top:34px}h3{margin-bottom:4px}.cta{display:inline-block;background:#14121D;color:#fff;padding:14px 26px;border-radius:999px;font-weight:800;text-decoration:none;margin:18px 0}.card{background:#2A34B8;border-radius:20px;padding:22px;margin-top:28px}a{color:#F0C419}li{margin:6px 0}table{border-collapse:collapse;width:100%;margin:18px 0;background:#2A34B8}th,td{border:1px solid rgba(255,255,255,.35);padding:10px;text-align:left;vertical-align:top}th{background:#14121D}footer{padding:20px;text-align:center;opacity:.9;font-size:14px}</style></head><body>'+gtmBody
  +'<header><a href="/">Talk-to-someone</a></header><main><nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; '+seoEsc(p.crumb)+'</nav>'
  +'<h1>'+seoEsc(p.h1)+'</h1>'+intro+'<a class="cta" href="/">'+seoEsc(p.cta||'Start chatting free')+'</a>'+how
  +'<h2>'+seoEsc(p.fh)+'</h2>'+fp+table+blogList+ctx+faq
  +'<div class="card"><h2>Related pages</h2><ul>'+rel+'</ul></div>'
  +'<p>Adults 18+ only. Never share personal information with strangers.</p></main>'
  +'<footer><nav aria-label="Explore"><a href="/anonymous-chat/">Free anonymous chat</a> · <a href="/chat-with-strangers/">Chat with strangers online</a> · <a href="/random-chat/">Random chat</a> · <a href="/chat-without-login/">Chat without login</a> · <a href="/text-chat-with-strangers/">Text chat with strangers</a> · <a href="/talk-to-strangers/">Talk to random people online</a> · <a href="/omegle-alternative/">Omegle alternative</a> · <a href="/india-chat/">India chat</a> · <a href="/hindi-chat/">Hindi chat</a> · <a href="/group-chat/">Group chat rooms</a> · <a href="/video-chat/">Video chat</a> · <a href="/safety/">Safety</a> · <a href="/privacy/">Privacy</a> · <a href="/about/">About</a> · <a href="/contact/">Contact</a> · <a href="/terms/">Terms</a> · <a href="/community-guidelines/">Community guidelines</a> · <a href="/bored-chat/">Bored chat</a> · <a href="/international-chat/">International chat</a> · <a href="/meet-new-people-online/">Meet new people</a> · <a href="/ai-friend/">AI Friend</a> · <a href="/blog/">Blog</a> · <a href="/" hreflang="en">English</a> · <a href="/hi/" hreflang="hi">\u0939\u093f\u0928\u094d\u0926\u0940</a> · <a href="/es/" hreflang="es">Espa\u00f1ol</a> · <a href="/pt/" hreflang="pt">Portugu\u00eas</a></nav><p>Talk-to-someone · Free anonymous chat · Adults 18+</p></footer></body></html>';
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
// Safe security headers on every HTML/static response. CSP is intentionally
// not set yet: a correct policy must allow Tailwind CDN, GTM, AdSense,
// fonts, WebSocket and WebRTC, and a wrong one would break chat/ads.
const SEC_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN', 'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(), payment=()', 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' };
const OG_PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAABLAAAAJ2CAIAAADAIuwLAAB5s0lEQVR42u3dd3gUVcPG4WfTO4GEHnoLvSMtVEUUULEBKvbePvW1t9cKduz1tQKKimIDLEjvPdJC75ACCQnpbb8/NiabzSbZTXazm+zvvry8lsns7MyZszPz7DlzxhAzzigAAADUIb8+1oxCADzBhOknqrkELwoRAACANAjAM7/vBEIAAAAA8FAEQgAAgLqD5kGAbz2BEAAAAABAIAQAAPAYNA8CfPcJhAAAAAAAAiEAAIDHoHkQ4AhAIAQAAAAAEAgBAAA8Bs2DAKp2HCAQAgAAAICHIhACAADUbjQPAqjy0YBACAAAAAAeikAIAABQi9E8CKA6xwQCIQAAAAB4KAIhAABAbUXzIIBqHhkIhAAAAADgoQiEAAAAAEAgBAAAQO1Bf1EA1T8+EAgBAAAAwEMRCAEAAGofmgcBOOQoQSAEAAAAAA9FIAQAAAAAAiEAAABqA/qLAnDUsYJACAAAAAAeikAIAABQm9A8CMCBRwwCIQAAAAB4KAIhAAAAABAIAQAA4N7oLwrAsccNAiEAAAAAeCgCIQAAAAAQCAEAAODG6C8KwOFHDwIhAAAAAHgoAiEAAAAAEAgBAADgrugvCsAZxxACIQAAAAB4KAIhAAAAABAIAQAAAAAEQgAAALgPbiAE4KQjCYEQAAAAADwUgRAAAAAACIQAAABwP/QXBeC84wmBEAAAAAA8FIEQAAAAAAiEAAAAAAACIQAAANwBNxACcOpRhUAIAAAAAB6KQAgAAAAABEIAAAAAAIEQAAAALscNhACcfWwhEAIAAACAhyIQAgAAAACBEAAAAABAIAQAAAAAEAgBAADgAowoA6AGjjAEQgAAAADwUARCAAAAACAQAgAAAAAIhAAAAAAAAiEAAAAAgEAIAACAGsEQowBq5jhDIAQAAAAAD0UgBAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEAAAAAIA6xBAzzkgpAAAAuA+eOQGgxtBCCAAAAAAEQgAAAAAAgRAAAAAAQCAEAAAAABAIAQAAAAAEQgAAAAAAgRAAAAAAQCAEAAAAABAIAQAAAAAEQgAAANjq18eaUQgACIQAAAAAAAIhAAAAAIBACAAAAAAgEAIAAAAACIQAAAAAAAIhAAAAAIBACAAAAAAgEAIAAAAACIQAAAAAAAIhAAAAABAIAQAAAAAEQgAAAAAAgRAAAAAAQCAEAAAAABAIAQAAAAAEQgAAAAAAgRAAAAAAQCAEAAAAABAIAQAAAAAEQgAAAAAAgRAAAAAAQCAEAAAAABAIAQAAAAAEQgAAAAAAgRAAAAAAQCAEAAAAABAIAQAA6qoJ009QCAAIhAAAAAAAAiEAAAAAgEAIAAAAACAQAgAAAAAIhAAAAAAAAiEAAAAAgEAIAAAAACAQAgAAAAAIhAAAAAAAAiEAAIA7mjD9BIUAoGaONgRCAAAAAPBQBEIAAAAAIBACAAAAAAiEAAAAAAACIQAAAACAQAgAAAAAIBACAADAeXjyBICaOc4QCAEAAADAQxEIAQAAAIBACAAAAAAgEAIAAAAACIQAAAAAAAIhAAAAagoDjQKogSMMgRAAAAAAPBSBEAAAAAAIhAAAAAAAAiEAAAAAgEAIAAAA12BcGQDOPrYQCAEAAADAQxEIAQAAAIBACAAAAAAgEAIAAMAdcBshAKceVQiEAAAAAOChCIQAAAAAQCAEAAAAABAIAQAA4Ca4jRCA844nBEIAAAAA8FAEQgAAAAAgEAIAAMAt0WsUgJOOJARCAAAAAPBQBEIAAAAAIBACAAAAAAiEAAAAcCvcRgjAGccQAiEAAAAAeCgCIQAAAAAQCAEAAODG6DUKwOFHDwIhAAAAAHgoAiEAAAAAEAgBAADg3ug1CsCxxw0CIQAAAAB4KAIhAAAAABAIAQAA4PboNQrAgUcMAiEAAAAAeCgCIQAAQC1DIyEARx0rCIQAAAAA4KEIhAAAAABAIAQAAEAtQa9RAA45ShAIAQAAAMBDEQgBAABqJRoJAVT/+EAgBAAAAAAPRSAEAAAAAAIhAAAAahV6jQKo5pGBQAgAAAAAHopACAAAUIvRSAigOscEAiEAAAAAeCgCIQAAQO1GIyGAKh8NCIQAAAAA4KEIhAAAALUejYQAqnYcIBACAAAAgIciEAIAANQFNBICHAEIhAAAAAAAAiEAAICHoZEQ4LtPIAQAAAAAEAgBAAA8DI2EAN96AiEAAAAAgEAIAADgYWgkBPi+EwgBAAAAAARCAAAAD0MjIcA3nUAIAAAAACAQAgAAeBgaCQG+4wRCAAAAAACBEAAAwMPQSAjw7SYQAgAAcNUIgO81gRAAAAAAQCAEAADwEDQSAnyjCYQAAAAAAAIhAACAh6GREOC7TCAEAADgOhIA32ICIQAAAACAQAgAAOAhaCQE+P4SCAEAALimBMA3l0AIAAAAAJ6NQAgAAOBBaCQE+M4SCAEAALi+BMC3lUAIAAAAAJ6KQAgAAOBxaCQE+J4SCAEAALjWBODR31ACIQAAAFecADz0u0kgBAAAAAAPZYgZZ6QUUAULv1VwsE1zborV/U+4eLEAAKA8vz7WjEIA3EcNN93TQggAAMDVJwAP/T76UOgAYLuIBurWWW1aqlULNYxUg3CFhcrPT36+KixUTq5ycor+fzZdp04r6bSSTuvUaSUk6dARpWdQhADc9BqUdkLAA9OgJwbCB+/SRRfUgvU8ckzX3M6XAnAX0R00epiGnKOo8q+XvLzk46PgoIqWk3Rah47o4GEdPKyde3ToiIx02wcAAK5DCyEAlJ/xDBo1TJMmqlN7xyywYYQaRqh/76J/ZmRox25t36Xtu7Rtp3JyKXIALkMjIeDy7yCBEIB9jdiXTFVyCmXmLF066f47HBYFrQoO1oA+GtBHkp6erqWrKHUAZEKANFijGFQGACwZDJp6pd5/1blpEAC4KgXg8u8dgRAASvH21pP/0S3XyosDJACuTQHU9W8cXUYBoITBoKce1KgYSgIAAHgEfgAHgBLXTSYNAgCNhIAHfdcIhABQpFN7XT+FYgAAMiHgQd8yAiEAFHngTu4bBAAyIeBZ3y+ufQBAkgb0UeeOFAMAkAkBz/pmMagMAEjSxHF2vyU9Q5tjtfkfHT2uE/E6m66cHOXlyc9fgQFqEK7ICLVornat1bGd2rWh+RFAbb1y5eGEQF1NgwRCAJCk0BAN6GvH/Gln9eksLfhLOblW/pqdrexspZzR/kNat6loYlCgunXWwH4a2E9RXFkBIBMCpEECoUu89p5ee6+K7+3dXW9Nt2P+b+fpvU+p9kAt0KubfG0+HB47oQeeVHyifR+RmaX1m7V+s97+WO1a69wROne4Gjek7AGQCQHSIIEQAFyqexdb5yws1NPT7U6DFvYf0v4v9MmXGthfl1yoc/rKYGAnAAAAAiHK1yhSbVqpcUM1bqQmjdS4kcJCFOCvgAAF+MvPXwUFys9Xbq7Szio1TckpOnZSx05o3wHtO6j8fIoQ1RUUqE7t1bGd2rRWo0g1ilRoiPz95e8no1E5ucrNVcoZJZ5SQpL2HdCe/dp3QHm1oe61amHrnBu2aN9Bx3xooVGr12v1erWM0lWXKy+PfVe5xg01bLC6Rqtda9UPV3CQcnJ1Nl0n4rVnnzbFasMWFRTYvdjWLTXkHHVqr7atFF5PwUEqKFBWthJP6dgJ7dytDVt04FCNbqmvrzq0Lbr7tHFDNYpU/XD5+cnfTwaDsnOUk6NTyYpP0NHj2rVHO3brdDJHBgdo3lSDB6hzB7VprQbhCgmWwaCcHKWk6mSC9uxT7A5t2lpz6+9WNYFGQqCa3yD3XDFDzDgju8dGNdxlNCxUPbuqUwd1aq9O7RVer+qLysnVjl1asVbL1yjplGNKY+G3Cg62ac5Nsbr/CRcvVlJIsN54QdEd7HhLRoYeflbbdjqrRv3wpRpG1FwFvvth/VOlbYlooPNGaFB/9egib2/73puVrY1btXKtlqxUdrb7fru/el+tW9o054ef6+sfas1Ry332nZ+fFv1o68xWv929e+i6SerTs5L3nknVL7/rmx+UkVn5B3l56dzhmnyp2repfOZDR/TtT/pjsXN/XwsO0qgYDT5HfXsqwN++98bt1fLVWvh3DSVDdzsyVPP04eOj0cN0xcXq2K7yJaRnaOEizZnnsFNq7aoJZEKgLqVB0ULobry91TVaA3qrfx916iAvB/Ui8/dTn57q01P33KKV6zTnR23f5VkFW4U0eCZV/3lae/d7dIXs3FFXX6EhA+y+2isWGKCYgYoZqHtv1Z+LNWuuE6+fqqNemK1zJqew71wQax+8S0POsWnm8Hq6dpIuuVBvfaS/llY0Z48uevhetYyydTVat9Qj9+rKS/TK29oR5/jNbN5U11yh0cMUEFDFJUR3UHQH3Xi1lqzUF9/o6HFql63699Z9t6tFczvOKVdcrAlj9eksffeTjEbPqgm0EwJ1KQ0SCN3OmJF67D4nLt/LS8MGadggLVmhtz9xWf+iGhYaojdeUKf2drwl6ZTuf1JHjnluVWzaWHfdrGGDHLbA4CBNHK9xYzRvvj6brSw3ay20/cIrKIh9V6Ob07u7nn9cYaH2vSssVE89qN7d9fr7VnqQehl0y3WacllVfnRr01LvvKQ3PtBvfzhsG8NCdet1Gnde1fNVqfO6j84boZFDNW++Ppnp4Jb5undk8PXV/92qiy6o0nHDX3fdpJ5d9dyrys7xrJpAJgTqTBoUD6b3WCNj9Nnb6teLNGjF8ZO662GPToMXX6Av3nPkNV8xPz9NmqjP31WPru61ybbnAndb87q970YP0+vP250Gi40/X/992PLa2t9Pzz2uqy+vehcMHx89fE8VI0RZMQM18wNdNNYxGcB8Ja+4WJ++ZVMHSI89MtQP13uvVHdXDh2oaU/J19eDakJtucYFSIMEQlR+Inz5GVt7YXlOGjxwSHc9XN0xJGsvXx898YD+c5cCA5z4Kc2a6O3puuRCN9pwq48TtGrYILVpxb6riS0aPEBP/kc+1evIMmKI7rml1MXxi086JtI8cId6davezxAG3XadXnxS9cOdVYYtmuv9VzVsMLXLikaRevdl+24lKE+/Xrr3Vo+oCWRCoE5+RwiEHs3XR8895pjToXumwRkv2pcGd+3RvY/VmpvEHC7AX689r/NH1cihx0sP3KlbrnWXbU85Y+ucPj569Vm1bc2+c+6ntG2tZx91TFPJpeM1dGDR60f/TwP6OKwcnnzQ7tE+zN/+zMO6+gqn7y8/Pz33mMaNoXaVEl5Pb02346bBSl18gc7pW8drApkQqKvfDgIhmVDPPercH31dmAbt6iGz5R/d97jSznpuTXjxSfXuXqMfOvVKXXOFW2z+iXg7Zm4Uqf+9qftvV1Qz9p2z8u1zj8rfz2EL/L/b5OurieM1ZqQj17NRpK66vCpvNBj02H0aGVNTZ3qDHrqniu2idfLIEOCvl/+r5k0dvNh7b5WXV52tCWRCoA5/LwiEUJPGuuZKT0+Dq9froWfcbqSTmnTfHerf2wWfe+t1Gj7E9Zu/94B98/v4aOJ4ff2xPp6hqVeqa3R1ezay78x1jbZj8E9bNG6o+27XXTc6flUvv6gqP6jddHUNNbiZJ4GnH1K71tSuogrWuaPjF9uiud3rXItqApkQqMPfCAIhJGnSJXYMu+/mwkL1pp1pcNEyPfGicnM9twKcO1wTznfZpz96r5o0dnEJbNlWxTdGd9At1+qD17TgW737iu65ReeNUMsoGQzsOzc7PZ8vPz/HLzYkWOcOt+8t/XvrmkkuKAE/Pz3ziH19XKld9rLrBshaVBNsvAImFgK19IvAYydqh4wMHTis/Yd04JAOH1N6hjIzlZGpjAwZJX8/+fkpMkJNGqpta/Xsqp7d5WvPvvXz0/jzNfv7upAGZ7ygDvakwV8W6o33VWj03NoVGqL7bnflCgQH64E79PAzrlyH2O1KO1v10SwlBfirRxf16FL0z8ws7dmvuD3auVs7djvrGWvsO3cweph+/cOOevLI/9k9wOnxk/pziWJ36OhxpaXJ4KXweopur8EDdO5wO1qnW7XQtZP18ZfULmfp2U0RDWx6pFMtqgn2Xg3zOAp4chqspWtOIHRrx05o+RotX61deyp67m1+vjIylXJGe/drxVpJCq+nS8fr6ivsiIXnj6z1gbAKafDrH/Th555ezW66pipBKOm0lq3SqnU6Ea+UM/L2UYNwtWmpmEEaNtjuTnQD+2lgP63d6LJCKCjQwkWaNNFhCwwKVK9uJaNQnkzQxq1av1nrNjrmeWUete+ys/X3Cv29TEePKzlFISFq20oXnqfzRlR3yUePa8FfWrdJiaeUk6OGkTqnr66+QpEN7FhIj64K8Ld1t15zhRpF2rHw1DTN+EBLV1r+aBWfrfgELV2lz7/Wo/+n3j1sXeCVF+uX3xWfQO0qJfGUFi3TqnVKSFRKqsLD1KqFxozSecPtG9nIy6B+vfTH4jpVE8iEQN1Og5IMMeOM7EIb9e6ut6bbMf+38/Tep/Z9xAXn6rH7lJ+vP5bo+5914FC1VrhzR701zY4nbk+6SSdtPjcs/FbBwTbNuSlW9z/h9MVWIQ3+b6a++tbtqtmDd9nxUKxLplZ3TNQG9fX95/a1J+fn65sf9dWcch/V0DBS992umIH2rcmOON3xoCtLPrKBvv7E8d2oLOTkau0Gzf9L6zersNCD9p2fnxb9WJXNjNurZ1/R8ZNW/nT+KD3xQBVLz2jU1z/o01nKz7f8U0iw3pxmX7fz+57Q5tjKZwsJ1o9f2nFMPnhEDzxZeXOTt7cev9+OePzzQr3+Xh08Mth++jBXWKhvftRns5WXZ+WvXaP17KP2Jbff/tAr79SdmlBlZEKQBmsR7iF0Lzk5mvebptyil9+qbhqUtGuP3vnEvsRbS9mbBo1GvfmhO6bBmnfpOPuu+QoK9MzL+uSrih7cl3RKT7ygH3+zb026RqtrtCuL4lSyZn3n9E/x99PwIXrlGc35RJeOr9bDrD1h3+3Zr3sftZ4GJf2xWL8vruKSP/5SH31hJQ1KSs/Qky8qL9+OpbVvY9NsF19oRwZIOmVTBjDt2ZfeUtxeW5d8/iiFhlC7JKnQqGdf1UdfWE+Dpjj6yDP2teq3b1unaoLHXh8DHlXbCYTuZfEKzfhQCUkOW+AfS5SRaevMHdvXykILC9WMF+1Ig4WFmj7D7ouSumrsufbN/+aHWr7Gpjnf+qioA7PtLhjt4tKY9b1it9fQZzVprPtu1+wPqz6UYp3fdxmZeuy5Sq7F5/9ZlSUvX63ZcyuaIT5Rfy21Y4E2jok67jw7ljnjQ5sygElent76yNaZA/w1ehhHBkl69xMtWVHJPPsP6ZsfHFwZalFNIBMCnlDPCYR1XG6ujtlcUdu0qrVpsK2t8+fl6+npVW9VqGM6d7SvK9SOOP3yu60zm5phs+15ksfQgXYPseBYhYV64kUdOlJzn9iksZ5/TE8/ZPe9VZ6w7+b8qKTTlcyzM86+pjxJBQX6wIY7h1evs2OZtuyL9m3seHDl9l1aaWdq2hGn7btsnXnYYI4MiturH361ac5Fy+xYbFCgggLrSE3gWhnwkBpOIKz7UtMceU3jbmnwzWl2pMHsbD3yrK0/Y3uCgf3sm//jLysa3KispFOaN9+O+RvUd30zddpZ3fOodu6u0Q89d7jefUX1w9l3pb6t3/1U+Wx5+Tp23L4l/7283D6opS7E4+xYpi37bvAAOxb42x9VKbT1m22ds3f3irosesiR4d1PbF3to8d1Nt1h9aEW1QRHXTETC1Eno2BdqtiMMlqbwk/7tmrXWk0bq0kjNaivsFCFhsjPTz4+8vF2wHPPIiNqU4GEhujNabbeuiMpPUMPP2PH76aewK47cxKStNX+7pR/LNGUy+yYv3MnO26AcZLUNN3ziO64UZdNqLnHCXZoq9ee0z2PKDOLfVd0RZtlWyNSfKJ9vRuWrLRptuQUZWfbeq1sSwNvt852rOTqDVUptL0HbJ3T21ud2pfbQdoTjgxHjumfnXbMf/ykojvYOnPFLYS1qCY49uqZYWZQl9JgHdsiAqFbMxjUs6uGDVbfXmrT0ukf5+8nL6/qjnxYY+waAzDljB582o5zpIew/fpG0tJV9jUCmBw4pCPHbL3DSlLnjprnBiWTl6+3P9biFfq/29SpphotO7TVg3fpudfYd5K00uYem3YNtJubq41bbD5upKqpbYHQlkfed+5oR/Y4k1rF3zLsiFgdy40BnnBksKsXqOkkYruK60MtqglkQsAT0iCB0H0FBeqiC3T5RTXdjdPfz9Zf5WuRxFN64EkdOUa1KiUs1L6HjO2u6s/ze/bZcdnXwp2uFrbv0i33aehATblU3bvUxCeeO0IL/9aGLew77d5n65x29eU7eKSiYTAt2D62ZKWPqgsNUb0wW5fWvKmWO3/Uq6imHn1kiN1h3/y2D88mydurLtQEMiHgIWmQQOimzh+lO2+074YiR/H1rWuB8NgJ3f+EIwdurTOaNLJv/n0Hq/hB+w7q3BG2ztyoodsV1Mq1WrlW7dvo/FEaFaOGTv6N5tbrKg+EdX7fFRbacWegXYesg/aMGJSb67ivW2O3q9iNG3n0kWGfnR1GHHVmrEU1wanX08RCEAUJhCiXv58evteOp8o6nMFQp8rzwCHd/6R9XX08R0QD++aPT6jiB51MdOJa1Zh9B7XvU733qTq01YC+6tVN3TorOMjxH9SpvbpGa0ecR++7xCQ7xg4t7wlyVh2z54TuwJEtI+rXmiOAJxwZklPsa1iWlJ/ncTXB2dfWZEKQBgmEsMLPT9OfVr9elIQjA2FqKsVgnV0jyxUU2PdoZnNZWXbM7GWQv58dnfpq3t4D2ntAs7+Xl0GtW6lbdNGDs1s0d9jvKSOGVBII6/y+y7Tnc+267dmuGODA0RcDA93vCODvuUcGe9OgpPwCj6sJZELAQ9IggdC9PHgXadDBzh2hnFy98k5Vxjyo8/z97JjZrgt0C3bdeyPJ39+tA2FJDjHqwCEdOFT0BLawUHXppJ5d1au7OrWXTzUOrv16e/q+s6t7XqE93+5Me7bI19c1X7caOgL4e+6Rwd6Ptvd3h7pRE2rsOptYCKIggRBFhg3S2NEUg+ONG6PcPM34gJKwVMe6B7tc2lmt3ai1GyUpOEgD+2nkUA0dKC/7n/bapmUljSF1ft9VudGp8qiZxdft39O/t+ceGapwQ6CjAmEtqgk1ec1NJgRp0LV4ML177AYv3X4DxeAsE8fpnlsohmpdcwdVo5uTvTfa5eTU+rLNyNTfy/XkNE26Sb//XZUDQsUjT7DvqsxVnQWyczgy1O7aVWj0uJrAlTeok56DFkK3MLCfouz8daywUJtjtXqD9h/UsZPKzFRWlvUz1mvPaUAfTy/hKy5Wbp4++oK6ZnZdYs9v5N7eCvCv4qWMXffMFBprR39RGyUkadoMxW7Xw/fa1zLQMEKHj7LvPPTrxpGhDteu7Gy+DRVdf9NUCKKgS9BC6BbsHVZ0c6yuu0sPPKW5v2jLNiWdUkZmub9f1tX+PwV23uJ/9eW68WrqWonTyfbNX+XR0pvaM6a5XQ8Zry3m/6UFi+y8Vg5g33n0140jQ12tXbWoJnAtDmqg56CF0C306WHHzCvW6unpdsSh0JC6WWix2xWfpAvPteMt109RXp5mfkeNk6T4RPvmb99Gh45U5YPat7Fj5oTEulnaP/yicefZMX/FDzpn39Xtr9uSlfrvSxwZ6mbtqkU1wbVX5DQVgihYk2ghdL1GkXY8gz4zSy+/ZV/jWHi9ulluRumVt7V8tX3vuuVaTZpIpZOktLP2jb3eqUMVP6hjeztmPlZHD8j7DtrX4a3imdl3tfHrlnbWKUmJIwM1gatzgPpGIKz1mtvzK9jqdXacSyTVD1fjhnW26AoL9ewr2rjFvnfddZMuHe/WQbfGxO21Y+bhg6vS/bhNK7WMsmP+XXvqbHVNt+ciu9Ibjdh3tY7t5dO8mR2/EnJkoCbU4Wt0LtNBNSMQeorwMDtmPnTUvoWf06eOjyGel6/HX6zkKd5l/d9tumism26RXc2/1Xyg8PZddszcpJF6drX7I84fZd/8O3e7ptjHjdGdN6pBfacdar3sa6tPOs2+q2tsP0x5Gey+sdyxqF3UBLe6XufoAWoXgbDuCwiwY+bcPPsWfsXFdb8As7P18DM6cMiOtxgM+s9dbvrgxzx7dnFkRLU+y/TQPNvdcq3dQ2VOHGfH/ClntGefa4o9KFCTL9V3n+qBO+1ruLBRnx6V3BZozmhUQhL7rq6xa5ddfIF8nXOPf8xA3X8HtYuaYFNNcJ+rdi7cQaUiENZxdj3u1q5h2c4drg7tPKIMz6brgad0/KR9mfDR+3TucLfblvQM+2JGdcTtVdIpO+bv3kXjx9gx/723VjJapoUVax32sK+q8fPTJRdq1od64wUNG+yw6zAvL1072Y75jx6v/HcB9l2tE7dXJxNsnblFc119hYNXoHd3vfuyXnyy8p88qF3UBK7gQRQkEKJGZWTaMfOg/vKybae1jNKDd3tQMSan6P4nK+9oV6r2G/TEAxo+xL02JOWMHTNPHKeGkVX/LKNRC+18HML9d2jIOTbNec8tdpetvSvjPP166YXHNW+m7r9d3bvIqxr9rn189J+71KubHW/ZHse+q5sW/GXHzNdOUsxAB3yowaCB/fTuK3prunp05chATbCjJrjn1TxHElB/CIR1kF2jaTdpbFMv0Dat9PrzCgr0rJKMT9B/nrJv0B1vb/33IVuvY2rGiQQ7Zq4frs/f0Q1XqUdXNagvPz+7P+7H+crLty/ePPeYbrqmos+KbKDnH7O7u/KOOLvvBXW2sFBNHK/3XtFPs/TofTp3hN3xu29PvfeKJpxv37s2bGbf1U3z5tsx2Kxpf100tur3gUc00ORL9fXHeuUZ9ejCkYGaUJWa4J7X9FzWg2rjWDyH0PUOH1Nevh2d0+64UQUF+uFXGa11ofHy0vgxuuNGBQd5YmEeOqIHn9ab0+wIw6Zz7ePPa90m96gPdj7RKyxUN1ylG66qaJ7sbI253PqfklP02++aaM+wq74+um6yLjxXS1Zq9QadiFdKiry91aC+2rRUzCANH2JffzCTL+e4b70Kr6cLzy166GV8gvYe1IFDOnxMSaeUdErpGcrOUX6e/PwVGKCGEWrRXF06aWA/tWhu92fl5GrVepvmZN/VOmlnNe83Tb7U1vm9vfXg3TpvhP43S//ssH7MLyuqmfr30YjB6tm96o3b1C5qgvtf34vHFcLmqgICobvLzdWu3Xb03/Ay6N5bdcFo/faXtu3QyURlZyssVE0a6Zy+Ond4LbsrwOHi9uqx5/Tqs3Y0l/n66MUn9Miz2hTr+vVPOq3EU2oUWXOf+OlsjR6usFD73tUwUldeoisvccw6rNtk9zgWrtKksZo0dkwPLqv++LvyZ06w72qvL77RuSMU2cCOt/Tspnde0ol4rVyrPfu176BS05SRodw8+fspIEANI9SkkVq1UId26tzRYY8aonZRE4iFIAoSCFFzlqy0u0N/h3a6vx0lZ92WbfrvS3rhCTvGdfTz0/Sn9dB/Fbvd9eu/aasuOLfmPi7trN76SE896LLtzcjUjA+otpJUUKCvf2Df1WWZWXr9XU17yu7uf82aOCxlUbuoCcRCEAVhjnsI3cIfi5WZRTE40qr1mjbD1n41JgH+euUZdY12/covXlHTn/jXUs3/y2Xb+8o7OhFPnZWkb360uyjYd7Xx6PT13NqxqtQuakLtygDEAFANCIS1WHqGvvvJKUs+ckzbdnpoqf61VG9+aN9bAgP02rOK7uDiNd+wWUeO1fSHvvG+a3rMfjpLS1ZwDJCkfQf1xTfsO4/wyVdatKx2rCq1i5pAHgC7nkCIGjLre8dngKxsPfGisrI9t1Tnzdf/Ztr3luBgvf68OrR15WoXGvXJzJr+0Lw8Pfa8/tlRox/6zQ+MR1IkOUWPPqvcXPadRyg06sU3XNAXgNpFTSAbgN0NAqH7ys3VU9Md2XE0N1ePPa/DRz29YL/6Vt/Os+8toSF64wW1aenK1V62SouW1vSHZmfr/idr6HMLC/X2x/rgc776khSfqLsfUeIp9p0HKSjQs6/oi2/s69nuEtQuagI5AexiAiFqyMHDevRZOwYYrPj8/fgL2hxLoUrSe59q/p/2vaVemN6c5uLxWl962wXD6+Xl6bnX9OaHys5xbv65/0nN/cWNKsnZdJddjW3Yotv/o2Mn2Hcex2jUZ7P18DPV+i3ALhmZ+vYnvfQmtYuaUMWaQGYAu7VOYpRR97J1u+55VNOeUsOIqi/kZIIef177D1GcJV59R8HBGjHEjrfUD9eb03TPIzp+0jXrnJurR5/TtZM0dZIdj6l0iB9/07pNuvsWDRng6MCZr58X6H8z3W4Upd//1sYtGjFUI4aqW7S8auS3spQz+nSWfv3DkVnUA/ddbbduk669Q9dP0cTx8vdz1qfE7dVvf2rR0mrtPmoXNaFW5wcxEmkd2pUgENZxu/fphrt17606b4Tdo1EXFurH3/TpLGVkUpClS8ao519VcJD697bjXZEN9OY03fOo4hNctNqF+uIbLfhLkybq3OGqH15zH338pB57Tl2jdc0VGtTfAQEpM0t/LdXs7xWf6KaV5FSy5v6iub8oLFQD+uqcPurdw1kPhDx+Uj8t0C8LnXKLrwfuu9ouM0vvf6ZvftSkibpgtCO/6YePaukqLV6ug0eoXdQER9aE2p4lSIbkQBAI3V3aWb3wuub+osmXatgg+diwlzKz9Mffmvurjh6n/KzLy9cTL+iNF9Stsx3vatxQb03T3Y8o6ZTL1jzxlN75RO99qs4d1bOr2rZWVDM1qK96YfL1sal6VNmOOD32vCIbaMxIDR6grtF2PNrRJDtbm2K1cq0Wr6g14xulndWipUV3TDVroh5d1bmDOnVQuzbV+tneaNSRY1q7SSvWaNtOp/dQ9cx9V6ulnNGHn+uTrzSwr4YO0oDeahhZxeVs26VNW7V+s7M6OFC7qAl1I10QC4mCMDHEjOMuZrcWEqyB/dS9i9q1UdNGCg2Vn5/y8pSdrZQzOnpCBw9r8z/atkN5+ZQWnCs4WNHt1aGd2rZSo0g1jFRYqPz95Ocno1E5ucrJ0Zk0JZ1SfIL2H9Ke/dqzX3l5dWTzvQxq0lgtoxTVTI0bqlGkIhooNFShIQoMkJ+vvH0kKT9PeXnKyNKZVKWcUXyijh3XoaPauVtn09l3sEPzpurYTu3aKKqZIiMU2UAhwfLzk5+vJOXmKjunqJolJOnIMR05pj37XdDURu2iJtR2JENyIIGQQAgAAABiIYiCBEIAAACAZAhyIIEQAAAAIBmCHEggBAAAAEiGIAcSCAEAAADCIQiBBEIAAACAZAhyIIEQAAAAIByCEEggBAAAAAiHhEAQCAEAAADyIQkQBEIAAAAAtTUiEv8IhAAAAADqfkok+xEIAQAAANTZuEjkA4EQAAAAACAvigAAAAAACIQAAAAAAAIhAAAAAIBACAAAAAAgEAIAAAAACIQAAAAAAAIhAAAAAIBACAAAAAAgEAIAAAAACIQAAAAAAAIhAAAAAIBACAAAAAAgEAIAAAAACIQAAAAAAAIhAAAAAIBACAAAAAAgEAIAAAAACIQAAAAAAAIhAAAAAIBACAAAAAAgEAIAAAAACIQAAAAAAAIhAAAAAIBACAAAAAAEQgAAAAAAgRAAAAAAQCAEAAAAABAIAQAAAAAEQgAAAAAAgRAAAAAAUGv5UAQA4EKtWuiFJ4teL1ul/31FkThMgL8+ebvo9Y44vTSD/QUAAIGwHDOmKTLCvrds26FX3qbkAAAAABAIAQB1S4P6euulotebYzXjfbaRLQUA1DXcQwgAAAAAHooWQiteelM7dlEMAAAAAAiEAADUQtk5mnobxQAAQEXoMgoAAAAABEIAAAAAgCehy6izeHurW2cNGqCWzRVeTyEhMhj04uuK22M5p5+fenVXj65q21phoQoJVmaW0tK0Z7+2btOWf2Q02vG5jl2aLZvZuaO6d1WbVmrSSMHBMkjpGUo+o737FLtd26t6N6bBoC7Rihmk1i1Uv758vJV2VgcOaeMWrd1o31a0aqG+vdStsxo0UFiI8gt09qxOxCt2uzZu0ZlUF6+ewytez24aMlBRTYtW7HSK4vZo0VIdPmqltsQMUp+eahml0BDl5Op0sv7ZrkXLdOq0i0u4+qKaafAAtWujpk0UFCgfH2VmKTNTmVlKOaOjx7V3v+L2KifHQQdTH/Xqrq7Rat9W9cIUGqL8AqWnKz1DySnas1979ungYeXn11AFc953E649INRwxa7y2c3Nzw7+/hrYT/37qHlThddTVpaSz2jfAa1Yo/0Hq7hizjj/2ljaLq8VAGr3WSxmnJFSUOnnENo7qEzZ5xR3bKdbr1fjRpZzTntdu/aUOquNjNHE8QqvV+7Cjx7TV3MUt9emc6QDl1apRpE6b6RiBis4qKLZDh/V57O0/5B9BdisqW6/QW1albvMNz+wKbE0jNSUy9S/T7kz5OZq4SL9skC5eU5fvSmX68Lzil5//b0WLrKpnG+4WqOGFb3+fLYWL69oxdq21h03qUkjK8sxGvXbH/r+p5Irkl7ddfO1qhdmvVi++For1tRQCY8drauvLHr93v+0dkMlH/r5e/LxkaQjx/TE81ZmqBem669Sv96Vr//i5fp8tgPCwMgYXXyhGtSvZM65P+vnBU6v/w75btr+aNbv5unX3+0orvrhevvlotfrNurdT6zP1iJK054q+ef8PzTnR+tz9uut/7u96PWcHzX/j5I/Vfxg+qpto/OOV5WqcsWu8t6s2tnN/c8O3bvqpmsU0cD6X7ft1EefKzVNH7yhkGBJOpmgh592+vm3aqVdw4c7AHUSXUYdr0dXPfaAlSO46ZxRzM9X/3e7bri6ovOH6aro0fs1ZGAlH+rYpdni7ls19txKzvemM9wTD1YUGMpq21r/faTc871pmU89VMmWSmrXWs8+VslH+/np4gv1yH2Vb0j1V2/x8pIwNnKYTZ/l76/BA0qS1Zr1Fc0c3VFPPGg9DZrq3oSxmjSx6J8jhuqBu6ynQVOx3HJd5XvNSSVcTfXD9fQjNl0eOURggB64SzdcXXkarLH677zvpkOknNHJhKLXXaJLHRXNdY0u9c8u0eUu0HzOnXE1vTmOOl65W8WuztnNzc8Og8/RQ/eUmwYlde+ipx8p9/BYY+dfW0rbHWoFgDqALqMO1qC+7rpFPj7Ky9NfS7Rhi+ITlJ+vJo11Tj8VFBbN5u2lh/5P0R2K/pmfr+WrtXGLDh9VRqaCgtS2lUYNU5+ekuTtrduuV2pquR1sHLs0u5xN18Yt2r1Xh44qNVVZWfL3V0SEOnfU6OFq1kSSfH11+w06flInTla+wPB6+s/dCgpUTo7+XKKNWxSfqLw8NYzUwH4ad778fIvK+bopeuvDcpfTtLEefUAB/kX/zMjUgj+1aauSTsvPV82badhgxQwqOq12bK+H/k/Pv1yyg5yxegmJ2hGnbp2LVi+6o5X+wxYG9VdAQNHrtRuVlV3RxeL/3S4/X6VnaMGf2hyrpNPy9lLrlpowVt27Fs124Rht2Cz/AN1wtQwGnU7W/D/1zw4lp8jXVx3a6rKLii62DAZdf5V2xikjs0ZLuPpumqpGkUWvT6for8XaEafEU8rJlp+fwsLUuqW6dNKAvkW//VeHr68ee6DU5WncHq1cq7i9Sk1VYWHRx3XvooH9FRRYc/XfGd9NB9qxS00bS1JoiFo015FjlQfC1i0VEqz0DCtzFmfFjEwdOlKjG+LA/eVWFbs6Zzc3PztEd9Rt15cEqvgELfhL23bqTKqCg9S2tUYPV89uahSpO26yqVicdP61sbRdXisAEAhh/ZdFSaeT9dIMxSeWTD90pNSVyhUTS84fJ07qzQ9KfjKXdPasYrcrdrtiBumma+XtJYNBt9+oR/5r/ercsUuz0Yl4/b5I6zZaXgdkZinzmI4e09/LdNUVGjNSkvz8dM2VeuWtyhfbs5sknUzQK2+V6vZz4qR+/FU74vTofUXdBfv1VtPGpbbU/Ax9x00lWeXYCb3yllLOFP0zN1e792r3Xq3dqPvvkK+vJLVrrYkTNPdn567e38uKAqGkkTGVB8KRMSWvl6yoaM4eXSXp8FG98pbSzpZM37VHcXt1580a2K8o5l12sZo1kZeXtu3QWx+V3FKSl6fY7dq5W48/oPZtJSksVMOHasGfNVrC1dSsadE+MpXGtDeUaVbJs7KVla2ERK3bqJnfasRQhYZU6+OunVySBvPy9PEXWrux1AynTuvUaW3cotnf6bxRld/A45D675Dv5v2PF12VvvVS0ZTNsZrxvoMCYZzOHVH0ultnK4HQ26vkmGZiMKhzJ23YbOWnEFO0kLRrt333aFV/Gx2yv2qgYjtkb9p4dnPns4Ovr26aKq9/u0Zt3KIPPi3pzZ6api3/aMs/GjNKUydZ/iRRHiedf20p7Ro+3AGow+gy6nj5+Xr17VJHcAvNm5XcS5ZyRi+9We5Vwoo1mvdr0et6YRo13OlLs92Hn2n1+ooafAoKNHOOtvxTctlXfN1Wsaxsvfym9ZtAdu/VX0tL/lle35uB/Usu0zMyS2UVc9t26H9flfxz3Bib+ghVZ/W2xJasyYA+lfxk26qF2rYuSVz7DlSyYukZevXtUmnQxGjUzDnKyyu5zohooPgEvfmBlXySl6ev5pT8s7jDak2WcHV0M7uG+/6nUpdHZb+ni5Zq3m9V/6x2rTViaEkhz3jfMg2ay83T/D+0aGlN1H/nfTcdxTy5We0L2rZNSdt48WBIVi/Qzd++o8b7izpkf7lbxa7O2c3Nzw7DBpd0qj96TO/9z/q9zX8u1p+LbVofp55/Ky1tN6kVAAiEddOj92nmR5X8N6r8e8AWLdPxCnu/jDuvpL/KnB+tX0kX++2PkhnOG2HlfhvHLs3hfppf9MJgKPkts2I/L9Dp5HL/utSsoax9G+vznDey5PWPv1RUJqvXa+fuotc+PhXtVoesXkGhlq4s+bihgyr6IPOVqbh5sGjF5is1zfqf0s5a9lD65odyR3k5eLjkmqZllPz8arqEqyM8vOT1cSd3g5xwQcnrv5Zq207HLLb69d95301HycgsiXnRHeTtbTlDcfY7fqLk1lmrgdB84g5XjJtaM/urJit2BSo9u7n52cG8z8XXcysa8veHX6z3T67J82+lpe0mtQIAgRBWLF9V0V99fTXo31aX1LRKhgmRVFBQMk/98KIbb5y0NGc4eFjZ/9751s6G6yGjUctWVjTDifiS83RUcysz1A8v+aDcXC1fXckn/rWk5HX/3k5fvSUrSn44Hzm03OX4+5fs2bw8rVpbyYoVFmr5mkp2hHk+3LqtwpkPlVyoNW9aoyVcTYVmjRJOrd4BAerdo+RDzUe2rI7qVzDnfTcdq7g1z9+/qIuy1Zi3fVfJnE0aK6LMyD3FLYTmY9XUmBrbXzVWsatzdnPzs0NkhFq1KHp96nQld/FlZmn9pkrWx9nn30pL201qBQACISydTdfR4xXN0L5N0U0OkmK323THy16zvoId2jlxaU66YCruxNioYeXzHzte+e+yiUlFL6yOYtehbamLzuzK7trauq3kd+Ko5iUd1Zy0eilntCW26HWzpurUwfpCBvVX4L9rsn5z5Xd7HjtRUX8hSafMflbfu7/UlURZSWY9ssr2a3VqCVdTQlLJ68mXlZShw3VqX3InUtxeJac4ZrHVr2DO+246KRCqTNOfn19JRNwRp8NHS8qkS+dSczZpVBIRXdJftMb2V41V7Oqc3dz87GCeOWO3V/5xFf9q5uzzry2l7Q61AkDdwKAyVtj7HEJzlR7B25udA46fsGmZ5r1QLIa2d+zSqqZ926Inm5uehxsYYKUDmO3XQ+ZnuPIUD7bp4yNf35K740xatih5bcuQg/n5On6y6Jdjg0Etm2vPfieunqTFy0tGCR8Zo93WHktl3rVpqQ39RRMrW7EcsxFKk05VNrNZxit7keHUEq6mf7YrP7/oKq1llF59Xn8v05oNind021Hx7Z2S9h9w2GIdUsGc9N10rN17S/ZU12j9+GupsG2aXlCoXXtkNGrX7qKHE3SN1gqzFukuru4v6tj95Q4VuzpnNzc/O7SMKnltdWBbC5XO49Tzry2l7Q61AgCBEFakp1cyg/lziiZfpkmXFr22ejtB2YkWZ03HLs1e3bvo6iutdCksjy2/X2ZlVT5PYUHJa28vWVxfmQ+kZuPDoJNOlXQlCglx7upJ2r5LCYlFT5ca0Ecz51g2AJoPJ3MyoaIHGdu+YuYDPGTaM7NXmQs4p5ZwNaWm6dffNXF80T/rhenSCbp0gpJOKW6P9h7Qrj2OuVoKC7XvOtVGDqlgTvpuOlZurvYfLGohb9dGAf4lTc3FDYYHDxV1KdwRVxIIzXU1azB0zYgyDtpf7lOxq3N2c/Ozg3lnB1ua9JNTZDRWdKefU8+/tpS2O9QKAARCWDtjZVcyQ0hQqTOEvcO6+Ps7cWl2GTdGky+z7y0GG3ooFxqruwuCguzYHWWvMyo+SVd/9SQZjVq8QlMukyRfXw0dpD/+LjWD+cgrtjQP2rtihYXuW8LVN+83+fnpwvNKfR0aRqphpGIGF4XYNRu0aGm1+nmaX1xmZjls5R1SwZz03XS4HXFFgdDbW506lPTi62J2A6FF2Auvp+ZNi8bPMBjUpVPJ7yYVj+fhJA7ZX25VsatzdnPzs4P5gSvbhm0xGpWbW9FZ0qnnXxtL2+W1AgCBEFVRXocZW8+aBicuzXa9e5Q638cnas167TugU6d1Jk15eaU66rzynMvud7f1oWSGml6x5at0+UVFD+gbGVMqEJoPJ5OfrxVr3bo+u2EJG42a84PWbtD489W3V8lNPsUiIzRhrC44V78s1M8LqhuP3U1t+W6aYt6lE4ped+1cFAiDg9S6pWUOjE9QckpRF7uu0UWBsGVUSSx3SX/Rmv+u1YqKXYtqYDWPb646/3K4A0AgrPXMOwe++YE2bXWjpdnuqstLXv+yUHN/rujEGeBfoyVsPrZKUKBNbzHvrVTp8C0OkZ6h9Zs15BxJat5UHdtrz76iPw3sV7I+G7fq7Fm3q8O1ooQPHdG7nyggQNEd1LmjOrZXm1alLuB8fHTpBNUP12ezqrgH7S0EvpsW9h9UTk5RO0lxX9DOnYoulHNzSz17c0ecYgYVRcc/lxS9MP+rh3B2xa7DNdC8n4ItQ1sZDJU04rnq/FsbawUAAiFKMX9SXKNI91qajVpGqcm/v+nu3qvvf6rknFrx49cd7qzZrReRETa9paFZ0dl1n0x1/L2sKBBKGhVTEgir0F+0hjm8hM17glX6o7mPj5VfwcuTna2t24pGC/TzVXRH9e+jQf1LrvNGxmjVOuvj+lQszSyoN27oLrvGzb+bFgoKtHufenSVpBbNFRqqs2dLkqFp1JmygTC6o7y8VFhY0l/UaFTcHs86jzivYtfhGmh+4LJlQLUG4ZU04rnk/FsbawUA98djJ2qa+ePgOrZ3r6XZqJXZIJPrKntSU/OmRR0ja8yRo9ZXtYKAUTzygdGoI8draD337tfRf0ex69+36M66llElw8kkJpU80t2tOLyEzQc1rfSX+/rhVVzt3Dz9s0OfztRDT5cawW/wgKosbf/Bktft2rrLrnHz72ZZxS17BoO6dpLM2v0sGv12/vvPoMCi1o/iR7YcOmLTM8TrKsdW7DpcA48eKxVcKw+3lR3cXHL+rY21AgCBEJZ27SkZwrFbl+oO7ufYpdnIfHzFSgdy6NW9pkvY/EFPXaMrHzinZ7eSFqejx20abMBRFi0reuHnqyEDJYvmwZU236FXy0vYfFCWiAaVLK36F14pZ/TVnJJ/RjWrykL2mD3LMbpD1WOqm383nV0Dze/96xKtBvVL7iizeG54yhmdiC+pdaaBSS2yYtW457fMGRW7BrbUnc8O+w6WOihVqtLVc8n51yWHOwAEQjhYdrY2by16HeCvC85zo6XZyHxIgIpHjPTz1bkjXHD+K771yN+/qJtZBczXcMPmGl3V1etK0tHIGPn7a/C/nUgLCrV8tftedzq2hE+cLHndvk0lSxsx1AGbcMzsJ3Mfnyp+9YpvGfLy0rgxbrFrHP7dzMktee3rhDsMjhwradzr2rmkv2h6hpWnwBUHv67RpZ4/Uc0bCJ29jTWp4opdA1vqzmeHU6d1+N/eDZERpe5BLSsoUAP6uuP51yWHOwAEQjjevPklv9RedIGiO7jR0myRZPboud49Kppz8mWVN/g4w19LS15fdpHqhZU754C+6vbvZUF+vpbU7D172Tlavb7odVQzTZ1U8hvzlthSN6i4G8eW8In4koFqOncqdcOhhUH9HVPDze/6q/Jo7L/9UfJ6zKhKri9rhsO/m1lZJW0g9es7foWNxpJ+0Y0iS9L+zjgrzVnFwa9j+5Kty8/X7n3VWgdnb2NNqrhi18CWuvnZYenKktdXX15ROrrsIpvub6z586+rDncACIRwsKPHtHBR0Wtvbz14T+Xd+kNDNWGsbprq9KXZYteeksEe+vS0/jOql5euvETnjXRNCa/boAOHil6HBOuhe60nli7Ruu36kn/O/9MFGay416ik4UNKXi9Z4dZ12LElbDRq7caSmnPztdYv1Pr01M3XVrJiN03VxRdWFFAl+ftrstlAiKYxGKrgwKGS3WQw6IG7NKBPuTP7+WrcGKc3iTj8u2k0lrTfNmtSScFWjXmHz+L+wFYb/XbuLrr49vFRm1ZFE/cdUG5udUOps7ex+hxSsWtgS9387LBsleITi163iNJdN1u/iXHMSI0Z5YKzuUtqBQCIUUZd5dsfFdWsaHg9f3/dcZPGnqvlq7V7r5JTlJ0tf38FB6tZE7Vqoe5d1bGdvLy0bUdNLK1S2dlatExjRxddB999i5Z21vLVOnZc+QUKr6eu0Rozquiu/X0HFBaqRjU7DGNBoT74TM8/UXSXUasWeukZLfhLm7bo1Gn5+CqqqWIGa/iQkkHk9h/SvN9c8+vA3v3q0K7UxNPJ2rbTrSuww0v490UaNrgoB3bppGce1c8LFLdXmZkKCVbb1ooZpP59JGntBvXrXe5P+xH1NWKoLrtI+w8qdrsOHdHxk0pPV06u/PzUMFJdozVmZEkj5Il4rVlf9XKY+a1atywKJ36+uuc27dytlWu1e4/OpMloVFio2rRS9y4a2E9BQZr7s3P3izO+m9t3qUXzouv4e2/XDz/r0FFlZTnshjSr2W+7tecKZmbq0JGSKFjB2+3l7G2sPkdVbGdvqZufHfLy9NlMPXq/vLwkqV9vTXtK8//Utp1KTVNgoNq20nkji+4w3Bmnli0qbyes4fOvCw93AAiEcLDCQs14X9dO1siYoiltWlle6Lhqabb44Wd17lg0oJzBoJExJR9tLiFRb36gJx50QQnHJ+ilN/SfexQaIkkhwbryEl15ifWZ9+zXG++qoMA1leHv5ZaBcNmqWjDQhWNL+GSCvvlBUycV/bNVC917m5XZ4vbqky/Vr3cl62YwqH1bta9s8M/kFL39oXLzqnV9Of0N3XObuncpmtKlU8njEFzC4d/NRUs1erj8fCWpYzs99oDlDN/N06+/V6siFT903uTUaSUmlZsenREInb2NjlL9il0DW+rmZ4dde/TRF7r9hqLfqpo0tt5Yl3RK73+ql5759yRb4EbnX1cd7gDUYXQZdZn8fH02SzPeL7nN3X2WVqnsHL00Q7HbK5pn4xY985Irb4Tbf0j/na6NWyqaJzdXPy/QyzNq6GnpVq3bWGrQ/MJCLVtVO+qwY0v4z8X64utyu/8ZjVq8XC+/6ZgLGqNRq9frv9N1/GR1F5WVrdff0cxvSz2Z0IUc/t1MTNIHnyrLmaPvWoS6CjLejl2WG3vgoANWoAa2sWZUWrFrYEvd/+ywep1ef1enk8udYWecnn1ZqWlFyVmlR0J2+fnXhYc7AHUVLYQutjlWm2MV3UHduqhTB0XUV2iIfP2UlaWsLGVlKz1dJ+J19LiOHCs1VlgNLK1i6Rl67R116aQhA9WxncLD5eOt1DSlnNGOOK3doGMnXF+8Saf01odq1UL9eqtrtCIaKCxU+flKS9fJeMVu14bNOpPq+p8G1qwvuaMmdnttuu/fsSX89zJt2qqRMereRY0bKThI6RlKTtH2nVq+RvEJlS/hrY/UonnRf82aKixEQUEKDpKfn7JzlJ6hY8e1d7/WbtSp0w4rhIJC/blYy1apdw/16KI2rRUWquBg5eYqI0PpGTp1WnsPaO/+Ug8ucx6Hfzc3btHe/RoyUF06qXlThYTI36+SZ3bbGwjNx6rdsavcOffsU35+SYfh3XtLRkmpJmdvYzU5sGLXwJa6/9khdrseeUYD+2lAXzVvqnphysouGj951Vrt2S9J3t7y87MpENb8+deFhzsAdZIhZpyRUgBc66mH1fHfXqMz3tfmWIoEAFypRZSmPVX0evFyfT6bIgFQZ9FlFHCxZk1K0mDKGUaBAwDX69S+5HXxoMoAQCAE4HjDzJ42sWyVCgspEgBwseKnYkras4/yAEAgBOAc/v4ljx8sKNDi5RQJALjY6OFFA6VK2rtfJxMoEgAEQgDOcdEFJc+5WrtBKWcoEgBwovvuUHTHimYYPqTkEThSyaPnAaCuYpRRwAW8vBQZoVExunBM0ZSCAv34KwUDAM7Vvq2e6KWjx7R6vfbs08lEZWbK30/h4erUXsOHqF2bkpnXbtSGzZQZAAIhAMe59zb172Nl+rzflHiK4gGAmtAiSpOiKpln2059OpOiAkAgBOB8q9bql4UUAwC4hcws/b5Ivyxw2IMuAYBACMBSYaEyMnTgsJau1MYtlAcA1ISnp6lrtNq2VvNmRQ9zDwqUj48yM3U2XYeOaOdubdiizEyKCoCn4MH0AAAAAOChGGUUAAAAAAiEAAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEAAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEAAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEAAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEAAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEAAAAAAACIQAAAACAQAgAAAAABEIAAAAAAIEQAAAAAEAgBAAAAAAQCAEAAAAABEIAAAAAAIEQAAAAAEAgBAAAAAAQCAEAAAAABEIAAAAAAIEQAAAAAEAgBAAAAAAQCAEAAAAAruJDETjV/xJ6OnaBNzeOpVQBAAAAOIQhZpyRUnC31GcX78iCyCeTzafsi+9x/+e/u21xNa1/6OPbB9eiFUatY0sdc3Y9pJ7XpKtiXp8y9HXzKbOWP/ztqvs4ggEAUClaCCXp0zsHNKp3zGLi92vu+WrpY1azX/3bU/2ic82np34elh3r7yab0ypvZ3FGpUWxDvAyFHRruaZ7qzVdotZHhp4IDUwJ9M/IzAk9m1k/MS1q+5GB244M2XWsHwUFt/XBrcOiIvaVnX77RyuPJ7elfGpGZNiJ1g13tWq4u1XDuFYNd7WI3OvrXepEtnr3uOk/fmLLopo3ODC40/zo5htbRO4NC0wO8MssKPTOzgs+ldbscFKnLQeHr987JiMnjDIHAAJh7XZRv//9uuGmVw+cV6u3wqL1knxYu3h75Y/u/t3lg95tWv+QxZ/CApPDApObR+zv3WaZpIOJXb5bfe+qXROMMlBucCsdmm61mgYljer+/cxlj9S9Tb5r7CNje880n/Lqzx8s33mxC1epVcO4d28eVf3lhAcn3XbeU0M7/1L2YOXnkxMWmNy28faR3X7IyA77dvV9P627jSMSABAIazF/36wP+ww6eyCkLm2UeT4kHLq5BiEJj0y8rUvUeltmbtNo5yOX3L62y08zfnsrMyeU0oP7GNX9+/L+NKLrD7OWPUxmqEUHpVemXtw4/EilcwYHpN046rkWEXveXvAG5QYAbo5RRisSOCjLu0FBXd26/yX0LP6Pfe1umoQfnnHDWBvTYLGBHX9/7brxoYFnKEC4CR+vvGFdfi7vr43qHevWcg2lVFvccf5jtqTBYuf1nDMk+je7PuKFKVf++lgz03+dmm+izAGgJk7WnrzxxUEooiDZ6gwGb4VckJk6O9RzikLObzk8mdJ6wvQTfPcqEOCX8eTlNzQISajCe1tE7H34ktv+O+frQqM3JUk9dLm+7RaHBSZXMMOo7t9vOzKYgnJ/DUISzunwp8XEvSd7frb46f3x3QP9MgZ0+PPGUc8H+qWbzzC298xVceMpPQAgELpv+Kn80rxfdsbfQfnx3h5YPvQpdZXrRkxr1TCu7PT1e8/7fevUPSd6ZeTUCwtM7hy1YXzfz8s2sPRqvWJC/09/Xn8rJQmXq6C/qMmQ6Pkf/DE9Nz+AsnIqo9Fw6mzTw0nRhxM7Hz7V6XBSdMemW+4c+6jtS2jXZJvBUGg+JSs35LnvvzqT0dD0+vctU70MhXecX2owtvZN/qHwAYBAWPtCYCkGhVyYceazqo+WZvA1+vfK8euQ59sy3yuk0Cuw0JhnKMz0yk/wzjvgm73Zv+B0zaVNu1amvGZDH6+80T2+G9bl55aRu0MCzpzJjDyU2GXFrouWbr+00Ohd6fjv1XwkQKuGcef1/KZP26WRoScNhsJTac22HBw+b93tSWnN60ZdbRCScH6v2ZYXczK8v/Dl37deUzwlOb3xqrjxq+LGTx4y4+phr1rMf/nA9xZuvtb8ItsZRerjlTeo08KerVd0arY5PPhUSMCZ3PyAs1n1DyR2jT00dOn2yxw1zKBBxt5tl/VqvTy6+caGYSdCAs94GQrSMiPOZEYeSeq09VBM7KGY5PTGdi3T3ocHOGMdgv3Tnp8yuUPTreYTk9KaP/H19ydTWteByhwSkNq//SKLCLHl4PDBneYXTwn0Sx/UaeGyHRMrqWzeeWN6fj0k+rdWDXcH+aelZkQeTOyybOfE5TsvNhorv/dhWJefH7r4DvMpS3dc+vov71rMVs3BYG4c9dzEcz60+qeHLr7DYgW+XPr43DV3l1SGgLSh0b/2brOsReTeBiHxAb6ZhUbvtKz66VnhZzIjj51ufzgpes+JPocSo6vW+H/kVKcb3i3VA7N1o532VleLKfvie5jSYLGN+0eVeddZrrQAgEBYO3OgUcXDHPj3yPFtmZ93xP6yMihoWFbweZleIaV+VTV4G70DCrwbFPh3zg25MCN7q//ZH0IK0518P2f1Vqa4JJ/p8sOjE281b7+KDD0ZGXqyX7u/x/f97NWfP3DeFngZCq4dMX3iOR95GUpu7IyK2BcVse/8XrNf+enDdXvH1IFKe0GfryzGgpf0y4abzdOguTmr7m/ZcHdM6UH/woOThnf96a/Yyc4r0vN6fnPNsFcs+rX6eOcF+Z9tHH5kUMeFU4e/PHf1PT+svbOaQ4YMif7t2uHTmzU4aDE9MuxEZNiJ9k3+GdX9+8TUqJveX++8neKMdQj0S3920tUWafBkSusnv/kuMTWqbhyBh3X5yaIyr9s7ZuWui8wDoaRR3b6vOBC2brjr0Ym3No/Yb1Hy/dsvmtDv07K5zqZjvNGNRrIZ3f27W859OjjAInHlmY6uknq1XmGa9Ob8GX//M8klK5mc3qjsrySWUwzGSt8FAHA3dXZQmWqOlWLxUMGQ8Rl25y8fY/jNqaET0y0CWNmcFtA7J+KhFJ+ofCeGQQetjHfDgvemjLDam1FSh6ax066+rHG9I87YBB+vvIcuufOyge+bR5difj7Zj068pUXknjpQdU2PkTCXmx/wzcr/VPCWL5c+XjZ09Wq93ElF6u2V/9DFd9574X8qvssx2D/tupEvPnXF9T7eeVWst4bCey588NGJt5ZNYjXGSesQ4Jfx7KSrLcbMOHa6/aOz5tWZNChpVLe5FlNW7Lp484ERFgPh9mqzooK61CJyz4tXX2GeBs11arZ52lWXV+mw4y6BcEj0b/eNv69MGnQ7u0/0tWjzb9dkW3hwkvmUvm0XW7xr84ERXGkBAIHQBTmw+sNmZi4LLDxbUjh+HXP9Oth3URt21Vn/rrm27oZ6hfVvTfUOL3RSsThmZbxU79o0r9CKVjIy9GSltwxVTetGu4ZG/1pRvPHOu37Ei7W9Agf4ZZS95Wbj/tEZ2RX1vUw40zLuWF+LiZUO3ljlIr1z7KPDuvxk4xb1b//XPRc8WLXSuH3Mk2N6fu3aPeKMdfD3zfrvlVM7R20wn3gosfOjs360t9OpO2vW4KBF4s3ICdt8YERegZ9Fy7OXoWB41x/L/dni4jsrHpYmMuxEFQ477tNCeN2IabVih+bkBZp3/pcU6Jf+9BXXdmuxNtAvvX5w4tjeM68fWWpbsnJDvl19H1daAODm6k6XUcc+O8GYa8j4Kyj00pLR0kLGZyTPCLf1gq9HTkCfHIuJ2Vv8MxYFFSR4G4KMAb1zQsZlGPxKetd4hRWGTkw/83mYw0vGUSsTeE62bwvLlsOcWP/034NuMWxpEBo/vu/nlwz4yIV1oF/7xfWCTqdmRjjlom3ki5cPfM98ymeLn5q37g7HfkrD0BPeXpaFvOdE70rfuOdk785RG82nNAhJ8PXOzSvwc2yR9mv3t0VAys0P+Gn9bUu3X5qYFhUacKZ322VTh79UPzixeIZR3b9ftnOivQ0FvVqvuLDPFxYT07Pr/bj2zrV7xiaktvT1zomK3Ds0+jeLm74cyBnr4OeT/fQV13VrsdZ84t6TvZ6e8016dj1nRY4aqb0WRnWzDGlr94zNL/CVtDLuopHdfig1c/e5VtfnvJ7ftClzq9uS7Zd/v+bukyltTDfcXjHoHYvBTmxRaHT876GfLX76s8VPy557ERuHH2la/5D5lE0HRs5Z+cDR0x1ycgODA1JbROyLbr5pYKeFnZptdvl5dt6620MCzlwx+J3izqIdmsZOv+ZSqzOnZDSa/uMnCWdacqUFAATC2pQDzWWtCgwaUfIcQt9Wef7dc3K2+dvy3pDzMy0DWKx/6pdF+cqYZshcFliQ7BV+U5pFcvNpmp9/0sE7xVErExSTZZkGd/qd+SJMRn2g/pK0W3ML7r580LvO293bjw78cskTBxK6hQUmXzH47Qv7fGn+Vy9DQcdmWzbsO7f21ufQwJSyE0+dbVrpG0+fbVJ2YlhQstXp1SnSq2Jet1jC9B8/2bh/dFGVyAv8K3by/vjur19/oY9XSaP65CEz7A2E1wx/uez15SMzfyoebSU333/38b67j/f9ce0dVw17zRm7w+Hr4OeT89Tl1/dotdJ84s5jA579bqZFL8raziCjReSTtGLXRaYXmw+MyMgJMx+kpHXDXW0b7ziQ0NXiLeP6WgbylbsueuPXt02vE1OjZi57JCcvcOrwl+wPhG4xdnS9oNMWU2b8+nbxTzCpmZGpmZHbjw6cu/aupvUPXXrOB7l5ga5d4ZnLHl2z+8KJ53wQ0/nX8nJ4SkajhZun/rLxloq7NgAACITuGwWLklKBMn4PCruqZIS0kHGZOdv9y9xFb8m7fqFPc8tGnvRfgy3T1Db/vMO+vq3yzK+h/LvmOjYQOmplvMIKfZqVWc5vwRalMWzeHGMfg8Hf6Iw9sudE76e/mWNq8jp1tukHf0xv3+Sfjs22mM8TFbGvVgdCq/cRZecGVfrG7NzgshOD/NMqDoT2FmlEaLzFIChxx/sWp8FiBxK6Hkzoaj5ndPNNoYEpZ7Pq21gOEaHxZdtDPvzjRatjb6ZkNHpv4SsO3xcOXwcf77zHL72pV5tS93bGHhr6/Nwvc1x9le9wXVusa1TvqPmUs1nhsQdjTK/zC3zX7Tnfop/nyG5zLQJhg5CEsncsz1r+sMWUeetuv/Sc9+29B88ZLYRVUHYk3nZNtln99eRkSuv3fn/Z5Ssc4JfRt93izlEbK2iVDQ861aPV6n3xPcs7Go/p+fU9F1bek/y1aydYnX76bJPr390sAIAnB0JnR8FiWRsCgkZl+jQpaiT0aZIf0C87e0Mlz8vybWt5t2FBknfBKSu/Rufs9CuVwSTfdnla5MhNcNTKWPxJUsEZr/wTlvXHmGvI3e/r3yXXGbvjq2WPWXSA3H5kkEV6CarlQ5xbbSYK8Mu05SrNSgWurNHJ3iLtWrqjoynp/fpYs0pXz2AobN/kny0Hh9scJyw/KC2rwZo9F9RspHHwOrRuuKt1w13mUzbsO/eleZ/k5vurzil7U9/aPRfkF/oW/3Nl3ASLeYZ3nff54ifNG+4sfn2QlJgadTy5rcXEvAK/7UcHndPhD/tW0T3uITyR3CYtq4H5TZLPXHnN9qMD953seTKl1cmUNseS251Ka+YmuzUqYt8zV17TOPxIpd/3bi3XdGu55u9/Jr2z8NWCQk984jEAEAhrdw40u2JQ+oLg8BtLfngOGZuZvbmSQOhVz3LMxvwk632TygYz71AHjyvjqJXxCjWWDZbWl5PklI5YOXmB2w4PKnuBbjHF3ye7Vn8h0zIblJ1oGne+YhGh8VaWltXAsUVq9VNsZDEaob2bcyChq7Fmm3ScvQ7bjwya9sOn5hmpzvDzyRkcPd9i4vJdpe6g23JgeEZ2mHmzXv3gxN5tl20ye5Bd/ZBEi4XEn2lt9RNr72MbjUavH9beecPIF8zTVPeWq7u3XF08JTUzYsfRc1buumjNngtMN2G6RLB/2vOTJ0eGnTCfuDJuwo9r7zx2ul2gX0Z0803Xj3zB/JbI0T2+Tc+u97+/n+FiCwDcWe0YZdQhA4dWMYf842/+BELviIKgQVmVlGmAZXYy5ln/KdpYpiHNEOjgzpaOWpmyvUCNueUsJ8dy+iXp71V/9yWmtih7z4+1EVOMtfoLeeps07KbadFkZ1XHppbzpGQ0qrjpqQpFWvbJ1Lazq/G27Adl5tT0zUjOXoeOzbZElx4HqM4Y2PF3i9JLy2qw7fBg8yn5hb5ryzS3WoxDE+iXXvZXjPJ+3bB3Ja32ePT3zar54pq39o65a+6u4J7GekGnB3da8PAlt79788iWkbtdtVvH9f3cIg2u2zvm5Xkf7T3ZMys3JDm98erdFz7x9fdZuSHm84zv95nFuwAA7sbdWwhdlQPNpc8Prn9Hasll4pjM/FMVNYIVZlsmIoOv9ZRiKHPtbcxycC8mR61M2ZhnKOd3avPRSsvuypsbx1YxmedbaZgtLKy5YSG+XPLEl0uecPanZOWG7D3Z0+LWtX7t/g72T8soP400qnc0OmqTxcSyrX/VL9KMaiQiu2p22Q8K8q/pp7Q5ex1Mw40+9c2c3Sf61I3aW16ukxQWmPzTI5WPNjmw4x9B/meLO05bRIsKAlulQa7sQyb8fHLKzlZpZ0hnMMrw5dLH/4y9anT37/q0Xdqm8Q7zAZnMNW9w4L9XTr3j4xUu6Wbcv73l/QwLN19nMSUprfmm/aOGdv6leIq3V37ftkv+2Hq1+Wx/xl71Z+xVVj/lhSlX9mxdNOrSg1/9uvt4Xy7UAMBzA6E7REGT3N1+uXt9i59D6BVW6Fdhx87CVMtLap+GBVbn9I60nF5w1sFtto5amcI0yxXzjihnOeUsv3i3ehcU8MWrwNaDwywCoZ9P9pShb1TQ7er6kS8ayjSNbj003OHrlpLeyGLKn7FXvbPA8SN8lh0Lp23jHQZDYU32GnX4Ohw91TEjJzTa7NF8gX7pz0y6+vHZPxxM7FJnKnB4cFLvtsuqHJKHRP/2V+wU0z/PZDS0mKFJ+CGrb7R4ckNZZZu+6wWdKptay7a015iTKa1nLX941vKHvb3ym9Q/3Lje0cb1jnRoGjs4er55c2ujescGdly4fOclNb+Gjeods5iSmNa87GyJqVGVvhEA4FbctMuo+6RBk/T5pYdwrLCxI++gT9mMVDZuSfLvbNlNM2+/g+8PcdTKmPebLQ6EZZdj8DP6tc/je1UdC7dcW/bi9aIBn5zfa7bV+ScNeTPG7Pf44itpqw89q6btRwdaTOnbdnF5rRnVsaPMB4UFJg/quLAmd4TD1yEnP+DZ72YdOdXJfGJIQOrzUyZHReyrMxV4RNcfvQxV/9HHfKSZsk/gbFTvWPMGBywm+nrndmuxpuLFln3+Qadmmy2GYrp2xHQfb8dU5rJDmNr+pMSCQp/jp9ttPjBi4ZZr317w+n/nfG0xQ4emsS7Zs7ll+hQ0CjtuS26sk8MmAQCB0LlR0N3SoKS8Q7452219wHdBsnf+ccv4FDLOchBI/665vq0tLz5ydvg5ds0dtTKFaV5WljPWcvTL4DGZTnrmhOc4fbbJn6W7V0kyyHj3BQ89dfl1/dr9HRaY7OOVVz84cXCnBdOvvuyaYVaedvDD2jud8SSDU2nN9sd3N58SERp/7YjpFbylWYODN49+xt6nU54+26RsR8rbz3/CakNQSEDqbWOecMaOcPg6pGfXe3rONxZNKPWCTr0w5UqXdFZ0hrLji9rF/HkVyemNDydFW8xwdZkKP/GcDyt95sSx0+0tD1YBac9NmtI8Yr+Pd16LiL3/N+7+8n5zqUr4L/PtaxCSUN7Mz0+Z1L/9IkM59z+nlGkmtTqkcA1IKtMeeH7vWRZTIkNP9m232GJi2TZDAIBbcaMuo26YA0tdyc0P9u+aa+ONUOl/BoXfUOoCJaB3joxpGYuCChJ8DEGFAb1zQsZbntRz/vF3+FPpHbgymSsCwyaXGhckoF+2sUCZi4MKTnl7hRcExWQFjcjiS1V9Xy59rHur1WVHjxjQ4a8BHf6q9O2xh4b+suFmJ63b7BUPPn3FdRaX4y0b7p6/6YY9J3qfzQoP8MsMC0xu1TCuY7OtA9r/2brRLklz195l7wfNWv7w85Mnm0+pH5z4xvUX/LD2rrV7xiacaenjnduswcFzOvw5od//MnNCP/rzRYdvrDPW4fTZJk/PmfPy1IvNn0geERr/4pQrH5n1U8XPjXR/rRvuatNoZ3WWYJBxVLe5c1bdb/rngs3X3XH+Y+YzxHT+Jb/A7/vV95w807p+cOL5vWZfOfjtShebktEo/kyrJuGHzSd2jtr44a0xTvlZJ91yP47tNXPrwWFHT3UoO65sdPNNvVqvOH22yerd43Ye638woduZzMjs3KAg/7Ptm/wzdfjLZatQFVbJ2yu/0ts4B3eab/EUmRd/+GztnrGm1xv2jTYf+1TSoI4LH7r4znnrbj+e3NbfN8s0yqjFUEBGo5fVxyoCAAiEtSkKmuSf9MneFBDQz6anGuT845+91T+gV6lBCwL65AT0ySnvLYVnvc7OC3HGmjtqZbLWBwQOyfJtUerx9IHnZAeeU90nPbTK2/m/hJ5VHm+m7snKDXn++y9ennpJBa0K5Tl6usPLP31cwYiF1bRh33l//zNpdI9vzSf2bbukb9sljv2grQeHLdh83YV9vjSfGBKQet2IadeNmGYxc2ZlT1x0q3U4ntz2mW9nT7v6cvNL58bhR16YcuWjs35MzYysvVW3bPNgRnbYte9szc0v92k9D118x7AuP5tPGWkWCP+MvWps75kWIXNkt7kju821d93+3nbF1TGv1Uw5lB0KpVmDg2/fVPKU9uy8oCteK9VPOCI0fkK/Tyf0+7TSha/fO8YlO/fP2KsvPedDi+fHDOvy07AuP1Xwrj+2Xl2rqzQAeALXdxmtFWnQJH1hkGy8NcaotNmhubts7f9ZmOZ15uN6BSnO2R2OWplCpX4VVljhsDcFZ7yy1gfU+ZpQA+LPtLr/8993Hetv17vW7hn74Je/nc0Kd+q6vbPw1ZoZ0+LDP18sHl/EVZy0Dvvie7ww9zOLm0WjIvY9P2VySEBqbT2dGAqGd51nMXHJjssqSIOmmFE2OxUPvZNf4Pvqz++fzapfwRJOnW26eNsVla7ez+tvrfgJ7wcSuq7ePc4hRRF3vG/Zzq4O8fvWaw4kdHPJ/s3IDnv15/ez84LsKofPlzzJ8RwACIQVBYDalQEKTntnrbX1vixjniHl43pnfw4pzPCqOK1lx/qffrV+3lEnttY6amUKkrxT3g3Pj7f+17yjPinvhhemWn6EMb/OVgmnSk5v/Pjsue8tfMWWh24fTOzyyk8fTvvhUye1lZWqBoU+r/78/pu/vZlkbYxBR9Zbo9fbC15/ed5HLnzsuPPW4Z/DQ1/7+T2LMUvbNNr5zKSryz5/r1bo3WZ52TbtsjfEWpbDoSHxZ1pZTDRvaTx6quPjs+ceP92uvGj9+OwfElIrf6ZFVm7If7+dnZze2Opf1+y54Imv56ZlNnBUabz+y7uObRnLzff/dtV97//+kgt38T+Hhzz01a9lB5cqK7/Ad96625/65tsaOCIBAKrJNV1Ga+9Ff/ofQQEDsst7lF/ZfJW5JDBrVUBArxy/Dnk+LfK8Qo1egYXGPENhhldBonfuft/sLf4Fp2rkYXoOWpn8BO/Tr9YPPCc7oHe2T9MCQ2ChMd0r74RP9mb/7E0BKpR3uOVgeoV2PkuDR1OUlHah7+9br/kzdkr3Vmt6tFrVJWp9ROjJ0MCUQL+MzJzQtKz6SalRO46eE3t4qL1tidX397Yrl2y/rH/7v3u2Xt6p2ZbIsBMhAaleXgWZOaEZ2WEZOWGpGZGHk6IPJUUfSuxy9HSHKn/QyrgJq+LG92m7tHebZZ2ab2oYdtz0QamZEaaPiD08dOvBYU7dWCetw+rd497//aW7LnjYfGKnZpufvuK6/347u+KGNTdUthvn3pO9Kn2ihlGGv2KnTB1eKufEdP7547+ezy8out3uUFLnuz9dPKbn7JjOv7aI3BPsn5aaGXEoscvyXRcv3X6p7R2kj5zqdMfHyyf0+/ScDn80a3DQzyc7Jb3xrmP9/t525ZaDDn5My8HELnd9sviC3jP7tF0aFbEv0D+9vPF4b35/bdvGO9o03tG20Y4m4UdCAs6EBKYG+6fKoJzcwOT0JkdPd/jn8ODVceNSMhq5fC8fSuz82Kwf2zbeMajjwvZNY1tE7A0JPBPgm1lo9MrODT6d3uRIUqdtRwat2X1hamYEx3AAqBUMMeNqekxImoDqcn3yMUY+newVVioTJs8IzztclcdpcFchAAAA4FQ12kJIFKz11aV5ftCQrPQFwYXp1hv9QiZkWKTBwnSvvCO+1akwxEIAAACg1gdC0mAdYPBS4ODsgP45OVv9s7f75R/xLTxrkEFeoYW+rfIDh2SVfSp95tJAGatbc8iEAAAAQG0NhETBuhYLfY0B/bMD+lf+tIn8Yz6ZSwMdVYWIhQAAAIBjOX2UUdKgx8o75pPyQT1jvoG6BAAAAHhiIOQK3jMVZnil/xacPKN+JU+5oEYBAAAALuWsUUa5cK+j9UU+jQp82+T5ts3zaVzgFVxoCCr0CjAacw2F2YaCZO/8Yz65+3xzd/gbnfzYCLqPAgAAAG4aCEmDqAFkQgAAAKCaHN9llDSImkFNAwAAAKrJkS2EXKDDJWgqBAAAAKrGYS2EpEG4CnUPAAAAcGUg5IocZEIAAADAEwMh1+IgEwIAAAC1UbXuIeQSHG6IWwoBAAAAG1W9hZA0CPdEzQQAAACcGwi55gaZEAAAAPDEQMjVNsiEAAAAgCcGQq6zQSYEAAAAPDEQcoUNMiEAAADgiYGQa2uQCQEAAABPDIRcVYNMCAAAAHhiIOR6GmRCAAAAwBMDIVfSIBMCAAAAnhgIuYYGmRAAAADwxEDI1TPIhAAAAIAnBkKum0EmBAAAADwxEHLFDDIhAAAA4ImBkGtlkAkBAAAATwyEXCWDTAgAAAB4YiDk+hhkQgAAAMATAyFXxiATAgAAAJ4YCLkmBpkQAAAA8MRAyNUwwLcAAAAAHsiwu18PSgEwublxLIUAAAAAz+FFEQAAAAAAgRDwdHQcBQAAAIEQIBMCAAAABEKATAgAAAAQCAEyIQAAAEAgBAAAAAAQCIE6ikZCAAAAEAgBMiEAAABAIATIhAAAAEAd4kMROEPHDbEUQp2xnCKAOxk2njIAAAAOY9jdrwelQAgEQDgEAAAEQpADAZAMAQAAgRDkQAAkQwAAQCAEURAAsRAAABAIiYIAQCwEAAB1BI+dIA0CqJuW/0YZAACAStBCSBQEUMfRVAgAAMpDCyFpEEAdR1MhAAAgEJIGAZAJAQAASqHLKFEQgAeh+ygAADBHCyFpEIAHoakQAAAQCEmDAMiEAAAABELSIAAyIQAAIBACAAAAAAiEHormQQCeg0ZCAABAICQNAiATAgAAAiFpEADIhAAAgEAIAAAAACAQegSaBwF4MhoJAQAgEJIGAYBMCAAACIQAAAAAAAJhnUfzIACY0EgIAACBEAAAAABAIPQANA8CgDkaCQEAIBACAAAAAAiEAAAAAAACYd1TW/qLfv/djw0jWjaMaLl37353Xs/33v3ItJ7Jp5P5UsEWJ0/GP/LwkwP6DYtq1sFUeWbN/IZicTl6jQIAQCCEI61atcZ0sTvtxVdtCVQLFvxh+8LHjrnY9C4b5y8sLOzYvkfDiJaDzhlZ3jxDB4+ueIX37NlnmuGuO+5j/6Jq4uMTzh017rNPvzp48FBOTk5t3ISMjIxPPv584sWTO3Xo2axJ266d+1439ZZly1aycwEAQO3iQxF4UPr38ho8eOD8+b/v27c/ISGxceNGFjOcOnV69+69ptcrV662HnFXrimKjjGDKVJUzTtvf5CYmOTt7f3hR2+PGj0iLCy0dq3/r78seOihJ06fOl08JTExacGCPxYs+OOuu2975tkn2MUAAKDWZAQP3OZaNL7oFVdemnT6SNLpIx06tHPIAofGDCrKeytWlxf2/P39JW3dEpuZmVl2nuKgODRmCN8fVM3yZSsljRg57JKJE2pdGpR0y813ZWZk3nrbjb//+fPho3E7dm169/0ZDRtGSnrv3Y9++Xl+7d479BoFAIBAiLqqOMWt/Lehr2zYGz/hggYN6ufl5a9bu8FiBqPRuGrVWkktW7Vo0aI55YmqSUhIlBQV1ayWrv/4CRds3LzyxWnP9O3bOygoqFGjhpMmXfbZ5x+a/vrVl7PZxQAAgEAIdxQd3TEyMkLl9AhduWKNpKFDBw0adI7VeeLi9pi6ycXQPIhqyMnJleTjXVu7rP/v0/cbNWpoMXHgoAH16oVJOnDgILsYAAAQCOEAzhhldMjQQZIOHTx8/PgJ8+mJiUn79u03zWCax5QPza36NyLGlH8DodFo/PbbH8ZdeGn7tt1aRnUaFjPmjdffzsrKKm/+VavW3HPXA/37xbRqEd2qRfTggSOfePyZY8eOW53ZfDjTwsLC2bPmjB93WXSn3g0jWr7y8owqL7aCbfnnn+1vznj38kuvGjhgRJtWXZo3a9+j24Apk6//eva3ubl5LlzD7Oxs0xBBV191Q3nzHD50pFFkq4YRLZ9/brr59Nyc3M8/m3nZxCmdO/Vu1qRtpw49x1146dtvfZCenm51Offc9UDDiJY9ug2w+tcFC/4wbfLWrf/YWJ9NvZE//fRL0z8bRrS88oqpdhWgXZtgvsyCgoLPP5s55twJ7dp07di+x6WXTF6+fFXxnJmZme+/9/HIERe0adWlbesuEy+e/PeiJTbukczMzKzsbEkREREcuwAAQG3hcYPK1KIbCJ0kJmbIzz/9JmnlyjWTJl1WPN10V2HTpk3atGk9ePA5kmJjt509mx4aGmIWCNeaXpQ3okxefv7NN91pfg/Vrp1xu3bG/b7wr3k/zwkODjafOSMj4+47H/jtt4XmE/fu3b937/6vvvz6gw/fHD/hwvK2Iis7+/ZJ1y1ZvMw8vFV/sRZiY7edN3q8xcSTJ+NPnoxf9Nfijz/+/Nvvvio7Nk/NrGFAQMCUq658/72PF/215Nix41FRVnrwfvnlbKPRaDAYpk69qnji/v0Hrpp8g3krVnJyyvp1G9ev2/jRh//7cuYn/fr1cYeKWkEBVnkTsnNy7phyw+K/lxZPWbFi9cqVa956+9UpV12ZlHRq0pVTt/2zo+RLsXL1ypWrX3t9+nXXX13pCr/z9oe5ObmSJl56UW0/Siz/TcPGc34EAMAj0ELoccobV8Z0V6GpbbBL187164cXFBSsXbPe/HJ89eq1kjp0aFdeCnrhuZeWLln+4rRnYretO35y/5p1Sy6ZOEHSli2xFu1j+fn5V025wRSKxpw/+pdfvz90ZNeRY7vn/vh1jx7dsrOzb77prg3rN5W3Fc8+M23jhk3Pv/D01n/WHjm2+4d537Rq1aL6i7X8enh59e3b+8mnHl3w+7zNW9ccP7Fv956tixbPv+POW/z9/Xds33nLzXe5cA1vuGGqwWAoLCz86suvy/41Nzfv66+/kzR8+NDWbVoVBafTyRMvnnzgwEFvb+977r1j3YZlx0/u3/rP2qeefiwgICAxMemKy65xXo/H4kGSgoKCJN1003WmfyadPvLd9zNtLMDqbMJzz06Pjd325luv7Nq95fiJfb/N/6FTpw5Go/HB/zx2/PiJG2+4PSX5zIcfvb17b+yxE3vn/vh1i5ZRkp54/BmL5vSyZs+a8/prb0nq27f3LbfeyHEGAADUFjx2oobMeOOdGW+84w5r0q5d26ZNm5w8Gb+q9C2Cpnw4ZMhASQaDYeDAAQsX/rly5erzxowyzbBzx67k5BRV+MCJefN+Xfj7T917dDX9s337dh9/8u6xo8c3btw8a+Y3Tzz5iJ+fr+lPH7z/yepVayXdfMsN0196tngJw4cP/XX+3LHnX7JrZ9wD9z+yYtUiqx/06y8Lfp0/t7ghaNiwIQ5ZrIUePbr9/ufP5lMa+DdoENGgZ8/uAwcNuG7qLWtWr9uwflP/AX1dsoat27QaNXrE34uWzJ4156GH7/f19Sm9AvNNN3yat25Nm/bqyZPxkl57fdo1U6eYJjZv3uze/7ujR89uV15+TXp6+qMPP/Xd3Fkur6jlFWB1NmHB/D8WLZ7fsWN70z/PGdh/5uxPB50zMjc377KJV51JTV2ydGHTpk2K98hnn3943ujxOTk5386Z+8B/7i1vVb/8YvZDDz5uNBq7dO38zbdfWuwIAAAAd0YLYS3m5+8nqThi2c6U6I4ePX7k8FHTlBMnTh48eEj/thAWvzBvRSwemLSCEWVuuvm64jRoYjAYpl47RVJa2tldu+JMEwsKCt5/72NJUVHNn33uSYuFBAUFmSbGxe1Zs3qd1Q+6ctJlZbsFVn+xtrvwwvNDQkIkrVq91oVreNNN10lKTExauOAPiz99/vlMSY0aNTx/7BjTlKysrDnfzJXUr1+f4ihVbMSIGFNz7pIly02VwbWsFmA1N+HmW64vToMmbdq07te/j6T9+w/cf//dxWnQpFevHu3bt5O0bt3G8tZz7vfzTGmwR49u836aU79+OIcmAABAIISl+x+4p7h3XNn/qvYka9MD3EyxxL5A+G/qKx5H1BT2TDcQFgXCIQMlbd++88yZ1KJ5Vqw2BTzTn8qLSWUnduna2fSieMSUf/7ZfurUaUmXX36J1UA7bNgQ0w2Hq1atsfpB48aNLTux+ou1avHfS+++8/6hg0e3bd2lccPWxeOgmMYvSTiZ4MI1HH3uiFatW0r64vNSXS7j4vaYnhpy1dWTihusNm3akpOTI8mUmsq69LKLTS9WrVzj8q+M1QKs5iaMHXte2YkdOhRFxPPPP7fsX00B8tjRY1Y/Lj4+4T8PPGY0GqOjO/4w75sGDepzrAMAAARC1JCwsDBJIaF2B8KYMk8jLOov+m9QNKW48PB6hYWFa9ask1T8onOX6AYRDcpbcstWLcoLrpLS0zNML/bs2Wd60bN3D6vL8fb2Ni2qvOFVLdp5HLVYC5mZmVMmXz/pymu//faH3bv3nj2bXlhYaDGPaWBJV62hl5fX9ddfY9qV+/cfKJ7+xWczTX+99tqS4WQOHzpiehHduZPVpXXpHF00579Nxy5ktQCruQmmewItFA+bFGXt0Zqmv2ZkZFr9uPnzfzeNmPrCtGfCw+txUAIAALUO97rUYvXCwiSFhoba+8YWLaNatIw6euRYcY9QU3uUedOfl5fXwIEDfv/9r5UrVl9wwZjt23empqapwgdOSPL38ys70WAwmF4Y/01Taalpphc33XCH6a+mASTN/29S3D5Z3kW8ueov1sIjDz+16K/FksZPuHDKlCs6d4mOjGwQEBBgWnh0p96mm/RcuIaSrrp60kvTX8/Jyfni81nPv/C0Kcd+990PkkaMHGYegYoDeUhIsNVFFU9PP5vu8upttQCruQkV1E9vb28fH5/y/lr2hwCT4k7XPXp044gEAABqI1oIa7HQsNDyrpsrZWokPHky/sCBg8U3E5q3EEoaPGSg/m1FLI6OQysMhDYKDg4yvSgsLCwoKCgoKCgsLCwsLDQajeahSFJ+Xp7VJRSHTMcu1lxycsr33/0oacpVV37+xYdjzh/dokXzwMDA4iB3Ni2tgrfXwBqaNGhQ3/Scg2/nzDV1p5z7/U9nz6ar9HAypcLSv7Gq3LhVulIZvLws8qq5nOwcZ1RvqwVY5U1wkuJtr8KtvAAAAO6AFsJa7PEnHnr8iYeq9t6hQwd9PftbSStXrDFdy5rfQGhiyoe7dsYln0423W3o7e09ePDA6q9527ZtTC/m/Txn6NDBjioQxy52585dBQUFki6/YmLZv8bF7bH6YHqXbPhNN18355vvU1LO/PTTb5MmXfbFFzMlNWnSeMyY0eazme42lBS3a/fw4UPLLmfXrt1Fc5bu+hscFCTpbDnNhoeP1Fz/0ipvAgAAAKyihdBDFTf0rVixquwNhCbdunWpVy/MaDQuX77K9EDCHj26Fd8QWB19+/Ux3XC1YP4fDtwoxy7W9JBxSQX5+WX/+s3X37nPhvfq1aNPn16Svvhs5qZNW0yPVr/6mskWfSD79u0dEBAg6ad5v1pdzrx5v5j/FlCseVQzSRkZGUes3Zi34Lffa6zeVnkTnOSlV543jQtlGgoIAACAQIjaoWnTJu3atZW0auWaokfSlxk71MvL65yB/SW9/97HptYhh/QXleTr63PX3bdJ+uLzmcuXr3LURjl2scUPc19Q5okOa9es/98nn7vPhku68ebrJG3cuPnJx5817btrpk62mCcwMHDylMtNs82a+Y3FX5cvXzXvx18kjRw5zKKteOCgAaYXM7/62uJdX3359ZYtsTVWb6u8CQAAACAQ1jVjx1xsev5B1d4+NGaQpKSkU8ePn1A5LSpDhgySVHzFHxPjsF6Od919e0zM4Ly8/ElXTP3PA4+uWrUmJeVMfn5+cnLKnj37lixe9tyz00cMH7tv335XLbZt2zZ9+/aW9OUXs5/574sHDx7Kzck9euTYm2++d+UVU4cOHRwZGeE+Gz7xkgmm0V83btwsafS5I6KirIyZ+dhjDzZr1lTSg/95/Pnnph88eCgvL//EiZPvvvPhNVfdWFhYGBIS8tIrz1u8q1+/PqbHS7799gdvzng3MTEpNzdv7979Tz/1/EMPPj55yhU1We2rtglOcsvNd5m+g0ePHOOIBAAAaiPuIfRcMTFDvvxitul1s2ZNrbaoDDZrNvT19TE1GDqEr6/P7G8+f+Thp775+ruvvvz6qy+/tjpbOeOY1NBi33739YsmXHH61On33v3ovXc/Kp7es2f39z98a9jQ89xnw/38/a65ZtLbb31g+ud1111jdbYGEQ1+/OmbqybfcODAwbff+qB4fpNGjRp+OfOT4hsdzb333oxLLp6UnJzy4guvvPjCK6aJBoPh6f8+1rZdmznffF9j9bbKmwAAAAACofb079lxQyw7XtKQoYMMBoNp6MjB5Txrvnv3rmFhoWlpZyX17tMrKCjIgSsQGBj49juv3XbbjbNnf7tmzfqjR45mZGTWC6/XMDKiRcuomJghI0bEdOjQzoWL7dix/bLlf7w5472//vr75ImTwcHBrVu3uvSyi2+4caq/v7+7bfj11081paNmzZqee97I8mZr167tipV/zZo157dfF+zctTstNTUkJKR9h3Zjx4658aapISHWB+fs3CV68dKFb8549++/lybEJ4SFhfXp2+vOu24dMmRQ2S61zla1TYDtho2nDAAA8BSG3f16eNo2EwhRJ61bu2H8uMskPfzI/Q89fD8FAgIhAACoFPcQAnWEaZAVb2/vq6+ZTGkAAACAQAh4ivj4hHnzfpU0bvxY05grAAAAAIHQij39e7LjUWcYjcYDBw7ecdv/5eTkGAyGBx64hzJBddBfFAAAj8Ioo0AtNnbMxZs2bSn+55133dq1WxeKBQAAAARCwFMEBga2adv6+uuvuf6GaygNAAAA2M4TRxk1YaxRALBAf1EAADwNg8oAAAAAAIEQAAAAAEAg9ASMNQoA5ugvCgAAgRAAAAAAQCD0ADQSAoAJzYMAABAIAQAAAAAEQo9BIyEA0DwIAACBkEwIAKRBAABAIAQAAAAAEAg9BI2EADwTzYMAABAIQSYEQBoEAAAEQjIhAJAGAQAAgRAAAAAAQCD0IDQSAvAENA8CAAACIZkQAGkQAAAQCEEmBEAaBAAAnsewu18PSqE8HTfEUggAiIIAAKCuooWwIjQVAiANAgAAAiGZEABIgwAAoK6hy6it6D4KgCgIAADqGFoIbUVTIQDSIAAAqGNoIbQbTYUAiIIAAIBASCwEAKIgAAAgEJIMAYAcCAAACIQkQwAgBwIAAAIh4RAACIEAAIBACKAcNzfm5wMAAAC4Bo+dAAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEAAAAAAACIQBH+V9CTwoBAAAABEIAAAAAAIEQAAAAAEAgBAAAAAAQCAEAAAAABEIAAAAAAIEQAAAAAEAgBAAAAAAQCAEAAAAABEIAAAAAAIEQAAAAAEAgBAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEAAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEAAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEAAAAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEQF11c+NYCgEAAAAEQgAAAAAAgRAAAAAAQCAEAAAAABAIAQAAAAAEQgAAAAAAgRAAAAAAQCAEAAAAABAIAQAAAAAEQsBt8VR6AAAAEAgBAAAAAARCAAAAAACBEAAAAABAIAQAAAAAEAgBAAAAAARCAAAAAACBEKh9eOYEAAAACIQAAAAAAAIhAAAAAIBACAAAAAAgEAIAAAAACIRAXcGIMgAAACAQAgAAAAAIhAAAAAAAAiEAAAAAgEAI1EHcQAgAAAACIQAAAACAQAgAAAAAIBACAAAAAAiEQB3EDYQAAAAgEAIAAAAACIQAAAAAAAIhAAAAAIBACNRB3EAIAAAAAiEAAAAAgEAIAAAAACAQAnUb/UUBAABAIAQAAAAAEAgBAAAAAARCAAAAAACBEKiDuIEQAAAABEIAAAAAAIEQAAAAAEAgBOo2+osCAACAQAgAAAAAIBACHoPmQQAAABAIAQAAAAAEQgAAAAAAgRCo2+gvCgAAAAIhAAAAAIBACHgMmgcBAABAIAQAAAAAEAgBAAAAAARCoG6jvygAAAAIhAAAAAAAAiHgMWgeBAAAgPv7f23z3B9nzOgGAAAAAElFTkSuQmCC';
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
    const urls = ["/", "/anonymous-chat/", "/chat-with-strangers/", "/random-chat/", "/chat-without-login/", "/video-chat/", "/india-chat/", "/hindi-chat/", "/group-chat/", "/ai-friend/", "/blog/", "/blog/what-is-anonymous-chat/", "/blog/chat-with-strangers-safely/", "/blog/meet-people-without-account/", "/blog/protect-privacy-chatting-online/", "/omegle-alternative/", "/talk-to-strangers/", "/blog/best-anonymous-chat-sites/", "/text-chat-with-strangers/", "/meet-new-people-online/", "/safety/", "/privacy/", "/about/", "/contact/", "/terms/", "/blog/conversation-starters-with-strangers/", "/blog/online-chat-etiquette/", "/blog/hindi-chat-conversation-guide/", "/blog/interest-based-chat-guide/", "/blog/voice-chat-with-strangers/", "/bored-chat/", "/international-chat/", "/community-guidelines/", "/hi/", "/es/", "/pt/"];
    sendCached(req, res, '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => '<url><loc>https://talk-to-someone.onrender.com' + u + '</loc><lastmod>2026-12-12</lastmod></url>').join('\n') + '\n</urlset>\n', Object.assign({}, SEC_HEADERS, sitemapHeaders), 'sitemap');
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
  if (isRead && urlPath === '/og-image.png') {
    sendCached(req, res, () => Buffer.from(OG_PNG_B64, 'base64'), Object.assign({}, SEC_HEADERS, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }), 'og-image.png');
    return;
  }
  if (isRead && urlPath === '/og-image.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#3D4BFF"/><circle cx="1010" cy="90" r="190" fill="#F0C419"/><circle cx="130" cy="560" r="170" fill="#D9342E"/><text x="80" y="245" font-family="Arial,sans-serif" font-size="82" font-weight="800" fill="#fff">Talk to Someone</text><text x="84" y="335" font-family="Arial,sans-serif" font-size="44" fill="#E0E4FF">Free anonymous chat with strangers</text><text x="84" y="410" font-family="Arial,sans-serif" font-size="34" fill="#F0C419">No login · One click · Adults 18+</text></svg>');
    return;
  }
  if (isRead && SEO_PAGES[urlPath]) {
    sendCached(req, res, () => seoPage(urlPath, SEO_PAGES[urlPath]), Object.assign({}, SEC_HEADERS, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }), 'seo:' + urlPath);
    return;
  }
  if (isRead && SEO_PAGES[urlPath + '/']) {
    const qs = (req.url || '').includes('?') ? '?' + req.url.split('?').slice(1).join('?') : '';
    res.writeHead(301, { Location: urlPath + '/' + qs });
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
      sendCached(req, res, null, Object.assign({}, SEC_HEADERS, { 'Content-Type': entry[1], 'Cache-Control': cache }), 'static:' + urlPath);
      return;
    }
    fs.readFile(path.join(__dirname, entry[0]), (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found\n');
        return;
      }
      sendCached(req, res, data, Object.assign({}, SEC_HEADERS, { 'Content-Type': entry[1], 'Cache-Control': cache }), 'static:' + urlPath);
    });
    return;
  }
  res.writeHead(404, Object.assign({}, SEC_HEADERS, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, follow' }));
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
