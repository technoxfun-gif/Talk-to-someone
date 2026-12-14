'use strict';
/* ZEProX homepage static utility CSS (replaces the Tailwind Play CDN).
 *
 * Why: cdn.tailwindcss.com was a render-blocking third-party script that
 * compiled utilities in the browser on every homepage load. The homepage
 * only uses a bounded set of utilities (theme below, formerly the inline
 * tailwind-config in index.html), so we generate exactly those rules into
 * /zx-home.css at build time and serve it cacheable + gzip/brotli.
 *
 * Usage:
 *   node scripts/build-home-css.js          regenerate zx-home.css and
 *                                           refresh ?v=<hash> in index.html
 *                                           (zx-home.css + zx-app.js)
 *   node scripts/build-home-css.js --check  fail if zx-home.css / hashes are
 *                                           stale, a class is unmapped, or
 *                                           the Tailwind CDN reappears
 *
 * A class token that is neither a mapped utility nor a known custom class
 * (defined in index.html inline <style> / zx-design.css) fails the build,
 * so a new utility can never silently ship unstyled. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const hash10 = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);

/* Theme: copied 1:1 from the former inline tailwind-config (index.html). */
const COLORS = {
  'cobalt-stage': '#3D4BFF', 'on-cobalt-stage': '#FFFFFF', 'cobalt-deep': '#2A34B8',
  'coral-hero': '#D9342E', 'on-coral-hero': '#FFFFFF', 'solar-amber': '#F0C419',
  'on-solar-amber': '#14121D', 'mint-accent': '#4CE0B3', 'on-mint-accent': '#14121D',
  'violet-stage': '#2E258E', 'on-violet-stage': '#FFFFFF', 'ink-dark': '#14121D',
  'light-primary': '#3D4BFF', 'light-on-primary': '#FFFFFF', 'light-secondary': '#D9342E',
  'light-on-secondary': '#FFFFFF', 'light-surface': '#3D4BFF',
  'light-surface-container-low': '#3340E8', 'light-surface-container': '#2A34B8',
  'light-on-surface': '#FFFFFF', 'light-on-surface-variant': '#E0E4FF',
  'light-outline': '#7D88FF', 'light-outline-variant': '#5C68FF', 'white': '#FFFFFF',
};
const SPACING = {
  '0': '0px', '0.5': '2px', '1': '4px', '1.5': '6px', '2': '8px', '2.5': '10px',
  '3': '12px', '3.5': '14px', '4': '16px', '5': '20px', '6': '24px', '7': '28px',
  '8': '32px', '9': '36px', '10': '40px', '11': '44px', '12': '48px', '14': '56px',
  '16': '64px', '20': '80px', '24': '96px', '28': '112px', '32': '128px',
  '56': '224px', '64': '256px',
  'gutter-xs': '4px', 'gutter-sm': '8px', 'gutter-md': '16px', 'gutter-lg': '24px',
  'gutter-xl': '32px', 'section': '64px', 'page-margin': '24px',
};
const FONT_FAMILY = {
  display: '"Plus Jakarta Sans","Noto Sans Devanagari","Nirmala UI",system-ui,sans-serif',
  headline: '"Plus Jakarta Sans","Noto Sans Devanagari","Nirmala UI",system-ui,sans-serif',
  title: '"Plus Jakarta Sans","Noto Sans Devanagari","Nirmala UI",system-ui,sans-serif',
  body: '"Plus Jakarta Sans","Noto Sans Devanagari","Nirmala UI",Mangal,system-ui,sans-serif',
  label: '"JetBrains Mono",sans-serif',
};
/* [font-size, line-height, letter-spacing, font-weight] */
const FONT_SIZE = {
  'display-lg': ['64px', '68px', '-1.5px', '800'],
  'display-lg-mobile': ['32px', '36px', '-0.75px', '800'],
  'display-md': ['44px', '50px', '-1px', '700'],
  'display-md-mobile': ['28px', '32px', '-0.5px', '700'],
  'headline-lg': ['32px', '38px', '-0.5px', '700'],
  'headline-md': ['24px', '30px', '-0.25px', '700'],
  'title-md': ['18px', '24px', '0px', '700'],
  'body-lg': ['16px', '24px', '0px', '400'],
  'body-md': ['14px', '20px', '0px', '400'],
  'label-lg': ['14px', '20px', '0.25px', '700'],
  'label-sm': ['12px', '16px', '0.5px', '500'],
  '2xl': ['24px', '32px'], '3xl': ['30px', '36px'], '4xl': ['36px', '40px'],
};
const MAX_W = { md: '448px', lg: '512px', xl: '576px', '3xl': '768px', '4xl': '896px', '5xl': '1024px', '7xl': '1280px' };
const RADIUS = { '': '8px', sm: '4px', md: '12px', lg: '20px', full: '9999px' };

/* Custom classes styled by index.html inline <style> / zx-design.css /
 * zx-consent.js / zx-design.js, plus JS state hooks. Not utilities. */
const CUSTOM = new Set(('animate-float-reverse animate-float-slow arch-grid-lines aurora-orb avatar avatar-dot badge blurred brand card chip eq-bars glass-card glass-card-dark glass-nav glass-pill hero live-dot shimmer-btn zx-bubble zx-bubble-a zx-bubble-b zx-hero-photo zx-hero-shade zx-ico zx-orb-a zx-orb-b zx-orb-c zx-orb-d zx-orb-e zx-orb-f zx-solar zx-typing-pill zx-violet-band ' +
  'confetti-bit dark-section empty end-video err feed-comment feed-comment-form feed-comments feed-post ' +
  'feed-tabs fireflies game-board gift-row grow hint home-header home-header-actions in is-connected ' +
  'is-searching karmaMirror kicker kw lang-menu lang-suggest lang-suggest-inner lang-switch light list-item ' +
  'local mark material-symbols-outlined moodBtn msg msg-actions msg-quote msg-reaction msg-time msgs nav-btn ' +
  'nav-btns nm onlineMirror onlineMirrorSuffix open pill pv radar-beam recording remote reveal ripple ' +
  'ripple-host room search-progress section sender seo-wrap share-grid show sky-section sticker swap sys ' +
  'tdot theme-btn them tilt toast translate-btn translation typing who zx-above-cta zx-app-nav zx-burger ' +
  'zx-burger-label zx-burger-ready zx-chip zx-chips zx-consent-btns zx-consent-open zx-footstrip zx-head ' +
  'zx-head-actions zx-home zx-inbox zx-lang-search zx-menu zx-mobile-cta zx-nav zx-nav-open zx-secondary ' +
  'zx-start').split(' '));

function rgba(hex, alphaPct) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Number(alphaPct) / 100})`;
}
function colorValue(name) {
  const [base, alpha] = name.split('/');
  if (!COLORS[base]) return null;
  return alpha ? rgba(COLORS[base], alpha) : COLORS[base];
}
const spacing = (v) => SPACING[v] || null;

/* Map one utility (variant already stripped) to declarations, or null.
 * Rank orders rules like Tailwind's cascade: layout < spacing < padding
 * (p < px/py < pt/pb) so combined utilities resolve the same way. */
function utility(u) {
  const R = (rank, decl) => ({ rank, decl });
  let m;
  const simple = {
    'absolute': [10, 'position:absolute'], 'relative': [10, 'position:relative'],
    'fixed': [10, 'position:fixed'], 'sticky': [10, 'position:sticky'],
    'block': [30, 'display:block'], 'inline-block': [30, 'display:inline-block'],
    'inline': [30, 'display:inline'], 'flex': [30, 'display:flex'],
    'inline-flex': [30, 'display:inline-flex'], 'grid': [30, 'display:grid'],
    'hidden': [30, 'display:none'],
    'flex-col': [40, 'flex-direction:column'], 'flex-row': [40, 'flex-direction:row'],
    'flex-wrap': [40, 'flex-wrap:wrap'], 'flex-1': [40, 'flex:1 1 0%'],
    'shrink-0': [40, 'flex-shrink:0'], 'self-start': [40, 'align-self:flex-start'],
    'self-end': [40, 'align-self:flex-end'],
    'items-center': [41, 'align-items:center'], 'items-start': [41, 'align-items:flex-start'],
    'items-stretch': [41, 'align-items:stretch'], 'items-end': [41, 'align-items:flex-end'],
    'justify-between': [42, 'justify-content:space-between'],
    'justify-center': [42, 'justify-content:center'], 'justify-end': [42, 'justify-content:flex-end'],
    'overflow-hidden': [50, 'overflow:hidden'], 'overflow-y-auto': [50, 'overflow-y:auto'],
    'object-cover': [50, 'object-fit:cover'], 'aspect-video': [50, 'aspect-ratio:16/9'],
    'pointer-events-none': [50, 'pointer-events:none'], 'select-none': [50, 'user-select:none'],
    'whitespace-nowrap': [60, 'white-space:nowrap'], 'uppercase': [60, 'text-transform:uppercase'],
    'text-center': [60, 'text-align:center'], 'text-left': [60, 'text-align:left'],
    'underline': [60, 'text-decoration-line:underline'],
    'underline-offset-4': [60, 'text-underline-offset:4px'],
    'leading-none': [60, 'line-height:1'], 'tracking-tight': [60, 'letter-spacing:-.025em'],
    'antialiased': [60, '-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale'],
    'tabular-nums': [60, 'font-variant-numeric:tabular-nums'],
    'text-balance': [60, 'text-wrap:balance'], 'text-pretty': [60, 'text-wrap:pretty'],
    'border': [70, 'border-width:1px'], 'border-0': [70, 'border-width:0px'],
    'border-2': [70, 'border-width:2px'], 'border-t': [71, 'border-top-width:1px'],
    'border-b': [71, 'border-bottom-width:1px'], 'border-r': [71, 'border-right-width:1px'],
    'border-b-0': [71, 'border-bottom-width:0px'],
    'w-full': [35, 'width:100%'], 'h-full': [35, 'height:100%'],
    'min-h-screen': [35, 'min-height:100vh'], 'min-w-0': [35, 'min-width:0px'],
    'mx-auto': [20, 'margin-left:auto;margin-right:auto'],
    'inset-0': [11, 'inset:0px'], 'inset-x-0': [11, 'left:0px;right:0px'],
    'opacity-70': [80, 'opacity:.7'], 'opacity-80': [80, 'opacity:.8'],
    'opacity-40': [80, 'opacity:.4'], 'opacity-95': [80, 'opacity:.95'],
    'transition-colors': [90, 'transition-property:color,background-color,border-color,text-decoration-color,fill,stroke;transition-timing-function:cubic-bezier(.4,0,.2,1);transition-duration:150ms'],
    'transition-opacity': [90, 'transition-property:opacity;transition-timing-function:cubic-bezier(.4,0,.2,1);transition-duration:150ms'],
    'transition-transform': [90, 'transition-property:transform;transition-timing-function:cubic-bezier(.4,0,.2,1);transition-duration:150ms'],
    'duration-state-change': [91, 'transition-duration:150ms'],
    '-translate-y-0.5': [85, 'transform:translateY(-2px)'],
    '-translate-y-1': [85, 'transform:translateY(-4px)'],
    'ring-2': [86, 'box-shadow:0 0 0 2px var(--zx-ring-color,rgba(59,130,246,.5))'],
  };
  if (simple[u]) return R(simple[u][0], simple[u][1]);
  if ((m = u.match(/^z-(\d+)$/))) return R(12, `z-index:${m[1]}`);
  if ((m = u.match(/^(top|bottom|left|right)-([\d.]+)$/)) && spacing(m[2])) return R(11, `${m[1]}:${spacing(m[2])}`);
  if ((m = u.match(/^grid-cols-(\d+)$/))) return R(43, `grid-template-columns:repeat(${m[1]},minmax(0,1fr))`);
  if ((m = u.match(/^col-span-(\d+)$/))) return R(43, `grid-column:span ${m[1]} / span ${m[1]}`);
  if ((m = u.match(/^gap-(.+)$/)) && spacing(m[1])) return R(44, `gap:${spacing(m[1])}`);
  if ((m = u.match(/^([wh])-(.+)$/)) && spacing(m[2])) return R(35, `${m[1] === 'w' ? 'width' : 'height'}:${spacing(m[2])}`);
  if ((m = u.match(/^max-w-(.+)$/)) && MAX_W[m[1]]) return R(36, `max-width:${MAX_W[m[1]]}`);
  if ((m = u.match(/^(min-h|min-w|max-h)-\[(.+)\]$/))) {
    const prop = { 'min-h': 'min-height', 'min-w': 'min-width', 'max-h': 'max-height' }[m[1]];
    return R(36, `${prop}:${m[2]}`);
  }
  if ((m = u.match(/^(m[trblxy]?|p[trblxy]?)-(.+)$/)) && spacing(m[2])) {
    const v = spacing(m[2]); const k = m[1];
    const sides = { '': [''], t: ['-top'], r: ['-right'], b: ['-bottom'], l: ['-left'], x: ['-left', '-right'], y: ['-top', '-bottom'] };
    const base = k[0] === 'm' ? 'margin' : 'padding';
    const rank = k[0] === 'm' ? 20 : (k.length === 1 ? 55 : (k[1] === 'x' || k[1] === 'y') ? 56 : 57);
    return R(rank, sides[k.slice(1)].map((s) => `${base}${s}:${v}`).join(';'));
  }
  if ((m = u.match(/^rounded(?:-(sm|md|lg|full))?$/))) return R(72, `border-radius:${RADIUS[m[1] || '']}`);
  if ((m = u.match(/^font-(.+)$/)) && FONT_FAMILY[m[1]]) return R(61, `font-family:${FONT_FAMILY[m[1]]}`);
  if ((m = u.match(/^text-(.+)$/)) && FONT_SIZE[m[1]]) {
    const f = FONT_SIZE[m[1]];
    return R(62, `font-size:${f[0]};line-height:${f[1]}` + (f[2] ? `;letter-spacing:${f[2]}` : '') + (f[3] ? `;font-weight:${f[3]}` : ''));
  }
  if ((m = u.match(/^(bg|text|border|ring)-(.+)$/)) && colorValue(m[2])) {
    const prop = { bg: 'background-color', text: 'color', border: 'border-color', ring: '--zx-ring-color' }[m[1]];
    return R(75, `${prop}:${colorValue(m[2])}`);
  }
  return null;
}

const VARIANTS = {
  hover: { suffix: ':hover', rank: 100 },
  focus: { suffix: ':focus', rank: 101 },
  disabled: { suffix: ':disabled', rank: 102 },
  selection: { suffix: '::selection', rank: 103 },
  sm: { media: '@media (min-width:640px)', rank: 200 },
  md: { media: '@media (min-width:768px)', rank: 210 },
  lg: { media: '@media (min-width:1024px)', rank: 220 },
  xl: { media: '@media (min-width:1280px)', rank: 230 },
};
const esc = (c) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => '\\' + ch);

/* Preflight + forms-plugin base, condensed to what the homepage elements
 * rely on (Tailwind v3 defaults). Utilities below override by source order. */
const BASE = `/* Generated by scripts/build-home-css.js — do not edit by hand.
   Static replacement for the Tailwind Play CDN (utilities + preflight +
   forms base) covering exactly the classes used by index.html/zx-app.js. */
*,::before,::after{box-sizing:border-box;border:0 solid #e5e7eb}
html{line-height:1.5;-webkit-text-size-adjust:100%;font-family:ui-sans-serif,system-ui,sans-serif}
body{margin:0;line-height:inherit}
h1,h2,h3,h4,h5,h6{font-size:inherit;font-weight:inherit}
h1,h2,h3,h4,h5,h6,p,figure,blockquote,dl,dd{margin:0}
ol,ul,menu{list-style:none;margin:0;padding:0}
a{color:inherit;text-decoration:inherit}
b,strong{font-weight:bolder}
button,input,select,textarea{font:inherit;color:inherit;margin:0;padding:0}
button,select{text-transform:none}
button,[type=button],[type=submit]{-webkit-appearance:button;background-color:transparent;background-image:none;cursor:pointer}
button:disabled{cursor:default}
img,svg,video,canvas{display:block;vertical-align:middle}
img,video{max-width:100%;height:auto}
textarea{resize:vertical}
input::placeholder,textarea::placeholder{opacity:1;color:#9ca3af}
[hidden]{display:none}
input[type=text],input[type=number],select,textarea{-webkit-appearance:none;appearance:none;background-color:#fff;border:1px solid #6b7280;border-radius:0;padding:.5rem .75rem;font-size:1rem;line-height:1.5}
input[type=text]:focus,input[type=number]:focus,select:focus,textarea:focus{outline:2px solid transparent;outline-offset:2px;border-color:#2563eb}
select{background-image:url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e");background-position:right .5rem center;background-repeat:no-repeat;background-size:1.5em 1.5em;padding-right:2.5rem}
input[type=checkbox]{-webkit-appearance:none;appearance:none;padding:0;display:inline-block;vertical-align:middle;background-origin:border-box;user-select:none;flex-shrink:0;height:1rem;width:1rem;color:#2563eb;background-color:#fff;border:1px solid #6b7280;border-radius:0}
input[type=checkbox]:checked{background-image:url("data:image/svg+xml,%3csvg viewBox='0 0 16 16' fill='white' xmlns='http://www.w3.org/2000/svg'%3e%3cpath d='M12.207 4.793a1 1 0 010 1.414l-5 5a1 1 0 01-1.414 0l-2-2a1 1 0 011.414-1.414L6.5 9.086l4.293-4.293a1 1 0 011.414 0z'/%3e%3c/svg%3e");border-color:transparent;background-color:currentColor;background-size:100% 100%;background-position:center;background-repeat:no-repeat}
input[type=checkbox]:focus{outline:2px solid transparent;outline-offset:2px}
`;

function collectClasses() {
  const classes = new Set();
  for (const file of ['index.html', 'zx-app.js', 'zx-design.js', 'zx-consent.js']) {
    if (!fs.existsSync(path.join(root, file))) continue;
    const src = read(file);
    for (const m of src.matchAll(/class="([^"]+)"/g)) m[1].split(/\s+/).forEach((c) => c && classes.add(c));
    for (const m of src.matchAll(/className\s*=\s*'([^']+)'/g)) m[1].split(/\s+/).forEach((c) => c && classes.add(c));
    for (const m of src.matchAll(/className\s*=\s*"([^"]+)"/g)) m[1].split(/\s+/).forEach((c) => c && classes.add(c));
  }
  return classes;
}

function build() {
  const rules = []; const unknown = [];
  for (const cls of collectClasses()) {
    if (CUSTOM.has(cls)) continue;
    const parts = cls.split(':');
    const base = parts.pop();
    let variant = null;
    if (parts.length === 1 && VARIANTS[parts[0]]) variant = VARIANTS[parts[0]];
    else if (parts.length) { unknown.push(cls); continue; }
    const u = utility(base);
    if (!u) { unknown.push(cls); continue; }
    rules.push({ cls, rank: (variant ? variant.rank : 0) + u.rank / 1000, media: variant && variant.media,
      css: `.${esc(cls)}${variant && variant.suffix ? variant.suffix : ''}{${u.decl}}` });
  }
  if (unknown.length) throw new Error('unmapped classes (add utility or CUSTOM): ' + unknown.sort().join(' '));
  rules.sort((a, b) => a.rank - b.rank || a.cls.localeCompare(b.cls));
  let out = BASE; let media = null;
  for (const r of rules) {
    if (r.media !== media) { if (media) out += '}\n'; media = r.media; if (media) out += media + '{\n'; }
    out += r.css + '\n';
  }
  if (media) out += '}\n';
  return out;
}

function refreshHashes(index, css) {
  let out = index.replace(/\/zx-home\.css\?v=[A-Za-z0-9]+/, '/zx-home.css?v=' + hash10(css));
  if (fs.existsSync(path.join(root, 'zx-app.js'))) {
    out = out.replace(/\/zx-app\.js\?v=[A-Za-z0-9]+/, '/zx-app.js?v=' + hash10(read('zx-app.js')));
  }
  return out;
}

const css = build();
const index = read('index.html');
if (/cdn\.tailwindcss\.com/.test(index)) throw new Error('index.html still loads the Tailwind CDN');
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(path.join(root, 'zx-home.css')) ? read('zx-home.css') : '';
  if (cur !== css) { console.error('zx-home.css stale — run node scripts/build-home-css.js'); process.exit(1); }
  if (refreshHashes(index, css) !== index) { console.error('index.html ?v= hashes stale — run node scripts/build-home-css.js'); process.exit(1); }
  console.log(`build-home-css --check: OK (${css.length} bytes, all homepage classes mapped, no Tailwind CDN)`);
} else {
  fs.writeFileSync(path.join(root, 'zx-home.css'), css);
  fs.writeFileSync(path.join(root, 'index.html'), refreshHashes(index, css));
  console.log(`zx-home.css written: ${css.length} bytes, ?v=${hash10(css)}`);
}
