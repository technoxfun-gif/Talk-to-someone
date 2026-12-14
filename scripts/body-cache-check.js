'use strict';
/* ZX3-023: bodyCache must stay within its byte cap under many distinct
 * pages (LRU eviction), serve repeats from cache (hit + ETag 304 + gzip),
 * and /health must expose aggregate memory/cache numbers only.
 * Also pins policies retention copy to the safety.js TTLs.
 * Run: node scripts/body-cache-check.js */
const { spawn } = require('child_process');
const assert = require('assert');
const zlib = require('zlib');

const PORT = 34571;
const BASE = `http://127.0.0.1:${PORT}`;
const CAP = 3 * 1024 * 1024; // small cap forces eviction in-test

async function get(path, headers = {}) {
  const res = await fetch(BASE + path, { headers, redirect: 'manual' });
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, headers: res.headers, buf, text: buf.toString('utf8') };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = spawn(process.execPath, ['server.js'], {
    cwd: __dirname + '/..',
    env: { ...process.env, PORT: String(PORT), BODY_CACHE_MAX_BYTES: String(CAP) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let err = '';
  srv.stderr.on('data', (d) => { err += d; });
  try {
    let health = null;
    for (let i = 0; i < 100; i++) {
      try { const r = await get('/health'); if (r.status === 200) { health = JSON.parse(r.text); break; } } catch {}
      await sleep(200);
    }
    assert(health && health.ok, 'server did not become healthy: ' + err.slice(-400));
    assert(health.bodyCache && health.bodyCache.maxBytes === CAP, 'health bodyCache cap');
    assert(health.memory && health.memory.rssMB > 0, 'health memory rssMB');

    // Many distinct rendered pages: cache bytes must never exceed the cap.
    const pages = ['/', '/discover/', '/tools/', '/games/', '/learn/', '/hi/', '/ur/', '/ar/', '/es/', '/fr/',
      '/de/', '/pt/', '/id/', '/bn/', '/fil/', '/communities/', '/assistants/', '/stories/', '/world/',
      '/daily/', '/create/', '/search/', '/my/', '/safety/', '/privacy/', '/data-retention/'];
    for (const p of pages) {
      const r = await get(p);
      assert.strictEqual(r.status, 200, p + ' status');
    }
    health = JSON.parse((await get('/health')).text);
    assert(health.bodyCache.bytes <= CAP, `cache bytes ${health.bodyCache.bytes} > cap ${CAP}`);
    assert(health.bodyCache.entries > 0, 'cache has entries');
    console.log(`cache after ${pages.length} pages: entries=${health.bodyCache.entries} bytes=${health.bodyCache.bytes} evictions=${health.bodyCache.evictions} hits=${health.bodyCache.hits} misses=${health.bodyCache.misses} rssMB=${health.memory.rssMB}`);

    // Repeat request = cache hit; ETag revalidation = 304; gzip variant works.
    const hitsBefore = health.bodyCache.hits;
    const first = await get('/tools/');
    const etag = first.headers.get('etag');
    assert(etag, 'etag present');
    const reval = await get('/tools/', { 'If-None-Match': etag });
    assert.strictEqual(reval.status, 304, 'etag 304');
    // Raw http: fetch() auto-decompresses, which would hide the wire format.
    const gz = await new Promise((resolve, reject) => {
      require('http').get(BASE + '/tools/', { headers: { 'Accept-Encoding': 'gzip' } }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ headers: res.headers, buf: Buffer.concat(chunks) }));
      }).on('error', reject);
    });
    assert.strictEqual(gz.headers['content-encoding'], 'gzip', 'gzip encoding');
    assert(zlib.gunzipSync(gz.buf).length > gz.buf.length, 'gzip round-trip expands');
    health = JSON.parse((await get('/health')).text);
    assert(health.bodyCache.hits > hitsBefore, 'repeat requests hit cache');
    assert(health.bodyCache.bytes <= CAP, 'cap still honoured after repeats');

    // Policies retention copy must match safety.js TTLs, no stale gap text.
    const retention = await get('/data-retention/');
    for (const needle of ['180 days', '24 hours', '30 days', '90 days', '50,000']) {
      assert(retention.text.includes(needle), 'data-retention mentions ' + needle);
    }
    assert(!/no automatic expiry/i.test(retention.text), 'no stale no-expiry copy');
    const deletion = await get('/contact/deletion/');
    assert(!/no automatic expiry/i.test(deletion.text), 'deletion page no stale copy');
    assert(deletion.text.includes('180 days'), 'deletion page states 180 days');

    console.log('body-cache-check: ALL PASS');
  } finally {
    srv.kill('SIGTERM');
  }
})().catch((e) => { console.error('body-cache-check FAIL:', e.message); process.exit(1); });
