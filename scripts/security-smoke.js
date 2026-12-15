'use strict';
/* Security + route/crawl smoke test (Infinity3 Wave2 Task5).
 * Spawns server.js locally with throwaway credentials and checks:
 * security headers/CSP, admin token route, CSRF guards, Telegram webhook
 * fail-closed, open-redirect + path-traversal resistance, WS origin
 * check, rate limiting, and a sampled crawl of sitemap routes.
 * Run: node scripts/security-smoke.js */
const { spawn } = require('child_process');
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');

const PORT = 34568;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN = crypto.randomBytes(24).toString('hex');
const TG_SECRET = crypto.randomBytes(24).toString('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function rawRequest({ method = 'GET', path: p = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, method, path: p, headers }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}
function assertSecHeaders(res, label, { csp = true } = {}) {
  const h = res.headers;
  assert.strictEqual(h['x-content-type-options'], 'nosniff', `${label}: nosniff`);
  assert.strictEqual(h['x-frame-options'], 'SAMEORIGIN', `${label}: frame options`);
  assert.ok((h['strict-transport-security'] || '').includes('max-age='), `${label}: HSTS`);
  assert.ok(h['referrer-policy'], `${label}: referrer policy`);
  assert.ok(h['permissions-policy'], `${label}: permissions policy`);
  if (csp) {
    const policy = h['content-security-policy'] || '';
    assert.ok(policy.includes("frame-ancestors 'self'"), `${label}: CSP frame-ancestors`);
    assert.ok(policy.includes("object-src 'none'"), `${label}: CSP object-src`);
    assert.ok(policy.includes('googletagmanager.com'), `${label}: CSP allows GTM after consent`);
    assert.ok(policy.includes('googlesyndication.com'), `${label}: CSP allows AdSense after consent`);
  }
}

async function main() {
  const server = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env, PORT: String(PORT),
      ADMIN_TOKEN: ADMIN,
      TELEGRAM_BOT_TOKEN: 'test-token-not-real',
      TELEGRAM_WEBHOOK_SECRET: TG_SECRET,
      SAFETY_DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'zeprox-sec-test-')),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d; });
  server.stderr.on('data', (d) => { serverLog += d; });
  try {
    for (let i = 0; i < 60; i++) {
      try { const r = await fetch(`${BASE}/health`); if (r.ok) break; } catch { /* not up yet */ }
      if (i === 59) throw new Error('server did not start: ' + serverLog.slice(-500));
      await sleep(150);
    }

    // Headers on pages, APIs, errors and the service worker exception.
    for (const p of ['/', '/health', '/api/metrics', '/api/poll', '/robots.txt',
      '/manifest.webmanifest', '/tools/', '/anonymous-chat/', '/privacy/',
      '/admin/ui', '/definitely-not-a-page/']) {
      const res = await rawRequest({ path: p });
      assert.ok(res.status < 500, `${p}: status ${res.status}`);
      assertSecHeaders(res, p);
    }
    // robots.txt: approved version only (Shivam rule — changes need his approval).
    const robots = await rawRequest({ path: '/robots.txt' });
    assert.strictEqual(robots.status, 200, 'robots status');
    for (const line of ['User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /health',
      'Disallow: /admin', 'Disallow: /socket.io/', 'Sitemap: https://zeprox.cyou/sitemap.xml']) {
      assert.ok(robots.body.includes(line), `robots missing: ${line}`);
    }

    const sw = await rawRequest({ path: '/sw.js' });
    assertSecHeaders(sw, '/sw.js', { csp: false }); // documented CSP exception

    // Path traversal must never serve source files (static allowlist).
    for (const p of ['/../server.js', '/%2e%2e/server.js', '/assets/../server.js', '/..%2fserver.js']) {
      const res = await rawRequest({ path: p });
      assert.strictEqual(res.status, 404, `${p}: expected 404, got ${res.status}`);
      assert.ok(!res.body.includes('createServer'), `${p}: source leaked`);
    }

    // Open redirect: old-host canonical redirect stays on zeprox.cyou.
    const redir = await rawRequest({ path: '//evil.example/phish', headers: { Host: 'talk-to-someone.onrender.com' } });
    assert.strictEqual(redir.status, 301, 'canonical redirect status');
    assert.strictEqual(new URL(redir.headers.location).host, 'zeprox.cyou', 'redirect host pinned');

    // Admin token route: hidden without/with wrong token, works with it.
    assert.strictEqual((await rawRequest({ path: '/admin' })).status, 404, 'admin no token');
    assert.strictEqual((await rawRequest({ path: '/admin', headers: { 'x-admin-token': 'wrong' } })).status, 404, 'admin wrong token');
    assert.strictEqual((await rawRequest({ method: 'HEAD', path: '/admin', headers: { 'x-admin-token': ADMIN } })).status, 404, 'admin HEAD rejected');
    const adminOk = await rawRequest({ path: '/admin', headers: { 'x-admin-token': ADMIN } });
    assert.strictEqual(adminOk.status, 200, 'admin right token');
    assertSecHeaders(adminOk, '/admin');

    // CSRF: cross-site POSTs rejected; same-origin JSON accepted; bad
    // content type and oversized bodies refused before handlers run.
    const ageBody = JSON.stringify({ declaration: true, birthYear: 1990 });
    const cross = await rawRequest({ method: 'POST', path: '/api/safety/age',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' }, body: ageBody });
    assert.strictEqual(cross.status, 403, 'age cross-site POST');
    const same = await rawRequest({ method: 'POST', path: '/api/safety/age',
      headers: { 'Content-Type': 'application/json', Origin: BASE }, body: ageBody });
    assert.strictEqual(same.status, 200, 'age same-origin POST');
    const badType = await rawRequest({ method: 'POST', path: '/api/safety/age',
      headers: { 'Content-Type': 'text/plain', Origin: BASE }, body: ageBody });
    assert.strictEqual(badType.status, 415, 'age wrong content type');
    const big = await rawRequest({ method: 'POST', path: '/api/poll',
      headers: { 'Content-Type': 'application/json', Origin: BASE }, body: 'x'.repeat(5000) });
    assert.strictEqual(big.status, 413, 'poll oversized body');
    const pollCross = await rawRequest({ method: 'POST', path: '/api/poll',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ option: 0, token: 't' }) });
    assert.strictEqual(pollCross.status, 403, 'poll cross-site POST');

    // Telegram webhook: wrong secret rejected, right secret accepted.
    const tgBad = await rawRequest({ method: 'POST', path: '/telegram/webhook',
      headers: { 'Content-Type': 'application/json', 'x-telegram-bot-api-secret-token': 'nope' }, body: '{}' });
    assert.strictEqual(tgBad.status, 401, 'telegram wrong secret');
    const tgOk = await rawRequest({ method: 'POST', path: '/telegram/webhook',
      headers: { 'Content-Type': 'application/json', 'x-telegram-bot-api-secret-token': TG_SECRET }, body: '{}' });
    assert.strictEqual(tgOk.status, 200, 'telegram right secret');

    // WebSocket origin check (CSWSH).
    await new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${PORT}`, { headers: { Origin: 'https://evil.example' } });
      const timer = setTimeout(() => reject(new Error('evil-origin WS not rejected in time')), 4000);
      ws.on('open', () => { clearTimeout(timer); ws.close(); reject(new Error('evil-origin WS accepted')); });
      ws.on('error', () => { clearTimeout(timer); resolve(); });
    });
    await new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${PORT}`, { headers: { Origin: BASE } });
      const timer = setTimeout(() => reject(new Error('same-origin WS did not open')), 4000);
      ws.on('open', () => { clearTimeout(timer); ws.close(); resolve(); });
      ws.on('error', (e) => { clearTimeout(timer); reject(e); });
    });

    // Route/crawl smoke: sitemap URLs unique, canonical, sampled HEADs 200.
    const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.ok(locs.length > 50, `sitemap has ${locs.length} URLs`);
    assert.strictEqual(new Set(locs).size, locs.length, 'sitemap URLs unique');
    for (const loc of locs) assert.ok(loc.startsWith('https://zeprox.cyou/'), `canonical loc ${loc}`);
    const step = Math.max(1, Math.floor(locs.length / 40));
    let crawled = 0;
    for (let i = 0; i < locs.length; i += step) {
      const p = new URL(locs[i]).pathname;
      const res = await rawRequest({ method: 'HEAD', path: p });
      assert.strictEqual(res.status, 200, `crawl ${p}: ${res.status}`);
      assertSecHeaders(res, `crawl ${p}`);
      crawled++;
    }

    // Rate limit: admin route caps at 30/min per IP (earlier calls count).
    let saw429 = false;
    for (let i = 0; i < 40 && !saw429; i++) {
      const res = await rawRequest({ path: '/admin', headers: { 'x-admin-token': 'wrong' } });
      if (res.status === 429) saw429 = true;
    }
    assert.ok(saw429, 'admin rate limit returns 429');

    console.log(`security-smoke: PASS (headers, admin, CSRF, telegram, WS origin, traversal, redirect, crawl ${crawled}/${locs.length} sitemap routes, rate limit)`);
  } finally {
    server.kill('SIGTERM');
    await sleep(300);
    try { server.kill('SIGKILL'); } catch { /* already gone */ }
  }
}
main().catch((err) => { console.error('security-smoke: FAIL', err.message); process.exit(1); });
