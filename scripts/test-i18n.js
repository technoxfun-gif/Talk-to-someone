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
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const consent = fs.readFileSync(path.join(root, 'zx-consent.js'), 'utf8');
check('server requires dictionary', server.includes("require('./zx-i18n')"));
check('server serves /zx-i18n.js', server.includes("'/zx-i18n.js': ['zx-i18n.js'"));
check('seo template loads dictionary before consent',
  server.indexOf('<script src="/zx-i18n.js"') > 0 && server.indexOf('<script src="/zx-i18n.js"') < server.indexOf('<script src="/zx-consent.js"'));
check('index loads dictionary before consent',
  index.indexOf('<script src="/zx-i18n.js"') > 0 && index.indexOf('<script src="/zx-i18n.js"') < index.indexOf('<script src="/zx-consent.js"'));
check('index chat system messages wired', (index.match(/zxT\(/g) || []).length >= 20,
  (index.match(/zxT\(/g) || []).length + ' zxT sites');
check('consent merges central strings', consent.includes('window.ZXI18N'));
check('homepage title untouched marker', index.includes('<title>'));
console.log(failures ? ('\n' + failures + ' FAILURE(S)') : '\nALL PASS');
process.exit(failures ? 1 : 0);
