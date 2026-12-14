'use strict';

/*
 * Safety-store retention test (ZX3-003/004/022 hardening): seeds an
 * isolated SAFETY_DATA_DIR with expired + fresh + legacy-format records,
 * then proves safety.js prunes/caps them and that stale reporter history
 * cannot re-ban. No server needed. Run: node scripts/test-safety-retention.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const DAY = 24 * 3600_000;
const now = Date.now();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zeprox-safety-retention-'));
process.env.SAFETY_DATA_DIR = dir;
process.env.SAFETY_MAX_STATE_ENTRIES = '100';

const ageVerified = {
  freshAge: { at: now - 500, method: 'birth_year' }, // newest, survives cap eviction below
  oldAge: { at: now - 181 * DAY, method: 'birth_year' },
};
for (let i = 0; i < 150; i++) ageVerified['cap' + i] = { at: now - (150 - i) * 1000, method: 'birth_year' };

fs.writeFileSync(path.join(dir, 'safety-state.json'), JSON.stringify({
  version: 1,
  ageVerified,
  bans: {
    freshBan: { reason: 'x', at: now - DAY, expiresAt: now + 6 * DAY },
    oldBan: { reason: 'x', at: now - 8 * DAY, expiresAt: now - DAY },
  },
  strikes: {
    freshStrike: { count: 2, at: now - 3600_000 },
    oldStrike: { count: 2, at: now - 2 * DAY },
  },
  blocks: {
    blocker: [{ h: 'freshBlocked', at: now - DAY }, { h: 'oldBlocked', at: now - 181 * DAY }, 'legacyBlocked'],
    onlyOld: [{ h: 'gone', at: now - 200 * DAY }],
  },
  reportReporters: {
    reportedOld: [{ h: 'r1', at: now - 31 * DAY }, { h: 'r2', at: now - 31 * DAY }],
    reportedFresh: [{ h: 'r1', at: now - DAY }],
  },
}));
fs.writeFileSync(path.join(dir, 'reports.json'), JSON.stringify([
  { id: 'old', at: new Date(now - 91 * DAY).toISOString(), reason: 'spam' },
  { id: 'fresh', at: new Date(now - DAY).toISOString(), reason: 'spam' },
]));

const safety = require('../safety');
const state = JSON.parse(fs.readFileSync(path.join(dir, 'safety-state.json'), 'utf8'));
const reports = JSON.parse(fs.readFileSync(path.join(dir, 'reports.json'), 'utf8'));

// Expiry on load
assert.strictEqual(safety.isAgeVerified('freshAge'), true);
assert.strictEqual(safety.isAgeVerified('oldAge'), false);
assert.ok(!('oldAge' in state.ageVerified), 'expired age flag pruned from file');
assert.ok(safety.activeBan('freshBan'), 'fresh ban kept');
assert.strictEqual(safety.activeBan('oldBan'), null);
assert.ok(!('oldBan' in state.bans), 'expired ban pruned from file');
assert.strictEqual(safety.strikeCount('freshStrike'), 2);
assert.strictEqual(safety.strikeCount('oldStrike'), 0);
assert.ok(!('oldStrike' in state.strikes), 'expired strike pruned from file');
console.log('ok - expired age/ban/strike records pruned on load, fresh kept');

// Blocks: fresh + legacy kept, expired dropped, empty session removed
const blocked = safety.blockedSessions('blocker');
assert.ok(blocked.has('freshBlocked') && blocked.has('legacyBlocked'), 'fresh + legacy blocks active');
assert.ok(!blocked.has('oldBlocked'), 'expired block inactive');
assert.ok(!('onlyOld' in state.blocks), 'all-expired block session removed');
assert.ok(state.blocks.blocker.every((e) => e && typeof e.h === 'string' && Number.isFinite(e.at)),
  'legacy string block migrated to {h,at}');
console.log('ok - blocks expire, legacy format migrated');

// Report queue retention
assert.deepStrictEqual(reports.map((r) => r.id), ['fresh'], 'reports older than 90d pruned');
console.log('ok - report queue pruned to 90 days');

// Cap: 152 seeded age flags -> 100 kept, oldest evicted first
assert.strictEqual(Object.keys(state.ageVerified).length, 100, 'ageVerified capped at SAFETY_MAX_STATE_ENTRIES');
assert.ok(!('cap0' in state.ageVerified) && ('cap149' in state.ageVerified), 'oldest evicted, newest kept');
console.log('ok - state maps capped, oldest evicted first');

// Reporter window: 31-day-old reporters no longer count toward a ban
let res = safety.recordReport({ reporterHash: 'r3', reportedHash: 'reportedOld', reason: 'abuse' });
assert.strictEqual(res.distinctReporters, 1, 'stale reporters do not count');
res = safety.recordReport({ reporterHash: 'r1', reportedHash: 'reportedFresh', reason: 'abuse' });
assert.strictEqual(res.distinctReporters, 1, 'same reporter twice still counts once');
res = safety.recordReport({ reporterHash: 'r2', reportedHash: 'reportedFresh', reason: 'abuse' });
assert.strictEqual(res.distinctReporters, 2, 'second distinct reporter counts');
console.log('ok - reporter ban window is 30 days, distinct reporters only');

// Serving a ban clears reporter history (no instant re-ban afterwards)
safety.banSession('reportedFresh', 'test ban');
res = safety.recordReport({ reporterHash: 'r9', reportedHash: 'reportedFresh', reason: 'abuse' });
assert.strictEqual(res.distinctReporters, 1, 'post-ban history starts fresh');
console.log('ok - ban clears reporter history');

// Expired age flag can be re-declared (not stuck unverified)
safety.markAgeVerified('oldAge', 'birth_year');
assert.strictEqual(safety.isAgeVerified('oldAge'), true);
console.log('ok - expired age flag re-declarable');

console.log('\nAll safety retention tests passed. Data dir:', dir);
