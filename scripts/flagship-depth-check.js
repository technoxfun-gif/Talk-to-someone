'use strict';
/* Wave3 Task3 depth check: node scripts/flagship-depth-check.js [baseUrl]
 * Crawls the 10 learn + 5 game flagship routes (200 + depth markers,
 * no chat links inside the depth panel), then EXECUTES the shipped
 * card+depth JS in a DOM stub with a real localStorage shim and
 * asserts behaviour: lesson mistake -> review -> SRS promotion,
 * difficulty really changes each game, save/resume round-trips,
 * sound toggle persists, levels compute. Exit 1 on any problem. */
const vm = require('vm');
const depth = require('../flagship-depth');
const flagship = require('../flagship');
const base = (process.argv[2] || 'http://127.0.0.1:3212').replace(/\/$/, '');
const problems = [];
const ok = (cond, msg) => { if (!cond) problems.push(msg); console.log((cond ? 'PASS ' : 'FAIL ') + msg); };

/* pure logic */
const now = 1700000000000;
ok(depth.srsNext(1, true, now).box === 2 && depth.srsNext(1, true, now).due === now + 86400000, 'SRS correct: box1->2, due +1d');
ok(depth.srsNext(4, true, now).due === now + 14 * 86400000, 'SRS correct: box4->5, due +14d');
ok(depth.srsNext(5, false, now).box === 1 && depth.srsNext(5, false, now).due === now, 'SRS wrong: demote to box1, due now');
ok(depth.gameLevel('2048', { bestTile: 256 }) === 3 && depth.gameLevel('snake', { best: 12 }) === 3
  && depth.gameLevel('word-scramble', { best: 10 }) === 3 && depth.gameLevel('sudoku', { wins: 2 }) === 3, 'gameLevel thresholds');
ok(Object.keys(depth.LEARN).length === 10 && depth.GAME_SLUGS.length === 5, '10 learn lessons + 5 depth games registered');
for (const [slug, L] of Object.entries(depth.LEARN)) {
  ok(L.q.length === 4 && L.q.every((q) => q[1].length === 3 && q[2] >= 0 && q[2] < 3 && q[3].length > 10), slug + ': 4 check questions with explanations');
}

function makeEl(id, value) {
  const el = { id, value: value || '', textContent: '', innerHTML: '', style: {}, dataset: {}, children: [],
    classList: { add() {}, remove() {}, toggle() { return false; }, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, addEventListener() {}, appendChild(c) { return c; },
    focus() {}, click() {}, querySelectorAll() { return []; }, querySelector() { return null; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 300, height: 200 }; },
    getContext() { return new Proxy({}, { get: (t, p) => (p in t ? t[p] : () => {}), set: (t, p, v) => { t[p] = v; return true; } }); } };
  return el;
}
function runPage(html, seedStorage) {
  const ids = new Map();
  for (const m of html.matchAll(/<(?:input|textarea|select|button|div|p|span|canvas|iframe|ul|ol|h3|section)[^>]*\bid="([^"]+)"([^>]*)>/g)) {
    if (!ids.has(m[1])) ids.set(m[1], makeEl(m[1], (m[0].match(/\bvalue="([^"]*)"/) || [])[1]));
  }
  const store = Object.assign({}, seedStorage || {});
  const timers = [];
  const sandbox = { console, Math, JSON, Date, Array, Object, String, Number, Boolean, RegExp, Error, Promise, Set, Map,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    navigator: { vibrate() {}, userAgent: 'depth-check' },
    localStorage: { getItem(k) { return k in store ? store[k] : null; }, setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } },
    speechSynthesis: { speak() {} }, SpeechSynthesisUtterance: function (t) { this.text = t; },
    setInterval(fn, ms) { timers.push({ fn, ms }); return timers.length; }, clearInterval() {},
    setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
    requestAnimationFrame() { return 1; }, cancelAnimationFrame() {}, alert() {},
    fetch() { return Promise.reject(new Error('offline')); },
    document: { getElementById(id) { return ids.get(id) || null; }, querySelectorAll() { return []; },
      querySelector() { return null; }, createElement() { return makeEl(''); }, addEventListener() {},
      body: makeEl('body'), head: makeEl('head'), documentElement: makeEl('html'), activeElement: makeEl('') } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter((m) => !/ld\+json/.test(m[1]) && m[2].trim() && !m[2].trim().startsWith('{')).map((m) => m[2]);
  const cardJs = scripts.filter((x) => !x.includes('/*zx-depth*/')).sort((a, b) => b.length - a.length)[0] || '';
  vm.runInContext(cardJs, sandbox, { timeout: 2000 });
  for (const d of scripts.filter((x) => x.includes('/*zx-depth*/'))) vm.runInContext(d, sandbox, { timeout: 2000 });
  return { sandbox, ids, store, timers, run: (code) => vm.runInContext(code, sandbox, { timeout: 2000 }) };
}

(async () => {
  const learnSlugs = flagship.LEARN.map((x) => x.slug);
  ok(JSON.stringify([...learnSlugs].sort()) === JSON.stringify(Object.keys(depth.LEARN).sort()), 'depth lessons cover exactly the 10 learn flagships');
  const pages = {};
  for (const slug of learnSlugs) {
    const r = await fetch(base + '/learn/' + slug + '/'); const html = await r.text(); pages['learn/' + slug] = html;
    ok(r.status === 200 && html.includes('Structured lesson') && html.includes('Mistake review') && html.includes('Spaced repetition')
      && html.includes('Step 1 · Understand') && html.includes('Step 2 · Worked example') && html.includes('Step 3 · Check yourself')
      && html.includes('no chat or strangers here'), '/learn/' + slug + '/ 200 + lesson/mistake/SRS sections');
    const panel = (html.split('id="zxLearn"')[1] || '').split('</section>')[0];
    ok(!/anonymous-chat|chat-with-strangers|random-chat|href="\/"/.test(panel), '/learn/' + slug + '/ depth panel has no chat links');
  }
  for (const slug of depth.GAME_SLUGS) {
    const r = await fetch(base + '/games/' + slug + '/'); const html = await r.text(); pages['games/' + slug] = html;
    ok(r.status === 200 && html.includes('Levels, difficulty') && html.includes('zxGameSaveBtn') && html.includes('zxGameResume')
      && html.includes('zxGameSound') && html.includes('zxDiff'), '/games/' + slug + '/ 200 + level/difficulty/save/sound panel');
  }
  for (const slug of ['chess', 'hangman']) {
    const html = await (await fetch(base + '/games/' + slug + '/')).text();
    ok(!html.includes('/*zx-depth*/'), '/games/' + slug + '/ untouched (no depth panel)');
  }

  /* --- learn behaviour: maths-practice --- */
  {
    const p = runPage(pages['learn/maths-practice']);
    const correct0 = depth.LEARN['maths-practice'].q[0][2];
    p.run('zxLearnAnswer(0,' + ((correct0 + 1) % 3) + ')'); // wrong
    let st = JSON.parse(p.store['zx-learn-v1:maths-practice']);
    ok(st.mistakes[0] && st.mistakes[0].count === 1 && st.srs[0].box === 1, 'learn: wrong answer saved as mistake, SRS box1');
    ok(p.ids.get('zxLearnMistakes').innerHTML.includes('Correct:'), 'learn: mistake review lists chosen vs correct + why');
    const queue = p.run("zxLearnReview('mistakes')");
    ok(JSON.stringify(queue) === '[0]', 'learn: mistake review queue = missed question only');
    p.run('zxLearnAnswer(0,' + correct0 + ')'); // fix it
    st = JSON.parse(p.store['zx-learn-v1:maths-practice']);
    ok(!st.mistakes[0] && st.correct[0] && st.srs[0].box === 2 && st.srs[0].due > Date.now(), 'learn: correct in review clears mistake, promotes SRS box2 future due');
    // force due in the past, reload page with same storage -> due queue finds it
    st.srs[0].due = Date.now() - 1000;
    const p2 = runPage(pages['learn/maths-practice'], { 'zx-learn-v1:maths-practice': JSON.stringify(st) });
    ok(JSON.stringify(p2.run("zxLearnReview('due')")) === '[0]', 'learn: spaced repetition due queue after reload (localStorage persisted)');
    p2.run('zxLearnSection(0);zxLearnSection(1)');
    ok(p2.ids.get('zxLearnProg').textContent.includes('progress'), 'learn: section completion updates progress: ' + p2.ids.get('zxLearnProg').textContent);
    p2.run('zxLearnReset()');
    ok(!p2.store['zx-learn-v1:maths-practice'], 'learn: reset clears localStorage progress');
  }

  /* --- games behaviour --- */
  { // 2048: difficulty spawn odds + save/resume + level
    const p = runPage(pages['games/2048']);
    p.run("zxGameDifficulty('hard')");
    ok(JSON.parse(p.store['zx-game-v1:2048']).difficulty === 'hard' && p.run('zxDiffCfg().fourProb') === 0.25, '2048: hard difficulty persisted, 4-spawn 25%');
    p.run('b48=[[128,2,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];sc48=500;move2048(1,0)');
    let st = JSON.parse(p.store['zx-game-v1:2048']);
    ok(st.bestTile >= 128 && st.save && st.save.b, '2048: move autosaves board, best tile tracked');
    ok(p.ids.get('zxGameMeta').textContent.includes('Level 2'), '2048: level 2 at 128 tile: ' + p.ids.get('zxGameMeta').textContent);
    p.run('zxGameSound()');
    ok(JSON.parse(p.store['zx-game-v1:2048']).sound === true, '2048: sound toggle persists on');
    const p2 = runPage(pages['games/2048'], p.store);
    ok(p2.run('JSON.stringify(b48)') === JSON.stringify(st.save.b), '2048: saved board auto-resumed after reload');
  }
  { // memory: pairs by difficulty + win/level + save
    const p = runPage(pages['games/memory-match']);
    p.run("zxGameDifficulty('easy')");
    ok(p.run('zxMemDeck.length') === 12, 'memory: easy = 6 pairs (12 cards)');
    p.run("zxGameDifficulty('hard')");
    ok(p.run('zxMemDeck.length') === 16 && p.run('zxDiffCfg().hideMs') === 350, 'memory: hard = 8 pairs, 350ms hide');
    // flip every pair correctly via stub elements
    p.run(`(function(){var seen={};zxMemDeck.forEach(function(v,i){(seen[v]=seen[v]||[]).push(i)});Object.values(seen).forEach(function(pair){pair.forEach(function(i){flipMem({textContent:'?',dataset:{v:zxMemDeck[i],i:String(i)}})})})})()`);
    const st = JSON.parse(p.store['zx-game-v1:memory-match']);
    ok(st.wins === 1 && p.ids.get('zxGameMeta').textContent.includes('Level 2'), 'memory: completing board = win + Level 2');
    p.run('zxGameSaveBtn()');
    ok(JSON.parse(p.store['zx-game-v1:memory-match']).save.deck.length === 16, 'memory: save stores deck');
  }
  { // word scramble: length filter + score/level/save
    const p = runPage(pages['games/word-scramble']);
    p.run("zxGameDifficulty('hard')");
    let lensOk = true; for (let i = 0; i < 20; i++) { p.run('wsNew()'); if (p.run('wsWord.length') < 7) lensOk = false; }
    ok(lensOk, 'scramble: hard deals only 7+ letter words');
    p.run("zxGameDifficulty('easy')");
    lensOk = true; for (let i = 0; i < 20; i++) { p.run('wsNew()'); if (p.run('wsWord.length') > 6) lensOk = false; }
    ok(lensOk, 'scramble: easy deals only <=6 letter words');
    p.run("wsScore=4;$('wsIn').value=wsWord;wsGo()");
    const st = JSON.parse(p.store['zx-game-v1:word-scramble']);
    ok(st.best === 5 && st.save.score === 5 && p.ids.get('zxGameMeta').textContent.includes('Level 2'), 'scramble: correct answer -> best 5, Level 2, autosaved');
  }
  { // sudoku: blanks by difficulty + solve/win + resume
    const p = runPage(pages['games/sudoku']);
    p.run("zxGameDifficulty('easy')");
    ok(p.run('sudGrid.flat().filter(function(v){return !v}).length') === 6, 'sudoku: easy = 6 blanks');
    p.run("zxGameDifficulty('hard')");
    ok(p.run('sudGrid.flat().filter(function(v){return !v}).length') === 11, 'sudoku: hard = 11 blanks');
    p.run('sudGrid=sudSol.map(function(r){return r.slice()});sudGrid[0][0]=0;sudGiven[0][0]=0;drawSud()');
    const need = p.run('sudSol[0][0]');
    for (let i = 0; i < need; i++) p.run('tapSud(0,0)');
    const st = JSON.parse(p.store['zx-game-v1:sudoku']);
    ok(st.wins === 1 && st.save.grid, 'sudoku: solving = win recorded + autosave');
    const p2 = runPage(pages['games/sudoku'], p.store);
    ok(p2.run('JSON.stringify(sudGrid)') === JSON.stringify(st.save.grid), 'sudoku: saved grid resumed after reload');
  }
  { // snake: speed by difficulty + save/resume + best/level
    const p = runPage(pages['games/snake']);
    p.run("zxGameDifficulty('hard');initSnake()");
    ok(p.timers[p.timers.length - 1].ms === 110, 'snake: hard interval 110ms');
    p.run("zxGameDifficulty('easy')");
    ok(p.timers[p.timers.length - 1].ms === 220, 'snake: easy interval 220ms (applied live)');
    p.run('sn=[[6,6],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6]];zxGameSaveBtn()');
    const st = JSON.parse(p.store['zx-game-v1:snake']);
    ok(st.save.sn.length === 7, 'snake: save stores snake state');
    const p2 = runPage(pages['games/snake'], p.store);
    p2.run('zxGameResume()');
    ok(p2.run('sn.length') === 7 && p2.timers.length > 0, 'snake: resume restores length 7 and restarts loop');
    p2.run('zxGameRecord({best:12})');
    ok(p2.ids.get('zxGameMeta').textContent.includes('Level 3'), 'snake: best length 12 = Level 3');
  }

  console.log(problems.length ? '\n' + problems.length + ' PROBLEM(S)' : '\nALL DEPTH CHECKS PASS');
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
