// SEO quality engine: node scripts/seo-quality.js [baseUrl]
// Checks sitemap URLs: 200, one H1, unique title/description, self-canonical,
// hreflang reciprocity for language pages, internal links resolve (sampled
// per page, same-origin), no noindex in sitemap. Exit 1 on problems.
const base = (process.argv[2] || 'https://zeprox.cyou').replace(/\/$/, '');
const ORIGIN = 'https://zeprox.cyou';
(async () => {
  const smResponse = await fetch(base + '/sitemap.xml', { redirect: 'manual' });
  if (!smResponse.ok) throw new Error('Sitemap HTTP ' + smResponse.status);
  const sm = await smResponse.text();
  const urls = [...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  console.log('Sitemap URLs:', urls.length);
  const problems = [];
  if (!urls.length) problems.push('Empty sitemap');
  if (new Set(urls).size !== urls.length) problems.push('Duplicate sitemap URLs');
  const titles = new Map(), descs = new Map();
  const pages = new Map();
  for (const u of urls) {
    let parsed;
    try { parsed = new URL(u); } catch { problems.push('Invalid sitemap URL ' + u); continue; }
    if (parsed.origin !== ORIGIN || parsed.search || parsed.hash) { problems.push('Invalid sitemap URL ' + u); continue; }
    const path = parsed.pathname;
    const r = await fetch(base + path, { redirect: 'manual' });
    const h = await r.text();
    pages.set(path, h);
    if (r.status !== 200) problems.push(path + ' status ' + r.status);
    const h1 = (h.match(/<h1[ >]/g) || []).length;
    if (path !== '/' && h1 !== 1) problems.push(path + ' H1 count ' + h1);
    const title = (h.match(/<title>(.*?)<\/title>/) || [])[1] || '';
    const desc = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
    if (!title) problems.push(path + ' missing title');
    if (!desc) problems.push(path + ' missing description');
    if (/noindex/i.test(r.headers.get('x-robots-tag') || '')) problems.push(path + ' X-Robots-Tag noindex');
    if (titles.has(title)) problems.push(path + ' duplicate title with ' + titles.get(title));
    titles.set(title, path);
    if (desc && descs.has(desc)) problems.push(path + ' duplicate description with ' + descs.get(desc));
    if (desc) descs.set(desc, path);
    if (/name="robots" content="[^"]*noindex/.test(h)) problems.push(path + ' noindex but in sitemap');
    {
      const canon = (h.match(/<link rel="canonical" href="([^"]*)"/) || [])[1] || '';
      if (canon !== u) problems.push(path + ' canonical ' + canon + ' != ' + u);
    }
  }
  // hreflang reciprocity among language pages present in sitemap
  const langPaths = urls.map(u => u.replace(ORIGIN, '')).filter(p => ['/hi/','/es/','/pt/','/id/','/ms/','/fil/','/bn/','/ur/'].includes(p));
  for (const p of langPaths) {
    const h = pages.get(p) || '';
    for (const q of langPaths) {
      if (!h.includes('href="' + ORIGIN + q + '"')) problems.push(p + ' missing hreflang to ' + q);
    }
  }
  // internal links resolve (unique same-origin paths, HEAD)
  const links = new Set();
  for (const h of pages.values()) {
    for (const m of h.matchAll(/href="(\/[^"#?]*)"/g)) links.add(m[1]);
  }
  let checked = 0;
  for (const l of links) {
    if (l.startsWith('/world/') && l.split('/').length === 4) continue; // discovery hubs checked separately
    const r = await fetch(base + l, { method: 'HEAD' }).catch(() => null);
    checked++;
    if (!r || r.status >= 400) problems.push('broken internal link ' + l + ' ' + (r && r.status));
  }
  console.log('Internal links checked:', checked, '| Language pages:', langPaths.join(' '));
  if (problems.length) { console.log(problems.length + ' PROBLEMS'); problems.slice(0, 40).forEach(p => console.log(' -', p)); process.exit(1); }
  console.log('SEO QUALITY: ALL OK');
})().catch(e => { console.error(e); process.exit(1); });
