'use strict';
/* Infinity 2.0 Waves 11-14 (LOCAL/STAGING): Tools+20 (=120), Games+16 (=80).
   On-device only, no gambling, honest labels. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 18px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible,.u-card textarea:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
const TOOLS=CSS+`<h2>🆕 20 more tools — 120 total</h2><div class="u-grid">`+[
card('w8infl','📉','Inflation Calculator',num('w8inA','Amount today',100000)+num('w8inR','Inflation %/year',6)+num('w8inY','Years',10)+`<button class="u-btn" onclick="w8Infl()">Calculate</button>`+out('w8inO')+`<p>Estimate only.</p>`),
card('w8ctc','💼','CTC to Monthly Estimate',num('w8ctA','Yearly CTC ₹',600000)+`<button class="u-btn" onclick="w8Ctc()">Estimate</button>`+out('w8ctO')+`<p>Rough estimate before tax/PF; not payroll advice.</p>`),
card('w8cgpa','🎓','CGPA to Percentage',num('w8cgA','CGPA (10 scale)',8.5)+`<button class="u-btn" onclick="w8Cgpa()">Convert</button>`+out('w8cgO')),
card('w8dpi','🖥️','Screen PPI Calculator',num('w8dpW','Width px',1920)+num('w8dpH','Height px',1080)+num('w8dpS','Diagonal inches',15.6)+`<button class="u-btn" onclick="w8Dpi()">Calculate</button>`+out('w8dpO')),
card('w8bw','🌐','Download Bandwidth',num('w8bwS','File size MB',700)+num('w8bwM','Speed Mbps',50)+`<button class="u-btn" onclick="w8Bw()">Calculate</button>`+out('w8bwO')),
card('w8mile','⛽','Fuel Mileage',num('w8miD','Distance km',420)+num('w8miF','Fuel litres',28)+num('w8miP','Price ₹/litre',105)+`<button class="u-btn" onclick="w8Mile()">Calculate</button>`+out('w8miO')),
card('w8zod','♈','Zodiac Sign Finder',`<input id="w8zoD" type="date" aria-label="Birth date" value="2000-08-15"><button class="u-btn" onclick="w8Zod()">Find</button>`+out('w8zoO')+`<p>For fun only.</p>`),
card('w8cz','🐉','Chinese Zodiac',num('w8czY','Birth year',2000)+`<button class="u-btn" onclick="w8Cz()">Find</button>`+out('w8czO')),
card('w8dow','📅','Day of Week Finder',`<input id="w8dwD" type="date" aria-label="Date" value="2026-12-13"><button class="u-btn" onclick="w8Dow()">Find</button>`+out('w8dwO')),
card('w8week','🗓️','Week Number',`<input id="w8wkD" type="date" aria-label="Date" value="2026-12-13"><button class="u-btn" onclick="w8Week()">Find</button>`+out('w8wkO')),
card('w8rep','🔁','Text Repeater',`<textarea id="w8rpT" aria-label="Text">ZEProX </textarea>`+num('w8rpN','Times',5)+`<button class="u-btn" onclick="w8Rep()">Repeat</button>`+out('w8rpO')),
card('w8ext','✉️','Extract Emails & Links',`<textarea id="w8exT" aria-label="Paste text">Mail me at a@example.com or visit https://zeprox.cyou</textarea><button class="u-btn" onclick="w8Ext()">Extract</button>`+out('w8exO')+`<p>Runs on your device; nothing uploaded.</p>`),
card('w8jmin','🗜️','JSON Minifier',`<textarea id="w8jmT" aria-label="JSON">{ "a": 1, "b": [2, 3] }</textarea><button class="u-btn" onclick="w8Jmin()">Minify</button>`+out('w8jmO')),
card('w8rad','⬜','CSS Border Radius',num('w8raN','Radius px',24)+`<button class="u-btn" onclick="w8Rad()">Generate</button><div id="w8raP" style="height:70px;background:linear-gradient(90deg,#F0C419,#ff9d5c);margin-top:8px"></div>`+out('w8raO')),
card('w8tri','🔺','Triangle Area (Heron)',num('w8trA','Side a',3)+num('w8trB','Side b',4)+num('w8trC','Side c',5)+`<button class="u-btn" onclick="w8Tri()">Calculate</button>`+out('w8trO')),
card('w8circ','⭕','Circle Calculator',num('w8ciR','Radius',7)+`<button class="u-btn" onclick="w8Circ()">Calculate</button>`+out('w8ciO')),
card('w8ohm','⚡',"Ohm's Law",num('w8ohV','Volts',12)+num('w8ohR','Ohms',4)+`<button class="u-btn" onclick="w8Ohm()">Calculate</button>`+out('w8ohO')),
card('w8ke','🏃','Kinetic Energy',num('w8keM','Mass kg',2)+num('w8keV','Speed m/s',10)+`<button class="u-btn" onclick="w8Ke()">Calculate</button>`+out('w8keO')),
card('w8wpm','⌨️','Typing Speed Calculator',num('w8wpW','Words typed',120)+num('w8wpS','Seconds',60)+`<button class="u-btn" onclick="w8Wpm()">Calculate</button>`+out('w8wpO')),
card('w8loan','🏠','Loan Payoff Extra Payment',num('w8loP','Loan ₹',500000)+num('w8loR','Yearly %',9)+num('w8loE','EMI ₹',10000)+`<button class="u-btn" onclick="w8Loan()">Calculate</button>`+out('w8loO')+`<p>Estimate only, not financial advice.</p>`),
].join('')+`</div><script>
function $(i){return document.getElementById(i)}function v(i){return parseFloat($(i).value)||0}function s(i,t){$(i).textContent=t}
function w8Infl(){s('w8inO','Future cost ≈ ₹'+Math.round(v('w8inA')*Math.pow(1+v('w8inR')/100,v('w8inY'))).toLocaleString('en-IN'))}
function w8Ctc(){var m=v('w8ctA')/12;s('w8ctO','Gross ≈ ₹'+Math.round(m).toLocaleString('en-IN')+'/month · rough in-hand 75-85% ≈ ₹'+Math.round(m*.75).toLocaleString('en-IN')+'–₹'+Math.round(m*.85).toLocaleString('en-IN'))}
function w8Cgpa(){s('w8cgO',(v('w8cgA')*9.5).toFixed(1)+'% (CBSE-style ×9.5; your board may differ)')}
function w8Dpi(){s('w8dpO',Math.round(Math.hypot(v('w8dpW'),v('w8dpH'))/v('w8dpS'))+' PPI')}
function w8Bw(){var sec=v('w8bwS')*8/v('w8bwM');s('w8bwO',sec<60?Math.ceil(sec)+' seconds':(sec/60).toFixed(1)+' minutes')}
function w8Mile(){var m=v('w8miD')/v('w8miF');s('w8miO',m.toFixed(1)+' km/litre · ₹'+(v('w8miP')/m).toFixed(2)+'/km')}
function w8Zod(){var d=new Date($('w8zoD').value),m=d.getMonth()+1,day=d.getDate(),z=[['Capricorn',19],['Aquarius',18],['Pisces',20],['Aries',19],['Taurus',20],['Gemini',20],['Cancer',22],['Leo',22],['Virgo',22],['Libra',22],['Scorpio',21],['Sagittarius',21],['Capricorn',31]];s('w8zoO',day<=z[m-1][1]?z[m-1][0]:z[m][0])}
function w8Cz(){var a=['Rat','Ox','Tiger','Rabbit','Dragon','Snake','Horse','Goat','Monkey','Rooster','Dog','Pig'];s('w8czO',a[((Math.floor(v('w8czY'))-4)%12+12)%12]+' (approx; lunar new year shifts dates)')}
function w8Dow(){s('w8dwO',new Date($('w8dwD').value+'T12:00:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}
function w8Week(){var d=new Date($('w8wkD').value+'T12:00:00'),t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())),day=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-day);var y=new Date(Date.UTC(t.getUTCFullYear(),0,1));s('w8wkO','ISO week '+Math.ceil(((t-y)/864e5+1)/7)+' of '+t.getUTCFullYear())}
function w8Rep(){s('w8rpO',$('w8rpT').value.repeat(Math.min(100,Math.max(1,v('w8rpN')))))}
function w8Ext(){var t=$('w8exT').value,e=t.match(/[\\w.+-]+@[\\w-]+\\.[\\w.]+/g)||[],u=t.match(/https?:\\/\\/[^\\s]+/g)||[];s('w8exO','Emails: '+(e.join(', ')||'none')+'\\nLinks: '+(u.join(', ')||'none'))}
function w8Jmin(){try{var j=JSON.stringify(JSON.parse($('w8jmT').value));s('w8jmO',j+' ('+j.length+' chars)')}catch(e){s('w8jmO','Invalid JSON: '+e.message)}}
function w8Rad(){var n=Math.max(0,v('w8raN'));$('w8raP').style.borderRadius=n+'px';s('w8raO','border-radius: '+n+'px;')}
function w8Tri(){var a=v('w8trA'),b=v('w8trB'),c=v('w8trC'),p=(a+b+c)/2,ar=Math.sqrt(p*(p-a)*(p-b)*(p-c));s('w8trO',isNaN(ar)?'Not a valid triangle':'Area = '+ar.toFixed(2)+' · Perimeter = '+(a+b+c))}
function w8Circ(){var r=v('w8ciR');s('w8ciO','Area '+(Math.PI*r*r).toFixed(2)+' · Circumference '+(2*Math.PI*r).toFixed(2)+' · Diameter '+(2*r))}
function w8Ohm(){var i=v('w8ohV')/v('w8ohR');s('w8ohO','Current '+i.toFixed(2)+' A · Power '+(v('w8ohV')*i).toFixed(1)+' W')}
function w8Ke(){s('w8keO',(0.5*v('w8keM')*v('w8keV')*v('w8keV')).toFixed(1)+' joules')}
function w8Wpm(){s('w8wpO',Math.round(v('w8wpW')/(v('w8wpS')/60))+' words per minute')}
function w8Loan(){var bal=v('w8loP'),r=v('w8loR')/1200,emi=v('w8loE'),m=0,tot=0;if(emi<=bal*r){s('w8loO','EMI too small — interest alone is ₹'+Math.round(bal*r));return}while(bal>0&&m<1200){var i=bal*r;tot+=i;bal-=Math.min(emi-i,bal);m++}s('w8loO','Debt-free in '+m+' months ('+(m/12).toFixed(1)+' years) · total interest ≈ ₹'+Math.round(tot).toLocaleString('en-IN'))}
</script>`;
const GAMES=CSS+`<h2>🆕 16 more games — 80 total</h2><div class="u-grid">`+[
card('w8simon','🟢','Simon Memory (Colour Sequence)',`<p>Watch the colours, repeat the sequence.</p><button class="u-btn" onclick="w8SimonStart()">Start</button><div id="w8siB"></div>`+out('w8siO')),
card('w8mole','🔨','Whack-a-Mole (20s)',`<p>Tap the mole! 20 seconds.</p><button class="u-btn" onclick="w8MoleStart()">Start</button><div id="w8moG" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px"></div>`+out('w8moO')),
card('w8aim','🎯','Aim Trainer (10 Targets)',`<p>Tap 10 targets as fast as you can.</p><button class="u-btn" id="w8aiB" onclick="w8Aim()" style="width:100%;height:110px">Start</button>`+out('w8aiO')),
card('w8hang','🪢','Hangman (Word Guess)',`<p id="w8haW" style="letter-spacing:3px;font-size:20px"></p><input id="w8haI" maxlength="1" aria-label="Guess a letter" placeholder="One letter"><button class="u-btn" onclick="w8Hang()">Guess</button><button class="u-btn" onclick="w8HangNew()">New word</button>`+out('w8haO')),
card('w8stroop','🌈','Stroop Test',`<p id="w8stW" style="font-size:30px;font-weight:900"></p><p>Tap the INK colour, not the word.</p><div id="w8stB"></div>`+out('w8stO')),
card('w8tf','✅','True or False',`<p id="w8tfQ"></p><button class="u-btn" onclick="w8Tf(true)">True</button><button class="u-btn" onclick="w8Tf(false)">False</button>`+out('w8tfO')),
card('w8emoji','🎬','Emoji Guess',`<p id="w8emQ" style="font-size:34px"></p><input id="w8emI" aria-label="Your guess" placeholder="What is it?"><button class="u-btn" onclick="w8Emoji()">Guess</button><button class="u-btn" onclick="w8EmojiNew()">Next</button>`+out('w8emO')),
card('w8dicep','🎲','Dice Poker (points)',`<p>Roll 5 dice, best hand wins points. No money.</p><button class="u-btn" onclick="w8DiceP()">Roll</button>`+out('w8dpkO')),
card('w8guess','🔢','Number Guessing',`<p>I picked 1–100. 7 tries!</p><input id="w8guI" type="number" aria-label="Your guess"><button class="u-btn" onclick="w8Guess()">Guess</button><button class="u-btn" onclick="w8GuessNew()">New</button>`+out('w8guO')),
card('w8rpsls','✂️','Rock Paper Scissors Lizard Spock',`<div id="w8rpB"></div>`+out('w8rpsO')),
card('w8coin','🪙','Coin Streak',`<p>Call heads/tails, build a streak.</p><button class="u-btn" onclick="w8Coin(0)">Heads</button><button class="u-btn" onclick="w8Coin(1)">Tails</button>`+out('w8coO')),
card('w8lights','💡','Lights Out (Neighbour Flip)',`<p>Turn all lights off. Tapping flips neighbours.</p><div id="w8liG" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px"></div><button class="u-btn" onclick="w8LightsNew()">New puzzle</button>`+out('w8liO')),
card('w8chain','🔗','Word Chain',`<p id="w8chW"></p><input id="w8chI" aria-label="Next word" placeholder="Word starting with last letter"><button class="u-btn" onclick="w8Chain()">Play</button>`+out('w8chO')),
card('w8pattern','🧩','Pattern Copy',`<p id="w8paQ" style="font-size:26px"></p><input id="w8paI" aria-label="Copy the pattern" placeholder="Type the symbols"><button class="u-btn" onclick="w8Pattern()">Check</button><button class="u-btn" onclick="w8PatternNew()">New</button>`+out('w8paO')),
card('w8draw','⚡','Quick Draw Reflex',`<button class="u-btn" id="w8qdB" onclick="w8Draw()" style="width:100%;height:90px">Wait for green… tap to arm</button>`+out('w8qdO')),
card('w8cityhl','🏙️','Higher or Lower: Cities',`<p id="w8chQ"></p><button class="u-btn" onclick="w8CityHL(1)">Higher</button><button class="u-btn" onclick="w8CityHL(-1)">Lower</button>`+out('w8chlO')),
].join('')+`</div><script>
function $(i){return document.getElementById(i)}function s(i,t){$(i).textContent=t}
var w8siSeq=[],w8siPos=0,w8siCols=['#e74c3c','#2ecc71','#3498db','#f1c40f'];
function w8SimonRender(){$('w8siB').innerHTML=w8siCols.map(function(c,i){return '<button aria-label="colour '+(i+1)+'" onclick="w8SimonTap('+i+')" style="width:56px;height:56px;margin:4px;border-radius:14px;border:0;background:'+c+';cursor:pointer"></button>'}).join('')}
function w8SimonStart(){w8siSeq=[];w8SimonRender();w8SimonNext()}
function w8SimonNext(){w8siSeq.push(Math.floor(Math.random()*4));w8siPos=0;s('w8siO','Level '+w8siSeq.length+': '+w8siSeq.map(function(x){return ['🔴','🟢','🔵','🟡'][x]}).join(' '))}
function w8SimonTap(i){if(!w8siSeq.length)return;if(i===w8siSeq[w8siPos]){w8siPos++;if(w8siPos===w8siSeq.length){s('w8siO','✅ Level cleared!');setTimeout(w8SimonNext,700)}}else{s('w8siO','❌ Wrong. Score '+(w8siSeq.length-1));w8siSeq=[]}}
var w8moScore=0,w8moPos=-1,w8moEnd=0,w8moT=null;
function w8MoleRender(){$('w8moG').innerHTML=Array.from({length:9},function(_,i){return '<button aria-label="hole '+(i+1)+'" onclick="w8MoleTap('+i+')" style="height:56px;font-size:26px;border-radius:12px;border:0;background:rgba(0,0,0,.3);cursor:pointer">'+(i===w8moPos?'🐹':'🕳️')+'</button>'}).join('')}
function w8MoleStart(){w8moScore=0;w8moEnd=Date.now()+20000;clearInterval(w8moT);w8moT=setInterval(function(){if(Date.now()>w8moEnd){clearInterval(w8moT);w8moPos=-1;w8MoleRender();s('w8moO','⏰ Score '+w8moScore);return}w8moPos=Math.floor(Math.random()*9);w8MoleRender();s('w8moO','Score '+w8moScore)},750);w8MoleRender()}
function w8MoleTap(i){if(i===w8moPos){w8moScore++;w8moPos=-1;w8MoleRender();s('w8moO','Score '+w8moScore)}}
var w8aiN=0,w8aiT=0;function w8Aim(){var b=$('w8aiB');if(w8aiN===0){w8aiT=Date.now()}w8aiN++;if(w8aiN>10){s('w8aiO','🎯 10 targets in '+((Date.now()-w8aiT)/1000).toFixed(2)+'s');w8aiN=0;b.textContent='Start again';b.style.marginLeft='0';return}b.textContent='🎯 '+w8aiN+'/10';b.style.width=(40+Math.random()*50)+'%';b.style.marginLeft=(Math.random()*40)+'%'}
var w8haWords=['planet','guitar','monsoon','zeprox','cricket','rainbow','library','mountain'],w8haWord='',w8haGot=[],w8haLeft=6;
function w8HangNew(){w8haWord=w8haWords[Math.floor(Math.random()*w8haWords.length)];w8haGot=[];w8haLeft=6;w8HangRender();s('w8haO','6 wrong guesses allowed')}
function w8HangRender(){$('w8haW').textContent=w8haWord.split('').map(function(c){return w8haGot.includes(c)?c:'_'}).join(' ')}
function w8Hang(){var c=($('w8haI').value||'').toLowerCase();$('w8haI').value='';if(!c)return;if(w8haWord.includes(c)){if(!w8haGot.includes(c))w8haGot.push(c)}else w8haLeft--;w8HangRender();if(w8haWord.split('').every(function(x){return w8haGot.includes(x)}))s('w8haO','🎉 You win: '+w8haWord);else if(w8haLeft<=0)s('w8haO','❌ It was '+w8haWord);else s('w8haO',w8haLeft+' wrong guesses left')}
var w8stCols=[['RED','#e74c3c'],['GREEN','#2ecc71'],['BLUE','#3498db'],['YELLOW','#f1c40f']],w8stAns=0,w8stScore=0,w8stT=0;
function w8StroopNew(){var w=Math.floor(Math.random()*4);w8stAns=Math.floor(Math.random()*4);var el=$('w8stW');el.textContent=w8stCols[w][0];el.style.color=w8stCols[w8stAns][1];w8stT=Date.now();$('w8stB').innerHTML=w8stCols.map(function(c,i){return '<button class="u-btn" onclick="w8Stroop('+i+')">'+c[0]+'</button>'}).join('')}
function w8Stroop(i){if(i===w8stAns){w8stScore++;s('w8stO','✅ '+((Date.now()-w8stT)/1000).toFixed(2)+'s · streak '+w8stScore)}else{w8stScore=0;s('w8stO','❌ That was the word, not the ink')}w8StroopNew()}
var w8tfData=[['The Earth orbits the Sun.',1],['Water boils at 50°C at sea level.',0],['India has 28 states.',1],['The Moon is a star.',0],['Humans need oxygen to breathe.',1],['Ice is hotter than steam.',0],['Tokyo is the capital of Japan.',1],['Spiders have six legs.',0]],w8tfI=0,w8tfScore=0;
function w8TfShow(){$('w8tfQ').textContent=w8tfData[w8tfI%w8tfData.length][0]}
function w8Tf(x){var ok=(x?1:0)===w8tfData[w8tfI%w8tfData.length][1];if(ok)w8tfScore++;w8tfI++;s('w8tfO',(ok?'✅':'❌')+' Score '+w8tfScore+'/'+w8tfI);w8TfShow()}
var w8emData=[['🦁👑','lion king'],['🚢🧊','titanic'],['🕷️👨','spiderman'],['🍕🇮🇹','pizza'],['🚀🌕','moon landing'],['🐼🥋','kung fu panda']],w8emI=0;
function w8EmojiNew(){w8emI=Math.floor(Math.random()*w8emData.length);$('w8emQ').textContent=w8emData[w8emI][0];s('w8emO','')}
function w8Emoji(){s('w8emO',$('w8emI').value.trim().toLowerCase()===w8emData[w8emI][1]?'🎉 Correct!':'Try again — hint: '+w8emData[w8emI][1].split(' ').length+' word(s)')}
function w8DiceP(){var d=Array.from({length:5},function(){return 1+Math.floor(Math.random()*6)}),c={};d.forEach(function(x){c[x]=(c[x]||0)+1});var m=Math.max.apply(null,Object.values(c)),pairs=Object.values(c).filter(function(x){return x===2}).length,hand=m===5?'Five of a kind! 🏆':m===4?'Four of a kind':(m===3&&pairs===1)?'Full house':m===3?'Three of a kind':pairs===2?'Two pairs':pairs===1?'One pair':'High die';s('w8dpkO',d.map(function(x){return '⚀⚁⚂⚃⚄⚅'[x-1]}).join(' ')+' — '+hand)}
var w8guN=0,w8guLeft=7;function w8GuessNew(){w8guN=1+Math.floor(Math.random()*100);w8guLeft=7;s('w8guO','New number picked')}
function w8Guess(){var g=parseInt($('w8guI').value);if(!w8guN)w8GuessNew();w8guLeft--;if(g===w8guN){s('w8guO','🎉 Correct!');w8guN=0}else if(w8guLeft<=0){s('w8guO','❌ It was '+w8guN);w8guN=0}else s('w8guO',(g<w8guN?'⬆️ Higher':'⬇️ Lower')+' · '+w8guLeft+' tries left')}
var w8rpNames=['Rock','Paper','Scissors','Lizard','Spock'],w8rpBeat={0:[2,3],1:[0,4],2:[1,3],3:[1,4],4:[0,2]},w8rpScore=0;
function w8RpsRender(){$('w8rpB').innerHTML=w8rpNames.map(function(n,i){return '<button class="u-btn" onclick="w8Rps('+i+')">'+n+'</button>'}).join('')}
function w8Rps(i){var a=Math.floor(Math.random()*5);if(i===a)s('w8rpsO','🤝 Draw — both '+w8rpNames[i]);else if(w8rpBeat[i].includes(a)){w8rpScore++;s('w8rpsO','✅ '+w8rpNames[i]+' beats '+w8rpNames[a]+' · wins '+w8rpScore)}else s('w8rpsO','❌ '+w8rpNames[a]+' beats '+w8rpNames[i])}
var w8coStreak=0;function w8Coin(x){var r=Math.floor(Math.random()*2);if(r===x){w8coStreak++;s('w8coO','✅ '+(r?'Tails':'Heads')+' · streak '+w8coStreak)}else{w8coStreak=0;s('w8coO','❌ '+(r?'Tails':'Heads')+' · streak reset')}}
var w8li=[];function w8LightsNew(){w8li=Array.from({length:16},function(){return Math.random()<.4});w8LightsRender();s('w8liO','')}
function w8LightsRender(){$('w8liG').innerHTML=w8li.map(function(on,i){return '<button aria-label="light '+(i+1)+(on?' on':' off')+'" onclick="w8Lights('+i+')" style="height:48px;border-radius:10px;border:0;cursor:pointer;background:'+(on?'#F0C419':'rgba(0,0,0,.35)')+'">'+(on?'💡':'')+'</button>'}).join('')}
function w8Lights(i){[i,i-4,i+4].forEach(function(j){if(j>=0&&j<16)w8li[j]=!w8li[j]});if(i%4>0)w8li[i-1]=!w8li[i-1];if(i%4<3)w8li[i+1]=!w8li[i+1];w8LightsRender();if(w8li.every(function(x){return !x}))s('w8liO','🎉 All lights out!')}
var w8chWord='zeprox',w8chScore=0;function w8ChainShow(){$('w8chW').textContent='Current: '+w8chWord+' → next starts with "'+w8chWord.slice(-1).toUpperCase()+'"'}
function w8Chain(){var w=$('w8chI').value.trim().toLowerCase();if(w.length<2||w[0]!==w8chWord.slice(-1)){s('w8chO','❌ Must start with '+w8chWord.slice(-1).toUpperCase());return}w8chWord=w;w8chScore++;$('w8chI').value='';w8ChainShow();s('w8chO','✅ Chain length '+w8chScore)}
var w8paSyms=['★','●','▲','◆','♥','✿'],w8paSeq='';function w8PatternNew(){w8paSeq=Array.from({length:5},function(){return w8paSyms[Math.floor(Math.random()*6)]}).join('');$('w8paQ').textContent=w8paSeq;s('w8paO','Copy it exactly')}
function w8Pattern(){s('w8paO',$('w8paI').value.trim()===w8paSeq?'🎉 Perfect copy!':'❌ Not quite — check each symbol')}
var w8qdState=0,w8qdT=0,w8qdTimer=null;
function w8Draw(){var b=$('w8qdB');if(w8qdState===0){w8qdState=1;b.textContent='Wait…';b.style.background='#e74c3c';w8qdTimer=setTimeout(function(){w8qdState=2;w8qdT=Date.now();b.textContent='TAP!';b.style.background='#2ecc71'},800+Math.random()*2200)}else if(w8qdState===1){clearTimeout(w8qdTimer);w8qdState=0;b.textContent='Too soon! Tap to arm';b.style.background=''}else{w8qdState=0;b.textContent='Tap to arm again';b.style.background='';s('w8qdO','⚡ '+((Date.now()-w8qdT))+' ms')}}
var w8cities=[['Tokyo',37],['Delhi',33],['Shanghai',29],['Sao Paulo',22],['Cairo',21],['Mumbai',21],['Beijing',21],['Dhaka',23],['Osaka',19],['New York',19],['Karachi',18],['Buenos Aires',15],['London',14],['Paris',11],['Jaipur',4],['Sydney',5]],w8chlA=null,w8chlB=null,w8chlScore=0;
function w8CityHLNew(){w8chlA=w8cities[Math.floor(Math.random()*w8cities.length)];do{w8chlB=w8cities[Math.floor(Math.random()*w8cities.length)]}while(w8chlB===w8chlA);$('w8chQ').textContent=w8chlA[0]+' metro ≈ '+w8chlA[1]+'M people. Is '+w8chlB[0]+' higher or lower?'}
function w8CityHL(x){var ok=(w8chlB[1]-w8chlA[1])*x>0;if(ok)w8chlScore++;s('w8chlO',(ok?'✅':'❌')+' '+w8chlB[0]+' ≈ '+w8chlB[1]+'M (approx) · score '+w8chlScore);w8CityHLNew()}
w8HangNew();w8StroopNew();w8TfShow();w8EmojiNew();w8RpsRender();w8LightsNew();w8ChainShow();w8PatternNew();w8CityHLNew();w8SimonRender();w8MoleRender();
</script>`;
function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/']; if(t&&!(t.extra||'').includes('120 total')){t.extra=(t.extra||'')+TOOLS;t.title='Free Online Tools — 120 Calculators & Utilities | ZEProX';t.h1='🛠️ ZEProX Tools — 120 free everyday tools';t.desc='120 free everyday tools on your device: SIP, EMI, GST, JSON, QR, world clock, pomodoro, ciphers, converters and more. No login.';}
  const g=SEO_PAGES['/games/']; if(g&&!(g.extra||'').includes('80 total')){g.extra=(g.extra||'')+GAMES;g.title='Free Browser Games — 80 Playable Games | ZEProX';g.h1='🎮 ZEProX Games — 80 free playable games';}
  const d=SEO_PAGES['/discover/']; if(d&&d.extra)d.extra=d.extra.replace(/64 games/g,'80 games').replace(/100 everyday tools/g,'120 everyday tools').replace(/100 free tools/g,'120 free tools');
  const s=SEO_PAGES['/search/']; if(s&&!(s.extra||'').includes('zx-search-w8'))s.extra=(s.extra||'')+`<script>/*zx-search-w8*/try{IDX.push({t:'Tools — 120 free tools',u:'/tools/'},{t:'Games — 80 playable games',u:'/games/'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
