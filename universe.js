'use strict';
/* ZEProX Project Infinity 2.0 Wave 1: Tools, Learn, Games+, Search, My ZEProX.
   Everything runs on-device; notes/todos/favorites stay in localStorage. */
const CSS = `<style>
.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr));gap:14px}
.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px}
.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:9px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit}
.u-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:8px 16px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}
.u-out{font-weight:700;min-height:1.4em;word-break:break-word}.u-big{font-size:34px;font-weight:900}
canvas.u-cv{background:rgba(0,0,0,.35);border-radius:12px;max-width:100%;touch-action:none}
.u-cells{display:grid;gap:4px}.u-cell{aspect-ratio:1;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.12);border-radius:8px;font-weight:800;cursor:pointer;border:0;color:inherit}
.fav{float:right;background:none;border:0;font-size:20px;cursor:pointer;color:#F0C419;min-width:44px;min-height:44px}
</style>`;
const FAV = `<script>function zxFav(el,name,href){var f=[];try{f=JSON.parse(localStorage.getItem('zx-favs')||'[]')}catch(e){}var i=f.findIndex(function(x){return x.href===href});if(i>=0){f.splice(i,1);el.textContent='☆'}else{f.push({name:name,href:href});el.textContent='★'}try{localStorage.setItem('zx-favs',JSON.stringify(f))}catch(e){}}
document.querySelectorAll('[data-fav]').forEach(function(b){try{var f=JSON.parse(localStorage.getItem('zx-favs')||'[]');if(f.some(function(x){return x.href===b.dataset.href}))b.textContent='★'}catch(e){}b.onclick=function(){zxFav(b,b.dataset.fav,b.dataset.href)}});</script>`;
function card(id, icon, name, inner) {
  return `<div class="u-card" id="${id}"><button class="fav" data-fav="${name}" data-href="/tools/#${id}" aria-label="Favorite ${name}">☆</button><h3>${icon} ${name}</h3>${inner}</div>`;
}
const TOOLS = CSS + `<div class="u-grid">` + [
  card('calculator','🧮','Calculator',`<input id="calcIn" placeholder="e.g. 12*8+5" inputmode="decimal"><button class="u-btn" onclick="calcGo()">=</button><p class="u-out" id="calcOut"></p>`),
  card('converter','📐','Unit Converter',`<input id="cvIn" type="number" value="1"><select id="cvType"><option value="km-mi">km → miles</option><option value="mi-km">miles → km</option><option value="kg-lb">kg → lb</option><option value="lb-kg">lb → kg</option><option value="c-f">°C → °F</option><option value="f-c">°F → °C</option><option value="cm-in">cm → inch</option><option value="in-cm">inch → cm</option></select><button class="u-btn" onclick="cvGo()">Convert</button><p class="u-out" id="cvOut"></p>`),
  card('worldclock','🌍','World Clock',`<p class="u-out" id="wcOut">…</p>`),
  card('stopwatch','⏱️','Stopwatch',`<p class="u-big" id="swOut">00:00.0</p><button class="u-btn" onclick="swGo()">Start/Stop</button><button class="u-btn" onclick="swReset()">Reset</button>`),
  card('timer','⏳','Timer',`<input id="tmIn" type="number" value="5" min="1"> minutes <button class="u-btn" onclick="tmGo()">Start</button><p class="u-big" id="tmOut"></p>`),
  card('pomodoro','🍅','Pomodoro',`<p class="u-big" id="poOut">25:00</p><button class="u-btn" onclick="poGo()">Focus 25m</button><button class="u-btn" onclick="poBreak()">Break 5m</button>`),
  card('password','🔐','Password Generator',`<input id="pwLen" type="number" value="16" min="8" max="64"><button class="u-btn" onclick="pwGo()">Generate</button><p class="u-out" id="pwOut"></p><p>Generated on your device, never sent anywhere.</p>`),
  card('qr','🔳','QR Code Generator',`<input id="qrIn" placeholder="Text or URL"><button class="u-btn" onclick="qrGo()">Make QR</button><p id="qrOut"></p>`),
  card('wordcount','📝','Word Counter',`<textarea id="wcIn" rows="4" placeholder="Type or paste text"></textarea><p class="u-out" id="wcOut2">0 words · 0 characters</p>`),
  card('formatter','✂️','Text Formatter',`<textarea id="tfIn" rows="3"></textarea><button class="u-btn" onclick="tfGo('up')">UPPER</button><button class="u-btn" onclick="tfGo('low')">lower</button><button class="u-btn" onclick="tfGo('cap')">Capitalize</button><p class="u-out" id="tfOut"></p>`),
  card('palette','🎨','Colour Palette',`<button class="u-btn" onclick="palGo()">New palette</button><div id="palOut" style="display:flex;gap:6px;margin-top:8px"></div>`),
  card('wheel','🎡','Decision Wheel',`<input id="whIn" value="Yes,No,Maybe later"><button class="u-btn" onclick="whGo()">Spin</button><p class="u-big" id="whOut"></p>`),
  card('names','✨','Name Generator',`<button class="u-btn" onclick="nmGo()">Generate names</button><p class="u-out" id="nmOut"></p>`),
  card('notepad','🗒️','Notepad',`<textarea id="npIn" rows="5" placeholder="Saved only on this device"></textarea><p class="u-out" id="npOut"></p>`),
  card('todo','✅','To-Do List',`<input id="tdIn" placeholder="New task + Enter"><ul id="tdOut"></ul>`),
  card('markdown','⬇️','Markdown Preview',`<textarea id="mdIn" rows="4"># Hello&#10;**bold** and *italic*</textarea><div id="mdOut"></div>`),
  card('age','🎂','Age Calculator',`<input id="ageIn" type="date"><button class="u-btn" onclick="ageGo()">Calculate</button><p class="u-out" id="ageOut"></p>`),
  card('bmi','⚖️','BMI Calculator',`<input id="bmiH" type="number" placeholder="Height cm"><input id="bmiW" type="number" placeholder="Weight kg"><button class="u-btn" onclick="bmiGo()">Calculate</button><p class="u-out" id="bmiOut"></p>`),
  card('percent','％','Percentage',`<input id="pcA" type="number" placeholder="Part"><input id="pcB" type="number" placeholder="Whole"><button class="u-btn" onclick="pcGo()">%</button><p class="u-out" id="pcOut"></p>`),
  card('random','🎲','Random Number',`<input id="rnA" type="number" value="1"><input id="rnB" type="number" value="100"><button class="u-btn" onclick="rnGo()">Roll</button><p class="u-big" id="rnOut"></p>`),
].join('') + `</div>
<script>
function $(i){return document.getElementById(i)}
function calcGo(){var v=$('calcIn').value;if(!/^[0-9+\\-*/(). %]+$/.test(v)){$('calcOut').textContent='Numbers and + - * / ( ) only';return}try{$('calcOut').textContent='= '+Function('return('+v+')')()}catch(e){$('calcOut').textContent='Invalid expression'}}
function cvGo(){var v=parseFloat($('cvIn').value),t=$('cvType').value,r={'km-mi':v*.621371,'mi-km':v*1.60934,'kg-lb':v*2.20462,'lb-kg':v*.453592,'c-f':v*9/5+32,'f-c':(v-32)*5/9,'cm-in':v/2.54,'in-cm':v*2.54}[t];$('cvOut').textContent=isNaN(r)?'Enter a number':r.toFixed(3)}
setInterval(function(){var z=['Asia/Kolkata','Europe/London','America/New_York','Asia/Tokyo','Australia/Sydney','UTC'];$('wcOut').innerHTML=z.map(function(t){return t.split('/').pop().replace('_',' ')+': '+new Date().toLocaleTimeString('en-GB',{timeZone:t,hour:'2-digit',minute:'2-digit'})}).join('<br>')},1000);
var swT=null,swS=0,swA=0;function swGo(){if(swT){clearInterval(swT);swT=null;swA+=Date.now()-swS}else{swS=Date.now();swT=setInterval(function(){var ms=swA+Date.now()-swS;$('swOut').textContent=String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+Math.floor(ms/100)%10},100)}}function swReset(){clearInterval(swT);swT=null;swA=0;$('swOut').textContent='00:00.0'}
var tmT=null;function count(el,sec,done){clearInterval(tmT);var end=Date.now()+sec*1000;tmT=setInterval(function(){var s=Math.max(0,Math.round((end-Date.now())/1000));el.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(s<=0){clearInterval(tmT);el.textContent=done;try{navigator.vibrate&&navigator.vibrate(300)}catch(e){}}},250)}
function tmGo(){count($('tmOut'),Math.max(1,parseFloat($('tmIn').value)||5)*60,'⏰ Time up!')}
function poGo(){count($('poOut'),1500,'✅ Focus done — break!')}function poBreak(){count($('poOut'),300,'🍅 Back to focus')}
function pwGo(){var n=Math.min(64,Math.max(8,parseInt($('pwLen').value)||16)),c='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*',a=new Uint32Array(n);crypto.getRandomValues(a);$('pwOut').textContent=Array.from(a,function(x){return c[x%c.length]}).join('')}
function qrGo(){var v=$('qrIn').value;$('qrOut').innerHTML='';if(!v){$('qrOut').textContent='Enter text first';return}function draw(){new QRCode($('qrOut'),{text:v,width:160,height:160})}if(window.QRCode)draw();else{$('qrOut').textContent='Loading QR library…';var sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';sc.onload=draw;sc.onerror=function(){$('qrOut').textContent='QR library needs internet once'};document.head.appendChild(sc)}}
$('wcIn').oninput=function(){var v=this.value;$('wcOut2').textContent=(v.trim()?v.trim().split(/\\s+/).length:0)+' words · '+v.length+' characters · '+(v.trim()?Math.max(1,Math.round(v.trim().split(/\\s+/).length/200)):0)+' min read'};
function tfGo(m){var v=$('tfIn').value;$('tfOut').textContent=m==='up'?v.toUpperCase():m==='low'?v.toLowerCase():v.replace(/\\b\\w/g,function(c){return c.toUpperCase()})}
function palGo(){var h='';for(var i=0;i<5;i++){var c='#'+Math.floor(Math.random()*16777215).toString(16).padStart(6,'0');h+='<div style="flex:1;height:64px;border-radius:10px;background:'+c+'" title="'+c+'"></div>'};$('palOut').innerHTML=h}
function whGo(){var o=$('whIn').value.split(',').map(function(s){return s.trim()}).filter(Boolean);if(!o.length)return;var n=0,t=setInterval(function(){$('whOut').textContent=o[Math.floor(Math.random()*o.length)];if(++n>14)clearInterval(t)},90)}
function nmGo(){var a=['Zeo','Nova','Kai','Ari','Mira','Leo','Zara','Rio','Ivy','Omar'],b=['fox','wave','star','moon','peak','byte','glow','wind'];$('nmOut').textContent=Array.from({length:5},function(){return a[Math.floor(Math.random()*a.length)]+b[Math.floor(Math.random()*b.length)]+Math.floor(Math.random()*99)}).join(' · ')}
try{$('npIn').value=localStorage.getItem('zx-note')||''}catch(e){}$('npIn').oninput=function(){try{localStorage.setItem('zx-note',this.value);$('npOut').textContent='Saved on this device ✓'}catch(e){}};
function tdRender(){var t=[];try{t=JSON.parse(localStorage.getItem('zx-todo')||'[]')}catch(e){}$('tdOut').innerHTML=t.map(function(x,i){return '<li><label><input type="checkbox" '+(x.done?'checked':'')+' onchange="tdToggle('+i+')"> '+(x.done?'<s>':'')+x.text.replace(/</g,'&lt;')+(x.done?'</s>':'')+'</label></li>'}).join('')}
function tdSave(t){try{localStorage.setItem('zx-todo',JSON.stringify(t))}catch(e){}tdRender()}
function tdToggle(i){var t=JSON.parse(localStorage.getItem('zx-todo')||'[]');t[i].done=!t[i].done;tdSave(t)}
$('tdIn').onkeydown=function(e){if(e.key==='Enter'&&this.value.trim()){var t=[];try{t=JSON.parse(localStorage.getItem('zx-todo')||'[]')}catch(x){}t.push({text:this.value.trim(),done:false});this.value='';tdSave(t)}};tdRender();
function mdGo(){var v=$('mdIn').value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/^# (.*)$/gm,'<h3>$1</h3>').replace(/\\*\\*(.+?)\\*\\*/g,'<b>$1</b>').replace(/\\*(.+?)\\*/g,'<i>$1</i>').replace(/\\n/g,'<br>');$('mdOut').innerHTML=v}$('mdIn').oninput=mdGo;mdGo();
function ageGo(){var d=new Date($('ageIn').value);if(isNaN(d))return;var n=new Date(),y=n.getFullYear()-d.getFullYear();if(n<new Date(n.getFullYear(),d.getMonth(),d.getDate()))y--;$('ageOut').textContent=y+' years old · '+Math.floor((n-d)/864e5).toLocaleString()+' days'}
function bmiGo(){var h=parseFloat($('bmiH').value)/100,w=parseFloat($('bmiW').value);if(!h||!w)return;var b=w/(h*h);$('bmiOut').textContent='BMI '+b.toFixed(1)+' — '+(b<18.5?'underweight':b<25?'healthy range':b<30?'overweight':'obese range')+' (general info, not medical advice)'}
function pcGo(){var a=parseFloat($('pcA').value),b=parseFloat($('pcB').value);$('pcOut').textContent=b?(a/b*100).toFixed(2)+'%':'Whole cannot be 0'}
function rnGo(){var a=parseInt($('rnA').value),b=parseInt($('rnB').value);if(b<a)[a,b]=[b,a];$('rnOut').textContent=a+Math.floor(Math.random()*(b-a+1))}
</script>` + FAV;

const LEARN = CSS + `<div class="u-grid">
<div class="u-card"><h3>🃏 Vocabulary Flashcards</h3><p class="u-big" id="fcWord"></p><p class="u-out" id="fcMean"></p><button class="u-btn" onclick="fcShow()">Show meaning</button><button class="u-btn" onclick="fcNext()">Next →</button><p class="u-out" id="fcScore"></p></div>
<div class="u-card"><h3>➗ Maths Practice</h3><p class="u-big" id="mqQ"></p><input id="mqIn" type="number" placeholder="Your answer"><button class="u-btn" onclick="mqGo()">Check</button><p class="u-out" id="mqOut"></p></div>
<div class="u-card"><h3>⌨️ Typing Practice</h3><p id="tyText"></p><input id="tyIn" placeholder="Type the sentence, then Enter"><p class="u-out" id="tyOut"></p></div>
<div class="u-card"><h3>🧠 General Knowledge Quiz</h3><p id="gkQ"></p><div id="gkOpts"></div><p class="u-out" id="gkOut"></p></div>
<div class="u-card"><h3>🌍 Geography Quiz</h3><p id="geoQ"></p><div id="geoOpts"></div><p class="u-out" id="geoOut"></p></div>
<div class="u-card"><h3>🗣️ English Speaking Practice</h3><p>Read aloud, then tap speak and repeat:</p><p class="u-out" id="spText"></p><button class="u-btn" onclick="spGo()">🔊 Listen</button><button class="u-btn" onclick="spNext()">Next sentence</button></div>
</div><script>
function $(i){return document.getElementById(i)}
var FC=[['serene','calm and peaceful'],['vivid','bright and clear'],['candid','honest and direct'],['resilient','able to recover quickly'],['curious','eager to learn'],['generous','happy to give'],['ancient','very old'],['brave','not afraid'],['rapid','very fast'],['humble','not proud'],['precise','exact'],['journey','a long trip']],fcI=0,fcSeen=0;
function fcNext(){fcI=Math.floor(Math.random()*FC.length);$('fcWord').textContent=FC[fcI][0];$('fcMean').textContent='';fcSeen++;$('fcScore').textContent=fcSeen+' cards seen'}function fcShow(){$('fcMean').textContent=FC[fcI][1]}fcNext();
var mqA=0,mqS=0,mqN=0;function mqNew(){var a=2+Math.floor(Math.random()*48),b=2+Math.floor(Math.random()*12),op=['+','-','×'][Math.floor(Math.random()*3)];mqA=op==='+'?a+b:op==='-'?a-b:a*b;$('mqQ').textContent=a+' '+op+' '+b+' = ?';$('mqIn').value=''}
function mqGo(){mqN++;if(parseFloat($('mqIn').value)===mqA){mqS++;$('mqOut').textContent='✅ Correct! Score '+mqS+'/'+mqN;mqNew()}else $('mqOut').textContent='❌ Try again. Score '+mqS+'/'+mqN}mqNew();
var TY=['The quick brown fox jumps over the lazy dog','Practice makes progress every single day','Learning a language opens a new world'],tyI=0,tyStart=0;
function tyNew(){$('tyText').textContent=TY[tyI];$('tyIn').value='';tyStart=Date.now()}$('tyIn').onkeydown=function(e){if(e.key!=='Enter')return;var ok=this.value.trim()===TY[tyI],sec=(Date.now()-tyStart)/1000,wpm=Math.round(TY[tyI].split(' ').length/(sec/60));$('tyOut').textContent=(ok?'✅ Perfect! ':'Keep practising. ')+wpm+' words/min';tyI=(tyI+1)%TY.length;tyNew()};tyNew();
function quiz(qid,oid,outid,data){var i=0,score=0;function show(){if(i>=data.length){$(qid).textContent='Finished! Score '+score+'/'+data.length;$(oid).innerHTML='';return}$(qid).textContent=data[i][0];$(oid).innerHTML=data[i][1].map(function(o,j){return '<button class="u-btn" data-j="'+j+'">'+o+'</button>'}).join('');$(oid).querySelectorAll('button').forEach(function(b){b.onclick=function(){var ok=+b.dataset.j===data[i][2];if(ok)score++;$(outid).textContent=ok?'✅ Correct':'❌ Answer: '+data[i][1][data[i][2]];i++;setTimeout(show,700)}})}show()}
quiz('gkQ','gkOpts','gkOut',[['Which planet is called the Red Planet?',['Venus','Mars','Jupiter'],1],['Water is made of hydrogen and…?',['Carbon','Oxygen','Nitrogen'],1],['How many continents are there?',['5','6','7'],2],['Which organ pumps blood?',['Liver','Heart','Lung'],1],['Largest ocean on Earth?',['Atlantic','Indian','Pacific'],2]]);
quiz('geoQ','geoOpts','geoOut',[['Capital of Japan?',['Seoul','Tokyo','Beijing'],1],['Capital of Australia?',['Sydney','Perth','Canberra'],2],['Which country has the largest population?',['India','USA','Indonesia'],0],['Capital of Canada?',['Toronto','Ottawa','Vancouver'],1],['The Sahara is a…?',['River','Desert','Mountain'],1]]);
var SP=['Hello, nice to meet you. Where are you from?','I am learning English every day.','Could you please speak a little slower?','That sounds interesting, tell me more.'],spI=0;
function spNext(){spI=(spI+1)%SP.length;$('spText').textContent=SP[spI]}$('spText').textContent=SP[0];
function spGo(){try{var u=new SpeechSynthesisUtterance(SP[spI]);u.lang='en-US';speechSynthesis.speak(u)}catch(e){}}
</script>` + FAV;

const GAMES2 = CSS + `<div class="card"><h2>🎮 10 new games — play right here</h2><div class="u-grid">
<div class="u-card"><h3>🔢 2048</h3><div class="u-cells" id="g2048" style="grid-template-columns:repeat(4,1fr)"></div><p class="u-out" id="g2048s"></p><button class="u-btn" onclick="init2048()">Restart</button><p>Arrow keys / swipe buttons:</p><button class="u-btn" onclick="move2048(0,-1)">↑</button><button class="u-btn" onclick="move2048(-1,0)">←</button><button class="u-btn" onclick="move2048(1,0)">→</button><button class="u-btn" onclick="move2048(0,1)">↓</button></div>
<div class="u-card"><h3>🔴 Connect Four vs AI</h3><div class="u-cells" id="uc4" style="grid-template-columns:repeat(7,1fr)"></div><p class="u-out" id="uc4s">Tap a column. You are 🔴</p><button class="u-btn" onclick="initC4()">Restart</button></div>
<div class="u-card"><h3>🃏 Memory Match</h3><div class="u-cells" id="mem" style="grid-template-columns:repeat(4,1fr)"></div><p class="u-out" id="mems"></p><button class="u-btn" onclick="initMem()">Restart</button></div>
<div class="u-card"><h3>🔤 Word Scramble</h3><p class="u-big" id="wsW"></p><input id="wsIn" placeholder="Unscramble it"><button class="u-btn" onclick="wsGo()">Check</button><p class="u-out" id="wss"></p></div>
<div class="u-card"><h3>🧩 Sudoku Lite (4×4)</h3><div class="u-cells" id="sud" style="grid-template-columns:repeat(4,1fr)"></div><p class="u-out" id="suds">Tap a cell to cycle 1-4. Each row/column/box needs 1-4.</p><button class="u-btn" onclick="initSud()">New puzzle</button></div>
<div class="u-card"><h3>💣 Minesweeper (6×6, 6 mines)</h3><div class="u-cells" id="mine" style="grid-template-columns:repeat(6,1fr)"></div><p class="u-out" id="mines"></p><button class="u-btn" onclick="initMine()">Restart</button></div>
<div class="u-card"><h3>🐍 Snake</h3><canvas class="u-cv" id="snake" width="240" height="240"></canvas><p class="u-out" id="snakes"></p><button class="u-btn" onclick="initSnake()">Start</button><br><button class="u-btn" onclick="snDir(0,-1)">↑</button><button class="u-btn" onclick="snDir(-1,0)">←</button><button class="u-btn" onclick="snDir(1,0)">→</button><button class="u-btn" onclick="snDir(0,1)">↓</button></div>
<div class="u-card"><h3>🧱 Breakout</h3><canvas class="u-cv" id="brk" width="280" height="220"></canvas><p class="u-out" id="brks"></p><button class="u-btn" onclick="initBrk()">Start</button><p>Move mouse / finger on canvas.</p></div>
<div class="u-card"><h3>🐤 Flappy</h3><canvas class="u-cv" id="flap" width="280" height="220"></canvas><p class="u-out" id="flaps"></p><button class="u-btn" onclick="initFlap()">Start / Flap</button></div>
<div class="u-card"><h3>⚡ Reaction Test</h3><button class="u-btn" id="react" style="width:100%;height:90px;font-size:20px">Tap to start</button><p class="u-out" id="reacts"></p></div>
</div></div><script>
function $(i){return document.getElementById(i)}
var b48,sc48;function spawn48(){var e=[];b48.forEach(function(r,y){r.forEach(function(v,x){if(!v)e.push([x,y])})});if(e.length){var p=e[Math.floor(Math.random()*e.length)];b48[p[1]][p[0]]=Math.random()<.9?2:4}}
function draw48(){$('g2048').innerHTML=b48.flat().map(function(v){return '<div class="u-cell" style="background:'+(v?'#F0C419':'rgba(255,255,255,.12)')+';color:'+(v?'#14121D':'inherit')+'">'+(v||'')+'</div>'}).join('');$('g2048s').textContent='Score '+sc48}
function init2048(){b48=Array.from({length:4},function(){return[0,0,0,0]});sc48=0;spawn48();spawn48();draw48()}
function slide48(r){r=r.filter(Boolean);for(var i=0;i<r.length-1;i++)if(r[i]===r[i+1]){r[i]*=2;sc48+=r[i];r.splice(i+1,1)}while(r.length<4)r.push(0);return r}
function move2048(dx,dy){var old=JSON.stringify(b48);for(var i=0;i<4;i++){var line=[];for(var j=0;j<4;j++){var x=dx?j:i,y=dy?j:i;line.push(b48[y][x])}if(dx>0||dy>0)line.reverse();line=slide48(line);if(dx>0||dy>0)line.reverse();for(var k=0;k<4;k++){var x2=dx?k:i,y2=dy?k:i;b48[y2][x2]=line[k]}}if(JSON.stringify(b48)!==old){spawn48();draw48();if(b48.flat().includes(2048))$('g2048s').textContent='🎉 2048! Score '+sc48}}
document.addEventListener('keydown',function(e){var m={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(m&&b48&&document.activeElement.tagName!=='INPUT'){e.preventDefault();move2048(m[0],m[1])}});init2048();
var c4b,c4over;function initC4(){c4b=Array.from({length:6},function(){return Array(7).fill(0)});c4over=false;drawC4();$('uc4s').textContent='Tap a column. You are 🔴'}
function drawC4(){$('uc4').innerHTML=c4b.flatMap(function(r,y){return r.map(function(v,x){return '<button class="u-cell" onclick="dropC4('+x+')">'+(v===1?'🔴':v===2?'🟡':'⚪')+'</button>'})}).join('')}
function c4win(p){for(var y=0;y<6;y++)for(var x=0;x<7;x++)for(var d of[[1,0],[0,1],[1,1],[1,-1]]){var ok=true;for(var k=0;k<4;k++){var xx=x+d[0]*k,yy=y+d[1]*k;if(xx<0||xx>6||yy<0||yy>5||c4b[yy][xx]!==p)ok=false}if(ok)return true}return false}
function dropC4(x,p){p=p||1;if(c4over)return;for(var y=5;y>=0;y--)if(!c4b[y][x]){c4b[y][x]=p;drawC4();if(c4win(p)){c4over=true;$('uc4s').textContent=p===1?'🎉 You win!':'🤖 AI wins'}else if(p===1)setTimeout(function(){var cols=[0,1,2,3,4,5,6].filter(function(c){return!c4b[0][c]});if(cols.length)dropC4(cols[Math.floor(Math.random()*cols.length)],2)},350);return}}initC4();
var memOpen,memDone,memMoves;function initMem(){var icons=['🍎','🚀','🎸','⚽','🌙','🐶','🎨','✈️'];var deck=icons.concat(icons).sort(function(){return Math.random()-.5});memOpen=[];memDone=0;memMoves=0;$('mem').innerHTML=deck.map(function(v,i){return '<button class="u-cell" data-v="'+v+'" onclick="flipMem(this)">?</button>'}).join('');$('mems').textContent='Find all 8 pairs'}
function flipMem(el){if(el.textContent!=='?'||memOpen.length===2)return;el.textContent=el.dataset.v;memOpen.push(el);if(memOpen.length===2){memMoves++;if(memOpen[0].dataset.v===memOpen[1].dataset.v){memDone++;memOpen=[];$('mems').textContent='Pairs '+memDone+'/8 · moves '+memMoves;if(memDone===8)$('mems').textContent='🎉 Finished in '+memMoves+' moves!'}else setTimeout(function(){memOpen.forEach(function(e){e.textContent='?'});memOpen=[]},650)}}initMem();
var WS=['planet','guitar','ocean','bridge','window','garden','rocket','puzzle'],wsWord,wsScore=0;
function wsNew(){wsWord=WS[Math.floor(Math.random()*WS.length)];$('wsW').textContent=wsWord.split('').sort(function(){return Math.random()-.5}).join(' ');$('wsIn').value=''}
function wsGo(){if($('wsIn').value.trim().toLowerCase()===wsWord){wsScore++;$('wss').textContent='✅ Correct! Score '+wsScore;wsNew()}else $('wss').textContent='❌ Try again'}wsNew();
var sudSol,sudGrid,sudGiven;function initSud(){var base=[1,2,3,4];sudSol=[0,1,2,3].map(function(r){return base.map(function(_,c){return base[(c+ (r%2?2:0) + Math.floor(r/2))%4]})});sudGrid=sudSol.map(function(r){return r.slice()});sudGiven=sudSol.map(function(){return[1,1,1,1]});var blanks=8;while(blanks){var x=Math.floor(Math.random()*4),y=Math.floor(Math.random()*4);if(sudGrid[y][x]){sudGrid[y][x]=0;sudGiven[y][x]=0;blanks--}}drawSud()}
function drawSud(){$('sud').innerHTML=sudGrid.flatMap(function(r,y){return r.map(function(v,x){return '<button class="u-cell" '+(sudGiven[y][x]?'disabled':'')+' onclick="tapSud('+x+','+y+')">'+(v||'·')+'</button>'})}).join('')}
function tapSud(x,y){sudGrid[y][x]=(sudGrid[y][x]+1)%5;drawSud();if(JSON.stringify(sudGrid)===JSON.stringify(sudSol))$('suds').textContent='🎉 Sudoku solved!'}initSud();
var mineB,mineOpen,mineOver;function initMine(){mineB=Array.from({length:6},function(){return Array(6).fill(0)});mineOpen=Array.from({length:6},function(){return Array(6).fill(0)});mineOver=false;var placed=0;while(placed<6){var x=Math.floor(Math.random()*6),y=Math.floor(Math.random()*6);if(mineB[y][x]!==-1){mineB[y][x]=-1;placed++}}for(var y=0;y<6;y++)for(var x=0;x<6;x++)if(mineB[y][x]!==-1){var n=0;for(var dy=-1;dy<2;dy++)for(var dx=-1;dx<2;dx++){var xx=x+dx,yy=y+dy;if(xx>=0&&xx<6&&yy>=0&&yy<6&&mineB[yy][xx]===-1)n++}mineB[y][x]=n}drawMine();$('mines').textContent='Avoid the 6 mines'}
function drawMine(){$('mine').innerHTML=mineB.flatMap(function(r,y){return r.map(function(v,x){return '<button class="u-cell" onclick="tapMine('+x+','+y+')">'+(mineOpen[y][x]?(v===-1?'💣':v||'·'):'■')+'</button>'})}).join('')}
function tapMine(x,y){if(mineOver||mineOpen[y][x])return;mineOpen[y][x]=1;if(mineB[y][x]===-1){mineOver=true;mineOpen=mineOpen.map(function(r){return r.map(function(){return 1})});$('mines').textContent='💥 Boom! Restart to try again'}else if(mineOpen.flat().filter(Boolean).length===30){mineOver=true;$('mines').textContent='🎉 You cleared the field!'}drawMine()}initMine();
var sn,snD,snFood,snT;function snDir(x,y){if(snD&&snD[0]===-x&&snD[1]===-y)return;snD=[x,y]}
function initSnake(){clearInterval(snT);sn=[[6,6],[5,6]];snD=[1,0];snFood=[9,6];var c=$('snake').getContext('2d');snT=setInterval(function(){var h=[sn[0][0]+snD[0],sn[0][1]+snD[1]];if(h[0]<0||h[0]>11||h[1]<0||h[1]>11||sn.some(function(s){return s[0]===h[0]&&s[1]===h[1]})){clearInterval(snT);$('snakes').textContent='Game over — length '+sn.length;return}sn.unshift(h);if(h[0]===snFood[0]&&h[1]===snFood[1])snFood=[Math.floor(Math.random()*12),Math.floor(Math.random()*12)];else sn.pop();c.clearRect(0,0,240,240);c.fillStyle='#ff5c5c';c.fillRect(snFood[0]*20,snFood[1]*20,18,18);c.fillStyle='#7CFC9A';sn.forEach(function(s){c.fillRect(s[0]*20,s[1]*20,18,18)});$('snakes').textContent='Length '+sn.length},160)}
var brkT;function initBrk(){cancelAnimationFrame(brkT);var cv=$('brk'),c=cv.getContext('2d'),px=110,bx=140,by=150,vx=2.4,vy=-2.8,bricks=[];for(var r=0;r<4;r++)for(var col=0;col<7;col++)bricks.push({x:8+col*39,y:12+r*18,on:1});
cv.onmousemove=cv.ontouchmove=function(e){var rect=cv.getBoundingClientRect(),cx=(e.touches?e.touches[0].clientX:e.clientX)-rect.left;px=Math.max(0,Math.min(220,cx-30))};
(function loop(){bx+=vx;by+=vy;if(bx<6||bx>274)vx*=-1;if(by<6)vy*=-1;if(by>204&&bx>px&&bx<px+60)vy=-Math.abs(vy);bricks.forEach(function(b){if(b.on&&bx>b.x&&bx<b.x+34&&by>b.y&&by<b.y+13){b.on=0;vy*=-1}});c.clearRect(0,0,280,220);c.fillStyle='#F0C419';bricks.forEach(function(b){if(b.on)c.fillRect(b.x,b.y,34,13)});c.fillStyle='#fff';c.fillRect(px,208,60,8);c.beginPath();c.arc(bx,by,6,0,7);c.fill();var left=bricks.filter(function(b){return b.on}).length;$('brks').textContent='Bricks left '+left;if(by>226){$('brks').textContent='Game over — '+(28-left)+' bricks broken';return}if(!left){$('brks').textContent='🎉 You cleared all bricks!';return}brkT=requestAnimationFrame(loop)})()}
var flapT,flapY,flapV,flapPipes,flapScore,flapOn=false;function initFlap(){if(flapOn){flapV=-5.2;return}flapOn=true;flapY=100;flapV=0;flapScore=0;flapPipes=[{x:300,g:70}];var c=$('flap').getContext('2d');
(function loop(){flapV+=.35;flapY+=flapV;flapPipes.forEach(function(p){p.x-=2.2;if(p.x===60){flapScore++}});if(flapPipes[flapPipes.length-1].x<160)flapPipes.push({x:300,g:40+Math.random()*90});flapPipes=flapPipes.filter(function(p){return p.x>-40});
c.clearRect(0,0,280,220);c.fillStyle='#7CFC9A';flapPipes.forEach(function(p){c.fillRect(p.x,0,34,p.g);c.fillRect(p.x,p.g+78,34,220)});c.font='24px serif';c.fillText('🐤',52,flapY);
$('flaps').textContent='Score '+flapScore+' — tap Start/Flap to fly';
var hit=flapY>218||flapY<0||flapPipes.some(function(p){return 70>p.x&&52<p.x+34&&(flapY-20<p.g||flapY>p.g+78)});
if(hit){flapOn=false;$('flaps').textContent='Game over — score '+flapScore;return}flapT=requestAnimationFrame(loop)})()}
var reactState=0,reactT0,reactTimer;$('react').onclick=function(){if(reactState===0){reactState=1;this.textContent='Wait for green…';this.style.background='#c0392b';reactTimer=setTimeout(function(){reactState=2;reactT0=Date.now();$('react').textContent='TAP!';$('react').style.background='#27ae60'},800+Math.random()*2200)}
else if(reactState===1){clearTimeout(reactTimer);reactState=0;this.textContent='Too soon! Tap to retry';this.style.background=''}
else{reactState=0;$('reacts').textContent='⚡ '+(Date.now()-reactT0)+' ms';this.textContent='Tap to play again';this.style.background=''}};
</script>`;

function register(seoAdd, SEO_PAGES) {
  const base = { rel: ['games', 'ai', 'world', 'communities', 'safety'] };
  seoAdd('/tools/', Object.assign({}, base, {
    title: 'Free Online Tools — Calculator, QR, Timer | ZEProX', desc: '2900 free everyday tools that run on your device: calculator, unit converter, world clock, pomodoro, password and QR generator, notepad, to-do and more. No login.',
    h1: '🛠️ ZEProX Tools — 2900 free everyday tools', crumb: 'Tools',
    intro: ['2900 genuinely working tools in one place, all free and without login. Your notes, to-dos and generated passwords stay on your own device — nothing is uploaded.'],
    how: ['Pick a tool below.', 'Type or tap — results are instant.', 'Star ☆ your favourites and find them in My ZEProX.'],
    fh: 'Private by design', fp: ['Tools run in your browser. The notepad and to-do list use local storage on this device only; clearing browser data removes them.'],
    faq: [['Are the tools free?', 'Yes, all 2900, no account.'], ['Is my data uploaded?', 'No — processing is on-device.'], ['Do tools work offline?', 'After first load many keep working; QR library needs internet once.']],
    extra: TOOLS,
  }), 'Tools');
  seoAdd('/learn/', Object.assign({}, base, {
    title: 'Learn Free — Flashcards, Quizzes, Typing | ZEProX', desc: 'Free learning hub: vocabulary flashcards, maths practice, typing speed, general knowledge and geography quizzes, English speaking practice. No login.',
    h1: '🎓 ZEProX Learn — practise a little every day', crumb: 'Learn',
    intro: ['Short, friendly practice for language, maths, typing and world knowledge. Learning spaces here are separate from stranger chat — just you and the exercises.'],
    how: ['Pick an activity.', 'Answer, get instant feedback.', 'Come back daily; small practice adds up.'],
    fh: 'Learn with people too', fp: ['Want speaking practice with a real person? Use the language-exchange community and free language filters in chat (adults 18+).'],
    faq: [['Is Learn free?', 'Yes, no account needed.'], ['Is this for children?', 'Exercises are general; stranger chat on ZEProX is adults 18+ only.'], ['Track progress?', 'Scores show during your session; favourites live in My ZEProX.']],
    extra: LEARN,
  }), 'Learn');
  const index = Object.keys(SEO_PAGES).map((p) => ({ t: SEO_PAGES[p].h1 || SEO_PAGES[p].title || p, u: p }));
  index.push({ t: 'Tools — 2900 free tools', u: '/tools/' }, { t: 'Learn — flashcards and quizzes', u: '/learn/' }, { t: 'My ZEProX dashboard', u: '/my/' }, { t: 'Discover — 14 worlds', u: '/discover/' }, { t: 'Daily puzzle and quiz', u: '/daily/' }, { t: 'Create — draw posters stories', u: '/create/' }, { t: 'Planner — day plan goals budget lists', u: '/planner/' });
  const SEARCH = CSS + `<div class="u-card"><h3>🔎 Search ZEProX</h3><input id="uq" placeholder="Try: hindi, games, calculator, Japan, AI…" style="width:100%;padding:12px;border-radius:12px"><div id="uresults"></div></div>
<script>var IDX=${JSON.stringify(index)};
function render(q){q=(q||'').toLowerCase();var hits=IDX.filter(function(x){return !q||x.t.toLowerCase().includes(q)||x.u.includes(q)}).slice(0,40);
document.getElementById('uresults').innerHTML=hits.map(function(x){return '<p><a href="'+x.u+'">'+x.t.replace(/</g,'&lt;')+'</a> <small>'+x.u+'</small></p>'}).join('')||'<p>No matches — try another word.</p>';
if(q.length>2){fetch('/api/geo?q='+encodeURIComponent(q)+'&limit=5').then(function(r){return r.json()}).then(function(d){if(d.results&&d.results.length)document.getElementById('uresults').innerHTML+='<h3>🏙️ Cities</h3>'+d.results.map(function(c){return '<p>'+c.name+', '+c.country+' — <a href="/world/">explore</a></p>'}).join('')}).catch(function(){})}}
var inp=document.getElementById('uq');inp.oninput=function(){render(this.value)};render('');</script>`;
  seoAdd('/search/', Object.assign({}, base, {
    title: 'Search ZEProX — Pages, Games, Tools, Cities', desc: 'One search for the whole ZEProX universe: chat pages, 60 languages, country hubs, communities, games, AI tools, utilities and 172,394 cities.',
    h1: '🔎 Universal Search', crumb: 'Search',
    intro: ['Find anything in the ZEProX universe — pages, languages, countries, communities, games, tools — plus city results from our 172,394-record geographic database.'],
    how: ['Type a word in any language name or topic.', 'Tap a result to jump there.'],
    fh: 'Privacy', fp: ['Search runs in your browser; city lookup sends only your typed query to our geo API. No search history is stored on the server.'],
    faq: [['What can I search?', 'All ZEProX pages plus cities.'], ['Is search history saved?', 'No.']],
    extra: SEARCH,
  }), 'Search');
  const MY = CSS + `<div class="u-grid">
<div class="u-card"><h3>⭐ My favourites</h3><div id="myFavs"></div></div>
<div class="u-card"><h3>🎨 Theme</h3><button class="u-btn" onclick="myTheme()">Toggle light / dark</button><p class="u-out" id="myThemeOut"></p></div>
<div class="u-card"><h3>🚀 Quick start</h3><p><a href="/?start=1">Random chat</a> · <a href="/games/">Games</a> · <a href="/tools/">Tools</a> · <a href="/learn/">Learn</a> · <a href="/ai/">AI</a> · <a href="/world/">World</a> · <a href="/search/">Search</a> · <a href="/planner/">Planner</a></p></div>
<div class="u-card"><h3>🗑️ My data</h3><p>Favourites, notes, to-dos and theme live only on this device.</p><button class="u-btn" onclick="myClear()">Delete all my ZEProX data</button><p class="u-out" id="myClearOut"></p></div>
</div><script>
function myRender(){var f=[];try{f=JSON.parse(localStorage.getItem('zx-favs')||'[]')}catch(e){}
document.getElementById('myFavs').innerHTML=f.length?f.map(function(x){return '<p>★ <a href="'+x.href+'">'+x.name.replace(/</g,'&lt;')+'</a></p>'}).join(''):'<p>No favourites yet — tap ☆ on any tool in <a href="/tools/">Tools</a>.</p>'}
function myTheme(){var b=document.getElementById('themeBtn');if(b)b.click();document.getElementById('myThemeOut').textContent='Theme saved on this device ✓'}
function myClear(){['zx-favs','zx-note','zx-todo','tts-theme','zx-habits','zx-story','zx-plan','zx-goals','zx-pack','zx-shop','zx-budget','zx-focus'].forEach(function(k){try{localStorage.removeItem(k)}catch(e){}});myRender();document.getElementById('myClearOut').textContent='Deleted ✓'}
myRender();</script>`;
  seoAdd('/my/', Object.assign({}, base, {
    title: 'My ZEProX — Favourites and Dashboard', desc: 'Your personal ZEProX dashboard: favourite tools, theme choice and quick links. Stored only on your device, no account needed.',
    h1: '👤 My ZEProX', crumb: 'My ZEProX',
    intro: ['Your corner of the universe — favourites, theme and quick starts, without any account. Everything here is stored only on this device and you can delete it anytime.'],
    how: ['Star tools you love.', 'They appear here instantly.'],
    fh: 'No account, no tracking', fp: ['ZEProX random chat stays login-free. This dashboard uses local storage only; nothing is sent to a server.'],
    faq: [['Do I need an account?', 'No.'], ['Where is my data?', 'Only on this device; delete it with one tap above.']],
    extra: MY,
  }), 'My ZEProX');
  const g = SEO_PAGES['/games/'];
  if (g && !(g.extra || '').includes('10 new games')) g.extra = (g.extra || '') + GAMES2;
  try { require('./mega').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('mega', e.message); }
  try { require('./wave2').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave2', e.message); }
  try { require('./wave3').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave3', e.message); }
  try { require('./wave4').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave4', e.message); }
  try { require('./wave5').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave5', e.message); }
  try { require('./wave6').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave6', e.message); }
  try { require('./wave7').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave7', e.message); }
  try { require('./wave8').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave8', e.message); }
  try { require('./wave9').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave9', e.message); }
  try { require('./wave10').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave10', e.message); }
  try { require('./wave11').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave11', e.message); }
  try { require('./wave12').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave12', e.message); }
  try { require('./wave13').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave13', e.message); }
  try { require('./wave14').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave14', e.message); }
  try { require('./wave15').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave15', e.message); }
  try { require('./wave16').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave16', e.message); }
  try { require('./wave17').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave17', e.message); }
  try { require('./wave18').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave18', e.message); }
  try { require('./wave19').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave19', e.message); }
  try { require('./wave20').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave20', e.message); }
  try { require('./wave21').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave21', e.message); }
  try { require('./wave22').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave22', e.message); }
  try { require('./wave23').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave23', e.message); }
  try { require('./wave24').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave24', e.message); }
  try { require('./wave25').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave25', e.message); }
  try { require('./wave26').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave26', e.message); }
  try { require('./wave27').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave27', e.message); }
  try { require('./wave28').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave28', e.message); }
  try { require('./wave29').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave29', e.message); }
  try { require('./wave30').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave30', e.message); }
  try { require('./wave31').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave31', e.message); }
  try { require('./wave32').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave32', e.message); }
  try { require('./wave33').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave33', e.message); }
  try { require('./wave34').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave34', e.message); }
  try { require('./wave35').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave35', e.message); }
  try { require('./wave36').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave36', e.message); }
  try { require('./wave37').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave37', e.message); }
  try { require('./wave38').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave38', e.message); }
  try { require('./wave39').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave39', e.message); }
  try { require('./wave40').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave40', e.message); }
  try { require('./wave41').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave41', e.message); }
  try { require('./wave42').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave42', e.message); }
  try { require('./wave43').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave43', e.message); }
  try { require('./wave44').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave44', e.message); }
  try { require('./wave45').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave45', e.message); }
  try { require('./wave46').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave46', e.message); }
  try { require('./wave47').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave47', e.message); }
  try { require('./wave48').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave48', e.message); }
  try { require('./wave49').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave49', e.message); }
  try { require('./wave50').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave50', e.message); }
  try { require('./wave51').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave51', e.message); }
  try { require('./wave52').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave52', e.message); }
  try { require('./wave53').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave53', e.message); }
  try { require('./wave54').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave54', e.message); }
  try { require('./wave55').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave55', e.message); }
  try { require('./wave56').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave56', e.message); }
  try { require('./wave57').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave57', e.message); }
  try { require('./wave58').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave58', e.message); }
  try { require('./wave59').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave59', e.message); }
  try { require('./wave60').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave60', e.message); }
  try { require('./wave61').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave61', e.message); }
  try { require('./wave62').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave62', e.message); }
  try { require('./wave63').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave63', e.message); }
  try { require('./wave64').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave64', e.message); }
  try { require('./wave65').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave65', e.message); }
  try { require('./wave66').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave66', e.message); }
  try { require('./wave67').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave67', e.message); }
  try { require('./wave68').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave68', e.message); }
  try { require('./wave69').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave69', e.message); }
  try { require('./wave70').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave70', e.message); }
  try { require('./wave71').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave71', e.message); }
  try { require('./wave72').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave72', e.message); }
  try { require('./wave73').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave73', e.message); }
  try { require('./wave74').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave74', e.message); }
  try { require('./wave75').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave75', e.message); }
  try { require('./wave76').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave76', e.message); }
  try { require('./wave77').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave77', e.message); }
  try { require('./wave78').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave78', e.message); }
  try { require('./wave79').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave79', e.message); }   try { require('./wave80').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave80', e.message); }   try { require('./wave81').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave81', e.message); }   try { require('./wave82').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave82', e.message); }   try { require('./wave83').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave83', e.message); }   try { require('./wave84').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave84', e.message); }   try { require('./wave85').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave85', e.message); }   try { require('./wave86').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave86', e.message); }   try { require('./wave87').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave87', e.message); }   try { require('./wave88').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave88', e.message); }   try { require('./wave89').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave89', e.message); }   try { require('./wave90').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave90', e.message); }   try { require('./wave91').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave91', e.message); }   try { require('./wave92').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave92', e.message); }   try { require('./wave93').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave93', e.message); }   try { require('./wave94').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave94', e.message); }   try { require('./wave95').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave95', e.message); }   try { require('./wave96').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave96', e.message); }   try { require('./wave97').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave97', e.message); }   try { require('./wave98').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave98', e.message); }   try { require('./wave99').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave99', e.message); }   try { require('./wave100').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave100', e.message); }   try { require('./wave101').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave101', e.message); }   try { require('./wave102').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave102', e.message); }   try { require('./wave103').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave103', e.message); }   try { require('./wave104').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave104', e.message); }   try { require('./wave105').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave105', e.message); }  try { require('./wave106').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave106', e.message); }  try { require('./wave107').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave107', e.message); }  try { require('./wave108').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave108', e.message); }  try { require('./wave109').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave109', e.message); }   try { require('./wave110').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave110', e.message); }  try { require('./wave111').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave111', e.message); }
  try { require('./wave112').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave112', e.message); }
  try { require('./wave113').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave113', e.message); }
  try { require('./wave114').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave114', e.message); }
  try { require('./wave115').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave115', e.message); }
  try { require('./wave116').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave116', e.message); }
  try { require('./wave117').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave117', e.message); }
  try { require('./wave118').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave118', e.message); }
  try { require('./wave119').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave119', e.message); }
  try { require('./wave120').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave120', e.message); }
  try { require('./wave121').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave121', e.message); }
  try { require('./wave122').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave122', e.message); }
  try { require('./wave123').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave123', e.message); }
  try { require('./wave124').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave124', e.message); }
  try { require('./wave125').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave125', e.message); }
  try { require('./wave126').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave126', e.message); }
  try { require('./wave127').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave127', e.message); }
  try { require('./wave128').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave128', e.message); }
  try { require('./wave129').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave129', e.message); }
  try { require('./wave130').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave130', e.message); }
  try { require('./wave131').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave131', e.message); }
  try { require('./wave132').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave132', e.message); }
  try { require('./wave133').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave133', e.message); }
  try { require('./wave134').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave134', e.message); }
  try { require('./wave135').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave135', e.message); }
  try { require('./wave136').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave136', e.message); }
  try { require('./wave137').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave137', e.message); }
  try { require('./wave138').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave138', e.message); }
  try { require('./wave139').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave139', e.message); }
  try { require('./wave140').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave140', e.message); }
  try { require('./wave141').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave141', e.message); }
  try { require('./wave142').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave142', e.message); }
  try { require('./wave143').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave143', e.message); }
  try { require('./wave144').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave144', e.message); }
  try { require('./wave145').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave145', e.message); }
  try { require('./wave146').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave146', e.message); }
  try { require('./wave147').apply(seoAdd, SEO_PAGES, base); } catch (e) { console.error('wave147', e.message); }
}
module.exports = { register };
