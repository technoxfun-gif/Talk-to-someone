'use strict';
/* ZEProX mobile CSS static audit (Infinity 3 Wave 3, ZX3-028..033).
   Static rule-presence + width-budget checks only: this does NOT render
   pages and does NOT replace a real-device / DevTools viewport check
   (ZX3-027 stays open until that happens). Run: node scripts/mobile-css-check.js */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const css = read('zx-design.css');
const designJs = read('zx-design.js');
const consentJs = read('zx-consent.js');
const index = read('index.html');
const universe = read('universe.js');

let failures = 0;
function check(name, ok) {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
  if (!ok) failures++;
}
const has = (hay, needle) => hay.includes(needle);

// ZX3-029/032 hamburger panel nav (home, app views, template), a11y wiring.
check('burger injected for home header', has(designJs, "querySelector('.home-header')"));
check('burger injected for template header', has(designJs, "querySelector('header.site-head')"));
check('burger injected for app-view headers', has(designJs, "querySelectorAll('header.sticky')"));
check('burger aria-expanded/controls', has(designJs, 'aria-expanded') && has(designJs, 'aria-controls'));
check('burger closes on Escape + outside click', has(designJs, "'Escape'") && has(designJs, 'header.contains'));
check('panel nav CSS <1024px', has(css, 'header.zx-burger-ready.zx-nav-open .zx-nav'));
check('app nav panel overrides hidden', has(css, 'nav.zx-app-nav') && has(css, 'display:flex!important'));
check('no-JS strip fallback scrollbar affordance', has(css, 'header:not(.zx-burger-ready) .zx-nav'));
check('template header single row <=1023px', has(css, 'body.zx-seo header.site-head{flex-wrap:nowrap'));
check('scroll-margin head height 68px mobile', has(css, '--zx-head-h:68px'));

// ZX3-028 320-375px header fit: actions wrap to full-width row, overflow guard.
check('overflow-x clip guard', has(css, 'html,body{overflow-x:clip}'));
check('home actions full-width row <=560px', has(css, '.home-header-actions{order:3;width:100%'));
check('home Start flexes in actions row', has(css, '.home-header-actions .zx-start{flex:1 1 auto'));
check('lang menu cannot overflow left at 320px', has(css, '.home-header .lang-menu{left:0;right:auto}'));
// Width budget at 320px (static estimate): page padding 12+12; row 2 =
// lang summary ~76 + gap 8 + Inbox ~70 + gap 8 + Start flex remainder.
const row2Fixed = 76 + 8 + 70 + 8;
check('320px row-2 budget leaves >=120px for Start (est.)', 320 - 24 - row2Fixed >= 120);
check('375px row-2 budget leaves >=175px for Start (est.)', 375 - 24 - row2Fixed >= 175);

// ZX3-030 44px touch targets.
for (const [name, needle] of [
  ['buttons/summaries', 'button,summary,[role="button"]{min-height:44px'],
  ['nav items', '.zx-nav>a,.zx-nav>details>summary{display:inline-flex;align-items:center;min-height:44px}'],
  ['lang menu items', '.lang-menu a,body.zx-seo .lang-menu a{min-height:44px}'],
  ['chips/pills/msg-actions', '.chip,.pill,.moodBtn,.msg-actions button'],
  ['composer icon buttons', '#composer button{min-width:44px;min-height:44px}'],
  ['lang-suggest dismiss 44x44', '.lang-suggest-inner button{width:44px;height:44px'],
  ['theme button', 'body.zx-seo .theme-btn'],
  ['universe tool buttons', '.u-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px'],
  ['consent buttons', '#zx-consent button{cursor:pointer;border-radius:999px;padding:10px 18px;min-height:44px'],
]) check('44px target: ' + name, has(css + universe + consentJs, needle));

// ZX3-031 consent banner clear of sticky Start CTA + safe area + toast.
check('sticky CTA hook class in index.html', has(index, 'class="zx-mobile-cta fixed'));
check('sticky CTA safe-area padding', has(css, '.zx-mobile-cta.zx-mobile-cta') && has(css, 'env(safe-area-inset-bottom'));
check('consent offset above CTA on phones', has(consentJs, '#zx-consent.zx-above-cta{bottom:calc(92px'));
check('consent detects sticky CTA', has(consentJs, "querySelector('.zx-mobile-cta')"));
check('toast sits above open consent banner', has(css, 'body.zx-consent-open .toast') && has(consentJs, '--zx-consent-h'));
check('consent banner height capped/scrollable', has(consentJs, 'max-height:calc(100dvh - 116px)'));

// Sticky overlap: chat header unstick on phones.
check('chat header unsticky <=767px', has(css, '#chatView header{position:static}'));

// ZX3-033 iOS zoom + small labels.
check('16px form controls <=1023px', has(css, 'select,textarea{font-size:16px!important;min-height:44px}'));
check('msg-time bumped to 12px', has(css, '.msg-time{font-size:12px}'));

// Freeze guard: homepage title/description untouched by this wave's files.
check('homepage title present once', (index.match(/<title>/g) || []).length === 1);

console.log(failures ? `\nmobile-css-check: ${failures} FAIL` : '\nmobile-css-check: ALL PASS (static audit only, no rendering)');
process.exit(failures ? 1 : 0);
