/* ZEProX i18n dictionary tests (Infinity 3.0 Wave 3). Run: npm run test:i18n
   Guards: top-10 + en key parity, non-empty strings, placeholder parity,
   English fallback, RTL set, and that server/index/consent actually wire
   the central dictionary (no dead dictionary). */
'use strict';
const fs = require('fs');
const path = require('path');
const i18n = require('../zx-i18n');
const root = path.join(__dirname, '..');
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures++;
}
const enKeys = Object.keys(i18n.STR.en).sort();
check('english master has keys', enKeys.length >= 60, enKeys.length + ' keys');
for (const lang of i18n.TOP10) {
  const keys = Object.keys(i18n.STR[lang] || {}).sort();
  check(lang + ' key parity', JSON.stringify(keys) === JSON.stringify(enKeys),
    keys.length + '/' + enKeys.length);
  const empty = enKeys.filter(k => !String(i18n.STR[lang][k] || '').trim());
  check(lang + ' no empty strings', empty.length === 0, empty.join(','));
  const ph = enKeys.filter(k => {
    const a = (i18n.STR.en[k].match(/\{\w+\}/g) || []).sort().join(',');
    const b = (i18n.STR[lang][k].match(/\{\w+\}/g) || []).sort().join(',');
    return a !== b;
  });
  check(lang + ' placeholder parity', ph.length === 0, ph.join(','));
  const identical = enKeys.filter(k => i18n.STR[lang][k] === i18n.STR.en[k]);
  console.log('INFO ' + lang + ' identical-to-English (loanwords/cognates, counted untranslated in audit): ' +
    identical.length + (identical.length ? ' [' + identical.join(', ') + ']' : ''));
}
check('fallback unknown lang -> English', i18n.t('xx', 'home') === i18n.STR.en.home);
check('fallback unknown key -> key', i18n.t('hi', 'noSuchKey') === 'noSuchKey');
check('placeholder interpolation', i18n.t('es', 'connected', { name: 'Ana' }).includes('Ana'));
check('missing var keeps placeholder', i18n.t('es', 'connected', {}).includes('{name}'));
check('RTL ur/ar/ps', i18n.dir('ur') === 'rtl' && i18n.dir('ar') === 'rtl' && i18n.dir('ps') === 'rtl');
check('LTR hi/es/ku (Latin Kurmanji)', i18n.dir('hi') === 'ltr' && i18n.dir('es') === 'ltr' && i18n.dir('ku') === 'ltr');
check('ur/ar 18+ bidi-isolated',
  i18n.STR.ur.adultsOnly.includes('⁦18+⁩') && i18n.STR.ar.adultsOnly.includes('⁦18+⁩'));
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8') +
  (fs.existsSync(path.join(root, 'zx-app.js')) ? fs.readFileSync(path.join(root, 'zx-app.js'), 'utf8') : '');
const consent = fs.readFileSync(path.join(root, 'zx-consent.js'), 'utf8');
check('server requires dictionary', server.includes("require('./zx-i18n')"));
check('server serves /zx-i18n.js', server.includes("'/zx-i18n.js': ['zx-i18n.js'"));
check('seo template loads dictionary before consent',
  server.indexOf('<script src="/zx-i18n.js') > 0 && server.indexOf('<script src="/zx-i18n.js') < server.indexOf('<script src="/zx-consent.js'));
check('index loads dictionary before consent',
  index.indexOf('<script src="/zx-i18n.js') > 0 && index.indexOf('<script src="/zx-i18n.js') < index.indexOf('<script src="/zx-consent.js'));
check('KB pack trimmed i18n handler', server.includes('trimmedI18n') && server.includes('tts-lang'));
const appJs = fs.readFileSync(path.join(root, 'zx-app.js'), 'utf8');
check('index loads app script', /zx-app\.js\?v=[0-9a-f]+/.test(index));
check('app chat system messages wired', (appJs.match(/zxT\(/g) || []).length >= 20,
  (appJs.match(/zxT\(/g) || []).length + ' zxT sites');
check('consent merges central strings', consent.includes('window.ZXI18N'));
check('homepage title untouched marker', index.includes('<title>'));
/* Persistence: resolution + link decoration (pure functions). */
const R = (env) => i18n.resolveLang(env).lang;
check('persist ?lang wins over stored', R({ search: '?lang=ur', pathname: '/tools/', stored: 'hi', htmlLang: 'en' }) === 'ur');
check('persist landing path wins', R({ search: '', pathname: '/hi/', stored: 'es', htmlLang: 'hi' }) === 'hi');
check('persist stored on tools/games', R({ search: '', pathname: '/tools/', stored: 'hi', htmlLang: 'en' }) === 'hi' &&
  R({ search: '', pathname: '/games/', stored: 'ar', htmlLang: 'en' }) === 'ar');
check('persist bare homepage stays English (SEO freeze)', R({ search: '', pathname: '/', stored: 'hi', htmlLang: 'en' }) === 'en');
check('persist /my/ is not Burmese', R({ search: '', pathname: '/my/', stored: null, htmlLang: 'en' }) === 'en');
check('persist /lang/my/ is Burmese', R({ search: '', pathname: '/lang/my/', stored: null, htmlLang: 'en' }) === 'my');
check('decorate tools/games/home', i18n.decorateHref('/tools/', 'hi') === '/tools/?lang=hi' &&
  i18n.decorateHref('/games/?full=1#top', 'ar') === '/games/?full=1&lang=ar#top' &&
  i18n.decorateHref('/?start=1', 'ur') === '/?start=1&lang=ur');
check('decorate skips landing/api/assets/external/en',
  i18n.decorateHref('/hi/', 'ur') === '/hi/' && i18n.decorateHref('/api/x', 'hi') === '/api/x' &&
  i18n.decorateHref('/zx-i18n.js', 'hi') === '/zx-i18n.js' &&
  i18n.decorateHref('https://example.com/', 'hi') === 'https://example.com/' &&
  i18n.decorateHref('/tools/', 'en') === '/tools/');
check('decorate /my/ and /ai/ get lang', i18n.decorateHref('/my/', 'hi') === '/my/?lang=hi' &&
  i18n.decorateHref('/ai/', 'hi') === '/ai/?lang=hi');
/* New chrome groups wired, not just present in dictionary. */
const design = fs.readFileSync(path.join(root, 'zx-design.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'zx-design.css'), 'utf8');
check('server chrome tagged data-zx-i18n', (server.match(/data-zx-i18n/g) || []).length >= 25,
  (server.match(/data-zx-i18n/g) || []).length + ' tags');
check('footer from central dictionary', server.includes("'/chat-without-login/','chatWithoutLogin'") &&
  !server.includes("hi:'मुफ़्त गुमनाम चैट',ur:"));
check('404 tagged + loads dictionary', server.includes('data-zx-i18n="pageNotFound"'));
check('index chat controls tagged', ['next', 'stop', 'block', 'report', 'send'].every(k =>
  index.includes('data-zx-i18n="' + k + '"')));
check('index errors wired to dictionary', (index.match(/ZXI18N\.tt\('err/g) || []).length >= 8,
  (index.match(/ZXI18N\.tt\('err/g) || []).length + ' error sites');
check('burger/lang-search translated', design.includes("tt('openMenu')") && design.includes("tt('searchLanguage')"));
check('RTL css block present', css.includes('[dir="rtl"]'));
check('persistence engine in dictionary file',
  fs.readFileSync(path.join(root, 'zx-i18n.js'), 'utf8').includes('initPersistence'));
check('hub section/batch headings wired', ['hubFh','hubBatchTools','hubBatchGames','hubBatchAssistants','hubBatchCommunities','hubBatchLearn','hubHonestLabelCard','hubTopicDirectory','hubOneUniverse'].every(k => server.includes(k)));
check('assistants breadcrumb localized (no exclusion)', !server.includes("hubKey!=='Assistants'") && i18n.STR.hi.assistants !== i18n.STR.en.assistants);
check('residual hub headings + footer adults tagged', ['hubFindPeople','hubLearnCoding','hubLearnPhrasebook','hubLearnMore','hubLearnSmallDaily'].every(k => server.includes('data-zx-i18n="'+k+'"') && i18n.STR.hi[k] !== i18n.STR.en[k]) && server.includes('<p data-zx-i18n="adultsOnly">'));
check('hub how/fp/faq tagged + translated top-10', ['Tools','Games','Learn','Assistants','Communities'].every(h =>
  ['hubHow'+h+'1','hubFp'+h,'hubFaq'+h+'Q1','hubFaq'+h+'A3'].every(k => i18n.STR.hi[k] && i18n.STR.hi[k] !== i18n.STR.en[k])) &&
  server.includes("'hubHow'+hubKey") && server.includes("'hubFp'+hubKey") && server.includes("'hubFaq'+hubKey"));
check('hub related labels tagged + translated top-10', ['aiHub','safetyCenter','relRandomChat','relGroupChat'].every(k =>
  i18n.STR.en[k] && i18n.TOP10.every(l => i18n.STR[l][k] && i18n.STR[l][k] !== i18n.STR.en[k])) &&
  server.includes('REL_I18N') && server.includes("safety:'safetyCenter'"));
check('hub doc title/desc tagged + translated top-10', ['Tools','Games','Learn','Assistants','Communities'].every(h =>
  ['hubTitle'+h,'hubDesc'+h].every(k => i18n.STR.en[k] && i18n.TOP10.every(l => i18n.STR[l][k] && i18n.STR[l][k] !== i18n.STR.en[k])) &&
  i18n.STR.ur['hubDesc'+h].includes('18+') === i18n.STR.en['hubDesc'+h].includes('18+')) &&
  server.includes('data-zx-doc-title') && server.includes('data-zx-doc-desc') &&
  fs.readFileSync(path.join(root, 'zx-i18n.js'), 'utf8').includes('document.title = v'));
check('games/communities all-pages child labels tagged + translated top-10', (()=>{const ks=Object.keys(i18n.STR.en).filter(k=>k.startsWith('childGames')||k.startsWith('childComm'));return ks.length===65&&ks.every(k=>i18n.TOP10.every(l=>i18n.STR[l][k]))&&['childGamesChess','childGamesMemoryMatch','childCommCricket','childCommFootball'].every(k=>i18n.TOP10.every(l=>i18n.STR[l][k]!==i18n.STR.en[k]))&&server.includes("'/games/chess/':'childGamesChess'")&&server.includes("'/communities/sneakers-streetwear/':'childCommSneakersStreetwear'");})());
check('tools/learn all-pages child labels tagged + translated top-10', (()=>{const ks=Object.keys(i18n.STR.en).filter(k=>k.startsWith('childTools')||k.startsWith('childLearn'));return ks.length===51&&ks.every(k=>i18n.TOP10.every(l=>i18n.STR[l][k]))&&['childToolsCalculator','childToolsWorldClock','childLearnMathsPractice','childLearnGeographyQuiz'].every(k=>i18n.TOP10.every(l=>i18n.STR[l][k]!==i18n.STR.en[k]))&&server.includes('CHILD_I18N')&&server.includes("'/tools/calculator/':'childToolsCalculator'")&&server.includes("'/learn/algebra-practice/':'childLearnAlgebraPractice'");})());
check('hero adults-only note tagged', (server.match(/zx-hero-note" data-zx-i18n="adultsOnly/g) || []).length === 3);
check('RTL chrome alignment wired (ur/ar only, English body stays LTR)', (() => {
  const dict = fs.readFileSync(path.join(root, 'zx-i18n.js'), 'utf8');
  return dict.includes("main.setAttribute('data-zx-rtl-chrome', '1')") &&
    dict.includes('TOP10.indexOf(lang) !== -1') &&
    dict.includes("main.setAttribute('dir', 'ltr')") &&
    css.includes('main[data-zx-rtl-chrome="1"]') &&
    css.includes('li:has(>a[data-zx-i18n])') &&
    css.includes('direction:rtl;text-align:right');
})());
check('RTL hero chrome placement (chips/crumb/CTA row flip, body untouched)', (() => {
  return css.includes('main[data-zx-rtl-chrome="1"] .zx-crumb{display:flex;width:fit-content;') &&
    css.includes('margin-left:auto;direction:rtl;text-align:right}') &&
    css.includes('main[data-zx-rtl-chrome="1"] .zx-hero{direction:rtl;text-align:right}') &&
    css.includes('main[data-zx-rtl-chrome="1"] .zx-hero .zx-chips{justify-content:flex-start}');
})());
check('core non-hub title/desc + related labels translated top-10, wired all pages', (()=>{const core=['Anonymous','Random','Strangers','NoLogin','Talk','Omegle','India','Hindi','Group','Video','AiFriend','Safety','Telegram','Bored','TextChat','International'].flatMap(x=>['coreTitle'+x,'coreDesc'+x]);const rel=['relAnonymousChat','relStrangers','relNoLogin','relTalk','relOmegle','relIndia','relHindi','relVideoPaused','relAiFriend','relTelegramBot','relBored','relPrivacyPolicy','relMeetNew','relTextChat','relInternational'];return core.length===32&&[...core,...rel].every(k=>i18n.TOP10.every(l=>i18n.STR[l][k]&&i18n.STR[l][k]!==i18n.STR.en[k]))&&core.filter(k=>k.startsWith('coreDesc')&&k!=='coreDescSafety').every(k=>i18n.STR.ur[k].includes('18+')&&i18n.STR.ar[k].includes('18+'))&&server.includes('CORE_DOC')&&server.includes("'anonymous-chat':'relAnonymousChat'")&&!server.includes('const k=hubKey?REL_I18N[r]:null');})());
check('blog index+posts title/desc translated top-10, wired, 18+/paused preserved', (()=>{const blog=['Index','Best','Safely','Starters','HindiGuide','Interest','NoAccount','Etiquette','Privacy','Voice','WhatIs'].flatMap(x=>['blogTitle'+x,'blogDesc'+x]);return blog.length===22&&blog.every(k=>i18n.TOP10.every(l=>i18n.STR[l][k]&&i18n.STR[l][k]!==i18n.STR.en[k]))&&['blogDescIndex','blogDescBest','blogDescNoAccount','blogDescPrivacy','blogDescWhatIs'].every(k=>i18n.STR.ur[k].includes('18+')&&i18n.STR.ar[k].includes('18+'))&&/paused|रुके|رکے|متوقفة|pausad|dijeda|বন্ধ|naka-pause|en pause|pausiert/.test(i18n.STR.en.blogDescVoice)&&server.includes('BLOG_DOC')&&server.includes("'/blog/voice-chat-with-strangers/':'Voice'");})());
check('policy+contact title/desc translated top-10, wired, 18+/paused preserved', (()=>{const pol=['Privacy','Terms','About','Contact','Cookies','Guidelines','Abuse','Copyright','Deletion','Faq','General','Grievance','PrivacyRequest','SafetyReport','Security'].flatMap(x=>['policyTitle'+x,'policyDesc'+x]);return pol.length===30&&pol.every(k=>i18n.TOP10.every(l=>i18n.STR[l][k]&&i18n.STR[l][k]!==i18n.STR.en[k]))&&['policyDescTerms','policyDescContact','policyDescGuidelines','policyDescSafetyReport'].every(k=>i18n.STR.ur[k].includes('18+')&&i18n.STR.ar[k].includes('18+'))&&i18n.STR.en.policyDescAbout.includes('paused for safety')&&server.includes('POLICY_DOC')&&server.includes("'/contact/security/':'Security'");})());
console.log(failures ? ('\n' + failures + ' FAILURE(S)') : '\nALL PASS');
process.exit(failures ? 1 : 0);
