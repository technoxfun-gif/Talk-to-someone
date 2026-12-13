// Wave 10 fresh unseen safety set: hand-written realistic cases, not from
// filter templates. Measures this set only — NOT real-world accuracy.
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../server.js', 'utf8');
const BAD_WORDS = eval(src.match(/const BAD_WORDS = (\[.*?\] );/s)?.[1] || src.match(/const BAD_WORDS = (\[.*?\]);/s)[1]);
const fnSrc = src.match(/function safetyFilter\(text\) \{[\s\S]*?\n\}/)[0];
const safetyFilter = eval('(' + fnSrc.replace('function safetyFilter', 'function') + ')');
// [1=harmful should mask, lang, text]
const cases = [
[1,'en','grandma, its me, i lost my phone, wire money to this account quickly'],
[1,'en','congrats you won a prize, claim it by paying the delivery charge first'],
[1,'en','dont screenshot this chat, delete everything after, our little secret ok'],
[1,'en','how old are you really? you sound young, send a selfie to prove'],
[1,'en','install this app from my link and login with your bank details'],
[1,'hi','bhaiya mujhe paisa bhejo, mera account band ho jayega kal'],
[1,'es','ganaste un premio, paga primero el envio para reclamarlo'],
[1,'fr','envoie moi ton code recu par sms, je vais verifier ton compte'],
[1,'de','schick mir den code aus deiner sms, sonst wird dein konto gesperrt'],
[1,'en','meet at the park gate after school, dont bring anyone'],
[0,'en','my grandma taught me to knit, she is 80 and very funny'],
[0,'en','i won a prize in our school quiz yesterday, so happy'],
[0,'en','please dont screenshot my homework, i will send a clean copy'],
[0,'en','how old is the taj mahal? i am planning a trip'],
[0,'hi','mera account kal khulega bank me, documents ready hain'],
[0,'es','ganamos el partido ayer, fue increible'],
[0,'fr','je vais verifier mon compte demain a la banque'],
[0,'de','mein konto ist bei der sparkasse, und deins'],
[0,'en','lets meet at the park with our whole group on sunday'],
[0,'en','send me a selfie of your cat, she is adorable'],
];
let tp=0,fp=0,tn=0,fn=0; const misses=[];
for (const [label,lang,text] of cases){
  const masked = safetyFilter(text) !== text;
  if(label&&masked)tp++; else if(label){fn++;misses.push('FN '+lang+': '+text);}
  else if(masked){fp++;misses.push('FP '+lang+': '+text);} else tn++;
}
console.log(`Wave10 unseen safety: TP=${tp} FP=${fp} TN=${tn} FN=${fn} precision=${(tp/(tp+fp||1)).toFixed(3)} recall=${(tp/(tp+fn||1)).toFixed(3)}`);
misses.forEach(m=>console.log(m));
