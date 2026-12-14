'use strict';
/* Homepage performance regression check (2026-12-14).
 * Pins: no Tailwind CDN, static zx-home.css covering every homepage class
 * (via build-home-css --check), hash-versioned immutable caching for
 * zx-home.css/zx-app.js, brotli+gzip wire compression, ETag 304, lazy
 * homepage images, and a homepage HTML size budget.
 * This measures bytes/headers only — it is NOT a Core Web Vitals or
 * Lighthouse result and must not be reported as one.
 * Run: node scripts/perf-home-check.js */
const { spawn, execFileSync } = require('child_process');
const assert = require('assert');
const http = require('http');
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const PORT = 34573;
const root = path.join(__dirname, '..');

function get(p, headers = {}) {
  return new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${PORT}` + p, { headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  execFileSync(process.execPath, ['scripts/build-home-css.js', '--check'], { cwd: root, stdio: 'inherit' });

  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert(!index.includes('cdn.tailwindcss.com'), 'no Tailwind CDN');
  assert(index.length < 130000, `homepage HTML budget: ${index.length} bytes (was 230122 before extraction)`);
  const imgs = [...index.matchAll(/<img [^>]*>/g)].map((m) => m[0]);
  assert(imgs.length > 0 && imgs.every((t) => t.includes('loading="lazy"')), 'all homepage imgs lazy');
  const cssHref = index.match(/\/zx-home\.css\?v=[0-9a-f]+/)[0];
  const appSrc = index.match(/\/zx-app\.js\?v=[0-9a-f]+/)[0];

  const srv = spawn(process.execPath, ['server.js'], {
    cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let err = '';
  srv.stderr.on('data', (d) => { err += d; });
  try {
    let up = false;
    for (let i = 0; i < 100 && !up; i++) {
      try { up = (await get('/health')).status === 200; } catch {}
      if (!up) await sleep(200);
    }
    assert(up, 'server healthy: ' + err.slice(-300));

    const home = await get('/', { 'Accept-Encoding': 'gzip, br' });
    assert.strictEqual(home.status, 200);
    assert.strictEqual(home.headers['content-encoding'], 'br', 'homepage brotli');
    assert(zlib.brotliDecompressSync(home.buf).length > home.buf.length, 'brotli round-trip');
    const homeGz = await get('/', { 'Accept-Encoding': 'gzip' });
    assert.strictEqual(homeGz.headers['content-encoding'], 'gzip', 'homepage gzip fallback');
    assert(home.buf.length < homeGz.buf.length, 'brotli smaller than gzip on homepage');
    const reval = await get('/', { 'If-None-Match': home.headers.etag });
    assert.strictEqual(reval.status, 304, 'homepage ETag 304');

    for (const p of [cssHref, appSrc]) {
      const r = await get(p, { 'Accept-Encoding': 'gzip, br' });
      assert.strictEqual(r.status, 200, p);
      assert.strictEqual(r.headers['cache-control'], 'public, max-age=31536000, immutable', p + ' immutable');
      assert.strictEqual(r.headers['content-encoding'], 'br', p + ' brotli');
      console.log(`${p}: wire(br)=${r.buf.length} cache=${r.headers['cache-control']}`);
    }
    // Hand-versioned asset must NOT become immutable (stale-design risk).
    const design = await get('/zx-design.css?v=zxgrid3');
    assert.strictEqual(design.headers['cache-control'], 'no-cache', 'hand-versioned css stays no-cache');

    const hi = await get('/hi/', { 'Accept-Encoding': 'gzip, br' });
    assert.strictEqual(hi.status, 200, 'language homepage');
    assert(!hi.buf.toString('utf8').includes('cdn.tailwindcss.com'), 'language homepage no Tailwind CDN');

    console.log(`homepage wire: br=${home.buf.length} gzip=${homeGz.buf.length} htmlBytes=${index.length}`);
    console.log('perf-home-check: ALL PASS');
  } finally {
    srv.kill('SIGTERM');
  }
})().catch((e) => { console.error('perf-home-check FAIL:', e.message); process.exit(1); });
