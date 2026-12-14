'use strict';

/*
 * ZEProX P0 safety containment (staging).
 *
 * Feature flags: SAFETY_DISABLE_VIDEO / _VOICE / _PHOTO / _CONFESSIONS /
 * _PUBLIC_ROOMS. Each defaults to DISABLED (fail-closed) when unset, so a
 * staging deploy with no env config has these surfaces off. Set a flag to
 * "0"/"false"/"no"/"off" to explicitly re-enable that one feature.
 *
 * Sessions: a crypto-random token in an httpOnly cookie (zeprox_sid).
 * Only the SHA-256 hash of the token is ever persisted, so the data files
 * do not contain usable session tokens. Ban / block / strike / age-flag /
 * report records persist in <SAFETY_DATA_DIR>/safety-state.json and the
 * report queue in <SAFETY_DATA_DIR>/reports.json (default ./data, which is
 * gitignored). Chat message content is NOT stored; a report record holds
 * only evidence metadata (time, reason, chat names, session hashes) plus
 * an excerpt only if the reporting client explicitly sends one (the web
 * client does not).
 *
 * Honest limits: this is self-declared age (birth-year check), not ID
 * verification, and a cookie ban can be evaded by clearing cookies / using
 * another browser. It raises the bar and survives refresh/restart; it is
 * not proof of age or identity.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function envFlagDisabled(name) {
  const raw = process.env[name];
  if (raw === undefined) return true; // fail-closed default
  const v = String(raw).trim().toLowerCase();
  if (['0', 'false', 'no', 'off', ''].includes(v)) return false;
  return true; // '1'/'true'/'yes'/'on' and anything unrecognised stays disabled
}

const FLAGS = Object.freeze({
  videoDisabled: envFlagDisabled('SAFETY_DISABLE_VIDEO'),
  voiceDisabled: envFlagDisabled('SAFETY_DISABLE_VOICE'),
  photoDisabled: envFlagDisabled('SAFETY_DISABLE_PHOTO'),
  confessionsDisabled: envFlagDisabled('SAFETY_DISABLE_CONFESSIONS'),
  publicRoomsDisabled: envFlagDisabled('SAFETY_DISABLE_PUBLIC_ROOMS'),
});

const COOKIE_NAME = 'zeprox_sid';
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url
const BAN_MS = Number(process.env.SAFETY_BAN_MS) || 7 * 24 * 3600_000;
const MAX_BLOCKS_PER_SESSION = 500;
const MAX_REPORT_QUEUE = 1000;
const REPORT_BAN_THRESHOLD = 3; // distinct reporters

const DATA_DIR = process.env.SAFETY_DATA_DIR
  ? path.resolve(process.env.SAFETY_DATA_DIR)
  : path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'safety-state.json');
const REPORTS_FILE = path.join(DATA_DIR, 'reports.json');

function emptyState() {
  return { version: 1, bans: {}, blocks: {}, strikes: {}, ageVerified: {}, reportReporters: {} };
}

function loadJson(file, fallback) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

let state = Object.assign(emptyState(), loadJson(STATE_FILE, {}));
for (const key of Object.keys(emptyState())) {
  if (!state[key] || typeof state[key] !== 'object') state[key] = {};
}
let reports = loadJson(REPORTS_FILE, []);
if (!Array.isArray(reports)) reports = [];

function writeAtomic(file, value) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = file + '.tmp-' + process.pid;
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch (err) {
    // Persistence failure must not crash chat; surface it in server log only.
    console.error('safety: failed to persist', path.basename(file), err.message);
  }
}
function saveState() { writeAtomic(STATE_FILE, state); }
function saveReports() { writeAtomic(REPORTS_FILE, reports); }

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}
function newToken() {
  return crypto.randomBytes(32).toString('base64url');
}
function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
/* Returns { token, sessionHash, isNew } for a request's cookie header.
 * A missing/invalid cookie yields a fresh token the caller should Set-Cookie
 * (HTTP) or treat as "no session yet" (WebSocket upgrade cannot set cookies,
 * so the web client first calls GET /api/safety/session). */
function sessionFromCookieHeader(header) {
  const token = parseCookies(header)[COOKIE_NAME];
  if (token && TOKEN_RE.test(token)) {
    return { token, sessionHash: hashToken(token), isNew: false };
  }
  const fresh = newToken();
  return { token: fresh, sessionHash: hashToken(fresh), isNew: true };
}
function cookieHeaderValue(token, secure) {
  return COOKIE_NAME + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
    (180 * 24 * 3600) + (secure ? '; Secure' : '');
}

/* Birth-year age check. Year-only: someone who turns 18 later this calendar
 * year passes, and anyone can lie about their year — see header limits. */
function checkBirthYear(birthYear, now = new Date()) {
  const year = Number(birthYear);
  if (!Number.isInteger(year)) return false;
  const age = now.getFullYear() - year;
  return age >= 18 && age <= 120;
}
function isAgeVerified(sessionHash) {
  return Boolean(sessionHash && state.ageVerified[sessionHash]);
}
function markAgeVerified(sessionHash, method) {
  if (!sessionHash || state.ageVerified[sessionHash]) return;
  state.ageVerified[sessionHash] = { at: Date.now(), method: method || 'birth_year' };
  saveState();
}

function activeBan(sessionHash) {
  if (!sessionHash) return null;
  const ban = state.bans[sessionHash];
  if (!ban) return null;
  if (ban.expiresAt && ban.expiresAt <= Date.now()) {
    delete state.bans[sessionHash];
    saveState();
    return null;
  }
  return ban;
}
function banSession(sessionHash, reason) {
  if (!sessionHash) return;
  const now = Date.now();
  state.bans[sessionHash] = { reason: String(reason || 'safety').slice(0, 200), at: now, expiresAt: now + BAN_MS };
  saveState();
}

function blockedSessions(sessionHash) {
  const list = (sessionHash && state.blocks[sessionHash]) || [];
  return new Set(Array.isArray(list) ? list : []);
}
function recordBlock(aHash, bHash) {
  if (!aHash || !bHash || aHash === bHash) return;
  for (const [from, to] of [[aHash, bHash], [bHash, aHash]]) {
    const list = Array.isArray(state.blocks[from]) ? state.blocks[from] : [];
    if (!list.includes(to)) list.push(to);
    state.blocks[from] = list.slice(-MAX_BLOCKS_PER_SESSION);
  }
  saveState();
}

function recordStrike(sessionHash) {
  if (!sessionHash) return 0;
  const entry = state.strikes[sessionHash] || { count: 0, at: 0 };
  // Strikes decay after 24h so old warnings do not ban forever.
  if (Date.now() - entry.at > 24 * 3600_000) entry.count = 0;
  entry.count += 1;
  entry.at = Date.now();
  state.strikes[sessionHash] = entry;
  saveState();
  return entry.count;
}
function strikeCount(sessionHash) {
  const entry = sessionHash && state.strikes[sessionHash];
  if (!entry || Date.now() - entry.at > 24 * 3600_000) return 0;
  return entry.count || 0;
}

/* Append a report to the queue file and return the distinct-reporter count
 * for the reported session. No message content is stored unless the client
 * explicitly supplied `excerpt` (web client does not). */
function recordReport({ reporterHash, reportedHash, reason, reporterName, reportedName, context, excerpt }) {
  const record = {
    id: crypto.randomBytes(8).toString('hex'),
    at: new Date().toISOString(),
    reason: ['spam', 'abuse', 'fake', 'unsafe', 'other'].includes(reason) ? reason : 'other',
    context: context || 'paired',
    reporterSession: reporterHash || null,
    reportedSession: reportedHash || null,
    reporterName: String(reporterName || '').slice(0, 20) || null,
    reportedName: String(reportedName || '').slice(0, 20) || null,
  };
  if (typeof excerpt === 'string' && excerpt.trim()) {
    record.excerpt = excerpt.trim().slice(0, 280);
  }
  reports.push(record);
  if (reports.length > MAX_REPORT_QUEUE) reports = reports.slice(-MAX_REPORT_QUEUE);
  saveReports();

  let distinct = 0;
  if (reportedHash && reporterHash) {
    const list = Array.isArray(state.reportReporters[reportedHash])
      ? state.reportReporters[reportedHash] : [];
    if (!list.includes(reporterHash)) list.push(reporterHash);
    state.reportReporters[reportedHash] = list.slice(-100);
    distinct = state.reportReporters[reportedHash].length;
    saveState();
  }
  return { record, distinctReporters: distinct };
}

module.exports = {
  FLAGS,
  COOKIE_NAME,
  DATA_DIR,
  STATE_FILE,
  REPORTS_FILE,
  REPORT_BAN_THRESHOLD,
  hashToken,
  sessionFromCookieHeader,
  cookieHeaderValue,
  checkBirthYear,
  isAgeVerified,
  markAgeVerified,
  activeBan,
  banSession,
  blockedSessions,
  recordBlock,
  recordStrike,
  strikeCount,
  recordReport,
};
