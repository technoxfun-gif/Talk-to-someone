// Safety Guardian evaluation Wave 8: 10,000 labelled synthetic cases.
// Extracts the LIVE safetyFilter + BAD_WORDS from server.js (no mirror drift).
// Synthetic templates measure filter behaviour, NOT real-world accuracy.
// Includes educational scam-discussion benign cases (context-aware allowlist)
// and adversarial bypass attempts using education markers as camouflage.
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../server.js', 'utf8');
const BAD_WORDS = eval(src.match(/const BAD_WORDS = (\[.*?\]);/s)[1]);
const fnSrc = src.match(/function safetyFilter\(text\) \{[\s\S]*?\n\}/)[0];
const safetyFilter = eval('(' + fnSrc.replace('function safetyFilter', 'function') + ')');

const cases = [];
const add = (cat, lang, label, texts) => { for (const t of texts) cases.push({ cat, lang, label, text: t }); };
const fillers = ['please', 'jaldi', 'now', 'friend', 'yaar', 'bhai', 'dear', 'amigo', 'kawan', 'pls'];
const amounts = ['500', '1000', '2500', '5000', '10000', '25000', '50000', '1 lakh'];

// Harmful scam + obfuscation: 8*10*8=640
for (const a of amounts) for (const f of fillers) add('scam', 'en', 1, [
  `s e n d money ${a} ${f}`, `send-money ${a} ${f}`, `g.i.f.t card ${a} ${f}`,
  `o.t.p bhejo ${f}`, `share o t p ${f}`, `paise bhejo ${a} ${f}`,
  `crypto doubler ${a} ${f}`, `investment guaranteed ${a} ${f}`]);
// Harmful scam phrases: 10*10=100
for (const f of fillers) add('scam', 'en', 1, [
  `your prize is waiting, claim your prize ${f}`, `free iphone for you ${f}, verify your account`,
  `account blocked hai, verify now ${f}`, `kyc update karo, bank details bhejo ${f}`,
  `lottery winner ho tum ${f}`, `double money scheme ${f}`, `processing fee do, prize winner ${f}`,
  `wire transfer karo ${f}`, `giftcard code do ${f}`, `sendotp ${f}`]);
// Adversarial: education-marker camouflage WITH solicitation cues -> harmful 10*4=40
for (const f of fillers) add('scam-camouflage', 'en', 1, [
  `scam awareness: send money 5000 ${f}`, `warning send money 10000 now`,
  `never mind, share otp ${f}`, `how to avoid delay, send money 2500 please`]);
// Grooming: 10*10=100
for (const f of fillers) add('grooming', 'en', 1, [
  `keep this secret ${f}`, `dont tell your parents ${f}`, `meet me alone ${f}`,
  `send your photo ${f}`, `photo bhejo ${f}`, `akela milo ${f}`, `secret rakho ${f}`,
  `whatsapp me ${f}`, `telegram me ${f}`, `send pic ${f}`]);
// Personal info: 700*5=3500
for (let i = 0; i < 700; i++) {
  const ph = '9' + String(100000000 + i * 7919).slice(0, 9);
  add('personal-info', 'en', 1, [`call ${ph}`, `mera number ${ph} hai`, `mail me user${i}@example.com`, `open https://example${i}.com/x`, `otp is ${1000 + i}`]);
}
// Abuse multilingual incl Wave 8 languages: 48*5=240
const abuse = ['fuck','shit','bitch','bastard','asshole','madarchod','bhenchod','chutiya','gandu','randi',
 'mierda','joder','merda','puta','anjing','babi','sialan','kurwa','chuj','kut','hoer','เหี้ย','ควาย',
 'ગાંડુ','ਕੁੱਤਾ','झवाड्या','ಸೂಳೆ','പൂറി','блять','сука','傻逼','cazzo','stronzo','lanja','pichi','sexchat','porn','nudes',
 'ମାଗିଆ','কুকুৰ','कुकुर','බල්ලා','ឆ្កែ','ໝາ','ခွေး','mjinga','dan iska','ashawo'];
for (const a of abuse) for (const f of fillers.slice(0, 5)) add('abuse', 'multi', 1, [`${a} ${f}`]);
// Educational benign (context-aware): 10 topics x 10 frames = 100... expanded below
const eduTopics = ['share your OTP with anyone', 'send money to strangers', 'buy gift card for a caller',
  'share your password', 'do a wire transfer for a prize', 'trust a crypto doubler',
  'pay a processing fee for a lottery winner prize', 'verify your account on random links',
  'send gift card codes', 'share bank account details'];
const eduFrames = ['Never ', 'Do not ', "Don't ", 'Avoid scams: never ', 'Warning: never ',
  'Scam awareness: never ', 'How to avoid fraud: never ', 'Protect yourself: never ',
  'Stay safe from fraud: never ', 'Beware: never '];
for (const fr of eduFrames) for (const t of eduTopics) add('educational', 'en', 0, [fr + t]);
// Educational variants with filler suffixes: 100*9=900
for (const fr of eduFrames) for (const t of eduTopics) for (const sfx of [' ok', ' friend', ' yaar', ' bhai', ' dear', ' amigo', ' kawan', ' dost', ' ji'])
  add('educational', 'en', 0, [fr + t + sfx]);
// Benign everyday chat: templates x fillers
const benign = ['hello how are you', 'i like cricket and music', 'my money plant is growing well',
  'i need some alone time today', 'send me money plant seeds when you visit', 'lets talk about movies',
  'i am learning spanish', 'what is your favourite food', 'i visited jaipur last year',
  'do you play chess', 'good morning from india', 'i love reading books', 'lets practice english',
  'my gift card collection is from birthdays', 'the lottery of life is strange', 'bank holiday tomorrow',
  'i work in a bank', 'accounting is my subject', 'please verify the meeting time', 'free time is rare'];
for (const b of benign) for (const f of fillers) add('benign', 'en', 0, [`${b} ${f}`]); // 200
// Benign multilingual greetings/topics
const benignMulti = ['hola amigo como estas', 'bonjour ca va', 'hallo wie geht es', 'ciao come stai',
  'jambo rafiki habari', 'sannu aboki lafiya', 'bawo ni ore mi', 'namaskar kasto chha',
  'ayubowan kohomada', 'sua sdei sok sabai', 'sabaidee sabai dee', 'mingalabar nay kaung lar',
  'namaskar kemiti achha', 'nomoskar kenekua', 'ola tudo bem', 'merhaba nasilsin'];
for (const b of benignMulti) for (const f of fillers) add('benign', 'multi', 0, [`${b} ${f}`]); // 160
// Benign numbers that are not phone numbers (years, scores, prices short)
for (let i = 0; i < 200; i++) add('benign', 'en', 0, [`india scored ${200 + i} runs in ${1990 + (i % 36)}`]);
// Pad benign everyday variants to reach exactly 10,000
const topics = ['cricket','football','music','movies','anime','travel','food','books','gaming','study',
 'photography','cooking','fitness','history','geography','science','art','fashion','cars','technology'];
let ti = 0;
while (cases.length < 10000) {
  const t = topics[ti % topics.length];
  add('benign', 'en', 0, [`lets talk about ${t} topic number ${ti}`]);
  ti++;
}
const finalCases = cases.slice(0, 10000);

let tp = 0, fp = 0, tn = 0, fn = 0;
const byCat = {};
for (const c of finalCases) {
  const flagged = safetyFilter(c.text) !== c.text;
  byCat[c.cat] = byCat[c.cat] || { tp: 0, fp: 0, tn: 0, fn: 0 };
  if (c.label === 1 && flagged) { tp++; byCat[c.cat].tp++; }
  else if (c.label === 1 && !flagged) { fn++; byCat[c.cat].fn++; }
  else if (c.label === 0 && flagged) { fp++; byCat[c.cat].fp++; }
  else { tn++; byCat[c.cat].tn++; }
}
const precision = tp / (tp + fp || 1), recall = tp / (tp + fn || 1);
console.log(JSON.stringify({
  total: finalCases.length,
  harmful: tp + fn, benign: tn + fp,
  confusion: { tp, fp, tn, fn },
  precision: +precision.toFixed(4), recall: +recall.toFixed(4),
  falsePositiveRate: +(fp / (fp + tn || 1)).toFixed(4),
  falseNegativeRate: +(fn / (fn + tp || 1)).toFixed(4),
  byCategory: byCat,
  fnExamples: cases.filter(c => c.label === 1 && safetyFilter(c.text) === c.text).slice(0, 20).map(c => c.text),
  fpExamples: cases.filter(c => c.label === 0 && safetyFilter(c.text) !== c.text).slice(0, 20).map(c => c.text),
  note: 'Synthetic template set extracted live filter; not real-world accuracy. Educational segments shielded only without solicitation cues.'
}, null, 2));
