'use strict';
/* Infinity 2.0 Waves 83-86 (STAGING): Tools+20 (=480), Games+10 interactive (=340), Learn+10, final audit. On-device, estimates labelled, points only, no gambling. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}.w25cells{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.w25cell{min-height:48px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:inherit;font-weight:800;cursor:pointer;font-size:20px}.w25cell.lit{background:#F0C419;color:#14121D}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B'),o=document.getElementById('${prefix}'+g[0]+'O');if(i>=g[3].length){q.textContent='🏁 Score '+score+'/'+g[3].length;b.innerHTML='<button class="u-btn">Play again</button>';b.querySelector('button').onclick=function(){i=0;score=0;show()};o.textContent='';return}var item=g[3][i];q.textContent=(i+1)+'. '+item[0];b.innerHTML=item[1].map(function(c,j){return '<button class="u-btn" data-j="'+j+'">'+c+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var ok=+btn.dataset.j===item[2];if(ok)score++;o.textContent=ok?'✅ Correct!':'❌ Answer: '+item[1][item[2]];i++;setTimeout(show,650)}})}show()})})();</script>`}

/* ---- Wave 83: Tools +20 = 480 (HR, sales & operations metrics, titles unique) ---- */
const TOOL_SPECS=[
['offeraccept','🤝','Offer Acceptance Rate',[['Offers made',120],['Offers accepted',84]],"return v[0]>0?'Acceptance rate = '+(v[1]/v[0]*100).toFixed(1)+'%.':'Offers made must be above 0.'"],
['timetofill','⏳','Time to Fill a Vacancy',[['Days from opening to joining',46],['Number of hires',2]],"return v[1]>0?'Average time to fill = '+(v[0]/v[1]).toFixed(1)+' days per hire.':'Hires must be above 0.'"],
['costperhire','🧑‍💼','Cost Per Hire',[['Total hiring cost ₹',450000],['Number of hires',15]],"return v[1]>0?'Cost per hire = ₹'+Math.round(v[0]/v[1]).toLocaleString('en-IN')+'.':'Hires must be above 0.'"],
['attrition','🚪','Employee Attrition Rate',[['Employees who left',18],['Average employees',240]],"return v[1]>0?'Attrition = '+(v[0]/v[1]*100).toFixed(1)+'% in this period.':'Average employees must be above 0.'"],
['overtimepct','🕐','Overtime Share of Hours',[['Overtime hours',320],['Total hours worked',6400]],"return v[1]>0?'Overtime is '+(v[0]/v[1]*100).toFixed(1)+'% of all hours.':'Total hours must be above 0.'"],
['traininghrs','🎓','Training Hours Per Employee',[['Total training hours',1800],['Employees',150]],"return v[1]>0?'Average = '+(v[0]/v[1]).toFixed(1)+' training hours per employee.':'Employees must be above 0.'"],
['salesquota','🏆','Sales Quota Attainment',[['Sales achieved ₹',860000],['Quota target ₹',1000000]],"return v[1]>0?'Attainment = '+(v[0]/v[1]*100).toFixed(1)+'% of quota'+(v[0]>=v[1]?' 🎉 target met!':' — ₹'+(v[1]-v[0]).toLocaleString('en-IN')+' to go.'): 'Quota must be above 0.'"],
['winrate','🥇','Deal Win Rate',[['Deals won',27],['Deals closed (won + lost)',80]],"return v[1]>0?'Win rate = '+(v[0]/v[1]*100).toFixed(1)+'%.':'Closed deals must be above 0.'"],
['pipelinecov','🔭','Pipeline Coverage Ratio',[['Open pipeline value ₹',4500000],['Remaining target ₹',1500000]],"return v[1]>0?'Coverage = '+(v[0]/v[1]).toFixed(2)+'× the remaining target.':'Target must be above 0.'"],
['discountdepth','🏷️','Average Discount Depth',[['List price total ₹',200000],['Actual billed ₹',164000]],"return v[0]>0?'Average discount = '+((v[0]-v[1])/v[0]*100).toFixed(1)+'% off list price.':'List price must be above 0.'"],
['returnrate','↩️','Product Return Rate',[['Units returned',340],['Units sold',8500]],"return v[1]>0?'Return rate = '+(v[0]/v[1]*100).toFixed(2)+'% of units sold.':'Units sold must be above 0.'"],
['defectrate','🔍','Defect Rate (DPMO-style)',[['Defective units',45],['Units inspected',15000]],"return v[1]>0?'Defect rate = '+(v[0]/v[1]*100).toFixed(3)+'% ('+Math.round(v[0]/v[1]*1000000).toLocaleString('en-IN')+' per million).':'Inspected units must be above 0.'"],
['ontimedelivery','🚚','On-Time Delivery Rate',[['Deliveries on time',940],['Total deliveries',1000]],"return v[1]>0?'On-time = '+(v[0]/v[1]*100).toFixed(1)+'% of deliveries.':'Total deliveries must be above 0.'"],
['firstresponse','⚡','Support First Response Average',[['Total first-response minutes',3750],['Tickets answered',250]],"return v[1]>0?'Average first response = '+(v[0]/v[1]).toFixed(1)+' minutes.':'Tickets must be above 0.'"],
['resolutionrate','✅','Ticket Resolution Rate',[['Tickets resolved',1180],['Tickets received',1250]],"return v[1]>0?'Resolved = '+(v[0]/v[1]*100).toFixed(1)+'% of tickets received.':'Tickets received must be above 0.'"],
['csat','😊','Customer Satisfaction Score (CSAT)',[['Positive ratings',860],['Total ratings',1000]],"return v[1]>0?'CSAT = '+(v[0]/v[1]*100).toFixed(1)+'% positive.':'Total ratings must be above 0.'"],
['repeatrate','🔁','Repeat Purchase Rate',[['Customers who bought again',420],['Total customers',1400]],"return v[1]>0?'Repeat rate = '+(v[0]/v[1]*100).toFixed(1)+'% of customers.':'Total customers must be above 0.'"],
['emailopen','📧','Email Open Rate',[['Emails opened',3200],['Emails delivered',20000]],"return v[1]>0?'Open rate = '+(v[0]/v[1]*100).toFixed(1)+'% of delivered emails.':'Delivered emails must be above 0.'"],
['unsubrate','🚫','Email Unsubscribe Rate',[['Unsubscribes',60],['Emails delivered',20000]],"return v[1]>0?'Unsubscribe rate = '+(v[0]/v[1]*100).toFixed(2)+'% — lower is better.':'Delivered emails must be above 0.'"],
['stockout','📦','Stock-Out Days Share',[['Days out of stock',9],['Total days in period',90]],"return v[1]>0?'Out of stock '+(v[0]/v[1]*100).toFixed(1)+'% of the period ('+v[0]+' of '+v[1]+' days).':'Total days must be above 0.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 480 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w26'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w26'+s[0]+i,f[0],f[1])}).join('')+btn("w26tool('"+s[0]+"')")+out('w26'+s[0]+'O'));
}).join('')+`</div><script>var W26T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w26tool(id){var s=W26T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w26'+id+i).value)||0);try{document.getElementById('w26'+id+'O').textContent=new Function('v',s[2])(v)}catch(e){document.getElementById('w26'+id+'O').textContent='Check the numbers and try again.'}}</script>`;

/* ---- Wave 84: Games +10 interactive = 340 ---- */
const GAMES=CSS+`<style>.w26cells{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.w26cell{min-height:48px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:inherit;font-weight:800;cursor:pointer;font-size:20px}</style><h2>🆕 10 interactive games — 340 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w26godd','🔢','Odd One Out Numbers',`<p>Tap the one number that is different — 10 rounds.</p><div class="w26cells" id="w26oddG"></div>`+btn('w26odd()','▶ Start')+out('w26oddO')),
card('w26gcount','👀','Count the Dots',`<p id="w26dotQ">How many 🔵 dots are there?</p><p id="w26dotG" style="font-size:22px;line-height:1.4"></p><input id="w26dotI" type="number" inputmode="numeric" aria-label="Dot count" placeholder="Your count">`+btn('w26dotNew()','▶ New')+btn('w26dotCheck()','Check')+out('w26dotO')),
card('w26gword','🔤','Missing Letter Word',`<p id="w26wordQ">Which letter completes the word?</p><div id="w26wordB"></div>`+btn('w26word()','▶ Start')+out('w26wordO')),
card('w26gclock','🕒','Clock Reading Sprint',`<p id="w26clockQ">What time does the clock show?</p><div id="w26clockB"></div>`+btn('w26clock()','▶ Start')+out('w26clockO')),
card('w26gshape','🔷','Shape Sides Quiz',`<p id="w26shapeQ">How many sides does the shape have?</p><div id="w26shapeB"></div>`+btn('w26shape()','▶ Start')+out('w26shapeO')),
card('w26gmirror','🪞','Mirror Number',`<p id="w26mirQ">Type the number reversed (mirror image).</p><input id="w26mirI" type="number" inputmode="numeric" aria-label="Reversed number" placeholder="Reversed number">`+btn('w26mirNew()','▶ New')+btn('w26mirCheck()','Check')+out('w26mirO')),
card('w26gseries','➗','Next in Series',`<p id="w26serQ">What number comes next?</p><div id="w26serB"></div>`+btn('w26ser()','▶ Start')+out('w26serO')),
card('w26gemoji','😀','Emoji Mood Match',`<p id="w26emoQ">Tap the emoji that matches the word.</p><div id="w26emoB"></div>`+btn('w26emo()','▶ Start')+out('w26emoO')),
card('w26ghigh','⬆️','Higher Card Duel vs CPU',`<p>Pick Higher or Lower than your card — 10 rounds vs CPU score.</p><p id="w26highQ"></p>`+btn('w26highGuess(1)','⬆️ Higher')+btn('w26highGuess(0)','⬇️ Lower')+btn('w26highNew()','▶ Start')+out('w26highO')),
card('w26gtapnum','🎯','Tap in Order 20–1',`<p>Tap numbers from 20 down to 1 as fast as you can.</p><div class="w26cells" id="w26tapG"></div>`+btn('w26tap()','▶ Start')+out('w26tapO'))
].join('')+`</div><script>
function w26o(id,t){document.getElementById(id).textContent=t}
var w26oddN=0,w26oddT=0;
function w26odd(){w26oddN=0;w26oddT=Date.now();w26oddNext()}
function w26oddNext(){var g=document.getElementById('w26oddG');if(w26oddN>=10){g.innerHTML='';w26o('w26oddO','🏁 10 rounds in '+((Date.now()-w26oddT)/1000).toFixed(1)+'s');return}var base=2+Math.floor(Math.random()*8),pos=Math.floor(Math.random()*16);g.innerHTML='';for(var i=0;i<16;i++){(function(i){var b=document.createElement('button');b.className='w26cell';b.textContent=i===pos?base+1:base;b.onclick=function(){if(i===pos){w26oddN++;w26o('w26oddO','✅ Round '+(w26oddN+1)+' of 10');w26oddNext()}else w26o('w26oddO','❌ That one matches — find the different number.')};g.appendChild(b)})(i)}}
var w26dotN=0;
function w26dotNew(){w26dotN=5+Math.floor(Math.random()*26);var s='';for(var i=0;i<w26dotN;i++)s+='🔵 ';document.getElementById('w26dotG').textContent=s;document.getElementById('w26dotI').value='';w26o('w26dotO','Count carefully 👀')}
function w26dotCheck(){var v=parseInt(document.getElementById('w26dotI').value,10);w26o('w26dotO',v===w26dotN?'🎉 Correct — '+w26dotN+' dots!':'❌ There were '+w26dotN+' dots.')}
var W26WORDS=[['AP_LE','P'],['SCH_OL','O'],['BO_K','O'],['WAT_R','E'],['HAP_Y','P'],['GAR_EN','D'],['MUS_C','I'],['RIV_R','E'],['TIG_R','E'],['LE_ON','M']];var w26wordS=0,w26wordA='';
function w26word(){var w=W26WORDS[Math.floor(Math.random()*W26WORDS.length)];w26wordA=w[1];document.getElementById('w26wordQ').textContent='Complete: '+w[0];var opts=[w[1]];while(opts.length<4){var c='ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random()*26)];if(opts.indexOf(c)<0)opts.push(c)}opts.sort(function(){return Math.random()-.5});var b=document.getElementById('w26wordB');b.innerHTML='';opts.forEach(function(c){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=c;btn.onclick=function(){if(c===w26wordA){w26wordS++;w26o('w26wordO','✅ Correct! Score '+w26wordS)}else w26o('w26wordO','❌ It was '+w26wordA);w26word()};b.appendChild(btn)})}
var w26clockS=0,w26clockA='';
function w26clock(){var h=1+Math.floor(Math.random()*12),m=[0,15,30,45][Math.floor(Math.random()*4)];w26clockA=h+':'+(m===0?'00':m);var faces=['🕐','🕑','🕒','🕓','🕔','🕕','🕖','🕗','🕘','🕙','🕚','🕛'];document.getElementById('w26clockQ').textContent=faces[h-1]+' The hour hand is on '+h+', minute hand on '+(m/5||12)+' — what time?';var opts=[w26clockA];while(opts.length<4){var o=(1+Math.floor(Math.random()*12))+':'+['00','15','30','45'][Math.floor(Math.random()*4)];if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(){return Math.random()-.5});var b=document.getElementById('w26clockB');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){if(o===w26clockA){w26clockS++;w26o('w26clockO','✅ Correct! Score '+w26clockS)}else w26o('w26clockO','❌ It was '+w26clockA);w26clock()};b.appendChild(btn)})}
var W26SHAPES=[['Triangle',3],['Square',4],['Pentagon',5],['Hexagon',6],['Heptagon',7],['Octagon',8],['Nonagon',9],['Decagon',10]];var w26shapeS=0,w26shapeA=0;
function w26shape(){var s=W26SHAPES[Math.floor(Math.random()*W26SHAPES.length)];w26shapeA=s[1];document.getElementById('w26shapeQ').textContent='How many sides does a '+s[0]+' have?';var opts=[s[1]];while(opts.length<4){var o=3+Math.floor(Math.random()*9);if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(a,b){return a-b});var b=document.getElementById('w26shapeB');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){if(o===w26shapeA){w26shapeS++;w26o('w26shapeO','✅ Correct! Score '+w26shapeS)}else w26o('w26shapeO','❌ It has '+w26shapeA+' sides');w26shape()};b.appendChild(btn)})}
var w26mirN=0;
function w26mirNew(){w26mirN=100+Math.floor(Math.random()*900);document.getElementById('w26mirQ').textContent='Reverse this number: '+w26mirN;document.getElementById('w26mirI').value='';w26o('w26mirO','')}
function w26mirCheck(){var rev=String(w26mirN).split('').reverse().join('');w26o('w26mirO',document.getElementById('w26mirI').value===rev?'🎉 Correct — '+rev+'!':'❌ Mirror is '+rev)}
var w26serS=0,w26serA=0;
function w26ser(){var a=1+Math.floor(Math.random()*9),d=2+Math.floor(Math.random()*8),seq=[a,a+d,a+2*d,a+3*d];w26serA=a+4*d;document.getElementById('w26serQ').textContent='Next: '+seq.join(', ')+', ?';var opts=[w26serA,w26serA+d,w26serA-d,w26serA+1].sort(function(){return Math.random()-.5});var b=document.getElementById('w26serB');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){if(o===w26serA){w26serS++;w26o('w26serO','✅ Correct! Score '+w26serS)}else w26o('w26serO','❌ Next was '+w26serA);w26ser()};b.appendChild(btn)})}
var W26EMO=[['Happy','😀'],['Sad','😢'],['Angry','😠'],['Sleepy','😴'],['Surprised','😲'],['Cool','😎'],['Thinking','🤔'],['Laughing','😂']];var w26emoS=0,w26emoA='';
function w26emo(){var e=W26EMO[Math.floor(Math.random()*W26EMO.length)];w26emoA=e[1];document.getElementById('w26emoQ').textContent='Tap the emoji for: '+e[0];var opts=[e[1]];while(opts.length<4){var o=W26EMO[Math.floor(Math.random()*W26EMO.length)][1];if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(){return Math.random()-.5});var b=document.getElementById('w26emoB');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.style.fontSize='24px';btn.textContent=o;btn.onclick=function(){if(o===w26emoA){w26emoS++;w26o('w26emoO','✅ Correct! Score '+w26emoS)}else w26o('w26emoO','❌ That was a different mood');w26emo()};b.appendChild(btn)})}
var w26high={card:0,round:0,score:0};
function w26highNew(){w26high.round=0;w26high.score=0;w26highNext()}
function w26highNext(){if(w26high.round>=10){document.getElementById('w26highQ').textContent='';w26o('w26highO','🏁 You scored '+w26high.score+'/10');return}w26high.card=2+Math.floor(Math.random()*12);document.getElementById('w26highQ').textContent='🃏 Your card: '+w26high.card+' — next card higher or lower? (Round '+(w26high.round+1)+'/10)';}
function w26highGuess(higher){if(!w26high.card){w26o('w26highO','Press Start first.');return}var next=2+Math.floor(Math.random()*12);var ok=higher?next>w26high.card:next<w26high.card;if(next===w26high.card)w26o('w26highO','🤝 Same card '+next+' — no point.');else if(ok){w26high.score++;w26o('w26highO','✅ Next was '+next+'. Score '+w26high.score)}else w26o('w26highO','❌ Next was '+next+'. Score '+w26high.score);w26high.round++;w26highNext()}
var w26tapNext=20,w26tapT=0;
function w26tap(){w26tapNext=20;w26tapT=Date.now();var nums=[];for(var i=1;i<=20;i++)nums.push(i);nums.sort(function(){return Math.random()-.5});var g=document.getElementById('w26tapG');g.innerHTML='';nums.forEach(function(n){var b=document.createElement('button');b.className='w26cell';b.textContent=n;b.onclick=function(){if(n===w26tapNext){b.disabled=true;b.style.opacity=.3;w26tapNext--;if(w26tapNext===0)w26o('w26tapO','🏁 Done in '+((Date.now()-w26tapT)/1000).toFixed(1)+'s');else w26o('w26tapO','Now tap '+w26tapNext)}else w26o('w26tapO','❌ Tap '+w26tapNext+' next')};g.appendChild(b)});w26o('w26tapO','Tap 20 first!')}
</script>`;

/* ---- Wave 85: Learn +10 ---- */
const LEARN_LIST=[
["consignment","📦","Accountancy: Consignment Basics",[["Consignor is the person who…? ",["Sends goods","Receives goods","Buys goods"],0],["Consignee sells goods on behalf of…? ",["Consignor","Bank","Government"],0],["Commission is paid to…? ",["Consignor","Consignee","Customer"],1]]],
["ratios2","📊","Accountancy: Ratio Analysis",[["Current ratio compares current assets with…? ",["Current liabilities","Sales","Capital"],0],["Ideal current ratio is generally…? ",["1:1","2:1","5:1"],1],["Debt-equity ratio shows…? ",["Long-term solvency","Liquidity only","Profit"],0]]],
["indexnumbers","📈","Statistics: Index Numbers (CPI & Base Year)",[["Index numbers measure change in…? ",["Prices/quantities over time","Only profit","Population"],0],["Base year index is taken as…? ",["0","100","1000"],1],["Consumer Price Index relates to…? ",["Cost of living","Exports","Share prices"],0]]],
["elasticity","🎚️","Economics: Price Elasticity",[["Elasticity measures responsiveness of…? ",["Demand to price change","Supply only","Income only"],0],["If demand is perfectly inelastic, elasticity is…? ",["Infinite","Zero","One"],1],["Necessities usually have…? ",["Elastic demand","Inelastic demand","No demand"],1]]],
["electricity","⚡","Physics: Electricity Basics",[["Unit of electric current is…? ",["Volt","Ampere","Ohm"],1],["Ohm's law is…? ",["V = IR","P = VI only","F = ma"],0],["Resistance is measured in…? ",["Watt","Ohm","Joule"],1]]],
["acids","🧪","Chemistry: pH & Indicators",[["pH of a neutral solution is…? ",["0","7","14"],1],["Acids turn blue litmus…? ",["Red","Green","No change"],0],["Bases feel…? ",["Sour","Soapy/slippery","Salty"],1]]],
["cell","🔬","Biology: Cell Organelles",[["Powerhouse of the cell is…? ",["Nucleus","Mitochondria","Ribosome"],1],["Cell wall is present in…? ",["Animal cells","Plant cells","Both equally"],1],["DNA is mainly found in…? ",["Nucleus","Vacuole","Cytoplasm only"],0]]],
["javascript","💻","Computer: JavaScript Basics",[["JavaScript runs mainly in…? ",["Browser","Printer","Monitor"],0],["Which declares a variable? ",["let","make","varx"],0],["console.log is used to…? ",["Print output","Delete files","Send email"],0]]],
["constitution","📜","Civics: Indian Constitution",[["Constitution came into force on…? ",["15 Aug 1947","26 Jan 1950","26 Nov 1949"],1],["Fundamental Rights are in Part…? ",["III","IV","II"],0],["Right to Equality is Article…? ",["14","19","21"],0]]],
["kriya","📝","Hindi Vyakaran: Kriya",[["'Ram khelta hai' me kriya hai…? ",["Ram","Khelta hai","Hai sirf"],1],["Kriya batati hai…? ",["Kaam/action","Naam","Visheshta"],0],["'Khana khaya gaya' kriya hai…? ",["Sakarmak","Akarmak","Sanyukt"],0]]]
];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — consignment, elasticity, JavaScript &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w26l')+`</div></div>`+quizScript(LEARN_LIST,'w26l');

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('480 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 480 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 480 free everyday tools';
    t.desc='480 free on-device tools with instant search filter: offer acceptance, cost per hire, attrition, quota attainment, win rate, pipeline coverage, return and defect rates, CSAT, email open rate and stock-out share. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('340 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 340 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 340 free playable games';
    g.desc='340 free browser games with instant search filter: odd one out numbers, count the dots, missing letter, clock reading, shape sides, mirror number, next in series, emoji mood match, higher card duel and tap in order. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Consignment Basics'))l.extra=(l.extra||'')+LEARN;
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/330 games/g,'340 games').replace(/460 on-device tools/g,'480 on-device tools').replace(/460 everyday tools/g,'480 everyday tools').replace(/460 free tools/g,'480 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'340 games').replace(/\d+ free tools/g,'480 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w26'))s.extra=(s.extra||'')+`<script>/*zx-search-w26*/try{IDX.push({t:'Tools — 480 free tools',u:'/tools/'},{t:'Games — 340 playable games',u:'/games/'},{t:'Cost per hire calculator',u:'/tools/#w26costperhire'},{t:'CSAT calculator',u:'/tools/#w26csat'},{t:'Odd one out numbers game',u:'/games/#w26godd'},{t:'Clock reading game',u:'/games/#w26gclock'})}catch(e){}</script>`;
}
module.exports={apply};
