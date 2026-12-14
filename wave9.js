'use strict';
/* Infinity 2.0 Waves 15-18 (LOCAL/STAGING): Tools+20 (=140), Games+20 (=100),
   Learn+10, Communities+10 pages. On-device only, no gambling, honest labels. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 18px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
const TOOLS=CSS+`<h2>🆕 20 more tools — 140 total</h2><div class="u-grid">`+[
card('w9ppf','🏦','PPF Calculator',num('w9ppA','Yearly deposit ₹',150000)+num('w9ppR','Interest %/year',7.1)+num('w9ppY','Years',15)+`<button class="u-btn" onclick="w9Ppf()">Calculate</button>`+out('w9ppO')+`<p>Estimate; rate can change. Not financial advice.</p>`),
card('w9rd','🐷','RD Calculator',num('w9rdA','Monthly deposit ₹',5000)+num('w9rdR','Interest %/year',6.5)+num('w9rdM','Months',60)+`<button class="u-btn" onclick="w9Rd()">Calculate</button>`+out('w9rdO')),
card('w9cagr','📈','CAGR Calculator',num('w9cgA','Start value',100000)+num('w9cgB','End value',200000)+num('w9cgY','Years',5)+`<button class="u-btn" onclick="w9Cagr()">Calculate</button>`+out('w9cgO')),
card('w9r72','✖️','Rule of 72',num('w9r7R','Yearly return %',12)+`<button class="u-btn" onclick="w9R72()">How fast does money double?</button>`+out('w9r7O')),
card('w9bud','🧾','Budget 50/30/20',num('w9buA','Monthly income ₹',50000)+`<button class="u-btn" onclick="w9Bud()">Split my budget</button>`+out('w9buO')),
card('w9emg','🛟','Emergency Fund Planner',num('w9emA','Monthly expenses ₹',30000)+num('w9emM','Months of cover',6)+`<button class="u-btn" onclick="w9Emg()">Calculate</button>`+out('w9emO')),
card('w9be','⚖️','Break-Even Calculator',num('w9beF','Fixed costs ₹',100000)+num('w9beP','Price per unit ₹',500)+num('w9beV','Variable cost/unit ₹',300)+`<button class="u-btn" onclick="w9Be()">Calculate</button>`+out('w9beO')),
card('w9free','🧑‍💻','Freelance Hourly Rate',num('w9frA','Target monthly ₹',80000)+num('w9frH','Billable hours/month',80)+`<button class="u-btn" onclick="w9Free()">Calculate</button>`+out('w9frO')),
card('w9meet','🕐','Meeting Cost Calculator',num('w9meN','People',6)+num('w9meH','Avg hourly cost ₹',800)+num('w9meM','Minutes',60)+`<button class="u-btn" onclick="w9Meet()">Calculate</button>`+out('w9meO')),
card('w9sub','📺','Subscription Yearly Cost',num('w9suA','Monthly price ₹',499)+num('w9suN','Number of subscriptions',4)+`<button class="u-btn" onclick="w9Sub()">Calculate</button>`+out('w9suO')),
card('w9bmr','🔥','BMR Calculator',num('w9bmW','Weight kg',70)+num('w9bmH','Height cm',170)+num('w9bmA','Age',25)+`<select id="w9bmS" aria-label="Sex"><option value="m">Male</option><option value="f">Female</option></select><button class="u-btn" onclick="w9Bmr()">Calculate</button>`+out('w9bmO')+`<p>General estimate, not medical advice.</p>`),
card('w9hrz','❤️','Heart Rate Zones',num('w9hrA','Age',25)+`<button class="u-btn" onclick="w9Hrz()">Calculate</button>`+out('w9hrO')+`<p>Estimate only; consult a doctor for exercise plans.</p>`),
card('w9orm','🏋️','One-Rep Max Estimator',num('w9orW','Weight lifted kg',60)+num('w9orR','Reps done',8)+`<button class="u-btn" onclick="w9Orm()">Estimate</button>`+out('w9orO')),
card('w9recipe','🍲','Recipe Scaler',num('w9reA','Ingredient amount',250)+num('w9reF','Original servings',4)+num('w9reT','New servings',10)+`<button class="u-btn" onclick="w9Recipe()">Scale</button>`+out('w9reO')),
card('w9paint','🖌️','Paint Quantity',num('w9paA','Wall area sq ft',400)+num('w9paC','Coats',2)+`<button class="u-btn" onclick="w9Paint()">Calculate</button>`+out('w9paO')+`<p>Assumes ~100 sq ft per litre per coat.</p>`),
card('w9tile','🧱','Tile Calculator',num('w9tiA','Floor area sq ft',120)+num('w9tiS','Tile size sq ft',4)+`<button class="u-btn" onclick="w9Tile()">Calculate</button>`+out('w9tiO')+`<p>Includes 10% wastage.</p>`),
card('w9conc','🏗️','Concrete Volume',num('w9coL','Length m',5)+num('w9coW','Width m',4)+num('w9coD','Depth m',0.15)+`<button class="u-btn" onclick="w9Conc()">Calculate</button>`+out('w9coO')),
card('w9data','💾','Data Storage Converter',num('w9daA','Amount',1)+`<select id="w9daU" aria-label="Unit"><option value="1024">GB → MB</option><option value="1048576">TB → MB</option><option value="0.0009765625">MB → GB</option><option value="8">MB → megabits</option></select><button class="u-btn" onclick="w9Data()">Convert</button>`+out('w9daO')),
card('w9wf','🔤','Word Frequency',`<textarea id="w9wfT" aria-label="Paste text">zeprox world zeprox chat world world</textarea><button class="u-btn" onclick="w9Wf()">Count words</button>`+out('w9wfO')+`<p>Runs on your device.</p>`),
card('w9read','📖','Reading Ease Score',`<textarea id="w9rdT" aria-label="Paste text">The cat sat on the mat. It was a sunny day and the cat was happy.</textarea><button class="u-btn" onclick="w9Read()">Score</button>`+out('w9rdO2')),
].join('')+`</div><script>
function $(i){return document.getElementById(i)}function v(i){return parseFloat($(i).value)||0}function s(i,t){$(i).textContent=t}function inr(n){return '₹'+Math.round(n).toLocaleString('en-IN')}
function w9Ppf(){var bal=0;for(var y=0;y<v('w9ppY');y++)bal=(bal+v('w9ppA'))*(1+v('w9ppR')/100);s('w9ppO','Maturity ≈ '+inr(bal)+' · deposited '+inr(v('w9ppA')*v('w9ppY')))}
function w9Rd(){var r=v('w9rdR')/1200,n=v('w9rdM'),m=v('w9rdA')*((Math.pow(1+r,n)-1)/r)*(1+r);s('w9rdO','Maturity ≈ '+inr(m)+' · deposited '+inr(v('w9rdA')*n))}
function w9Cagr(){s('w9cgO','CAGR = '+((Math.pow(v('w9cgB')/v('w9cgA'),1/v('w9cgY'))-1)*100).toFixed(2)+'% per year')}
function w9R72(){s('w9r7O','Money doubles in about '+(72/v('w9r7R')).toFixed(1)+' years at '+v('w9r7R')+'%')}
function w9Bud(){var a=v('w9buA');s('w9buO','Needs (50%) '+inr(a*.5)+' · Wants (30%) '+inr(a*.3)+' · Savings (20%) '+inr(a*.2))}
function w9Emg(){s('w9emO','Target fund: '+inr(v('w9emA')*v('w9emM'))+' ('+v('w9emM')+' months of expenses)')}
function w9Be(){var m=v('w9beP')-v('w9beV');s('w9beO',m<=0?'Price must exceed variable cost':'Break-even at '+Math.ceil(v('w9beF')/m)+' units')}
function w9Free(){s('w9frO','Charge at least '+inr(v('w9frA')/v('w9frH'))+'/hour (before tax & expenses)')}
function w9Meet(){s('w9meO','This meeting costs about '+inr(v('w9meN')*v('w9meH')*v('w9meM')/60))}
function w9Sub(){s('w9suO',inr(v('w9suA')*v('w9suN')*12)+' per year · '+inr(v('w9suA')*v('w9suN')*12*5)+' in 5 years')}
function w9Bmr(){var b=10*v('w9bmW')+6.25*v('w9bmH')-5*v('w9bmA')+($('w9bmS').value==='m'?5:-161);s('w9bmO','BMR ≈ '+Math.round(b)+' kcal/day at rest')}
function w9Hrz(){var m=220-v('w9hrA');s('w9hrO','Max ≈ '+m+' bpm · Fat-burn 60-70%: '+Math.round(m*.6)+'-'+Math.round(m*.7)+' · Cardio 70-85%: '+Math.round(m*.7)+'-'+Math.round(m*.85))}
function w9Orm(){s('w9orO','Estimated 1RM ≈ '+(v('w9orW')*(1+v('w9orR')/30)).toFixed(1)+' kg (Epley formula)')}
function w9Recipe(){s('w9reO','Use '+(v('w9reA')*v('w9reT')/v('w9reF')).toFixed(1)+' (same unit) for '+v('w9reT')+' servings')}
function w9Paint(){s('w9paO','You need about '+(v('w9paA')*v('w9paC')/100).toFixed(1)+' litres')}
function w9Tile(){s('w9tiO','Buy about '+Math.ceil(v('w9tiA')/v('w9tiS')*1.1)+' tiles (incl. 10% wastage)')}
function w9Conc(){var m3=v('w9coL')*v('w9coW')*v('w9coD');s('w9coO',m3.toFixed(2)+' cubic metres · '+(m3*35.31).toFixed(1)+' cubic feet')}
function w9Data(){s('w9daO',(v('w9daA')*parseFloat($('w9daU').value)).toLocaleString())}
function w9Wf(){var c={};$('w9wfT').value.toLowerCase().match(/[a-z0-9']+/g)?.forEach(function(w){c[w]=(c[w]||0)+1});var top=Object.entries(c).sort(function(a,b){return b[1]-a[1]}).slice(0,8);s('w9wfO',top.map(function(x){return x[0]+' × '+x[1]}).join(' · ')||'No words found')}
function w9Read(){var t=$('w9rdT').value,words=t.trim().split(/\\s+/).filter(Boolean),sent=Math.max(1,(t.match(/[.!?]+/g)||[]).length),syl=words.reduce(function(a,w){return a+Math.max(1,(w.toLowerCase().match(/[aeiouy]+/g)||[]).length)},0);var score=206.835-1.015*(words.length/sent)-84.6*(syl/words.length);s('w9rdO2','Flesch reading ease ≈ '+score.toFixed(0)+' ('+(score>70?'easy':score>50?'medium':'difficult')+') · '+words.length+' words')}
</script>`;

const GAMES=CSS+`<h2>🆕 20 more games — 100 total</h2><div class="u-grid">`+[
card('w9pen','⚽','Penalty Shootout',`<p>Pick a corner. Keeper guesses too. Best of 5.</p><button class="u-btn" onclick="w9Pen(0)">⬅️ Left</button><button class="u-btn" onclick="w9Pen(1)">⬆️ Centre</button><button class="u-btn" onclick="w9Pen(2)">➡️ Right</button>`+out('w9penO')),
card('w9cric','🏏','Cricket Chase',`<p>Need 36 off 12 balls. Pick your shot each ball.</p><button class="u-btn" onclick="w9Cric(1)">Safe (0-2)</button><button class="u-btn" onclick="w9Cric(2)">Attack (0/4/6/out)</button><button class="u-btn" onclick="w9Cric(0)">New chase</button>`+out('w9cricO')),
card('w9arch','🏹','Archery',`<p>Tap Shoot — timing decides your ring score. 5 arrows.</p><button class="u-btn" onclick="w9Arch()">Shoot 🎯</button>`+out('w9archO')),
card('w9fish','🎣','Fishing Timing',`<p>Wait for the bite, then tap Reel fast!</p><button class="u-btn" id="w9fishB" onclick="w9Fish()">Cast line</button>`+out('w9fishO')),
card('w9lane','🏎️','Lane Racer',`<p>Dodge the 🚧! Use buttons to change lane.</p><p id="w9laneG" style="font-family:monospace;font-size:22px;white-space:pre"></p><button class="u-btn" onclick="w9Lane(-1)">⬅️</button><button class="u-btn" onclick="w9Lane(1)">➡️</button><button class="u-btn" onclick="w9LaneStart()">Start</button>`+out('w9laneO')),
card('w9anag','🔀','Anagram Race',`<p class="u-out" id="w9anagQ" style="font-size:26px"></p><input id="w9anagI" aria-label="Unscrambled word" placeholder="Unscramble"><button class="u-btn" onclick="w9Anag()">Check</button>`+out('w9anagO')),
card('w9spell','🐝','Spelling Bee (listen)',`<p>Listen, then type the word.</p><button class="u-btn" onclick="w9SpellSay()">🔊 Hear word</button><input id="w9spellI" aria-label="Spelling" placeholder="Type spelling"><button class="u-btn" onclick="w9Spell()">Check</button>`+out('w9spellO')),
card('w9river','🌊','Rivers Quiz',`<p id="w9riverQ"></p><div id="w9riverB"></div>`+out('w9riverO')),
card('w9hello','👋','Hello Around the World',`<p id="w9helloQ"></p><div id="w9helloB"></div>`+out('w9helloO')),
card('w9mix','🎨','Colour Mixing Quiz',`<p id="w9mixQ"></p><div id="w9mixB"></div>`+out('w9mixO')),
card('w9spot','👀','Spot the Different Emoji',`<p>Tap the one that is different.</p><div id="w9spotG"></div>`+out('w9spotO')),
card('w9star','⭐','Hidden Star Hunt',`<p>One cell hides a star. 5 taps to find it.</p><div id="w9starG" style="display:grid;grid-template-columns:repeat(5,1fr);gap:5px"></div><button class="u-btn" onclick="w9StarNew()">New hunt</button>`+out('w9starO')),
card('w9mult','✖️','Multiplication Duel vs AI',`<p id="w9multQ" style="font-size:24px;font-weight:900"></p><input id="w9multI" type="number" aria-label="Answer"><button class="u-btn" onclick="w9Mult()">Answer fast!</button>`+out('w9multO')),
card('w9pyr','🔺','Number Pyramid',`<p id="w9pyrQ" style="font-family:monospace;white-space:pre"></p><p>Each brick = sum of two below. Missing top?</p><input id="w9pyrI" type="number" aria-label="Top number"><button class="u-btn" onclick="w9Pyr()">Check</button><button class="u-btn" onclick="w9PyrNew()">New</button>`+out('w9pyrO')),
card('w9chess','♟️','Chess Mate-in-1 Quiz',`<p id="w9chessQ"></p><div id="w9chessB"></div>`+out('w9chessO')),
card('w9animal','🦁','Animal Emoji Quiz',`<p id="w9animalQ" style="font-size:36px"></p><div id="w9animalB"></div>`+out('w9animalO')),
card('w9curr','💱','Currency Symbol Quiz',`<p id="w9currQ" style="font-size:36px"></p><div id="w9currB"></div>`+out('w9currO')),
card('w9piano','🎹','Piano Note Memory',`<p>Listen to 3 notes, repeat them in order.</p><button class="u-btn" onclick="w9PianoPlay()">▶️ Play sequence</button><div id="w9pianoB"></div>`+out('w9pianoO')),
card('w9drum','🥁','Drum Pad',`<p>Tap pads to make a beat (sound on).</p><button class="u-btn" onclick="w9Drum(90)">Kick</button><button class="u-btn" onclick="w9Drum(200)">Snare</button><button class="u-btn" onclick="w9Drum(6000)">Hat</button>`+out('w9drumO')),
card('w9tower','🏰','Tower Click Defence',`<p>Enemies approach! Tap Attack 15 times before time runs out.</p><button class="u-btn" onclick="w9Tower()">⚔️ Attack</button><button class="u-btn" onclick="w9TowerStart()">Start wave</button>`+out('w9towerO')),
].join('')+`</div><script>
function $(i){return document.getElementById(i)}function s(i,t){$(i).textContent=t}
var w9penScore=0,w9penShot=0;function w9Pen(x){var k=Math.floor(Math.random()*3);w9penShot++;if(x!==k)w9penScore++;if(w9penShot>=5){s('w9penO','🏁 Full time: '+w9penScore+'/5 goals '+(w9penScore>=3?'— you win! 🎉':'— keeper wins'));w9penScore=0;w9penShot=0}else s('w9penO',(x!==k?'⚽ GOAL!':'🧤 Saved!')+' Score '+w9penScore+' after '+w9penShot+' shots')}
var w9crNeed=36,w9crBalls=12,w9crWk=0;function w9Cric(m){if(m===0){w9crNeed=36;w9crBalls=12;w9crWk=0;s('w9cricO','New chase: 36 off 12');return}if(w9crBalls<=0||w9crNeed<=0)return;var runs=0;if(m===1)runs=[0,1,1,2][Math.floor(Math.random()*4)];else{var r=Math.random();if(r<.3){w9crWk++;runs=0}else runs=r<.65?4:6}w9crNeed-=runs;w9crBalls--;if(w9crNeed<=0)s('w9cricO','🎉 Chase complete with '+w9crBalls+' balls spare!');else if(w9crBalls===0)s('w9cricO','❌ Fell short by '+w9crNeed+' runs');else s('w9cricO','Ball: '+(m===2&&runs===0?'OUT!':runs+' runs')+' · Need '+w9crNeed+' off '+w9crBalls+' · wickets lost '+w9crWk)}
var w9archN=0,w9archScore=0;function w9Arch(){var d=Math.abs(Math.sin(Date.now()/300));var pts=d>.92?10:d>.75?8:d>.55?6:d>.35?4:2;w9archScore+=pts;w9archN++;if(w9archN>=5){s('w9archO','🏹 Final: '+w9archScore+'/50');w9archN=0;w9archScore=0}else s('w9archO','Arrow '+w9archN+': '+pts+' points · total '+w9archScore)}
var w9fishState=0,w9fishT=0,w9fishTimer=null;function w9Fish(){var b=$('w9fishB');if(w9fishState===0){w9fishState=1;b.textContent='Waiting for bite…';w9fishTimer=setTimeout(function(){w9fishState=2;w9fishT=Date.now();b.textContent='🐟 BITE! Reel now!'},900+Math.random()*2600)}else if(w9fishState===1){clearTimeout(w9fishTimer);w9fishState=0;b.textContent='Cast line';s('w9fishO','Too early — fish escaped')}else{w9fishState=0;b.textContent='Cast line';var ms=Date.now()-w9fishT;s('w9fishO',ms<450?'🎣 Caught a big one! ('+ms+'ms)':'🐟 Caught a small fish ('+ms+'ms)')}}
var w9lanePos=1,w9laneRows=[],w9laneTimer=null,w9laneScore=0;
function w9LaneRender(){var g=w9laneRows.map(function(r){return [0,1,2].map(function(c){return r===c?'🚧':'·'}).join(' ')}).join('\\n');g+='\\n'+[0,1,2].map(function(c){return c===w9lanePos?'🏎️':'·'}).join(' ');$('w9laneG').textContent=g}
function w9LaneStart(){clearInterval(w9laneTimer);w9lanePos=1;w9laneRows=[-1,-1,0,-1];w9laneScore=0;s('w9laneO','Go!');w9laneTimer=setInterval(function(){w9laneRows.shift();w9laneRows.push(Math.random()<.75?Math.floor(Math.random()*3):-1);w9laneScore++;if(w9laneRows[3]===w9lanePos){clearInterval(w9laneTimer);s('w9laneO','💥 Crash! Distance '+w9laneScore)}w9LaneRender()},650);w9LaneRender()}
function w9Lane(d){w9lanePos=Math.max(0,Math.min(2,w9lanePos+d));w9LaneRender()}
var w9anagWords=['planet','friend','music','world','language','cricket','journey','garden','rocket','bridge'],w9anagWord='',w9anagScore=0;
function w9AnagNew(){w9anagWord=w9anagWords[Math.floor(Math.random()*w9anagWords.length)];$('w9anagQ').textContent=w9anagWord.split('').sort(function(){return Math.random()-.5}).join('').toUpperCase()}
function w9Anag(){if($('w9anagI').value.trim().toLowerCase()===w9anagWord){w9anagScore++;s('w9anagO','✅ Correct! Score '+w9anagScore);$('w9anagI').value='';w9AnagNew()}else s('w9anagO','❌ Try again')}
var w9spellWords=['beautiful','language','journey','friendship','mountain','elephant','tomorrow','knowledge'],w9spellWord=w9spellWords[0],w9spellScore=0;
function w9SpellSay(){w9spellWord=w9spellWords[Math.floor(Math.random()*w9spellWords.length)];try{var u=new SpeechSynthesisUtterance(w9spellWord);u.lang='en-US';u.rate=.85;speechSynthesis.speak(u)}catch(e){s('w9spellO','Speech not supported here — word is hidden, try another browser')}}
function w9Spell(){if($('w9spellI').value.trim().toLowerCase()===w9spellWord){w9spellScore++;s('w9spellO','🎉 Correct spelling! Score '+w9spellScore)}else s('w9spellO','❌ It was "'+w9spellWord+'"')}
function w9Quiz(qid,bid,oid,data){var i=0,score=0;function show(){var q=data[i%data.length];$(qid).textContent=q[0];$(bid).innerHTML=q[1].map(function(o,j){return '<button class="u-btn" data-j="'+j+'">'+o+'</button>'}).join('');$(bid).querySelectorAll('button').forEach(function(b){b.onclick=function(){var ok=+b.dataset.j===q[2];if(ok)score++;i++;s(oid,(ok?'✅':'❌ Answer: '+q[1][q[2]])+' Score '+score+'/'+i);show()}})}show()}
w9Quiz('w9riverQ','w9riverB','w9riverO',[['The Ganga flows through which country mainly?',['India','China','Egypt'],0],['Longest river in the world (commonly cited)?',['Amazon','Nile','Yangtze'],1],['The Danube flows through which capital?',['Paris','Vienna','Rome'],1],['Which river is sacred in India?',['Ganga','Thames','Mississippi'],0]]);
w9Quiz('w9helloQ','w9helloB','w9helloO',[['"Hola" means hello in…?',['French','Spanish','German'],1],['"Konnichiwa" is hello in…?',['Korean','Chinese','Japanese'],2],['"Bonjour" is hello in…?',['French','Italian','Portuguese'],0],['"Annyeong" is hello in…?',['Korean','Thai','Vietnamese'],0]]);
w9Quiz('w9mixQ','w9mixB','w9mixO',[['Blue + Yellow = ?',['Purple','Green','Orange'],1],['Red + White = ?',['Pink','Grey','Brown'],0],['Red + Blue = ?',['Green','Purple','Black'],1],['Black + White = ?',['Silver','Grey','Beige'],1]]);
var w9spotScore=0;function w9SpotNew(){var base=['🍎','🌟','🐶','⚽','🎈'][Math.floor(Math.random()*5)],diff={'🍎':'🍏','🌟':'⭐','🐶':'🐱','⚽':'🏀','🎈':'🎁'}[base],pos=Math.floor(Math.random()*16);$('w9spotG').innerHTML=Array.from({length:16},function(_,i){return '<button class="u-btn" style="font-size:22px" onclick="w9Spot('+(i===pos)+')">'+(i===pos?diff:base)+'</button>'}).join('')}
function w9Spot(ok){if(ok){w9spotScore++;s('w9spotO','✅ Found it! Score '+w9spotScore);w9SpotNew()}else s('w9spotO','❌ Not that one')}
var w9starPos=0,w9starLeft=5;function w9StarNew(){w9starPos=Math.floor(Math.random()*25);w9starLeft=5;$('w9starG').innerHTML=Array.from({length:25},function(_,i){return '<button class="u-btn" onclick="w9Star(this,'+i+')">?</button>'}).join('');s('w9starO','5 taps left')}
function w9Star(el,i){if(i===w9starPos){el.textContent='⭐';s('w9starO','🎉 Found the star!')}else{el.textContent='·';el.disabled=true;w9starLeft--;s('w9starO',w9starLeft>0?w9starLeft+' taps left':'❌ Star was hidden elsewhere — new hunt!')}}
var w9multA=0,w9multT=0,w9multScore=0;function w9MultNew(){var a=3+Math.floor(Math.random()*10),b=3+Math.floor(Math.random()*10);w9multA=a*b;$('w9multQ').textContent=a+' × '+b+' = ?';w9multT=Date.now();$('w9multI').value=''}
function w9Mult(){var sec=(Date.now()-w9multT)/1000;if(parseInt($('w9multI').value)===w9multA){w9multScore++;s('w9multO',(sec<4?'⚡ You beat the AI!':'✅ Correct, AI was faster')+' ('+sec.toFixed(1)+'s) Score '+w9multScore)}else s('w9multO','❌ Answer was '+w9multA);w9MultNew()}
var w9pyrTop=0;function w9PyrNew(){var a=1+Math.floor(Math.random()*9),b=1+Math.floor(Math.random()*9),c=1+Math.floor(Math.random()*9);w9pyrTop=a+2*b+c;$('w9pyrQ').textContent='    [ ? ]\\n  ['+(a+b)+']   ['+(b+c)+']\\n['+a+'] ['+b+'] ['+c+']';$('w9pyrI').value=''}
function w9Pyr(){s('w9pyrO',parseInt($('w9pyrI').value)===w9pyrTop?'🎉 Correct top brick!':'❌ Try again')}
w9Quiz('w9chessQ','w9chessB','w9chessO',[['White: Qh7, Black king h8, White rook g1. Mate in 1?',['Qg8#','Qh8+','Rg8+'],0],['A back-rank mate uses which piece usually?',['Bishop','Rook','Knight'],1],['"Smothered mate" is delivered by a…?',['Queen','Pawn','Knight'],2]]);
w9Quiz('w9animalQ','w9animalB','w9animalO',[['🦁',['Tiger','Lion','Bear'],1],['🐼',['Panda','Koala','Sloth'],0],['🦉',['Eagle','Penguin','Owl'],2],['🐙',['Squid','Octopus','Jellyfish'],1]]);
w9Quiz('w9currQ','w9currB','w9currO',[['₹',['Rupee','Yen','Won'],0],['€',['Pound','Euro','Franc'],1],['¥',['Yuan/Yen','Dollar','Peso'],0],['£',['Euro','Pound','Rand'],1]]);
var w9pianoSeq=[],w9pianoGot=[],w9pianoCtx=null;
function w9Tone(f){try{w9pianoCtx=w9pianoCtx||new (window.AudioContext||window.webkitAudioContext)();var o=w9pianoCtx.createOscillator(),g=w9pianoCtx.createGain();o.frequency.value=f;g.gain.value=.15;o.connect(g);g.connect(w9pianoCtx.destination);o.start();g.gain.exponentialRampToValueAtTime(.001,w9pianoCtx.currentTime+.5);o.stop(w9pianoCtx.currentTime+.5)}catch(e){}}
var w9pianoNotes=[['Do',261.6],['Re',293.7],['Mi',329.6],['Fa',349.2],['Sol',392]];
function w9PianoRender(){$('w9pianoB').innerHTML=w9pianoNotes.map(function(n,i){return '<button class="u-btn" onclick="w9PianoTap('+i+')">'+n[0]+'</button>'}).join('')}
function w9PianoPlay(){w9pianoSeq=Array.from({length:3},function(){return Math.floor(Math.random()*5)});w9pianoGot=[];w9pianoSeq.forEach(function(n,i){setTimeout(function(){w9Tone(w9pianoNotes[n][1])},i*550)});s('w9pianoO','Listen… then repeat')}
function w9PianoTap(i){w9Tone(w9pianoNotes[i][1]);if(!w9pianoSeq.length)return;w9pianoGot.push(i);if(w9pianoGot.length===3)s('w9pianoO',JSON.stringify(w9pianoGot)===JSON.stringify(w9pianoSeq)?'🎉 Perfect ear!':'❌ Sequence was '+w9pianoSeq.map(function(n){return w9pianoNotes[n][0]}).join('-'))}
var w9drumCount=0;function w9Drum(f){w9Tone(f);w9drumCount++;s('w9drumO','🥁 '+w9drumCount+' hits — keep the beat!')}
var w9towerHits=0,w9towerEnd=0;function w9TowerStart(){w9towerHits=0;w9towerEnd=Date.now()+10000;s('w9towerO','Wave started! 10 seconds!')}
function w9Tower(){if(Date.now()>w9towerEnd){s('w9towerO','Tap Start wave first');return}w9towerHits++;if(w9towerHits>=15)s('w9towerO','🏰 Tower defended! 🎉');else s('w9towerO',w9towerHits+'/15 hits · '+Math.ceil((w9towerEnd-Date.now())/1000)+'s left')}
w9AnagNew();w9SpotNew();w9StarNew();w9MultNew();w9PyrNew();w9PianoRender();w9LaneRender();
</script>`;

const LEARN=CSS+`<h2>🆕 10 more learn activities</h2><div class="u-grid">`+[
['w9fr','🇫🇷','French Vocabulary',[['"Merci" means?',['Hello','Thank you','Goodbye'],1],['"Chat" in French is a…?',['Dog','Cat','Bird'],1],['"Bonjour" means?',['Good night','Hello','Please'],1]]],
['w9de','🇩🇪','German Vocabulary',[['"Danke" means?',['Please','Thank you','Sorry'],1],['"Hund" is a…?',['Cat','Dog','Horse'],1],['"Guten Morgen" means?',['Good morning','Good night','See you'],0]]],
['w9ja','🇯🇵','Japanese Greetings',[['"Arigatou" means?',['Hello','Thank you','Excuse me'],1],['"Sayounara" means?',['Goodbye','Welcome','Cheers'],0],['"Ohayou" means?',['Good evening','Good morning','Good night'],1]]],
['w9ko','🇰🇷','Korean Greetings',[['"Gamsahamnida" means?',['Hello','Thank you','Sorry'],1],['"Annyeong" means?',['Hello/Bye','Please','Yes'],0],['"Sarang" means?',['Food','Love','Friend'],1]]],
['w9ar','🇸🇦','Arabic Greetings',[['"Shukran" means?',['Hello','Thank you','Welcome'],1],['"Salam" means?',['Peace/Hello','Goodbye','Please'],0],['"Sabah al-khair" means?',['Good night','Good morning','Thank you'],1]]],
['w9pt','🇵🇹','Portuguese Vocabulary',[['"Obrigado" means?',['Hello','Thank you','Please'],1],['"Cachorro" is a…?',['Cat','Dog','Fish'],1],['"Bom dia" means?',['Good morning','Good night','Goodbye'],0]]],
['w9pct','％','Percentage Practice',[['50% of 200 = ?',['50','100','150'],1],['25% of 80 = ?',['20','25','40'],0],['10% of 350 = ?',['3.5','35','350'],1]]],
['w9ang','📐','Geometry Angles',[['Angles in a triangle add to…?',['90°','180°','360°'],1],['A right angle is…?',['45°','90°','180°'],1],['Angles on a straight line add to…?',['90°','180°','270°'],1]]],
['w9prime','🔢','Prime Numbers Quiz',[['Which is prime?',['21','29','33'],1],['Smallest prime number?',['0','1','2'],2],['Which is NOT prime?',['7','11','15'],2]]],
['w9cont','🌍','Continents & Oceans',[['Largest continent?',['Africa','Asia','Europe'],1],['Largest ocean?',['Atlantic','Indian','Pacific'],2],['Smallest continent?',['Europe','Australia','Africa'],1]]],
].map(function(a){return card(a[0],a[1],a[2],`<p id="${a[0]}Q"></p><div id="${a[0]}B"></div>`+out(a[0]+'O'))}).join('')+`</div><script>
function w9LQuiz(id,data){var i=0,score=0;function show(){var q=data[i%data.length];document.getElementById(id+'Q').textContent=q[0];var b=document.getElementById(id+'B');b.innerHTML=q[1].map(function(o,j){return '<button class="u-btn" data-j="'+j+'">'+o+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var ok=+btn.dataset.j===q[2];if(ok)score++;i++;document.getElementById(id+'O').textContent=(ok?'✅':'❌ Answer: '+q[1][q[2]])+' Score '+score+'/'+i;show()}})}show()}
${[['w9fr',[['"Merci" means?',['Hello','Thank you','Goodbye'],1],['"Chat" in French is a…?',['Dog','Cat','Bird'],1],['"Bonjour" means?',['Good night','Hello','Please'],1]]],
['w9de',[['"Danke" means?',['Please','Thank you','Sorry'],1],['"Hund" is a…?',['Cat','Dog','Horse'],1],['"Guten Morgen" means?',['Good morning','Good night','See you'],0]]],
['w9ja',[['"Arigatou" means?',['Hello','Thank you','Excuse me'],1],['"Sayounara" means?',['Goodbye','Welcome','Cheers'],0],['"Ohayou" means?',['Good evening','Good morning','Good night'],1]]],
['w9ko',[['"Gamsahamnida" means?',['Hello','Thank you','Sorry'],1],['"Annyeong" means?',['Hello/Bye','Please','Yes'],0],['"Sarang" means?',['Food','Love','Friend'],1]]],
['w9ar',[['"Shukran" means?',['Hello','Thank you','Welcome'],1],['"Salam" means?',['Peace/Hello','Goodbye','Please'],0],['"Sabah al-khair" means?',['Good night','Good morning','Thank you'],1]]],
['w9pt',[['"Obrigado" means?',['Hello','Thank you','Please'],1],['"Cachorro" is a…?',['Cat','Dog','Fish'],1],['"Bom dia" means?',['Good morning','Good night','Goodbye'],0]]],
['w9pct',[['50% of 200 = ?',['50','100','150'],1],['25% of 80 = ?',['20','25','40'],0],['10% of 350 = ?',['3.5','35','350'],1]]],
['w9ang',[['Angles in a triangle add to…?',['90°','180°','360°'],1],['A right angle is…?',['45°','90°','180°'],1],['Angles on a straight line add to…?',['90°','180°','270°'],1]]],
['w9prime',[['Which is prime?',['21','29','33'],1],['Smallest prime number?',['0','1','2'],2],['Which is NOT prime?',['7','11','15'],2]]],
['w9cont',[['Largest continent?',['Africa','Asia','Europe'],1],['Largest ocean?',['Atlantic','Indian','Pacific'],2],['Smallest continent?',['Europe','Australia','Africa'],1]]]].map(function(a){return 'w9LQuiz('+JSON.stringify(a[0])+','+JSON.stringify(a[1])+');'}).join('\n')}
</script>`;

const NEW_COMMUNITIES=[
['photography','Photography','📸','Photography','Share photo ideas, phone photography tips and favourite places to shoot — describe your shots, never share exact home locations.','Composition, lighting, editing, street photography, portraits with consent and travel shots.'],
['art-design','Art & Design','🎨','Art','Drawing, painting, digital art and design talk for beginners and pros. Kind, specific feedback only.','Sketching, colour theory, UI design, posters, logos and daily art challenges.'],
['automobiles','Automobiles','🚗','Cars','Cars, bikes, road trips and maintenance basics — no street racing talk, safety first.','Hatchbacks to superbikes, EVs, mileage, long drives and dream garages.'],
['comedy','Comedy','😂','Comedy','Clean jokes, funny stories and stand-up recommendations. Laugh with people, never at them.','One-liners, memes described in words, comedy shows and funny everyday moments.'],
['writing-poetry','Writing & Poetry','✍️','Writing','Poems, stories, shayari and writing prompts. Share your lines and get gentle feedback.','Hindi shayari, English poetry, short stories, journaling and book ideas.'],
['chess','Chess','♟️','Chess','Openings, puzzles, famous games and friendly challenges — play our browser games while you chat.','Tactics, endgames, blitz stories, Indian chess stars and learning plans.'],
['yoga-wellness','Yoga & Wellness','🧘','Yoga','Yoga, meditation, sleep and calm habits with encouragement — general wellness, not medical advice.','Morning routines, breathing, stretching, mindfulness and healthy routines.'],
['pets','Pets & Animals','🐾','Pets','Dogs, cats, birds and animal stories. Share care tips; never buy/sell animals here.','Training, feeding, funny pet moments, rescue stories and wildlife.'],
['startups-business','Startups & Business','🚀','Business','Business ideas, freelancing, marketing and money basics — no scams, no guaranteed-income claims.','Online earning honestly, small business, freelancing, branding and lessons from failure.'],
['space-science','Space & Science','🔭','Science','Space, physics, inventions and wonder — explain simply, ask anything.','ISRO and NASA missions, planets, black holes, climate and everyday science.'],
];

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/']; if(t&&!(t.extra||'').includes('140 total')){t.extra=(t.extra||'')+TOOLS;t.title='Free Online Tools — 140 Calculators & Utilities | ZEProX';t.h1='🛠️ ZEProX Tools — 140 free everyday tools';t.desc='140 free everyday tools on your device: PPF, RD, SIP, EMI, GST, JSON, QR, budget, BMR, converters and more. No login.';}
  const g=SEO_PAGES['/games/']; if(g&&!(g.extra||'').includes('100 total')){g.extra=(g.extra||'')+GAMES;g.title='Free Browser Games — 100 Playable Games | ZEProX';g.h1='🎮 ZEProX Games — 100 free playable games';g.desc='100 free playable browser games: penalty shootout, cricket chase, chess puzzles, quizzes, arcade, board and word games. No download, no login.';}
  const l=SEO_PAGES['/learn/']; if(l&&!(l.extra||'').includes('French Vocabulary'))l.extra=(l.extra||'')+LEARN;
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('photography')){cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 24 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' →</a></article>'}).join('')+'</div></div>';cp.desc='Join 24 free interest communities: cricket, gaming, music, anime, photography, chess, startups, space and more. Anonymous rooms, no login. Adults 18+.';}
  const d=SEO_PAGES['/discover/']; if(d&&d.extra)d.extra=d.extra.replace(/80 games/g,'100 games').replace(/120 everyday tools/g,'140 everyday tools').replace(/120 free tools/g,'140 free tools');
  const s=SEO_PAGES['/search/']; if(s&&!(s.extra||'').includes('zx-search-w9'))s.extra=(s.extra||'')+`<script>/*zx-search-w9*/try{IDX.push({t:'Tools — 140 free tools',u:'/tools/'},{t:'Games — 100 playable games',u:'/games/'},{t:'Communities — 24 interest communities',u:'/communities/'});${NEW_COMMUNITIES.map(function(c){return "IDX.push({t:"+JSON.stringify(c[1]+' community')+",u:'/communities/"+c[0]+"/'});"}).join('')}if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
