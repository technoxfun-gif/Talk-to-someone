'use strict';
/* Infinity 2.0 Waves 107-110 (STAGING): Tools+20 (=600), Games+10 interactive (=400),
   Learn+10, Wave 110 final audit. On-device, estimates labelled, points only, no gambling. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B'),o=document.getElementById('${prefix}'+g[0]+'O');if(i>=g[3].length){q.textContent='🏁 Score '+score+'/'+g[3].length;b.innerHTML='<button class="u-btn">Play again</button>';b.querySelector('button').onclick=function(){i=0;score=0;show()};o.textContent='';return}var item=g[3][i];q.textContent=(i+1)+'. '+item[0];b.innerHTML=item[1].map(function(c,j){return '<button class="u-btn" data-j="'+j+'">'+c+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var ok=+btn.dataset.j===item[2];if(ok)score++;o.textContent=ok?'✅ Correct!':'❌ Answer: '+item[1][item[2]];i++;setTimeout(show,650)}})}show()})})();</script>`}

/* ---- Wave 107: Tools +20 = 600 (travel cost metrics, titles unique) ---- */
const TOOL_SPECS=[
['hotelperperson','🏨','Hotel Cost Per Person Per Night',[['Room price per night ₹',3200],['People sharing room',2],['Nights stayed',3]],"var d=v[1]*v[2];return d>0?'Hotel ≈ ₹'+Math.round(v[0]*v[2]/d).toLocaleString('en-IN')+' per person per night (₹'+Math.round(v[0]*v[2]/v[1]).toLocaleString('en-IN')+' per person total).':'People and nights must be above 0.'"],
['flightperkm','✈️','Flight Ticket Cost Per Kilometre',[['Ticket price ₹',6500],['Flight distance km',1150]],"return v[1]>0?'Flight fare = ₹'+(v[0]/v[1]).toFixed(2)+' per km.':'Distance must be above 0.'"],
['baggageperkg','🧳','Extra Baggage Cost Per Kilogram',[['Extra baggage fee ₹',1500],['Extra weight kg',10]],"return v[1]>0?'Extra baggage = ₹'+Math.round(v[0]/v[1])+' per kg.':'Weight must be above 0.'"],
['tripbudgetperday','🗺️','Trip Budget Per Day',[['Total trip budget ₹',40000],['Trip days',5]],"return v[1]>0?'Trip budget = ₹'+Math.round(v[0]/v[1]).toLocaleString('en-IN')+' per day for everything.':'Days must be above 0.'"],
['entryticketfamily','🎟️','Sightseeing Entry Tickets Family Total',[['Adult ticket ₹',300],['Adults going',2],['Child ticket ₹',150],['Children going',2]],"return 'Entry tickets total = ₹'+Math.round(v[0]*v[1]+v[2]*v[3]).toLocaleString('en-IN')+' for the family.'"],
['guideperperson','🧭','Tour Guide Fee Per Person',[['Guide fee for the day ₹',1800],['People in group',6]],"return v[1]>0?'Guide fee = ₹'+Math.round(v[0]/v[1])+' per person.':'People must be above 0.'"],
['souvenirperperson','🎁','Souvenir Budget Per Person',[['Souvenir budget ₹',3000],['People to buy for',12]],"return v[1]>0?'Souvenir budget = ₹'+Math.round(v[0]/v[1])+' per person.':'People must be above 0.'"],
['journeyspeed','🚄','Journey Average Speed',[['Journey distance km',720],['Journey time hours',12]],"return v[1]>0?'Average speed = '+Math.round(v[0]/v[1])+' km/h including stops.':'Hours must be above 0.'"],
['reststops','🛑','Road Trip Rest Stops Needed',[['Driving distance km',640],['Rest stop every km',160]],"return v[1]>0?'Plan about '+Math.max(0,Math.ceil(v[0]/v[1])-1)+' rest stops on the way.':'Interval must be above 0.'"],
['fuelstops','⛽','Road Trip Fuel Stops Needed',[['Trip distance km',900],['Range on one full tank km',450]],"return v[1]>0?'You will need about '+Math.max(0,Math.ceil(v[0]/v[1])-1)+' fuel stops if you start full.':'Range must be above 0.'"],
['leavedays','🌴','Leave Days Needed For Trip',[['Trip days total',9],['Weekend days inside trip',4],['Public holidays inside trip',1]],"var n=v[0]-v[1]-v[2];return 'You need about '+Math.max(0,n)+' leave days from work or school.'"],
['hoursperplace','📍','Itinerary Hours Per Place',[['Sightseeing hours available',18],['Places to visit',6]],"return v[1]>0?'You get '+(v[0]/v[1]).toFixed(1)+' hours per place including travel between them.':'Places must be above 0.'"],
['packingperbag','🎒','Packing Weight Per Bag',[['Total luggage weight kg',28],['Number of bags',2]],"return v[1]>0?'Average bag weight = '+(v[0]/v[1]).toFixed(1)+' kg. Check your airline limit.':'Bags must be above 0.'"],
['travelmealperday','🍽️','Travel Food Budget Per Day',[['Food budget for trip ₹',9000],['Trip days',5],['People travelling',2]],"var d=v[1]*v[2];return d>0?'Food budget = ₹'+Math.round(v[0]/d)+' per person per day.':'Days and people must be above 0.'"],
['localtransportperday','🚌','Local Transport Budget Per Day',[['Local transport budget ₹',4000],['Trip days',5]],"return v[1]>0?'Local transport = ₹'+Math.round(v[0]/v[1])+' per day for rides and metro.':'Days must be above 0.'"],
['sightseeingperattraction','🏰','Sightseeing Budget Per Attraction',[['Sightseeing budget ₹',6000],['Attractions planned',8]],"return v[1]>0?'Sightseeing budget = ₹'+Math.round(v[0]/v[1])+' per attraction.':'Attractions must be above 0.'"],
['taxiwaiting','🚕','Taxi Waiting Charge Estimate',[['Waiting rate per minute ₹',2],['Waiting minutes',25]],"return 'Waiting charge ≈ ₹'+Math.round(v[0]*v[1])+' (your rate — check the meter card).'"],
['airporttransfer','🛬','Airport Transfer Cost Per Person',[['Cab fare to airport ₹',900],['People sharing cab',3]],"return v[1]>0?'Airport transfer = ₹'+Math.round(v[0]/v[1])+' per person.':'People must be above 0.'"],
['travelinsuranceperday','🛡️','Travel Insurance Cost Per Day',[['Insurance premium ₹',1400],['Trip days covered',10]],"return v[1]>0?'Insurance ≈ ₹'+Math.round(v[0]/v[1])+' per day of cover. Read what is covered.':'Days must be above 0.'"],
['currencybuffer','💱','Foreign Trip Currency Buffer',[['Planned spend abroad ₹',60000],['Buffer percent',15]],"return 'Keep ₹'+Math.round(v[0]*v[1]/100).toLocaleString('en-IN')+' extra as buffer — carry about ₹'+Math.round(v[0]*(1+v[1]/100)).toLocaleString('en-IN')+' in total.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 600 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w32'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w32'+s[0]+i,f[0],f[1])}).join('')+btn("w32tool('"+s[0]+"')")+out('w32'+s[0]+'O'));
}).join('')+`</div><script>var W32T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w32tool(id){var s=W32T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w32'+id+i).value)||0);try{document.getElementById('w32'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w32'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 108: Games +10 interactive = 400 ---- */
const GAMES=CSS+`<h2>🆕 10 interactive games — 400 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w32gsquare','🟦','Square Number Sprint',`<p id="w32sqQ">What is the square?</p><input id="w32sqI" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w32sqNew()','▶ New number')+btn('w32sqCheck()','Check')+out('w32sqO')),
card('w32gcube','🧊','Cube Number Sprint',`<p id="w32cuQ">What is the cube?</p><input id="w32cuI" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w32cuNew()','▶ New number')+btn('w32cuCheck()','Check')+out('w32cuO')),
card('w32gmult10','🔟','Multiple of Ten Tap',`<p id="w32m10Q">Is the number a multiple of 10?</p>`+btn('w32m10Start()','▶ Start')+btn('w32m10(1)','Yes')+btn('w32m10(0)','No')+out('w32m10O')),
card('w32gadd9','9️⃣','Add Nine Sprint',`<p id="w32a9Q">Add 9 to the number.</p><input id="w32a9I" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w32a9New()','▶ New number')+btn('w32a9Check()','Check')+out('w32a9O')),
card('w32gperimeter','📐','Square Perimeter Sprint',`<p id="w32pmQ">Perimeter of the square?</p><input id="w32pmI" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w32pmNew()','▶ New side')+btn('w32pmCheck()','Check')+out('w32pmO')),
card('w32garea','⬛','Square Area Sprint',`<p id="w32arQ">Area of the square?</p><input id="w32arI" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w32arNew()','▶ New side')+btn('w32arCheck()','Check')+out('w32arO')),
card('w32gdiscount','🏷️','Ten Percent Discount Sprint',`<p id="w32dcQ">Price after 10% off?</p><input id="w32dcI" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer ₹">`+btn('w32dcNew()','▶ New price')+btn('w32dcCheck()','Check')+out('w32dcO')),
card('w32gplanetorder','🪐','Planet Order Pick',`<p id="w32poQ">Which planet comes next from the Sun?</p><div id="w32poB"></div>`+btn('w32po()','▶ Start')+out('w32poO')),
card('w32grainbow','🌈','Rainbow Colour Pick',`<p id="w32rbQ">Which colour is in the rainbow?</p><div id="w32rbB"></div>`+btn('w32rb()','▶ Start')+out('w32rbO')),
card('w32gweekday','📅','Day After Tomorrow Pick',`<p id="w32wdQ">If today is…, what day is the day after tomorrow?</p><div id="w32wdB"></div>`+btn('w32wd()','▶ Start')+out('w32wdO'))
].join('')+`</div><script>
function w32o(id,t){document.getElementById(id).textContent=t}
function w32opts(boxId,opts,ans,outId,scoreRef){var box=document.getElementById(boxId);box.innerHTML='';opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){if(String(o)===String(ans)){scoreRef.n++;w32o(outId,'✅ Correct! Score '+scoreRef.n)}else w32o(outId,'❌ Answer was '+ans+'. Score '+scoreRef.n)};box.appendChild(b)})}
var w32sqN=0;
function w32sqNew(){w32sqN=3+Math.floor(Math.random()*28);w32o('w32sqQ','What is '+w32sqN+'² ('+w32sqN+' × '+w32sqN+')?');document.getElementById('w32sqI').value='';w32o('w32sqO','')}
function w32sqCheck(){var v=parseInt(document.getElementById('w32sqI').value,10);w32o('w32sqO',v===w32sqN*w32sqN?'🎉 Correct — '+(w32sqN*w32sqN)+'!':'❌ It is '+(w32sqN*w32sqN)+'.')}
var w32cuN=0;
function w32cuNew(){w32cuN=2+Math.floor(Math.random()*11);w32o('w32cuQ','What is '+w32cuN+'³ ('+w32cuN+' × '+w32cuN+' × '+w32cuN+')?');document.getElementById('w32cuI').value='';w32o('w32cuO','')}
function w32cuCheck(){var a=w32cuN*w32cuN*w32cuN,v=parseInt(document.getElementById('w32cuI').value,10);w32o('w32cuO',v===a?'🎉 Correct — '+a+'!':'❌ It is '+a+'.')}
var w32m10N=0,w32m10S=0;
function w32m10Start(){w32m10N=10+Math.floor(Math.random()*990);w32o('w32m10Q','Is '+w32m10N+' a multiple of 10?')}
function w32m10(call){if(!w32m10N){w32o('w32m10O','Press Start first.');return}var yes=w32m10N%10===0?1:0;if(yes===call){w32m10S++;w32o('w32m10O','✅ '+w32m10N+(yes?' is':' is not')+' a multiple of 10. Score '+w32m10S)}else w32o('w32m10O','❌ '+w32m10N+(yes?' is':' is not')+' a multiple of 10. Score '+w32m10S);w32m10Start()}
var w32a9N=0;
function w32a9New(){w32a9N=11+Math.floor(Math.random()*989);w32o('w32a9Q','What is '+w32a9N+' + 9?');document.getElementById('w32a9I').value='';w32o('w32a9O','')}
function w32a9Check(){var v=parseInt(document.getElementById('w32a9I').value,10);w32o('w32a9O',v===w32a9N+9?'🎉 Correct — '+(w32a9N+9)+'!':'❌ It is '+(w32a9N+9)+'. Tip: +10 then −1.')}
var w32pmN=0;
function w32pmNew(){w32pmN=3+Math.floor(Math.random()*48);w32o('w32pmQ','A square has side '+w32pmN+' cm. Perimeter in cm?');document.getElementById('w32pmI').value='';w32o('w32pmO','')}
function w32pmCheck(){var v=parseInt(document.getElementById('w32pmI').value,10);w32o('w32pmO',v===w32pmN*4?'🎉 Correct — '+(w32pmN*4)+' cm!':'❌ Perimeter = 4 × side = '+(w32pmN*4)+' cm.')}
var w32arN=0;
function w32arNew(){w32arN=3+Math.floor(Math.random()*28);w32o('w32arQ','A square has side '+w32arN+' cm. Area in cm²?');document.getElementById('w32arI').value='';w32o('w32arO','')}
function w32arCheck(){var v=parseInt(document.getElementById('w32arI').value,10);w32o('w32arO',v===w32arN*w32arN?'🎉 Correct — '+(w32arN*w32arN)+' cm²!':'❌ Area = side × side = '+(w32arN*w32arN)+' cm².')}
var w32dcN=0;
function w32dcNew(){w32dcN=(2+Math.floor(Math.random()*99))*10;w32o('w32dcQ','An item costs ₹'+w32dcN+'. After 10% discount, price in ₹?');document.getElementById('w32dcI').value='';w32o('w32dcO','')}
function w32dcCheck(){var a=w32dcN*0.9,v=parseFloat(document.getElementById('w32dcI').value);w32o('w32dcO',v===a?'🎉 Correct — ₹'+a+'!':'❌ It is ₹'+a+' (10% of ₹'+w32dcN+' is ₹'+(w32dcN/10)+').')}
var W32PL=['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune'];var w32poS={n:0};
function w32po(){var i=Math.floor(Math.random()*7);w32o('w32poQ','From the Sun, which planet comes right after '+W32PL[i]+'?');var opts=[W32PL[i+1]];while(opts.length<4){var o=W32PL[Math.floor(Math.random()*8)];if(opts.indexOf(o)<0&&o!==W32PL[i])opts.push(o)}opts.sort(function(){return Math.random()-.5});w32opts('w32poB',opts,W32PL[i+1],'w32poO',w32poS)}
var W32RB=[['Red',['Pink','Brown','Grey']],['Orange',['Gold','Peach','Silver']],['Yellow',['Cream','Beige','White']],['Green',['Mint','Teal','Olive']],['Blue',['Cyan','Navy','Sky']],['Indigo',['Maroon','Turquoise','Lavender']],['Violet',['Magenta','Lilac','Plum']]];var w32rbS={n:0};
function w32rb(){var p=W32RB[Math.floor(Math.random()*W32RB.length)];w32o('w32rbQ','Which of these is one of the seven rainbow colours?');w32opts('w32rbB',[p[0]].concat(p[1]).sort(function(){return Math.random()-.5}),p[0],'w32rbO',w32rbS)}
var W32WD=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];var w32wdS={n:0};
function w32wd(){var i=Math.floor(Math.random()*7),ans=W32WD[(i+2)%7];w32o('w32wdQ','If today is '+W32WD[i]+', what day is the day after tomorrow?');var opts=[ans];while(opts.length<4){var o=W32WD[Math.floor(Math.random()*7)];if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(){return Math.random()-.5});w32opts('w32wdB',opts,ans,'w32wdO',w32wdS)}
</script>`;

/* ---- Wave 109: Learn +10 ---- */
const LEARN_LIST=[
["partnership","🤝","Accountancy: Partnership Basics",[["A partnership needs at least how many persons?",["2","1","10"],0],["Partnership deed is…?",["Written agreement between partners","A bank loan","A tax form"],0],["Interest on capital is given only if…?",["Provided in the deed","Always","Never"],0]]],
["debenture","📜","Accountancy: Debentures",[["A debenture holder is a…?",["Creditor of the company","Owner of the company","Employee"],0],["Debenture interest is paid…?",["Even if there is a loss","Only from profits","Never"],0],["Debentures are shown under…?",["Non-current liabilities","Current assets","Share capital"],0]]],
["sharecapital","🏢","Accountancy: Share Capital",[["Equity shareholders get dividend…?",["Only if declared from profits","At a fixed rate always","Before debenture interest"],0],["Preference shares usually have…?",["Fixed dividend rate","Voting majority","No dividend"],0],["Calls in arrears means…?",["Shareholders have not paid called amount","Company paid extra","Shares are cancelled"],0]]],
["bankrec","🏦","Accountancy: Bank Reconciliation",[["Bank reconciliation compares…?",["Cash book and bank statement","Two cash books","Sales and purchases"],0],["A cheque issued but not yet presented causes…?",["Difference between balances","No difference","Profit"],0],["Bank charges in statement not in cash book are…?",["Deducted in reconciliation","Added to profit","Ignored forever"],0]]],
["trialbalance","⚖️","Accountancy: Trial Balance",[["Trial balance checks…?",["Arithmetical accuracy of ledger","Market value","Cash in hand only"],0],["Suspense account is opened when…?",["Trial balance does not agree","Profit is high","Cash is nil"],0],["Closing stock appears in trial balance when it is…?",["Adjusted in purchases","Never","Only in balance sheet always"],0]]],
["meanmedianmode","📊","Statistics: Mean, Median & Mode",[["Median is the…?",["Middle value of arranged data","Most frequent value","Sum divided by count"],0],["Mode is the…?",["Most frequently occurring value","Middle value","Highest value"],0],["Mean is affected most by…?",["Extreme values","Mode","Median"],0]]],
["demandlaw","📉","Economics: Law of Demand",[["When price rises, quantity demanded generally…?",["Falls","Rises","Stays fixed"],0],["Demand curve normally slopes…?",["Downward to the right","Upward to the right","Vertical"],0],["Giffen goods are an exception where demand…?",["Rises with price","Falls faster","Never changes"],0]]],
["moneyfunctions","💰","Economics: Functions of Money",[["Money as a medium of exchange removes…?",["Barter's double coincidence problem","All taxes","Banks"],0],["Store of value means money…?",["Keeps purchasing power over time","Must be spent daily","Is only coins"],0],["Measure of value helps to…?",["Express prices of goods","Print notes","Avoid markets"],0]]],
["consumerprotection","🛡️","Business: Consumer Protection",[["Consumer Protection Act in India was enacted in…?",["2019 (new act)","1950","2005"],0],["A consumer has the right to…?",["Safety and information","Free goods always","Set market prices"],0],["The consumer helpline number in India is…?",["1915","100","112 only for shopping"],0]]],
["hindisandhi","🗣️","Hindi: Sandhi Parichay",[["'Vidyalaya' ka sandhi-vichhed hai…?",["Vidya + alaya","Vi + dyalaya","Vidyal + aya"],0],["Sandhi ka arth hai…?",["Do varnon ka mel","Varnon ka alag hona","Shabd ka ulta"],0],["'Surya + uday' se banta hai…?",["Suryoday","Suryuday","Suryauday"],0]]]
];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — partnership, debentures, demand &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w32l')+`</div></div>`+quizScript(LEARN_LIST,'w32l');

/* ---- Wave 110: final audit is documentation-side; apply() wires counts ---- */
function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('600 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 600 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 600 free everyday tools';
    t.desc='600 free on-device tools with instant search filter: hotel cost per person per night, flight fare per km, extra baggage per kg, trip budget per day, guide fee per person, journey average speed, rest and fuel stops, leave days for a trip and travel insurance per day. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('400 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 400 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 400 free playable games';
    g.desc='400 free browser games with instant search filter: square and cube number sprints, multiple of ten tap, add nine sprint, square perimeter and area, ten percent discount sprint, planet order, rainbow colour and day after tomorrow picks. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Partnership Basics'))l.extra=(l.extra||'')+LEARN;
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/390 games/g,'400 games').replace(/580 on-device tools/g,'600 on-device tools').replace(/580 everyday tools/g,'600 everyday tools').replace(/580 free tools/g,'600 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'400 games').replace(/\d+ free tools/g,'600 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w32'))s.extra=(s.extra||'')+`<script>/*zx-search-w32*/try{IDX.push({t:'Tools — 600 free tools',u:'/tools/'},{t:'Games — 400 playable games',u:'/games/'},{t:'Hotel cost per person calculator',u:'/tools/#w32hotelperperson'},{t:'Trip budget per day calculator',u:'/tools/#w32tripbudgetperday'},{t:'Square number sprint game',u:'/games/#w32gsquare'},{t:'Planet order pick game',u:'/games/#w32gplanetorder'},{t:'Partnership basics quiz',u:'/learn/#w32lpartnership'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
