'use strict';
/* Infinity 2.0 Waves 71-74 (STAGING): dedup audit renames, Tools+20 (=420),
   Games+10 interactive (=310), Communities+10 (=54). On-device, estimates
   labelled, points only, no gambling, honest zero-crowd community copy. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}.w23cells{display:grid;gap:6px}.w23cell{min-height:48px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:inherit;font-weight:800;cursor:pointer;font-size:18px}.w23cell.done{background:#14532d}.w23cell.lit{background:#F0C419;color:#14121D}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function inr(n){return '₹'+Math.round(n).toLocaleString('en-IN')}

/* ---- Wave 72: Tools +20 = 420 (all titles checked unique vs existing 400) ---- */
const TOOL_SPECS=[
['lumpsum','💰','Lumpsum Growth',[['Invested ₹',100000],['Return %/yr',12],['Years',10]],"var a=v[0]*Math.pow(1+v[1]/100,v[2]);return 'Value ≈ '+w23inr(a)+' · Gain ≈ '+w23inr(a-v[0])+' (illustration; returns not guaranteed).'"],
['npv','📊','Net Present Value (NPV)',[['Initial cost ₹',500000],['Yearly inflow ₹',150000],['Years',5],['Discount %/yr',10]],"var npv=-v[0];for(var i=1;i<=v[2];i++)npv+=v[1]/Math.pow(1+v[3]/100,i);return 'NPV ≈ '+w23inr(npv)+(npv>0?' — positive at this discount rate.':' — negative at this discount rate.')+' (estimate).'"],
['irr','📈','IRR (Equal Yearly Inflows)',[['Initial cost ₹',500000],['Yearly inflow ₹',150000],['Years',5]],"function npv(r){var s=-v[0];for(var i=1;i<=v[2];i++)s+=v[1]/Math.pow(1+r,i);return s}var lo=-0.9,hi=5;for(var k=0;k<80;k++){var mid=(lo+hi)/2;if(npv(mid)>0)lo=mid;else hi=mid}return 'IRR ≈ '+(((lo+hi)/2)*100).toFixed(1)+'% per year (equal inflows assumed).'"],
['payback','⏱️','Payback Period',[['Initial cost ₹',500000],['Yearly inflow ₹',150000]],"return v[1]>0?'Payback ≈ '+(v[0]/v[1]).toFixed(2)+' years (ignores time value of money).':'Yearly inflow must be above 0.'"],
['contrib','🧾','Contribution Margin',[['Price/unit ₹',500],['Variable cost/unit ₹',300],['Units sold',1000]],"var c=v[0]-v[1];return 'Contribution ₹'+c+'/unit ('+(v[0]?c/v[0]*100:0).toFixed(1)+'% of price) · Total '+w23inr(c*v[2])+'.'"],
['mosafety','🛡️','Margin of Safety',[['Actual sales units',1500],['Break-even units',1000]],"return v[0]>0?'Margin of safety '+(v[0]-v[1])+' units = '+((v[0]-v[1])/v[0]*100).toFixed(1)+'% of actual sales.':'Actual sales must be above 0.'"],
['curratio','🏦','Current Ratio',[['Current assets ₹',800000],['Current liabilities ₹',400000]],"return v[1]>0?'Current ratio = '+(v[0]/v[1]).toFixed(2)+' : 1 (2:1 is a common textbook benchmark, not a rule).':'Liabilities must be above 0.'"],
['quickratio','⚡','Quick Ratio (Acid Test)',[['Current assets ₹',800000],['Inventory ₹',300000],['Current liabilities ₹',400000]],"return v[2]>0?'Quick ratio = '+((v[0]-v[1])/v[2]).toFixed(2)+' : 1 (inventory excluded).':'Liabilities must be above 0.'"],
['deratio','⚖️','Debt-Equity Ratio',[['Long-term debt ₹',600000],['Shareholders funds ₹',1000000]],"return v[1]>0?'Debt-equity = '+(v[0]/v[1]).toFixed(2)+' : 1.':'Funds must be above 0.'"],
['invturn','📦','Inventory Turnover',[['Cost of goods sold ₹',2400000],['Average inventory ₹',400000]],"return v[1]>0?'Turnover = '+(v[0]/v[1]).toFixed(2)+' times/year · Stock held ≈ '+Math.round(365/(v[0]/v[1]))+' days.':'Inventory must be above 0.'"],
['roe','👑','Return on Equity (ROE)',[['Net profit after tax ₹',300000],['Shareholders funds ₹',2000000]],"return v[1]>0?'ROE = '+(v[0]/v[1]*100).toFixed(1)+'% for the period.':'Funds must be above 0.'"],
['roce','🏭','Return on Capital Employed',[['Profit before interest & tax ₹',500000],['Capital employed ₹',4000000]],"return v[1]>0?'ROCE = '+(v[0]/v[1]*100).toFixed(1)+'% for the period.':'Capital must be above 0.'"],
['workcap','🔄','Working Capital',[['Current assets ₹',800000],['Current liabilities ₹',400000]],"return 'Working capital = '+w23inr(v[0]-v[1])+(v[0]>=v[1]?' (positive).':' (negative — short-term dues exceed short-term assets).')"],
['costsheet','📋','Cost Sheet (Prime to Total)',[['Direct material ₹',200000],['Direct labour ₹',100000],['Direct expenses ₹',20000],['Factory overheads ₹',80000],['Office overheads ₹',50000]],"var prime=v[0]+v[1]+v[2],works=prime+v[3],total=works+v[4];return 'Prime cost '+w23inr(prime)+' · Works cost '+w23inr(works)+' · Total cost '+w23inr(total)+'.'"],
['wdvdepr','📉','Depreciation (Written Down Value)',[['Asset cost ₹',100000],['Rate %/yr',15],['Years',5]],"var bv=v[0]*Math.pow(1-v[1]/100,v[2]);return 'Book value after '+v[2]+' years ≈ '+w23inr(bv)+' · Total depreciation ≈ '+w23inr(v[0]-bv)+' (WDV estimate).'"],
['sinking','🐷','Sinking Fund Deposit',[['Target amount ₹',1000000],['Interest %/yr',8],['Years',10]],"var r=v[1]/100,f=r>0?v[0]*r/(Math.pow(1+r,v[2])-1):v[0]/v[2];return 'Deposit ≈ '+w23inr(f)+'/year at year-end (estimate).'"],
['annuitydue','📅','Annuity Due Value',[['Yearly deposit ₹',100000],['Interest %/yr',8],['Years',10]],"var r=v[1]/100,fv=v[0]*((Math.pow(1+r,v[2])-1)/r)*(1+r);return 'Value ≈ '+w23inr(fv)+' on deposits '+w23inr(v[0]*v[2])+' (deposits at start of each year).'"],
['ear','🎯','Effective Annual Rate',[['Nominal rate %/yr',12],['Compounding times/year',12]],"var ear=Math.pow(1+v[0]/100/v[1],v[1])-1;return 'Effective annual rate ≈ '+(ear*100).toFixed(2)+'% (compounding '+v[1]+' times/year).'"],
['capgain','🏠','Capital Gain with Indexation',[['Sale price ₹',5000000],['Purchase price ₹',2000000],['Cost inflation index ratio',1.8]],"var indexed=v[1]*v[2];return 'Indexed cost ≈ '+w23inr(indexed)+' · Indexed gain ≈ '+w23inr(v[0]-indexed)+' (enter your CII ratio; tax rules vary, take advice).'"],
['pfplit','🧑‍💼','PF Contribution Split',[['Basic + DA ₹/month',30000],['PF % of basic',12]],"var emp=v[0]*v[1]/100;return 'Employee PF ≈ '+w23inr(emp)+'/month · Employer share ≈ '+w23inr(emp)+' (part goes to EPS pension; wage ceiling rules may apply).'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 420 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w23'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w23'+s[0]+i,f[0],f[1])}).join('')+btn("w23tool('"+s[0]+"')")+out('w23'+s[0]+'O'));
}).join('')+`</div><script>function w23inr(n){return '₹'+Math.round(n).toLocaleString('en-IN')}var W23T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w23tool(id){var s=W23T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w23'+id+i).value)||0);try{document.getElementById('w23'+id+'O').textContent=new Function('v','w23inr',s[2])(v,w23inr)}catch(e){document.getElementById('w23'+id+'O').textContent='Check the numbers and try again.'}}</script>`;

/* ---- Wave 73: Games +10 interactive = 310 ---- */
const GAMES=CSS+`<h2>🆕 10 interactive games — 310 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w23gttt','❌','Tic-Tac-Toe vs CPU','<p>You are ❌. CPU blocks and wins when it can.</p><div class="w23cells" id="w23tttG" style="grid-template-columns:repeat(3,1fr)"></div>'+btn('w23tttNew()','New game')+out('w23tttO')),
card('w23gsoko','📦','Sokoban Mini','<p>Push both 📦 onto ⭐. Use the arrow buttons.</p><div class="w23cells" id="w23sokoG" style="grid-template-columns:repeat(6,1fr)"></div><div>'+btn('w23sokoMove(-1,0)','⬆')+btn('w23sokoMove(1,0)','⬇')+btn('w23sokoMove(0,-1)','⬅')+btn('w23sokoMove(0,1)','➡')+btn('w23sokoNew()','Reset')+'</div>'+out('w23sokoO')),
card('w23gslide','🧩','Sliding Puzzle 3×3','<p>Slide tiles into 1–8 order. Tap a tile next to the gap.</p><div class="w23cells" id="w23slideG" style="grid-template-columns:repeat(3,1fr)"></div>'+btn('w23slideNew()','Shuffle')+out('w23slideO')),
card('w23gpeg','🟠','Peg Solitaire Mini','<p>Jump a peg over a neighbour into an empty hole to remove it. Fewest pegs left wins.</p><div class="w23cells" id="w23pegG" style="grid-template-columns:repeat(5,1fr)"></div>'+btn('w23pegNew()','Reset')+out('w23pegO')),
card('w23gcross','✏️','Crossword Mini','<p>1. Capital of India (5) · 2. H2O is… (5) · 3. Opposite of hot (4)</p>'+num('w23cross1','Answer 1','') .replace('type="number"','type="text"')+num('w23cross2','Answer 2','').replace('type="number"','type="text"')+num('w23cross3','Answer 3','').replace('type="number"','type="text"')+btn('w23crossCheck()','Check')+out('w23crossO')),
card('w23gfrac','🍕','Fraction Match','<p>Tap a fraction, then its matching decimal.</p><div id="w23fracB"></div>'+btn('w23fracNew()','New round')+out('w23fracO')),
card('w23gangle','📐','Angle Estimator','<p>Guess the angle of the gold line (0–180°).</p><canvas id="w23angleC" width="260" height="150" style="max-width:100%;background:rgba(0,0,0,.3);border-radius:12px"></canvas>'+num('w23angleIn','Your guess °',45)+btn('w23angleNew()','New angle')+btn('w23angleCheck()','Check')+out('w23angleO')),
card('w23gpin','📍','Map Pin Drop','<p>A hidden pin is on the grid. Tap squares — hotter means closer. 6 taps.</p><div class="w23cells" id="w23pinG" style="grid-template-columns:repeat(6,1fr)"></div>'+btn('w23pinNew()','New pin')+out('w23pinO')),
card('w23gtone','🎵','Tone Sequence','<p>Listen, then repeat the tones in order.</p><div id="w23toneB"></div>'+btn('w23toneStart()','Play sequence')+out('w23toneO')),
card('w23gbonds','🔢','Number Bonds Sprint','<p>Which number makes 100? 30 seconds.</p><p id="w23bondsQ" style="font-size:30px;font-weight:900"></p><div id="w23bondsB"></div>'+btn('w23bondsStart()','Start')+out('w23bondsO'))
].join('')+`</div><script>
var w23tttB,w23tttOver;function w23tttWin(b){var L=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];for(var i=0;i<L.length;i++){var a=L[i];if(b[a[0]]&&b[a[0]]===b[a[1]]&&b[a[1]]===b[a[2]])return b[a[0]]}return b.every(function(x){return x})?'draw':null}
function w23tttDraw(){var g=document.getElementById('w23tttG');g.innerHTML=w23tttB.map(function(c,i){return '<button class="w23cell" data-i="'+i+'">'+(c||'·')+'</button>'}).join('');g.querySelectorAll('button').forEach(function(b){b.onclick=function(){w23tttPlay(+b.dataset.i)}})}
function w23tttNew(){w23tttB=['','','','','','','','',''];w23tttOver=false;document.getElementById('w23tttO').textContent='Your move ❌';w23tttDraw()}
function w23tttPlay(i){if(w23tttOver||w23tttB[i])return;w23tttB[i]='❌';var w=w23tttWin(w23tttB);if(w){w23tttOver=true;w23tttDraw();document.getElementById('w23tttO').textContent=w==='draw'?'🤝 Draw!':'🎉 You win!';return}
var move=-1;['⭕','❌'].forEach(function(p){if(move>=0)return;for(var j=0;j<9;j++){if(!w23tttB[j]){w23tttB[j]=p;if(w23tttWin(w23tttB)===p)move=j;w23tttB[j]='';if(move>=0)break}}});
if(move<0){var free=w23tttB.map(function(c,j){return c?-1:j}).filter(function(j){return j>=0});move=free[Math.floor(Math.random()*free.length)]}
w23tttB[move]='⭕';w=w23tttWin(w23tttB);w23tttDraw();if(w){w23tttOver=true;document.getElementById('w23tttO').textContent=w==='draw'?'🤝 Draw!':'🤖 CPU wins — try again!'}else document.getElementById('w23tttO').textContent='Your move ❌'}
w23tttNew();
var w23soko,w23sokoP;function w23sokoNew(){w23soko=['######','#....#','#.B*.#','#..B.#','#.*..#','######'].map(function(r){return r.split('')});w23sokoP=[1,1];w23soko[1][1]='P';document.getElementById('w23sokoO').textContent='Push boxes onto ⭐';w23sokoDraw()}
function w23sokoDraw(){document.getElementById('w23sokoG').innerHTML=w23soko.flat().map(function(c){return '<button class="w23cell" disabled>'+({ '#':'🧱','.':'·','B':'📦','*':'⭐','P':'🧍','X':'✅'}[c]||c)+'</button>'}).join('')}
function w23sokoMove(dr,dc){var r=w23sokoP[0],c=w23sokoP[1],nr=r+dr,nc=c+dc,t=w23soko[nr]&&w23soko[nr][nc];if(!t||t==='#')return;
if(t==='B'||t==='X'){var br=nr+dr,bc=nc+dc,bt=w23soko[br]&&w23soko[br][bc];if(!bt||bt==='#'||bt==='B'||bt==='X')return;w23soko[br][bc]=(bt==='*')?'X':'B';w23soko[nr][nc]='.'}
w23soko[r][c]='.';w23soko[nr][nc]='P';w23sokoP=[nr,nc];w23sokoDraw();
var left=w23soko.flat().filter(function(x){return x==='B'}).length;document.getElementById('w23sokoO').textContent=left===0?'🎉 Solved! Both boxes home.':left+' box(es) still to place.'}
w23sokoNew();
var w23slide,w23slideMoves;function w23slideNew(){w23slide=[1,2,3,4,5,6,7,8,0];for(var k=0;k<80;k++){var z=w23slide.indexOf(0),opts=[z-3,z+3,z-1,z+1].filter(function(j){return j>=0&&j<9&&Math.abs((j%3)-(z%3))+Math.abs(Math.floor(j/3)-Math.floor(z/3))===1});var j=opts[Math.floor(Math.random()*opts.length)];w23slide[z]=w23slide[j];w23slide[j]=0}w23slideMoves=0;document.getElementById('w23slideO').textContent='Moves: 0';w23slideDraw()}
function w23slideDraw(){var g=document.getElementById('w23slideG');g.innerHTML=w23slide.map(function(c,i){return '<button class="w23cell'+(c===i+1?' done':'')+'" data-i="'+i+'">'+(c||'·')+'</button>'}).join('');g.querySelectorAll('button').forEach(function(b){b.onclick=function(){var i=+b.dataset.i,z=w23slide.indexOf(0);if(Math.abs((i%3)-(z%3))+Math.abs(Math.floor(i/3)-Math.floor(z/3))===1){w23slide[z]=w23slide[i];w23slide[i]=0;w23slideMoves++;w23slideDraw();document.getElementById('w23slideO').textContent=w23slide.join('')==='123456780'?'🎉 Solved in '+w23slideMoves+' moves!':'Moves: '+w23slideMoves}}})}
w23slideNew();
var w23peg,w23pegSel;function w23pegNew(){w23peg=[];for(var r=0;r<5;r++)for(var c=0;c<5;c++)w23peg.push((r===0||r===4)&&(c===0||c===4)?-1:1);w23peg[12]=0;w23pegSel=-1;document.getElementById('w23pegO').textContent='Tap a peg, then the hole beyond its neighbour.';w23pegDraw()}
function w23pegDraw(){var g=document.getElementById('w23pegG');g.innerHTML=w23peg.map(function(c,i){return '<button class="w23cell'+(i===w23pegSel?' lit':'')+'" data-i="'+i+'">'+(c<0?'':c?'🟠':'·')+'</button>'}).join('');g.querySelectorAll('button').forEach(function(b){b.onclick=function(){w23pegTap(+b.dataset.i)}})}
function w23pegTap(i){if(w23peg[i]===1){w23pegSel=i;w23pegDraw();return}if(w23peg[i]!==0||w23pegSel<0)return;var sr=Math.floor(w23pegSel/5),sc=w23pegSel%5,r=Math.floor(i/5),c=i%5;
if((Math.abs(r-sr)===2&&c===sc)||(Math.abs(c-sc)===2&&r===sr)){var mid=((sr+r)/2)*5+(sc+c)/2;if(w23peg[mid]===1){w23peg[mid]=0;w23peg[w23pegSel]=0;w23peg[i]=1;w23pegSel=-1;w23pegDraw();var left=w23peg.filter(function(x){return x===1}).length;document.getElementById('w23pegO').textContent=left===1?'🏆 One peg left — perfect!':left+' pegs left.'}}}
w23pegNew();
function w23crossCheck(){var a=[document.getElementById('w23cross1').value,document.getElementById('w23cross2').value,document.getElementById('w23cross3').value].map(function(x){return x.trim().toLowerCase()});var ans=['delhi','water','cold'],s=0;a.forEach(function(x,i){if(x===ans[i])s++});document.getElementById('w23crossO').textContent='Score '+s+'/3'+(s===3?' 🎉':' — hint: a capital, a drink, a feeling.')}
var w23fracSel,w23fracDone;function w23fracNew(){var pairs=[['1/2','0.5'],['1/4','0.25'],['3/4','0.75'],['1/5','0.2'],['2/5','0.4'],['1/10','0.1']];var cards=[];pairs.forEach(function(p,i){cards.push([p[0],i]);cards.push([p[1],i])});cards.sort(function(){return Math.random()-0.5});w23fracSel=null;w23fracDone=0;var b=document.getElementById('w23fracB');b.innerHTML=cards.map(function(c){return '<button class="u-btn" data-k="'+c[1]+'">'+c[0]+'</button>'}).join('');document.getElementById('w23fracO').textContent='Matched 0/6';
b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){if(btn.disabled)return;if(!w23fracSel){w23fracSel=btn;btn.style.outline='3px solid #7ef0c9';return}if(w23fracSel===btn)return;
if(w23fracSel.dataset.k===btn.dataset.k){w23fracSel.disabled=true;btn.disabled=true;w23fracDone++;document.getElementById('w23fracO').textContent=w23fracDone===6?'🎉 All matched!':'Matched '+w23fracDone+'/6'}else document.getElementById('w23fracO').textContent='❌ Not a pair — try again.';w23fracSel.style.outline='';w23fracSel=null}})}
w23fracNew();
var w23angle;function w23angleNew(){w23angle=15+Math.floor(Math.random()*151);var cv=document.getElementById('w23angleC'),x=cv.getContext('2d');x.clearRect(0,0,260,150);x.strokeStyle='#fff';x.lineWidth=3;x.beginPath();x.moveTo(30,130);x.lineTo(230,130);x.stroke();var rad=w23angle*Math.PI/180;x.strokeStyle='#F0C419';x.beginPath();x.moveTo(30,130);x.lineTo(30+180*Math.cos(rad),130-180*Math.sin(rad));x.stroke();document.getElementById('w23angleO').textContent='Guess the gold angle.'}
function w23angleCheck(){var g=parseFloat(document.getElementById('w23angleIn').value)||0,d=Math.abs(g-w23angle);document.getElementById('w23angleO').textContent='Actual '+w23angle+'° — you were '+Math.round(d)+'° away '+(d<=5?'🎯 Sharp eye!':d<=15?'👍 Close!':'💪 Keep practising.')}
w23angleNew();
var w23pin,w23pinTaps;function w23pinNew(){w23pin=Math.floor(Math.random()*36);w23pinTaps=6;var g=document.getElementById('w23pinG');g.innerHTML=Array.from({length:36},function(_,i){return '<button class="w23cell" data-i="'+i+'">·</button>'}).join('');document.getElementById('w23pinO').textContent='6 taps left.';g.querySelectorAll('button').forEach(function(b){b.onclick=function(){if(w23pinTaps<=0||b.disabled)return;b.disabled=true;w23pinTaps--;var i=+b.dataset.i,d=Math.abs(Math.floor(i/6)-Math.floor(w23pin/6))+Math.abs(i%6-w23pin%6);
if(d===0){b.textContent='📍';document.getElementById('w23pinO').textContent='🎉 Found it with '+w23pinTaps+' taps to spare!';w23pinTaps=0}
else{b.textContent=d<=2?'🔥':d<=4?'🌡️':'❄️';document.getElementById('w23pinO').textContent=(d<=2?'Hot! ':d<=4?'Warm. ':'Cold. ')+w23pinTaps+' taps left.'+(w23pinTaps===0?' The pin was row '+(Math.floor(w23pin/6)+1)+', column '+(w23pin%6+1)+'.':'')}}})}
w23pinNew();
var w23toneSeq,w23tonePos,w23toneCtx;function w23tonePlay(i){try{w23toneCtx=w23toneCtx||new (window.AudioContext||window.webkitAudioContext)();var o=w23toneCtx.createOscillator(),g=w23toneCtx.createGain();o.frequency.value=[262,330,392,523][i];o.connect(g);g.connect(w23toneCtx.destination);g.gain.value=0.15;o.start();o.stop(w23toneCtx.currentTime+0.35)}catch(e){}}
(function(){var b=document.getElementById('w23toneB');b.innerHTML=['🔴 Do','🟡 Mi','🟢 Sol','🔵 Do′'].map(function(t,i){return '<button class="u-btn" data-i="'+i+'">'+t+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var i=+btn.dataset.i;w23tonePlay(i);if(!w23toneSeq)return;if(i===w23toneSeq[w23tonePos]){w23tonePos++;document.getElementById('w23toneO').textContent=w23tonePos>=w23toneSeq.length?'🎉 Perfect repeat! Press Play for a longer one.':'✅ '+w23tonePos+'/'+w23toneSeq.length;if(w23tonePos>=w23toneSeq.length)w23toneSeq=null}else{document.getElementById('w23toneO').textContent='❌ Wrong tone — press Play to hear it again.';w23toneSeq=null}}})})();
function w23toneStart(){var len=w23toneSeq?4:4;w23toneSeq=Array.from({length:len},function(){return Math.floor(Math.random()*4)});w23tonePos=0;document.getElementById('w23toneO').textContent='🎧 Listen…';w23toneSeq.forEach(function(n,i){setTimeout(function(){w23tonePlay(n)},i*450)});setTimeout(function(){document.getElementById('w23toneO').textContent='Now repeat it!'},len*450)}
var w23bondsScore,w23bondsEnd,w23bondsAns;function w23bondsQ(){var n=5+Math.floor(Math.random()*90);w23bondsAns=100-n;document.getElementById('w23bondsQ').textContent=n+' + ? = 100';var opts=[w23bondsAns,w23bondsAns+10,w23bondsAns-10,w23bondsAns+1].sort(function(){return Math.random()-0.5});var b=document.getElementById('w23bondsB');b.innerHTML=opts.map(function(o){return '<button class="u-btn" data-v="'+o+'">'+o+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){if(Date.now()>w23bondsEnd)return;if(+btn.dataset.v===w23bondsAns)w23bondsScore++;document.getElementById('w23bondsO').textContent='Score '+w23bondsScore;w23bondsQ()}})}
function w23bondsStart(){w23bondsScore=0;w23bondsEnd=Date.now()+30000;document.getElementById('w23bondsO').textContent='Score 0 — go!';w23bondsQ();setTimeout(function(){document.getElementById('w23bondsQ').textContent='⏰ Time!';document.getElementById('w23bondsB').innerHTML='';document.getElementById('w23bondsO').textContent='🏁 Final score '+w23bondsScore},30000)}
</script>`;

/* ---- Wave 74: Communities +10 = 54 ---- */
const NEW_COMMUNITIES=[
['board-exams','Board Exams','🎓','Board Exams','Revision plans, sample-paper talk and calm exam-week support for Class 10 and 12 students.','Timetables, last-week strategy, answer-writing tips and motivation. No leaked papers, no cheating help.'],
['commerce-students','Commerce Students','📒','Commerce Students','Accountancy, Business Studies and Economics students helping each other with concepts.','Journal entries, ratio analysis, statistics doubts and Class 11–12 study plans.'],
['english-speaking','English Speaking Practice','🗣️','English Speaking','Practise spoken English with friendly partners — mistakes welcome, judgement not.','Daily topics, pronunciation tips, vocabulary and confidence building.'],
['video-editing','Video Editing','🎬','Video Editing','Cuts, captions, colour and pacing — editors sharing workflows and feedback.','Reels and shorts editing, free tools, export settings and portfolio reviews.'],
['ui-ux-design','UI / UX Design','🎨','UI UX Design','Interfaces, wireframes and user research talk for designers at every level.','Portfolio feedback, design systems, Figma tips and case-study breakdowns.'],
['ai-tools','AI Tools','🤖','AI Tools','Honest talk about AI apps and models — what works, what is hype, what is free.','Tool reviews, prompt ideas and on-device AI. No fake income claims or spam.'],
['freelancing','Freelancing','💼','Freelancing','Finding clients, pricing work and avoiding scams — freelancers sharing real experience.','Proposals, contracts, payment safety and skill growth. No job spam or MLM.'],
['agriculture','Agriculture & Farming','🌾','Agriculture','Crops, soil, weather and mandi talk for farmers and agriculture students.','Season planning, seed choices, irrigation and scheme information. Verify advice locally.'],
['mental-wellness','Mental Wellness','🌿','Mental Wellness','Supportive, judgement-free conversation about stress, habits and everyday wellbeing.','Sleep, routines, journaling and coping ideas. Not medical advice — for crisis help contact local emergency services.'],
['government-exams','Government Exams','🏛️','Government Exams','SSC, banking, railways and state exam preparation with fellow aspirants.','Syllabus plans, mock-test analysis and current-affairs revision. No leaked papers.']
];

/* ---- Wave 71: dedup renames (exact duplicate titles found in audit) ---- */
const RENAMES=[
['w13sdt','Speed, Distance, Time (Find Any One)'],
['w14trip','Trip Fuel Cost (Mileage Based)'],
['w21cgpa','CGPA to Percentage (CBSE ×9.5)'],
['w13heron','Triangle Area (Heron, 3 Sides)'],
['w22concrete','Concrete Volume (Slab & Footing)'],
['w22inverter','Inverter Backup (Battery Ah)'],
['w20waterneed','Daily Water Guide (By Weight)'],
['w22waterdrink','Daily Water Guide (By Activity)'],
['w22pacecalc','Running Pace & Finish Time (Race Planner)']
];
const GAME_RENAMES=[
['w22gmole','Whack-a-Mole (30s Sprint)'],
['w14gnetterms','Internet Terms Quiz (Web Basics)']
];
function renameCards(html,list){
  let outHtml=html;
  list.forEach(function(r){
    const re=new RegExp('(<div class="u-card" id="'+r[0]+'"><h3>)([^<]+)(</h3>)');
    outHtml=outHtml.replace(re,function(m,a,b,c){
      const icon=b.replace(/\s*[A-Za-z].*$/,'').trim();
      return a+(icon?icon+' ':'')+r[1]+c;
    });
  });
  return outHtml;
}

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('420 total')){
    t.extra=renameCards(t.extra||'',RENAMES)+TOOLS;
    t.title='Free Online Tools — 420 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 420 free everyday tools';
    t.desc='420 free on-device tools with instant search filter: lumpsum, NPV, IRR, payback, contribution margin, current and quick ratios, ROE, ROCE, cost sheet, WDV depreciation, sinking fund and capital gains. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('310 total')){
    g.extra=renameCards(g.extra||'',GAME_RENAMES)+GAMES;
    g.title='Free Browser Games — 310 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 310 free playable games';
    g.desc='310 free browser games with instant search filter: tic-tac-toe vs CPU, Sokoban, sliding puzzle, peg solitaire, crossword mini, fraction match, angle estimator, map pin drop, tone sequence and number bonds. No download, no login, no gambling.';
  }
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('board-exams')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 54 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 54 free interest communities: cricket, gaming, music, anime, board exams, commerce students, English speaking, video editing, AI tools, freelancing and more. Anonymous rooms, no login. Adults 18+.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/300 games/g,'310 games').replace(/400 on-device tools/g,'420 on-device tools').replace(/400 everyday tools/g,'420 everyday tools').replace(/400 free tools/g,'420 free tools');
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w23'))s.extra=(s.extra||'')+`<script>/*zx-search-w23*/try{IDX.push({t:'Tools — 420 free tools',u:'/tools/'},{t:'Games — 310 playable games',u:'/games/'},{t:'Communities — 54 interest communities',u:'/communities/'},{t:'NPV calculator',u:'/tools/#w23npv'},{t:'IRR calculator',u:'/tools/#w23irr'},{t:'Current ratio calculator',u:'/tools/#w23curratio'},{t:'Tic-Tac-Toe vs CPU',u:'/games/#w23gttt'},{t:'Sokoban Mini game',u:'/games/#w23gsoko'},{t:'Sliding Puzzle game',u:'/games/#w23gslide'});${NEW_COMMUNITIES.map(function(c){return "IDX.push({t:"+JSON.stringify(c[1]+' community')+",u:'/communities/"+c[0]+"/'});"}).join('')}if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
