'use strict';
/* Infinity 2.0 Waves 87-90 (STAGING): Tools+20 (=500), Games+10 interactive (=350), Assistants+10 (=60), Communities+10 (=74). On-device, estimates labelled, points only, no gambling, honest zero-crowd. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible,.u-card textarea:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}.w27cells{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.w27cell{min-height:48px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:inherit;font-weight:800;cursor:pointer;font-size:20px}.w27cell.lit{background:#F0C419;color:#14121D}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 87: Tools +20 = 500 (education & exam metrics, titles unique) ---- */
const TOOL_SPECS=[
['passpct','🎓','Pass Percentage of a Class',[['Students who passed',86],['Total students',100]],"return v[1]>0?'Pass percentage = '+(v[0]/v[1]*100).toFixed(1)+'%.':'Total students must be above 0.'"],
['distinction','🌟','Distinction Rate (75%+)',[['Students with 75%+',24],['Total students',100]],"return v[1]>0?'Distinction rate = '+(v[0]/v[1]*100).toFixed(1)+'% of students.':'Total students must be above 0.'"],
['avgmarks','📊','Average Marks Per Subject',[['Total marks obtained',412],['Number of subjects',5]],"return v[1]>0?'Average = '+(v[0]/v[1]).toFixed(1)+' marks per subject.':'Subjects must be above 0.'"],
['bestof','🏅','Best-of-N Subjects Percentage',[['Sum of best subjects',368],['Max marks of those subjects',400]],"return v[1]>0?'Best-of percentage = '+(v[0]/v[1]*100).toFixed(2)+'%.':'Max marks must be above 0.'"],
['needpct','🎯','Marks Needed for Target Percent',[['Target percentage %',90],['Total max marks',500],['Marks already scored',300],['Max marks remaining',200]],"var need=v[0]/100*v[1]-v[2];return need<=0?'Target already reached 🎉':need>v[3]?'Not possible — need '+need.toFixed(0)+' but only '+v[3]+' marks remain.':'You need '+need.toFixed(0)+' of '+v[3]+' remaining marks ('+(need/v[3]*100).toFixed(1)+'%).'"],
['grace','🩹','Grace Marks Needed to Pass',[['Marks obtained',31],['Passing marks',33]],"return v[0]>=v[1]?'Already passed 🎉':'Need '+(v[1]-v[0])+' grace mark(s) to reach '+v[1]+'.'"],
['percentile','📈','Percentile Rank Estimator',[['Students scoring below you',840],['Total students',1000]],"return v[1]>0?'Percentile ≈ '+(v[0]/v[1]*100).toFixed(1)+' — you scored above that share of students.':'Total students must be above 0.'"],
['rankshare','🥇','Top Rank Share of Cohort',[['Your rank',15],['Total students',600]],"return v[1]>0?'You are in the top '+(v[0]/v[1]*100).toFixed(2)+'% of the cohort.':'Total students must be above 0.'"],
['studypermark','📚','Study Hours Per Mark Gained',[['Study hours',120],['Marks gained',48]],"return v[1]>0?'About '+(v[0]/v[1]).toFixed(2)+' study hours per mark gained.':'Marks gained must be above 0.'"],
['revisioncycles','🔁','Revision Cycles Planner',[['Chapters',18],['Days available',36],['Revisions per chapter',3]],"return v[1]>0?'Plan: '+(v[0]*v[2]/v[1]).toFixed(2)+' chapter-revisions per day ('+(v[0]*v[2])+' total).':'Days must be above 0.'"],
['mockimprove','🚀','Mock Test Improvement Rate',[['First mock score',54],['Latest mock score',78]],"return v[0]>0?'Improvement = +'+(v[1]-v[0])+' marks ('+((v[1]-v[0])/v[0]*100).toFixed(1)+'% up).':'First score must be above 0.'"],
['accuracyexam','🎯','Exam Attempt Accuracy',[['Correct answers',42],['Questions attempted',55]],"return v[1]>0?'Accuracy = '+(v[0]/v[1]*100).toFixed(1)+'%.':'Attempted must be above 0.'"],
['negmark','➖','Negative Marking Score',[['Correct answers',42],['Wrong answers',13],['Marks per correct',4],['Penalty per wrong',1]],"return 'Score = '+(v[0]*v[2]-v[1]*v[3])+' marks ('+(v[0]*v[2])+' gained, '+(v[1]*v[3])+' lost).'"],
['syllabusdone','✅','Syllabus Completion Percentage',[['Chapters finished',14],['Total chapters',22]],"return v[1]>0?'Syllabus done = '+(v[0]/v[1]*100).toFixed(1)+'% — '+(v[1]-v[0])+' chapters left.':'Total chapters must be above 0.'"],
['chaptersperday','📅','Chapters Per Day to Finish',[['Chapters remaining',8],['Days left',24]],"return v[1]>0?'Finish '+(v[0]/v[1]).toFixed(2)+' chapters per day (1 chapter every '+(v[1]/v[0]).toFixed(1)+' days).':'Days left must be above 0.'"],
['feeperclass','💸','Coaching Fee Per Class',[['Total fee ₹',24000],['Number of classes',96]],"return v[1]>0?'Fee per class = ₹'+Math.round(v[0]/v[1]).toLocaleString('en-IN')+'.':'Classes must be above 0.'"],
['bookcost','📖','Cost Per Page of a Book',[['Book price ₹',450],['Pages',320]],"return v[1]>0?'Cost per page = ₹'+(v[0]/v[1]).toFixed(2)+'.':'Pages must be above 0.'"],
['readingdays','📗','Days to Finish a Book',[['Pages remaining',260],['Pages read per day',20]],"return v[1]>0?'About '+Math.ceil(v[0]/v[1])+' days at '+v[1]+' pages/day.':'Pages per day must be above 0.'"],
['vocabgoal','🔤','Words Per Day Vocabulary Goal',[['Target new words',600],['Days available',60]],"return v[1]>0?'Learn '+(v[0]/v[1]).toFixed(1)+' new words per day.':'Days must be above 0.'"],
['scholarship','🎓','Scholarship Coverage of Fees',[['Scholarship amount ₹',15000],['Total fees ₹',40000]],"return v[1]>0?'Scholarship covers '+(v[0]/v[1]*100).toFixed(1)+'% — you pay ₹'+(v[1]-v[0]).toLocaleString('en-IN')+'.':'Total fees must be above 0.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 500 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w27'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w27'+s[0]+i,f[0],f[1])}).join('')+btn("w27tool('"+s[0]+"')")+out('w27'+s[0]+'O'));
}).join('')+`</div><script>var W27T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w27tool(id){var s=W27T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w27'+id+i).value)||0);try{document.getElementById('w27'+id+'O').textContent=new Function('v',s[2])(v)}catch(e){document.getElementById('w27'+id+'O').textContent='Check the numbers and try again.'}}</script>`;

/* ---- Wave 88: Games +10 interactive = 350 ---- */
const GAMES=CSS+`<h2>🆕 10 interactive games — 350 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w27gflash','⚡','Flash Addition',`<p id="w27flashQ">Two numbers flash — type their sum.</p><input id="w27flashI" type="number" inputmode="numeric" aria-label="Sum" placeholder="Sum">`+btn('w27flash()','▶ Flash')+btn('w27flashCheck()','Check')+out('w27flashO')),
card('w27gcolour','🎨','Colour Memory Grid',`<p>Watch the lit cells, then tap the same cells.</p><div class="w27cells" id="w27colG"></div>`+btn('w27col()','▶ Start')+out('w27colO')),
card('w27gwordlen','🔤','Longer Word Duel',`<p id="w27wlQ">Which word is longer?</p><div id="w27wlB"></div>`+btn('w27wl()','▶ Start')+out('w27wlO')),
card('w27gtimes','✖️','Times Table Sprint',`<p id="w27ttQ">Answer as many as you can in 30 seconds.</p><input id="w27ttI" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w27ttStart()','▶ Start 30s')+btn('w27ttCheck()','Answer')+out('w27ttO')),
card('w27gguessfruit','🍎','Guess the Fruit Emoji',`<p id="w27gfQ">Which fruit is this?</p><div id="w27gfB"></div>`+btn('w27gf()','▶ Start')+out('w27gfO')),
card('w27gorder','🔢','Smallest to Largest',`<p>Tap the numbers from smallest to largest.</p><div class="w27cells" id="w27ordG"></div>`+btn('w27ord()','▶ Start')+out('w27ordO')),
card('w27gvowel','🅰️','Count the Vowels',`<p id="w27vowQ">How many vowels (a e i o u) are in the word?</p><input id="w27vowI" type="number" inputmode="numeric" aria-label="Vowel count" placeholder="Vowels">`+btn('w27vowNew()','▶ New word')+btn('w27vowCheck()','Check')+out('w27vowO')),
card('w27gcoin','🪙','Heads or Tails Streak',`<p>Call the coin flip. Build the longest streak.</p>`+btn('w27coin(1)','Heads')+btn('w27coin(0)','Tails')+out('w27coinO')),
card('w27gpattern','🔁','What Comes Next Pattern',`<p id="w27patQ">What symbol comes next in the pattern?</p><div id="w27patB"></div>`+btn('w27pat()','▶ Start')+out('w27patO')),
card('w27gtapstar','⭐','Tap the Star Sprint',`<p>Tap the ⭐ as many times as you can in 15 seconds — it jumps after each tap.</p><div class="w27cells" id="w27starG"></div>`+btn('w27starStart()','▶ Start 15s')+out('w27starO'))
].join('')+`</div><script>
function w27o(id,t){document.getElementById(id).textContent=t}
var w27flashSum=0;
function w27flash(){var a=11+Math.floor(Math.random()*89),b=11+Math.floor(Math.random()*89);w27flashSum=a+b;document.getElementById('w27flashQ').textContent=a+' + '+b+' = ?';document.getElementById('w27flashI').value='';w27o('w27flashO','')}
function w27flashCheck(){var v=parseInt(document.getElementById('w27flashI').value,10);w27o('w27flashO',v===w27flashSum?'🎉 Correct — '+w27flashSum+'!':'❌ Sum was '+w27flashSum+'. Press Flash again.')}
var w27colSet=[],w27colGot=0,w27colLive=false;
function w27col(){w27colLive=false;w27colGot=0;w27colSet=[];while(w27colSet.length<4){var p=Math.floor(Math.random()*16);if(w27colSet.indexOf(p)<0)w27colSet.push(p)}var g=document.getElementById('w27colG');g.innerHTML='';for(var i=0;i<16;i++){(function(i){var b=document.createElement('button');b.className='w27cell'+(w27colSet.indexOf(i)>=0?' lit':'');b.textContent='·';b.onclick=function(){if(!w27colLive)return;if(w27colSet.indexOf(i)>=0){b.classList.add('lit');w27colGot++;if(w27colGot>=4)w27o('w27colO','🎉 Perfect memory! Press Start for a new pattern.')}else w27o('w27colO','❌ That cell was not lit. Press Start to retry.')};g.appendChild(b)})(i)}w27o('w27colO','Memorise the lit cells…');setTimeout(function(){g.querySelectorAll('button').forEach(function(b){b.classList.remove('lit')});w27colLive=true;w27o('w27colO','Now tap the 4 cells that were lit.')},1600)}
var W27WORDS=['elephant','cat','computer','sun','butterfly','book','mountain','egg','chocolate','tree','adventure','pen','giraffe','house','kangaroo','fish'];var w27wlS=0;
function w27wl(){var a=W27WORDS[Math.floor(Math.random()*W27WORDS.length)],b=a;while(b===a||b.length===a.length)b=W27WORDS[Math.floor(Math.random()*W27WORDS.length)];document.getElementById('w27wlQ').textContent='Which word is longer?';var box=document.getElementById('w27wlB');box.innerHTML='';[a,b].forEach(function(w){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=w;btn.onclick=function(){var ok=w.length>Math.min(a.length,b.length);if(ok)w27wlS++;w27o('w27wlO',(ok?'✅ ':'❌ ')+a+' ('+a.length+') vs '+b+' ('+b.length+'). Score '+w27wlS);setTimeout(w27wl,800)};box.appendChild(btn)})}
var w27tt={a:0,b:0,score:0,end:0};
function w27ttStart(){w27tt.score=0;w27tt.end=Date.now()+30000;w27ttNext()}
function w27ttNext(){if(Date.now()>=w27tt.end){document.getElementById('w27ttQ').textContent='🏁 Time up!';w27o('w27ttO','Score: '+w27tt.score+' correct. Press Start to play again.');return}w27tt.a=2+Math.floor(Math.random()*11);w27tt.b=2+Math.floor(Math.random()*11);document.getElementById('w27ttQ').textContent=w27tt.a+' × '+w27tt.b+' = ?  ('+Math.ceil((w27tt.end-Date.now())/1000)+'s left)';document.getElementById('w27ttI').value=''}
function w27ttCheck(){if(!w27tt.end||Date.now()>=w27tt.end){w27o('w27ttO','Press Start first.');return}var v=parseInt(document.getElementById('w27ttI').value,10);if(v===w27tt.a*w27tt.b){w27tt.score++;w27o('w27ttO','✅ Score '+w27tt.score)}else w27o('w27ttO','❌ '+w27tt.a+' × '+w27tt.b+' = '+(w27tt.a*w27tt.b)+'. Score '+w27tt.score);w27ttNext()}
var W27FRUIT=[['🍎','Apple'],['🍌','Banana'],['🍇','Grapes'],['🍊','Orange'],['🍉','Watermelon'],['🍍','Pineapple'],['🥭','Mango'],['🍓','Strawberry']];var w27gfS=0;
function w27gf(){var f=W27FRUIT[Math.floor(Math.random()*W27FRUIT.length)];document.getElementById('w27gfQ').textContent='Which fruit is '+f[0]+' ?';var opts=[f[1]];while(opts.length<4){var o=W27FRUIT[Math.floor(Math.random()*W27FRUIT.length)][1];if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(){return Math.random()-.5});var box=document.getElementById('w27gfB');box.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){var ok=o===f[1];if(ok)w27gfS++;w27o('w27gfO',(ok?'✅ ':'❌ Answer: '+f[1]+'. ')+'Score '+w27gfS);setTimeout(w27gf,800)};box.appendChild(btn)})}
var w27ordList=[],w27ordIdx=0,w27ordT=0;
function w27ord(){var set=[];while(set.length<8){var n=2+Math.floor(Math.random()*98);if(set.indexOf(n)<0)set.push(n)}w27ordList=set.slice().sort(function(a,b){return a-b});w27ordIdx=0;w27ordT=Date.now();var g=document.getElementById('w27ordG');g.innerHTML='';set.forEach(function(n){var b=document.createElement('button');b.className='w27cell';b.textContent=n;b.onclick=function(){if(n===w27ordList[w27ordIdx]){b.disabled=true;b.style.opacity=.3;w27ordIdx++;if(w27ordIdx>=8)w27o('w27ordO','🏁 Done in '+((Date.now()-w27ordT)/1000).toFixed(1)+'s!')}else w27o('w27ordO','❌ Next smallest is not '+n+'. Keep going!')};g.appendChild(b)});w27o('w27ordO','Tap smallest first.')}
var W27VOW=['education','banana','computer','umbrella','elephant','orange','library','mountain','aeroplane','chocolate'];var w27vowWord='';
function w27vowNew(){w27vowWord=W27VOW[Math.floor(Math.random()*W27VOW.length)];document.getElementById('w27vowQ').textContent='How many vowels in “'+w27vowWord+'”?';document.getElementById('w27vowI').value='';w27o('w27vowO','')}
function w27vowCheck(){var n=(w27vowWord.match(/[aeiou]/g)||[]).length;var v=parseInt(document.getElementById('w27vowI').value,10);w27o('w27vowO',v===n?'🎉 Correct — '+n+' vowels!':'❌ “'+w27vowWord+'” has '+n+' vowels.')}
var w27coinStreak=0,w27coinBest=0;
function w27coin(call){var flip=Math.random()<.5?1:0;if(flip===call){w27coinStreak++;if(w27coinStreak>w27coinBest)w27coinBest=w27coinStreak;w27o('w27coinO','🪙 '+(flip?'Heads':'Tails')+' — correct! Streak '+w27coinStreak+' (best '+w27coinBest+')')}else{w27o('w27coinO','🪙 '+(flip?'Heads':'Tails')+' — streak ended at '+w27coinStreak+'. Best '+w27coinBest+'.');w27coinStreak=0}}
var W27PAT=[[['🔴','🔵','🔴','🔵','🔴'],'🔵'],[['⭐','⭐','🌙','⭐','⭐'],'🌙'],[['🟢','🟢','🟡','🟢','🟢'],'🟡'],[['🔺','🔻','🔺','🔻','🔺'],'🔻'],[['🍎','🍎','🍌','🍎','🍎'],'🍌']];var w27patS=0;
function w27pat(){var p=W27PAT[Math.floor(Math.random()*W27PAT.length)];document.getElementById('w27patQ').textContent='Next: '+p[0].join(' ')+' ?';var opts=[p[1],'🟣','⬛','❤️'];opts.sort(function(){return Math.random()-.5});var box=document.getElementById('w27patB');box.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){var ok=o===p[1];if(ok)w27patS++;w27o('w27patO',(ok?'✅ ':'❌ Answer: '+p[1]+'. ')+'Score '+w27patS);setTimeout(w27pat,800)};box.appendChild(btn)})}
var w27star={score:0,end:0};
function w27starStart(){w27star.score=0;w27star.end=Date.now()+15000;w27starPlace();w27o('w27starO','Tap the ⭐!')}
function w27starPlace(){var g=document.getElementById('w27starG');if(Date.now()>=w27star.end){g.innerHTML='';w27o('w27starO','🏁 You tapped the star '+w27star.score+' times!');return}var pos=Math.floor(Math.random()*16);g.innerHTML='';for(var i=0;i<16;i++){(function(i){var b=document.createElement('button');b.className='w27cell';b.textContent=i===pos?'⭐':'·';b.onclick=function(){if(i===pos){w27star.score++;w27o('w27starO','⭐ '+w27star.score+' · '+Math.ceil((w27star.end-Date.now())/1000)+'s left');w27starPlace()}};g.appendChild(b)})(i)}}
</script>`;

/* ---- Wave 89: Assistants +10 = 60 ---- */
const ASSIST_SPECS=[
['birthday','🎂','Birthday Wish Writer','Name + age/relation, e.g. Priya, my best friend'],
['condolence','🕊️','Condolence Message Helper','Name + relation, e.g. Sharma family, grandfather'],
['congrats','🎉','Congratulations Message','Person + achievement, e.g. Rahul, passed Class 12'],
['farewell','👋','Farewell Speech Helper','Person + occasion, e.g. Meena ma’am, retirement'],
['welcome','🙏','Welcome Speech Helper','Guest/event, e.g. chief guest, annual day'],
['vote','🗳️','Vote of Thanks Helper','Event + chief guest, e.g. science exhibition, Dr. Verma'],
['introduce','🧑','Self Introduction Builder','Name, class/job, hobby — e.g. Aarav, Class 11 Commerce, cricket'],
['compliment','💐','Compliment Note Writer','Person + quality, e.g. my teacher, always patient'],
['reminder','⏰','Polite Reminder Message','Person + task, e.g. team, submit report by Friday'],
['feedback','📝','Constructive Feedback Helper','Work + one strength, e.g. presentation, clear examples']
];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 60 total</h2><p>Honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w27a'+s[0],s[1],s[2],`<textarea id="w27a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w27assist('"+s[0]+"')",'✨ Generate')+out('w27a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w27assist(id){var v=document.getElementById('w27a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,—-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts.slice(1).join(', ');var cap=function(s){return s.charAt(0).toUpperCase()+s.slice(1)};var out='';
if(id==='birthday')out='🎂 Happy Birthday, '+cap(a)+'!\\n\\nWishing you a year full of health, laughter and success'+(b?' — to '+b+', you make every day brighter':'')+'. May all your dreams come true. Enjoy your special day! 🎉';
else if(id==='condolence')out='Dear '+cap(a)+',\\n\\nI was deeply saddened to hear about your loss'+(b?' of your '+b:'')+'. Please accept my heartfelt condolences. May you find strength and peace in this difficult time. We are with you.\\n\\nWith sympathy,\\n[Your name]';
else if(id==='congrats')out='🎉 Congratulations, '+cap(a)+'!\\n\\n'+(b?'Heartiest congratulations on '+b+'. ':'')+'Your hard work has truly paid off. Wishing you even greater success ahead. Proud of you! 🌟';
else if(id==='farewell')out='Farewell Speech\\n\\nRespected teachers and dear friends, today we bid farewell to '+cap(a)+(b?' on the occasion of '+b:'')+'. Your guidance, kindness and dedication have shaped us. We will miss you, and we wish you happiness and success in the next chapter. Thank you for everything. 🙏';
else if(id==='welcome')out='Welcome Speech\\n\\nGood morning everyone. It is my honour to welcome '+cap(a)+(b?' to our '+b:'')+'. Your presence inspires us all. We look forward to learning from you today. A warm welcome to you, Sir/Madam. 🙏';
else if(id==='vote')out='Vote of Thanks\\n\\nOn behalf of our school/organisation, I thank '+(b?cap(b):'our chief guest')+' for gracing '+a+' with your presence. I also thank our teachers, participants and everyone who made this event a success. Thank you all. 🙏';
else if(id==='introduce')out='Hello everyone,\\n\\nMy name is '+cap(a)+(b?'. I am '+b:'')+'. I am a hardworking and curious person who loves learning new things. I look forward to working and growing with all of you. Thank you.';
else if(id==='compliment')out='Dear '+cap(a)+',\\n\\nI just wanted to say thank you. '+(b?'You are '+b+', and it truly makes a difference. ':'Your efforts truly make a difference. ')+'People like you make the world kinder. Keep shining! 💐';
else if(id==='reminder')out='Hello '+cap(a)+',\\n\\nA gentle reminder: '+(b?b:'the pending task')+'. Please let me know if you need any help. Thank you for your time. 🙏';
else if(id==='feedback')out='Feedback on '+a+':\\n\\n✅ Strength: '+(b?b:'clear effort and structure')+'.\\n🔧 To improve: add one real example and check the ending once more.\\n🌟 Overall: good work — with small polish it will be excellent.';
document.getElementById('w27a'+id+'O').textContent=out;}
</script>`;

/* ---- Wave 90: Communities +10 pages = 74 ---- */
const NEW_COMMUNITIES=[
['sketching-doodles','Sketching & Doodles','✏️','Sketching','Daily sketching, doodles and drawing practice for every level.','Pencil basics, shading, sketchbook habits and friendly feedback on your art.'],
['board-games-cafe','Tabletop & Card Games','🃏','Tabletop Games','Board games, card games and tabletop strategy talk.','Rules help, game recommendations, house rules and match stories.'],
['home-gardening-tips','Balcony Gardening','🪴','Balcony Gardening','Small-space gardening — balconies, terraces and windowsills.','Herbs, vegetables in pots, watering schedules and pest help.'],
['study-music','Focus & Study Music','🎧','Study Music','Lo-fi, instrumental and focus playlists for deep study.','Share playlists, Pomodoro routines and distraction-free setups.'],
['local-food-walks','Street Food Lovers','🍜','Street Food','Street food discoveries, city food walks and hidden stalls.','Best chaat, momos, dosa and local specialties — hygiene tips included.'],
['comic-manga','Comics & Manga','📚','Comics','Comics, manga, webtoons and graphic novels discussion.','Recommendations, reading order help and spoiler-safe reviews.'],
['home-workouts','Home Workouts','🏠','Home Workouts','No-equipment workouts you can do in a small room.','Bodyweight routines, form tips and consistency challenges. Not medical advice.'],
['language-exchange-hindi','Hindi Language Exchange','🇮🇳','Hindi Exchange','Practise Hindi conversation with friendly partners.','Daily phrases, pronunciation help and culture notes. Keep it respectful.'],
['retro-gaming','Retro Gaming','🕹️','Retro Gaming','Classic consoles, pixel art and gaming nostalgia.','Favourite retro titles, emulation talk (legal copies only) and high scores.'],
['mindful-mornings','Mindful Mornings','🌅','Mindful Mornings','Calm morning routines, journaling and slow starts.','Habit ideas, gratitude practice and screen-free first hours.']
];

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('500 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 500 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 500 free everyday tools';
    t.desc='500 free on-device tools with instant search filter: pass percentage, distinction rate, marks needed for target percent, percentile, negative marking score, syllabus completion, chapters per day, coaching fee per class and scholarship coverage. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('350 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 350 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 350 free playable games';
    g.desc='350 free browser games with instant search filter: flash addition, colour memory grid, longer word duel, times table sprint, guess the fruit, smallest to largest, count the vowels, coin streak, pattern next and tap the star sprint. No download, no login, no gambling.';
  }
  const a=SEO_PAGES['/assistants/'];
  if(a&&!(a.extra||'').includes('60 total')){
    a.extra=(a.extra||'')+ASSIST;
    a.title='ZEProX AI Assistants — 60 Instant On-Device Helpers';
    a.h1='🤖 AI Assistants — 60 instant helpers';
    a.desc='60 free instant assistants on your device: birthday wishes, condolence messages, congratulations, farewell and welcome speeches, vote of thanks, self introduction, compliments, reminders and feedback. Honest rule-based helpers, not an LLM.';
  }
  const ai=SEO_PAGES['/ai/'];
  if(ai&&ai.extra)ai.extra=ai.extra.replace(/50 instant assistants/g,'60 instant assistants').replace(/50 free instant assistants/g,'60 free instant assistants');
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('74 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 74 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 74 free interest communities: cricket, gaming, music, anime, sketching, street food, comics, retro gaming, mindful mornings and more. Anonymous rooms, no login. Adults 18+.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/340 games/g,'350 games').replace(/480 on-device tools/g,'500 on-device tools').replace(/480 everyday tools/g,'500 everyday tools').replace(/480 free tools/g,'500 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'350 games').replace(/\d+ free tools/g,'500 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w27'))s.extra=(s.extra||'')+`<script>/*zx-search-w27*/try{IDX.push({t:'Tools — 500 free tools',u:'/tools/'},{t:'Games — 350 playable games',u:'/games/'},{t:'AI Assistants — 60 instant helpers',u:'/assistants/'},{t:'Communities — 74 interest communities',u:'/communities/'},{t:'Pass percentage calculator',u:'/tools/#w27passpct'},{t:'Negative marking score calculator',u:'/tools/#w27negmark'},{t:'Times table sprint game',u:'/games/#w27gtimes'},{t:'Birthday wish writer',u:'/assistants/#w27abirthday'},{t:'Street Food community',u:'/communities/local-food-walks/'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
