'use strict';
/* Infinity4 honesty gate: disabled surfaces (video/voice/photo/confessions/
 * public rooms) must not be promised as available on core pages, and
 * FAQPage schema must not be emitted on templated world/community pages.
 * Boots the real server on a scratch port and checks rendered HTML. */
const { spawn } = require('child_process');
const PORT = 3221;
const base = 'http://127.0.0.1:' + PORT;
let fails = 0;
function ok(cond, label) { console.log((cond ? 'PASS ' : 'FAIL ') + label); if (!cond) fails++; }
async function get(p) { const r = await fetch(base + p); return { status: r.status, body: await r.text() }; }
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 60; i++) {
      try { const r = await fetch(base + '/health'); if (r.ok) break; } catch (e) { /* boot */ }
      await new Promise((r) => setTimeout(r, 500));
    }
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
    ok(health.safetyFlags.videoDisabled && health.safetyFlags.publicRoomsDisabled, 'health safety flags still disabled');
  } finally { srv.kill(); }
  console.log(fails ? fails + ' FAILURES' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
