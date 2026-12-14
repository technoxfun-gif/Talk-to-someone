'use strict';
/* Infinity 2.0 Waves 75-78 (STAGING): Tools+20 (=440), Games+10 interactive (=320),
   Learn+10, Assistants+10 (=50). On-device, estimates labelled, points only, no gambling. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}.w24cells{display:grid;gap:6px}.w24cell{min-height:48px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:inherit;font-weight:800;cursor:pointer;font-size:18px}.w24cell.done{background:#14532d}.w24cell.lit{background:#F0C419;color:#14121D}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B'),o=document.getElementById('${prefix}'+g[0]+'O');if(i>=g[3].length){q.textContent='🏁 Score '+score+'/'+g[3].length;b.innerHTML='<button class="u-btn">Play again</button>';b.querySelector('button').onclick=function(){i=0;score=0;show()};o.textContent='';return}var item=g[3][i];q.textContent=(i+1)+'. '+item[0];b.innerHTML=item[1].map(function(c,j){return '<button class="u-btn" data-j="'+j+'">'+c+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var ok=+btn.dataset.j===item[2];if(ok)score++;o.textContent=ok?'✅ Correct!':'❌ Answer: '+item[1][item[2]];i++;setTimeout(show,650)}})}show()})})();</script>`}

/* ---- Wave 75: Tools +20 = 440 (accountancy ratios set, titles unique) ---- */
const TOOL_SPECS=[
['eps','📊','Earnings Per Share (EPS)',[['Net profit after tax ₹',5000000],['Preference dividend ₹',500000],['Equity shares',100000]],"return v[2]>0?'EPS = ₹'+((v[0]-v[1])/v[2]).toFixed(2)+' per equity share.':'Shares must be above 0.'"],
['peratio','🎯','Price-Earnings (P/E) Ratio',[['Market price/share ₹',450],['EPS ₹',30]],"return v[1]>0?'P/E = '+(v[0]/v[1]).toFixed(1)+' times earnings (compare within the same industry).':'EPS must be above 0.'"],
['divpayout','💸','Dividend Payout Ratio',[['Dividend per share ₹',12],['EPS ₹',30]],"return v[1]>0?'Payout = '+(v[0]/v[1]*100).toFixed(1)+'% of earnings paid as dividend; '+(100-v[0]/v[1]*100).toFixed(1)+'% retained.':'EPS must be above 0.'"],
['bookvalue','📚','Book Value per Share',[['Shareholders funds ₹',20000000],['Equity shares',100000]],"return v[1]>0?'Book value = ₹'+(v[0]/v[1]).toFixed(2)+' per share (accounting value, not market price).':'Shares must be above 0.'"],
['intcover','🛡️','Interest Coverage Ratio',[['Profit before interest & tax ₹',1500000],['Interest expense ₹',300000]],"return v[1]>0?'Interest coverage = '+(v[0]/v[1]).toFixed(2)+' times (higher means interest is safer).':'Interest must be above 0.'"],
['assetturn','🔄','Asset Turnover Ratio',[['Net sales ₹',8000000],['Average total assets ₹',4000000]],"return v[1]>0?'Asset turnover = '+(v[0]/v[1]).toFixed(2)+' times — ₹'+(v[0]/v[1]).toFixed(2)+' sales per ₹1 of assets.':'Assets must be above 0.'"],
['opratio','🏭','Operating Ratio',[['Operating cost ₹',700000],['Net sales ₹',1000000]],"return v[1]>0?'Operating ratio = '+(v[0]/v[1]*100).toFixed(1)+'% (lower is generally more efficient).':'Sales must be above 0.'"],
['propratio','🏛️','Proprietary Ratio',[['Shareholders funds ₹',6000000],['Total assets ₹',10000000]],"return v[1]>0?'Proprietary ratio = '+(v[0]/v[1]).toFixed(2)+' : 1 ('+(v[0]/v[1]*100).toFixed(1)+'% of assets owned by shareholders).':'Assets must be above 0.'"],
['gpratio','🧮','Gross Profit Ratio',[['Gross profit ₹',400000],['Net sales ₹',1000000]],"return v[1]>0?'Gross profit ratio = '+(v[0]/v[1]*100).toFixed(1)+'%.':'Sales must be above 0.'"],
['npratio','💹','Net Profit Ratio',[['Net profit after tax ₹',150000],['Net sales ₹',1000000]],"return v[1]>0?'Net profit ratio = '+(v[0]/v[1]*100).toFixed(1)+'% — ₹'+(v[0]/v[1]*100).toFixed(1)+' kept per ₹100 sales.':'Sales must be above 0.'"],
['dscr','🏦','Debt Service Coverage (DSCR)',[['Net operating income ₹',1200000],['Debt service (interest+principal) ₹',800000]],"return v[1]>0?'DSCR = '+(v[0]/v[1]).toFixed(2)+' times '+(v[0]/v[1]>=1.25?'(comfortably above 1).':'(thin cover — lenders prefer higher).'):'Debt service must be above 0.'"],
['fixedturn','🏗️','Fixed Asset Turnover',[['Net sales ₹',8000000],['Net fixed assets ₹',2500000]],"return v[1]>0?'Fixed asset turnover = '+(v[0]/v[1]).toFixed(2)+' times.':'Fixed assets must be above 0.'"],
['gearing','⚙️','Capital Gearing Ratio',[['Fixed-cost capital (debt+pref) ₹',4000000],['Equity shareholders funds ₹',6000000]],"return v[1]>0?'Capital gearing = '+(v[0]/v[1]).toFixed(2)+' : 1 ('+(v[0]>v[1]?'highly geared':'low geared')+').':'Equity must be above 0.'"],
['solvency','⚖️','Solvency Ratio',[['Total assets ₹',10000000],['Total outside liabilities ₹',4000000]],"return v[1]>0?'Solvency ratio = '+(v[0]/v[1]).toFixed(2)+' : 1 (assets cover outside liabilities).':'Liabilities must be above 0.'"],
['cashratio','💵','Cash Ratio',[['Cash + bank + marketable securities ₹',500000],['Current liabilities ₹',400000]],"return v[1]>0?'Cash ratio = '+(v[0]/v[1]).toFixed(2)+' : 1 (strictest liquidity test).':'Liabilities must be above 0.'"],
['collectperiod','📅','Average Collection Period',[['Average debtors ₹',600000],['Net credit sales ₹',3600000]],"return v[1]>0?'Collection period ≈ '+Math.round(v[0]/v[1]*365)+' days (lower means customers pay faster).':'Credit sales must be above 0.'"],
['payperiod','🗓️','Average Payment Period',[['Average creditors ₹',450000],['Net credit purchases ₹',2700000]],"return v[1]>0?'Payment period ≈ '+Math.round(v[0]/v[1]*365)+' days to pay suppliers.':'Credit purchases must be above 0.'"],
['debturn','🧾','Debtors Turnover Ratio',[['Net credit sales ₹',3600000],['Average debtors ₹',600000]],"return v[1]>0?'Debtors turnover = '+(v[0]/v[1]).toFixed(2)+' times/year.':'Debtors must be above 0.'"],
['credturn','📦','Creditors Turnover Ratio',[['Net credit purchases ₹',2700000],['Average creditors ₹',450000]],"return v[1]>0?'Creditors turnover = '+(v[0]/v[1]).toFixed(2)+' times/year.':'Creditors must be above 0.'"],
['divcover','🌱','Dividend Cover',[['EPS ₹',30],['Dividend per share ₹',12]],"return v[1]>0?'Dividend cover = '+(v[0]/v[1]).toFixed(2)+' times (earnings cover the dividend this many times).':'Dividend must be above 0.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 440 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w24'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w24'+s[0]+i,f[0],f[1])}).join('')+btn("w24tool('"+s[0]+"')")+out('w24'+s[0]+'O'));
}).join('')+`</div><script>var W24T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w24tool(id){var s=W24T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w24'+id+i).value)||0);try{document.getElementById('w24'+id+'O').textContent=new Function('v',s[2])(v)}catch(e){document.getElementById('w24'+id+'O').textContent='Check the numbers and try again.'}}</script>`;

/* ---- Wave 76: Games +10 interactive = 320 ---- */
const GAMES=CSS+`<h2>🆕 10 interactive games — 320 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w24gprime','🔢','Prime or Not Sprint','<p>Prime or not? 30 seconds!</p><p id="w24primeQ" style="font-size:34px;font-weight:900"></p>'+btn('w24primeStart()','Start')+btn('w24primeAns(true)','Prime')+btn('w24primeAns(false)','Not prime')+out('w24primeO')),
card('w24gbinary','💻','Binary Decode','<p>What decimal number is this binary?</p><p id="w24binQ" style="font-size:30px;font-weight:900;letter-spacing:4px"></p><div id="w24binB"></div>'+btn('w24binNew()','New number')+out('w24binO')),
card('w24galpha','🔤','Alphabet Order Tap','<p>Tap letters A → L in order, fast!</p><div class="w24cells" id="w24alphaG" style="grid-template-columns:repeat(4,1fr)"></div>'+btn('w24alphaNew()','Start')+out('w24alphaO')),
card('w24gshape','🔷','Count the Shapes','<p>How many ⭐ are hiding in the grid?</p><div class="w24cells" id="w24shapeG" style="grid-template-columns:repeat(6,1fr)"></div>'+num('w24shapeIn','Your count',5)+btn('w24shapeNew()','New grid')+btn('w24shapeCheck()','Check')+out('w24shapeO')),
card('w24gduel','⚔️','Maths Duel vs CPU','<p>Answer before the CPU timer bar fills! First to 5.</p><p id="w24duelQ" style="font-size:28px;font-weight:900"></p><div id="w24duelB"></div>'+btn('w24duelStart()','Start duel')+out('w24duelO')),
card('w24gstack','🧱','Stack the Block','<p>Tap Stop when the moving block is over the base. 5 rounds.</p><div class="w24cells" id="w24stackG" style="grid-template-columns:repeat(7,1fr)"></div>'+btn('w24stackStart()','Start')+btn('w24stackStop()','⏹ Stop')+out('w24stackO')),
card('w24gstar','🌠','Catch the Falling Star','<p>The star falls down a column — tap its column before it lands!</p><div class="w24cells" id="w24starG" style="grid-template-columns:repeat(5,1fr)"></div>'+btn('w24starStart()','Start')+out('w24starO')),
card('w24gcard21','🃏','Card Target 21','<p>Draw cards to get close to 21 without going over. Points only.</p>'+btn('w24c21Draw()','Draw card')+btn('w24c21Stand()','Stand')+btn('w24c21New()','New round')+out('w24c21O')),
card('w24gcompass','🧭','Compass Treasure','<p>Treasure is hidden. Each tap gives a compass direction to it.</p><div class="w24cells" id="w24compG" style="grid-template-columns:repeat(5,1fr)"></div>'+btn('w24compNew()','New treasure')+out('w24compO')),
card('w24gseq','🧠','Number Sequence Memory','<p>Watch the numbers light up, then tap them in order.</p><div class="w24cells" id="w24seqG" style="grid-template-columns:repeat(3,1fr)"></div>'+btn('w24seqStart()','Play sequence')+out('w24seqO'))
].join('')+`</div><script>
function w24o(id,t){document.getElementById(id).textContent=t}
var w24prime={n:2,score:0,end:0};function w24isPrime(n){if(n<2)return false;for(var i=2;i*i<=n;i++)if(n%i===0)return false;return true}
function w24primeQ(){w24prime.n=2+Math.floor(Math.random()*98);document.getElementById('w24primeQ').textContent=w24prime.n}
function w24primeStart(){w24prime.score=0;w24prime.end=Date.now()+30000;w24primeQ();w24o('w24primeO','Go! 30 seconds.')}
function w24primeAns(x){if(Date.now()>w24prime.end){w24o('w24primeO','🏁 Score '+w24prime.score+'. Start again!');return}if(x===w24isPrime(w24prime.n))w24prime.score++;w24o('w24primeO','Score '+w24prime.score+' · '+Math.ceil((w24prime.end-Date.now())/1000)+'s left');w24primeQ()}
var w24binAns;function w24binNew(){var n=3+Math.floor(Math.random()*60);w24binAns=n;document.getElementById('w24binQ').textContent=n.toString(2);var opts=[n,n+2,n-3,n+8].sort(function(){return Math.random()-.5});var b=document.getElementById('w24binB');b.innerHTML=opts.map(function(o){return '<button class="u-btn" data-v="'+o+'">'+o+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){w24o('w24binO',+btn.dataset.v===w24binAns?'🎉 Correct! Binary '+n.toString(2)+' = '+n:'❌ It was '+n+'. Try a new one.')}})}
w24binNew();
var w24alpha={next:0,t0:0};function w24alphaNew(){w24alpha.next=0;w24alpha.t0=Date.now();var L='ABCDEFGHIJKL'.split('').sort(function(){return Math.random()-.5});var g=document.getElementById('w24alphaG');g.innerHTML='';L.forEach(function(ch){var b=document.createElement('button');b.className='w24cell';b.textContent=ch;b.onclick=function(){if(ch.charCodeAt(0)-65===w24alpha.next){b.classList.add('done');b.disabled=true;w24alpha.next++;if(w24alpha.next>=12)w24o('w24alphaO','🏁 A→L in '+((Date.now()-w24alpha.t0)/1000).toFixed(1)+'s!');else w24o('w24alphaO','Next: '+'ABCDEFGHIJKL'[w24alpha.next])}else w24o('w24alphaO','❌ Tap '+'ABCDEFGHIJKL'[w24alpha.next]+' first!')};g.appendChild(b)});w24o('w24alphaO','Tap A first!')}
w24alphaNew();
var w24shapeCount;function w24shapeNew(){var icons=['🌙','☁️','🍀','🎈','🔵'];w24shapeCount=0;var cells=[];for(var i=0;i<36;i++){var s=Math.random()<.25;if(s)w24shapeCount++;cells.push(s?'⭐':icons[Math.floor(Math.random()*icons.length)])}document.getElementById('w24shapeG').innerHTML=cells.map(function(c){return '<button class="w24cell" disabled>'+c+'</button>'}).join('');w24o('w24shapeO','Count the ⭐ then press Check.')}
function w24shapeCheck(){var g=parseInt(document.getElementById('w24shapeIn').value)||0;w24o('w24shapeO',g===w24shapeCount?'🎉 Correct — '+w24shapeCount+' stars!':'❌ There were '+w24shapeCount+' stars.')}
w24shapeNew();
var w24duel={you:0,cpu:0,ans:0,timer:null};function w24duelQ(){clearTimeout(w24duel.timer);var a=4+Math.floor(Math.random()*16),b=3+Math.floor(Math.random()*12);w24duel.ans=a+b;document.getElementById('w24duelQ').textContent=a+' + '+b+' = ?';var opts=[w24duel.ans,w24duel.ans+2,w24duel.ans-1,w24duel.ans+10].sort(function(){return Math.random()-.5});var el=document.getElementById('w24duelB');el.innerHTML=opts.map(function(o){return '<button class="u-btn" data-v="'+o+'">'+o+'</button>'}).join('');el.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){if(+btn.dataset.v===w24duel.ans)w24duel.you++;else w24duel.cpu++;w24duelNext()}});w24duel.timer=setTimeout(function(){w24duel.cpu++;w24o('w24duelO','⏰ CPU was faster! You '+w24duel.you+' — CPU '+w24duel.cpu);w24duelNext()},4000)}
function w24duelNext(){if(w24duel.you>=5||w24duel.cpu>=5){clearTimeout(w24duel.timer);document.getElementById('w24duelQ').textContent='🏁';document.getElementById('w24duelB').innerHTML='';w24o('w24duelO',w24duel.you>=5?'🏆 You win the duel '+w24duel.you+'–'+w24duel.cpu+'!':'🤖 CPU wins '+w24duel.cpu+'–'+w24duel.you+'. Rematch?');return}w24o('w24duelO','You '+w24duel.you+' — CPU '+w24duel.cpu);w24duelQ()}
function w24duelStart(){w24duel.you=0;w24duel.cpu=0;w24duelQ();w24o('w24duelO','First to 5!')}
var w24stack={pos:0,dir:1,base:3,round:0,score:0,timer:null};
function w24stackDraw(){var g=document.getElementById('w24stackG');var html='';for(var i=0;i<7;i++)html+='<button class="w24cell'+(i===w24stack.pos?' lit':'')+'" disabled>'+(i===w24stack.pos?'🧱':'·')+'</button>';for(var j=0;j<7;j++)html+='<button class="w24cell'+(j===w24stack.base?' done':'')+'" disabled>'+(j===w24stack.base?'🏠':'·')+'</button>';g.innerHTML=html}
function w24stackStart(){w24stack.round=0;w24stack.score=0;w24stackRound()}
function w24stackRound(){w24stack.base=Math.floor(Math.random()*7);w24stack.pos=0;w24stack.dir=1;clearInterval(w24stack.timer);w24stack.timer=setInterval(function(){w24stack.pos+=w24stack.dir;if(w24stack.pos>=6||w24stack.pos<=0)w24stack.dir*=-1;w24stackDraw()},220);w24stackDraw();w24o('w24stackO','Round '+(w24stack.round+1)+'/5 — stop over 🏠')}
function w24stackStop(){clearInterval(w24stack.timer);var d=Math.abs(w24stack.pos-w24stack.base);w24stack.score+=d===0?10:d===1?4:0;w24stack.round++;if(w24stack.round>=5){w24o('w24stackO','🏁 Final score '+w24stack.score+'/50');return}w24o('w24stackO',(d===0?'🎯 Perfect stack! +10':d===1?'👍 Close! +4':'❌ Missed.')+' Score '+w24stack.score);setTimeout(w24stackRound,700)}
w24stackDraw();
var w24star={col:0,row:0,score:0,timer:null,playing:false};
function w24starDraw(){var g=document.getElementById('w24starG');g.innerHTML='';for(var r=0;r<5;r++)for(var c=0;c<5;c++){(function(c,r){var b=document.createElement('button');b.className='w24cell';b.textContent=(r===w24star.row&&c===w24star.col&&w24star.playing)?'🌠':'·';b.onclick=function(){if(!w24star.playing)return;if(c===w24star.col){w24star.score++;w24o('w24starO','✨ Caught! Score '+w24star.score);w24starNext()}else w24o('w24starO','❌ Wrong column! Score '+w24star.score)};g.appendChild(b)})(c,r)}}
function w24starNext(){w24star.col=Math.floor(Math.random()*5);w24star.row=0;clearInterval(w24star.timer);w24star.timer=setInterval(function(){w24star.row++;if(w24star.row>4){clearInterval(w24star.timer);w24star.playing=false;w24starDraw();w24o('w24starO','💥 It landed! Final score '+w24star.score+'. Start again!');return}w24starDraw()},650);w24starDraw()}
function w24starStart(){w24star.score=0;w24star.playing=true;w24o('w24starO','Tap the star column!');w24starNext()}
w24starDraw();
var w24c21={total:0,cards:[],over:false};function w24c21New(){w24c21={total:0,cards:[],over:false};w24o('w24c21O','Draw cards — close to 21, not over.')}
function w24c21Draw(){if(w24c21.over)return;var c=1+Math.floor(Math.random()*11);w24c21.cards.push(c);w24c21.total+=c;if(w24c21.total>21){w24c21.over=true;w24o('w24c21O','🃏 '+w24c21.cards.join(' + ')+' = '+w24c21.total+' — bust! New round?')}else w24o('w24c21O','🃏 '+w24c21.cards.join(' + ')+' = '+w24c21.total+(w24c21.total===21?' 🎉 Perfect 21!':' — draw or stand?'))}
function w24c21Stand(){if(w24c21.over||!w24c21.cards.length)return;w24c21.over=true;var d=21-w24c21.total;w24o('w24c21O','You stand on '+w24c21.total+' — '+(d===0?'🏆 perfect!':d<=2?'🌟 excellent, '+d+' away!':d<=5?'👍 '+d+' away.':'safe but '+d+' away.'))}
w24c21New();
var w24comp={pos:0,taps:0};function w24compNew(){w24comp.pos=Math.floor(Math.random()*25);w24comp.taps=0;var g=document.getElementById('w24compG');g.innerHTML='';for(var i=0;i<25;i++){(function(i){var b=document.createElement('button');b.className='w24cell';b.textContent='❔';b.onclick=function(){w24comp.taps++;var r=Math.floor(i/5),c=i%5,tr=Math.floor(w24comp.pos/5),tc=w24comp.pos%5;if(i===w24comp.pos){b.textContent='💎';b.classList.add('done');w24o('w24compO','🎉 Found in '+w24comp.taps+' taps!');return}var dir=(tr<r?'⬆ North':tr>r?'⬇ South':'')+((tr!==r&&tc!==c)?' + ':'')+(tc<c?'⬅ West':tc>c?'➡ East':'');b.textContent='🧭';w24o('w24compO','Treasure is to the '+dir+' · Taps '+w24comp.taps)};g.appendChild(b)})(i)}w24o('w24compO','Tap a square for a compass clue.')}
w24compNew();
var w24seq={seq:[],pos:0,playing:false};
function w24seqDraw(lit){var g=document.getElementById('w24seqG');g.innerHTML='';for(var i=0;i<9;i++){(function(i){var b=document.createElement('button');b.className='w24cell'+(i===lit?' lit':'');b.textContent=i+1;b.onclick=function(){if(w24seq.playing||!w24seq.seq.length)return;if(i===w24seq.seq[w24seq.pos]){w24seq.pos++;w24seqDraw(i);setTimeout(function(){w24seqDraw(-1)},180);if(w24seq.pos>=w24seq.seq.length){w24o('w24seqO','🎉 Sequence complete! Press Play for a longer one.');w24seq.seq.push(Math.floor(Math.random()*9))}else w24o('w24seqO','✅ '+w24seq.pos+'/'+w24seq.seq.length)}else{w24o('w24seqO','❌ Wrong number — sequence reset. Press Play.');w24seq.seq=[]}};g.appendChild(b)})(i)}}
function w24seqStart(){if(!w24seq.seq.length)w24seq.seq=[Math.floor(Math.random()*9),Math.floor(Math.random()*9),Math.floor(Math.random()*9)];w24seq.pos=0;w24seq.playing=true;w24o('w24seqO','👀 Watch the sequence of '+w24seq.seq.length+'…');var i=0;var t=setInterval(function(){if(i>=w24seq.seq.length){clearInterval(t);w24seqDraw(-1);w24seq.playing=false;w24o('w24seqO','Now tap them in order!');return}w24seqDraw(w24seq.seq[i]);i++;setTimeout(function(){w24seqDraw(-1)},380)},700)}
w24seqDraw(-1);
</script>`;

/* ---- Wave 77: Learn +10 ---- */
const LEARN_LIST=[
["bills","🧾","Accountancy: Bills of Exchange",[["A bill of exchange is drawn by…?",["Creditor (drawer)","Debtor","Bank only"],0],["The person who accepts a bill is…?",["Drawer","Drawee/acceptor","Payee only"],1],["Days of grace on a bill are usually…?",["3 days","30 days","0 days"],0]]],
["company","🏢","Accountancy: Company Basics",[["Share capital is divided into…?",["Shares","Loans","Debentures only"],0],["Dividend is paid to…?",["Shareholders","Creditors","Employees"],0],["A debenture holder is a…?",["Owner","Creditor of company","Director"],1]]],
["correlation","📐","Statistics: Correlation",[["Correlation measures…?",["Relationship between variables","Only averages","Profit"],0],["Perfect positive correlation is…?",["+1","0","-1"],0],["No correlation means r is near…?",["1","0","-1"],1]]],
["nationalincome","🇮🇳","Economics: National Income",[["GDP measures value of…?",["Final goods & services in a country","Only exports","Only agriculture"],0],["Per capita income = national income divided by…?",["Population","Exports","Tax"],0],["Which is a method of measuring national income?",["Income method","Lottery method","Guess method"],0]]],
["sound","🔊","Physics: Sound",[["Sound travels fastest in…?",["Vacuum","Solids","Air"],1],["Unit of frequency is…?",["Hertz","Watt","Joule"],0],["Echo is due to…?",["Reflection of sound","Refraction","Diffraction only"],0]]],
["plantkingdom","🌿","Biology: Plant Kingdom",[["Photosynthesis happens mainly in…?",["Roots","Leaves","Flowers"],1],["Which plant group has no roots/stem/leaves?",["Algae","Mango tree","Fern"],0],["Xylem transports…?",["Food","Water","Pollen"],1]]],
["cssbasics","🎨","Computer: CSS Basics",[["CSS is used for…?",["Styling web pages","Storing data","Sending email"],0],["Which property changes text colour?",["color","font-size","margin"],0],["A class selector starts with…?",["#",".","@"],1]]],
["mughal","🏰","History: Mughal Empire",[["Founder of the Mughal Empire in India?",["Babur","Akbar","Aurangzeb"],0],["Taj Mahal was built under…?",["Shah Jahan","Humayun","Jahangir"],0],["Akbar's revenue minister was…?",["Birbal","Todar Mal","Tansen"],1]]],
["visheshan","📝","Hindi Vyakaran: Visheshan",[["'Lal phool' me visheshan hai…?",["Phool","Lal","Koi nahi"],1],["Visheshan kis ki visheshta batata hai?",["Sangya/sarvanam","Kriya","Avyay"],0],["'Do kilo aam' me 'do kilo' hai…?",["Pariman visheshan","Sarvanam","Sangya"],0]]],
["banking","🏦","Business: Banking Basics",[["RBI is India's…?",["Central bank","Commercial bank","Co-operative bank"],0],["A savings account mainly earns…?",["Interest","Dividend","Rent"],0],["Cheque is an order to…?",["Bank to pay","Customer to deposit","Government"],0]]]
];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — bills, correlation, CSS &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w24l')+`</div></div>`+quizScript(LEARN_LIST,'w24l');

/* ---- Wave 78: Assistants +10 = 50 ---- */
const ASSIST_SPECS=[
['leave','✉️','Leave Application Writer','Your name, class/role, reason, days — e.g. Aarav, Class 11, fever, 2 days'],
['notice','📌','School Notice Writer','Event + date + venue, e.g. Science exhibition, 20 Dec, school hall'],
['diary','📔','Diary Entry Helper','What happened today, e.g. helped a friend, played cricket'],
['debate','⚖️','Debate Points Builder','Topic, e.g. online classes vs school classes'],
['bookreport','📖','Book Report Helper','Book name + one thing you liked, e.g. Wings of Fire, hard work'],
['goalplan','🎯','Goal Action Planner','Your goal, e.g. score 90% in Accountancy'],
['routine','🌅','Morning Routine Builder','Wake-up time + must-do things, e.g. 6am, exercise, revision'],
['project','🗂️','Project Report Outline','Project topic, e.g. water conservation in my village'],
['assembly','🎤','School Assembly Speech','Topic, e.g. importance of honesty'],
['storyoutline','📚','Story Outline Builder','Hero + problem, e.g. a young inventor, machine stops working']
];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 50 total</h2><p>Honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w24a'+s[0],s[1],s[2],`<textarea id="w24a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w24assist('"+s[0]+"')",'✨ Generate')+out('w24a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w24assist(id){var v=document.getElementById('w24a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,—-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts.slice(1).join(', ');var cap=function(s){return s.charAt(0).toUpperCase()+s.slice(1)};var out='';
if(id==='leave')out='To,\\nThe Principal / Manager\\n\\nSubject: Application for leave\\n\\nRespected Sir/Madam,\\nI, '+cap(a)+(b?' ('+b+')':'')+', respectfully request leave. I will complete all pending work after returning. Kindly grant me leave.\\n\\nThanking you,\\nYours faithfully,\\n'+cap(a);
else if(id==='notice')out='📌 NOTICE\\n\\n'+cap(a).toUpperCase()+'\\n\\nAll students are informed that '+a+(b?' will be held — '+b:'')+'. Interested students should give their names to the undersigned by the given date.\\n\\n[Your name]\\n[Designation]';
else if(id==='diary')out='Dear Diary,\\n\\nToday was a day to remember. '+cap(v)+'. It made me think about how small moments shape our days. I feel grateful and hopeful for tomorrow.\\n\\nGood night! 🌙';
else if(id==='debate')out='Debate: '+cap(v)+'\\n\\nFOR:\\n• It helps people in daily life with clear benefits.\\n• Examples from real life support it.\\n• It prepares us for the future.\\n\\nAGAINST:\\n• It has costs and side-effects to manage.\\n• Not everyone can access it equally.\\n• Alternatives may work better in some cases.\\n\\nConclusion: weigh evidence, not just opinions.';
else if(id==='bookreport')out='Book Report: '+cap(a)+'\\n\\n• Author & type: [fill in]\\n• Main idea: '+(b||'the central message of the book')+'\\n• Favourite part: [the scene you liked most and why]\\n• What I learned: [one lesson for your own life]\\n• My rating: ⭐⭐⭐⭐☆ — recommended for [who should read it].';
else if(id==='goalplan')out='Goal: '+cap(v)+'\\n\\n1. Break it into weekly targets.\\n2. Daily action (30–60 min, same time daily).\\n3. Track progress every Sunday — tick what is done.\\n4. Remove one distraction that blocks you.\\n5. Reward yourself at each milestone.\\nStart today with the smallest first step.';
else if(id==='routine')out='Morning routine from '+a+':\\n• Wake up + water + sunlight (10 min)\\n• '+(b?cap(b):'Light exercise')+'\\n• Bath + breakfast (30 min)\\n• Plan top 3 tasks for the day (5 min)\\n• Start work/study block 1\\nKeep phone away for the first 30 minutes.';
else if(id==='project')out='Project Report: '+cap(v)+'\\n\\n1. Introduction — what and why\\n2. Objectives\\n3. Method — how you collected information\\n4. Findings — facts, photos, small tables\\n5. Conclusion — what you learned\\n6. Suggestions\\n7. Bibliography — sources used';
else if(id==='assembly')out='Good morning respected Principal, teachers and my dear friends.\\n\\nToday I will speak on '+v+'. It matters in our daily life because our small choices shape our character and our future. Let us practise it from today itself — in class, at home and with friends.\\n\\nThank you, and have a wonderful day! 🙏';
else if(id==='storyoutline')out='Story outline:\\n• Hero: '+cap(a)+'\\n• Problem: '+(b||'a big challenge arrives')+'\\n• First try fails — hero learns something important.\\n• A friend or idea helps; hero tries differently.\\n• Climax: the hardest moment.\\n• Ending: problem solved, hero has grown.\\nMoral: [one line lesson]';
document.getElementById('w24a'+id+'O').textContent=out;}
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('440 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 440 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 440 free everyday tools';
    t.desc='440 free on-device tools with instant search filter: EPS, P/E ratio, dividend payout, book value, interest coverage, asset turnover, operating and proprietary ratios, DSCR, collection period and turnover ratios. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('320 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 320 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 320 free playable games';
    g.desc='320 free browser games with instant search filter: prime sprint, binary decode, alphabet order, count the shapes, maths duel vs CPU, stack the block, catch the falling star, card target 21, compass treasure and sequence memory. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Bills of Exchange'))l.extra=(l.extra||'')+LEARN;
  const a=SEO_PAGES['/assistants/'];
  if(a&&!(a.extra||'').includes('50 total')){
    a.extra=(a.extra||'')+ASSIST;
    a.title='ZEProX AI Assistants — 50 Instant On-Device Helpers';
    a.h1='🤖 AI Assistants — 50 instant helpers';
    a.desc='50 free instant assistants on your device: leave applications, school notices, diary entries, debate points, book reports, goal plans, morning routines, project outlines, assembly speeches and story outlines. Honest rule-based helpers, not an LLM.';
  }
  const ai=SEO_PAGES['/ai/'];
  if(ai&&ai.extra)ai.extra=ai.extra.replace(/40 instant assistants/g,'50 instant assistants').replace(/40 free instant assistants/g,'50 free instant assistants');
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/310 games/g,'320 games').replace(/420 on-device tools/g,'440 on-device tools').replace(/420 everyday tools/g,'440 everyday tools').replace(/420 free tools/g,'440 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'320 games').replace(/\d+ free tools/g,'440 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w24'))s.extra=(s.extra||'')+`<script>/*zx-search-w24*/try{IDX.push({t:'Tools — 440 free tools',u:'/tools/'},{t:'Games — 320 playable games',u:'/games/'},{t:'AI Assistants — 50 instant helpers',u:'/assistants/'},{t:'EPS calculator',u:'/tools/#w24eps'},{t:'P/E ratio calculator',u:'/tools/#w24peratio'},{t:'Prime or Not game',u:'/games/#w24gprime'},{t:'Binary Decode game',u:'/games/#w24gbinary'},{t:'Leave application writer',u:'/assistants/#w24aleave'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
