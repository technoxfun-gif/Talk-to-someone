'use strict';
/*
 * ZEProX Infinity3 Wave2 Task3 — flagship pages (STAGING, not deployed).
 *
 * 50 individual routes for the strongest genuinely-distinct tools, games
 * and learn activities: 25 /tools/<slug>/, 15 /games/<slug>/,
 * 10 /learn/<slug>/. Each page reuses the EXISTING hub implementation:
 * at startup this module extracts the actual card HTML from the hub's
 * already-built `extra` string and pulls only the JavaScript that card
 * needs (its onclick handlers, transitively referenced function/var
 * declarations, and init statements that reference the card's own
 * element ids). Nothing is re-implemented or placeholdered here; if a
 * card or its code cannot be found the page is skipped and logged,
 * never faked.
 *
 * Hook (server.js, one line after universe.register, before perf.init
 * so /tools/ pagination still sees the untouched hub):
 *   try{require('./flagship').register(seoAdd,SEO_PAGES);}catch(e){console.error('flagship',e.message)}
 * Pages join SEO_PAGES, so routing, canonical/OG meta (seoPage) and
 * sitemap.xml pick them up automatically — sitemap grows by exactly
 * these 50 URLs and nothing else.
 */

const CSS = `<style>
.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}
.fx-grid{grid-template-columns:minmax(0,560px)}
.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;overflow-x:auto}
.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}
.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 18px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0;min-height:44px}
.u-out{font-weight:700;min-height:1.4em;word-break:break-word}.u-big{font-size:34px;font-weight:900}
canvas.u-cv{background:rgba(0,0,0,.35);border-radius:12px;max-width:100%;touch-action:none}
.u-cells{display:grid;gap:4px}.u-cell{aspect-ratio:1;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.12);border-radius:8px;font-weight:800;cursor:pointer;border:0;color:inherit;min-height:36px}
.fav{float:right;background:none;border:0;font-size:20px;cursor:pointer;color:#F0C419}
@media(max-width:560px){.fx-grid{grid-template-columns:minmax(0,1fr)}.u-big{font-size:28px}}
</style>`;

/* ---------- extraction of existing hub cards + their JS ---------- */

function stripTags(html) {
  return html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}
function normTitle(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

// Balanced-<div> scan for every u-card / section card in a hub extra string.
function parseCards(extra) {
  const cards = [];
  const openRe = /<div class="(?:u-card|card)"([^>]*)>/g;
  let m;
  while ((m = openRe.exec(extra)) !== null) {
    const start = m.index;
    let depth = 0, i = start, end = -1;
    const tagRe = /<div\b[^>]*>|<\/div\s*>/g;
    tagRe.lastIndex = start;
    let t;
    while ((t = tagRe.exec(extra)) !== null) {
      if (t[0].startsWith('</')) { depth--; if (depth === 0) { end = tagRe.lastIndex; break; } }
      else if (!t[0].endsWith('/>')) depth++;
    }
    if (end < 0) continue;
    const html = extra.slice(start, end);
    const idM = m[1].match(/\bid="([^"]*)"/);
    const hM = html.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/);
    cards.push({ id: idM ? idM[1] : '', title: hM ? stripTags(hM[1]) : '', html, kind: m[0].includes('u-card') ? 'u-card' : 'card' });
    openRe.lastIndex = start + 10; // do not skip u-cards nested in wrapper cards
  }
  return cards;
}

function parseScripts(extra) {
  const out = [];
  const re = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(extra)) !== null) if (m[1].trim()) out.push(m[1]);
  return out;
}

// Split a script into top-level statements. Scanner is string/comment/
// template/regex aware; splits on ';' at depth 0 and after a closing
// brace that ends a function/if/for/while/try/switch/do/class/IIFE block.
function splitStatements(src) {
  const stmts = [];
  let depth = 0, start = 0, i = 0, prevSig = '';
  const n = src.length;
  const push = (end) => { const s = src.slice(start, end).trim(); if (s) stmts.push(s); start = end; };
  while (i < n) {
    const c = src[i], c2 = src[i + 1] || '';
    if (c === '/' && c2 === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && c2 === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
    if (c === "'" || c === '"' || c === '`') {
      const q = c; i++;
      while (i < n) {
        if (src[i] === '\\') { i += 2; continue; }
        if (q === '`' && src[i] === '$' && src[i + 1] === '{') {
          let d = 1; i += 2;
          while (i < n && d > 0) { if (src[i] === '{') d++; else if (src[i] === '}') d--; i++; }
          continue;
        }
        if (src[i] === q) { i++; break; }
        i++;
      }
      prevSig = q; continue;
    }
    if (c === '/' && /[(,=:[!&|?{};+\-*%<>^~]/.test(prevSig || '(')) {
      // regex literal (heuristic: previous significant char cannot end an operand)
      i++; let inClass = false;
      while (i < n) {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === '[') inClass = true;
        else if (src[i] === ']') inClass = false;
        else if (src[i] === '/' && !inClass) { i++; break; }
        else if (src[i] === '\n') break;
        i++;
      }
      while (i < n && /[a-z]/i.test(src[i])) i++;
      prevSig = '/'; continue;
    }
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') {
      depth--;
      if (depth === 0 && c === '}') {
        const head = src.slice(start, i + 1).trimStart();
        if (/^(async\s+function|function|if|for|while|try|switch|do|class|\()/.test(head)) {
          let j = i + 1;
          while (j < n && /\s/.test(src[j])) j++;
          const rest = src.slice(j, j + 8);
          if (!/^(else|catch|finally|while)\b/.test(rest) && !/^[.(\[+\-*/%&|?:]/.test(rest)) {
            push(i + 1); prevSig = '}'; i++; continue;
          }
        }
      }
    } else if (c === ';' && depth === 0) { push(i + 1); prevSig = ';'; i++; continue; }
    if (!/\s/.test(c)) prevSig = c;
    i++;
  }
  push(n);
  return stmts;
}

const IDENT = /[A-Za-z_$][A-Za-z0-9_$]*/g;
const identsCache = new Map();
function identsOf(code) {
  if (identsCache.has(code)) return identsCache.get(code);
  // Strip property accesses (.foo) — they are not free variables.
  const set = new Set(code.replace(/\.[A-Za-z_$][A-Za-z0-9_$]*/g, ' ').match(IDENT) || []);
  identsCache.set(code, set);
  return set;
}
const elementIdsCache = new Map();
function elementIdsOf(code) {
  if (elementIdsCache.has(code)) return elementIdsCache.get(code);
  const ids = new Set();
  const re = /(?:getElementById|\$)\(\s*['"]([^'"]+)['"]\s*\)|querySelector(?:All)?\(\s*['"]#([A-Za-z0-9_-]+)['"]\s*\)/g;
  let m;
  while ((m = re.exec(code)) !== null) ids.add(m[1] || m[2]);
  elementIdsCache.set(code, ids);
  return ids;
}

// Index a hub's scripts once (splitting ~150 scripts per card is slow);
// cached on the scripts array identity.
const indexCache = new WeakMap();
function buildIndex(scripts) {
  if (indexCache.has(scripts)) return indexCache.get(scripts);
  const idx = indexScripts(scripts);
  indexCache.set(scripts, idx);
  return idx;
}
function indexScripts(scripts) {

  const fnDecls = new Map();   // name -> [{code, si, order}]
  const varDecls = new Map();
  const effects = [];          // {code, order, ids, idents}
  const scriptIds = scripts.map((src) => elementIdsOf(src));
  let order = 0;
  const queue = [];
  scripts.forEach((src, si) => {
    for (const stmt of splitStatements(src)) queue.push([stmt, si]);
  });
  while (queue.length) {
    const [stmt, si] = queue.shift();
    {
      order++;
      const bare = stmt.replace(/^(?:\s*\/\/[^\n]*\n|\s*\/\*[\s\S]*?\*\/)+/, '');
      // Unwrap IIFEs: section games (chess/checkers/…) share one big IIFE
      // with sibling games, so index its inner statements individually.
      const iife = bare.match(/^\(\s*(?:async\s+)?function\s*\([^)]*\)\s*\{([\s\S]*)\}\s*\)\s*\([^)]*\)\s*;?$/);
      if (iife) {
        const inner = splitStatements(iife[1]).map((x) => [x, si]);
        queue.unshift(...inner);
        continue;
      }
      const fn = bare.match(/^(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/);
      const vr = bare.match(/^(?:var|let|const)\s+([\s\S]+)$/);
      if (fn) {
        if (!fnDecls.has(fn[1])) fnDecls.set(fn[1], []);
        fnDecls.get(fn[1]).push({ code: stmt, si, order });
      } else if (vr) {
        // declared names: identifiers at depth 0 before '=' or ',' or ';'
        const names = [];
        let d = 0, cur = '';
        for (const ch of vr[1]) {
          if ('{[(<'.includes(ch)) d++;
          if ('}])>'.includes(ch)) d--;
          if (d === 0 && ch === ',') { names.push(cur); cur = ''; }
          else cur += ch;
        }
        names.push(cur);
        for (const part of names) {
          const nm = part.trim().match(/^([A-Za-z_$][A-Za-z0-9_$]*)/);
          if (!nm) continue;
          if (!varDecls.has(nm[1])) varDecls.set(nm[1], []);
          varDecls.get(nm[1]).push({ code: stmt, si, order });
        }
      } else {
        effects.push({ code: stmt, order, ids: elementIdsOf(stmt), idents: identsOf(stmt), si, literalIds: [...stmt.matchAll(/['"]([A-Za-z0-9_-]+)['"]/g)].map((m) => m[1]) });
      }
    }
  }

  return { fnDecls, varDecls, effects, scriptIds };
}

// Pull the JS one card needs out of its hub's indexed scripts.
function extractJs(card, scripts) {
  const { fnDecls, varDecls, effects, scriptIds } = buildIndex(scripts);
  const cardIds = new Set([...card.html.matchAll(/\bid="([^"]+)"/g)].map((x) => x[1]));
  const handlers = new Set();
  for (const m of card.html.matchAll(/\bon\w+="([^"]*)"/g))
    for (const call of m[1].matchAll(/(?<![.\w$])([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g))
      if (!['if','for','while','return','function'].includes(call[1])) handlers.add(call[1]);

  // Side effects to keep: touch only this card's elements (or none, for
  // the favourites wiring) and reference the card or one of its handlers.
  // A function "touches the card" if its body references the card's ids;
  // init calls like cReset() (chess) or quiz('gkQ',…) reach the card
  // only indirectly, so acceptance must look through one call level.
  const fnIdsCache = new Map();
  const fnIds = (name, depth, seen) => {
    if (!depth && fnIdsCache.has(name)) return fnIdsCache.get(name);
    const ids = new Set();
    seen = seen || new Set();
    if (seen.has(name) || (depth || 0) > 3) return ids;
    seen.add(name);
    for (const c of [...(fnDecls.get(name) || []), ...(varDecls.get(name) || [])]) {
      for (const id of elementIdsOf(c.code)) ids.add(id);
      for (const id of identsOf(c.code))
        for (const x of fnIds(id, (depth || 0) + 1, seen)) ids.add(x);
    }
    if (!depth) fnIdsCache.set(name, ids);
    return ids;
  };
  const keptEffects = [];
  const seenEffect = new Set();
  for (const e of effects) {
    const foreign = [...e.ids].some((id) => !cardIds.has(id));
    if (foreign) continue;
    const literalIds = e.literalIds;
    const touchesCard = e.ids.size > 0 || literalIds.some((id) => cardIds.has(id));
    const usesHandler = [...e.idents].some((id) => handlers.has(id));
    const callsCardFn = [...e.idents].some((id) => {
      const ids = fnIds(id);
      return [...ids].some((x) => cardIds.has(x)) && ![...ids].some((x) => !cardIds.has(x) && literalIds.includes(x));
    });
    const isFav = e.code.includes('zxFav') || e.code.includes('data-fav');
    if (!touchesCard && !usesHandler && !callsCardFn && !isFav) continue;
    if (seenEffect.has(e.code)) continue;
    seenEffect.add(e.code);
    keptEffects.push(e);
  }

  // Transitive closure over declarations referenced by handlers/effects.
  const needed = new Set(handlers);
  for (const e of keptEffects) for (const id of e.idents) needed.add(id);
  const chosen = new Map(); // code -> order (dedupe multi-name var stmts)
  const queue = [...needed];
  const done = new Set();
  while (queue.length) {
    const name = queue.pop();
    if (done.has(name)) continue;
    done.add(name);
    // Score candidates: code touching this card's elements wins; code
    // touching other cards' elements (generic names like i/el/draw from
    // sibling games in a shared script) is rejected for var inits and
    // deprioritised for functions.
    const score = (c) => {
      const ids = elementIdsOf(c.code);
      let sc = 0;
      if ([...ids].some((id) => cardIds.has(id))) sc -= 4;
      if ([...ids].some((id) => !cardIds.has(id))) sc += 4;
      if ([...scriptIds[c.si]].some((id) => cardIds.has(id))) sc -= 1;
      return sc;
    };
    const isVar = (c) => /^(var|let|const)\b/.test(c.code);
    const cands = [...(fnDecls.get(name) || []), ...(varDecls.get(name) || [])]
      .filter((c) => !(isVar(c) && [...elementIdsOf(c.code)].some((id) => !cardIds.has(id))))
      .sort((a, b) => score(a) - score(b) || a.order - b.order);
    if (!cands.length) continue;
    const best = cands[0];
    if (!chosen.has(best.code)) {
      chosen.set(best.code, best.order);
      for (const id of identsOf(best.code)) if (!done.has(id)) queue.push(id);
    }
  }

  const declCode = [...chosen.entries()].sort((a, b) => a[1] - b[1]).map(([c]) => c);
  const effectCode = keptEffects.sort((a, b) => a.order - b.order).map((e) => e.code);
  const missingHandlers = [...handlers].filter((h) => fnDecls.has(h) === false && varDecls.has(h) === false
    && !['if', 'return', 'this'].includes(h));
  return {
    js: declCode.concat(effectCode).join('\n'),
    handlers: [...handlers],
    missingHandlers,
    declCount: declCode.length,
    effectCount: effectCode.length,
  };
}

/* ---------- flagship content (unique per page) ---------- */
/* match: '#id' = hub card id; otherwise exact card title text.
   rel: sibling flagship slugs in the same hub (hub link added). */

const TOOLS = [
{slug:'calculator',match:'#calculator',name:'Calculator',title:'Free Online Calculator — Instant, No Login | ZEProX',desc:'A fast free online calculator for everyday maths: add, subtract, multiply, divide and brackets, right in your browser. No app, no login, works on mobile.',intro:'Type an expression the way you would write it — brackets included — and get the answer instantly. It runs entirely on your device, so it stays fast even on a slow connection.',how:['Type an expression such as 12*8+5 or (450+50)/5.','Tap = to see the result.','Edit the expression and tap = again for the next sum.'],example:'Example: splitting a ₹1,250 bill among 5 friends with a 10% tip is (1250*1.10)/5, which gives 275 — so each person pays ₹275. Percentages, discounts and bill splits are exactly the sums this calculator is built for.',faq:[['Does it support brackets and decimals?','Yes — + - * / ( ) . and % are all accepted. Letters are rejected, so pasted text cannot run as code.'],['Is my calculation sent anywhere?','No. The maths happens in your browser; nothing is uploaded.']],rel:['scientific-calculator','discount-calculator','emi-calculator','discount-calculator']},
{slug:'unit-converter',match:'#converter',name:'Unit Converter',title:'Unit Converter — km, Miles, kg, lb, °C, °F | ZEProX',desc:'Convert kilometres to miles, kilograms to pounds, Celsius to Fahrenheit and centimetres to inches instantly. Free online unit converter, no login.',intro:'Eight everyday conversions in one tap: distance for travel, weight for luggage and recipes, temperature for weather, and length for screens and furniture.',how:['Enter the number you want to convert.','Choose the conversion, for example km → miles.','Tap Convert and read the result to three decimals.'],example:'Example: a 5 km morning run is 5 × 0.621371 = 3.107 miles. Going the other way, a 70 mph highway limit is about 112.654 km/h — handy when a foreign car review quotes speeds in mph.',faq:[['Which conversions are included?','km↔miles, kg↔lb, °C↔°F and cm↔inch — the pairs people actually look up daily.'],['How accurate is it?','It uses the standard factors (1 mile = 1.60934 km, 1 lb = 0.453592 kg), shown to three decimal places.']],rel:['calculator','world-clock','bmi-calculator','age-calculator']},
{slug:'world-clock',match:'#worldclock',name:'World Clock',title:'World Clock — India, London, New York, Tokyo | ZEProX',desc:'See the current time in India, London, New York, Tokyo, Sydney and UTC side by side, updating every second. Free world clock, no login needed.',intro:'Planning a call, a match or a flight across time zones? This clock shows six cities at once and refreshes every second, using your device clock as the reference.',how:['Open the page — times appear immediately.','Compare your city with the city you are calling.','Leave the tab open; it updates every second.'],example:'Example: when it is 9:00 pm in India (Asia/Kolkata), London is usually 4:30 pm and New York 11:30 am, so an evening call from India reaches both during their daytime. Tokyo, ahead of India, would already be 12:30 am the next day.',faq:[['Which cities are shown?','Kolkata, London, New York, Tokyo, Sydney and UTC — covering Asia, Europe, America and Australia.'],['Does it handle daylight saving?','Yes, times come from your browser time-zone database, which knows each city\u2019s summer/winter offset.']],rel:['pomodoro-timer','age-calculator','unit-converter','calculator']},
{slug:'pomodoro-timer',match:'#pomodoro',name:'Pomodoro Timer',title:'Pomodoro Timer Online — 25 Min Focus | ZEProX',desc:'Free Pomodoro timer: 25 minutes of focus, then a 5 minute break, with a vibration alert on mobile. No login, no app to install.',intro:'The Pomodoro technique breaks study or work into 25-minute focused sprints separated by short breaks. This timer does the counting so you can keep your phone face-down.',how:['Tap Focus 25m and work on one task only.','When time is up, tap Break 5m and step away.','Repeat four rounds, then take a longer break.'],example:'Example: revising one commerce chapter fits neatly into two pomodoros — 25 minutes of reading, 5 minutes away from the desk, then 25 minutes of practice questions. Students often finish more in four timed sprints than in one vague two-hour session.',faq:[['Will it alert me on mobile?','Yes, most phones vibrate when the countdown ends, and the display switches to a done message.'],['Can I use it for exams practice?','Yes — chain focus rounds to simulate paper sections, with breaks between them.']],rel:['world-clock','word-counter','calculator','decision-wheel']},
{slug:'password-generator',match:'#password',name:'Password Generator',title:'Strong Password Generator — Free & Private | ZEProX',desc:'Generate a strong random password of 8–64 characters on your own device. Nothing is sent to a server. Free password generator, no login.',intro:'Weak, reused passwords are how most accounts get hacked. This generator creates a long random password using your browser\u2019s cryptographic random source — it never leaves your device.',how:['Choose a length (16 or more is a good default).','Tap Generate.','Copy the password into your password manager or the signup form.'],example:'Example: a 16-character password mixing cases, digits and symbols has roughly 95^16 combinations — far beyond brute-force guessing. Use a different generated password for email, banking and social accounts so one leak cannot unlock the rest.',faq:[['Is the password stored or sent anywhere?','No. It is generated with crypto.getRandomValues in your browser and shown only to you.'],['What length should I pick?','At least 12 characters; 16–20 for email and banking. Length matters more than complexity tricks.']],rel:['uuid-generator','sha256-hash-generator','qr-code-generator','slug-generator']},
{slug:'qr-code-generator',match:'#qr',name:'QR Code Generator',title:'QR Code Generator — Free, No Login | ZEProX',desc:'Turn any text or URL into a QR code instantly in your browser. Free QR code generator for links, Wi-Fi details, menus and posters.',intro:'Paste a link or any text and get a scannable QR code you can screenshot or print — for a shop counter, a classroom poster, or sharing your profile link offline.',how:['Type or paste the text or URL.','Tap Make QR.','Screenshot the code or long-press to save it.'],example:'Example: a small shop can encode its Google Maps link or Instagram URL; customers point their camera and land on the page without typing. Keep the text short — shorter content makes a simpler code that scans from further away.',faq:[['Does the QR code expire?','No. The code itself contains your text, so it works forever with no account or tracking.'],['Why does it load a library once?','The QR drawing library loads from a CDN on first use; after that the code is drawn on your device.']],rel:['slug-generator','password-generator','word-counter','colour-palette']},
{slug:'word-counter',match:'#wordcount',name:'Word Counter',title:'Word Counter — Words, Characters, Reading Time | ZEProX',desc:'Count words and characters and estimate reading time as you type or paste. Free online word counter for essays, captions and assignments.',intro:'Essays, captions and application answers all have limits. Paste your text and watch the word count, character count and estimated reading time update live.',how:['Paste or type your text in the box.','Read the live word and character counts below.','Trim or expand until you hit your target.'],example:'Example: a 500-word school essay is about 2–3 minutes of reading aloud, so a 5-minute speech needs roughly 650–750 words. If your draft shows 812 words, you know to cut about a paragraph before submitting.',faq:[['Does it count characters with spaces?','Yes, the character count includes spaces, which is what most form limits use.'],['Is my text uploaded?','No — counting happens in your browser as you type.']],rel:['slug-generator','qr-code-generator','calculator','pomodoro-timer']},
{slug:'colour-palette',match:'#palette',name:'Colour Palette Generator',title:'Colour Palette Generator — 5-Colour Ideas | ZEProX',desc:'Generate a fresh five-colour palette in one tap, with hex codes on hover. Free colour palette generator for design, posters and websites.',intro:'Stuck choosing colours for a poster, thumbnail or website? Generate harmonious five-colour sets until one clicks, then note the hex codes for your design tool.',how:['Tap New palette.','Hover or long-press a swatch to see its hex code.','Keep tapping until a set fits your design.'],example:'Example: a palette like deep blue, gold, coral, mint and off-white gives you a background, an accent for buttons, and readable text colours in one set. Screenshot palettes you like to build a small library for future designs.',faq:[['Can I use these colours commercially?','Yes — colours themselves are free to use in any project.'],['How do I copy a hex code?','Hover the swatch to reveal its #RRGGBB code, then type it into Canva, Figma or CSS.']],rel:['qr-code-generator','decision-wheel','word-counter','slug-generator']},
{slug:'decision-wheel',match:'#wheel',name:'Decision Wheel',title:'Decision Wheel — Spin to Choose Randomly | ZEProX',desc:'Can\u2019t decide? Enter your options separated by commas and spin the decision wheel for a fair random pick. Free, no login, mobile friendly.',intro:'For the small decisions that eat time — what to eat, who starts, which topic first — list the options and let the wheel pick. It cycles through your choices and lands on one at random.',how:['Type options separated by commas, e.g. Pizza, Burger, Dosa.','Tap Spin.','Accept the result — that is the rule.'],example:'Example: four friends arguing over lunch enter their four picks and spin once; the wheel\u2019s answer ends the debate in seconds. Teachers also use it to pick which student answers next, fairly and without favouritism.',faq:[['How many options can I add?','As many as you like — separate each with a comma.'],['Is the pick truly random?','Yes, each spin uses your browser\u2019s random number generator with equal chances.']],rel:['colour-palette','calculator','pomodoro-timer','password-generator']},
{slug:'age-calculator',match:'#age',name:'Age Calculator',title:'Age Calculator — Exact Age & Days Lived | ZEProX',desc:'Calculate your exact age in years and total days lived from your date of birth. Free online age calculator, private and instant.',intro:'Enter a date of birth and get the exact age in years plus the total number of days lived — useful for forms, eligibility checks and fun milestones like your 10,000th day.',how:['Pick the date of birth.','Tap Calculate.','Read the age in years and days.'],example:'Example: someone born on 15 August 2008 turns 18 on 15 August 2026 — the exact day they become eligible for things like a driving licence or voter registration in India. The days count also reveals milestones: 10,000 days arrives at about 27 years and 4 months.',faq:[['Does it account for leap years?','Yes, the day count is computed from real calendar dates, leap days included.'],['Is my birth date stored?','No, the calculation happens on your device and nothing is saved.']],rel:['bmi-calculator','world-clock','unit-converter','calculator']},
{slug:'bmi-calculator',match:'#bmi',name:'BMI Calculator',title:'BMI Calculator — Body Mass Index Check | ZEProX',desc:'Calculate your Body Mass Index from height and weight and see which general range it falls in. Free BMI calculator, instant and private.',intro:'Body Mass Index is a quick screening number that relates weight to height. Enter both and see your BMI with the general range it falls into — underweight, healthy, overweight or obese.',how:['Enter your height in centimetres.','Enter your weight in kilograms.','Tap Calculate to see your BMI and range.'],example:'Example: at 170 cm and 65 kg, BMI = 65 / 1.70² ≈ 22.5, inside the healthy range of 18.5–24.9. BMI is a rough guide only — athletes with more muscle often score high without excess fat, so treat it as general information, not medical advice.',faq:[['What is a healthy BMI range?','Generally 18.5–24.9 for adults, though healthy ranges vary by age, sex and body composition.'],['Is this medical advice?','No. It is a general information tool; talk to a doctor for personal health guidance.']],rel:['age-calculator','unit-converter','calculator','world-clock']},
{slug:'json-formatter',match:'#json',name:'JSON Formatter',title:'JSON Formatter & Validator Online | ZEProX',desc:'Paste messy JSON and get it beautifully indented, or catch syntax errors instantly. Free JSON formatter that runs in your browser — data stays private.',intro:'APIs return JSON as one long line. Paste it here to pretty-print with indentation, spot missing commas and brackets, and copy clean, readable data back into your code.',how:['Paste your JSON into the box.','Tap Format.','Copy the indented result, or fix the error it reports.'],example:'Example: {"user":"asha","marks":[88,92]} becomes a neatly nested block where each key sits on its own line — far easier to check before using it in a project. Because formatting is on-device, API keys or personal data in the JSON never leave your browser.',faq:[['Does it validate as well as format?','Yes — invalid JSON produces an error message instead of output, which pinpoints the problem.'],['Is my JSON uploaded?','No. Parsing uses your browser\u2019s built-in JSON engine locally.']],rel:['base64-encode-decode','slug-generator','uuid-generator','sha256-hash-generator']},
{slug:'base64-encode-decode',match:'#base64',name:'Base64 Encode / Decode',title:'Base64 Encoder & Decoder Online | ZEProX',desc:'Encode text to Base64 or decode Base64 back to text instantly in your browser. Free, private, no login — handy for developers and students.',intro:'Base64 turns text and binary data into safe ASCII characters for APIs, email and data URLs. Convert in either direction here without sending your text to any server.',how:['Type or paste your text (or a Base64 string).','Tap Encode or Decode.','Copy the converted result.'],example:'Example: the word "ZEProX" encodes to "WkVQcm9Y". Developers meet Base64 in image data URLs, basic-auth headers and JWT tokens — decoding a token\u2019s middle section here reveals its claims in plain text.',faq:[['Is Base64 encryption?','No — it is encoding, easily reversed by anyone. Never use it to hide passwords.'],['Does it handle Hindi and emoji?','Yes, text is handled as UTF-8, so Devanagari and emoji encode and decode correctly.']],rel:['json-formatter','sha256-hash-generator','uuid-generator','morse-code-translator']},
{slug:'uuid-generator',match:'#uuid',name:'UUID Generator',title:'UUID Generator — Random UUID v4 Online | ZEProX',desc:'Generate random version-4 UUIDs for databases, test data and projects, instantly in your browser. Free UUID generator, no login.',intro:'A UUID is a 128-bit identifier that is practically guaranteed unique without a central registry — perfect for database rows, file names and test fixtures.',how:['Tap Generate.','Copy the UUID into your code or database.','Generate again for each new identifier.'],example:'Example: a UUID looks like 550e8400-e29b-41d4-a716-446655440000. The "4" starting the third group marks it as version 4 (random), and the odds of two generated UUIDs colliding are astronomically small.',faq:[['Are these real version-4 UUIDs?','Yes — random bits from your browser\u2019s cryptographic generator, formatted to the RFC 4122 layout.'],['Can I use them in production?','Yes, v4 UUIDs are the standard choice for primary keys and unique tokens.']],rel:['password-generator','sha256-hash-generator','json-formatter','slug-generator']},
{slug:'sha256-hash-generator',match:'#hash',name:'SHA-256 Hash Generator',title:'SHA-256 Hash Generator Online | ZEProX',desc:'Compute the SHA-256 hash of any text instantly in your browser using Web Crypto. Free hash generator — your text never leaves your device.',intro:'SHA-256 turns any text into a fixed 64-character fingerprint. Change one letter and the hash changes completely, which is why hashes verify downloads, passwords and blockchain data.',how:['Type or paste your text.','Tap Hash.','Compare the 64-character result with the expected value.'],example:'Example: hashing "hello" always gives 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824, while "Hello" gives a totally different hash. If a downloaded file\u2019s hash matches the published one, the file is unchanged.',faq:[['Can a hash be reversed?','No — SHA-256 is one-way. You can only hash a guess and compare.'],['Is my text sent to a server?','No, hashing uses the Web Crypto API built into your browser.']],rel:['base64-encode-decode','uuid-generator','password-generator','json-formatter']},
{slug:'slug-generator',match:'#slug',name:'Slug Generator',title:'URL Slug Generator — Clean SEO URLs | ZEProX',desc:'Turn any title into a clean, lowercase, hyphenated URL slug for blogs and websites. Free slug generator, instant and private.',intro:'A slug is the readable part of a URL — short, lowercase and hyphenated. Paste a headline and get a search-engine-friendly slug ready for WordPress, Blogger or your own site.',how:['Paste your article or page title.','Tap Generate.','Copy the slug into your CMS URL field.'],example:'Example: "10 Best Places to Visit in Jaipur!" becomes "10-best-places-to-visit-in-jaipur" — punctuation removed, spaces hyphenated, everything lowercase. Clean slugs are easier to share and tell search engines what the page is about.',faq:[['What characters are removed?','Anything that is not a letter, number or hyphen; repeated spaces collapse to one hyphen.'],['Why do slugs matter for SEO?','Descriptive URLs help users and search engines understand a page before opening it.']],rel:['word-counter','qr-code-generator','json-formatter','colour-palette']},
{slug:'scientific-calculator',match:'#scientific',name:'Scientific Calculator',title:'Scientific Calculator Online — sin, cos, log | ZEProX',desc:'Free scientific calculator with trigonometry, logarithms, roots and powers for school and college maths. Works on mobile, no login.',intro:'Beyond basic arithmetic, this calculator handles the functions Class 11–12 and college maths actually use: sin, cos, tan, log, square root and powers, typed as an expression.',how:['Type an expression such as sin(30) or sqrt(144)+2^10.','Tap = for the result.','Angles are in degrees for trigonometry.'],example:'Example: sin(30) = 0.5, log(1000) = 3, and sqrt(2) ≈ 1.414. Combining them, sqrt(3^2+4^2) gives 5 — the hypotenuse of a 3-4-5 triangle, a favourite exam check.',faq:[['Degrees or radians?','Trigonometric functions here take degrees, matching school textbooks.'],['Which functions are supported?','sin, cos, tan, log, ln, sqrt and ^ for powers, plus brackets and constants.']],rel:['calculator','emi-calculator','compound-interest-calculator','unit-converter']},
{slug:'roman-numerals-converter',match:'#roman',name:'Roman Numerals Converter',title:'Roman Numerals Converter — Numbers to Roman | ZEProX',desc:'Convert numbers to Roman numerals and back instantly. Free converter for homework, clock faces, chapters and year inscriptions.',intro:'Roman numerals still appear on clock faces, book chapters, movie sequels and building cornerstones. Convert any number up to 3999 to its Roman form, or decode a numeral you have seen.',how:['Enter a number such as 2026, or a numeral such as MMXXVI.','Tap Convert.','Read the equivalent in the other system.'],example:'Example: 2026 = MMXXVI (1000+1000+10+10+5+1), and 49 = XLIX — ten before fifty, one before ten. The subtractive pairs IV, IX, XL, XC, CD and CM are the key to reading any numeral quickly.',faq:[['What is the largest convertible number?','3999 (MMMCMXCIX), the standard limit without overline notation.'],['Why is 4 written IV not IIII?','Subtractive notation keeps numerals short: one before five means 5−1. Clock faces are the famous exception.']],rel:['calculator','scientific-calculator','word-counter','morse-code-translator']},
{slug:'emi-calculator',match:'#emi',name:'EMI Calculator',title:'EMI Calculator — Loan Monthly Payment | ZEProX',desc:'Calculate the monthly EMI for a home, car or personal loan from amount, interest rate and tenure. Free EMI calculator with total interest.',intro:'Before signing a loan, know the monthly instalment. Enter the loan amount, yearly interest rate and tenure in years to see the EMI and how much interest you pay in total.',how:['Enter the loan amount in rupees.','Enter the yearly interest rate and tenure in years.','Tap Calculate EMI for the monthly payment and total interest.'],example:'Example: a ₹5,00,000 loan at 10% for 5 years has an EMI of about ₹10,624, and total interest of roughly ₹1,37,450. Stretching the same loan to 7 years lowers the EMI to about ₹8,301 but adds over ₹55,000 more interest — the trade-off this calculator makes visible.',faq:[['What formula is used?','The standard reducing-balance EMI formula banks use: P·r·(1+r)^n / ((1+r)^n − 1), with r monthly.'],['Is this financial advice?','No — it is an estimate for planning. Confirm exact figures, fees and charges with your lender.']],rel:['compound-interest-calculator','sip-calculator','gst-calculator','discount-calculator']},
{slug:'compound-interest-calculator',match:'#compound',name:'Compound Interest Calculator',title:'Compound Interest Calculator Online | ZEProX',desc:'See how savings grow with compound interest: enter principal, rate and years to get the maturity amount and interest earned. Free and instant.',intro:'Compound interest is interest on interest — the engine behind FDs, PPF and long-term investing. Enter a starting amount, yearly rate and duration to see the final value.',how:['Enter the principal amount.','Enter the yearly interest rate and number of years.','Tap Calculate for maturity amount and interest earned.'],example:'Example: ₹1,00,000 at 8% compounded yearly for 10 years grows to about ₹2,15,892 — more than double, while simple interest would give only ₹1,80,000. That extra ₹35,892 is compounding doing its quiet work, and it grows faster the longer you leave it.',faq:[['How often is interest compounded here?','Yearly, matching most Indian FD and PPF illustrations.'],['Why does starting early matter so much?','Each year\u2019s interest itself earns interest, so extra years at the end add the largest gains.']],rel:['emi-calculator','sip-calculator','gst-calculator','calculator']},
{slug:'gst-calculator',match:'#gst',name:'GST Calculator',title:'GST Calculator — Add or Remove GST | ZEProX',desc:'Add GST to a price or extract the GST already included, at 5%, 12%, 18% or 28%. Free GST calculator for bills, invoices and shopping.',intro:'Indian prices are quoted both ways — some include GST, some add it at billing. This calculator goes both directions so you can check an invoice or price a product correctly.',how:['Enter the amount.','Choose the GST slab (5, 12, 18 or 28%).','Tap Add GST or Remove GST to see base price, tax and total.'],example:'Example: a ₹1,000 item with 18% GST added bills at ₹1,180. In reverse, a ₹1,180 bill that already includes 18% GST splits into ₹1,000 base + ₹180 tax — not ₹1,180 minus 18% of 1,180, which is the common mistake this tool avoids.',faq:[['Which GST rates are supported?','The standard slabs: 5%, 12%, 18% and 28%.'],['How is included GST removed?','Base = total × 100 / (100 + rate), so the tax is calculated on the base, not the total.']],rel:['discount-calculator','emi-calculator','tip-bill-split','compound-interest-calculator']},
{slug:'discount-calculator',match:'#discount',name:'Discount Calculator',title:'Discount Calculator — Sale Price & Savings | ZEProX',desc:'Find the final price after a percentage discount and exactly how much you save. Free discount calculator for shopping and sales.',intro:'"40% off" sounds simple until two discounts stack or the MRP is oddly priced. Enter the original price and discount percentage to see the sale price and your saving instantly.',how:['Enter the original price.','Enter the discount percentage.','Tap Calculate for the final price and amount saved.'],example:'Example: a ₹2,499 jacket at 40% off costs ₹1,499.40, saving ₹999.60. If the shop then offers an extra 10% on the discounted price, the final is ₹1,349.46 — stacked discounts multiply, they do not add to 50%.',faq:[['Can I calculate stacked discounts?','Yes — run the calculator twice, using the first sale price as the new original price.'],['Does it work for any currency?','Yes, it is pure percentage maths; use rupees, dollars or any unit.']],rel:['gst-calculator','tip-bill-split','calculator','emi-calculator']},
{slug:'tip-bill-split',match:'#split',name:'Tip & Bill Split Calculator',title:'Tip Calculator & Bill Splitter | ZEProX',desc:'Split a restaurant bill fairly among friends, tip included. Enter the bill, tip percentage and number of people for the per-person amount.',intro:'End the end-of-meal maths debate: enter the bill total, choose a tip percentage and how many people are sharing, and get the exact per-person amount.',how:['Enter the total bill amount.','Enter the tip percentage (10% is common in India).','Enter the number of people and tap Calculate.'],example:'Example: a ₹1,800 dinner for 4 with a 10% tip totals ₹1,980, so each person pays ₹495. Rounding up to ₹500 each covers the tip generously and keeps UPI payments simple.',faq:[['What tip is normal in India?','Around 5–10% in restaurants, if a service charge is not already added — check the bill first.'],['Can I split unevenly?','This tool splits equally; for uneven orders, run it per person with their subtotal.']],rel:['discount-calculator','gst-calculator','decision-wheel','calculator']},
{slug:'morse-code-translator',match:'#morse',name:'Morse Code Translator',title:'Morse Code Translator — Text to Morse | ZEProX',desc:'Translate text to Morse code dots and dashes, or decode Morse back to text. Free Morse code translator, instant and private.',intro:'Morse code turned dots and dashes into the first global messaging network. Translate any message into Morse, or paste dots and dashes to read what they say.',how:['Type your message in plain text.','Tap Encode to see dots and dashes (or Decode for the reverse).','Copy the result to share or practise tapping it out.'],example:'Example: SOS — the famous distress signal — is ··· −−− ···, three short, three long, three short, chosen because it is unmistakable even through static. "HELLO" becomes ···· · ·−·· ·−·· −−−.',faq:[['How are letters and words separated?','Letters are separated by spaces and words by a slash ( / ), the standard convention.'],['Does it support numbers?','Yes, digits 0–9 have their standard five-symbol Morse patterns.']],rel:['base64-encode-decode','roman-numerals-converter','word-counter','slug-generator']},
{slug:'sip-calculator',match:'#w7sip',name:'SIP Calculator',title:'SIP Calculator — Mutual Fund Returns | ZEProX',desc:'Estimate how a monthly SIP grows over time: enter monthly amount, expected yearly return and years to see invested amount and projected value.',intro:'A Systematic Investment Plan invests a fixed amount every month, buying more units when markets dip. This calculator projects what steady monthly investing could grow into.',how:['Enter your monthly SIP amount.','Enter the expected yearly return (for example 12%).','Enter the number of years and tap Calculate.'],example:'Example: ₹5,000 a month for 15 years at an assumed 12% yearly return invests ₹9,00,000 and projects to roughly ₹25 lakh — the growth comes from compounding, which is why starting five years earlier matters more than investing a little extra later. Returns are market-linked and not guaranteed.',faq:[['Are SIP returns guaranteed?','No. Mutual fund returns vary with markets; the projection assumes a steady return for illustration only.'],['What return should I assume?','Many planners use 10–12% for equity funds over long periods, but treat it as an estimate, not a promise.']],rel:['compound-interest-calculator','emi-calculator','gst-calculator','calculator']},
];

const GAMES = [
{slug:'2048',match:'2048',name:'2048',title:'Play 2048 Online Free — No Download | ZEProX',desc:'Play the addictive 2048 sliding-tile puzzle in your browser: merge matching numbers to reach the 2048 tile. Free, no download, works on mobile.',intro:'Slide all tiles with arrow keys or the on-screen buttons; when two equal numbers collide they merge into their sum. Reach the 2048 tile before the 4×4 board fills up.',how:['Use arrow keys or tap ↑ ← → ↓ to slide every tile.','Equal tiles merge into one tile of double value.','Plan ahead — keep your biggest tile in a corner.'],example:'Strategy example: build a descending chain along the bottom row (512, 256, 128, 64) and only slide left, right and down. Avoid the up key unless forced; one careless upward slide scatters your chain and usually ends the run.',faq:[['How do I win 2048?','Merge tiles until one reaches 2048 — then keep going for 4096 if you dare.'],['Does it work on a phone?','Yes, use the on-screen arrow buttons; no app needed.']],rel:['sudoku','minesweeper','sliding-puzzle','memory-match']},
{slug:'chess',match:'Chess vs AI (basic rules)',name:'Chess vs AI',title:'Play Chess vs AI Online Free | ZEProX',desc:'Play chess against the computer in your browser: you are White, tap a piece then a highlighted square. Free online chess, no login or download.',intro:'A full chess board against a computer opponent, right on this page. You play White; legal moves for the selected piece are highlighted so beginners can learn as they play.',how:['Tap one of your white pieces.','Tap a highlighted square to move there.','The AI replies automatically; capture its king to win.'],example:'Opening example: 1. e4 e5 2. Nf3 Nc6 3. Bb5 is the Ruy López, one of the oldest openings in chess. Note this version uses basic rules — no castling, en passant or check detection yet — so protect your king like any other piece.',faq:[['Which side do I play?','White, so you move first. Tap Restart chess for a fresh board.'],['Is it full tournament chess rules?','Basic legal moves only: no castling, en passant or check/checkmate rules in this version.']],rel:['checkers','connect-four','reversi','tic-tac-toe']},
{slug:'checkers',match:'Checkers vs AI',name:'Checkers vs AI',title:'Play Checkers vs AI Online Free | ZEProX',desc:'Play checkers (draughts) against the computer: tap a piece, jump diagonally to capture, and king your pieces on the last row. Free, no download.',intro:'The classic board game of diagonal moves and jumping captures, against an AI opponent. You are the red pieces at the bottom; reach the far row to be crowned king.',how:['Tap one of your red pieces.','Tap a diagonal square to move, or jump over an AI piece to capture it.','Reach the last row to become a king that moves both ways.'],example:'Tactics example: offering a piece the AI must capture can open a double jump on your next turn — sacrificing one checker to take two is the heart of checkers strategy. Always scan for jumps before making a quiet move.',faq:[['How do kings move?','A kinged piece can move and capture diagonally both forwards and backwards.'],['How do I win?','Capture all AI pieces or leave it with no legal move.']],rel:['chess','connect-four','reversi','tic-tac-toe']},
{slug:'connect-four',match:'Connect Four vs AI',name:'Connect Four vs AI',title:'Play Connect Four vs AI Online | ZEProX',desc:'Play Connect Four against the computer: drop red discs into columns and connect four in a row before the AI does. Free browser game, no login.',intro:'Drop your red discs into the seven columns; gravity stacks them from the bottom. First to line up four discs horizontally, vertically or diagonally wins — the AI plays yellow.',how:['Tap a column to drop your red disc.','The AI answers with a yellow disc.','Block its threes while building your own four.'],example:'Strategy example: taking the centre column first gives the most possible lines. The strongest threat is an open three with both ends playable — the AI can block only one end, so the other wins next move.',faq:[['Who goes first?','You do, as red. Tap Restart to play again.'],['Can the game draw?','Yes — if the board fills with no four in a row, it is a draw.']],rel:['tic-tac-toe','checkers','chess','reversi']},
{slug:'memory-match',match:'Memory Match',name:'Memory Match',title:'Memory Match Game Online Free | ZEProX',desc:'Flip cards and find all 8 matching emoji pairs in as few moves as possible. Free memory match game for brain training, no download.',intro:'Sixteen face-down cards hide eight emoji pairs. Flip two at a time; matches stay face up, misses flip back — so every reveal is information worth remembering.',how:['Tap a card to flip it.','Tap a second card; if they match, the pair stays open.','Clear all 8 pairs in as few moves as you can.'],example:'Technique example: work row by row and say each emoji\u2019s position silently ("rocket top-right, moon middle-left"). Players who narrate positions typically finish in 14–18 moves; random flipping takes 25 or more.',faq:[['How many pairs are there?','Eight pairs, sixteen cards, reshuffled every restart.'],['What is a good score?','Under 20 moves is sharp; under 15 is excellent.']],rel:['2048','word-scramble','hangman','sliding-puzzle']},
{slug:'word-scramble',match:'Word Scramble',name:'Word Scramble',title:'Word Scramble Game Online Free | ZEProX',desc:'Unscramble the jumbled letters to find the hidden word and build your score. Free word scramble game for vocabulary practice, no login.',intro:'The letters of a common English word are shuffled — your job is to unscramble them. Each correct answer scores a point and deals a fresh word.',how:['Look at the scrambled letters.','Type the word you think it is.','Tap Check; correct answers score and move on.'],example:'Solving example: "T E L P A N" — spot the common ending -ET or -EN, try P-L-A-N-E-T: PLANET. Looking for vowel positions and familiar letter pairs (TH, CH, -ING, -ER) cracks most scrambles faster than pure guessing.',faq:[['Are the words difficult?','They are everyday English words of five to seven letters, good for learners.'],['Does spelling need capitals?','No, answers are checked case-insensitively.']],rel:['hangman','memory-match','2048','sudoku']},
{slug:'sudoku',match:'Sudoku Lite (4×4)',name:'Sudoku Lite 4×4',title:'Sudoku Online Free — Easy 4×4 Puzzle | ZEProX',desc:'A gentle 4×4 Sudoku for beginners: every row, column and box must contain 1–4. Free online Sudoku that works on mobile, no download.',intro:'All the logic of Sudoku in a friendly 4×4 grid. Tap a cell to cycle its number; each row, column and 2×2 box must end up containing 1, 2, 3 and 4 exactly once.',how:['Tap an empty cell to cycle 1 → 2 → 3 → 4.','Check its row, column and box for duplicates.','Fill every cell correctly to solve the puzzle.'],example:'Solving example: if a row already shows 1, 3 and 4, the missing number must be 2 — no guessing needed. Scanning for rows and boxes with three numbers placed is the fastest way to make progress, in 4×4 and full 9×9 Sudoku alike.',faq:[['Is this real Sudoku?','It is a 4×4 "lite" version with the same rules — ideal for learning before 9×9.'],['How do I get a new puzzle?','Tap New puzzle for a fresh grid with different blanks.']],rel:['2048','minesweeper','sliding-puzzle','memory-match']},
{slug:'minesweeper',match:'Minesweeper (6×6, 6 mines)',name:'Minesweeper',title:'Play Minesweeper Online Free | ZEProX',desc:'Classic Minesweeper on a 6×6 board with 6 hidden mines: use the number clues to clear every safe square. Free, no download, mobile friendly.',intro:'Six mines hide under this 6×6 board. Revealing a square shows how many mines touch it — use those numbers to deduce the safe squares and clear the field.',how:['Tap a square to reveal it.','A number tells you how many neighbouring squares hide mines.','Clear all 30 safe squares without tapping a mine.'],example:'Logic example: a "1" in a corner touches only three squares; if two are already revealed safe, the third must be the mine — avoid it and tap elsewhere. Chaining deductions like this, not luck, is how Minesweeper is won.',faq:[['How big is the board?','6×6 with 6 mines — a quick game that still rewards careful logic.'],['What happens if I tap a mine?','The board reveals all mines; tap Restart for a new layout.']],rel:['sudoku','2048','sliding-puzzle','memory-match']},
{slug:'snake',match:'Snake',name:'Snake',title:'Play Snake Game Online Free | ZEProX',desc:'The classic Snake game in your browser: eat the red food to grow longer, avoid walls and your own tail. Free, works on mobile with arrow buttons.',intro:'Guide the snake to the red food; every bite makes it longer and faster to trap yourself. One touch of a wall or your own body ends the game.',how:['Tap Start to begin moving.','Steer with the arrow buttons (or keyboard arrows).','Eat food to grow; do not hit walls or yourself.'],example:'Survival example: hug the edges in a big loop while you are short, and only cut across the middle for food when you have a clear exit. Most Snake deaths come from greedy shortcuts that box the head against the body.',faq:[['How is the score counted?','Your length is your score — every food adds one segment.'],['Can I play on a phone?','Yes, the on-screen arrows steer the snake.']],rel:['breakout','pong','2048','memory-match']},
{slug:'breakout',match:'Breakout',name:'Breakout',title:'Play Breakout Online Free | ZEProX',desc:'Bounce the ball off your paddle to smash all 28 bricks in this classic Breakout arcade game. Free in your browser, mouse or touch controls.',intro:'The arcade classic: a ball, a paddle and four rows of bricks. Keep the ball in play and clear every brick to win; let it slip past your paddle and the game ends.',how:['Tap Start to launch the ball.','Move mouse or finger on the canvas to slide the paddle.','Angle rebounds off the paddle edges to reach stubborn bricks.'],example:'Technique example: hitting the ball with the paddle\u2019s edge sends it off at a sharp angle, perfect for tunnelling behind the brick wall where it rattles around breaking bricks from above — the fastest way to clear a level.',faq:[['How many bricks are there?','28 bricks in four rows; the counter tracks how many remain.'],['Does touch work?','Yes — drag your finger on the canvas to move the paddle.']],rel:['pong','snake','2048','connect-four']},
{slug:'reversi',match:'Reversi vs AI',name:'Reversi vs AI',title:'Play Reversi (Othello) vs AI Online | ZEProX',desc:'Play Reversi against the computer: flank rows of discs to flip them your colour and finish with the most discs. Free browser game, no login.',intro:'Reversi — also called Othello — is a minute to learn and a lifetime to master. Place a disc so it sandwiches a line of AI discs between two of yours, and the whole line flips to your colour.',how:['Tap a highlighted square to place your disc.','Any AI discs trapped between yours flip to your colour.','When the board fills, the player with more discs wins.'],example:'Strategy example: corners can never be flipped, so strong players fight for them and avoid the squares next to an empty corner. A move that flips ten discs early often loses to a quiet move that takes a corner — in Reversi, position beats greed.',faq:[['What if I have no valid move?','Your turn passes automatically until a move opens up.'],['Is Reversi the same as Othello?','Yes — Othello is the trademarked name for the same game.']],rel:['chess','checkers','connect-four','tic-tac-toe']},
{slug:'pong',match:'Pong vs AI',name:'Pong vs AI',title:'Play Pong vs AI Online Free | ZEProX',desc:'The original arcade game: defend your side against the AI paddle and score past it. Free Pong in your browser, mouse and touch friendly.',intro:'Two paddles, one ball, endless rally — the 1972 classic that started video games. Move your paddle to return the ball and slip it past the AI to score.',how:['Tap Start to serve.','Move mouse or finger to slide your paddle.','First to outscore the AI wins the rally count.'],example:'Technique example: striking the ball while your paddle is moving adds angle, sending it toward the far corner. Aiming for the edges forces the AI into long chases it eventually loses.',faq:[['How do I control the paddle?','Mouse movement or touch drag on the game canvas.'],['Does the ball speed up?','Rallies quicken as they go on, so reactions matter more each return.']],rel:['breakout','snake','connect-four','2048']},
{slug:'sliding-puzzle',match:'Sliding Puzzle',name:'Sliding Puzzle',title:'Sliding Puzzle Game Online Free | ZEProX',desc:'Slide the numbered tiles into order using the empty space. Free sliding puzzle (15-puzzle style) in your browser, no download needed.',intro:'Tiles are shuffled with one empty space; slide a neighbouring tile into the gap to reorder them. Restore the numbers to their correct sequence in as few moves as you can.',how:['Tap a tile next to the empty space to slide it.','Solve the top rows first, then the left column.','Leave the last 2×2 block for the final rotation.'],example:'Solving example: place 1, 2, 3 across the top before touching the rest, then solve down the left side. Trying to fix one tile at a time randomly scrambles solved rows — layer-by-layer is the reliable method for every sliding puzzle size.',faq:[['Is every shuffle solvable?','Yes — shuffles are generated by sliding from the solved state, so a solution always exists.'],['What is this game also called?','The 15-puzzle (on a 4×4 board) — a classic since the 1880s.']],rel:['2048','sudoku','minesweeper','memory-match']},
{slug:'tic-tac-toe',match:'Tic-Tac-Toe vs AI',name:'Tic-Tac-Toe vs AI',title:'Play Tic-Tac-Toe vs AI Online | ZEProX',desc:'Play tic-tac-toe (noughts and crosses) against the computer. Get three in a row to win. Free, instant, works on any phone.',intro:'The oldest pencil-and-paper game, against an AI that blocks your threats. You are X; line up three horizontally, vertically or diagonally before the AI does.',how:['Tap an empty square to place your X.','The AI replies with O.','Create two threats at once — a fork — to force a win.'],example:'Winning example: take opposite corners (top-left, then bottom-right). If the AI answers on an edge, your third corner creates two separate two-in-a-rows — a fork the AI can only block one of. Perfect play from both sides always draws.',faq:[['Can the AI be beaten?','Yes — forks and corner traps catch it, though it blocks direct threats.'],['Who moves first?','You do, as X. Restart for a fresh grid.']],rel:['connect-four','checkers','reversi','chess']},
{slug:'hangman',match:'Hangman',name:'Hangman',title:'Hangman Game Online Free | ZEProX',desc:'Guess the hidden word letter by letter before the drawing is complete. Free hangman word game for vocabulary practice, no login.',intro:'A word is hidden behind blanks; guess letters one at a time. Correct letters fill in everywhere they appear — wrong guesses build the hangman, and too many end the game.',how:['Tap or type a letter to guess it.','Watch the blanks fill where your letter appears.','Solve the word before your wrong guesses run out.'],example:'Strategy example: start with vowels (E, A, O) and common consonants (R, S, T, N, L) — together they cover most English words. A word pattern like _ _ A _ _ E with E and A placed is often "PLANET" or "TRAVEL" territory; use the pattern, not just frequency.',faq:[['What kind of words are used?','Common English words suitable for learners and casual play.'],['How many wrong guesses do I get?','Enough to draw the full figure — roughly six to eight misses.']],rel:['word-scramble','memory-match','2048','sudoku']},
];

const LEARN = [
{slug:'vocabulary-flashcards',match:'Vocabulary Flashcards',name:'Vocabulary Flashcards',title:'English Vocabulary Flashcards Online | ZEProX',desc:'Learn English words with flashcards: see the word, recall the meaning, then check. Free vocabulary practice with instant feedback, no login.',intro:'Flashcards work because recalling a meaning before seeing it strengthens memory far more than re-reading. Each card shows a word; say the meaning in your head, then reveal and check.',how:['Read the word and recall its meaning.','Tap Show meaning to check yourself.','Tap Next for a new card; repeat daily.'],example:'Example session: "serene" (calm and peaceful), "vivid" (bright and clear), "resilient" (able to recover quickly). Ten minutes a day with cards like these builds the descriptive vocabulary that lifts essay and speaking marks.',faq:[['How should I use flashcards effectively?','Always guess before revealing, and revisit cards you missed more often than ones you know.'],['Is it free?','Yes — no account, and your progress counter runs in the session.']],rel:['english-speaking-practice','hindi-vocabulary-quiz','general-knowledge-quiz','typing-practice']},
{slug:'maths-practice',match:'Maths Practice',name:'Maths Practice',title:'Maths Practice Online — Arithmetic Drills | ZEProX',desc:'Practise addition, subtraction and multiplication with instant feedback and a running score. Free maths drills for school students, no login.',intro:'Quick-fire arithmetic: each question mixes addition, subtraction or multiplication, and your score tracks accuracy as you go. Short daily drills build the speed that exam papers reward.',how:['Read the question, e.g. 37 × 6.','Type your answer and tap Check.','Correct answers deal the next question automatically.'],example:'Mental-maths example: 37 × 6 = 30×6 + 7×6 = 180 + 42 = 222. Splitting numbers into tens and units like this is faster and more reliable than column multiplication under time pressure.',faq:[['Which operations are included?','Addition, subtraction and multiplication with two-digit numbers.'],['How is scoring done?','Your correct answers and total attempts are shown after every question.']],rel:['multiplication-tables','typing-practice','science-quiz','general-knowledge-quiz']},
{slug:'typing-practice',match:'Typing Practice',name:'Typing Practice',title:'Typing Practice — Speed Test Online | ZEProX',desc:'Type the sentence exactly and get your words-per-minute speed instantly. Free typing practice to build keyboard speed and accuracy.',intro:'See a sentence, type it exactly, and get your speed in words per minute. Regular short practice is how touch-typists reach 40+ wpm without looking at the keys.',how:['Read the sentence shown.','Type it exactly, then press Enter.','Check your words-per-minute and try the next sentence.'],example:'Benchmark example: beginners type 15–25 wpm, office-ready speed is about 40 wpm, and professional typists exceed 70 wpm. Accuracy first — speed follows naturally once your fingers know the home row (ASDF JKL;).',faq:[['How is wpm calculated?','Words in the sentence divided by the minutes you took, measured from when the sentence appeared.'],['Does accuracy matter?','Yes — the result tells you whether the sentence was perfect, so fix errors as you go.']],rel:['html-css-js-playground','vocabulary-flashcards','maths-practice','english-speaking-practice']},
{slug:'general-knowledge-quiz',match:'General Knowledge Quiz',name:'General Knowledge Quiz',title:'General Knowledge Quiz Online Free | ZEProX',desc:'Test your general knowledge with quick multiple-choice questions on science, geography and the world, with instant answers and score.',intro:'Five quick questions spanning planets, oceans, continents and the human body — the kind of general knowledge that shows up in school quizzes and competitive exams.',how:['Read the question.','Tap one of the three options.','See instantly whether you were right, then move on.'],example:'Sample question: "Which planet is called the Red Planet?" — Mars, coloured by iron-oxide dust. Knowing why an answer is right, not just which, is what makes quiz practice stick for exam day.',faq:[['How many questions are there?','Five per round, with your score shown at the end.'],['Is it suitable for exam preparation?','Yes — topics mirror school GK and the general-awareness sections of Indian competitive exams.']],rel:['geography-quiz','science-quiz','vocabulary-flashcards','hindi-vocabulary-quiz']},
{slug:'geography-quiz',match:'Geography Quiz',name:'Geography Quiz',title:'Geography Quiz — Capitals & Countries | ZEProX',desc:'Quiz yourself on world capitals and countries with instant feedback. Free geography quiz for students and travel lovers, no login.',intro:'Capitals are classic quiz material — and classic traps, like Australia\u2019s capital not being Sydney. Answer five questions and learn the ones that catch everyone out.',how:['Read the capital-city question.','Tap your chosen answer.','Learn from the correct answer shown after each pick.'],example:'Tricky example: "Capital of Australia?" — Canberra, not Sydney or Perth; it was purpose-built as a compromise between Sydney and Melbourne. Canada (Ottawa, not Toronto) and Switzerland (Bern, not Zurich) are similar favourites in exams.',faq:[['What topics are covered?','World capitals, largest countries and famous landforms like the Sahara.'],['How do I improve my score?','Replay and focus on the capitals that surprised you — those are the ones exams love.']],rel:['general-knowledge-quiz','science-quiz','hindi-vocabulary-quiz','vocabulary-flashcards']},
{slug:'english-speaking-practice',match:'English Speaking Practice',name:'English Speaking Practice',title:'English Speaking Practice Online | ZEProX',desc:'Listen to everyday English sentences read aloud, then repeat them to build speaking confidence. Free speaking practice using your device voice.',intro:'Speaking improves by speaking. Hear a natural sentence read aloud by your device, repeat it out loud, and move to the next — small daily reps build fluency and confidence.',how:['Read the sentence on screen.','Tap Listen to hear it spoken.','Repeat it aloud, matching the rhythm, then tap Next.'],example:'Useful example: "Could you please speak a little slower?" — a polite sentence that rescues any conversation when English comes too fast. Practise it until it is automatic, along with greetings and introductions.',faq:[['Do I need a microphone?','No — you listen and repeat aloud; nothing is recorded.'],['Which accent is used?','Your device\u2019s built-in English voice, typically US English.']],rel:['vocabulary-flashcards','hindi-vocabulary-quiz','typing-practice','general-knowledge-quiz']},
{slug:'html-css-js-playground',match:'HTML / CSS / JS Playground (sandboxed)',name:'HTML / CSS / JS Playground',title:'HTML CSS JS Playground Online | ZEProX',desc:'Write HTML, CSS and JavaScript and see the result live in a safe sandboxed preview. Free code playground for beginners, no signup.',intro:'The fastest way to learn web development is to change code and see what happens. Edit the HTML, CSS and JavaScript here and watch the preview update — safely sandboxed from the rest of the page.',how:['Edit the code in the editor boxes.','See the preview update with your changes.','Experiment freely — refreshing resets everything.'],example:'First experiment: change a heading\u2019s text, then give it a colour with CSS like h1 { color: crimson; }, then add a button whose JavaScript shows an alert. Those three layers — structure, style, behaviour — are the whole of front-end development in miniature.',faq:[['Is it safe to run my code here?','Yes — the preview runs in a sandboxed frame, isolated from this page and your data.'],['Do I need to install anything?','No, it runs entirely in your browser, even on a phone.']],rel:['typing-practice','science-quiz','maths-practice','vocabulary-flashcards']},
{slug:'science-quiz',match:'Science Quiz',name:'Science Quiz',title:'Science Quiz Online — Physics, Chem, Bio | ZEProX',desc:'Answer science questions across physics, chemistry and biology with instant feedback. Free science quiz for school students and curious minds.',intro:'From why the sky is blue to what plants eat, this quiz samples the core ideas of school science. Each answer is explained by the correct choice shown immediately.',how:['Read the science question.','Tap the option you believe is correct.','Note the correct answer, then continue to the next.'],example:'Concept example: "Which gas do plants absorb for photosynthesis?" — carbon dioxide. Questions like this test understanding, not memorisation: if you know plants build sugar from CO₂ and water, several related questions answer themselves.',faq:[['Which subjects are covered?','Physics, chemistry and biology basics at school level.'],['Is it good for Olympiad or board revision?','Yes — use it as a quick recall check between study sessions.']],rel:['general-knowledge-quiz','geography-quiz','maths-practice','multiplication-tables']},
{slug:'multiplication-tables',match:'Multiplication Tables',name:'Multiplication Tables Practice',title:'Multiplication Tables Practice Online | ZEProX',desc:'Practise multiplication tables with quick questions and instant checking. Free tables drill to build mental-maths speed for school.',intro:'Fluent multiplication tables make every later topic — fractions, algebra, percentages — faster. Drill them here with quick questions and immediate feedback until answers are automatic.',how:['Read the multiplication question.','Type the product and check it.','Keep going; aim for instant recall, not counting.'],example:'Memory trick example: 9 × 7 = 63, and the digits 6+3=9 — true for every multiple of 9 up to 90. Tricks like this, plus daily two-minute drills, are how tables move from effortful to automatic.',faq:[['Which tables are practised?','The core school tables with mixed order, so you recall rather than recite.'],['How often should I practise?','Two focused minutes daily beats one long weekly session for memorisation.']],rel:['maths-practice','science-quiz','typing-practice','general-knowledge-quiz']},
{slug:'hindi-vocabulary-quiz',match:'Hindi Vocabulary Quiz',name:'Hindi Vocabulary Quiz',title:'Hindi Vocabulary Quiz — Learn Hindi Words | ZEProX',desc:'Learn everyday Hindi words with a friendly multiple-choice quiz and instant feedback. Free Hindi vocabulary practice for beginners.',intro:'Hindi is spoken by over 600 million people; even fifty everyday words unlock greetings, shopping and travel. This quiz teaches common Hindi vocabulary with instant checking.',how:['Read the Hindi word or its meaning.','Tap the correct translation.','Learn from each answer and build your word list.'],example:'Starter example: धन्यवाद (dhanyavaad) means "thank you", पानी (paani) is "water", and दोस्त (dost) is "friend". Words like these cover the first conversations any Hindi learner actually has.',faq:[['Do I need to read Devanagari?','It helps, and seeing the script alongside meanings builds recognition gradually.'],['Is Hindi useful for travel in India?','Very — it is widely understood across north and central India, even where it is not the first language.']],rel:['vocabulary-flashcards','english-speaking-practice','geography-quiz','general-knowledge-quiz']},
];

/* ---------- registration ---------- */

const HUBS = [
  { key: 'tools', path: '/tools/', label: 'All free tools', cta: 'Browse all free tools', items: TOOLS },
  { key: 'games', path: '/games/', label: 'All free games', cta: 'Browse all free games', items: GAMES },
  { key: 'learn', path: '/learn/', label: 'All learning activities', cta: 'Browse all learning activities', items: LEARN },
];

function register(seoAdd, SEO_PAGES) {
  const report = { added: [], skipped: [] };
  for (const hub of HUBS) {
    const hubPage = SEO_PAGES[hub.path];
    if (!hubPage || !hubPage.extra) {
      report.skipped.push(hub.path + ' (hub missing)');
      continue;
    }
    const cards = parseCards(hubPage.extra);
    const scripts = parseScripts(hubPage.extra);
    for (const item of hub.items) {
      const path = hub.path + item.slug + '/';
      if (SEO_PAGES[path]) { report.skipped.push(path + ' (already exists)'); continue; }
      const card = item.match.startsWith('#')
        ? cards.find((c) => c.id === item.match.slice(1))
        : cards.filter((c) => normTitle(c.title) === normTitle(item.match))
            .sort((a, b) => (a.kind === 'u-card' ? 0 : 1) - (b.kind === 'u-card' ? 0 : 1))[0];
      if (!card) { report.skipped.push(path + ' (card not found: ' + item.match + ')'); continue; }
      const ext = extractJs(card, scripts);
      if (!ext.js || ext.missingHandlers.length) {
        report.skipped.push(path + ' (JS extraction incomplete, missing: ' + ext.missingHandlers.join(',') + ')');
        continue;
      }
      // Point the favourite star at this flagship page, not the hub anchor.
      const cardHtml = card.html.replace(/data-href="[^"]*"/g, 'data-href="' + path + '"');
      // Wave3 Task3 depth: structured lesson/SRS (learn) and
      // levels/difficulty/save/sound (5 games); '' for everything else.
      const depth = require('./flagship-depth').extraFor(hub.key, item);
      const extra = CSS + '<div class="u-grid fx-grid">' + cardHtml + '</div>'
        + '<p><small>Same working ' + (hub.key === 'games' ? 'game' : hub.key === 'learn' ? 'activity' : 'tool')
        + ' as on the <a href="' + hub.path + '">' + hub.label.toLowerCase() + '</a> hub — this page just gives it room to breathe, with instructions and examples.</small></p>'
        + '<script>\n' + ext.js + '\n</script>' + depth;
      seoAdd(path, {
        title: item.title,
        desc: item.desc,
        h1: item.name,
        crumb: item.name,
        intro: [item.intro],
        how: item.how,
        fh: 'Example',
        fp: [item.example, 'Free to use, no login or download, and it runs on your device — your inputs are not uploaded. Works on mobile and desktop browsers.'],
        faq: item.faq,
        rel: item.rel.map((s) => hub.key + '/' + s).concat([hub.key]),
        cta: hub.cta,
        ctaHref: hub.path,
        extra,
      }, item.name);
      report.added.push(path);
    }
  }
  if (report.skipped.length) console.error('flagship skipped:', report.skipped.join(' | '));
  console.log('flagship pages registered:', report.added.length);
  return report;
}

module.exports = { register, HUBS, TOOLS, GAMES, LEARN, _parseCards: parseCards, _parseScripts: parseScripts, _extractJs: extractJs, _splitStatements: splitStatements };
