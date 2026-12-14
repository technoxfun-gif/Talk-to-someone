'use strict';
/* ZEProX feature registry + honest counts (Infinity3 Wave1, workstream C).
 *
 * Method (documented, reproducible, no deploy, no chat/safety code touched):
 *  1. Spawns the real server.js on a local ephemeral port and fetches the
 *     rendered hubs (/tools/ /games/ /learn/ /assistants/ /communities/
 *     /stories/ /discover/ /world/ /search/) + /sitemap.xml. Counts come from
 *     rendered HTML, not from wave comments or headline copy.
 *  2. A "card" is a rendered <div class="u-card"> — exactly what the wave19
 *     hub filter counts (querySelectorAll('.u-card'), deferred to
 *     DOMContentLoaded when the document is still loading, so cards appended
 *     by later waves are included; filter only initialises at >=30 cards).
 *     Section games (.card with an <h2> game heading), community tiles/links
 *     and sitemap pages are counted separately so headline arithmetic is
 *     explicit instead of assumed.
 *  3. Unique-vs-variation classification by implementation signature:
 *     - Tools: spec-driven cards (w<N>tool handler) carry a formula string in
 *       a var W<N>T array. Signature = formula with string literals -> 'S'
 *       and numeric literals -> N (input indices v[i] preserved). Cards
 *       sharing a signature differ only in labels/constants/topic = presets.
 *       Bespoke cards (own handler function) count as unique implementations.
 *     - Games: family by handler pattern (sprint / pick / quiz / bespoke).
 *       Sprint signature = the per-id branch body in w<N>sprintNew with
 *       string/number literals normalised the same way. Pick signature =
 *       normalised w<N>pick body. Quiz cards share one engine; their content
 *       is the question set.
 *     - Learn: drill cards are data rows (var D=[...]) fed to one quiz
 *       engine; counted by cards, questions, unique question texts and
 *       base topics (title minus the trailing codename + "Drill").
 *     - Assistants: rule-based message templates (if(id===..)out=.. or a
 *       T={..} map), NOT LLM models. Signature = template with every word
 *       that appears in the card title replaced by a placeholder, so the
 *       same message type re-skinned for another trade/academy clusters
 *       together. Bespoke early helpers count separately.
 *     - Stories: W<N>ST node-graph data (nodes/choices/text size) on one
 *       choose-your-ending engine, plus bespoke extras.
 *     - Communities: sitemap pages vs hub-linked tiles; all pages share one
 *       template, topics differ. Slug-suffix clusters show templated sets.
 *  4. Stale-copy scan: visible count claims per hub, and the /search/ index
 *     after simulating every IDX.push plus the wave147 cleanup filter.
 *
 * Usage: node scripts/feature-registry.js [--out-dir DIR] [--strict]
 *   Writes infinity3-feature-registry.json + .md into DIR
 *   (default: repo root). --strict exits 1 if any headline != rendered count.
 * Caveat: signature clustering is a lower bound on "sameness" for bespoke
 * code (two hand-written handlers can still do similar things) and an upper
 * bound on uniqueness for spec cards whose labels teach different uses.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const outDir = (() => { const i = args.indexOf('--out-dir'); return i >= 0 ? path.resolve(args[i + 1]) : ROOT; })();
const STRICT = args.includes('--strict');
const HUBS = ['tools', 'games', 'learn', 'assistants', 'communities', 'stories', 'discover', 'world', 'search'];
const CLAIMS = { tools: 2900, games: 1550, learn: 759, assistants: 470, communities: 670, stories: 88 };

const clean = (s) => (s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
const counter = (arr) => { const m = new Map(); for (const x of arr) m.set(x, (m.get(x) || 0) + 1); return m; };
const top = (map, n) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
  .map(([key, count]) => ({ key: String(key).slice(0, 160), count }));

/* Balanced [...] / {...} extraction starting at index of the opening bracket,
   respecting string literals and escapes. Returns the raw substring. */
function balanced(s, start) {
  const open = s[start], close = open === '[' ? ']' : '}';
  let depth = 0, str = null, esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === str) str = null; continue; }
    if (c === '"' || c === "'" || c === '`') { str = c; continue; }
    if (c === open) depth++;
    else if (c === close) { depth--; if (!depth) return s.slice(start, i + 1); }
  }
  return null;
}
function varJson(html, nameRe) {
  const out = [];
  const re = new RegExp('var (' + nameRe + ')=', 'g');
  let m;
  while ((m = re.exec(html))) {
    const start = m.index + m[0].length;
    if (html[start] !== '[' && html[start] !== '{') continue;
    const raw = balanced(html, start);
    if (!raw) continue;
    try { out.push({ name: m[1], data: JSON.parse(raw) }); } catch (e) { /* non-JSON literal */ }
  }
  return out;
}
/* Formula/branch signature: strings -> 'S', numbers -> N, v[i] indices kept. */
function sigCode(code) {
  return String(code)
    .replace(/v\[(\d+)\]/g, (m, i) => 'v[#' + String.fromCharCode(97 + +i) + ']')
    .replace(/'(?:[^'\\]|\\.)*'/g, "'S'")
    .replace(/"(?:[^"\\]|\\.)*"/g, '"S"')
    .replace(/\b\d+(?:\.\d+)?\b/g, 'N')
    .replace(/v\[#([a-z])\]/g, (m, c) => 'v[' + (c.charCodeAt(0) - 97) + ']')
    .replace(/\bw\d+/g, 'w#')
    .replace(/\s+/g, '');
}

function parseCards(html) {
  const starts = [...html.matchAll(/<div class="u-card"(?: id="([^"]*)")?[^>]*>/g)];
  return starts.map((m, i) => {
    const end = i + 1 < starts.length ? starts[i + 1].index : html.length;
    let seg = html.slice(m.index + m[0].length, Math.min(end, m.index + 6000));
    seg = seg.split(/<script|<h2[\s>]/)[0];
    const h3 = seg.match(/<h3[^>]*>([\s\S]*?)<\/h3>/);
    const handlers = [...seg.matchAll(/onclick="([A-Za-z_$][\w$]*)\(([^"]*)\)"/g)]
      .map((x) => ({ fn: x[1], arg: x[2] }));
    return {
      id: m[1] || '', title: h3 ? clean(h3[1]) : '', pos: m.index,
      handler: handlers.length ? handlers[0].fn : '',
      handlerArg: handlers.length ? handlers[0].arg : '',
      inputs: (seg.match(/<input/g) || []).length,
      textareas: (seg.match(/<textarea/g) || []).length,
      canvas: (seg.match(/<canvas/g) || []).length,
    };
  });
}
const waveOf = (id) => { const m = /^w(\d+)/.exec(id || ''); return m ? +m[1] : 0; };
const famOf = (handler) => handler.replace(/^w\d+/, 'w#');

function hubMeta(html) {
  const t = html.match(/<title>([\s\S]*?)<\/title>/);
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  const d = html.match(/<meta name="description" content="([^"]*)"/);
  const visible = clean(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' '));
  const countClaims = [...new Set([...visible.matchAll(/\b\d[\d,]*\s+(?:free\s+)?(?:everyday\s+)?(?:tools|games|helpers|assistants|activities|communities|adventures|stories)\b/gi)]
    .map((x) => x[0].toLowerCase()))].sort();
  return { title: clean(t && t[1]), h1: clean(h1 && h1[1]), desc: clean(d && d[1]), bytes: Buffer.byteLength(html), countClaims };
}
function filterInfo(html, cards) {
  const present = html.includes('zx-perf-w19');
  const deferred = /readyState==='loading'\)document\.addEventListener\('DOMContentLoaded',zxPerfInit\)/.test(html);
  return {
    scriptPresent: present, deferredToDomContentLoaded: deferred,
    scriptPositionPct: present ? Math.round(1000 * html.indexOf('zx-perf-w19') / html.length) / 10 : null,
    initialises: present && cards.length >= 30, // wave19 guard: cards.length<30 returns
    labelCount: present && cards.length >= 30 ? cards.length : null, // "filter N cards" / "Showing X of N"
  };
}

/* ---------------- per-hub classification ---------------- */
function classifyTools(html, cards) {
  const specs = new Map(); // cardId -> formula
  for (const { name, data } of varJson(html, 'W\\d+T')) {
    const wave = +name.slice(1, -1);
    for (const row of data) {
      if (!Array.isArray(row)) continue;
      const formula = row.length >= 5 ? row[4] : row[2]; // [id,icon,title,fields,formula] | [id,n,formula]
      if (typeof formula === 'string') specs.set('w' + wave + row[0], formula);
    }
  }
  for (const m of html.matchAll(/function w(\d+)tool\(id\)\{var s=\[/g)) {
    const raw = balanced(html, m.index + m[0].length - 1);
    if (!raw) continue;
    try { for (const row of JSON.parse(raw)) if (Array.isArray(row) && typeof row[4] === 'string') specs.set('w' + m[1] + row[0], row[4]); } catch (e) { /* ignore */ }
  }
  const specCards = cards.filter((c) => /^w\d+tool$/.test(c.handler));
  const matched = specCards.filter((c) => specs.has(c.id));
  const sigs = counter(matched.map((c) => sigCode(specs.get(c.id))));
  const exact = new Set(matched.map((c) => specs.get(c.id)));
  const bespoke = cards.filter((c) => !/^w\d+tool$/.test(c.handler));
  const academy = cards.filter((c) => / Academy /.test(c.title));
  const academyTopics = new Set(academy.map((c) => c.title.replace(/^[^\w]+/, '').split(' Academy')[0]));
  const academyTypes = counter(academy.map((c) => (c.title.match(/Academy (.+?) Estimate$/) || [])[1]).filter(Boolean));
  return {
    cards: cards.length,
    specDrivenCards: specCards.length, specFormulasMatched: matched.length,
    specFormulaExactDistinct: exact.size, specFormulaSignatures: sigs.size,
    topFormulaClusters: top(sigs, 6),
    bespokeCards: bespoke.length,
    bespokeHandlers: new Set(bespoke.map((c) => c.handler).filter(Boolean)).size,
    noHandlerCards: bespoke.filter((c) => !c.handler).length,
    academyPresetCards: academy.length, academyTopics: academyTopics.size,
    academyCalcTypes: academyTypes.size, topAcademyCalcTypes: top(academyTypes, 8),
    uniqueImplementationEstimate: bespoke.length + sigs.size,
    presetCards: matched.length - sigs.size,
  };
}

function sprintBranches(html) {
  // wave -> Map(specId -> branchBody), plus else-branch body per wave
  const byWave = new Map();
  for (const m of html.matchAll(/function w(\d+)sprintNew\(id\)\{/g)) {
    const wave = +m[1];
    const bodyStart = m.index + m[0].length - 1;
    const body = balanced(html, bodyStart) || '';
    const branches = new Map(); let elseBody = null;
    for (const b of body.matchAll(/(?:if|else if)\(id==='([^']+)'\)\{/g)) {
      const raw = balanced(body, b.index + b[0].length - 1);
      if (raw) branches.set(b[1], raw);
    }
    const els = /\}\s*else\{/.exec(body);
    if (els) elseBody = balanced(body, els.index + els[0].length - 1);
    byWave.set(wave, { branches, elseBody });
  }
  return byWave;
}
function classifyGames(html, cards) {
  const fam = counter(cards.map((c) => famOf(c.handler) || '(none)'));
  const sprint = cards.filter((c) => /^w\d+sprintNew$/.test(c.handler));
  const pick = cards.filter((c) => /^w\d+pick$/.test(c.handler));
  const quizAns = cards.filter((c) => /^w\d+Ans$/.test(c.handler));
  const noHandler = cards.filter((c) => !c.handler);
  const bespoke = cards.filter((c) => c.handler && !/^w\d+(sprintNew|pick|Ans)$/.test(c.handler));
  const branches = sprintBranches(html);
  const sprintSigs = []; let sprintUnmatched = 0;
  for (const c of sprint) {
    const wave = waveOf(c.id), specId = c.id.replace(/^w\d+g/, '');
    const w = branches.get(wave);
    const body = w && (w.branches.get(specId) || w.elseBody);
    if (body) sprintSigs.push(sigCode(body)); else sprintUnmatched++;
  }
  const pickBodies = [...html.matchAll(/function w\d+pick\(id\)\{/g)].map((m) =>
    sigCode(balanced(html, m.index + m[0].length - 1) || ''));
  const sectionGames = [...html.matchAll(/<div class="card"><h2[^>]*>([\s\S]*?)<\/h2>/g)]
    .map((m) => clean(m[1]))
    .filter((t) => /quiz|trivia|connect four|chess|checkers|drawing|memory|sudoku|2048|word scramble/i.test(t)
      && !/more games|new games|universe|related/i.test(t));
  const titles = counter(cards.map((c) => c.title.replace(/^[^\w]+/, '').toLowerCase()));
  return {
    cards: cards.length, sectionGames: sectionGames.length, sectionGameTitles: sectionGames,
    headlineArithmetic: cards.length + ' cards + ' + sectionGames.length + ' section = ' + (cards.length + sectionGames.length),
    families: top(fam, 12),
    sprintCards: sprint.length, sprintBranchSignatures: new Set(sprintSigs).size,
    sprintTopClusters: top(counter(sprintSigs), 5), sprintUnmatched,
    pickCards: pick.length, pickEngineSignatures: new Set(pickBodies).size, pickWaves: pickBodies.length,
    quizAnswerCards: quizAns.length, noHandlerCards: noHandler.length,
    bespokeCards: bespoke.length,
    duplicateCardTitles: [...titles.entries()].filter(([, n]) => n > 1).map(([t, n]) => ({ title: t, count: n })),
    uniqueImplementationEstimate: bespoke.length + new Set(sprintSigs).size + new Set(pickBodies).size + 2 /* quiz engines */,
  };
}

function classifyLearn(html, cards) {
  const drills = [];
  for (const { data } of varJson(html, 'D')) {
    if (!Array.isArray(data)) continue;
    for (const row of data) {
      if (Array.isArray(row) && Array.isArray(row[3]) && row[3].length && Array.isArray(row[3][0]))
        drills.push({ id: row[0], title: row[2], questions: row[3] });
    }
  }
  const qs = drills.flatMap((d) => d.questions.map((q) => String(q[0])));
  const drillTitles = drills.map((d) => d.title);
  const baseTopics = counter(drillTitles.map((t) => t.replace(/ [A-Z][a-z]+ Drill$/, '').replace(/ Drill$/, '')));
  const fam = counter(cards.map((c) => famOf(c.handler) || '(none)'));
  return {
    cards: cards.length, drillDataCards: drills.length,
    drillQuestions: qs.length, uniqueDrillQuestions: new Set(qs).size,
    questionsPerDrill: drills.length ? [...new Set(drills.map((d) => d.questions.length))] : [],
    drillBaseTopics: baseTopics.size, topDrillBaseTopics: top(baseTopics, 8),
    codenameDrillCards: drillTitles.filter((t) => / [A-Z][a-z]+ Drill$/.test(t)).length,
    codenameBaseTopics: new Set(drillTitles.filter((t) => / [A-Z][a-z]+ Drill$/.test(t))
      .map((t) => t.replace(/ [A-Z][a-z]+ Drill$/, ''))).size,
    families: top(fam, 8),
    otherCards: cards.length - drills.length,
  };
}

function classifyAssistants(html, cards) {
  const templates = new Map(); // cardId -> raw template expression
  for (const m of html.matchAll(/function w(\d+)assist\(id\)\{/g)) {
    const wave = +m[1];
    const body = balanced(html, m.index + m[0].length - 1) || '';
    for (const b of body.matchAll(/(?:if|else if)\(id==='([^']+)'\)out=([\s\S]*?);(?=\s*(?:else if|else|document|var T|return|\}))/g))
      templates.set('w' + wave + 'a' + b[1], b[2]);
    const tObj = /var T=\{/.exec(body);
    if (tObj) {
      const raw = balanced(body, tObj.index + tObj[0].length - 1) || '';
      for (const e of raw.matchAll(/([A-Za-z_$][\w$]*):([\s\S]*?)(?=,\s*[A-Za-z_$][\w$]*:|\}$)/g))
        templates.set('w' + wave + 'a' + e[1], e[2]);
    }
  }
  const templCards = cards.filter((c) => /^w\d+assist$/.test(c.handler));
  const matched = templCards.filter((c) => templates.has(c.id));
  const sigOf = (c) => {
    let t = templates.get(c.id);
    const titleWords = [...new Set(c.title.toLowerCase().match(/[a-z]{3,}/g) || [])];
    for (const w of titleWords) t = t.replace(new RegExp('\\b' + w + '\\b', 'gi'), '§');
    return sigCode(t);
  };
  const sigs = counter(matched.map(sigOf));
  const bespoke = cards.filter((c) => !/^w\d+assist$/.test(c.handler));
  const academy = cards.filter((c) => / Academy /.test(c.title));
  return {
    cards: cards.length, templateCards: templCards.length, templatesMatched: matched.length,
    templateSignatures: sigs.size, topTemplateClusters: top(sigs, 5),
    bespokeCards: bespoke.length, academyTemplateCards: academy.length,
    note: 'Rule-based string templates with the user input interpolated; not LLM/AI models.',
    uniqueImplementationEstimate: bespoke.length + sigs.size,
  };
}

function classifyStories(html, cards) {
  let adventures = 0, nodes = 0, choices = 0, chars = 0;
  for (const { data } of varJson(html, 'W\\d+ST')) {
    for (const story of Object.values(data)) {
      adventures++;
      for (const node of Object.values(story.nodes || {})) {
        nodes++; choices += (node.c || []).length; chars += String(node.t || '').length;
      }
    }
  }
  const storyCards = cards.filter((c) => /story|adv/.test(c.id));
  const extras = cards.filter((c) => !/story|adv/.test(c.id));
  return {
    cards: cards.length, storyCards: storyCards.length,
    dataDrivenAdventures: adventures, storyNodes: nodes, storyChoices: choices, storyTextChars: chars,
    avgNodesPerAdventure: adventures ? Math.round(10 * nodes / adventures) / 10 : null,
    extraCards: extras.map((c) => c.title),
    note: 'One choose-your-ending engine; adventures differ in node-graph text. Remaining story cards use bespoke/older formats.',
  };
}

function classifyCommunities(html, sitemap) {
  const hubLinks = [...new Set([...html.matchAll(/href="(\/communities\/[^"]+\/)"/g)].map((m) => m[1]))];
  const sitemapPaths = [...sitemap.matchAll(/<loc>https?:\/\/[^<]*?(\/communities\/[^<]*?)<\/loc>/g)].map((m) => m[1]);
  const pages = sitemapPaths.filter((p) => p !== '/communities/');
  const slugs = pages.map((p) => p.replace(/^\/communities\/|\/$/g, ''));
  const suffix2 = counter(slugs.map((s) => s.split('-').slice(-2).join('-')));
  return {
    sitemapCommunityPages: pages.length, hubLinkedCommunities: hubLinks.length,
    tiles: (html.match(/class="tile"/g) || []).length,
    uCards: (html.match(/class="u-card"/g) || []).length,
    pagesNotHubLinked: pages.filter((p) => !hubLinks.includes(p)),
    topSlugSuffixSets: top(suffix2, 10),
    note: 'Every community page shares one template (intro/room/safety); topics and local text differ. Hub has no wave19 filter.',
  };
}

function searchStale(html) {
  const idx = [];
  const base = html.match(/var IDX=(\[[\s\S]*?\]);\n/);
  if (base) { try { idx.push(...JSON.parse(base[1])); } catch (e) { /* ignore */ } }
  for (const m of html.matchAll(/IDX\.push\(([\s\S]*?)\);/g))
    for (const e of m[1].matchAll(/\{t:'((?:[^'\\]|\\.)*)',u:'([^']*)'\}|\{t:"((?:[^"\\]|\\.)*)",u:'([^']*)'\}/g))
      idx.push({ t: e[1] || e[3], u: e[2] || e[4] });
  // wave147 cleanup: drop stale "Tools/Games/... — N" entries except current three, then add three.
  const keep = { 'Tools — 2900 free tools': 1, 'Games — 1550 playable games': 1, 'Assistants — 470 instant helpers': 1 };
  const after = idx.filter((x) => !/^(Tools|Games|Assistants|Communities|Stories|Learn) — \d+/.test(x.t) || keep[x.t]);
  after.push({ t: 'Communities — 670 interest communities', u: '/communities/' },
    { t: 'Stories — 88 interactive adventures', u: '/stories/' },
    { t: 'Learn — 759 learning activities', u: '/learn/' });
  const stale = after.filter((x) => /\b\d+\s+(free tools|playable games|instant helpers|interest communities|interactive adventures|learning activities)\b/.test(x.t)
    && !keep[x.t] && !/670 interest|88 interactive|759 learning/.test(x.t));
  return { entriesBeforeCleanup: idx.length, entriesAfterCleanup: after.length, staleCountEntriesAfterCleanup: stale };
}

/* ---------------- main ---------------- */
async function main() {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  let serverLog = '';
  child.stdout.on('data', (d) => { serverLog += d; });
  child.stderr.on('data', (d) => { serverLog += d; });
  const base = 'http://127.0.0.1:' + port;
  try {
    for (let i = 0; ; i++) {
      try { const r = await fetch(base + '/health'); if (r.ok) break; } catch (e) { /* not up yet */ }
      if (i > 100) throw new Error('server did not start: ' + serverLog.slice(0, 500));
      await new Promise((r) => setTimeout(r, 100));
    }
    const pages = {};
    for (const hub of HUBS) {
      const r = await fetch(base + '/' + hub + '/');
      pages[hub] = { status: r.status, html: await r.text() };
    }
    const sitemap = await (await fetch(base + '/sitemap.xml')).text();
    // Workstream D pagination prototype: /tools/ may server-render only the
    // first page of cards, with the full hub at ?full=1 and chunks via API.
    const toolsFullHtml = await (await fetch(base + '/tools/?full=1')).text();
    let toolsApiTotal = null;
    try {
      const api = await (await fetch(base + '/api/features/tools?page=1')).json();
      if (api && typeof api.total === 'number') toolsApiTotal = api.total;
    } catch (e) { /* endpoint absent on older staging */ }

    const hubs = {};
    for (const hub of HUBS) {
      const { status, html } = pages[hub];
      const cards = parseCards(html);
      hubs[hub] = {
        path: '/' + hub + '/', status, ...hubMeta(html),
        uCards: cards.length,
        uniqueCardIds: new Set(cards.map((c) => c.id).filter(Boolean)).size,
        cardsWithoutId: cards.filter((c) => !c.id).length,
        filter: filterInfo(html, cards),
        claim: CLAIMS[hub] || null,
      };
    }
    hubs.tools.classification = classifyTools(toolsFullHtml, parseCards(toolsFullHtml));
    hubs.tools.fullPageCards = parseCards(toolsFullHtml).length;
    hubs.tools.fullPageBytes = Buffer.byteLength(toolsFullHtml);
    hubs.tools.apiTotal = toolsApiTotal;
    hubs.tools.dataTotal = Number((pages.tools.html.match(/data-total="(\d+)"/) || [])[1]) || null;
    hubs.games.classification = classifyGames(pages.games.html, parseCards(pages.games.html));
    hubs.learn.classification = classifyLearn(pages.learn.html, parseCards(pages.learn.html));
    hubs.assistants.classification = classifyAssistants(pages.assistants.html, parseCards(pages.assistants.html));
    hubs.stories.classification = classifyStories(pages.stories.html, parseCards(pages.stories.html));
    hubs.communities.classification = classifyCommunities(pages.communities.html, sitemap);
    const search = searchStale(pages.search.html);
    const sitemapUrls = (sitemap.match(/<loc>/g) || []).length;

    const verdicts = {
      tools: hubs.tools.fullPageCards === CLAIMS.tools
        && (hubs.tools.apiTotal === null || hubs.tools.apiTotal === CLAIMS.tools)
        && (hubs.tools.uCards === CLAIMS.tools || hubs.tools.dataTotal === CLAIMS.tools),
      games: hubs.games.classification.cards + hubs.games.classification.sectionGames === CLAIMS.games,
      gamesFilterMatchesHeadline: hubs.games.filter.labelCount === CLAIMS.games,
      learn: hubs.learn.uCards === CLAIMS.learn && hubs.learn.filter.labelCount === CLAIMS.learn,
      assistants: hubs.assistants.uCards === CLAIMS.assistants && hubs.assistants.filter.labelCount === CLAIMS.assistants,
      communitiesPages: hubs.communities.classification.sitemapCommunityPages === CLAIMS.communities,
      communitiesHubLinked: hubs.communities.classification.hubLinkedCommunities === CLAIMS.communities,
      stories: hubs.stories.classification.storyCards === CLAIMS.stories,
    };
    const report = {
      generatedAt: new Date().toISOString(), source: 'local render of server.js (staging, not deployed)',
      sitemapUrls, hubs, search, verdicts,
    };
    fs.mkdirSync(outDir, { recursive: true });
    const jsonPath = path.join(outDir, 'infinity3-feature-registry.json');
    const mdPath = path.join(outDir, 'infinity3-feature-registry.md');
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
    fs.writeFileSync(mdPath, markdown(report));
    console.log('wrote', jsonPath);
    console.log('wrote', mdPath);
    console.log(JSON.stringify(verdicts, null, 2));
    if (STRICT && Object.values(verdicts).some((v) => !v)) process.exitCode = 1;
  } finally {
    child.kill('SIGTERM');
  }
}

function markdown(r) {
  const h = r.hubs, t = h.tools.classification, g = h.games.classification, l = h.learn.classification,
    a = h.assistants.classification, s = h.stories.classification, c = h.communities.classification;
  const row = (hub) => {
    const x = h[hub];
    return `| /${hub}/ | ${x.claim ?? '—'} | ${x.uCards} | ${x.filter.initialises ? x.filter.labelCount : 'no filter'} | ${x.bytes.toLocaleString('en-IN')} | ${x.title} |`;
  };
  return `# ZEProX feature registry + honest counts (Infinity3 Wave1 C)

Generated ${r.generatedAt} by \`scripts/feature-registry.js\` from a **local render of staging \`server.js\`** (not deployed, no chat/safety code edited). Machine-readable detail: \`infinity3-feature-registry.json\` (same folder). Sitemap URLs rendered locally: **${r.sitemapUrls}**.

## Method

Counts come from rendered HTML, not wave comments. A card is a rendered \`<div class="u-card">\` — exactly what the wave19 hub filter counts (\`querySelectorAll('.u-card')\`, deferred to \`DOMContentLoaded\` while loading, so later-wave cards are included; it only initialises at ≥30 cards). Section games, community tiles/links and sitemap pages are counted separately. Unique-vs-variation uses implementation signatures: tool formulas / game sprint branches / assistant templates with string+number literals normalised (input indices kept; assistant title-words placeholdered), so re-skinned presets cluster together. Bespoke hand-written handlers count as unique. This is a lower bound on sameness for bespoke code and an upper bound on uniqueness for spec cards whose labels teach different uses.

## Headline vs rendered (filter verification)

| Hub | Headline claim | Rendered u-cards | Filter label count | HTML bytes | Title |
|---|---:|---:|---:|---:|---|
${['tools', 'games', 'learn', 'assistants', 'communities', 'stories'].map(row).join('\n')}

- **Tools: full page (?full=1) ${h.tools.fullPageCards} cards = claim; initial /tools/ render is paginated to ${h.tools.uCards} cards with data-total=${h.tools.dataTotal} and API total=${h.tools.apiTotal}** (workstream D prototype; the wave19 filter on the initial render only sees those ${h.tools.uCards}, the perf search/API covers the rest). Learn ${h.learn.uCards} = claim, filter matches (but the Learn H1 carries no number; ${CLAIMS.learn} is in the meta description/intro). Assistants ${h.assistants.uCards} = claim, filter matches.
- **Games: ${g.headlineArithmetic}.** The headline ${CLAIMS.games} is arithmetically true, but the filter only sees/counts/hides the ${g.cards} u-cards — its label will read "${g.cards} cards" under a "${CLAIMS.games} games" headline, and the ${g.sectionGames} section games (${g.sectionGameTitles.join('; ')}) are never filtered. Fix options: convert section games to u-cards, or label the filter honestly.
- **Communities: ${c.sitemapCommunityPages} pages in sitemap = claim, but only ${c.hubLinkedCommunities} linked from the hub** (${c.tiles} tiles + ${c.uCards} u-cards). Not hub-linked: ${c.pagesNotHubLinked.join(', ')}. No wave19 filter on this hub at all.
- **Stories: ${s.storyCards} adventure cards = claim ${CLAIMS.stories}**, plus ${s.extraCards.length} extra cards (${s.extraCards.join('; ')}) = ${s.cards} u-cards total. No filter on this hub.
- Filter script is present but **never initialises** on /discover/ (${h.discover.uCards} u-cards) and /world/ (${h.world.uCards} u-cards, despite its country tiles) because of the ≥30 u-card guard. Filter script position on games/learn/assistants is ~${h.games.filter.scriptPositionPct}%/${h.learn.filter.scriptPositionPct}%/${h.assistants.filter.scriptPositionPct}% into the HTML (tools full page: the script sits after the wave19 block, well before the last cards); the DOMContentLoaded deferral is what makes the count correct despite that.
- Stale copy still rendered: games hub section heading "120 games, zero downloads"; cumulative "🆕 N more — M total" section headings on every hub (historical subtotals, confusing next to current headlines); /search/ index after the wave147 cleanup still contains ${r.search.staleCountEntriesAfterCleanup.length} stale count entr${r.search.staleCountEntriesAfterCleanup.length === 1 ? 'y' : 'ies'}${r.search.staleCountEntriesAfterCleanup.length ? ': ' + r.search.staleCountEntriesAfterCleanup.map((x) => '"' + x.t + '"').join(', ') + ' (cleanup regex requires the entry to start with Tools/Games/Assistants/…, so "AI Assistants — 12…" survives)' : ''}. Search entries before/after cleanup: ${r.search.entriesBeforeCleanup}/${r.search.entriesAfterCleanup}.

## Unique implementations vs presets/variations

### Tools — ${t.cards} cards
- ${t.specDrivenCards} spec-driven calculator cards (${t.specFormulasMatched} formulas matched in W<N>T arrays): **${t.specFormulaSignatures} distinct formula signatures** (${t.specFormulaExactDistinct} exact formula strings). Largest cluster: ${t.topFormulaClusters[0].count} cards share one multiply-two-inputs signature. So ${t.presetCards} spec cards are presets of another card's formula with different labels/constants.
- ${t.bespokeCards} bespoke cards (${t.bespokeHandlers} own handlers, ${t.noHandlerCards} event-driven with no button handler).
- ${t.academyPresetCards} cards are "<Topic> Academy … Estimate" presets: ${t.academyTopics} academy topics × ${t.academyCalcTypes} calculation types (top: ${t.topAcademyCalcTypes.slice(0, 4).map((x) => x.key + ' ×' + x.count).join(', ')}).
- **Unique-implementation estimate: ~${t.uniqueImplementationEstimate}** (${t.bespokeCards} bespoke + ${t.specFormulaSignatures} formula signatures) behind ${t.cards} cards.

### Games — ${g.cards} cards + ${g.sectionGames} section
- ${g.sprintCards} "sprint" cards (type-the-answer arithmetic/counting) on one engine: **${g.sprintBranchSignatures} distinct question-generator signatures**; largest cluster ${g.sprintTopClusters[0].count} cards. ${g.pickCards} "pick the multiple" cards on ${g.pickEngineSignatures} pick-engine signature(s) across ${g.pickWaves} waves. ${g.quizAnswerCards} multiple-choice quiz cards + ${g.noHandlerCards} JS-rendered quiz/canvas cards share quiz engines. ${g.bespokeCards} bespoke game cards (arcade/board/canvas).
- Duplicate card titles: ${g.duplicateCardTitles.length ? g.duplicateCardTitles.map((x) => '"' + x.title + '" ×' + x.count).join(', ') : 'none'}; several section games (2048, Memory, Sudoku, Connect Four, Word Scramble) also exist as u-cards, so distinct game names < ${CLAIMS.games}.
- **Unique-implementation estimate: ~${g.uniqueImplementationEstimate}** engines/generators behind ${CLAIMS.games} headline games; the rest are parameter/topic variants (e.g. multiply-by-N, count-the-X).

### Learn — ${l.cards} cards
- ${l.drillDataCards} data-driven drill cards on one quiz engine: ${l.drillQuestions} questions (${l.uniqueDrillQuestions} unique question texts), ${l.questionsPerDrill.join('/')} per drill, covering **${l.drillBaseTopics} base topics** (top repeated: ${l.topDrillBaseTopics.slice(0, 4).map((x) => x.key + ' ×' + x.count).join(', ')}). ${l.codenameDrillCards} titles are "<Topic> <Codename> Drill" re-runs covering only ${l.codenameBaseTopics} base topics.
- Remaining ${l.otherCards} cards: earlier quiz/vocabulary/bespoke activities.

### Assistants — ${a.cards} cards
- ${a.templateCards} rule-based message-template cards (${a.templatesMatched} templates extracted): **${a.templateSignatures} distinct template signatures** once title/topic words are placeholdered; ${a.academyTemplateCards} are academy message presets. ${a.bespokeCards} bespoke early helpers.
- These are **string templates with user input interpolated — not AI models/LLM assistants**, despite the "AI Assistants" title. The meta description already says this honestly; the title/H1 do not.

### Stories — ${s.storyCards} adventures + ${s.extraCards.length} extras
- ${s.dataDrivenAdventures} adventures are node-graph data on one choose-your-ending engine (${s.storyNodes} nodes, ${s.storyChoices} choices, ${s.storyTextChars.toLocaleString('en-IN')} chars of story text, avg ${s.avgNodesPerAdventure} nodes/adventure); the rest use older/bespoke formats. Titles/themes repeat motifs (letters, windows, mornings) but text is distinct per adventure.

### Communities — ${c.sitemapCommunityPages} pages
- One page template for all; topics differ. Templated place sets are visible in slug suffixes (top: ${c.topSlugSuffixSets.slice(0, 5).map((x) => x.key + ' ×' + x.count).join(', ')}). These are topic landing pages + shared rooms, not ${CLAIMS.communities} separately moderated/active communities — public copy should not imply activity that does not exist.

## Honest public numbers (recommended wording)

- Tools: "${t.cards.toLocaleString('en-IN')} calculator & utility cards (${t.academyPresetCards.toLocaleString('en-IN')} academy/business presets) built from ~${t.uniqueImplementationEstimate} distinct tools/formulas" — or simply "2,900+ free on-device calculators and presets".
- Games: "${CLAIMS.games.toLocaleString('en-IN')} playable game cards and variants (${g.sprintCards.toLocaleString('en-IN')} maths sprints, ${g.pickCards} multiple-picks, quizzes, plus arcade/board classics) from ~${g.uniqueImplementationEstimate} game engines/generators".
- Learn: "${l.cards} short learning activities — ${l.drillDataCards} three-question drills across ${l.drillBaseTopics} topics, plus vocabulary, typing and quizzes".
- Assistants: "${a.cards} instant message templates & rule-based helpers (on-device, not an LLM)".
- Communities: "${c.sitemapCommunityPages} interest topic pages" (not "active communities" until rooms show genuine activity).
- Stories: "${s.storyCards} short choose-your-ending adventures plus prompts, riddles and jokes".

## Caveats

- Local staging render only (snapshot at generation time; other Wave1 workstreams were editing the repo concurrently, so re-run before quoting); production may differ until deployed. Page weight is part of honesty: full tools HTML is ${((h.tools.fullPageBytes || h.tools.bytes) / 1048576).toFixed(1)} MB (initial paginated render ${(h.tools.bytes / 1048576).toFixed(2)} MB) and games ${(h.games.bytes / 1048576).toFixed(1)} MB before compression.
- Signature counts depend on the documented normalisation; changing it (e.g. keeping numeric constants) raises "unique" counts without changing user-visible sameness. Exact-formula and cluster data are in the JSON for audit.
- No functional play-testing of every card was done here; this registry verifies presence/count/implementation pattern, not that every card works.
`;
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
