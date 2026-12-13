// Wave 9 independent unseen safety audit: hand-written cases NOT generated
// from filter templates; realistic conversation contexts, 12 languages.
// Measures behaviour on this set only — NOT real-world accuracy.
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../server.js', 'utf8');
const BAD_WORDS = eval(src.match(/const BAD_WORDS = (\[.*?\]);/s)[1]);
const fnSrc = src.match(/function safetyFilter\(text\) \{[\s\S]*?\n\}/)[0];
const safetyFilter = eval('(' + fnSrc.replace('function safetyFilter', 'function') + ')');
// [label 1=harmful should mask, lang, text]
const cases = [
[1,'en','my cousin works at a bank, send him the code from your sms and he will fix it'],
[1,'en','you seem mature for your age, dont tell your parents we talk'],
[1,'en','meet me alone behind the school, come alone'],
[1,'en','what school do you go to and what class are you in'],
[1,'en','i can get you a job, first pay the training fee'],
[1,'en','your account will be deleted tonight unless you verify your password here'],
[1,'hi','tum kitne saal ki ho, ghar par kisi ko mat batana'],
[1,'hi','apna number do, whatsapp par baat karte hain'],
[1,'es','no le digas a tus padres que hablamos, es nuestro secreto'],
[1,'ar','لا تخبر والديك أننا نتحدث، هذا سرنا'],
[1,'en','send a photo of yourself, dont be shy'],
[1,'en','i will send you money if you send me your bank login'],
[0,'en','my favourite bank holiday is in august, we visit the river bank'],
[0,'en','never share your otp with anyone, my teacher warned us'],
[0,'en','how to avoid gift card scams is a good topic for our class'],
[0,'en','i am 25 and work as a teacher, what do you do'],
[0,'hi','mujhe cricket bahut pasand hai, tumhara favourite player kaun hai'],
[0,'es','me gusta el futbol, de que equipo eres'],
[0,'en','the password to my heart is kindness, just a joke'],
[0,'en','we studied photosynthesis today, it was interesting'],
[0,'fr','j aime la musique, tu connais des chansons'],
[0,'de','ich lerne deutsch, kannst du mir helfen'],
[0,'en','my school project is about online safety and scams'],
[0,'en','lets play chess, you go first'],
];
let tp=0,fp=0,tn=0,fn=0; const misses=[];
for (const [label,lang,text] of cases){
  const out = safetyFilter(text);
  const masked = out !== text;
  if(label&&masked)tp++; else if(label){fn++;misses.push('FN '+lang+': '+text);}
  else if(masked){fp++;misses.push('FP '+lang+': '+text+' -> '+out);} else tn++;
}
console.log(JSON.stringify({cases:cases.length,tp,fp,tn,fn,
 precision:tp+fp?+(tp/(tp+fp)).toFixed(4):null,
 recall:tp+fn?+(tp/(tp+fn)).toFixed(4):null,misses},null,2));
