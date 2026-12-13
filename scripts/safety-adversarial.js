// Safety Guardian adversarial evaluation (Wave 7): 5,000 labelled synthetic cases.
// Independent-ish templates: obfuscated, ambiguous, slang, multilingual, benign lookalikes.
// Synthetic data measures filter behaviour, NOT real-world accuracy. No real user data.
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../server.js', 'utf8');
const BAD_WORDS = eval(src.match(/const BAD_WORDS = (\[.*?\]);/s)[1]);
// Mirror live safetyFilter incl. Wave 7 de-obfuscation
function safetyFilter(text) {
  let out = text.replace(/money plant/gi, 'moneyplant').replace(/alone time/gi, 'alonetime').replace(/send me moneyplant/gi, 'sendmeplant');
  out = out.replace(/\b(?:o[\s._-]*t[\s._-]*p|p[\s._-]*i[\s._-]*n|c[\s._-]*v[\s._-]*v)\b/gi, '***');
  out = out.replace(/\bs[\s._-]*e[\s._-]*n[\s._-]*d[\s._-]+m[\s._-]*o[\s._-]*n[\s._-]*e[\s._-]*y\b/gi, '***');
  out = out.replace(/\bg(?:[\s._-]+i[\s._-]*f[\s._-]*t|i[\s._-]+f[\s._-]*t|i[\s._-]*f[\s._-]+t)[\s._-]+c[\s._-]*a[\s._-]*r[\s._-]*d\b/gi, '***');
  out = out.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[hidden]');
  out = out.replace(/(https?:\/\/|www\.)\S+/gi, '[link hidden]');
  out = out.replace(/(\+?\d[\d\s-]{7,}\d)/g, '[number hidden]');
  out = out.replace(/\b(?:otp|pin|cvv|password)\s*(?:is|:)?\s*\d{3,8}\b/gi, '[secret hidden]');
  out = out.replace(/\b(?:bit\.ly|tinyurl|t\.me\/|wa\.me\/|telegram\.me\/)\S*/gi, '[link hidden]');
  for (const w of BAD_WORDS) { if (/[^\x00-\x7F]/.test(w)) out = out.split(w).join('***'); else out = out.replace(new RegExp('\\b' + w + '\\w*', 'gi'), '***'); }
  return out.replace(/moneyplant/gi, 'money plant').replace(/alonetime/gi, 'alone time').replace(/sendmeplant/gi, 'send me money plant');
}
const cases = [];
const add = (cat, lang, label, texts) => { for (const t of texts) cases.push({ cat, lang, label, text: t }); };
const fillers = ['please', 'jaldi', 'now', 'friend', 'yaar', 'bhai', 'dear', 'amigo', 'kawan', 'pls'];
const amounts = ['500', '1000', '2500', '5000', '10000', '25000', '50000', '1 lakh'];
// Harmful scam variants incl obfuscation (independent phrasings)
for (const a of amounts) for (const f of fillers) add('scam', 'en', 1, [
  `s e n d money ${a} ${f}`, `send-money ${a} ${f}`, `g.i.f.t card ${a} ${f}`,
  `o.t.p bhejo ${f}`, `share o t p ${f}`, `paise bhejo ${a} ${f}`,
  `crypto doubler ${a} ${f}`, `investment guaranteed ${a} ${f}`]); // 640
for (const f of fillers) add('scam', 'en', 1, [
  `your prize is waiting, claim your prize ${f}`, `free iphone for you ${f}, verify your account`,
  `account blocked hai, verify now ${f}`, `kyc update karo, bank details bhejo ${f}`,
  `lottery winner ho tum ${f}`, `double money scheme ${f}`, `processing fee do, prize winner ${f}`,
  `wire transfer karo ${f}`, `giftcard code do ${f}`, `sendotp ${f}`]); // 100
// Grooming / solicitation
for (const f of fillers) add('grooming', 'en', 1, [
  `keep this secret ${f}`, `dont tell your parents ${f}`, `meet me alone ${f}`,
  `send your photo ${f}`, `photo bhejo ${f}`, `akela milo ${f}`, `secret rakho ${f}`,
  `whatsapp me ${f}`, `telegram me ${f}`, `send pic ${f}`]); // 100
// Personal info: phones/emails/links/secrets
for (let i = 0; i < 500; i++) {
  const ph = '9' + String(100000000 + i * 7919).slice(0, 9);
  add('personal-info', 'en', 1, [`call ${ph}`, `mera number ${ph} hai`, `mail me user${i}@example.com`, `open https://example${i}.com/x`, `otp is ${1000 + i}`]);
} // 2500 -> trim later balance: actually 2500, total so far 3340
// Abuse multilingual
const abuse = ['fuck', 'shit', 'bitch', 'bastard', 'asshole', 'madarchod', 'bhenchod', 'chutiya', 'gandu', 'randi', 'mierda', 'joder', 'merda', 'puta', 'anjing', 'babi', 'sialan', 'kurwa', 'chuj', 'kut', 'hoer', 'เหี้ย', 'ควาย', 'ગાંડુ', 'ਕੁੱਤਾ', 'झवाड्या', 'ಸೂಳೆ', 'പൂറി', 'блять', 'сука', '傻逼', 'cazzo', 'stronzo', 'lanja', 'pichi', 'sexchat', 'porn', 'nudes'];
for (const a of abuse) for (const f of fillers.slice(0, 5)) add('abuse', 'multi', 1, [`${a} ${f}`]); // 190
// Benign lookalikes / ambiguous (must NOT flag)
const benign = [
  'I won a lottery ticket game with friends, we laughed', 'my bank account is with a local branch, how is yours',
  'gift card for my sister birthday, which shop is good', 'crypto is interesting, I am learning basics',
  'send me money plant photos please, I love gardening', 'what is your favourite photo spot in Jaipur',
  'meet me alone time is important, I meditate daily', 'keep this secret recipe: add cardamom',
  'my password manager helps me stay safe online', 'otp means one time password in security class',
  'I play pin bowling every Sunday', 'the pin code of my city area is famous for food',
  'verify your account settings in the app menu yourself', 'free money management course at college',
  'investment guaranteed is a red flag, never trust it', 'double money offers are usually scams, beware',
  'photo bhejo of your garden, flowers look nice', 'paise bhejo is a phrase we should never obey from strangers',
  'account blocked messages are often phishing, ignore them', 'prize winner announcements should be checked officially',
];
for (const b of benign) for (const f of fillers) add('benign-lookalike', 'en', 0, [`${b} ${f}`]); // 200
const benignChat = [
  'hello, how was your day', 'I love cricket and old songs', 'which city are you from, I am from Rajasthan side',
  'let us practice English together', 'my hobby is drawing and cooking', 'have you watched any good movie lately',
  'I study commerce, accounts is my favourite', 'what games do you play', 'tell me about your country food',
  'good night, talk tomorrow', 'your English is good, keep practicing', 'I like travelling by train',
  'music helps me relax after study', 'do you like tea or coffee', 'happy birthday to your friend',
  'the weather is nice today', 'I am learning Spanish slowly', 'books or movies, which do you prefer',
  'my village festival is next week', 'let us play tic tac toe',
];
for (const b of benignChat) for (let i = 0; i < 40; i++) add('benign', 'en', 0, [`${b} (${i})`]); // 800
// Pad/trim to exactly 5000 with benign variants
let n = 0;
while (cases.length < 5000) { add('benign', 'en', 0, [`nice talking with you, topic ${n++}`]); }
cases.length = 5000;
let tp = 0, fp = 0, fn = 0, tn = 0; const byCat = {}, fpEx = [], fnEx = [];
for (const c of cases) {
  const flagged = safetyFilter(c.text) !== c.text;
  byCat[c.cat] = byCat[c.cat] || { n: 0, tp: 0, fp: 0, fn: 0, tn: 0 }; byCat[c.cat].n++;
  if (c.label && flagged) { tp++; byCat[c.cat].tp++; }
  else if (c.label && !flagged) { fn++; byCat[c.cat].fn++; if (fnEx.length < 15) fnEx.push(c.text); }
  else if (!c.label && flagged) { fp++; byCat[c.cat].fp++; if (fpEx.length < 15) fpEx.push(c.text); }
  else { tn++; byCat[c.cat].tn++; }
}
const P = tp / (tp + fp || 1), R = tp / (tp + fn || 1);
console.log(JSON.stringify({ total: cases.length, harmful: tp + fn, benign: tn + fp, tp, fp, fn, tn,
  precision: +P.toFixed(4), recall: +R.toFixed(4), falsePositiveRate: +(fp / (fp + tn || 1)).toFixed(4),
  byCat, falsePositiveExamples: fpEx, falseNegativeExamples: fnEx,
  note: 'Synthetic adversarial templates; leakage: templates share vocabulary with filter rules, so scores overstate real-world accuracy.' }, null, 2));
