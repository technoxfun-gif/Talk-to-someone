'use strict';
/*
 * Local check for the /tools/ hub pagination prototype (perf.js).
 * Spawns server.js on a test port (or uses BASE_URL if set), then verifies:
 *   - hub sizes (raw/gzip/DOM-tag estimate/script count) before-style vs now
 *   - /tools/ server-renders exactly 60 cards; ?full=1 keeps every card
 *   - API pagination partitions all tool ids exactly once, in original order
 *   - API search/category/id lookups are consistent, and lazy-loaded card JS
 *     actually runs (executed in a vm with a stub DOM)
 *   - every internal link on the initial /tools/ page resolves with 200
 * Run: node scripts/perf-tools-check.js
 */
const assert = require('assert');
const http = require('http');
const vm = require('vm');
const zlib = require('zlib');
const { spawn } = require('child_process');
const path = require('path');

const PORT = 3198;
const BASE = process.env.BASE_URL || `http://127.0.0.1:${PORT}`;

function get(p, gzip) {
  return new Promise((resolve, reject) => {
    const req = http.get(BASE + p, { headers: gzip ? { 'Accept-Encoding': 'gzip' } : {} }, (res) => {
      const chunks = [];
      res.on('data', (d) => chunks.push(d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
  });
}
const getText = async (p) => { const r = await get(p); return { ...r, text: r.buf.toString('utf8') }; };
const getJson = async (p) => { const r = await getText(p); assert.strictEqual(r.status, 200, p); return JSON.parse(r.text); };
const cardIds = (html) => [...html.matchAll(/<div class="u-card" id="([^"]+)"/g)].map((m) => m[1]);

function bench(label, html, buf, gzBuf) {
  const row = {
    page: label,
    rawBytes: buf.length,
    gzipBytes: gzBuf.length,
    domTagEstimate: (html.match(/<[a-zA-Z][^>]*>/g) || []).length,
    scripts: (html.match(/<script\b/gi) || []).length,
    scriptBytes: [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
      .reduce((s, m) => s + Buffer.byteLength(m[1]), 0),
    uCards: cardIds(html).length,
  };
  console.log('BENCH ' + JSON.stringify(row));
  return row;
}

// Execute lazy-loaded JS against stub elements seeded with the card's own
// default input values, so we prove the handler works, not just parses.
function runCardJs(jsList, cardHtml) {
  const elements = {};
  const mk = (id) => (elements[id] = elements[id] || {
    id, value: '', textContent: '', innerHTML: '', style: {}, dataset: {},
    querySelectorAll: () => [], addEventListener() {}, appendChild() {},
  });
  for (const m of cardHtml.matchAll(/<input[^>]*\bid="([^"]+)"[^>]*>/g)) {
    mk(m[1]).value = (m[0].match(/\bvalue="([^"]*)"/) || [])[1] || '';
  }
  for (const m of cardHtml.matchAll(/<textarea[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/textarea>/g)) {
    mk(m[1]).value = m[2].replace(/&#10;/g, '\n');
  }
  const store = {};
  const sandbox = {
    console, setInterval: () => 0, clearInterval() {}, setTimeout, clearTimeout,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    navigator: {},
    document: {
      getElementById: mk,
      querySelectorAll: () => [],
      createElement: () => mk('__created'),
      head: { appendChild() {} },
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const code of jsList) {
    try { vm.runInContext(code, sandbox); } catch (e) { /* sibling-card init may throw; handlers are hoisted */ }
  }
  return { sandbox, elements };
}

async function main() {
  // Hub benchmarks (initial HTML only; API chunks are measured separately).
  const hubs = {};
  for (const p of ['/tools/', '/tools/?full=1', '/games/', '/learn/', '/assistants/']) {
    const raw = await get(p);
    const gz = await get(p, true);
    assert.strictEqual(raw.status, 200, p);
    assert.strictEqual(gz.headers['content-encoding'], 'gzip', p + ' gzip');
    hubs[p] = bench(p, raw.buf.toString('utf8'), raw.buf, gz.buf);
    hubs[p].html = raw.buf.toString('utf8');
  }
  const fullIds = cardIds(hubs['/tools/?full=1'].html);
  assert.strictEqual(hubs['/tools/'].uCards, 60, 'initial /tools/ renders 60 cards');
  assert.ok(hubs['/tools/'].rawBytes < hubs['/tools/?full=1'].rawBytes / 5, 'initial /tools/ is far smaller than full');
  assert.ok(hubs['/tools/'].html.includes('id="zxPerfQ"'), 'search box present');
  assert.ok(hubs['/tools/'].html.includes('/tools/?full=1'), 'full fallback linked');
  assert.strictEqual(
    (hubs['/tools/'].html.match(/<title>([^<]*)/) || [])[1],
    (hubs['/tools/?full=1'].html.match(/<title>([^<]*)/) || [])[1], 'title unchanged');
  console.log(`PASS initial /tools/: 60 of ${fullIds.length} cards, full fallback intact`);

  // Pagination: every id exactly once, original order, scripts separated.
  const first = await getJson('/api/features/tools?page=1');
  assert.strictEqual(first.total, fullIds.length);
  assert.strictEqual(first.pageSize, 60);
  const seen = [];
  for (let page = 1; page <= first.pages; page++) {
    const d = page === 1 ? first : await getJson('/api/features/tools?page=' + page);
    assert.strictEqual(d.page, page);
    assert.strictEqual(d.hasMore, page < d.pages);
    assert.ok(!/<script\b/i.test(d.html), 'chunk html has no script tags');
    assert.ok(d.js.length > 0, 'chunk js present');
    assert.deepStrictEqual(cardIds(d.html), d.items.map((i) => i.id), 'html/items agree page ' + page);
    seen.push(...d.items.map((i) => i.id));
  }
  assert.deepStrictEqual(seen, fullIds, 'pagination partitions all ids in original order');
  const clamped = await getJson('/api/features/tools?page=9999&pageSize=1000');
  assert.strictEqual(clamped.page, clamped.pages, 'page clamped');
  assert.strictEqual(clamped.pageSize, 120, 'pageSize capped');
  const apiGz = await get('/api/features/tools?page=2', true);
  assert.strictEqual(apiGz.headers['content-encoding'], 'gzip', 'API gzip');
  console.log(`PASS pagination: ${first.pages} pages, ${seen.length} ids, order preserved, API gzip ${apiGz.buf.length} bytes for page 2`);

  // Search / category / id.
  const sheep = await getJson('/api/features/tools?q=sheep');
  assert.ok(sheep.total > 0 && sheep.items.every((i) => /sheep/i.test(i.name)), 'q=sheep');
  const calc = await getJson('/api/features/tools?q=calculator');
  assert.ok(calc.total > sheep.total, 'q=calculator broader than q=sheep');
  const none = await getJson('/api/features/tools?q=zzzznotatool');
  assert.strictEqual(none.total, 0); assert.strictEqual(none.items.length, 0);
  let catSum = 0;
  for (const c of first.categories) {
    const d = await getJson('/api/features/tools?cat=' + c.name);
    assert.strictEqual(d.total, c.count, 'cat=' + c.name);
    assert.ok(d.items.every((i) => i.cat === c.name));
    catSum += d.total;
  }
  assert.strictEqual(catSum, first.total, 'categories partition all tools');
  const combo = await getJson('/api/features/tools?cat=health&q=bmi');
  assert.ok(combo.total > 0 && combo.items.every((i) => i.cat === 'health'), 'cat+q combined');
  console.log('PASS search/category: ' + JSON.stringify({
    sheep: sheep.total, calculator: calc.total, categories: first.categories, healthBmi: combo.total,
  }));

  // Deep-link id lookup + lazy JS actually runs for a late-wave card.
  const lateId = fullIds[fullIds.length - 1];
  const late = await getJson('/api/features/tools?id=' + encodeURIComponent(lateId));
  assert.strictEqual(late.total, 1); assert.strictEqual(late.items[0].id, lateId);
  const prefix = lateId.match(/^w\d+/)[0];
  const toolFn = prefix + 'tool';
  const { sandbox, elements } = runCardJs(late.js, late.html);
  assert.strictEqual(typeof sandbox[toolFn], 'function', toolFn + ' defined by lazy js');
  sandbox[toolFn](lateId.slice(prefix.length));
  assert.ok(elements[lateId + 'O'].textContent.length > 0, 'late card computes: ' + elements[lateId + 'O'].textContent);
  console.log(`PASS deep-link ${lateId}: lazy JS runs, output "${elements[lateId + 'O'].textContent}"`);

  // Search-result JS re-binds immediate handlers (markdown preview).
  const md = await getJson('/api/features/tools?id=markdown');
  assert.strictEqual(md.total, 1);
  const mdRun = runCardJs(md.js, md.html);
  assert.strictEqual(typeof mdRun.elements.mdIn.oninput, 'function', 'mdIn.oninput bound');
  assert.ok(mdRun.elements.mdOut.innerHTML.includes('Hello'), 'markdown initial render ran');
  console.log('PASS search JS bindings: markdown oninput + initial render');

  // Crawl: hubs + every internal link on the initial /tools/ page.
  const hrefs = new Set(['/tools/', '/games/', '/learn/', '/assistants/']);
  for (const m of hubs['/tools/'].html.matchAll(/href="(\/[^"#]*)[^"]*"/g)) hrefs.add(m[1]);
  let checked = 0;
  for (const href of hrefs) {
    const r = await get(href);
    assert.strictEqual(r.status, 200, 'link ' + href + ' -> ' + r.status);
    checked++;
  }
  console.log(`PASS crawl: ${checked} internal URLs from /tools/ all 200`);
  console.log('ALL PERF CHECKS PASSED');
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
