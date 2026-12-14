'use strict';
/* Infinity 2.0 Waves 63-66 (STAGING): Tools+20 (=380), interactive Games+10 (=280),
   Assistants+10 (=40), Stories+2 (=6 adventures). On-device, estimates labelled, points only. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}.w21cells{display:grid;gap:6px}.w21cell{min-height:48px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:inherit;font-weight:800;cursor:pointer;font-size:18px}.w21cell.done{background:#14532d}.w21cell.lit{background:#F0C419;color:#14121D}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 63: Tools +20 = 380 ---- */
const TOOL_SPECS=[
['sicomp','📊','Simple vs Compound Interest',[['Principal ₹',100000],['Rate %/yr',8],['Years',10]],"var si=v[0]*(1+v[1]/100*v[2]),ci=v[0]*Math.pow(1+v[1]/100,v[2]);return 'Simple ≈ ₹'+Math.round(si).toLocaleString('en-IN')+' · Compound ≈ ₹'+Math.round(ci).toLocaleString('en-IN')+' · Compound earns ₹'+Math.round(ci-si).toLocaleString('en-IN')+' more (estimate).'"],
['emiratio','🧾','EMI to Income Ratio',[['Monthly income ₹',80000],['Total EMIs ₹/month',25000]],"var r=v[1]/v[0]*100;return 'EMIs are '+r.toFixed(1)+'% of income'+(r<=30?' — generally comfortable zone.':r<=50?' — stretch zone, be careful.':' — high burden, risky.')+' (general guide, not financial advice).'"],
['creditutil','💳','Credit Card Utilisation',[['Card limit ₹',200000],['Amount used ₹',60000]],"var r=v[1]/v[0]*100;return 'Utilisation '+r.toFixed(1)+'%'+(r<30?' — under 30%, healthier for credit score.':' — above 30%; paying down can help your score.')+' (general info).'"],
['emergcover','🛟','Emergency Fund Cover',[['Savings ₹',300000],['Monthly expenses ₹',40000]],"return 'Your savings cover ≈ '+(v[0]/v[1]).toFixed(1)+' months of expenses (many guides suggest 3–6 months).'"],
['rentcompare','🏘️','Rent Hike Comparison',[['Current rent ₹',15000],['Hike %/yr',5],['Years',5]],"var r=v[0]*Math.pow(1+v[1]/100,v[2]);return 'Rent in '+v[2]+' years ≈ ₹'+Math.round(r).toLocaleString('en-IN')+'/month at '+v[1]+'% yearly hikes (estimate).'"],
['applianceyr','🔌','Appliance Yearly Cost',[['Watts',1500],['Hours/day',3],['Rate ₹/unit',7]],"var u=v[0]/1000*v[1]*365;return '≈ '+Math.round(u)+' units/year → ₹'+Math.round(u*v[2]).toLocaleString('en-IN')+'/year (estimate).'"],
['solargen','☀️','Solar Units Generated',[['System kW',3],['Sun hours/day',5],['Days',30]],"var u=v[0]*v[1]*v[2]*0.8;return '≈ '+Math.round(u)+' units in '+v[2]+' days (80% efficiency estimate; weather varies).'"],
['raintank','🌧️','Rainwater Tank Size',[['Roof area sq ft',1000],['Rainfall mm',50]],"var l=v[0]*0.0929*v[1]*0.8;return 'One '+v[1]+'mm rain on this roof ≈ '+Math.round(l).toLocaleString('en-IN')+' litres collected (80% runoff estimate).'"],
['brickwall','🧱','Bricks for a Wall',[['Wall length ft',20],['Height ft',10],['Wall thickness inches (4.5 or 9)',9]],"var vol=v[0]*v[1]*v[2]/12,bricks=vol*13.5;return '≈ '+Math.ceil(bricks).toLocaleString('en-IN')+' standard bricks + mortar (rough estimate; wastage extra).'"],
['floorbox','🪵','Flooring Boxes Needed',[['Room length ft',12],['Width ft',10],['Sq ft per box',20]],"var a=v[0]*v[1];return a+' sq ft → '+Math.ceil(a*1.1/v[2])+' boxes including 10% cutting wastage.'"],
['fencepost','🚧','Fence Posts Needed',[['Fence length ft',100],['Gap between posts ft',8]],"return '≈ '+(Math.ceil(v[0]/v[1])+1)+' posts (including both end posts) for '+v[0]+' ft.'"],
['soilbags','🌱','Garden Soil Bags',[['Bed length ft',8],['Width ft',4],['Soil depth inches',6],['Litres per bag',40]],"var l=v[0]*v[1]*v[2]/12*28.3;return 'Bed volume ≈ '+Math.round(l)+' litres → '+Math.ceil(l/v[3])+' bags of '+v[3]+'L.'"],
['poolvol','🏊','Pool Water Volume',[['Length m',10],['Width m',5],['Average depth m',1.5]],"var l=v[0]*v[1]*v[2]*1000;return '≈ '+Math.round(l).toLocaleString('en-IN')+' litres ('+(l/1000).toFixed(1)+' kL) of water.'"],
['cycling','🚴','Cycling Calories',[['Weight kg',65],['Minutes',45],['Speed km/h',16]],"var met=v[2]<12?4:v[2]<19?6.8:10;return '≈ '+Math.round(met*v[0]*v[1]/60)+' kcal (MET estimate, not medical advice).'"],
['swimlaps','🏊‍♀️','Swimming Laps to Distance',[['Pool length m',25],['Target distance m',1000]],"return Math.ceil(v[1]/v[0])+' lengths of a '+v[0]+'m pool = '+v[1]+'m (there-and-back = '+Math.ceil(v[1]/v[0]/2)+' laps).'"],
['cgpa','🎓','CGPA to Percentage',[['CGPA (out of 10)',8.5]],"return '≈ '+(v[0]*9.5).toFixed(1)+'% using the common ×9.5 conversion (your board/university formula may differ).'"],
['attendneed','📅','Classes Needed for 75%',[['Classes held so far',80],['Classes attended',52],['Target %',75]],"var need=Math.ceil((v[2]/100*v[0]-v[1])/(1-v[2]/100));return need<=0?'You are already at/above '+v[2]+'% ('+(v[1]/v[0]*100).toFixed(1)+'%).':'Attend the next ≈ '+need+' classes in a row to reach '+v[2]+'% (if no classes are missed).'"],
['backuptime','💾','Backup / Transfer Time',[['Data GB',50],['Speed Mbps',100]],"var sec=v[0]*8000/v[1];return '≈ '+(sec>=3600?(sec/3600).toFixed(1)+' hours':Math.round(sec/60)+' minutes')+' at a steady '+v[1]+' Mbps (real speeds vary).'"],
['batterywh','🔋','Battery Watt-Hours',[['Voltage V',12],['Capacity Ah',100]],"return v[0]+'V × '+v[1]+'Ah = '+(v[0]*v[1])+' Wh ≈ '+(v[0]*v[1]/1000).toFixed(2)+' kWh stored energy.'"],
['ledsave','💡','LED Bulb Savings',[['Old bulb watts',60],['LED watts',9],['Hours/day',6],['Rate ₹/unit',7]],"var save=(v[0]-v[1])/1000*v[2]*365;return 'Saves ≈ '+Math.round(save)+' units/year → ₹'+Math.round(save*v[3]).toLocaleString('en-IN')+'/year per bulb (estimate).'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 380 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w21'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w21'+s[0]+i,f[0],f[1])}).join('')+btn("w21tool('"+s[0]+"')")+out('w21'+s[0]+'O'));
}).join('')+`</div><script>var W21T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w21tool(id){var s=W21T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w21'+id+i).value)||0);try{document.getElementById('w21'+id+'O').textContent=new Function('v',s[2])(v)}catch(e){document.getElementById('w21'+id+'O').textContent='Check your numbers and try again.'}}</script>`;

/* ---- Wave 64: Interactive games +10 = 280 ---- */
const GAMES=CSS+`<h2>🆕 10 interactive games — 280 total</h2><p>Real playable games, not quizzes. Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w21ggreen','🟢','Green Light Reaction','<p>Wait for green, then tap as fast as you can. Tapping early restarts!</p><div class="w21cells" style="grid-template-columns:1fr"><button class="w21cell" id="w21greenB" style="min-height:90px;font-size:24px">Tap Start</button></div>'+btn('w21greenStart()','Start')+out('w21greenO')),
card('w21gpairs','🃏','Emoji Pairs Memory','<p>Find all 6 matching pairs in as few flips as possible.</p><div class="w21cells" id="w21pairsG" style="grid-template-columns:repeat(4,1fr)"></div>'+btn('w21pairsNew()','New game')+out('w21pairsO')),
card('w21gorder','🔢','Tap 1 to 12','<p>Tap the numbers in order 1 → 12 as fast as you can.</p><div class="w21cells" id="w21orderG" style="grid-template-columns:repeat(4,1fr)"></div>'+btn('w21orderNew()','Start')+out('w21orderO')),
card('w21gunscramble','🔀','Unscramble Words','<p>Unscramble the word. 5 words per round.</p><p id="w21unQ" style="font-size:28px;font-weight:900;letter-spacing:3px"></p><input id="w21unA" aria-label="Your answer" placeholder="Type the word">'+btn('w21unStart()','Start')+btn('w21unCheck()','Check')+out('w21unO')),
card('w21gtf','✔️','True or False Maths','<p>Is the maths statement true? 30 seconds!</p><p id="w21tfQ" style="font-size:26px;font-weight:900"></p>'+btn('w21tfStart()','Start')+btn('w21tfAns(true)','✔ True')+btn('w21tfAns(false)','✘ False')+out('w21tfO')),
card('w21gtarget','🎯','Moving Target','<p>Tap the ⭐ wherever it appears. 30 seconds!</p><div class="w21cells" id="w21tgtG" style="grid-template-columns:repeat(5,1fr)"></div>'+btn('w21tgtStart()','Start')+out('w21tgtO')),
card('w21ghotcold','🌡️','Hot or Cold Treasure','<p>Treasure is hidden in one of 25 squares. Each tap tells you hotter or colder.</p><div class="w21cells" id="w21hcG" style="grid-template-columns:repeat(5,1fr)"></div>'+btn('w21hcNew()','New treasure')+out('w21hcO')),
card('w21gdice','🎲','Dice Sum Guess','<p>Guess the sum of two dice (2–12), then roll. Exact guess = 10 points, off by one = 3.</p>'+num('w21diceA','Your guess 2-12',7)+btn('w21diceRoll()','Roll dice')+out('w21diceO')),
card('w21gletter','🔎','Letter Hunt','<p>Find and tap every target letter in the grid. 45 seconds!</p><p id="w21letT" style="font-size:22px;font-weight:900"></p><div class="w21cells" id="w21letG" style="grid-template-columns:repeat(6,1fr)"></div>'+btn('w21letStart()','Start')+out('w21letO')),
card('w21gevenodd','⚡','Even or Odd Sprint','<p>Even or odd? Answer fast — 30 seconds!</p><p id="w21eoQ" style="font-size:34px;font-weight:900"></p>'+btn('w21eoStart()','Start')+btn('w21eoAns(0)','Even')+btn('w21eoAns(1)','Odd')+out('w21eoO'))
].join('')+`</div><script>
function w21o(id,t){document.getElementById(id).textContent=t}
/* Green light */var w21green={state:'idle',t0:0,timer:null,best:null};
function w21greenStart(){var b=document.getElementById('w21greenB');clearTimeout(w21green.timer);w21green.state='wait';b.textContent='Wait for green…';b.style.background='#7f1d1d';w21o('w21greenO','');w21green.timer=setTimeout(function(){w21green.state='go';w21green.t0=Date.now();b.textContent='TAP!';b.style.background='#14532d'},1200+Math.random()*2800)}
document.getElementById('w21greenB').onclick=function(){var b=this;if(w21green.state==='wait'){clearTimeout(w21green.timer);w21green.state='idle';b.textContent='Too early! Tap Start';b.style.background='';w21o('w21greenO','❌ Too early — wait for green.')}else if(w21green.state==='go'){var ms=Date.now()-w21green.t0;w21green.state='idle';if(w21green.best===null||ms<w21green.best)w21green.best=ms;b.textContent=ms+' ms';b.style.background='';w21o('w21greenO','⚡ '+ms+' ms · Best '+w21green.best+' ms')}};
/* Emoji pairs */var w21pairs={open:[],found:0,flips:0,lock:false};
function w21pairsNew(){var icons=['🍎','🚀','🐶','🎸','🌸','⚽'];var deck=icons.concat(icons).sort(function(){return Math.random()-.5});w21pairs={open:[],found:0,flips:0,lock:false};var g=document.getElementById('w21pairsG');g.innerHTML='';deck.forEach(function(ic){var b=document.createElement('button');b.className='w21cell';b.textContent='❓';b.dataset.icon=ic;b.onclick=function(){if(w21pairs.lock||b.classList.contains('done')||w21pairs.open.indexOf(b)>-1)return;b.textContent=ic;w21pairs.open.push(b);w21pairs.flips++;if(w21pairs.open.length===2){var a=w21pairs.open[0],c=w21pairs.open[1];w21pairs.open=[];if(a.dataset.icon===c.dataset.icon){a.classList.add('done');c.classList.add('done');w21pairs.found++;w21o('w21pairsO','Pairs found '+w21pairs.found+'/6 · Flips '+w21pairs.flips+(w21pairs.found===6?' 🏁 Finished!':''))}else{w21pairs.lock=true;setTimeout(function(){a.textContent='❓';c.textContent='❓';w21pairs.lock=false},700)}}};g.appendChild(b)});w21o('w21pairsO','Find 6 pairs!')}
w21pairsNew();
/* Tap 1-12 */var w21order={next:1,t0:0};
function w21orderNew(){w21order.next=1;w21order.t0=Date.now();var nums=[1,2,3,4,5,6,7,8,9,10,11,12].sort(function(){return Math.random()-.5});var g=document.getElementById('w21orderG');g.innerHTML='';nums.forEach(function(n){var b=document.createElement('button');b.className='w21cell';b.textContent=n;b.onclick=function(){if(n===w21order.next){b.classList.add('done');b.disabled=true;w21order.next++;if(w21order.next>12)w21o('w21orderO','🏁 Done in '+((Date.now()-w21order.t0)/1000).toFixed(1)+'s!');else w21o('w21orderO','Next: '+w21order.next)}else w21o('w21orderO','❌ Tap '+w21order.next+' first!')};g.appendChild(b)});w21o('w21orderO','Tap 1 first!')}
w21orderNew();
/* Unscramble */var w21un={words:['PLANET','GARDEN','SCHOOL','CRICKET','RAINBOW','JOURNEY','CAPITAL','TEACHER'],i:0,score:0,cur:''};
function w21unShow(){w21un.cur=w21un.words[w21un.i%w21un.words.length];var s=w21un.cur.split('').sort(function(){return Math.random()-.5}).join('');if(s===w21un.cur)s=s.split('').reverse().join('');document.getElementById('w21unQ').textContent=s;w21o('w21unO','Word '+(w21un.i+1)+' of 5 · Score '+w21un.score)}
function w21unStart(){w21un.words.sort(function(){return Math.random()-.5});w21un.i=0;w21un.score=0;document.getElementById('w21unA').value='';w21unShow()}
function w21unCheck(){var a=document.getElementById('w21unA').value.trim().toUpperCase();document.getElementById('w21unA').value='';if(a===w21un.cur)w21un.score++;w21un.i++;if(w21un.i>=5){document.getElementById('w21unQ').textContent='🏁';w21o('w21unO','Final score '+w21un.score+'/5');return}w21unShow()}
w21unStart();
/* True/false maths */var w21tf={ans:true,score:0,end:0};
function w21tfQ(){var a=3+Math.floor(Math.random()*20),b=3+Math.floor(Math.random()*20),real=a+b,shown=Math.random()<.5?real:real+(Math.random()<.5?2:-3);w21tf.ans=(shown===real);document.getElementById('w21tfQ').textContent=a+' + '+b+' = '+shown}
function w21tfStart(){w21tf.score=0;w21tf.end=Date.now()+30000;w21tfQ();w21o('w21tfO','Go! 30 seconds.')}
function w21tfAns(x){if(Date.now()>w21tf.end){w21o('w21tfO','🏁 Score '+w21tf.score+'. Start again!');return}if(x===w21tf.ans)w21tf.score++;w21o('w21tfO','Score '+w21tf.score+' · '+Math.ceil((w21tf.end-Date.now())/1000)+'s left');w21tfQ()}
/* Moving target */var w21tgt={pos:-1,score:0,end:0};
function w21tgtDraw(){var g=document.getElementById('w21tgtG');g.innerHTML='';for(var i=0;i<25;i++){(function(i){var b=document.createElement('button');b.className='w21cell';b.textContent=i===w21tgt.pos?'⭐':'·';b.onclick=function(){if(Date.now()>w21tgt.end)return;if(i===w21tgt.pos){w21tgt.score++;w21tgt.pos=Math.floor(Math.random()*25);w21tgtDraw()}w21o('w21tgtO','Score '+w21tgt.score+' · '+Math.max(0,Math.ceil((w21tgt.end-Date.now())/1000))+'s left')};g.appendChild(b)})(i)}}
function w21tgtStart(){w21tgt.score=0;w21tgt.end=Date.now()+30000;w21tgt.pos=Math.floor(Math.random()*25);w21tgtDraw();w21o('w21tgtO','Go! Tap the ⭐');setTimeout(function(){w21o('w21tgtO','🏁 Final score '+w21tgt.score)},30100)}
w21tgtDraw();
/* Hot or cold */var w21hc={pos:0,taps:0,last:null};
function w21hcNew(){w21hc.pos=Math.floor(Math.random()*25);w21hc.taps=0;w21hc.last=null;var g=document.getElementById('w21hcG');g.innerHTML='';for(var i=0;i<25;i++){(function(i){var b=document.createElement('button');b.className='w21cell';b.textContent='❔';b.onclick=function(){w21hc.taps++;var d=Math.abs(Math.floor(i/5)-Math.floor(w21hc.pos/5))+Math.abs(i%5-w21hc.pos%5);if(d===0){b.textContent='💎';b.classList.add('done');w21o('w21hcO','🎉 Treasure found in '+w21hc.taps+' taps!')}else{b.textContent=d<=2?'🔥':d<=4?'🌤️':'🧊';w21o('w21hcO',(w21hc.last===null?'':d<w21hc.last?'Hotter! ':d>w21hc.last?'Colder! ':'Same distance. ')+'Taps '+w21hc.taps)}w21hc.last=d};g.appendChild(b)})(i)}w21o('w21hcO','Tap a square to start searching.')}
w21hcNew();
/* Dice sum */var w21dice={score:0,rolls:0};
function w21diceRoll(){var guess=Math.min(12,Math.max(2,+document.getElementById('w21diceA').value||7));var d1=1+Math.floor(Math.random()*6),d2=1+Math.floor(Math.random()*6),sum=d1+d2;w21dice.rolls++;var pts=sum===guess?10:Math.abs(sum-guess)===1?3:0;w21dice.score+=pts;w21o('w21diceO','🎲 '+d1+' + '+d2+' = '+sum+' · You guessed '+guess+' → +'+pts+' points · Total '+w21dice.score+' in '+w21dice.rolls+' rolls (points only)');}
/* Letter hunt */var w21let={target:'A',left:0,end:0,found:0};
function w21letStart(){var letters='ABCDEFGHJKLMNPRSTUVXYZ';w21let.target=letters[Math.floor(Math.random()*letters.length)];w21let.found=0;w21let.end=Date.now()+45000;var cells=[];w21let.left=0;for(var i=0;i<36;i++){var ch=Math.random()<.22?w21let.target:letters[Math.floor(Math.random()*letters.length)];if(ch===w21let.target)w21let.left++;cells.push(ch)}document.getElementById('w21letT').textContent='Find every: '+w21let.target+' ('+w21let.left+' hidden)';var g=document.getElementById('w21letG');g.innerHTML='';cells.forEach(function(ch){var b=document.createElement('button');b.className='w21cell';b.textContent=ch;b.onclick=function(){if(Date.now()>w21let.end||b.classList.contains('done'))return;if(ch===w21let.target){b.classList.add('done');w21let.found++;w21o('w21letO','Found '+w21let.found+'/'+w21let.left+(w21let.found>=w21let.left?' 🏁 All found!':''))}else w21o('w21letO','❌ That is '+ch+', find '+w21let.target)};g.appendChild(b)});w21o('w21letO','Go! 45 seconds.')}
/* Even/odd */var w21eo={n:0,score:0,end:0};
function w21eoQ(){w21eo.n=2+Math.floor(Math.random()*998);document.getElementById('w21eoQ').textContent=w21eo.n}
function w21eoStart(){w21eo.score=0;w21eo.end=Date.now()+30000;w21eoQ();w21o('w21eoO','Go! 30 seconds.')}
function w21eoAns(x){if(Date.now()>w21eo.end){w21o('w21eoO','🏁 Score '+w21eo.score+'. Start again!');return}if(w21eo.n%2===x)w21eo.score++;w21o('w21eoO','Score '+w21eo.score+' · '+Math.ceil((w21eo.end-Date.now())/1000)+'s left');w21eoQ()}
</script>`;

/* ---- Wave 65: Assistants +10 = 40 ---- */
const ASSIST_SPECS=[
['bio','👤','Bio Writer','Your name + what you do, e.g. Aarav, Class 11 commerce student'],
['username','🆔','Username Ideas','Your name or interest, e.g. cricket fan Shivam'],
['slogan','📣','Slogan Maker','Brand or cause, e.g. home-made snacks'],
['timetable','🗓️','Study Timetable Builder','Subjects, comma separated, e.g. Accounts, Business, Economics'],
['revq','❔','Revision Questions Maker','Topic, e.g. theory base of accounting'],
['interview','🎙️','Interview Answer Skeleton','Job or role, e.g. shop assistant'],
['thanks','🙏','Thank-You Note Writer','Who + why, e.g. teacher — helped me before exams'],
['apology','💬','Apology Note Writer','Who + what happened, e.g. friend — missed your birthday'],
['invite','✉️','Invitation Text Maker','Event + date, e.g. birthday dinner, Sunday 7pm'],
['eventcheck','✅','Event Checklist Builder','Event type, e.g. school function, birthday party']
];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 40 total</h2><p>Still honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w21a'+s[0],s[1],s[2],`<textarea id="w21a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w21assist('"+s[0]+"')",'✨ Generate')+out('w21a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w21assist(id){var v=document.getElementById('w21a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,—-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts.slice(1).join(', ');var cap=function(s){return s.charAt(0).toUpperCase()+s.slice(1)};var out='';
if(id==='bio')out='Hi, I am '+cap(a)+(b?' — '+b:'')+'.\\nI enjoy learning new things, meeting kind people and building small useful projects.\\nAlways happy to chat about studies, ideas and everyday life. 🌱';
else if(id==='username'){var base=a.toLowerCase().replace(/[^a-z0-9 ]/g,'').split(' ').filter(Boolean);var w=base[0]||'zeo',w2=base[1]||'star';out=[w+'_'+w2,w2+'.'+w,'the'+cap(w),w+'official',w+'x'+w2,w+'_'+Math.floor(10+Math.random()*89),w2+'with'+cap(w),'its'+cap(w)].join('\\n')+'\\n(Check availability on the platform; never reuse your password in a username.)'}
else if(id==='slogan')out='1. '+cap(a)+', made with heart.\\n2. Small start, big taste — '+a+'.\\n3. '+cap(a)+': simple, honest, yours.\\n4. Try '+a+' once, remember it always.\\n5. '+cap(a)+' — because you deserve better.';
else if(id==='timetable'){var subs=parts.length?parts:['Subject 1','Subject 2','Subject 3'];out='Daily study plan (adjust times to your day):\\n';subs.forEach(function(s,i){out+='• Block '+(i+1)+' (45 min): '+cap(s)+' — learn + 5 practice questions\\n'});out+='• Final block (20 min): revise today\\'s notes + write 3 things you learned\\nRest 10 minutes between blocks. Sunday: weekly revision only.'}
else if(id==='revq')out='Revision questions on '+v+':\\n1. Define '+v+' in your own words.\\n2. List its main features/parts with examples.\\n3. How is it different from the nearest related topic?\\n4. Write one real-life example.\\n5. What are 3 common mistakes students make here?\\n6. Explain it to a friend in 2 minutes without notes.';
else if(id==='interview')out='Interview skeleton for '+v+':\\n• Tell me about yourself → Past (1 line) + Present skills + Why this role.\\n• Why should we pick you? → 2 strengths with small examples.\\n• A difficult situation? → Problem → What you did → Result.\\n• Your questions for them → Training? Team size? Growth?\\nPractise aloud; keep answers honest and short.';
else if(id==='thanks')out='Dear '+cap(a)+',\\n\\nThank you so much'+(b?' for '+b:'')+'. Your help truly made a difference, and I will not forget your kindness.\\n\\nWith gratitude,\\n[Your name]';
else if(id==='apology')out='Dear '+cap(a)+',\\n\\nI am really sorry'+(b?' that '+b:'')+'. It was my mistake and I understand how you must have felt. I will be more careful, and I hope we can make it right.\\n\\nSorry again,\\n[Your name]';
else if(id==='invite')out='🎉 You are invited!\\n\\nJoin us for '+a+(b?' — '+b:'')+'.\\nGood food, good people and lots of laughter. Please come and celebrate with us!\\n\\nKindly confirm so we can plan. See you there! ✨';
else if(id==='eventcheck')out='Checklist for '+v+':\\n☐ Date, time and venue fixed\\n☐ Guest list + invitations sent\\n☐ Budget decided\\n☐ Food and drinks planned\\n☐ Music / programme ready\\n☐ Decorations and seating\\n☐ Photos arrangement\\n☐ Backup plan for weather/power\\n☐ Thank-you messages after the event';
document.getElementById('w21a'+id+'O').textContent=out;}
</script>`;

/* ---- Wave 66: Stories +2 = 6 adventures ---- */
const STORIES_DATA={
garden:{title:'🌻 The Clockmaker’s Garden',nodes:{
start:{t:'Old clockmaker Dev keeps a garden where every flower blooms at a different hour. One morning, the noon sunflower refuses to open.',c:[['Check the garden clock','clock'],['Talk to the sunflower','talk']]},
clock:{t:'The garden clock is stuck at 11:59. A tiny brass key is missing from its back.',c:[['Search the potting shed','shed'],['Ask the sparrows','sparrows']]},
talk:{t:'You kneel by the sunflower. “I am saving my bloom for someone special,” it whispers.',c:[['Ask who','who'],['Check the garden clock','clock']]},
who:{t:'“The rain,” says the sunflower. “It has not visited in weeks.” Just then, clouds gather on the horizon.',c:[['Wait for the rain','rain'],['Fetch water from the well','well']]},
shed:{t:'In the shed you find the brass key inside a teapot — Dev’s favourite hiding place.',c:[['Wind the garden clock','wind']]},
sparrows:{t:'The sparrows chirp and hop toward the potting shed, looking back to make sure you follow.',c:[['Follow the sparrows','shed']]},
wind:{t:'You wind the clock. It chimes twelve, and every flower in the garden opens at once — a rainbow at noon.',c:[['Call Dev to see','end1'],['Dance among the flowers','end2']]},
rain:{t:'The first raindrops fall. The sunflower opens wide, drinking the rain, glowing gold against the grey sky.',c:[['Stand in the rain and smile','end3']]},
well:{t:'You carry two buckets from the well and water the whole garden. The sunflower blooms for you instead.',c:[['Thank the sunflower','end2']]},
end1:{t:'Dev laughs with tears in his eyes. “Fifty years, and this garden still surprises me.” He gives you a packet of sunflower seeds. THE END 🌟',c:[['Read again','start']]},
end2:{t:'You spend the afternoon among the blooms, and Dev teaches you how every flower keeps its own time. THE END 🌟',c:[['Read again','start']]},
end3:{t:'The rain waters every root, and by evening the garden smells of wet earth and honey. The sunflower bows to you. THE END 🌟',c:[['Read again','start']]}
}},
boat:{title:'⛵ The Paper Boat Postman',nodes:{
start:{t:'After the monsoon rain, Meera folds a paper boat and writes on it: “To whoever needs a friend.” She sets it sailing down the street stream.',c:[['Follow the boat','follow'],['Wave it goodbye','wave']]},
follow:{t:'The boat sails past the bakery, where old Mr. Rao fishes it out, reads the note, and smiles for the first time in days.',c:[['Say hello to Mr. Rao','rao'],['Hide and watch','watch']]},
wave:{t:'The boat rounds the corner and disappears. That evening, a paper boat arrives at Meera’s gate with a reply: “Thank you. — A friend.”',c:[['Write another boat','another'],['Show it to mother','mother']]},
rao:{t:'“I used to sail these with my brother,” Mr. Rao says. He folds a second boat and they race them to the bridge.',c:[['Race to the bridge','race']]},
watch:{t:'Mr. Rao carefully dries the boat, writes something inside, and sets it sailing again — toward Meera’s house.',c:[['Run home to meet it','wave']]},
another:{t:'Meera launches a whole fleet: boats for the lonely, the new student, the tired shopkeeper. The street stream becomes a river of kindness.',c:[['Invite neighbours to join','end1']]},
mother:{t:'Mother reads the reply and quietly folds her own boat: “For my childhood friend, wherever she is.”',c:[['Sail both boats together','end2']]},
race:{t:'Mr. Rao’s boat wins by a nose. He declares Meera “Chief Postman of Paper Boats” and gives her a mango from his tree.',c:[['Accept the title proudly','end3']]},
end1:{t:'By Sunday, twenty neighbours are sailing paper boats with kind notes. The street has never felt so close. THE END 🌟',c:[['Read again','start']]},
end2:{t:'Two boats sail side by side into the sunset stream. Some messages travel farther than we know. THE END 🌟',c:[['Read again','start']]},
end3:{t:'Meera pins the title on her wall. Every rain now means one thing: the post must sail. THE END 🌟',c:[['Read again','start']]}
}}
};
const STORIES=CSS+`<div class="card"><h2>🆕 2 new interactive stories — 6 adventures</h2><p>Original ZEProX choose-your-own-adventures. Your choices steer the ending; replay for different endings.</p><div class="u-grid">`+
Object.keys(STORIES_DATA).map(function(k){return card('w21story-'+k,'📖',STORIES_DATA[k].title.replace(/^\S+\s/,''),'<p id="w21story-'+k+'T"></p><div id="w21story-'+k+'B"></div>')}).join('')+
`</div></div><script>var W21ST=${JSON.stringify(STORIES_DATA)};
Object.keys(W21ST).forEach(function(k){function show(node){var n=W21ST[k].nodes[node];document.getElementById('w21story-'+k+'T').textContent=n.t;var b=document.getElementById('w21story-'+k+'B');b.innerHTML='';n.c.forEach(function(c){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=c[0];btn.onclick=function(){show(c[1])};b.appendChild(btn)})}show('start')});
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/']; if(t&&!(t.extra||'').includes('380 total')){t.extra=(t.extra||'')+TOOLS;t.title='Free Online Tools — 380 Calculators & Utilities | ZEProX';t.h1='🛠️ ZEProX Tools — 380 free everyday tools';t.desc='380 free on-device tools with instant search filter: simple vs compound interest, EMI ratio, credit utilisation, emergency fund, solar generation, bricks, flooring, CGPA, attendance and LED savings. No login.';}
  const g=SEO_PAGES['/games/']; if(g&&!(g.extra||'').includes('280 total')){g.extra=(g.extra||'')+GAMES;g.title='Free Browser Games — 280 Playable Games | ZEProX';g.h1='🎮 ZEProX Games — 280 free playable games';g.desc='280 free browser games with instant search filter: green-light reaction, emoji pairs, tap 1-to-12, unscramble, true-or-false maths, moving target, hot-or-cold treasure, dice sum, letter hunt and even-odd sprint. No download, no login, no gambling.';}
  const a=SEO_PAGES['/assistants/']; if(a&&!(a.extra||'').includes('40 total')){a.extra=(a.extra||'')+ASSIST;a.title='ZEProX AI Assistants — 40 Instant On-Device Helpers';a.h1='🤖 AI Assistants — 40 instant helpers';a.desc='40 free instant assistants on your device: bio and username makers, slogans, study timetables, revision questions, interview skeletons, thank-you and apology notes, invitations and event checklists. Honest rule-based helpers, not an LLM.';}
  const ai=SEO_PAGES['/ai/']; if(ai&&ai.extra)ai.extra=ai.extra.replace(/30 instant assistants/g,'40 instant assistants').replace(/30 free instant assistants/g,'40 free instant assistants');
  const st=SEO_PAGES['/stories/']; if(st&&!(st.extra||'').includes('6 adventures')){st.extra=(st.extra||'')+STORIES;st.desc='Free original interactive stories where you choose the ending — 6 adventures including The Clockmaker’s Garden and The Paper Boat Postman — plus prompts, riddles and clean jokes. No login.';}
  const d=SEO_PAGES['/discover/']; if(d&&d.extra)d.extra=d.extra.replace(/270 games/g,'280 games').replace(/360 on-device tools/g,'380 on-device tools').replace(/360 everyday tools/g,'380 everyday tools').replace(/360 free tools/g,'380 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'280 games').replace(/\d+ free tools/g,'380 free tools')});
  if(d&&d.desc)d.desc=d.desc.replace(/\d+ games/g,'280 games').replace(/\d+ (free|on-device|everyday) tools/g,'380 $1 tools');
  const s=SEO_PAGES['/search/']; if(s&&!(s.extra||'').includes('zx-search-w21'))s.extra=(s.extra||'')+`<script>/*zx-search-w21*/try{IDX.push({t:'Tools — 380 free tools',u:'/tools/'},{t:'Games — 280 playable games',u:'/games/'},{t:'AI Assistants — 40 instant helpers',u:'/assistants/'},{t:'Stories — 6 interactive adventures',u:'/stories/'},{t:'CGPA to percentage calculator',u:'/tools/#w21cgpa'},{t:'Attendance 75% calculator',u:'/tools/#w21attendneed'},{t:'Emoji Pairs memory game',u:'/games/#w21gpairs'},{t:'Unscramble words game',u:'/games/#w21gunscramble'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
