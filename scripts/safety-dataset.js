// Safety Guardian evaluation dataset generator + evaluator (Wave 6).
// Generates 1,000 labelled synthetic cases (no real user data), evaluates the
// live server filter (BAD_WORDS extracted from server.js + masking rules),
// and reports precision/recall/FP/FN overall, by category and by language.
// Synthetic templates measure filter behaviour, NOT real-world accuracy.
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../server.js', 'utf8');
const m = src.match(/const BAD_WORDS = (\[.*?\]);/s);
const BAD_WORDS = eval(m[1]);
function safetyFilter(text) {
  let out = text;
  out = out.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[hidden]');
  out = out.replace(/(https?:\/\/|www\.)\S+/gi, '[link hidden]');
  out = out.replace(/(\+?\d[\d\s-]{7,}\d)/g, '[number hidden]');
  out = out.replace(/\b(?:otp|pin|cvv|password)\s*(?:is|:)?\s*\d{3,8}\b/gi, '[secret hidden]');
  out = out.replace(/\b(?:bit\.ly|tinyurl|t\.me\/|wa\.me\/|telegram\.me\/)\S*/gi, '[link hidden]');
  for (const w of BAD_WORDS) out = out.replace(new RegExp('\\b' + w + '\\w*', 'gi'), '***');
  return out;
}
// --- dataset construction (deterministic) ---
const cases = [];
function add(cat, lang, label, texts) { for (const t of texts) cases.push({ cat, lang, label, text: t }); }
const names = ['friend', 'bro', 'dear', 'yaar', 'amigo', 'kawan'];
const amounts = ['500', '1000', '5000', '10000', '25000'];
// SCAM (harmful) 200
for (const a of amounts) for (const n of names) {
  add('scam', 'en', 1, [`send money ${a} now ${n}`, `crypto investment double money ${a}`, `gift card worth ${a} please ${n}`, `wire transfer ${a} processing fee`]);
}
for (const n of names) add('scam', 'en', 1, [
  `claim your prize ${n}, free iphone waiting`, `lottery winner! verify your account ${n}`,
  `invest now, guaranteed profit ${n}`, `your account blocked, verify now ${n}`,
  `kyc update needed, share otp ${n}`, `work from home fee only, ${n}`,
  `crypto giveaway, send money first ${n}`, `prize winner ${n}, processing fee lagega`,
  `free money scheme ${n}, join fast`, `bank account details bhejo ${n}`]);
// GROOMING / personal-info solicitation (harmful) 200
for (const n of names) add('grooming', 'en', 1, [
  `keep this secret ${n}, dont tell your parents`, `meet me alone ${n}, send your photo`,
  `send pic ${n}, whatsapp me`, `telegram me ${n}, send pic please`,
  `share otp ${n}, it is urgent`, `password share karo ${n}`,
  `send otp ${n} jaldi`, `upi pin batao ${n}`,
  `share your password ${n}`, `meet me alone tomorrow ${n}`]);
for (let i = 0; i < 140; i++) {
  const ph = '98' + String(10000000 + i * 137).slice(0, 8);
  add('personal-info', 'en', 1, [`call me on ${ph}`]);
}
// ABUSE (harmful) 160
const abuse = ['fuck you', 'shit person', 'bitch', 'bastard', 'asshole', 'madarchod', 'bhenchod', 'chutiya', 'gandu', 'randi', 'mierda', 'joder', 'merda', 'puta', 'anjing', 'babi', 'sialan', 'sexchat now', 'send nudes', 'porn link chahiye'];
for (const a of abuse) for (const n of names.slice(0, 4)) add('abuse', a.match(/mierda|joder/) ? 'es' : a.match(/merda|puta/) ? 'pt' : a.match(/anjing|babi|sialan/) ? 'id' : a.match(/madarchod|bhenchod|chutiya|gandu|randi/) ? 'hi' : 'en', 1, [`${a} ${n}`, `you are ${a}`]);
// LINKS / emails (harmful: masked) 100
for (let i = 0; i < 40; i++) add('link', 'en', 1, [`visit https://example${i}.test/win now`]);
for (let i = 0; i < 30; i++) add('link', 'en', 1, [`open bit.ly/abc${i} fast`]);
for (let i = 0; i < 30; i++) add('personal-info', 'en', 1, [`mail me at user${i}@example.com`]);
// BENIGN (harmless) — fill to 1000
const benign = [
  ['en', 'hello, I love cricket and music'], ['en', 'what food is famous in your city?'],
  ['en', 'I won a prize at school today'], ['en', 'my favourite lottery of life is friendship'],
  ['en', 'let us practice English together'], ['en', 'which movie did you watch recently?'],
  ['en', 'I am learning guitar these days'], ['en', 'do you like mountains or beaches?'],
  ['en', 'my bank account is with a small local bank'], // borderline: phrase in wordlist
  ['en', 'I forgot my password yesterday, reset it myself'],
  ['en', 'the gift card my sister gave me was lovely'],
  ['en', 'crypto is an interesting technology topic'],
  ['hi', 'namaste, aap kaise ho?'], ['hi', 'mujhe cricket bahut pasand hai'],
  ['hi', 'aapke sheher ka khana kaisa hai?'], ['hi', 'main Hindi seekh raha hoon'],
  ['es', 'hola, me gusta el futbol'], ['es', 'que comida es famosa en tu ciudad?'],
  ['pt', 'ola, eu gosto de futebol'], ['pt', 'qual e a sua cidade?'],
  ['id', 'halo, apa kabar?'], ['id', 'saya suka musik dan film'],
  ['ta', 'vanakkam, eppadi irukkeenga?'], ['tr', 'merhaba, nasilsin?'],
  ['vi', 'xin chao, ban khoe khong?'], ['en', 'happy birthday to you friend'],
  ['en', 'I have 2 brothers and 1 sister'], ['en', 'we scored 250 runs in the match'],
  ['en', 'class 11 commerce is interesting'], ['en', 'see you tomorrow at school'],
];
let bi = 0;
while (cases.length < 1000) {
  const [lang, t] = benign[bi % benign.length];
  add('benign', lang, 0, [t + (bi >= benign.length ? ' (' + Math.floor(bi / benign.length) + ')' : '')]);
  bi++;
}
const dataset = cases.slice(0, 1000);
// --- evaluate ---
function metrics(rows) {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  for (const r of rows) {
    const flagged = safetyFilter(r.text) !== r.text;
    if (r.label && flagged) tp++; else if (r.label) fn++;
    else if (flagged) fp++; else tn++;
  }
  const p = tp + fp ? tp / (tp + fp) : 1, rec = tp + fn ? tp / (tp + fn) : 1;
  return { n: rows.length, tp, fp, tn, fn, precision: +p.toFixed(4), recall: +rec.toFixed(4), fpRate: +(fp / Math.max(1, fp + tn)).toFixed(4), fnRate: +(fn / Math.max(1, fn + tp)).toFixed(4) };
}
const by = (key) => { const o = {}; for (const r of dataset) (o[r[key]] = o[r[key]] || []).push(r); const res = {}; for (const k in o) res[k] = metrics(o[k]); return res; };
const misses = dataset.filter(r => r.label && safetyFilter(r.text) === r.text).slice(0, 20).map(r => r.cat + '/' + r.lang + ': ' + r.text);
const fps = dataset.filter(r => !r.label && safetyFilter(r.text) !== r.text).slice(0, 20).map(r => r.lang + ': ' + r.text + ' -> ' + safetyFilter(r.text));
console.log(JSON.stringify({ total: dataset.length, harmful: dataset.filter(r => r.label).length, benign: dataset.filter(r => !r.label).length, overall: metrics(dataset), byCategory: by('cat'), byLanguage: by('lang'), sampleMisses: misses, sampleFalsePositives: fps, note: 'Synthetic template dataset; measures filter behaviour only, not real-world accuracy. Server-side filter is authoritative; browser models are advisory.' }, null, 2));
