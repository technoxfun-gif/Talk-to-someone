'use strict';
/* Flagship pages check: node scripts/flagship-check.js [baseUrl]
 * For each of the 80 flagship routes: 200, unique title/description,
 * self-canonical, viewport, single H1, instructions + example present,
 * related links resolve, in sitemap (exactly 80 flagship URLs), and the
 * extracted hub JS actually runs: page script executed in a DOM stub
 * (getElementById only returns ids present on the page) and every
 * onclick handler in the card invoked. Exit 1 on any problem. */
const vm = require('vm');
const { webcrypto } = require('crypto');
const flagship = require('../flagship');
const base = (process.argv[2] || 'http://127.0.0.1:3212').replace(/\/$/, '');

const paintLog = { ops: 0, speaks: 0 };
function makeEl(id, value) {
  const el = {
    id, value: value || '', textContent: '', innerHTML: '', style: {}, dataset: {},
    children: [], classList: { add() {}, remove() {}, toggle() { return false; }, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, addEventListener() {},
    appendChild(c) { return c; }, removeChild() {}, focus() {}, click() { if (el.onclick) el.onclick(); },
    querySelectorAll() { return []; }, querySelector() { return null; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 300, height: 200 }; },
    toDataURL() { return 'data:image/png;base64,stub'; },
    getContext() {
      return new Proxy({}, { get: (t, p) => (p in t ? t[p]
        : /Gradient/.test(String(p)) ? () => ({ addColorStop() {} })
        : p === 'measureText' ? () => ({ width: 10 }) : () => { paintLog.ops++; }),
        set: (t, p, v) => { t[p] = v; return true; } });
    },
  };
  return el;
}

async function runPageJs(html) {
  paintLog.ops = 0; paintLog.speaks = 0;
  const ids = new Map();
  for (const m of html.matchAll(/<(?:input|textarea|select|button|div|p|span|canvas|iframe|ul|ol|h3)[^>]*\bid="([^"]+)"([^>]*)>/g)) {
    let v = (m[0].match(/\bvalue="([^"]*)"/) || [])[1];
    if (!v && /type="date"/.test(m[0])) v = '2000-01-15';
    else if (!v && /type="number"/.test(m[0])) v = '10';
    if (!ids.has(m[1])) ids.set(m[1], makeEl(m[1], v));
  }
  for (const m of html.matchAll(/<textarea[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/textarea>/g)) {
    if (ids.has(m[1]) && !ids.get(m[1]).value) ids.get(m[1]).value = m[2];
  }
  for (const m of html.matchAll(/<select[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
    const opt = m[2].match(/<option value="([^"]*)"/);
    if (opt && ids.has(m[1])) ids.get(m[1]).value = opt[1];
  }
  const timers = [];
  const sandbox = {
    console, Math, JSON, Date, Array, Object, String, Number, Boolean, RegExp, Error, Promise, Set, Map,
    Uint8Array, Uint32Array, TextEncoder, parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    crypto: webcrypto, navigator: { vibrate() {}, userAgent: 'flagship-check' },
    localStorage: { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } },
    speechSynthesis: { speak() { paintLog.speaks++; }, cancel() {}, getVoices() { return []; } }, SpeechSynthesisUtterance: function (t) { this.text = t; },
    setInterval(fn) { timers.push(fn); return timers.length; }, clearInterval() {},
    setTimeout(fn) { timers.push(fn); return timers.length; }, clearTimeout() {},
    requestAnimationFrame() { return 1; }, cancelAnimationFrame() {},
    alert() {}, fetch() { return Promise.reject(new Error('offline in check')); },
    document: {
      getElementById(id) { return ids.get(id) || null; },
      querySelectorAll() { return []; }, querySelector() { return null; },
      createElement() { return makeEl(''); },
      addEventListener() {}, body: makeEl('body'), head: makeEl('head'),
      documentElement: makeEl('html'), activeElement: makeEl(''),
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  // The flagship script is the one right after the hub-note paragraph.
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter((m) => !/ld\+json/.test(m[1]) && m[2].trim() && !m[2].trim().startsWith('{'))
    .map((m) => m[2]);
  // Card script (longest non-depth) + Wave3 depth script (/*zx-depth*/),
  // executed in document order so depth wrappers see the card globals.
  const cardJs = scripts.filter((x) => !x.includes('/*zx-depth*/')).sort((a, b) => b.length - a.length)[0] || '';
  const depthJs = scripts.filter((x) => x.includes('/*zx-depth*/'));
  const js = cardJs;
  vm.runInContext(cardJs, sandbox, { timeout: 2000 });
  for (const d of depthJs) vm.runInContext(d, sandbox, { timeout: 2000 });
  for (const fn of timers.splice(0)) { try { fn(); } catch (e) { /* interval tick errors reported via handlers below if relevant */ } }
  // Invoke every onclick handler expression found in the card.
  const calls = new Set();
  const cardRegion = (html.split('u-grid fx-grid')[1] || '').split('Same working')[0];
  for (const m of cardRegion.matchAll(/\bonclick="([^"]*)"/g)) {
    const call = m[1].trim();
    if (/^[A-Za-z_$][\w$]*\([\w$'\",.\s-]*\)$/.test(call)) calls.add(call);
  }
  const errors = [];
  for (const call of calls) {
    try {
      const r = vm.runInContext(call, sandbox, { timeout: 2000 });
      if (r && r.catch) r.catch((e) => errors.push(call + ' -> ' + e.message));
    } catch (e) { errors.push(call + ' -> ' + e.message); }
  }
  for (const el of ids.values()) {
    if (typeof el.onclick === 'function') { try { el.onclick.call(el); } catch (e) { errors.push('click#' + el.id + ' -> ' + e.message); } }
    if (typeof el.onchange === 'function') { try { el.onchange.call(el); } catch (e) { errors.push('change#' + el.id + ' -> ' + e.message); } }
  }
  for (const fn of timers.splice(0)) { try { fn(); } catch (e) {} }
  await new Promise((res) => setTimeout(res, 80)); // async handlers (SHA-256)
  for (const el of ids.values()) {
    if (typeof el.oninput === 'function') { try { el.oninput.call(el); } catch (e) { errors.push('oninput#' + el.id + ' -> ' + e.message); } }
  }
  const rendered = [...ids.values()].filter((el) => (el.innerHTML && el.innerHTML.length > 3) || (el.textContent && el.textContent.length > 1) || el.srcdoc).length
    + (paintLog.ops > 0 ? 1 : 0) + (paintLog.speaks > 0 ? 1 : 0); // canvas/speech output counts as rendered
  return { jsBytes: js.length, calls: [...calls], errors, rendered };
}

(async () => {
  const problems = [];
  const titles = new Map(), descs = new Map();
  const routes = [];
  for (const hub of flagship.HUBS) for (const item of hub.items) routes.push(hub.path + item.slug + '/');
  if (routes.length !== 80) problems.push('expected 80 routes, got ' + routes.length);

  const sm = await (await fetch(base + '/sitemap.xml')).text();
  const smUrls = [...sm.matchAll(/<loc>https:\/\/zeprox\.cyou([^<]*)<\/loc>/g)].map((m) => m[1]);
  const smFlagship = smUrls.filter((u) => routes.includes(u));
  if (smFlagship.length !== 80) problems.push('sitemap flagship URLs = ' + smFlagship.length + ' (expected 80)');
  console.log('sitemap total', smUrls.length, '| flagship in sitemap', smFlagship.length);

  const linkCache = new Map();
  async function status(path) {
    if (!linkCache.has(path)) {
      try { linkCache.set(path, (await fetch(base + path)).status); }
      catch { linkCache.set(path, 0); }
    }
    return linkCache.get(path);
  }

  for (const path of routes) {
    const r = await fetch(base + path);
    const html = await r.text();
    const fail = (msg) => problems.push(path + ' ' + msg);
    if (r.status !== 200) { fail('status ' + r.status); continue; }
    const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
    const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
    if (!title || titles.has(title)) fail('title missing/duplicate: ' + title);
    if (!desc || descs.has(desc)) fail('desc missing/duplicate');
    if (desc.length > 165) fail('desc too long ' + desc.length);
    titles.set(title, path); descs.set(desc, path);
    if (!html.includes('<link rel="canonical" href="https://zeprox.cyou' + path + '">')) fail('canonical not self');
    if (!html.includes('name="viewport"')) fail('no viewport');
    if ((html.match(/<h1[ >]/g) || []).length !== 1) fail('H1 count != 1');
    if (!html.includes('How it works')) fail('no instructions');
    if (!html.includes('Example')) fail('no example');
    if (!/class="(u-card|card)"/.test(html)) fail('no working card embedded');
    const rel = [...html.matchAll(/<li><a href="(\/(?:tools|games|learn|create|ai)\/[^"]*)">/g)].map((m) => m[1]);
    if (rel.length < 4) fail('related links < 4: ' + rel.length);
    for (const link of rel) if ((await status(link)) !== 200) fail('related link ' + link + ' not 200');
    try {
      const res = await runPageJs(html);
      if (res.jsBytes < 200) fail('extracted JS suspiciously small: ' + res.jsBytes + 'B');
      if (!res.rendered) fail('nothing rendered by init/handlers (dead page?)');
      for (const e of res.errors) fail('handler error: ' + e);
      console.log('ok', path, html.length + 'B', 'js', res.jsBytes + 'B', 'handlers', res.calls.length, 'rendered', res.rendered);
    } catch (e) {
      fail('page JS threw: ' + e.message);
    }
  }
  for (const hub of ['/tools/', '/games/', '/learn/', '/create/', '/ai/']) {
    if ((await status(hub)) !== 200) problems.push(hub + ' hub not 200');
  }
  await new Promise((res) => setTimeout(res, 600)); // let async handler errors land
  if (problems.length) { console.log('\nPROBLEMS (' + problems.length + '):'); problems.forEach((p) => console.log(' -', p)); process.exit(1); }
  console.log('\nAll 80 flagship pages OK');
})().catch((e) => { console.error(e); process.exit(1); });
