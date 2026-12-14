'use strict';
/* Infinity4 honesty gate: disabled surfaces (video/voice/photo/confessions/
 * public rooms) must not be promised as available anywhere on the site.
 * Boots the real server on a scratch port, crawls EVERY sitemap URL,
 * extracts title + meta description + JSON-LD strings + visible text,
 * and fails on sentence-level promise patterns. Honest wording
 * (paused/disabled/coming later/private invite rooms) is exempt, as are
 * questions (their answers are checked as their own sentences) and the
 * short gated app-shell/nav labels listed below (those screens are hidden
 * or state the disablement when opened; prose promises still fail).
 * Also: FAQPage schema must not be emitted on templated world/community
 * pages, and the frozen homepage title/meta must not change. */
const { spawn } = require('child_process');
const PORT = 3221;
const base = 'http://127.0.0.1:' + PORT;
let fails = 0;
function ok(cond, label) { console.log((cond ? 'PASS ' : 'FAIL ') + label); if (!cond) fails++; }
async function get(p) { const r = await fetch(base + p); return { status: r.status, body: await r.text() }; }

/* Short labels for gated screens/nav. Not prose promises; the screens
 * themselves are hidden by safety flags or carry a disabled notice. */
const LABELS = new Set([
  'group rooms', '🚪 group rooms', 'community spaces group rooms',
  '🤫 confessions', 'confessions', 'anonymous confessions',
  '100% anonymous 🤫 anonymous confessions',
  '🎙️ join voice room', '📊 room poll', '🚪 mga group room',
  'p2p video • consent-first cam zero recording',
]);
/* Sentence markers that make a mention honest (unavailable / historical /
 * generic-advice / comparison), so promise patterns skip the sentence. */
const HONEST = /(en pause|pausad|pausiert|dijeda|naka-pause|tạm dừng|duraklat|приостанов|призупинено|на пауза|pauzir|pozastav|wstrzyman|întrerup|szünetel|tauolla|sat på pause|παύση|pristabdyt|dayandırıl|to'xtatilgan|тоқтатылды|imesitishwa|বন্ধ আছে|روکے گئے|متوقفة|一時停止|일시 중지|暂停|หยุดชั่วคราว|நிறுத்த|నిలిపి|બંધ છે|ਰੋਕੇ ਗਏ|थांबव|ನಿಲ್ಲಿಸ|നിർത്തി|रोकिएका|रुकी हैं|रुका है)|\b(paused|disabled|switched off|coming later|not right now|no longer|used to|older pages|never|do not|don't|does not describe|violation|circumvent|feature missing|why can i not|not available|unavailable|when video returns|until voice returns|elsewhere|in general|other sites|some other|usually means|push video|push camera|no camera|not stored|private invite|private room|join by code|invite code|red flag|pressure to)\b/i;

const PROMISES = [
  // public / topic / group rooms presented as joinable now
  [/\b(join|jump into|enter)\b[^.!?]{0,40}\b(public|topic|group|global)\b[^.!?]{0,20}\brooms?\b/i, 'join public/topic/group room'],
  [/\bjoin\b[^.!?]{0,30}\brooms?\b/i, 'join a room (non-private)'],
  [/\bcreate (your own )?(a )?public\b/i, 'create a public room'],
  [/\bpublic rooms?\b/i, 'public rooms mentioned as available'],
  [/\btopic rooms?\b/i, 'topic rooms mentioned as available'],
  [/\bgroup rooms?\b/i, 'group rooms mentioned as available'],
  // video / voice / photo presented as usable now
  [/\b(send|share|record|tap|start|join|try|use|move to|switch to|add)\b[^.!?]{0,40}\b(video|voice messages?|voice rooms?|photos?|images?)\b/i, 'use/send/start video, voice or photo'],
  [/\bstart (video|voice)\b/i, 'start video/voice button'],
  [/\bvideo (only starts|starts only|begins only|is optional)\b/i, 'video starts/optional'],
  [/\bonly starts if both\b/i, 'only starts if both agree'],
  [/\b(video|voice|photo|image)s?\b[^.!?]{0,50}\b(are|is) (available|free|optional)\b/i, 'video/voice/photo available/free/optional'],
  [/\b(peer-to-peer video|video call|voice rooms?|voice chat|video chat)\b[^.!?]{0,40}\b(begins|starts|are free|is free|available)\b/i, 'call/voice/video chat begins or free'],
  [/\bvoice messages?\b/i, 'voice messages mentioned as available'],
  [/\b(photo|image) sharing\b/i, 'photo/image sharing mentioned as available'],
  [/\bconfessions?\b/i, 'confessions mentioned as available'],
];

function sentencesOf(html) {
  const title = (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || '';
  const desc = (html.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || '';
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)].map((m) => {
    try {
      const out = [];
      (function walk(o) {
        if (typeof o === 'string') out.push(o);
        else if (Array.isArray(o)) o.forEach(walk);
        else if (o && typeof o === 'object') Object.values(o).forEach(walk);
      })(JSON.parse(m[1]));
      return out.join('. ');
    } catch (e) { return m[1]; }
  });
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|li|h1|h2|h3|h4|div|section|td|tr|summary|button|a)>/gi, '. ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');
  return [title, desc, ...ld, text].join('. ').split(/(?<=[.!?])\s+/);
}

function promiseHits(html) {
  const hits = [];
  for (const raw of sentencesOf(html)) {
    const s = raw.trim();
    if (s.length < 12) continue;
    if (/\?\.?$/.test(s)) continue; // question; its answer is checked separately
    const norm = s.toLowerCase().replace(/[.\s]+$/, '');
    if (LABELS.has(norm)) continue;
    if (s.split(/\s+/).length <= 3) continue; // nav/card labels, not prose
    if (HONEST.test(s)) continue;
    for (const [re, label] of PROMISES) {
      if (re.test(s)) { hits.push(label + ': ' + s.slice(0, 140)); break; }
    }
  }
  return hits;
}

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 60; i++) {
      try { const r = await fetch(base + '/health'); if (r.ok) break; } catch (e) { /* boot */ }
      await new Promise((r) => setTimeout(r, 500));
    }
    // Legacy exact-string checks on core pages (kept from first honesty run)
    const banned = [
      'optional video, free gender/country filters and group rooms',
      'Matching, filters, group rooms and video are free',
      'video only starts if both people agree',
      'video starts only when both people allow',
      'join any public topic room free',
      'Yes, public or private with an invite code',
      'optional peer-to-peer video call',
      'Yes, only if both agree',
      'Yes, plus create your own',
    ];
    for (const p of ['/omegle-alternative/', '/meet-new-people-online/', '/communities/', '/group-chat/', '/blog/best-anonymous-chat-sites/']) {
      const { status, body } = await get(p);
      ok(status === 200, p + ' 200');
      for (const b of banned) ok(!body.includes(b), p + ' does not promise: ' + b.slice(0, 44));
    }
    const om = await get('/omegle-alternative/');
    ok(/paused for safety|currently disabled/.test(om.body), 'omegle page states paused/disabled honestly');
    const world = await get('/world/india/');
    ok(!world.body.includes('"FAQPage"'), 'world page: no FAQPage schema (templated)');
    ok(world.body.includes('Frequently asked questions') || world.body.includes('data-zx-i18n="faq"'), 'world page: visible FAQ kept');
    const comm = await get('/communities/cricket/');
    ok(!comm.body.includes('"FAQPage"'), 'community page: no FAQPage schema (templated)');
    const core = await get('/anonymous-chat/');
    ok(core.body.includes('"FAQPage"'), 'core page: FAQPage schema kept (substantive)');
    const health = await (await fetch(base + '/health')).json();
    ok(health.safetyFlags.videoDisabled && health.safetyFlags.voiceDisabled &&
       health.safetyFlags.photoDisabled && health.safetyFlags.confessionsDisabled &&
       health.safetyFlags.publicRoomsDisabled, 'health safety flags still disabled');

    // Homepage title/meta freeze (till ~26 Dec 2026): must stay byte-identical
    const home = await get('/');
    ok(home.body.includes('<title>Free Anonymous Chat – Talk to Strangers | Talk-to-someone</title>'),
      'homepage title frozen (unchanged)');
    ok(home.body.includes('<meta name="description" content="Free anonymous chat with strangers: one click, no login, registration, email or phone number. Free gender, country, language and interest filters. 18+." />'),
      'homepage meta description frozen (unchanged)');

    // Full sitemap crawl: no disabled-feature promises anywhere
    const sm = await get('/sitemap.xml');
    const paths = [...sm.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
      try { return new URL(m[1]).pathname; } catch (e) { return m[1]; }
    });
    ok(paths.length > 400, 'sitemap lists ' + paths.length + ' URLs');
    let idx = 0, badPages = 0, badHits = 0, non200 = 0;
    const examples = [];
    async function worker() {
      while (idx < paths.length) {
        const p = paths[idx++];
        const { status, body } = await get(p);
        if (status !== 200) { non200++; examples.push(p + ' HTTP ' + status); continue; }
        const hits = promiseHits(body);
        if (hits.length) {
          badPages++; badHits += hits.length;
          if (examples.length < 25) examples.push(p + ' -> ' + hits[0]);
        }
      }
    }
    await Promise.all(Array.from({ length: 16 }, worker));
    ok(non200 === 0, 'all sitemap URLs return 200 (' + non200 + ' failures)');
    ok(badPages === 0, 'no disabled-feature promises on any sitemap page (' +
      badPages + ' pages, ' + badHits + ' hits)');
    for (const e of examples) console.log('  PROMISE ' + e);
  } finally { srv.kill(); }
  console.log(fails ? fails + ' FAILURES' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
