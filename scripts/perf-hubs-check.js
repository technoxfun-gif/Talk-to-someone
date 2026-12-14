'use strict';
/*
 * Local check for Wave2 hub pagination (perf-hubs.js): /games/ /learn/
 * /assistants/ /communities/. Spawns server.js on a test port (or uses
 * BASE_URL), then verifies per hub:
 *   - initial HTML size/gzip/DOM-tag estimate, honest label, no wave19 filter
 *   - API pagination partitions all item ids exactly once, in order, and
 *     each chunk's HTML contains exactly its items
 *   - search/category/id lookups are consistent; categories sum to total
 *   - lazy JS for a late item actually runs (vm + stub DOM)
 *   - ?full=1 keeps every item (original page, wave19 filter included)
 *   - every internal link on the initial hub pages resolves with 200
 * Run: node scripts/perf-hubs-check.js
 */
const assert = require('assert');
const http = require('http');
const vm = require('vm');
const zlib = require('zlib');
const { spawn } = require('child_process');
const path = require('path');

const PORT = 3199;
const BASE = process.env.BASE_URL || `http://127.0.0.1:${PORT}`;
const HUBS = {
  games: { total: 1538, search: 'chess', note: /1,538 game cards.*12 section games.*1,550/s },
  learn: { total: 759, search: 'vocabulary', note: /759 practice activities/ },
  assistants: { total: 470, search: 'birthday', note: /rule-based message templates.*not AI models/s },
  communities: { total: 670, search: 'football', note: /topic pages, not active communities.*670 topic pages/s },
};

function get(p, method) {
  return new Promise((resolve, reject) => {
    const req = http.request(BASE + p, { method: method || 'GET' }, (res) => {
      const chunks = [];
      res.on('data', (d) => chunks.push(d));
      res.on('end', () => resolve({ status: res.statusCode, buf: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}
const getText = async (p) => { const r = await get(p); return { ...r, text: r.buf.toString('utf8') }; };
const getJson = async (p) => {
  const r = await getText(p);
  assert.strictEqual(r.status, 200, p + ' -> ' + r.status);
  return JSON.parse(r.text);
};
const itemCount = (html) =>
  (html.match(/<div class="u-card"/g) || []).length + (html.match(/<article class="tile"/g) || []).length;

function runJs(jsList, html) {
  const elements = {};
  const mk = (id) => (elements[id] = elements[id] || {
    id, value: '', textContent: '', innerHTML: '', style: {}, dataset: {},
    querySelectorAll: () => [], addEventListener() {}, appendChild() {},
    getContext: () => new Proxy({}, { get: () => () => {} }),
  });
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) mk(m[1]);
  for (const m of html.matchAll(/<input[^>]*\bid="([^"]+)"[^>]*>/g)) {
    mk(m[1]).value = (m[0].match(/\bvalue="([^"]*)"/) || [])[1] || '';
  }
  const store = {};
  const sandbox = {
    console, setInterval: () => 0, clearInterval() {}, setTimeout, clearTimeout,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    navigator: {},
    document: {
      getElementById: mk, querySelectorAll: () => [],
      createElement: () => mk('__created' + Math.random()),
      head: { appendChild() {} }, body: { appendChild() {} },
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const code of jsList) {
    try { vm.runInContext(code, sandbox); } catch (e) { /* sibling init may throw; handlers hoist */ }
  }
  return { sandbox, elements };
}

async function main() {
  const hrefs = new Set();
  for (const [hub, cfg] of Object.entries(HUBS)) {
    const page = await getText('/' + hub + '/');
    assert.strictEqual(page.status, 200, hub);
    const html = page.text;
    console.log('BENCH ' + JSON.stringify({
      hub, rawBytes: page.buf.length, gzipBytes: zlib.gzipSync(page.buf, { level: 6 }).length,
      domTagEstimate: (html.match(/<[a-zA-Z][^>]*>/g) || []).length,
      scripts: (html.match(/<script\b/g) || []).length, itemsRendered: itemCount(html),
    }));
    assert.ok(html.includes('id="zxHubQ"'), hub + ' search box');
    assert.ok(!html.includes('zx-perf-w19'), hub + ' wave19 filter stripped');
    assert.ok(cfg.note.test(html), hub + ' honest note');
    assert.ok(html.includes('data-total="' + cfg.total + '"'), hub + ' data-total');
    for (const m of html.matchAll(/href="(\/[^"#]*)[^"]*"/g)) hrefs.add(m[1]);

    // Pagination: ids exactly once, chunk HTML matches items, no w19.
    const first = await getJson('/api/features/' + hub + '?page=1');
    assert.strictEqual(first.total, cfg.total, hub + ' api total');
    assert.strictEqual(first.categories.reduce((s, c) => s + c.count, 0), cfg.total, hub + ' categories sum');
    const seen = [];
    for (let p = 1; p <= first.pages; p++) {
      const d = p === 1 ? first : await getJson('/api/features/' + hub + '?page=' + p);
      assert.strictEqual(d.page, p);
      assert.strictEqual(itemCount(d.html), d.items.length, hub + ' page ' + p + ' html items');
      assert.ok(!d.html.includes('zx-perf-w19') && !d.js.join('').includes('zx-perf-w19'), hub + ' page ' + p + ' no w19');
      seen.push(...d.items.map((i) => i.id));
    }
    assert.strictEqual(seen.length, cfg.total, hub + ' paginated count');
    assert.strictEqual(new Set(seen).size, cfg.total, hub + ' ids exactly once');
    console.log(`PASS ${hub}: ${first.pages} pages partition ${cfg.total} ids exactly once; categories ${JSON.stringify(first.categories)}`);

    // Search + category + id lookup.
    const found = await getJson('/api/features/' + hub + '?q=' + encodeURIComponent(cfg.search));
    assert.ok(found.total > 0 && found.items.length > 0, hub + ' search ' + cfg.search);
    assert.strictEqual(itemCount(found.html), found.items.length, hub + ' search html items');
    const cat = first.categories[0];
    const byCat = await getJson('/api/features/' + hub + '?cat=' + encodeURIComponent(cat.name) + '&pageSize=120');
    assert.strictEqual(byCat.total, cat.count, hub + ' category ' + cat.name);
    const lastId = seen[seen.length - 1];
    const byId = await getJson('/api/features/' + hub + '?id=' + encodeURIComponent(lastId));
    assert.strictEqual(byId.total, 1, hub + ' id lookup ' + lastId);
    console.log(`PASS ${hub}: search "${cfg.search}"=${found.total}, cat ${cat.name}=${cat.count}, id lookup ok`);

    // Lazy JS for the last item runs: handler defined or output populated.
    if (hub !== 'communities') {
      assert.ok(byId.js.length > 0, hub + ' last item has js');
      const { sandbox, elements } = runJs(byId.js, byId.html);
      const handler = (byId.html.match(/onclick="([A-Za-z_$][\w$]*)\(/) || [])[1];
      const populated = Object.values(elements).some((e) => e.innerHTML || e.textContent);
      assert.ok((handler && typeof sandbox[handler] === 'function') || populated,
        hub + ' last item js runs (handler=' + handler + ')');
      console.log(`PASS ${hub}: late-item JS runs (handler=${handler || 'none'}, populated=${populated})`);
    }

    // Full fallback keeps every item.
    const full = await getText('/' + hub + '/?full=1');
    assert.strictEqual(full.status, 200, hub + ' full');
    assert.strictEqual(itemCount(full.text), cfg.total, hub + ' full item count');
    assert.ok(full.buf.length > page.buf.length, hub + ' full larger than paginated');
    console.log(`PASS ${hub}: ?full=1 ${full.buf.length} bytes, ${cfg.total} items`);
  }

  let checked = 0;
  for (const href of hrefs) {
    const r = await get(href, 'HEAD');
    assert.strictEqual(r.status, 200, 'link ' + href + ' -> ' + r.status);
    checked++;
  }
  console.log(`PASS crawl: ${checked} internal URLs from hub pages all 200`);
  console.log('ALL PERF-HUBS CHECKS PASSED');
}

(async () => {
  let child = null;
  if (!process.env.BASE_URL) {
    child = spawn(process.execPath, ['server.js'], {
      cwd: path.join(__dirname, '..'),
      env: { ...process.env, PORT: String(PORT) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stderr.on('data', (d) => process.stderr.write('[server] ' + d));
    const deadline = Date.now() + 20000;
    for (;;) {
      try { const r = await get('/health'); if (r.status === 200) break; } catch {}
      if (Date.now() > deadline) throw new Error('server did not start');
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  try { await main(); } finally { if (child) child.kill('SIGTERM'); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
