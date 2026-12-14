'use strict';
/* Infinity 2.0 Wave 2 (LOCAL/STAGING): Planner hub, Tools+20 (=60),
   Games+10 (=44), Learn phrasebook+. All on-device, localStorage only. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:9px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:8px 16px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-out{font-weight:700;min-height:1.4em;word-break:break-word}.u-big{font-size:30px;font-weight:900}.u-cells{display:grid;gap:4px}.u-cell{aspect-ratio:1;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.12);border-radius:8px;font-weight:800;cursor:pointer;border:0;color:inherit;font-size:18px}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
const esc=`function zxEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}`;

const TOOLS3=CSS+`<h2>🆕 20 more tools — 60 total</h2><div class="u-grid">`+[
card('emi','🏦','EMI Calculator',`<input id="emiP" type="number" value="100000" placeholder="Loan amount"><input id="emiR" type="number" value="10" placeholder="Yearly rate %"><input id="emiY" type="number" value="5" placeholder="Years"><button class="u-btn" onclick="emiGo()">Calculate EMI</button><p class="u-out" id="emiOut"></p><p>Estimate only, not financial advice.</p>`),
card('compound','📈','Compound Interest',`<input id="ciP" type="number" value="10000"><input id="ciR" type="number" value="8" placeholder="Yearly %"><input id="ciY" type="number" value="10" placeholder="Years"><button class="u-btn" onclick="ciGo()">Calculate</button><p class="u-out" id="ciOut"></p>`),
card('gst','🧾','GST / VAT Add & Remove',`<input id="gstA" type="number" value="1000"><input id="gstR" type="number" value="18" placeholder="Tax %"><button class="u-btn" onclick="gstGo(1)">Add tax</button><button class="u-btn" onclick="gstGo(0)">Remove tax</button><p class="u-out" id="gstOut"></p>`),
card('discount','🏷️','Discount Calculator',`<input id="disP" type="number" value="999"><input id="disR" type="number" value="40" placeholder="Discount %"><button class="u-btn" onclick="disGo()">Calculate</button><p class="u-out" id="disOut"></p>`),
card('split','🍕','Tip & Bill Split',`<input id="spBill" type="number" value="1200"><input id="spTip" type="number" value="10" placeholder="Tip %"><input id="spN" type="number" value="4" placeholder="People"><button class="u-btn" onclick="spGo()">Split</button><p class="u-out" id="spOut"></p>`),
card('dateadd','🗓️','Date Adder',`<input id="daD" type="date"><input id="daN" type="number" value="30" placeholder="Days (+/-)"><button class="u-btn" onclick="daGo()">Add days</button><p class="u-out" id="daOut"></p>`),
card('countdown','⏰','Countdown to Date',`<input id="cdD" type="date"><button class="u-btn" onclick="cdGo()">Count down</button><p class="u-out" id="cdOut"></p>`),
card('morse','📡','Morse Code',`<input id="moIn" value="SOS HELLO"><button class="u-btn" onclick="moGo(1)">Text → Morse</button><button class="u-btn" onclick="moGo(0)">Morse → Text</button><p class="u-out" id="moOut"></p>`),
card('prime','🔢','Prime Checker',`<input id="prIn" type="number" value="97"><button class="u-btn" onclick="prGo()">Check</button><p class="u-out" id="prOut"></p>`),
card('gcdlcm','🧮','GCD, LCM & Factorial',`<input id="glA" type="number" value="24"><input id="glB" type="number" value="36"><button class="u-btn" onclick="glGo()">Calculate</button><p class="u-out" id="glOut"></p>`),
card('quadratic','📐','Quadratic Solver',`<p>ax² + bx + c = 0</p><input id="qA" type="number" value="1"><input id="qB" type="number" value="-5"><input id="qC" type="number" value="6"><button class="u-btn" onclick="qGo()">Solve</button><p class="u-out" id="qOut"></p>`),
card('area','⬛','Area Calculator',`<select id="arShape"><option value="rect">Rectangle L×W</option><option value="tri">Triangle ½·base·height</option><option value="circ">Circle πr² (use L as radius)</option></select><input id="arL" type="number" value="10"><input id="arW" type="number" value="6"><button class="u-btn" onclick="arGo()">Area</button><p class="u-out" id="arOut"></p>`),
card('speed','🚗','Speed, Distance, Time',`<input id="sdD" type="number" value="120" placeholder="Distance km"><input id="sdT" type="number" value="2" placeholder="Time hours"><button class="u-btn" onclick="sdGo()">Speed</button><p class="u-out" id="sdOut"></p>`),
card('fuel','⛽','Trip Fuel Cost',`<input id="fuD" type="number" value="300" placeholder="Distance km"><input id="fuE" type="number" value="15" placeholder="km per litre"><input id="fuP" type="number" value="100" placeholder="Price per litre"><button class="u-btn" onclick="fuGo()">Cost</button><p class="u-out" id="fuOut"></p>`),
card('readtime','📖','Reading Time',`<textarea id="rtIn" rows="3" placeholder="Paste text"></textarea><button class="u-btn" onclick="rtGo()">Estimate</button><p class="u-out" id="rtOut"></p>`),
card('textclean','🧹','Sort & Dedupe Lines',`<textarea id="tcIn" rows="4">banana&#10;apple&#10;banana&#10;cherry</textarea><button class="u-btn" onclick="tcGo()">Sort unique</button><pre class="u-out" id="tcOut"></pre>`),
card('findreplace','🔁','Find & Replace',`<textarea id="frTxt" rows="2">hello world, hello ZEProX</textarea><input id="frFind" value="hello"><input id="frRep" value="namaste"><button class="u-btn" onclick="frpGo()">Replace all</button><p class="u-out" id="frpOut"></p>`),
card('binarytext','💾','Text ↔ Binary',`<input id="btIn" value="Hi"><button class="u-btn" onclick="btGo(1)">To binary</button><button class="u-btn" onclick="btGo(0)">From binary</button><p class="u-out" id="btOut"></p>`),
card('pctchange','📊','Percentage Change',`<input id="pcOld" type="number" value="200" placeholder="Old value"><input id="pcNew" type="number" value="250" placeholder="New value"><button class="u-btn" onclick="pcgGo()">Change</button><p class="u-out" id="pcgOut"></p>`),
card('ratio','⚖️','Ratio Simplifier',`<input id="raA" type="number" value="18"><input id="raB" type="number" value="24"><button class="u-btn" onclick="raGo()">Simplify</button><p class="u-big" id="raOut"></p>`),
].join('')+`</div><script>
function $(i){return document.getElementById(i)}function num(i){return parseFloat($(i).value)}
function emiGo(){var p=num('emiP'),r=num('emiR')/1200,n=num('emiY')*12;if(!(p>0&&n>0)){$('emiOut').textContent='Enter amount and years';return}var e=r?p*r*Math.pow(1+r,n)/(Math.pow(1+r,n)-1):p/n;$('emiOut').textContent='EMI ≈ '+e.toFixed(2)+' / month · total '+(e*n).toFixed(2)+' · interest '+(e*n-p).toFixed(2)}
function ciGo(){var p=num('ciP'),r=num('ciR')/100,y=num('ciY'),a=p*Math.pow(1+r,y);$('ciOut').textContent='Final ≈ '+a.toFixed(2)+' · growth '+(a-p).toFixed(2)+' (estimate, returns not guaranteed)'}
function gstGo(add){var a=num('gstA'),r=num('gstR')/100;$('gstOut').textContent=add?'With tax: '+(a*(1+r)).toFixed(2)+' (tax '+(a*r).toFixed(2)+')':'Before tax: '+(a/(1+r)).toFixed(2)+' (tax '+(a-a/(1+r)).toFixed(2)+')'}
function disGo(){var p=num('disP'),r=num('disR');$('disOut').textContent='Pay '+(p*(1-r/100)).toFixed(2)+' · you save '+(p*r/100).toFixed(2)}
function spGo(){var b=num('spBill'),t=num('spTip'),n=Math.max(1,num('spN')||1),total=b*(1+t/100);$('spOut').textContent='Total '+total.toFixed(2)+' · per person '+(total/n).toFixed(2)}
function daGo(){var d=new Date($('daD').value);if(isNaN(d)){$('daOut').textContent='Pick a date';return}d.setDate(d.getDate()+(parseInt($('daN').value)||0));$('daOut').textContent=d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
function cdGo(){var d=new Date($('cdD').value);if(isNaN(d)){$('cdOut').textContent='Pick a date';return}var days=Math.ceil((d-new Date(new Date().toDateString()))/864e5);$('cdOut').textContent=days>0?days+' day(s) to go':days===0?'🎉 That is today!':Math.abs(days)+' day(s) ago'}
var MORSE={A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.','0':'-----'};
function moGo(enc){var v=$('moIn').value.trim().toUpperCase();if(enc)$('moOut').textContent=v.split('').map(function(c){return c===' '?'/':(MORSE[c]||'?')}).join(' ');else{var rev={};Object.keys(MORSE).forEach(function(k){rev[MORSE[k]]=k});$('moOut').textContent=v.split(' ').map(function(c){return c==='/'?' ':(rev[c]||'?')}).join('')}}
function prGo(){var n=parseInt($('prIn').value);if(!(n>=2)){$('prOut').textContent=n+' is not prime';return}for(var i=2;i*i<=n;i++)if(n%i===0){$('prOut').textContent=n+' is not prime ('+i+' × '+(n/i)+')';return}$('prOut').textContent='✅ '+n+' is prime'}
function gcd2(a,b){return b?gcd2(b,a%b):a}function glGo(){var a=Math.abs(parseInt($('glA').value)||0),b=Math.abs(parseInt($('glB').value)||0),g=gcd2(a,b),f=1;for(var i=2;i<=Math.min(20,a);i++)f*=i;$('glOut').textContent='GCD '+g+' · LCM '+(g?a*b/g:0)+' · '+a+'! = '+(a<=20?f:'too big (max 20)')}
function qGo(){var a=num('qA'),b=num('qB'),c=num('qC'),d=b*b-4*a*c;if(!a){$('qOut').textContent='a cannot be 0';return}$('qOut').textContent=d<0?'No real roots (discriminant '+d+')':'x = '+((-b+Math.sqrt(d))/(2*a)).toFixed(3)+' or '+((-b-Math.sqrt(d))/(2*a)).toFixed(3)}
function arGo(){var s=$('arShape').value,l=num('arL'),w=num('arW'),a=s==='rect'?l*w:s==='tri'?.5*l*w:Math.PI*l*l;$('arOut').textContent='Area ≈ '+a.toFixed(2)+' square units'}
function sdGo(){var d=num('sdD'),t=num('sdT');$('sdOut').textContent=t?'Speed '+(d/t).toFixed(1)+' km/h · '+(d/t/3.6).toFixed(1)+' m/s':'Time cannot be 0'}
function fuGo(){var d=num('fuD'),e=num('fuE'),p=num('fuP');if(!e)return;var litres=d/e;$('fuOut').textContent=litres.toFixed(1)+' litres · cost ≈ '+(litres*p).toFixed(2)}
function rtGo(){var w=$('rtIn').value.trim()?$('rtIn').value.trim().split(/\\s+/).length:0;$('rtOut').textContent=w+' words · about '+Math.max(1,Math.round(w/200))+' min reading · '+Math.max(1,Math.round(w/130))+' min speaking'}
function tcGo(){var lines=$('tcIn').value.split(/\\n/).map(function(s){return s.trim()}).filter(Boolean);var uniq=Array.from(new Set(lines)).sort();$('tcOut').textContent=uniq.join('\\n')+'\\n('+lines.length+' → '+uniq.length+' lines)'}
function frpGo(){var f=$('frFind').value;if(!f)return;$('frpOut').textContent=$('frTxt').value.split(f).join($('frRep').value)}
function btGo(enc){var v=$('btIn').value.trim();$('btOut').textContent=enc?v.split('').map(function(c){return c.charCodeAt(0).toString(2).padStart(8,'0')}).join(' '):v.split(' ').map(function(b){return String.fromCharCode(parseInt(b,2)||0)}).join('')}
function pcgGo(){var o=num('pcOld'),n=num('pcNew');$('pcgOut').textContent=o?((n-o)/Math.abs(o)*100).toFixed(2)+'% change ('+(n-o>=0?'+':'')+(n-o)+')':'Old value cannot be 0'}
function raGo(){var a=parseInt($('raA').value),b=parseInt($('raB').value),g=gcd2(Math.abs(a),Math.abs(b))||1;$('raOut').textContent=(a/g)+' : '+(b/g)}
</script>`;

const GAMES4=CSS+`<div class="card"><h2>🆕 10 more games — 44 total</h2><div class="u-grid">
<div class="u-card"><h3>❌ Tic-Tac-Toe vs AI</h3><div class="u-cells" id="ttt" style="grid-template-columns:repeat(3,1fr)"></div><p class="u-out" id="ttts"></p><button class="u-btn" onclick="initTTT()">Restart</button></div>
<div class="u-card"><h3>🪢 Hangman</h3><p class="u-big" id="hangW"></p><input id="hangIn" maxlength="1" placeholder="One letter"><button class="u-btn" onclick="hangGo()">Guess</button><p class="u-out" id="hangs"></p><button class="u-btn" onclick="initHang()">New word</button></div>
<div class="u-card"><h3>🃏 Higher or Lower</h3><p class="u-big" id="hlCard"></p><button class="u-btn" onclick="hlGo(1)">Higher ↑</button><button class="u-btn" onclick="hlGo(0)">Lower ↓</button><p class="u-out" id="hls"></p></div>
<div class="u-card"><h3>✊ Rock Paper Scissors vs AI</h3><button class="u-btn" onclick="rpsGo(0)">✊ Rock</button><button class="u-btn" onclick="rpsGo(1)">✋ Paper</button><button class="u-btn" onclick="rpsGo(2)">✌️ Scissors</button><p class="u-out" id="rpss"></p></div>
<div class="u-card"><h3>🧠 Simon Memory</h3><div class="u-cells" id="simon" style="grid-template-columns:repeat(2,1fr)"></div><p class="u-out" id="simons"></p><button class="u-btn" onclick="initSimon()">Start</button></div>
<div class="u-card"><h3>🔨 Whack-a-Mole</h3><div class="u-cells" id="whack" style="grid-template-columns:repeat(3,1fr)"></div><p class="u-out" id="whacks"></p><button class="u-btn" onclick="initWhack()">Start 30s</button></div>
<div class="u-card"><h3>🎯 Aim Trainer</h3><div id="aimBox" style="position:relative;height:180px;background:rgba(0,0,0,.3);border-radius:12px"></div><p class="u-out" id="aims"></p><button class="u-btn" onclick="initAim()">Start 20s</button></div>
<div class="u-card"><h3>🔮 Guess the Number 1–100</h3><input id="guessIn" type="number" min="1" max="100"><button class="u-btn" onclick="guessGo()">Guess</button><p class="u-out" id="guesss"></p><button class="u-btn" onclick="initGuess()">New number</button></div>
<div class="u-card"><h3>💡 Lights Out</h3><div class="u-cells" id="lights" style="grid-template-columns:repeat(3,1fr)"></div><p class="u-out" id="lightss"></p><button class="u-btn" onclick="initLights()">Shuffle</button></div>
<div class="u-card"><h3>🌈 Stroop Colour Test</h3><p class="u-big" id="stroopW"></p><div id="stroopOpts"></div><p class="u-out" id="stroops">Tap the INK colour, not the word!</p></div>
</div></div><script>
function $(i){return document.getElementById(i)}
var tttB,tttOver;var TTT_LINES=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function tttWin(b,p){return TTT_LINES.some(function(l){return l.every(function(i){return b[i]===p})})}
function drawTTT(){$('ttt').innerHTML=tttB.map(function(v,i){return '<button class="u-cell" onclick="tapTTT('+i+')">'+v+'</button>'}).join('')}
function initTTT(){tttB=Array(9).fill('');tttOver=false;drawTTT();$('ttts').textContent='You are ❌ — tap a square'}initTTT();
function tapTTT(i){if(tttOver||tttB[i])return;tttB[i]='❌';if(tttWin(tttB,'❌')){tttOver=true;$('ttts').textContent='🎉 You win!';drawTTT();return}if(tttB.every(Boolean)){tttOver=true;$('ttts').textContent='🤝 Draw';drawTTT();return}
var free=tttB.map(function(v,j){return v?-1:j}).filter(function(j){return j>=0});
function findMove(p){for(var k=0;k<free.length;k++){var copy=tttB.slice();copy[free[k]]=p;if(tttWin(copy,p))return free[k]}return -1}
var move=findMove('⭕');if(move<0)move=findMove('❌');if(move<0)move=free[Math.floor(Math.random()*free.length)];
tttB[move]='⭕';drawTTT();if(tttWin(tttB,'⭕')){tttOver=true;$('ttts').textContent='🤖 AI wins — restart to retry'}else if(tttB.every(Boolean)){tttOver=true;$('ttts').textContent='🤝 Draw'}}
var hangWord,hangShown,hangLives,hangUsed;
function initHang(){var words=['zeprox','planet','guitar','harbour','compass','festival','lantern','meadow'];hangWord=words[Math.floor(Math.random()*words.length)];hangShown=Array(hangWord.length).fill('_');hangLives=6;hangUsed=[];drawHang('Guess a letter. Lives: 6')}
function drawHang(msg){$('hangW').textContent=hangShown.join(' ').toUpperCase();$('hangs').textContent=msg}
function hangGo(){var c=$('hangIn').value.trim().toLowerCase();$('hangIn').value='';if(!/^[a-z]$/.test(c)||hangUsed.includes(c))return;hangUsed.push(c);var hit=false;hangWord.split('').forEach(function(ch,i){if(ch===c){hangShown[i]=c;hit=true}});if(!hit)hangLives--;
if(hangShown.join('')===hangWord)drawHang('🎉 You got it: '+hangWord.toUpperCase());else if(hangLives<=0)drawHang('💀 Out of lives — word was '+hangWord.toUpperCase());else drawHang((hit?'✅ ':'❌ ')+'Lives: '+hangLives+' · used: '+hangUsed.join(',').toUpperCase())}initHang();
var hlCur=1+Math.floor(Math.random()*13),hlScore=0,hlStreak=0;
function hlShow(){$('hlCard').textContent=['A','2','3','4','5','6','7','8','9','10','J','Q','K'][hlCur-1]+' ♠️'}
function hlGo(higher){var next=1+Math.floor(Math.random()*13);var ok=next===hlCur||(higher?next>hlCur:next<hlCur);if(ok){hlScore++;hlStreak++}else hlStreak=0;$('hls').textContent=(ok?'✅ ':'❌ ')+'Score '+hlScore+' · streak '+hlStreak;hlCur=next;hlShow()}hlShow();
var rpsScore=[0,0];function rpsGo(p){var ai=Math.floor(Math.random()*3),names=['✊ Rock','✋ Paper','✌️ Scissors'];var res=p===ai?'🤝 Draw':((p-ai+3)%3===1?'🎉 You win':'🤖 AI wins');if(res.includes('You'))rpsScore[0]++;if(res.includes('AI'))rpsScore[1]++;$('rpss').textContent='You '+names[p]+' vs AI '+names[ai]+' — '+res+' · score '+rpsScore[0]+'–'+rpsScore[1]}
var simonSeq,simonPos,simonBusy;var SIMON=['🔴','🟢','🔵','🟡'];
function drawSimon(active){$('simon').innerHTML=SIMON.map(function(e,i){return '<button class="u-cell" style="'+(active===i?'outline:4px solid #F0C419':'')+'" onclick="tapSimon('+i+')">'+e+'</button>'}).join('')}drawSimon(-1);
function initSimon(){simonSeq=[];simonNext()}
function simonNext(){simonSeq.push(Math.floor(Math.random()*4));simonPos=0;simonBusy=true;$('simons').textContent='Watch… level '+simonSeq.length;simonSeq.forEach(function(v,i){setTimeout(function(){drawSimon(v);setTimeout(function(){drawSimon(-1)},320)},i*550)});setTimeout(function(){simonBusy=false;$('simons').textContent='Your turn — repeat '+simonSeq.length+' taps'},simonSeq.length*550)}
function tapSimon(i){if(simonBusy||!simonSeq||!simonSeq.length)return;drawSimon(i);setTimeout(function(){drawSimon(-1)},200);if(i!==simonSeq[simonPos]){$('simons').textContent='❌ Wrong — you reached level '+simonSeq.length;simonSeq=[];return}simonPos++;if(simonPos===simonSeq.length){$('simons').textContent='✅ Level clear!';setTimeout(simonNext,700)}}
var whackT,whackScore,whackAt,whackEnd;
function drawWhack(){$('whack').innerHTML=Array.from({length:9},function(_,i){return '<button class="u-cell" onclick="tapWhack('+i+')">'+(i===whackAt?'🐹':'·')+'</button>'}).join('')}
function initWhack(){clearInterval(whackT);whackScore=0;whackEnd=Date.now()+30000;whackAt=Math.floor(Math.random()*9);drawWhack();
whackT=setInterval(function(){var left=Math.max(0,Math.round((whackEnd-Date.now())/1000));$('whacks').textContent='Score '+whackScore+' · '+left+'s';if(!left){clearInterval(whackT);whackAt=-1;drawWhack();$('whacks').textContent='🎉 Final score '+whackScore;return}whackAt=Math.floor(Math.random()*9);drawWhack()},750)}drawWhack();
var aimScore,aimEnd,aimT;
function aimSpawn(){var box=$('aimBox');box.innerHTML='';var b=document.createElement('button');b.textContent='🎯';b.style.cssText='position:absolute;font-size:30px;background:none;border:0;cursor:pointer;left:'+Math.random()*80+'%;top:'+Math.random()*70+'%';b.onclick=function(){aimScore++;aimSpawn()};box.appendChild(b)}
function initAim(){clearInterval(aimT);aimScore=0;aimEnd=Date.now()+20000;aimSpawn();aimT=setInterval(function(){var left=Math.max(0,Math.round((aimEnd-Date.now())/1000));$('aims').textContent='Hits '+aimScore+' · '+left+'s';if(!left){clearInterval(aimT);$('aimBox').innerHTML='';$('aims').textContent='🎉 Final hits '+aimScore}},250)}
var guessN,guessTries;function initGuess(){guessN=1+Math.floor(Math.random()*100);guessTries=0;$('guesss').textContent='I picked 1–100. Guess!'}
function guessGo(){var v=parseInt($('guessIn').value);if(!(v>=1&&v<=100))return;guessTries++;$('guesss').textContent=v===guessN?'🎉 Correct in '+guessTries+' tries!':v<guessN?'⬆️ Higher ('+guessTries+' tries)':'⬇️ Lower ('+guessTries+' tries)'}initGuess();
var lightsB,lightsMoves;function drawLights(){$('lights').innerHTML=lightsB.map(function(v,i){return '<button class="u-cell" style="background:'+(v?'#F0C419':'rgba(255,255,255,.12)')+'" onclick="tapLight('+i+')">'+(v?'💡':'')+'</button>'}).join('');$('lightss').textContent='Moves '+lightsMoves+' — turn all lights off (tap toggles neighbours)'}
function initLights(){lightsB=Array(9).fill(0);lightsMoves=0;for(var n=0;n<5;n++)toggleLight(Math.floor(Math.random()*9));lightsMoves=0;drawLights()}
function toggleLight(i){[i,i-3,i+3].forEach(function(j){if(j>=0&&j<9)lightsB[j]^=1});if(i%3>0)lightsB[i-1]^=1;if(i%3<2)lightsB[i+1]^=1}
function tapLight(i){toggleLight(i);lightsMoves++;drawLights();if(lightsB.every(function(v){return!v}))$('lightss').textContent='🎉 All off in '+lightsMoves+' moves!'}initLights();
var STROOP=[['RED','#e74c3c'],['GREEN','#27ae60'],['BLUE','#3498db'],['YELLOW','#f1c40f'],['PURPLE','#9b59b6']],stroopInk,stroopScore=0,stroopTotal=0;
function stroopNext(){var word=STROOP[Math.floor(Math.random()*5)];stroopInk=STROOP[Math.floor(Math.random()*5)];$('stroopW').textContent=word[0];$('stroopW').style.color=stroopInk[1];
$('stroopOpts').innerHTML=STROOP.map(function(c){return '<button class="u-btn" data-c="'+c[0]+'">'+c[0]+'</button>'}).join('');
$('stroopOpts').querySelectorAll('button').forEach(function(b){b.onclick=function(){stroopTotal++;var ok=b.dataset.c===stroopInk[0];if(ok)stroopScore++;$('stroops').textContent=(ok?'✅ ':'❌ Ink was '+stroopInk[0]+' · ')+'Score '+stroopScore+'/'+stroopTotal;setTimeout(stroopNext,600)}})}stroopNext();
</script>`;

const LEARN3=CSS+`<h2>🆕 Phrasebook + tables + science</h2><div class="u-grid">
<div class="u-card"><h3>🌍 Travel Phrasebook (tap 🔊)</h3><select id="phLang"><option value="es">🇪🇸 Spanish</option><option value="fr">🇫🇷 French</option><option value="de">🇩🇪 German</option><option value="hi">🇮🇳 Hindi</option><option value="ja">🇯🇵 Japanese</option></select><div id="phList"></div></div>
<div class="u-card"><h3>✖️ Multiplication Tables</h3><input id="mtN" type="number" value="7" min="2" max="99"><button class="u-btn" onclick="mtGo()">Show table</button><pre class="u-out" id="mtOut"></pre></div>
<div class="u-card"><h3>⚗️ Element Symbols Quiz</h3><p id="elQ"></p><div id="elOpts"></div><p class="u-out" id="elOut"></p></div>
<div class="u-card"><h3>🏙️ Capital Flashcards</h3><p class="u-big" id="capQ"></p><p class="u-out" id="capA"></p><button class="u-btn" onclick="capShow()">Show capital</button><button class="u-btn" onclick="capNext()">Next →</button></div>
</div><script>
function $(i){return document.getElementById(i)}
var PHRASES={
es:[['Hello','Hola'],['Thank you','Gracias'],['Please','Por favor'],['Where is…?','¿Dónde está…?'],['How much?','¿Cuánto cuesta?'],['Goodbye','Adiós']],
fr:[['Hello','Bonjour'],['Thank you','Merci'],['Please',"S'il vous plaît"],['Where is…?','Où est…?'],['How much?','Combien ça coûte ?'],['Goodbye','Au revoir']],
de:[['Hello','Hallo'],['Thank you','Danke'],['Please','Bitte'],['Where is…?','Wo ist…?'],['How much?','Wie viel kostet das?'],['Goodbye','Auf Wiedersehen']],
hi:[['Hello','Namaste 🙏'],['Thank you','Dhanyavaad'],['Please','Kripya'],['Where is…?','…kahan hai?'],['How much?','Kitne ka hai?'],['Goodbye','Alvida']],
ja:[['Hello','Konnichiwa'],['Thank you','Arigatō'],['Please','Onegaishimasu'],['Where is…?','…wa doko desu ka?'],['How much?','Ikura desu ka?'],['Goodbye','Sayōnara']]};
var PH_LANG={es:'es-ES',fr:'fr-FR',de:'de-DE',hi:'hi-IN',ja:'ja-JP'};
function phRender(){var lang=$('phLang').value;$('phList').innerHTML=PHRASES[lang].map(function(p,i){return '<p>'+p[0]+' → <b>'+p[1]+'</b> <button class="u-btn" data-i="'+i+'">🔊</button></p>'}).join('');
$('phList').querySelectorAll('button').forEach(function(b){b.onclick=function(){try{var u=new SpeechSynthesisUtterance(PHRASES[lang][+b.dataset.i][1].replace(/[…🙏]/g,''));u.lang=PH_LANG[lang];speechSynthesis.speak(u)}catch(e){}}})}
$('phLang').onchange=phRender;phRender();
function mtGo(){var n=Math.min(99,Math.max(2,parseInt($('mtN').value)||7)),out=[];for(var i=1;i<=12;i++)out.push(n+' × '+i+' = '+(n*i));$('mtOut').textContent=out.join('\\n')}mtGo();
var EL=[['Symbol for oxygen?',['Ox','O','Om'],1],['Symbol for iron?',['Ir','Fe','In'],1],['Symbol for sodium?',['So','Na','Sd'],1],['Symbol for potassium?',['Po','Pt','K'],2],['Symbol for silver?',['Si','Ag','Sr'],1]],elI=0,elScore=0;
function elShow(){if(elI>=EL.length){$('elQ').textContent='Finished! Score '+elScore+'/'+EL.length;$('elOpts').innerHTML='';return}$('elQ').textContent=EL[elI][0];$('elOpts').innerHTML=EL[elI][1].map(function(o,j){return '<button class="u-btn" data-j="'+j+'">'+o+'</button>'}).join('');
$('elOpts').querySelectorAll('button').forEach(function(b){b.onclick=function(){var ok=+b.dataset.j===EL[elI][2];if(ok)elScore++;$('elOut').textContent=ok?'✅ Correct':'❌ Answer: '+EL[elI][1][EL[elI][2]];elI++;setTimeout(elShow,700)}})}elShow();
var CAP=[['🇮🇳 India','New Delhi'],['🇯🇵 Japan','Tokyo'],['🇫🇷 France','Paris'],['🇧🇷 Brazil','Brasília'],['🇪🇬 Egypt','Cairo'],['🇨🇦 Canada','Ottawa'],['🇰🇷 South Korea','Seoul'],['🇮🇩 Indonesia','Jakarta'],['🇦🇺 Australia','Canberra'],['🇲🇽 Mexico','Mexico City']],capI=0;
function capNext(){capI=Math.floor(Math.random()*CAP.length);$('capQ').textContent=CAP[capI][0];$('capA').textContent=''}
function capShow(){$('capA').textContent='Capital: '+CAP[capI][1]}capNext();
</script>`;

const PLANNER=CSS+`<div class="u-grid">
<div class="u-card"><h3>🗓️ Day Planner</h3><input id="planTime" type="time"><input id="planTask" placeholder="Task + Enter"><ul id="planList"></ul></div>
<div class="u-card"><h3>🎯 Goals</h3><input id="goalIn" placeholder="Goal + Enter"><ul id="goalList"></ul></div>
<div class="u-card"><h3>💰 Budget Tracker</h3><input id="budName" placeholder="Item (e.g. Food)"><input id="budAmt" type="number" placeholder="Amount (+ in, − out)"><button class="u-btn" onclick="budAdd()">Add</button><ul id="budList"></ul><p class="u-out" id="budTotal"></p><p>Your numbers stay on this device. Not financial advice.</p></div>
<div class="u-card"><h3>🧳 Packing List</h3><input id="packIn" placeholder="Item + Enter"><ul id="packList"></ul></div>
<div class="u-card"><h3>🛒 Shopping List</h3><input id="shopIn" placeholder="Item + Enter"><ul id="shopList"></ul></div>
<div class="u-card"><h3>🍅 Focus Sessions</h3><p class="u-big" id="focusOut">25:00</p><button class="u-btn" onclick="focusGo()">Start 25m focus</button><p class="u-out" id="focusCount"></p></div>
</div><script>
function $(i){return document.getElementById(i)}${esc}
function zxList(key){try{return JSON.parse(localStorage.getItem(key)||'[]')}catch(e){return[]}}
function zxSave(key,v){try{localStorage.setItem(key,JSON.stringify(v))}catch(e){}}
function checkList(key,elId,labelFn){
  function render(){var items=zxList(key);$(elId).innerHTML=items.map(function(x,i){return '<li><label><input type="checkbox" '+(x.done?'checked':'')+' data-i="'+i+'"> '+(x.done?'<s>':'')+zxEsc(labelFn(x))+(x.done?'</s>':'')+'</label> <button class="u-btn" data-del="'+i+'" aria-label="Delete">✕</button></li>'}).join('')||'<li>Nothing yet — add your first item.</li>';
  $(elId).querySelectorAll('input[type=checkbox]').forEach(function(c){c.onchange=function(){var it=zxList(key);it[+c.dataset.i].done=c.checked;zxSave(key,it);render()}});
  $(elId).querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){var it=zxList(key);it.splice(+b.dataset.del,1);zxSave(key,it);render()}})}
  render();return render}
var planRender=checkList('zx-plan','planList',function(x){return (x.time?x.time+' — ':'')+x.text});
$('planTask').onkeydown=function(e){if(e.key==='Enter'&&this.value.trim()){var it=zxList('zx-plan');it.push({time:$('planTime').value,text:this.value.trim(),done:false});it.sort(function(a,b){return (a.time||'99').localeCompare(b.time||'99')});zxSave('zx-plan',it);this.value='';planRender()}};
var goalRender=checkList('zx-goals','goalList',function(x){return x.text});
$('goalIn').onkeydown=function(e){if(e.key==='Enter'&&this.value.trim()){var it=zxList('zx-goals');it.push({text:this.value.trim(),done:false});zxSave('zx-goals',it);this.value='';goalRender()}};
var packRender=checkList('zx-pack','packList',function(x){return x.text});
$('packIn').onkeydown=function(e){if(e.key==='Enter'&&this.value.trim()){var it=zxList('zx-pack');it.push({text:this.value.trim(),done:false});zxSave('zx-pack',it);this.value='';packRender()}};
var shopRender=checkList('zx-shop','shopList',function(x){return x.text});
$('shopIn').onkeydown=function(e){if(e.key==='Enter'&&this.value.trim()){var it=zxList('zx-shop');it.push({text:this.value.trim(),done:false});zxSave('zx-shop',it);this.value='';shopRender()}};
function budRender(){var it=zxList('zx-budget'),total=0;$('budList').innerHTML=it.map(function(x,i){total+=x.amt;return '<li>'+zxEsc(x.name)+': '+(x.amt>=0?'+':'')+x.amt+' <button class="u-btn" data-del="'+i+'">✕</button></li>'}).join('')||'<li>No entries yet.</li>';
$('budTotal').textContent='Balance: '+total.toFixed(2);
$('budList').querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){var x=zxList('zx-budget');x.splice(+b.dataset.del,1);zxSave('zx-budget',x);budRender()}})}
function budAdd(){var name=$('budName').value.trim(),amt=parseFloat($('budAmt').value);if(!name||isNaN(amt))return;var it=zxList('zx-budget');it.push({name:name,amt:amt});zxSave('zx-budget',it);$('budName').value='';$('budAmt').value='';budRender()}budRender();
var focusT=null;function focusCount(){var n=parseInt(localStorage.getItem('zx-focus')||'0');$('focusCount').textContent='Completed focus sessions on this device: '+n}focusCount();
function focusGo(){clearInterval(focusT);var end=Date.now()+25*60000;focusT=setInterval(function(){var s=Math.max(0,Math.round((end-Date.now())/1000));$('focusOut').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(s<=0){clearInterval(focusT);$('focusOut').textContent='✅ Done!';try{localStorage.setItem('zx-focus',String(parseInt(localStorage.getItem('zx-focus')||'0')+1))}catch(e){}focusCount();try{navigator.vibrate&&navigator.vibrate(300)}catch(e){}}},500)}
</script>`;

function apply(seoAdd,SEO_PAGES,base){
  seoAdd('/planner/',Object.assign({},base,{title:'ZEProX Planner — Day Plan, Goals, Budget, Lists',desc:'Free private planner in your browser: day planner, goals, budget tracker, packing and shopping lists, focus timer. No login, data stays on your device.',h1:'🗓️ ZEProX Planner',crumb:'Planner',intro:['Plan your day, track goals and a simple budget, build packing and shopping lists, and run 25-minute focus sessions — free, without login, and private: everything is stored only on this device.'],how:['Add tasks with times; they sort automatically.','Tick items off or delete them anytime.','Use the focus timer for study or work sessions.'],fh:'Private by design',fp:['Planner data uses local storage on this device only and is never uploaded. Delete it anytime from My ZEProX data controls. Budget tracking is a personal record, not financial advice.'],faq:[['Is Planner free?','Yes, no account needed.'],['Where is my data?','Only on this device.'],['Can I plan with friends?','Share ideas in chat or a private invite room; your lists stay private. Public rooms are paused for safety.']],extra:PLANNER}),'Planner');
  const t=SEO_PAGES['/tools/']; if(t&&!(t.extra||'').includes('60 total')){t.extra=(t.extra||'')+TOOLS3;t.title='Free Online Tools — 60 Calculators & Utilities | ZEProX';t.h1='🛠️ ZEProX Tools — 60 free everyday tools';t.desc='60 free everyday tools on your device: EMI, GST, discount, morse code, JSON, QR, world clock, pomodoro, password, hash, converters and more. No login.';}
  const l=SEO_PAGES['/learn/']; if(l&&!(l.extra||'').includes('Travel Phrasebook'))l.extra=(l.extra||'')+LEARN3;
  const g=SEO_PAGES['/games/']; if(g&&!(g.extra||'').includes('44 total'))g.extra=(g.extra||'')+GAMES4;
  const d=SEO_PAGES['/discover/']; if(d&&d.extra){d.extra=d.extra.replace('34 games','44 games').replace('40 everyday tools','60 everyday tools').replace('play 34 games','play 44 games').replace('40 free tools','60 free tools');}
  if(d&&d.intro)d.intro=d.intro.map(function(s){return s.replace('play 34 games','play 44 games').replace('40 free tools','60 free tools')});
}
module.exports={apply,TOOLS3,GAMES4,LEARN3,PLANNER};
