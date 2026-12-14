'use strict';
/* Infinity 2.0 Waves 91-94 (STAGING): Tools+20 (=520), Games+10 interactive (=360),
   Learn+10, Stories+2 (=10 adventures). On-device, estimates labelled, points only, no gambling. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}.w28cells{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.w28cell{min-height:48px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:inherit;font-weight:800;cursor:pointer;font-size:20px}.w28cell.lit{background:#F0C419;color:#14121D}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B'),o=document.getElementById('${prefix}'+g[0]+'O');if(i>=g[3].length){q.textContent='🏁 Score '+score+'/'+g[3].length;b.innerHTML='<button class="u-btn">Play again</button>';b.querySelector('button').onclick=function(){i=0;score=0;show()};o.textContent='';return}var item=g[3][i];q.textContent=(i+1)+'. '+item[0];b.innerHTML=item[1].map(function(c,j){return '<button class="u-btn" data-j="'+j+'">'+c+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var ok=+btn.dataset.j===item[2];if(ok)score++;o.textContent=ok?'✅ Correct!':'❌ Answer: '+item[1][item[2]];i++;setTimeout(show,650)}})}show()})})();</script>`}

/* ---- Wave 91: Tools +20 = 520 (everyday cost-per-use metrics, titles unique) ---- */
const TOOL_SPECS=[
['waterperperson','🚰','Water Bill Cost Per Person',[['Monthly water bill ₹',600],['People in home',4]],"return v[1]>0?'Water cost = ₹'+Math.round(v[0]/v[1]).toLocaleString('en-IN')+' per person per month (₹'+(v[0]/v[1]/30).toFixed(1)+'/day).':'People must be above 0.'"],
['unitsperday','💡','Electricity Units Per Day',[['Units used in month',240],['Days in billing period',30]],"return v[1]>0?'Average = '+(v[0]/v[1]).toFixed(1)+' units/day.':'Days must be above 0.'"],
['lpgperday','🔥','LPG Cylinder Cost Per Day',[['Cylinder refill price ₹',950],['Days one cylinder lasts',45]],"return v[1]>0?'Cooking gas ≈ ₹'+(v[0]/v[1]).toFixed(1)+' per day.':'Days must be above 0.'"],
['rechargeperday','📱','Mobile Recharge Cost Per Day',[['Recharge price ₹',299],['Validity days',28]],"return v[1]>0?'Recharge = ₹'+(v[0]/v[1]).toFixed(2)+' per day.':'Validity must be above 0.'"],
['costpergb','🌐','Internet Cost Per GB',[['Plan price ₹',699],['Data in GB',100]],"return v[1]>0?'Cost = ₹'+(v[0]/v[1]).toFixed(2)+' per GB.':'Data must be above 0.'"],
['ottperhour','📺','OTT Cost Per Hour Watched',[['Monthly subscription ₹',199],['Hours watched per month',20]],"return v[1]>0?'Entertainment = ₹'+(v[0]/v[1]).toFixed(1)+' per hour watched.':'Hours must be above 0.'"],
['gympervisit','🏋️','Gym Cost Per Visit',[['Monthly gym fee ₹',1000],['Visits per month',16]],"return v[1]>0?'Each workout costs ₹'+Math.round(v[0]/v[1])+'. More visits = cheaper per visit!':'Visits must be above 0.'"],
['coffeeyear','☕','Coffee Cost Per Year',[['Price per coffee ₹',50],['Coffees per week',5]],"return 'Yearly coffee spend ≈ ₹'+Math.round(v[0]*v[1]*52).toLocaleString('en-IN')+' ('+(v[1]*52)+' coffees).'"],
['laundryload','👕','Laundry Cost Per Load',[['Monthly laundry cost ₹',800],['Loads per month',12]],"return v[1]>0?'Cost per load = ₹'+Math.round(v[0]/v[1])+'.':'Loads must be above 0.'"],
['haircutyear','💇','Haircut Cost Per Year',[['Price per haircut ₹',150],['Haircuts per year',10]],"return 'Yearly haircut spend = ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+'.'"],
['shoecostperwear','👟','Shoe Cost Per Wear',[['Shoe price ₹',2000],['Times worn',200]],"return v[1]>0?'Cost per wear = ₹'+(v[0]/v[1]).toFixed(1)+' — good shoes worn often are cheap per use.':'Wears must be above 0.'"],
['bagcostperuse','🎒','Bag Cost Per Use',[['Bag price ₹',1200],['Days used',300]],"return v[1]>0?'Cost per use = ₹'+(v[0]/v[1]).toFixed(1)+' per day.':'Days used must be above 0.'"],
['movieperminute','🎬','Movie Ticket Cost Per Minute',[['Ticket price ₹',250],['Movie length minutes',150]],"return v[1]>0?'Ticket = ₹'+(v[0]/v[1]).toFixed(2)+' per minute of film.':'Minutes must be above 0.'"],
['fuelperpassenger','⛽','Fuel Cost Per Passenger',[['Total fuel cost ₹',800],['Passengers sharing',4]],"return v[1]>0?'Each passenger share = ₹'+Math.round(v[0]/v[1])+'.':'Passengers must be above 0.'"],
['autofareperkm','🛺','Auto Fare Per Kilometre',[['Fare paid ₹',120],['Distance km',6]],"return v[1]>0?'Fare = ₹'+(v[0]/v[1]).toFixed(1)+' per km.':'Distance must be above 0.'"],
['buspasssave','🚌','Bus Pass Monthly Savings',[['Daily ticket cost ₹',40],['Travel days per month',24],['Monthly pass price ₹',700]],"var d=v[0]*v[1];return d>v[2]?'Pass saves ₹'+Math.round(d-v[2])+'/month vs daily tickets (₹'+d+').':'Daily tickets (₹'+d+') are cheaper than the pass by ₹'+Math.round(v[2]-d)+'.'"],
['metropasssave','🚇','Metro Card Monthly Savings',[['Single trip fare ₹',50],['Trips per month',40],['Monthly card price ₹',1500]],"var d=v[0]*v[1];return d>v[2]?'Card saves ₹'+Math.round(d-v[2])+'/month vs single trips (₹'+d+').':'Single trips (₹'+d+') are cheaper than the card by ₹'+Math.round(v[2]-d)+'.'"],
['parkingmonth','🅿️','Parking Cost Per Month',[['Parking fee per day ₹',50],['Days parked per month',22]],"return 'Monthly parking = ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' (₹'+Math.round(v[0]*v[1]*12).toLocaleString('en-IN')+'/year).'"],
['tollpertrip','🛣️','Toll Cost Per Trip',[['Total tolls on journey ₹',340],['Distance km',280]],"return v[1]>0?'Toll = ₹'+(v[0]/v[1]).toFixed(2)+' per km for this trip.':'Distance must be above 0.'"],
['snackweek','🍪','Snacks Budget Per Week',[['Daily snack spend ₹',60],['Days per week',6]],"return 'Weekly snacks = ₹'+Math.round(v[0]*v[1])+' · monthly ≈ ₹'+Math.round(v[0]*v[1]*4.33).toLocaleString('en-IN')+'.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 520 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w28'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w28'+s[0]+i,f[0],f[1])}).join('')+btn("w28tool('"+s[0]+"')")+out('w28'+s[0]+'O'));
}).join('')+`</div><script>var W28T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w28tool(id){var s=W28T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w28'+id+i).value)||0);try{document.getElementById('w28'+id+'O').textContent=new Function('v',s[2])(v)}catch(e){document.getElementById('w28'+id+'O').textContent='Check the numbers and try again.'}}</script>`;

/* ---- Wave 92: Games +10 interactive = 360 ---- */
const GAMES=CSS+`<h2>🆕 10 interactive games — 360 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w28gsub','➖','Subtraction Sprint',`<p id="w28subQ">Answer as many as you can in 30 seconds.</p><input id="w28subI" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w28subStart()','▶ Start 30s')+btn('w28subCheck()','Answer')+out('w28subO')),
card('w28gbigger','🔢','Tap the Bigger Number',`<p id="w28bigQ">Which number is bigger?</p><div id="w28bigB"></div>`+btn('w28big()','▶ Start')+out('w28bigO')),
card('w28gnextletter','🔤','Next Letter Challenge',`<p id="w28nlQ">What letter comes next in the alphabet?</p><div id="w28nlB"></div>`+btn('w28nl()','▶ Start')+out('w28nlO')),
card('w28gstartswith','🅰️','Word Starts With',`<p id="w28swQ">Which word starts with the given letter?</p><div id="w28swB"></div>`+btn('w28sw()','▶ Start')+out('w28swO')),
card('w28gemojicount','😀','Count the Emojis',`<p id="w28ecQ">How many ⭐ are in the row?</p><input id="w28ecI" type="number" inputmode="numeric" aria-label="Count" placeholder="Count">`+btn('w28ecNew()','▶ New row')+btn('w28ecCheck()','Check')+out('w28ecO')),
card('w28gbetween','↔️','Number Between',`<p id="w28betQ">Type a number between the two given numbers.</p><input id="w28betI" type="number" inputmode="numeric" aria-label="Your number" placeholder="Your number">`+btn('w28betNew()','▶ New pair')+btn('w28betCheck()','Check')+out('w28betO')),
card('w28gcardcolour','🃏','Red or Black Card Guess',`<p>Guess the colour of the next card. Points only.</p>`+btn('w28card(1)','🔴 Red')+btn('w28card(0)','⚫ Black')+out('w28cardO')),
card('w28gcoins','🪙','Count the Coins Value',`<p id="w28coinQ">What is the total value of these coins (₹)?</p><input id="w28coinI" type="number" inputmode="numeric" aria-label="Total rupees" placeholder="Total ₹">`+btn('w28coinNew()','▶ New coins')+btn('w28coinCheck()','Check')+out('w28coinO')),
card('w28gchange','💵','Change From ₹100',`<p id="w28chQ">You pay with ₹100. How much change?</p><input id="w28chI" type="number" inputmode="numeric" aria-label="Change" placeholder="Change ₹">`+btn('w28chNew()','▶ New bill')+btn('w28chCheck()','Check')+out('w28chO')),
card('w28gheavier','⚖️','Which Is Heavier',`<p id="w28hvQ">Which is usually heavier?</p><div id="w28hvB"></div>`+btn('w28hv()','▶ Start')+out('w28hvO'))
].join('')+`</div><script>
function w28o(id,t){document.getElementById(id).textContent=t}
var w28sub={a:0,b:0,score:0,end:0};
function w28subStart(){w28sub.score=0;w28sub.end=Date.now()+30000;w28subNext()}
function w28subNext(){if(Date.now()>=w28sub.end){document.getElementById('w28subQ').textContent='🏁 Time up!';w28o('w28subO','Score: '+w28sub.score+' correct. Press Start to play again.');return}w28sub.a=15+Math.floor(Math.random()*85);w28sub.b=2+Math.floor(Math.random()*(w28sub.a-2));document.getElementById('w28subQ').textContent=w28sub.a+' − '+w28sub.b+' = ?  ('+Math.ceil((w28sub.end-Date.now())/1000)+'s left)';document.getElementById('w28subI').value=''}
function w28subCheck(){if(!w28sub.end||Date.now()>=w28sub.end){w28o('w28subO','Press Start first.');return}var v=parseInt(document.getElementById('w28subI').value,10);if(v===w28sub.a-w28sub.b){w28sub.score++;w28o('w28subO','✅ Score '+w28sub.score)}else w28o('w28subO','❌ '+w28sub.a+' − '+w28sub.b+' = '+(w28sub.a-w28sub.b)+'. Score '+w28sub.score);w28subNext()}
var w28bigS=0;
function w28big(){var a=2+Math.floor(Math.random()*998),b=a;while(b===a)b=2+Math.floor(Math.random()*998);document.getElementById('w28bigQ').textContent='Which number is bigger?';var box=document.getElementById('w28bigB');box.innerHTML='';[a,b].forEach(function(n){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=n;btn.onclick=function(){var ok=n>Math.min(a,b);if(ok)w28bigS++;w28o('w28bigO',(ok?'✅ ':'❌ Bigger was '+Math.max(a,b)+'. ')+'Score '+w28bigS);setTimeout(w28big,700)};box.appendChild(btn)})}
var w28nlS=0;
function w28nl(){var i=Math.floor(Math.random()*25),letter=String.fromCharCode(65+i),ans=String.fromCharCode(66+i);document.getElementById('w28nlQ').textContent='What letter comes after '+letter+'?';var opts=[ans];while(opts.length<4){var o=String.fromCharCode(65+Math.floor(Math.random()*26));if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(){return Math.random()-.5});var box=document.getElementById('w28nlB');box.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){var ok=o===ans;if(ok)w28nlS++;w28o('w28nlO',(ok?'✅ ':'❌ Answer: '+ans+'. ')+'Score '+w28nlS);setTimeout(w28nl,700)};box.appendChild(btn)})}
var W28SW=[['B','Banana'],['C','Cat'],['D','Dog'],['F','Fish'],['G','Goat'],['H','Horse'],['K','Kite'],['M','Mango'],['P','Parrot'],['S','Sun'],['T','Tiger'],['W','Water']];var w28swS=0;
function w28sw(){var p=W28SW[Math.floor(Math.random()*W28SW.length)];document.getElementById('w28swQ').textContent='Which word starts with “'+p[0]+'”?';var opts=[p[1]];while(opts.length<4){var o=W28SW[Math.floor(Math.random()*W28SW.length)][1];if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(){return Math.random()-.5});var box=document.getElementById('w28swB');box.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){var ok=o===p[1];if(ok)w28swS++;w28o('w28swO',(ok?'✅ ':'❌ Answer: '+p[1]+'. ')+'Score '+w28swS);setTimeout(w28sw,700)};box.appendChild(btn)})}
var w28ecN=0;
function w28ecNew(){w28ecN=3+Math.floor(Math.random()*10);var row='';for(var i=0;i<w28ecN;i++)row+='⭐';for(var j=0;j<3;j++)row+='🌙';document.getElementById('w28ecQ').textContent='How many ⭐?  '+row.split('').sort(function(){return Math.random()-.5}).join('');document.getElementById('w28ecI').value='';w28o('w28ecO','')}
function w28ecCheck(){var v=parseInt(document.getElementById('w28ecI').value,10);w28o('w28ecO',v===w28ecN?'🎉 Correct — '+w28ecN+' stars!':'❌ There were '+w28ecN+' stars.')}
var w28bet={a:0,b:0};
function w28betNew(){w28bet.a=2+Math.floor(Math.random()*50);w28bet.b=w28bet.a+3+Math.floor(Math.random()*20);document.getElementById('w28betQ').textContent='Type a number between '+w28bet.a+' and '+w28bet.b+'.';document.getElementById('w28betI').value='';w28o('w28betO','')}
function w28betCheck(){var v=parseInt(document.getElementById('w28betI').value,10);w28o('w28betO',(v>w28bet.a&&v<w28bet.b)?'🎉 '+v+' is between '+w28bet.a+' and '+w28bet.b+'!':'❌ Try a number bigger than '+w28bet.a+' and smaller than '+w28bet.b+'.')}
var w28cardS=0,w28cardStreak=0;
function w28card(call){var red=Math.random()<.5?1:0;var suit=red?['♥','♦'][Math.floor(Math.random()*2)]:['♠','♣'][Math.floor(Math.random()*2)];if(red===call){w28cardS++;w28cardStreak++;w28o('w28cardO','🃏 '+suit+' '+(red?'Red':'Black')+' — correct! Score '+w28cardS+' · streak '+w28cardStreak)}else{w28o('w28cardO','🃏 '+suit+' '+(red?'Red':'Black')+' — wrong. Score '+w28cardS);w28cardStreak=0}}
var w28coinTotal=0;
function w28coinNew(){var vals=[1,2,5,10],coins=[],w28coinTotal=0;var n=3+Math.floor(Math.random()*4);for(var i=0;i<n;i++){var c=vals[Math.floor(Math.random()*vals.length)];coins.push('₹'+c);w28coinTotal+=c}document.getElementById('w28coinQ').textContent='Total value?  '+coins.join(' + ');document.getElementById('w28coinI').value='';w28o('w28coinO','')}
function w28coinCheck(){var v=parseInt(document.getElementById('w28coinI').value,10);w28o('w28coinO',v===w28coinTotal?'🎉 Correct — ₹'+w28coinTotal+'!':'❌ Total was ₹'+w28coinTotal+'.')}
var w28chBill=0;
function w28chNew(){w28chBill=12+Math.floor(Math.random()*80);document.getElementById('w28chQ').textContent='Bill is ₹'+w28chBill+'. You pay ₹100. Change?';document.getElementById('w28chI').value='';w28o('w28chO','')}
function w28chCheck(){var v=parseInt(document.getElementById('w28chI').value,10);w28o('w28chO',v===100-w28chBill?'🎉 Correct — ₹'+(100-w28chBill)+' change!':'❌ Change is ₹'+(100-w28chBill)+'.')}
var W28HV=[['Elephant','Cat'],['Car','Bicycle'],['Watermelon','Apple'],['Brick','Feather'],['Horse','Dog'],['Bus','Motorcycle'],['Piano','Guitar'],['Anchor','Bucket']];var w28hvS=0;
function w28hv(){var p=W28HV[Math.floor(Math.random()*W28HV.length)];document.getElementById('w28hvQ').textContent='Which is usually heavier?';var opts=p.slice().sort(function(){return Math.random()-.5});var box=document.getElementById('w28hvB');box.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){var ok=o===p[0];if(ok)w28hvS++;w28o('w28hvO',(ok?'✅ ':'❌ Heavier: '+p[0]+'. ')+'Score '+w28hvS);setTimeout(w28hv,700)};box.appendChild(btn)})}
</script>`;

/* ---- Wave 93: Learn +10 ---- */
const LEARN_LIST=[
["rectify","🧾","Accountancy: Rectification of Errors",[["An error of principle violates…?",["Accounting principles","Only totals","Cash book only"],0],["Suspense account is opened when…?",["Trial balance does not agree","Profit is high","Cash is short"],0],["Compensating errors…?",["Cancel each other's effect","Always affect profit","Are never found"],0]]],
["skewness","📐","Statistics: Skewness",[["In a symmetric distribution, mean, median and mode are…?",["Equal","Very different","Zero"],0],["Positively skewed distribution has a long tail towards…?",["Right","Left","Centre"],0],["Karl Pearson's skewness uses…?",["Mean and mode","Only range","Only quartiles"],0]]],
["production","🏭","Economics: Production Function",[["Law of variable proportions applies in the…?",["Short run","Long run only","Never"],0],["Marginal product is change in total product from…?",["One more unit of input","Price rise","Tax"],0],["Returns to scale relate to…?",["All inputs changing together","One input only","Fixed capital only"],0]]],
["businessservices","🏦","Business: Business Services",[["Insurance works on the principle of…?",["Risk sharing","Gambling","Speculation"],0],["A warehouse mainly provides…?",["Storage utility","Form utility","Place utility only"],0],["E-banking lets customers…?",["Bank online anytime","Avoid all charges","Print currency"],0]]],
["workenergy","⚡","Physics: Work, Energy & Power",[["SI unit of work is…?",["Joule","Watt","Newton"],0],["Power is work done per…?",["Unit time","Unit mass","Unit length"],0],["Kinetic energy depends on mass and…?",["Velocity squared","Height only","Temperature"],0]]],
["atomstructure","⚛️","Chemistry: Atomic Structure",[["Protons are found in the…?",["Nucleus","Outer shell","Empty space"],0],["Atomic number equals number of…?",["Protons","Neutrons","Shells"],0],["Isotopes have same protons but different…?",["Neutrons","Electrons always","Charge"],0]]],
["celldivision","🧬","Biology: Cell Division",[["Mitosis produces…?",["Two identical daughter cells","Four gametes","One cell"],0],["Meiosis happens in…?",["Reproductive cells","Skin cells","Root tips only"],0],["Chromosomes line up at the equator in…?",["Metaphase","Interphase","Telophase"],0]]],
["sets","🔢","Maths: Sets",[["A set with no elements is called…?",["Empty/null set","Universal set","Subset"],0],["A ∩ B means elements…?",["Common to both","In either","In neither"],0],["Number of subsets of a set with n elements is…?",["2^n","n^2","2n"],0]]],
["voice","📝","English: Active & Passive Voice",[["Passive of 'She writes a letter' is…?",["A letter is written by her","A letter writes her","She is written a letter"],0],["In passive voice, focus is on…?",["The action/object","The doer only","The tense"],0],["'The match was won by India' is…?",["Passive voice","Active voice","Neither"],0]]],
["muhavare","🗣️","Hindi: Muhavare (Idioms)",[["'Aankh ka tara' ka matlab hai…?",["Bahut priya","Dushman","Anjaan"],0],["'Naak katna' ka arth hai…?",["Izzat jana","Khushi hona","Daudna"],0],["'Pet me chuhe kudna' matlab…?",["Bahut bhookh lagna","Pet dard","Neend aana"],0]]]
];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — rectification, skewness, muhavare &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w28l')+`</div></div>`+quizScript(LEARN_LIST,'w28l');

/* ---- Wave 94: Stories +2 = 10 adventures ---- */
const STORIES_DATA={
postbox:{title:'📮 The Monsoon Postbox',nodes:{
start:{t:'On the first monsoon evening, Meera finds a letter inside the old red postbox at the lane corner — addressed to her, in her own handwriting, dated next year.',c:[['Open it under the awning','open'],['Take it home first','home']]},
open:{t:'Rain drums on the tin awning. The letter begins: “Dear Meera, by now you have passed the exam you are scared of. Here is how…”',c:[['Read the whole letter','read'],['Check the signature','sign']]},
home:{t:'Meera runs home through puddles, letter safe inside her dupatta. Maa is making pakodas; the house smells of rain and besan.',c:[['Read it after pakodas','read'],['Show Maa the envelope','maa']]},
read:{t:'The letter lists small things: revise one chapter daily, sleep before eleven, ask the teacher doubts without fear, and stop comparing marks with cousins.',c:[['Make a study chart tonight','chart'],['Keep the letter in your diary','diary']]},
sign:{t:'The signature is hers — the same loop on the M. Under it, a postscript: “P.S. The postbox only works in the monsoon. Write back.”',c:[['Write a reply tonight','reply'],['Read the letter fully','read']]},
maa:{t:'Maa squints at the envelope. “Your handwriting,” she says, “but neater. Future you has better penmanship.” She serves extra pakodas for courage.',c:[['Read the letter with Maa','read']]},
chart:{t:'Meera pins a one-chapter-a-day chart above her desk. The first tick feels tiny and enormous at the same time.',c:[['Tick day one','end1']]},
diary:{t:'She pastes the letter in her diary and writes under it: “Day 1. Chapter: Journal Entries. Done.” The rain sounds like applause.',c:[['Sleep before eleven','end2']]},
reply:{t:'Meera writes back: “Dear future me, I am starting today. Keep the pakodas ready.” She posts it in the red box as thunder rolls.',c:[['Post the reply','end3']]},
end1:{t:'Weeks later the chart is full of ticks. Meera walks into the exam hall calm, like someone who has already read the ending. THE END 🌟',c:[['Read again','start']]},
end2:{t:'That monsoon, Meera learns the secret the letter promised: big mountains are climbed one small, daily step at a time. THE END 🌟',c:[['Read again','start']]},
end3:{t:'Next monsoon, a reply waits in the postbox: “Told you so. Now help someone else believe.” Meera smiles and picks up her pen. THE END 🌟',c:[['Read again','start']]}
}},
nightbus:{title:'🚌 The Night Bus to the Stars',nodes:{
start:{t:'At 11:59 pm, a silver bus with no number plate stops before Kabir’s hostel gate. The conductor calls, “Last bus to the stars! One seat left!”',c:[['Board the bus','board'],['Ask where it goes','ask']]},
board:{t:'Inside, passengers include a grandmother knitting a scarf of moonlight and a boy holding a jar of fireflies labelled “spare stars”.',c:[['Sit by the window','window'],['Sit beside the grandmother','grandma']]},
ask:{t:'“Everywhere you have ever wished upon,” says the conductor, punching a ticket made of stardust. “Return before sunrise, guaranteed.”',c:[['Take the ticket and board','board']]},
window:{t:'The bus climbs a road of light. Below, the town shrinks into a necklace of lamps; above, the Milky Way pours like a river.',c:[['Wave at the town','wave'],['Count shooting stars','count']]},
grandma:{t:'“First time?” asks the grandmother. “I come every Friday. The stars remind me my worries are small and my tea is still warm.”',c:[['Ask her secret','secret'],['Watch the sky together','window']]},
wave:{t:'Someone far below waves back — or is it a streetlight flickering? Kabir decides it was a wave. The universe is friendly tonight.',c:[['Make a wish','wish']]},
count:{t:'One, two, seven shooting stars. The firefly boy whispers, “They are just dust, but dust can still be beautiful.”',c:[['Make a wish','wish']]},
secret:{t:'“Simple,” she says. “Look up once a day. Problems shrink to their true size.” She gives Kabir a knitted star for his pocket.',c:[['Keep the knitted star','wish']]},
wish:{t:'Kabir closes his eyes and wishes — not for marks or money, but for courage to try the thing he keeps postponing.',c:[['Open your eyes','dawn']]},
dawn:{t:'The bus glides down as the sky turns pink. The conductor calls, “Hostel gate! Mind the step, and mind your dreams.”',c:[['Step down','end1'],['Thank the conductor','end2']]},
end1:{t:'Kabir walks in as the first birds wake, a knitted star in his pocket and a plan in his heart. Tonight, he begins. THE END 🌟',c:[['Read again','start']]},
end2:{t:'“Anytime,” winks the conductor. “The bus stops for everyone who looks up.” The silver bus melts into morning light. THE END 🌟',c:[['Read again','start']]}
}}
};
const STORIES=CSS+`<div class="card"><h2>🆕 2 new interactive stories — 10 adventures</h2><p>Original ZEProX choose-your-own-adventures. Your choices steer the ending; replay for different endings.</p><div class="u-grid">`+
Object.keys(STORIES_DATA).map(function(k){return card('w28story-'+k,'📖',STORIES_DATA[k].title.replace(/^\S+\s/,''),'<p id="w28story-'+k+'T"></p><div id="w28story-'+k+'B"></div>')}).join('')+
`</div></div><script>var W28ST=${JSON.stringify(STORIES_DATA)};
Object.keys(W28ST).forEach(function(k){function show(node){var n=W28ST[k].nodes[node];document.getElementById('w28story-'+k+'T').textContent=n.t;var b=document.getElementById('w28story-'+k+'B');b.innerHTML='';n.c.forEach(function(c){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=c[0];btn.onclick=function(){show(c[1])};b.appendChild(btn)})}show('start')});
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('520 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 520 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 520 free everyday tools';
    t.desc='520 free on-device tools with instant search filter: water bill per person, electricity units per day, LPG cost per day, recharge per day, internet cost per GB, gym cost per visit, bus and metro pass savings and cost-per-use calculators. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('360 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 360 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 360 free playable games';
    g.desc='360 free browser games with instant search filter: subtraction sprint, tap the bigger number, next letter challenge, word starts with, count the emojis, number between, red or black card guess, count the coins, change from ₹100 and which is heavier. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Rectification of Errors'))l.extra=(l.extra||'')+LEARN;
  const st=SEO_PAGES['/stories/'];
  if(st&&!(st.extra||'').includes('10 adventures')){
    st.extra=(st.extra||'')+STORIES;
    st.desc='Free original interactive stories where you choose the ending — 10 adventures including The Monsoon Postbox and The Night Bus to the Stars — plus prompts, riddles and clean jokes. No login.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/350 games/g,'360 games').replace(/500 on-device tools/g,'520 on-device tools').replace(/500 everyday tools/g,'520 everyday tools').replace(/500 free tools/g,'520 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'360 games').replace(/\d+ free tools/g,'520 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w28'))s.extra=(s.extra||'')+`<script>/*zx-search-w28*/try{IDX.push({t:'Tools — 520 free tools',u:'/tools/'},{t:'Games — 360 playable games',u:'/games/'},{t:'Stories — 10 interactive adventures',u:'/stories/'},{t:'Bus pass savings calculator',u:'/tools/#w28buspasssave'},{t:'Gym cost per visit calculator',u:'/tools/#w28gympervisit'},{t:'Subtraction sprint game',u:'/games/#w28gsub'},{t:'Change from 100 game',u:'/games/#w28gchange'},{t:'Hindi muhavare quiz',u:'/learn/#w28lmuhavare'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
