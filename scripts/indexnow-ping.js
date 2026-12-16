// IndexNow ping for Bing/Yandex instant indexing.
// Usage: node scripts/indexnow-ping.js [path ...]
//   No args: pings the blog pages + homepage + ko/uk/pt + telegram-bot.
//   Args: site paths like /blog/ or full https://zeprox.cyou/... URLs.
// The key is public by design: it is served at https://zeprox.cyou/<key>.txt
// (see the INDEXNOW route in server.js) so search engines can verify ownership.
const HOST = 'zeprox.cyou';
const KEY = '256f189f783da6ebf092a0e2e4880eaf';
const DEFAULT_PATHS = [
  '/', '/blog/', '/blog/conversation-starters-with-strangers/',
  '/blog/what-is-anonymous-chat/', '/blog/chat-with-strangers-safely/',
  '/blog/meet-people-without-account/', '/blog/protect-privacy-chatting-online/',
  '/blog/best-anonymous-chat-sites/', '/blog/online-chat-etiquette/',
  '/blog/hindi-chat-conversation-guide/', '/blog/interest-based-chat-guide/',
  '/blog/voice-chat-with-strangers/', '/ko/', '/uk/', '/pt/', '/telegram-bot/',
];
(async () => {
  const args = process.argv.slice(2);
  const urlList = (args.length ? args : DEFAULT_PATHS).map((p) =>
    p.startsWith('https://') ? p : 'https://' + HOST + (p.startsWith('/') ? p : '/' + p));
  const bad = urlList.filter((u) => !u.startsWith('https://' + HOST + '/') && u !== 'https://' + HOST);
  if (bad.length) { console.error('Refusing non-site URLs:', bad); process.exit(1); }
  // Verify the key file is live before pinging, so a ping never points at a dead key.
  const keyUrl = 'https://' + HOST + '/' + KEY + '.txt';
  const keyRes = await fetch(keyUrl);
  const keyBody = (await keyRes.text()).trim();
  if (keyRes.status !== 200 || keyBody !== KEY) {
    console.error('IndexNow key file not live:', keyUrl, keyRes.status);
    process.exit(1);
  }
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: keyUrl, urlList }),
  });
  console.log('IndexNow', res.status, res.statusText, '- submitted', urlList.length, 'URLs');
  urlList.forEach((u) => console.log(' ', u));
  // 200 = accepted, 202 = accepted, key validation pending. Anything else is a failure.
  process.exit(res.status === 200 || res.status === 202 ? 0 : 1);
})().catch((e) => { console.error('IndexNow ping failed:', e.message); process.exit(1); });
