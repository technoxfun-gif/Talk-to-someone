'use strict';
/*
 * ZEProX hub performance prototype (Infinity3 Wave1, workstream D) — STAGING.
 *
 * Problem: /tools/ inlines all 2,900 tool cards plus ~145 near-duplicate
 * <style> blocks and ~150 inline <script> blocks in one HTML document
 * (measured locally before this change: 2,168,870 raw bytes, 220,863 gzip,
 * ~19,273 DOM tags). The same pattern, smaller, affects /games/, /learn/
 * and /assistants/; this prototype only changes /tools/.
 *
 * Approach, with no edits to chat/safety/localization code and only two
 * small hooks in server.js:
 *   1. At startup, parse the already-built SEO_PAGES['/tools/'].extra string
 *      into an ordered list of cards plus the raw HTML between them
 *      (styles, headings, grid wrappers, block scripts). Nothing is
 *      regenerated, so card HTML/JS stays byte-identical to the original.
 *   2. The hub URL /tools/ server-renders the first 60 cards (3 original
 *      20-card blocks, including their scripts) plus a search box, a
 *      category filter and a "load more" button.
 *   3. GET /api/features/tools?page=&q=&cat=&id=&pageSize= serves further
 *      chunks as JSON { items, html, js }: html has <script> stripped out
 *      into the js array so the client can execute it after inserting the
 *      cards (innerHTML-inserted scripts never run).
 *   4. Fallbacks: /tools/?full=1 serves the original page untouched
 *      (linked from a <noscript> note and the load-more error state), and
 *      if parsing ever fails init() leaves the original page in place.
 *      Existing /tools/#<tool-id> anchor links keep working: the client
 *      fetches a missing hashed card via ?id= and scrolls to it.
 *
 * Known trade-offs (staging decision, not hidden): the initial HTML now
 * contains only the first 60 tool names, which may reduce how much of the
 * hub search engines index from this URL; searching replaces the card list
 * (clearing the search reloads page 1 from the API, re-running its block
 * scripts); category labels are derived by keyword rules below because the
 * source cards carry no category metadata.
 */
const zlib = require('zlib');

const PAGE_SIZE = 60; // 3 original 20-card blocks; keeps block scripts aligned
const state = { ready: false, originalExtra: '', cards: [], heads: [], tails: [], categories: [] };

function stripTags(html) {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function slugify(s) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Derived categories (source cards have no category metadata). Order matters:
// first matching rule wins, everything else is "everyday".
const CATEGORY_RULES = [
  ['developer', /\b(json|base64|url|uuid|hash|slug|regex|csv|css|html|javascript|code|developer|password|entropy|qr|markdown|binary|hex)\b/],
  ['health', /\b(bmi|bmr|calorie|calories|weight|body fat|health|pregnancy|blood|heart|fitness|water intake|protein|diet)\b/],
  ['study', /\b(cgpa|gpa|attendance|marks|grade|exam|study|school|college|student|percentage|fraction|average|roman numerals)\b/],
  ['text', /\b(word counter|text|lorem|character|case converter|notepad|to-do|todo|habit|names? generator|decision wheel|dice|coin|random|teams?)\b/],
  ['date-time', /\b(date|age|time|clock|timer|stopwatch|pomodoro|calendar|days|world clock)\b/],
  ['converter', /\b(convert|converter|unit|colour|color|gradient|palette|calculator|scientific)\b/],
  ['money', /(loan|emi|sip|tax|gst|interest|salary|rent|price|cost|profit|margin|discount|invoice|budget|saving|investment|ppf|nps|swp|gratuity|hra|shop|store|sale|fee|earning|revenue|expense|payment|credit|bank|finance|rupee|academy|estimate)/],
];
function classify(name, id) {
  const hay = (name + ' ' + id).toLowerCase();
  for (const [cat, re] of CATEGORY_RULES) if (re.test(hay)) return cat;
  return 'everyday';
}

// Split the raw HTML found between two cards into:
//   tail — closers + block <script>s belonging to the cards before it
//   head — style/heading/grid-open belonging to the cards after it
function splitRaw(raw) {
  let tail = '';
  let rest = raw;
  for (;;) {
    const m = rest.match(/^\s*(?:<\/(?:div|section|article)\s*>|<script\b[^>]*>[\s\S]*?<\/script>)/i);
    if (!m) break;
    tail += m[0];
    rest = rest.slice(m[0].length);
  }
  return { tail, head: rest };
}

function parseExtra(extra) {
  const cards = [];
  const raws = []; // raws[i] = raw HTML before card i; raws[cards.length] = trailing raw
  const openRe = /<div class="u-card"[^>]*>/g;
  let cursor = 0;
  let m;
  while ((m = openRe.exec(extra)) !== null) {
    const start = m.index;
    // Balanced-<div> scan for the end of this card.
    const tagRe = /<div\b[^>]*>|<\/div\s*>/g;
    tagRe.lastIndex = start;
    let depth = 0;
    let end = -1;
    let t;
    while ((t = tagRe.exec(extra)) !== null) {
      depth += t[0][1] === '/' ? -1 : 1;
      if (depth === 0) { end = tagRe.lastIndex; break; }
    }
    if (end === -1) return null; // unbalanced: caller keeps original page
    const html = extra.slice(start, end);
    const id = (m[0].match(/\bid="([^"]+)"/) || [])[1] || '';
    const name = stripTags((html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1] || id);
    const attrs = [...html.matchAll(/\b(?:placeholder|aria-label)="([^"]*)"/g)].map((x) => x[1]).join(' ');
    cards.push({
      id, name, html,
      searchText: (name + ' ' + id + ' ' + stripTags(html) + ' ' + attrs).toLowerCase(),
      elementIds: new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((x) => x[1])),
      cat: classify(name, id),
      theme: 'general',
      scripts: [],
    });
    raws.push(extra.slice(cursor, start));
    cursor = end;
    openRe.lastIndex = end;
  }
  raws.push(extra.slice(cursor));
  if (cards.length < PAGE_SIZE + 1) return null;

  const heads = [];
  const tails = [];
  raws.forEach((raw, i) => {
    if (i === 0) { tails.push(''); heads.push(raw); return; }
    const { tail, head } = splitRaw(raw);
    tails.push(tail);
    heads.push(head);
  });

  // Theme = slug of the block description paragraph in the head HTML before
  // a block's first card (e.g. "Stationery and book shop calculators.").
  // Scripts in a tail belong to the cards accumulated since the last script.
  let theme = 'general';
  let pending = [];
  for (let i = 0; i < cards.length; i++) {
    const desc = heads[i].match(/<h2[^>]*>[\s\S]*?<\/h2>\s*<p>([^<]{3,120})<\/p>/);
    if (desc) theme = slugify(desc[1].split(/\s+/).slice(0, 4).join(' ')) || theme;
    cards[i].theme = theme;
    pending.push(cards[i]);
    const scripts = [...tails[i + 1].matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((x) => x[1]);
    if (scripts.length) {
      pending.forEach((c) => { c.scripts = scripts; });
      pending = [];
    }
  }
  if (pending.length) {
    const scripts = [...tails[cards.length].matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((x) => x[1]);
    pending.forEach((c) => { c.scripts = scripts; });
  }
  return { cards, heads, tails };
}

// Original-order chunk of cards [from, to) with the raw HTML that belongs to
// it. Chunk boundaries must align with the original 20-card blocks so each
// block's script travels with all of its cards.
function chunkHtml(from, to) {
  let html = state.heads[from];
  for (let i = from; i < to; i++) {
    html += state.cards[i].html;
    if (i + 1 < to) html += state.tails[i + 1] + state.heads[i + 1];
  }
  html += state.tails[to];
  return html;
}

function splitScripts(html) {
  const js = [];
  const clean = html.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (_, code) => { js.push(code); return ''; });
  return { html: clean, js };
}

// For search results the returned cards may come from many blocks. Executing
// each whole block script (client-side, one injected <script> element each) is
// safe for handlers: top-level function declarations are instantiated before
// any statement runs, and data tables are assigned before anything that can
// throw on a missing element. The only things a missing sibling card can
// break are immediate bindings/initialisers for the returned card itself
// (e.g. $('wcIn').oninput = ...), so those statements are extracted and
// appended after the block scripts.
function extractBindings(script, elementIds) {
  const out = [];
  const re = /(?:\$\('([^']+)'\)|document\.getElementById\('([^']+)'\))\.(on\w+)\s*=\s*/g;
  let m;
  while ((m = re.exec(script)) !== null) {
    const id = m[1] || m[2];
    if (!elementIds.has(id)) continue;
    const rest = script.slice(re.lastIndex);
    const fn = rest.match(/^function\s*\([^)]*\)\s*\{/);
    if (fn) {
      let depth = 0;
      let i = fn[0].length - 1;
      for (; i < rest.length; i++) {
        if (rest[i] === '{') depth++;
        else if (rest[i] === '}' && --depth === 0) { i++; break; }
      }
      out.push(script.slice(m.index, re.lastIndex + i) + ';');
    } else {
      const name = rest.match(/^[A-Za-z_$][\w$]*/);
      if (name) out.push(script.slice(m.index, re.lastIndex) + name[0] + ';');
    }
  }
  // Bare initialiser calls like mdGo(); — only when every element the
  // function touches is present in the returned cards.
  const callRe = /(?:^|;|\n)\s*([A-Za-z_$][\w$]*)\(\);/g;
  while ((m = callRe.exec(script)) !== null) {
    const def = script.match(new RegExp('function\\s+' + m[1] + '\\s*\\([^)]*\\)\\s*\\{'));
    if (!def) continue;
    const bodyStart = def.index + def[0].length;
    let depth = 1;
    let i = bodyStart;
    for (; i < script.length && depth > 0; i++) {
      if (script[i] === '{') depth++;
      else if (script[i] === '}') depth--;
    }
    const refs = [...script.slice(bodyStart, i).matchAll(/(?:\$\(|getElementById\()'([^']+)'\)/g)].map((x) => x[1]);
    if (refs.length && refs.every((id) => elementIds.has(id))) out.push(m[1] + '();');
  }
  return out;
}

function searchJs(cards) {
  const elementIds = new Set();
  cards.forEach((c) => c.elementIds.forEach((id) => elementIds.add(id)));
  const seen = new Set();
  const js = [];
  for (const card of cards) {
    for (const script of card.scripts) {
      if (seen.has(script)) continue;
      seen.add(script);
      js.push(script);
      js.push(...extractBindings(script, elementIds));
    }
  }
  return js;
}

function queryTools(params) {
  const q = String(params.q || '').slice(0, 100).trim().toLowerCase();
  const cat = String(params.cat || '').slice(0, 60).trim().toLowerCase();
  const id = String(params.id || '').slice(0, 80).trim();
  // Page size is rounded to a whole number of original 20-card blocks.
  let pageSize = Math.round((Number(params.pageSize) || PAGE_SIZE) / 20) * 20;
  pageSize = Math.min(120, Math.max(20, pageSize));

  let matches;
  if (id) {
    matches = state.cards.filter((c) => c.id === id);
  } else if (!q && !cat) {
    matches = state.cards;
  } else {
    const tokens = q.split(/\s+/).filter(Boolean);
    matches = state.cards.filter((c) =>
      (!cat || c.cat === cat || c.theme === cat) &&
      tokens.every((tok) => c.searchText.includes(tok)));
    if (q) { // exact-id and name-prefix matches first, original order otherwise
      const rank = (c) => (c.id === q ? 0 : c.name.toLowerCase().startsWith(q) ? 1 : 2);
      matches = matches.map((c, i) => [rank(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
    }
  }

  const total = matches.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(pages, Math.max(1, Number(params.page) || 1));
  const slice = matches.slice((page - 1) * pageSize, page * pageSize);

  let html;
  let js;
  if (!q && !cat && !id) {
    const from = (page - 1) * pageSize;
    ({ html, js } = splitScripts(chunkHtml(from, from + slice.length)));
  } else {
    html = '<div class="u-grid">' + slice.map((c) => c.html).join('') + '</div>';
    js = searchJs(slice);
  }
  return {
    ok: true, total, page, pageSize, pages,
    hasMore: page < pages, nextPage: page < pages ? page + 1 : null,
    categories: state.categories,
    items: slice.map((c) => ({ id: c.id, name: c.name, cat: c.cat, theme: c.theme })),
    html, js,
  };
}

const CLIENT_JS = `<script>
(function(){
var box=document.getElementById('zxPerfCards'),btn=document.getElementById('zxPerfMore'),
status=document.getElementById('zxPerfStatus'),qIn=document.getElementById('zxPerfQ'),
catIn=document.getElementById('zxPerfCat'),shown=${PAGE_SIZE},total=${0},page=1,loading=false,timer=null;
function runJs(list){(list||[]).forEach(function(code){var s=document.createElement('script');s.textContent=code;document.body.appendChild(s);s.remove()})}
function tt(k,v){return window.ZXI18N?window.ZXI18N.tt(k,v):k}
function setStatus(){var v={shown:shown,total:total,noun:window.ZXI18N?tt('hubNounTools'):'tools'};status.textContent=window.ZXI18N?tt(qIn.value||catIn.value?'hubShowingMatching':'hubShowing',v):'Showing '+shown+' of '+total+' tools.'}
function updateBtn(hasMore){btn.style.display=hasMore?'':'none'}
function fetchPage(p,replace){
 if(loading)return;loading=true;btn.disabled=true;btn.textContent=window.ZXI18N?tt('hubLoading'):'Loading…';
 var qs=new URLSearchParams({page:p,q:qIn.value.trim(),cat:catIn.value});
 fetch('/api/features/tools?'+qs).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})
 .then(function(d){
   if(replace){box.innerHTML=d.html;shown=d.items.length}else{d.items.forEach(function(i){var old=document.getElementById(i.id);if(old&&box.contains(old)){old.remove();shown--}});box.insertAdjacentHTML('beforeend',d.html);shown+=d.items.length}
   runJs(d.js);total=d.total;page=d.page;updateBtn(d.hasMore);setStatus();
   var url=new URL(location.href);
   if(qIn.value.trim())url.searchParams.set('q',qIn.value.trim());else url.searchParams.delete('q');
   if(catIn.value)url.searchParams.set('cat',catIn.value);else url.searchParams.delete('cat');
   history.replaceState(null,'',url);
 }).catch(function(){
   status.innerHTML=(window.ZXI18N?tt('hubLoadError'):'Could not load more.')+' <a href="/tools/?full=1">'+(window.ZXI18N?tt('hubOpenFull'):'Open the full page')+'</a>';
 }).finally(function(){loading=false;btn.disabled=false;btn.textContent=window.ZXI18N?tt('hubLoadMore'):'Load more'});
}
btn.onclick=function(){fetchPage(page+1,false)};
// zx-i18n.js loads with defer, after this inline script: re-localize the
// dynamic status/button once the dictionary is ready (DOMContentLoaded).
document.addEventListener('DOMContentLoaded',function(){if(total>0)setStatus();if(!loading&&window.ZXI18N)btn.textContent=tt('hubLoadMore')});
function search(){page=1;fetchPage(1,true)}
qIn.oninput=function(){clearTimeout(timer);timer=setTimeout(search,250)};
catIn.onchange=search;
// Restore a shared search URL, or load a deep-linked tool that is not in
// the first ${PAGE_SIZE} server-rendered cards (e.g. /tools/#w147sfday).
var params=new URLSearchParams(location.search);
if(params.get('q')||params.get('cat')){qIn.value=params.get('q')||'';catIn.value=params.get('cat')||'';search();return}
total=Number(box.dataset.total)||shown;setStatus();
var hash=location.hash.slice(1);
if(hash&&!document.getElementById(hash)){
 fetch('/api/features/tools?id='+encodeURIComponent(hash)).then(function(r){return r.json()}).then(function(d){
   if(!d.items.length)return;
   box.insertAdjacentHTML('afterbegin',d.html);runJs(d.js);shown+=d.items.length;setStatus();
   var el=document.getElementById(hash);if(el)el.scrollIntoView();
 }).catch(function(){});
}
})();
</script>`;

function hubExtra() {
  const options = state.categories
    .map((c) => '<option value="' + c.name + '" data-zx-i18n-cat="' + c.name + '" data-zx-i18n-count="' + c.count + '">' + c.name + ' (' + c.count + ')</option>').join('');
  return '<style>.zx-perf{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:18px 0}'
    + '.zx-perf input,.zx-perf select{flex:1 1 220px;box-sizing:border-box;padding:12px 14px;border-radius:999px;'
    + 'border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.25);color:inherit;font-size:16px}'
    + '.zx-perf select option{color:#14121D}</style>'
    + '<p data-zx-i18n="hubNoteTools" data-zx-i18n-count="' + state.cards.length + '">Cards load in batches; search covers all ' + state.cards.length + ' tool cards. Tool names and tool content are in English for now.</p>'
    + '<div class="zx-perf" role="search">'
    + '<input type="search" id="zxPerfQ" placeholder="Search ' + state.cards.length + ' tools…" data-zx-i18n-placeholder="hubSearchTools" data-zx-i18n-count="' + state.cards.length + '" data-zx-i18n-aria="search" aria-label="Search tools">'
    + '<select id="zxPerfCat" data-zx-i18n-aria="hubCategory" aria-label="Category"><option value="" data-zx-i18n="hubAllCategories">All categories</option>' + options + '</select>'
    + '</div>'
    + '<p id="zxPerfStatus" aria-live="polite">Showing ' + PAGE_SIZE + ' of ' + state.cards.length + ' tools.</p>'
    + '<noscript><p>JavaScript is off, so only the first ' + PAGE_SIZE + ' tools are shown here. '
    + '<a href="/tools/?full=1">Open the full tools page</a> to see all ' + state.cards.length + '.</p></noscript>'
    + '<div id="zxPerfCards" data-total="' + state.cards.length + '">'
    + chunkHtml(0, PAGE_SIZE)
    + '</div>'
    + '<p style="text-align:center;margin:22px 0"><button type="button" class="u-btn" id="zxPerfMore" '
    + 'style="padding:14px 30px;font-size:16px" data-zx-i18n="hubLoadMore">Load more</button></p>'
    + CLIENT_JS;
}

// Called once from server.js after universe.register() has built all pages.
function init(SEO_PAGES) {
  const page = SEO_PAGES['/tools/'];
  if (!page || !page.extra) return false;
  try {
    const parsed = parseExtra(page.extra);
    if (!parsed) return false; // fallback: original page untouched
    state.originalExtra = page.extra;
    state.cards = parsed.cards;
    state.heads = parsed.heads;
    state.tails = parsed.tails;
    const counts = {};
    state.cards.forEach((c) => { counts[c.cat] = (counts[c.cat] || 0) + 1; });
    state.categories = Object.keys(counts).sort().map((name) => ({ name, count: counts[name] }));
    state.ready = true;
    page.extra = hubExtra();
    return true;
  } catch (e) {
    console.error('perf tools init', e.message);
    state.ready = false;
    return false;
  }
}

function isFull(url) {
  try {
    const params = new URL(url, 'http://localhost').searchParams;
    return params.get('full') === '1' || params.get('perf') === '0';
  } catch { return false; }
}
function fullPage(page) {
  return state.ready ? Object.assign({}, page, { extra: state.originalExtra }) : page;
}

function handleApi(req, res, headers) {
  if (!state.ready) {
    res.writeHead(503, Object.assign({}, headers, { 'Content-Type': 'application/json; charset=utf-8' }));
    res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ ok: false, error: 'tools index unavailable; use /tools/?full=1' }));
    return;
  }
  const params = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams);
  const body = Buffer.from(JSON.stringify(queryTools(params)));
  const useGz = req.method !== 'HEAD' && body.length > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  const out = useGz ? zlib.gzipSync(body, { level: 6 }) : body;
  const h = Object.assign({}, headers, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=300',
    'Content-Length': out.length,
  });
  if (useGz) { h['Content-Encoding'] = 'gzip'; h.Vary = 'Accept-Encoding'; }
  res.writeHead(200, h);
  res.end(req.method === 'HEAD' ? undefined : out);
}

module.exports = { init, isFull, fullPage, handleApi, queryTools, PAGE_SIZE, _state: state };
