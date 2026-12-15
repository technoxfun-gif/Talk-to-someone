'use strict';
/*
 * ZEProX hub pagination (Infinity3 Wave2 Task1) — STAGING, no deploy.
 *
 * Extends the Wave1 /tools/ pattern (perf.js, untouched) to /games/,
 * /learn/, /assistants/ and /communities/. Same approach: parse the
 * already-built SEO_PAGES[path].extra into ordered items plus the raw
 * HTML between them, server-render only the first chunk, and serve the
 * rest via GET /api/features/<hub>?page=&q=&cat=&id=&pageSize=.
 * Nothing is regenerated, so item HTML/JS stays byte-identical to the
 * original (one exception: the old wave19 in-page filter script is
 * stripped from the paginated render/API because it hides cards past
 * 40 and labels the visible subset as the total; ?full=1 keeps the
 * original page completely untouched, filter included).
 *
 * Differences from /tools/:
 *  - Item shapes differ: u-cards everywhere, plus <article class="tile">
 *    link tiles on /communities/ (650 tiles + 20 u-cards = 670 listed
 *    topic pages, after addCoreCommunities adds the 8 core tiles).
 *  - Block sizes vary (mostly 10, some 12/16/20/40), so page boundaries
 *    are aligned to block starts (a head containing <h2>/<style>) at or
 *    after the target size instead of a fixed count. Sequential
 *    load-more therefore replays the original extra in order, scripts
 *    included; search/category results return cards plus the scripts
 *    that define their handlers / initialise them.
 *  - Honest labels: games = 1,538 cards + 12 section games = 1,550;
 *    assistants = rule-based message templates, not AI models;
 *    communities = topic pages, not active communities.
 *  - Parse failure for any hub leaves that hub's original page in place.
 *
 * Known trade-offs (same as tools): initial HTML contains only the
 * first chunk of item names (SEO), searching replaces the list
 * (clearing restores chunk 1, including the games section games),
 * categories are keyword-derived because source items carry no
 * category metadata.
 */
const zlib = require('zlib');

const PAGE_SIZE = 60;
const W19_RE = /<script\b[^>]*>[\s\S]*?zx-perf-w19[\s\S]*?<\/script>/gi;

const HUBS = {
  games: {
    path: '/games/', itemTags: ['div'], noun: 'game cards', nounKey: 'hubNounGames', searchKey: 'hubSearchGames', noteKey: 'hubNoteGames',
    searchPlaceholder: (n) => 'Search ' + n + ' game cards…',
    note: (n) => 'Honest count: ' + n.toLocaleString('en-IN') + ' game cards below plus 12 section games '
      + '(geography/emoji/flag quizzes, Connect Four, chess, checkers, word scramble, trivia, drawing, '
      + 'memory match, Sudoku and 2048) = ' + (n + 12).toLocaleString('en-IN') + ' games. '
      + 'Cards load in batches; search covers all ' + n.toLocaleString('en-IN') + ' cards.',
    categories: [
      ['quiz', /\b(quiz|trivia|true or false)\b/],
      ['word', /\b(word|scramble|spelling|anagram|letter|vocabulary|hangman)\b/],
      ['sprint-drills', /\bsprint\b/],
      ['maths', /\b(math|maths|number|multiplication|addition|subtraction|division|fraction|times table|counting|arithmetic)\b/],
      ['board', /\b(chess|checkers|connect four|tic|board|dice|ludo|carrom|snake)\b/],
      ['geography', /\b(geography|flag|capital|country|countries|map|river|mountain|ocean|continent)\b/],
      ['sports', /\b(cricket|football|soccer|tennis|badminton|hockey|basketball|sport|penalty|goal)\b/],
      ['puzzle', /\b(puzzle|memory|match|logic|sudoku|2048|slide|brain|pattern|sequence)\b/],
      ['arcade', /\b(pop|catch|jump|run|race|racing|shoot|aim|reflex|tap|bubble|fruit|snake|flappy|brick|pong)\b/],
    ],
  },
  learn: {
    path: '/learn/', itemTags: ['div'], noun: 'learning activities', nounKey: 'hubNounLearn', searchKey: 'hubSearchLearn', noteKey: 'hubNoteLearn',
    searchPlaceholder: (n) => 'Search ' + n + ' learning activities…',
    note: (n) => n.toLocaleString('en-IN') + ' practice activities (flashcards, quizzes and drills) load in '
      + 'batches; search and categories cover all of them.',
    categories: [
      ['languages', /\b(vocabulary|phrasebook|hindi|spanish|french|german|japanese|korean|arabic|urdu|bengali|tamil|telugu|kannada|malayalam|marathi|punjabi|gujarati|language|words)\b/],
      ['commerce', /\b(accountancy|commerce|journal|ledger|depreciation|partnership|balance sheet|cash flow|business|economics|marketing|finance|gst|tax)\b/],
      ['maths', /\b(math|maths|algebra|geometry|fraction|decimal|percentage|ratio|trigonometry|arithmetic|number|tables|multiplication)\b/],
      ['science', /\b(science|physics|chemistry|biology|motion|energy|cell|atom|electric|light|sound|earth|space|human body)\b/],
      ['english', /\b(english|grammar|spelling|reading|writing|essay|vocabulary|synonym|antonym|tense|sentence)\b/],
      ['coding', /\b(coding|code|computer|programming|html|javascript|typing|keyboard|internet)\b/],
      ['geography-history', /\b(geography|history|civics|map|india|world|constitution|river|mountain|capital)\b/],
    ],
  },
  assistants: {
    path: '/assistants/', itemTags: ['div'], noun: 'message templates', nounKey: 'hubNounTemplates', searchKey: 'hubSearchTemplates', noteKey: 'hubNoteTemplates',
    searchPlaceholder: (n) => 'Search ' + n + ' message templates…',
    note: (n) => 'Honest label: these ' + n.toLocaleString('en-IN') + ' helpers are rule-based message '
      + 'templates that run on your device — not AI models and not an LLM. Edit the output before using it. '
      + 'Templates load in batches; search covers all of them.',
    title: (n) => 'ZEProX Message Templates — ' + n + ' Rule-Based Helpers (Not AI)',
    h1: (n) => '🤖 Message templates — ' + n + ' rule-based helpers (not AI models)',
    desc: (n) => n + ' free rule-based message templates on your device: applications, speeches, wishes and '
      + 'notices. Honest labels: string templates, not AI models or an LLM.',
    categories: [
      ['academy', /\bacademy\b/],
      ['school', /\b(school|student|teacher|exam|class|homework|admission|college|library|bus pass)\b/],
      ['speeches', /\b(speech|vote of thanks|welcome|farewell|introduction|debate|assembly|prize|annual day)\b/],
      ['applications', /\b(application|leave|request|notice|complaint|permission|certificate)\b/],
      ['business', /\b(shop|sale|offer|price|fee|payment|invoice|business|store|opening|discount|reminder)\b/],
      ['wishes', /\b(wish|wishes|birthday|congratulations|condolence|anniversary|good luck|festival|greeting|thank)\b/],
    ],
  },
  communities: {
    path: '/communities/', itemTags: ['div', 'article'], noun: 'listed topic pages', nounKey: 'hubNounTopics', searchKey: 'hubSearchTopics', noteKey: 'hubNoteTopics',
    searchPlaceholder: (n) => 'Search ' + n + ' topic pages…',
    note: (n) => 'Honest label: these are topic pages, not active communities — a page existing does not mean '
      + 'people are active in it right now. This directory lists all ' + n.toLocaleString('en-IN') + ' topic pages. '
      + 'Pages load in batches; search covers all ' + n.toLocaleString('en-IN') + '.',
    title: (n) => 'ZEProX Communities — ' + n + ' Topic Pages',
    h1: (n) => '🏘️ Communities — ' + n + ' topic pages',
    desc: (n) => n + ' interest topic pages for cricket, gaming, music, anime, study and more. Topic pages '
      + 'link to interest-matched chat; public rooms are paused for safety.',
    categories: [
      ['places', /\b(dam|bridge|gardens?|lake|fort|palace|temple|beach|hills?|valley|falls|park|city|town|village|library|lighthouse|museum|market|station|stadium|monument|memorial|tomb|mosque|church|gurudwara|waterfall|cave|island|harbour|complex|vav|stepwell|observatory|zoo|aquarium|theatre|cinema|mall|airport|university|hospital)\b/],
      ['languages', /\blanguage\b/],
      ['sports', /\b(cricket|football|tennis|badminton|chess|sport|fitness|yoga|cycling|running|gym|kabaddi|hockey)\b/],
      ['arts-media', /\b(music|movies?|anime|photography|art|drawing|dance|books?|poetry|gaming|games?|esports)\b/],
      ['study-career', /\b(study|exam|school|college|career|jobs?|startup|business|coding|programming|technology|science|space)\b/],
      ['food-nature', /\b(food|cooking|recipes?|nature|gardening|pets?|dogs?|cats?|travel|farming|spice|tea|coffee)\b/],
    ],
  },
};

const hubs = {}; // key -> state

function stripTags(html) {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function classify(cfg, name, id) {
  const hay = (name + ' ' + id).toLowerCase();
  for (const [cat, re] of cfg.categories) if (re.test(hay)) return cat;
  return 'more';
}

// Split raw HTML between two items: tail = closers + scripts belonging to
// the items before it; head = style/heading/grid-open for the items after.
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

function parseExtra(cfg, extra) {
  const items = [];
  const raws = [];
  const openRe = cfg.itemTags.includes('article')
    ? /<div class="u-card"[^>]*>|<article class="tile"[^>]*>/g
    : /<div class="u-card"[^>]*>/g;
  let cursor = 0;
  let m;
  while ((m = openRe.exec(extra)) !== null) {
    const start = m.index;
    const tag = m[0].startsWith('<article') ? 'article' : 'div';
    const tagRe = new RegExp('<' + tag + '\\b[^>]*>|</' + tag + '\\s*>', 'g');
    tagRe.lastIndex = start;
    let depth = 0;
    let end = -1;
    let t;
    while ((t = tagRe.exec(extra)) !== null) {
      depth += t[0][1] === '/' ? -1 : 1;
      if (depth === 0) { end = tagRe.lastIndex; break; }
    }
    if (end === -1) return null;
    const html = extra.slice(start, end);
    const elId = (m[0].match(/\bid="([^"]+)"/) || [])[1] || '';
    const href = (html.match(/href="(\/[^"]+\/)"/) || [])[1] || '';
    const name = stripTags((html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1] || elId || href);
    const attrs = [...html.matchAll(/\b(?:placeholder|aria-label)="([^"]*)"/g)].map((x) => x[1]).join(' ');
    const text = stripTags(html);
    items.push({
      // Stable unique API id: element id, else community href, else synthetic.
      id: elId || href || ('zx-item-' + items.length),
      elId, href, name, html,
      searchText: (name + ' ' + elId + ' ' + href + ' ' + text + ' ' + attrs).toLowerCase(),
      elementIds: new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((x) => x[1])),
      handlers: [...html.matchAll(/onclick="([A-Za-z_$][\w$]*)\(/g)].map((x) => x[1]),
      cat: classify(cfg, name + ' ' + text.slice(0, 300), elId || href),
      scripts: [],
    });
    raws.push(extra.slice(cursor, start));
    cursor = end;
    openRe.lastIndex = end;
  }
  raws.push(extra.slice(cursor));
  if (items.length < PAGE_SIZE + 1) return null;
  const ids = new Set(items.map((i) => i.id));
  if (ids.size !== items.length) return null; // duplicate ids: keep original page

  const heads = [];
  const tails = [];
  raws.forEach((raw, i) => {
    const clean = raw.replace(W19_RE, '');
    if (i === 0) { tails.push(''); heads.push(clean); return; }
    const { tail, head } = splitRaw(clean);
    tails.push(tail);
    heads.push(head);
  });

  // Script ownership, three signals (search results need their JS):
  //  1. tail scripts belong to items accumulated since the last script;
  //  2. a script defining a function an item's onclick calls;
  //  3. a script mentioning an item's element id (quiz data scripts).
  const allScripts = [];
  const collect = (raw) => {
    for (const s of raw.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
      if (!s[1].includes('zx-perf-w19')) allScripts.push(s[1]);
    }
  };
  heads.forEach(collect);
  tails.forEach(collect);
  let pending = [];
  for (let i = 0; i < items.length; i++) {
    pending.push(items[i]);
    const scripts = [...tails[i + 1].matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
      .map((x) => x[1]).filter((s) => !s.includes('zx-perf-w19'));
    if (scripts.length) {
      pending.forEach((c) => { c.scripts.push(...scripts); });
      pending = [];
    }
  }
  if (pending.length) {
    const scripts = [...tails[items.length].matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
      .map((x) => x[1]).filter((s) => !s.includes('zx-perf-w19'));
    pending.forEach((c) => { c.scripts.push(...scripts); });
  }
  const fnScripts = new Map();
  for (const script of allScripts) {
    const fns = new Set([
      ...[...script.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map((x) => x[1]),
      ...[...script.matchAll(/(?:^|[;\n])\s*(?:var\s+)?([A-Za-z_$][\w$]*)\s*=\s*function/g)].map((x) => x[1]),
    ]);
    for (const fn of fns) {
      if (!fnScripts.has(fn)) fnScripts.set(fn, []);
      fnScripts.get(fn).push(script);
    }
  }
  // Quoted-token index so id-mention lookup is not items x scripts.
  const idScripts = new Map();
  for (const script of allScripts) {
    const tokens = new Set([...script.matchAll(/'([^'\\]{2,80})'|"([^"\\]{2,80})"/g)]
      .map((x) => x[1] || x[2]));
    for (const tok of tokens) {
      if (!idScripts.has(tok)) idScripts.set(tok, []);
      idScripts.get(tok).push(script);
    }
  }
  for (const item of items) {
    for (const fn of new Set(item.handlers)) {
      for (const script of fnScripts.get(fn) || []) {
        if (!item.scripts.includes(script)) item.scripts.push(script);
      }
    }
    if (item.elId) {
      for (const script of idScripts.get(item.elId) || []) {
        if (!item.scripts.includes(script)) item.scripts.push(script);
      }
    }
  }
  // One canonical .u-card style so search results stay styled after the
  // first chunk (which carries its own block styles) is replaced.
  let cardStyle = '';
  for (const raw of heads) {
    const s = [...raw.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)].map((x) => x[0])
      .find((x) => x.includes('.u-card'));
    if (s) { cardStyle = s; break; }
  }
  return { items, heads, tails, cardStyle };
}

// Page boundaries aligned to block starts at/after the target size.
function boundaries(state, target) {
  if (state.boundaryCache.has(target)) return state.boundaryCache.get(target);
  const starts = [0];
  let from = 0;
  while (from < state.items.length) {
    let to = Math.min(state.items.length, from + target);
    while (to < state.items.length && !/<h2[\s>]|<style[\s>]/.test(state.heads[to])) to++;
    starts.push(to);
    from = to;
  }
  state.boundaryCache.set(target, starts);
  return starts;
}

function chunkHtml(state, from, to) {
  let html = state.heads[from];
  for (let i = from; i < to; i++) {
    html += state.items[i].html;
    if (i + 1 < to) html += state.tails[i + 1] + state.heads[i + 1];
  }
  html += state.tails[to];
  if (to === state.items.length) html += state.heads[to]; // trailing sections
  return html;
}

function splitScripts(html) {
  const js = [];
  const clean = html.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (_, code) => { js.push(code); return ''; });
  return { html: clean, js };
}

// Immediate bindings/initialisers for returned items (same approach as
// perf.js search): block scripts run whole, then extracted bindings for
// elements actually present are re-applied.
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

function searchJs(items) {
  const elementIds = new Set();
  items.forEach((c) => c.elementIds.forEach((id) => elementIds.add(id)));
  const seen = new Set();
  const js = [];
  for (const item of items) {
    for (const script of item.scripts) {
      if (seen.has(script)) continue;
      seen.add(script);
      js.push(script);
      js.push(...extractBindings(script, elementIds));
    }
  }
  return js;
}

function queryHub(key, params) {
  const state = hubs[key];
  const cfg = HUBS[key];
  const q = String(params.q || '').slice(0, 100).trim().toLowerCase();
  const cat = String(params.cat || '').slice(0, 60).trim().toLowerCase();
  const id = String(params.id || '').slice(0, 120).trim();
  let target = Math.round(Number(params.pageSize) || PAGE_SIZE);
  target = Math.min(120, Math.max(20, target));

  let matches;
  let page;
  let pages;
  let slice;
  if (id) {
    matches = state.items.filter((c) => c.id === id || c.elId === id || c.href === id
      || c.href === '/communities/' + id + '/');
    page = 1; pages = 1; slice = matches;
  } else if (!q && !cat) {
    const starts = boundaries(state, target);
    pages = starts.length - 1;
    page = Math.min(pages, Math.max(1, Number(params.page) || 1));
    matches = state.items;
    slice = state.items.slice(starts[page - 1], starts[page]);
    const { html, js } = splitScripts(chunkHtml(state, starts[page - 1], starts[page]));
    return result(key, cfg, state, { total: matches.length, page, pages, slice, html, js, target });
  } else {
    const tokens = q.split(/\s+/).filter(Boolean);
    matches = state.items.filter((c) =>
      (!cat || c.cat === cat) && tokens.every((tok) => c.searchText.includes(tok)));
    if (q) {
      const rank = (c) => (c.id === q || c.elId === q ? 0 : c.name.toLowerCase().startsWith(q) ? 1 : 2);
      matches = matches.map((c, i) => [rank(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
    }
    pages = Math.max(1, Math.ceil(matches.length / target));
    page = Math.min(pages, Math.max(1, Number(params.page) || 1));
    slice = matches.slice((page - 1) * target, page * target);
  }
  const gridClass = key === 'communities' ? 'grid' : 'u-grid';
  const html = '<div class="' + gridClass + '">' + slice.map((c) => c.html).join('') + '</div>';
  return result(key, cfg, state, { total: matches.length, page, pages, slice, html, js: searchJs(slice), target });
}

function result(key, cfg, state, r) {
  return {
    ok: true, hub: key, total: r.total, page: r.page, pages: r.pages,
    pageSize: r.slice.length, targetPageSize: r.target,
    hasMore: r.page < r.pages, nextPage: r.page < r.pages ? r.page + 1 : null,
    categories: state.categories,
    items: r.slice.map((c) => ({ id: c.id, name: c.name, cat: c.cat, href: c.href || null })),
    html: r.html, js: r.js,
  };
}

function clientJs(key, cfg, total, firstCount) {
  return `<script>
(function(){
var box=document.getElementById('zxHubCards'),btn=document.getElementById('zxHubMore'),
status=document.getElementById('zxHubStatus'),qIn=document.getElementById('zxHubQ'),
catIn=document.getElementById('zxHubCat'),shown=${firstCount},total=${total},page=1,loading=false,timer=null;
function runJs(list){(list||[]).forEach(function(code){var s=document.createElement('script');s.textContent=code;document.body.appendChild(s);s.remove()})}
function tt(k,v){return window.ZXI18N?window.ZXI18N.tt(k,v):k}
function setStatus(){var v={shown:shown,total:total,noun:window.ZXI18N?tt('${cfg.nounKey}'):'${cfg.noun}'};status.textContent=window.ZXI18N?tt(qIn.value||catIn.value?'hubShowingMatching':'hubShowing',v):'Showing '+shown+' of '+total+' ${cfg.noun}.'}
function fetchPage(p,replace){
 if(loading)return;loading=true;btn.disabled=true;btn.textContent=window.ZXI18N?tt('hubLoading'):'Loading…';
 var qs=new URLSearchParams({page:p,q:qIn.value.trim(),cat:catIn.value});
 fetch('/api/features/${key}?'+qs).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})
 .then(function(d){
   if(replace){box.innerHTML=d.html;shown=d.items.length}else{box.insertAdjacentHTML('beforeend',d.html);shown+=d.items.length}
   runJs(d.js);total=d.total;page=d.page;btn.style.display=d.hasMore?'':'none';setStatus();
   var url=new URL(location.href);
   if(qIn.value.trim())url.searchParams.set('q',qIn.value.trim());else url.searchParams.delete('q');
   if(catIn.value)url.searchParams.set('cat',catIn.value);else url.searchParams.delete('cat');
   history.replaceState(null,'',url);
 }).catch(function(){
   status.innerHTML=(window.ZXI18N?tt('hubLoadError'):'Could not load more.')+' <a href="${cfg.path}?full=1">'+(window.ZXI18N?tt('hubOpenFull'):'Open the full page')+'</a>';
 }).finally(function(){loading=false;btn.disabled=false;btn.textContent=window.ZXI18N?tt('hubLoadMore'):'Load more'});
}
btn.onclick=function(){fetchPage(page+1,false)};
// zx-i18n.js loads with defer, after this inline script: re-localize the
// dynamic status/button once the dictionary is ready (DOMContentLoaded).
document.addEventListener('DOMContentLoaded',function(){if(total>0)setStatus();if(!loading&&window.ZXI18N)btn.textContent=tt('hubLoadMore')});
function search(){page=1;fetchPage(1,true)}
qIn.oninput=function(){clearTimeout(timer);timer=setTimeout(search,250)};
catIn.onchange=search;
var params=new URLSearchParams(location.search);
if(params.get('q')||params.get('cat')){qIn.value=params.get('q')||'';catIn.value=params.get('cat')||'';search();return}
total=Number(box.dataset.total)||shown;setStatus();
var hash=location.hash.slice(1);
if(hash&&!document.getElementById(hash)){
 fetch('/api/features/${key}?id='+encodeURIComponent(hash)).then(function(r){return r.json()}).then(function(d){
   if(!d.items.length)return;
   box.insertAdjacentHTML('afterbegin',d.html);runJs(d.js);shown+=d.items.length;setStatus();
   var el=document.getElementById(hash);if(el)el.scrollIntoView();
 }).catch(function(){});
}
})();
</script>`;
}

function hubExtra(key, state) {
  const cfg = HUBS[key];
  const total = state.items.length;
  const firstTo = boundaries(state, PAGE_SIZE)[1];
  const options = state.categories
    .map((c) => '<option value="' + esc(c.name) + '" data-zx-i18n-cat="' + esc(c.name) + '" data-zx-i18n-count="' + c.count + '">' + esc(c.name) + ' (' + c.count + ')</option>').join('');
  return state.cardStyle
    + '<style>.zx-hub{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:18px 0}'
    + '.zx-hub input,.zx-hub select{flex:1 1 220px;box-sizing:border-box;padding:12px 14px;border-radius:999px;'
    + 'border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.25);color:inherit;font-size:16px}'
    + '.zx-hub select option{color:#14121D}</style>'
    + '<p data-zx-i18n="' + cfg.noteKey + '" data-zx-i18n-count="' + total + '" data-zx-i18n-total="' + (total + 12) + '">' + esc(cfg.note(total)) + '</p>'
    + '<div class="zx-hub" role="search">'
    + '<input type="search" id="zxHubQ" placeholder="' + esc(cfg.searchPlaceholder(total)) + '" data-zx-i18n-placeholder="' + cfg.searchKey + '" data-zx-i18n-count="' + total + '" data-zx-i18n-aria="search" aria-label="Search ' + esc(cfg.noun) + '">'
    + '<select id="zxHubCat" data-zx-i18n-aria="hubCategory" aria-label="Category"><option value="" data-zx-i18n="hubAllCategories">All categories</option>' + options + '</select>'
    + '</div>'
    + '<p id="zxHubStatus" aria-live="polite">Showing ' + firstTo + ' of ' + total + ' ' + esc(cfg.noun) + '.</p>'
    + '<noscript><p>JavaScript is off, so only the first ' + firstTo + ' ' + esc(cfg.noun) + ' are shown here. '
    + '<a href="' + cfg.path + '?full=1">Open the full page</a> to see all ' + total + '.</p></noscript>'
    + '<div id="zxHubCards" data-total="' + total + '">'
    + chunkHtml(state, 0, firstTo)
    + '</div>'
    + '<p style="text-align:center;margin:22px 0"><button type="button" class="u-btn" id="zxHubMore" '
    + 'style="padding:14px 30px;font-size:16px" data-zx-i18n="hubLoadMore">Load more</button></p>'
    + clientJs(key, cfg, total, firstTo);
}

// Games section games: the first 12 games + "One connected universe" are
// plain .card panels (not .u-card items), so they rendered full-width
// single-column with ~700px empty. Wrap them in the same .u-grid as the
// cards below, server-side, so paginated and ?full=1 both get the grid.
// Scripts stay inside the wrapper (display:none, no grid item box).
function wrapGamesSection(extra) {
  const start = extra.indexOf('<div class="card"><h2>\u{1F30D} Geography quiz</h2>');
  const endMark = '<div class="card"><h2>\u{1F3AE} 10 new games';
  const end = extra.indexOf(endMark);
  if (start === -1 || end === -1 || end <= start) return extra;
  const seg = extra.slice(start, end)
    .replace(/<div class="card">/g, '<div class="card zx-section-game">');
  if ((seg.match(/zx-section-game/g) || []).length !== 13) return extra;
  return extra.slice(0, start)
    + '<div class="u-grid zx-section-games">' + seg + '</div>'
    + extra.slice(end);
}

// Communities core pages: football/movies/technology/education/travel/
// food/books/fitness existed as topic pages and in the "All pages in this
// section" list, but had no tile, so the directory/search listed 662 of
// 670. Add their tiles inside the first tile grid so paginated, search
// and ?full=1 all list every topic page exactly once.
const CORE_COMMUNITIES = [
  ['football', '⚽', 'Football', 'Match talk, favourite teams and players, tactics and friendly rivalry. Keep banter kind.'],
  ['movies', '🎬', 'Movies', 'Films, actors, recommendations and spoiler-safe discussion. Mark spoilers clearly.'],
  ['technology', '💻', 'Technology', 'Phones, apps, AI and gadgets — practical tips, no scams or fake giveaways.'],
  ['education', '🎓', 'Education', 'Study help, exams, courses and career questions. Share methods, not leaked papers.'],
  ['travel', '✈️', 'Travel', 'Places, routes, budgets and travel stories. Never share live location or documents.'],
  ['food', '🍲', 'Food', 'Recipes, street food, restaurants and home cooking from every region.'],
  ['books', '📚', 'Books', 'Novels, study books, authors and reading recommendations. Mark spoilers.'],
  ['fitness', '🏋️', 'Fitness', 'Workouts, habits and motivation. General wellness only — not medical advice.'],
];
function addCoreCommunities(extra) {
  const firstTile = extra.indexOf('<article class="tile"');
  if (firstTile === -1) return extra;
  const tiles = CORE_COMMUNITIES
    .filter(([slug, , name]) => !extra.includes('href="/communities/' + slug + '/">Open ' + name))
    .map(([slug, icon, name, text]) => '<article class="tile"><h3>' + icon + ' ' + name + '</h3><p>'
      + text + '</p><a href="/communities/' + slug + '/">Open ' + name + ' →</a></article>')
    .join('');
  if (!tiles) return extra;
  return extra.slice(0, firstTile) + tiles + extra.slice(firstTile);
}

// Called once from server.js after universe.register() has built all pages.
function init(SEO_PAGES) {
  const results = {};
  for (const key of Object.keys(HUBS)) {
    const cfg = HUBS[key];
    const page = SEO_PAGES[cfg.path];
    if (!page || !page.extra) { results[key] = false; continue; }
    try {
      if (key === 'games') page.extra = wrapGamesSection(page.extra);
      if (key === 'communities') page.extra = addCoreCommunities(page.extra);
      const parsed = parseExtra(cfg, page.extra);
      if (!parsed) { results[key] = false; continue; }
      const counts = {};
      parsed.items.forEach((c) => { counts[c.cat] = (counts[c.cat] || 0) + 1; });
      const state = {
        ready: true, originalExtra: page.extra, items: parsed.items,
        heads: parsed.heads, tails: parsed.tails, cardStyle: parsed.cardStyle,
        categories: Object.keys(counts).sort().map((name) => ({ name, count: counts[name] })),
        boundaryCache: new Map(),
      };
      hubs[key] = state;
      page.extra = hubExtra(key, state);
      if (cfg.title) page.title = cfg.title(state.items.length);
      if (cfg.h1) page.h1 = cfg.h1(state.items.length);
      if (cfg.desc) page.desc = cfg.desc(state.items.length);
      results[key] = state.items.length;
    } catch (e) {
      console.error('perf hub init', key, e.message);
      results[key] = false;
    }
  }
  return results;
}

function isFull(url) {
  try {
    const params = new URL(url, 'http://localhost').searchParams;
    return params.get('full') === '1' || params.get('perf') === '0';
  } catch { return false; }
}
function hubKeyForPath(path) {
  for (const key of Object.keys(HUBS)) if (HUBS[key].path === path && hubs[key]) return key;
  return null;
}
function fullPage(path, page) {
  const key = hubKeyForPath(path);
  return key ? Object.assign({}, page, { extra: hubs[key].originalExtra }) : page;
}

function handleApi(key, req, res, headers) {
  const state = hubs[key];
  if (!state || !state.ready) {
    res.writeHead(503, Object.assign({}, headers, { 'Content-Type': 'application/json; charset=utf-8' }));
    res.end(req.method === 'HEAD' ? undefined
      : JSON.stringify({ ok: false, error: key + ' index unavailable; use ' + HUBS[key].path + '?full=1' }));
    return;
  }
  const params = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams);
  const body = Buffer.from(JSON.stringify(queryHub(key, params)));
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

module.exports = { init, isFull, hubKeyForPath, fullPage, handleApi, queryHub, PAGE_SIZE, _hubs: hubs };
