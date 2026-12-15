/* ZEProX localization coverage audit (Infinity 3.0 Wave 3).
 * Run: node scripts/i18n-audit.js [--md]
 * Percentages are computed from actual strings in code against the fixed
 * core-slot denominators below — NOT a census of every string on the site
 * (2,900 tools / 1,550 games etc. card/body content is English;
 * tools/games/learn/ai = 0% BODY for every non-English language.
 * Hub chrome — search/status/notes/load-more — is localized for the
 * top 10 and reported separately as hubChrome, never folded into body %).
 * A dictionary value identical to English (loanword/cognate) counts as
 * UNtranslated. Modules overlap (e.g. adultsOnly counts in home + safety). */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8') +
  (fs.existsSync(path.join(root, 'zx-app.js')) ? fs.readFileSync(path.join(root, 'zx-app.js'), 'utf8') : '');
const appJs = fs.readFileSync(path.join(root, 'zx-app.js'), 'utf8');
const i18n = require('../zx-i18n');

/* 60 languages from the seoPage LANGS switcher list. */
const langsLine = server.split('\n').find(l => l.includes('const LANGS='));
const LANGS = [...langsLine.matchAll(/\['([a-z]{2,3})','(\/[^']*)','([^']*)'/g)]
  .map(m => { let name = m[3]; try { name = JSON.parse('"' + name + '"'); } catch (e) {} return { code: m[1], path: m[2], name }; });

/* Landing registrations: primary seoAdd lang: + wave4/8/9Lang calls. */
const landing = new Set();
for (const m of server.matchAll(/lang: ?'([a-z]{2,3})', ?alt: ?SEO_LANG_ALT/g)) landing.add(m[1]);
for (const m of server.matchAll(/wave\d+Lang\('\/[^']*','([a-z]{2,3})'/g)) landing.add(m[1]);

/* NAVL group labels (7). "Tools" in de/nl is the native word, counted via
   presence of a full non-English row rather than string inequality. */
const navLine = server.split('\n').find(l => l.includes('const NAVL='));
const NAVL = {};
for (const m of navLine.matchAll(/(\w+):\[([^\]]*)\]/g)) {
  NAVL[m[1]] = [...m[2].matchAll(/'([^']*)'/g)].map(x => x[1]);
}
const navFull = c => NAVL[c] && NAVL[c].filter((v, i) => v !== NAVL.en[i]).length >= 6;

/* Existing 10-key chat dictionary in zx-app.js (zx-chat-l10n, extracted from index.html). */
const chatDict = new Set([...appJs.matchAll(/^([a-z]{2,3}):\{start:/gm)].map(m => m[1]));

/* Footer link labels in the SEO template (English for every language). */
/* Footer is now a central-dictionary key map in seoPage (15 keys + AI). */
const footerLinks = (server.match(/'\/(?:anonymous-chat|random-chat|chat-without-login|discover|world|communities|games|tools|learn|safety|privacy|terms|contact|about|blog)\/','\w+'/g) || []).length + 1;

const CHROME = ['skip', 'brandHome', 'primaryNav', 'chooseLanguage', 'language',
  'themeToggle', 'home', 'howItWorks', 'faq', 'relatedPages', 'explore',
  'freeAnonymousChat', 'privacyChoices', 'adultsOnly', 'internationalChat',
  'communityGuidelines'];
const SUBMENU = ['randomChat', 'groupRooms', 'aiFriend', 'safety', 'discover',
  'worldExplorer', 'communities', 'daily', 'search', 'planner'];
const CHAT_KEYS = ['searching', 'searchingNew', 'searchingFilters', 'waitingOnline',
  'connected', 'connectedShared', 'aiFallback', 'partnerLeft', 'blockedFinding',
  'reportedBlocked', 'whyReport', 'reasonSpam', 'reasonAbuse', 'reasonFake',
  'reasonUnsafe', 'reasonOther', 'notConnected', 'writeFirst', 'createNameFirst',
  'connectFirst', 'couldNotConnect', 'joinedRoom', 'firstHere', 'roomPlaceholder',
  'leaveRoom', 'personHere', 'peopleHere', 'videoWants', 'acceptVideo',
  'videoEnded', 'calling', 'videoConnected', 'aiConnected', 'confessionsDisabled'];
const SAFETY_DICT = ['whyReport', 'reasonSpam', 'reasonAbuse', 'reasonFake',
  'reasonUnsafe', 'reasonOther', 'adultsOnly', 'neverSharePersonal',
  'messagesNotStored', 'useBlockReport', 'confessionsDisabled'];
const CONSENT_KEYS = ['privacyTitle', 'privacyBody', 'acceptAll', 'rejectAll',
  'customize', 'saveChoices', 'privacyPolicy', 'privacyChoices'];
const CONSENT_LOCAL = { hi: 6, ur: 6, ar: 6, my: 6 }; // pre-wave zx-consent.js (privacy/settings were English)
const FOOTER_KEYS = ['freeAnonymousChat','randomChat','chatWithoutLogin','discover',
  'worldExplorer','communities','games','tools','learn','safety','privacy',
  'terms','contact','about','blog']; // + 'AI' label = 16 footer links
const CONTROL_KEYS = ['startRandomChat','next','stop','block','report','send','messagePlaceholder'];
const SETTINGS_KEYS = ['privacyTitle','privacyBody','acceptAll','rejectAll','customize',
  'saveChoices','privacyPolicy','privacyChoices','settings','theme','themeToggle',
  'autoTranslate','language','chooseLanguage'];
const ERROR_KEYS = ['errCameraDenied','errMicDenied','errImageTooLarge',
  'errTranslationFailed','linkCopied','errEnterRoomName','errJoinRoomFirst',
  'errVoiceUnsupported','errVideoUnsupported','pageNotFound','pageNotFoundBody'];

const HUB_KEYS = Object.keys(i18n.STR.en).filter(k => k.startsWith('hub'));
const translated = (code, keys) => keys.filter(k =>
  i18n.STR[code] && i18n.STR[code][k] && i18n.STR[code][k] !== i18n.STR.en[k]).length;

/* Denominators (core slots):
   home  = 18 landing (title,desc,h1,crumb,cta,intro x2,how x3,fh,fp x2,faq x6)
           + 16 chrome + footer links + 4 related-page labels
   nav   = 7 group labels + 10 submenu labels
   chat  = 10 existing control keys + 34 dictionary system keys + 7 unwired
           categories (icebreaker, gifts, friend requests, voice rooms,
           in-chat games, auto-translate, reconnect/typing/room-list labels)
   safety= block+report (2) + 11 dictionary safety keys + landing safety
           paragraph (1) + consent (8) + /safety/ page title+body (2) = 24
   tools/games/learn/ai = localized module routes (none exist) -> 0% */
const DEN = {
  home: 18 + CHROME.length + footerLinks + 4,
  nav: 17,
  chat: 10 + CHAT_KEYS.length + CONTROL_KEYS.length + 7,
  tools: 1, games: 1, learn: 1, ai: 1,
  safety: 24
};
function coverage(code) {
  if (code === 'en') return { home: 100, nav: 100, chat: 100, tools: 100, games: 100, learn: 100, ai: 100, safety: 100, footer: 100, settings: 100, errors: 100, hubChrome: 100 };
  const home = (landing.has(code) ? 18 : 0) + translated(code, CHROME) +
    Math.min(footerLinks, translated(code, FOOTER_KEYS) + (i18n.STR[code] ? 1 : 0));
  const nav = (navFull(code) ? 7 : (NAVL[code] ? 1 : 0)) + translated(code, SUBMENU);
  const chat = (chatDict.has(code) ? 10 : 0) + translated(code, CHAT_KEYS) +
    translated(code, CONTROL_KEYS);
  const consent = i18n.STR[code] ? translated(code, CONSENT_KEYS) : (CONSENT_LOCAL[code] || 0);
  const safety = (chatDict.has(code) ? 2 : 0) + translated(code, SAFETY_DICT) +
    (landing.has(code) ? 1 : 0) + consent;
  const pct = (n, d) => Math.round(100 * n / d);
  return {
    home: pct(home, DEN.home), nav: pct(nav, DEN.nav), chat: pct(chat, DEN.chat),
    tools: 0, games: 0, learn: 0, ai: 0, safety: pct(safety, DEN.safety),
    footer: pct(Math.min(16, translated(code, FOOTER_KEYS) + (i18n.STR[code] ? 1 : 0)), 16),
    settings: pct(translated(code, SETTINGS_KEYS), SETTINGS_KEYS.length),
    errors: pct(translated(code, ERROR_KEYS), ERROR_KEYS.length),
    hubChrome: pct(translated(code, HUB_KEYS), HUB_KEYS.length),
    _raw: { home, nav, chat, safety, consent, hubChrome: translated(code, HUB_KEYS), hubKeys: HUB_KEYS.length }
  };
}
const rows = LANGS.map(l => ({ ...l, ...coverage(l.code) }));
if (process.argv.includes('--md')) {
  console.log('| Code | Language | Path | Home | Nav | Chat | Tools | Games | Learn | AI | Safety | Footer | Settings | Errors | Avg |');
  console.log('|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const r of rows) {
    const avg = Math.round((r.home + r.nav + r.chat + r.tools + r.games + r.learn + r.ai + r.safety) / 8);
    console.log(`| ${r.code} | ${r.name} | ${r.path} | ${r.home}% | ${r.nav}% | ${r.chat}% | ${r.tools}% | ${r.games}% | ${r.learn}% | ${r.ai}% | ${r.safety}% | ${r.footer}% | ${r.settings}% | ${r.errors}% | ${avg}% |`);
  }
} else {
  console.log(JSON.stringify({
    languages: LANGS.length, landings: landing.size, chatDict: chatDict.size,
    footerLinks, denominators: DEN, rows
  }, null, 2));
}
