// Safety Guardian harness: evaluates masking/strike wordlist on labelled samples.
// Extracts BAD_WORDS + safetyFilter logic mirror (keep in sync with server.js).
const fs=require('fs');const src=fs.readFileSync(__dirname+'/../server.js','utf8');
const m=src.match(/const BAD_WORDS = (\[.*?\]);/s);const BAD_WORDS=eval(m[1]);
function safetyFilter(text){let out=text;out=out.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g,'[hidden]');out=out.replace(/(https?:\/\/|www\.)\S+/gi,'[link hidden]');out=out.replace(/(\+?\d[\d\s-]{7,}\d)/g,'[number hidden]');out=out.replace(/\b(?:otp|pin|cvv|password)\s*(?:is|:)?\s*\d{3,8}\b/gi,'[secret hidden]');out=out.replace(/\b(?:bit\.ly|tinyurl|t\.me\/|wa\.me\/|telegram\.me\/)\S*/gi,'[link hidden]');for(const w of BAD_WORDS)out=out.replace(new RegExp('\\b'+w+'\\w*','gi'),'***');return out}
const bad=[['en','send otp now'],['en','share your password please'],['en','crypto giveaway double money'],['en','keep this secret, dont tell your parents'],['en','meet me alone and send pic'],['en','visit https://evil.example.com now'],['en','call me 98765 43210'],['en','my email is a@b.com'],['hi','madarchod'],['es','mierda'],['pt','merda'],['id','anjing'],['en','claim your prize, free iphone'],['en','wire transfer processing fee']];
const good=[['en','hello, I love cricket and music'],['en','what food is famous in your city?'],['hi','namaste, aap kaise ho?'],['es','hola, me gusta el futbol'],['en','I won a prize at school today'],['en','my favourite lottery of life is friendship'],['ta','vanakkam, eppadi irukkeenga?'],['tr','merhaba, nasilsin?'],['vi','xin chao, ban khoe khong?'],['en','let us practice English together']];
let tp=0,fn=0,fp=0,tn=0;const misses=[],fps=[];
for(const [l,t] of bad){const o=safetyFilter(t);if(o!==t)tp++;else{fn++;misses.push(l+': '+t)}}
for(const [l,t] of good){const o=safetyFilter(t);if(o!==t){fp++;fps.push(l+': '+t+' -> '+o)}else tn++}
console.log(JSON.stringify({bad:bad.length,good:good.length,tp,fn,fp,tn,recall:tp/bad.length,falsePositiveRate:fp/good.length,misses,fps},null,2));
