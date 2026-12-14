'use strict';
/* Infinity 2.0 Waves 147-150 (STAGING): Tools+20 (=800), Games+10 interactive (=500),
   Learn+10 activities, final audit. On-device, estimates labelled, points only,
   no gambling. Production untouched. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B');if(!q)return;if(i>=g[3].length){q.textContent='Done! Score '+score+' / '+g[3].length;b.innerHTML='';return}q.textContent=g[3][i][0];b.innerHTML='';g[3][i][1].forEach(function(o,idx){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){if(idx===g[3][i][2])score++;i++;show()};b.appendChild(btn)})}show()})})();</script>`}

/* ---- Wave 147: Tools +20 = 800 (dhaba / small restaurant cost) ---- */
const TOOL_SPECS=[
['dhabathali','🍛','Dhaba Thali Order Cost',[['Thalis ordered',12],['Charge per thali ₹',140],['Extra rotis ₹',120]],"return 'Thali order ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' at your rates (estimate).'"],
['dhabaday','🍽️','Dhaba Daily Earning Estimate',[['Customers per day',220],['Average bill ₹',160],['Daily material cost ₹',21000]],"return 'Estimated daily earning ≈ ₹'+Math.round(v[0]*v[1]-v[2]).toLocaleString('en-IN')+' before rent and staff (estimate only).'"],
['dhabarent','🏬','Dhaba Rent Per Day',[['Monthly dhaba rent ₹',45000],['Open days per month',30]],"return 'Rent ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per open day.'"],
['lpgdhaba','🔥','Commercial LPG Cylinder Days',[['Cylinders used per month',14],['Price per cylinder ₹',1850]],"return 'LPG ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per month, about ₹'+Math.round(v[0]*v[1]/30).toLocaleString('en-IN')+' a day.'"],
['attaweekly','🌾','Atta Needed Per Week',[['Rotis per day',900],['Atta per roti in grams',35]],"return 'Atta needed ≈ '+(v[0]*v[1]*7/1000).toFixed(1)+' kg per week.'"],
['ricedhaba','🍚','Rice Needed Per Day',[['Rice plates per day',180],['Dry rice per plate in grams',90]],"return 'Dry rice needed ≈ '+(v[0]*v[1]/1000).toFixed(1)+' kg per day.'"],
['chaiurn','☕','Chai Urn Cost Per Cup',[['Milk litres per urn',8],['Milk price per litre ₹',62],['Cups from one urn',90]],"return 'Milk cost alone ≈ ₹'+(v[0]*v[1]/Math.max(1,v[2])).toFixed(2)+' per cup (estimate).'"],
['tableturn','🪑','Restaurant Table Turnover Per Day',[['Tables',18],['Customers per table per day',9]],"return 'About '+(v[0]*v[1])+' customers can be served a day at this turnover.'"],
['waitercost','🧑‍🍳','Waiter Cost Per Customer',[['Monthly waiter salary ₹',18000],['Customers served per month',4500]],"return 'Waiter cost ≈ ₹'+(v[0]/Math.max(1,v[1])).toFixed(2)+' per customer.'"],
['menuprice','📋','Menu Price From Dish Cost',[['Dish making cost ₹',95],['Margin percent you want',60]],"return 'Menu price ≈ ₹'+Math.round(v[0]*(1+v[1]/100)).toLocaleString('en-IN')+' for a '+v[1]+'% margin on cost.'"],
['tandoor','🫓','Tandoor Roti Batch Cost',[['Atta in kg',5],['Atta price per kg ₹',38],['Fuel per batch ₹',140]],"return 'One tandoor batch ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' (estimate).'"],
['vegbasket','🥦','Daily Vegetable Basket Cost',[['Vegetables in kg',65],['Average price per kg ₹',48]],"return 'Vegetables ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per day at your rate.'"],
['paneerdish','🧀','Paneer Dish Cost Per Plate',[['Paneer per plate in grams',80],['Paneer price per kg ₹',420],['Other cost per plate ₹',35]],"return 'Paneer plate cost ≈ ₹'+Math.round(v[0]/1000*v[1]+v[2]).toLocaleString('en-IN')+' (estimate).'"],
['deliveryorder','🛵','Food Delivery Order Net Estimate',[['Order value ₹',650],['Platform commission percent',22],['Packing cost ₹',30]],"return 'You keep ≈ ₹'+Math.round(v[0]*(1-v[1]/100)-v[2]).toLocaleString('en-IN')+' before food cost (estimate).'"],
['fridgedhaba','🧊','Restaurant Fridge Electricity Per Month',[['Fridge power in kW',0.35],['Hours running per day',24],['Electricity rate per unit ₹',9]],"return 'Fridge electricity ≈ ₹'+Math.round(v[0]*v[1]*30*v[2]).toLocaleString('en-IN')+' per month.'"],
['dishwash','🍽️','Dishwashing Cost Per Day',[['Plates washed per day',700],['Water and soap cost per 100 plates ₹',55]],"return 'Dishwashing ≈ ₹'+Math.round(v[0]/100*v[1]).toLocaleString('en-IN')+' per day (estimate).'"],
['dhabacourse','🎓','Cooking Course Payback For Dhaba',[['Course fee ₹',25000],['Extra earning per month ₹',6000]],"return 'Course fee pays back in about '+Math.ceil(v[0]/Math.max(1,v[1]))+' months at your estimate.'"],
['bulkorder','🎉','Bulk Party Food Order Planner',[['Guests',120],['Charge per plate ₹',260],['Sweet extra per plate ₹',40]],"return 'Bulk order ≈ ₹'+Math.round(v[0]*(v[1]+v[2])).toLocaleString('en-IN')+' in total (estimate).'"],
['leftover','♻️','Restaurant Leftover Wastage Cost',[['Leftover plates per day',16],['Cost per plate ₹',85]],"return 'Leftover wastage ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per day, about ₹'+Math.round(v[0]*v[1]*30).toLocaleString('en-IN')+' a month.'"],
['dhababreakeven','⚖️','Dhaba Break-Even Customers Per Day',[['Daily fixed cost ₹',8500],['Profit per customer ₹',55]],"return 'About '+Math.ceil(v[0]/Math.max(1,v[1]))+' customers a day cover fixed costs (estimate).'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 800 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w42'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w42'+s[0]+i,f[0],f[1])}).join('')+btn("w42tool('"+s[0]+"')")+out('w42'+s[0]+'O'));
}).join('')+`</div><script>var W42T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w42tool(id){var s=W42T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w42'+id+i).value)||0);try{document.getElementById('w42'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w42'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 148: Games +10 interactive = 500 ---- */
const SPRINTS=[
['timesnineteen','✖️','Multiply By Nineteen Sprint','Multiply by 19.'],
['divideeleven','➗','Divide By Eleven Sprint','Divide by 11.'],
['add699','➕','Add Six Hundred Ninety Nine Sprint','Add 699.'],
['sub699','➖','Subtract Six Hundred Ninety Nine Sprint','Subtract 699.'],
['paisetorupees','🪙','Paise To Rupees Sprint','How many rupees?'],
['grosspieces','📦','Gross To Pieces Quick Sprint','How many pieces?'],
['leapyeardays','🗓️','Leap Years To Days Sprint','How many days?'],
['dozendozen','🥚','Dozen Dozen Sprint','How many pieces?']
];
const PICKS=[
['multipletwelve','🔢','Multiple Of Twelve Pick','Which one is a multiple of 12?'],
['multiplefifteen','🎯','Multiple Of Fifteen Pick','Which one is a multiple of 15?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 500 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w42g'+g[0],g[1],g[2],`<p id="w42${g[0]}Q">${g[3]}</p><input id="w42${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w42sprintNew('"+g[0]+"')",'▶ New question')+btn("w42sprintCheck('"+g[0]+"')",'Check')+out('w42'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w42g'+g[0],g[1],g[2],`<p id="w42${g[0]}Q">${g[3]}</p><div id="w42${g[0]}B"></div>`+btn("w42pick('"+g[0]+"')",'▶ Start')+out('w42'+g[0]+'O'))}).join('')+
`</div><script>
function w42o(id,t){document.getElementById(id).textContent=t}
var W42SP={};
function w42sprintNew(id){var a,q,ans;
 if(id==='timesnineteen'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 19?';ans=a*19}
 else if(id==='divideeleven'){a=(11+Math.floor(Math.random()*89))*11;q='What is '+a+' ÷ 11?';ans=a/11}
 else if(id==='add699'){a=301+Math.floor(Math.random()*699);q='What is '+a+' + 699?';ans=a+699}
 else if(id==='sub699'){a=900+Math.floor(Math.random()*200);q='What is '+a+' − 699?';ans=a-699}
 else if(id==='paisetorupees'){a=(1+Math.floor(Math.random()*49))*100;q='How many rupees are there in '+a+' paise?';ans=a/100}
 else if(id==='grosspieces'){a=1+Math.floor(Math.random()*9);q='How many pieces are there in '+a+' gross? (1 gross = 144)';ans=a*144}
 else if(id==='leapyeardays'){a=1+Math.floor(Math.random()*9);q='How many days are there in '+a+' leap years?';ans=a*366}
 else{a=1+Math.floor(Math.random()*9);q='How many pieces are there in '+a+' dozen dozen?';ans=a*144}
 W42SP[id]=ans;w42o('w42'+id+'Q',q);document.getElementById('w42'+id+'I').value='';w42o('w42'+id+'O','')}
function w42sprintCheck(id){var v=parseFloat(document.getElementById('w42'+id+'I').value);if(W42SP[id]===undefined){w42o('w42'+id+'O','Tap New question first.');return}w42o('w42'+id+'O',v===W42SP[id]?'✅ Correct!':'❌ Answer was '+W42SP[id]+'. Try a new question.')}
function w42pick(id){var m=id==='multipletwelve'?12:15;var good=m*(2+Math.floor(Math.random()*11));var opts=[good];while(opts.length<4){var x=good+[-2,-1,1,2,3][Math.floor(Math.random()*5)];if(x>0&&opts.indexOf(x)<0&&x%m!==0)opts.push(x)}opts.sort(function(){return Math.random()-0.5});var b=document.getElementById('w42'+id+'B');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){w42o('w42'+id+'O',o===good?'✅ Correct!':'❌ '+good+' was the multiple of '+m+'.')};b.appendChild(btn)});w42o('w42'+id+'O','Pick one.')}
</script>`;

/* ---- Wave 149: Learn +10 activities ---- */
const LEARN_LIST=[
["forfeiture","📄","Accountancy: Share Forfeiture Practice",[["Share forfeiture happens when a shareholder…?",["Fails to pay calls","Pays extra","Sells shares"],0],["Forfeited shares can be…?",["Reissued","Destroyed always","Given free"],0],["Capital reserve arises from…?",["Profit on reissue of forfeited shares","Daily sales","Rent received"],0]]],
["redemptiondebentures","🧾","Accountancy: Redemption Of Debentures",[["Redemption means…?",["Repaying debenture holders","Issuing shares","Paying salary"],0],["Debenture redemption reserve protects…?",["Debenture holders","Only directors","Customers"],0],["Debentures are usually redeemed at…?",["Maturity or earlier terms","Never","Only in loss"],0]]],
["linearprogramming","📐","Statistics: Linear Programming Basics",[["Objective function is usually to…?",["Maximise profit or minimise cost","Draw a circle","Find mode"],0],["Constraints show…?",["Limits like resources","Only answers","No limits"],0],["Feasible region is where…?",["All constraints are satisfied","No constraint holds","Profit is zero"],0]]],
["probabilitypractice","🎲","Statistics: Probability Practice",[["Probability of a sure event is…?",["1","0","Half"],0],["Probability always lies between…?",["0 and 1","1 and 10","-1 and 1"],0],["Two events that cannot happen together are…?",["Mutually exclusive","Independent always","Certain"],0]]],
["consumerbehaviour","🛒","Economics: Consumer Behaviour Practice",[["Utility means…?",["Satisfaction from a good","Price of a good","Weight of a good"],0],["Law of diminishing marginal utility says extra units give…?",["Less extra satisfaction","More always","Equal always"],0],["Indifference curve shows combinations with…?",["Equal satisfaction","Equal price","Equal weight"],0]]],
["productioncost","🏭","Economics: Production And Cost Practice",[["Fixed cost…?",["Does not change with output in short run","Changes per unit always","Is zero"],0],["Variable cost changes with…?",["Level of output","Only rent","Only time"],0],["Average cost = total cost ÷ …?",["Output","Price","Profit"],0]]],
["financialmarkets","📈","Business: Financial Markets Practice",[["Primary market deals with…?",["New securities","Only old shares","Goods"],0],["SEBI regulates…?",["Securities market in India","Railways","Post offices"],0],["Stock exchange helps in…?",["Liquidity of securities","Making goods","Transport"],0]]],
["marketingmanagement","📣","Business: Marketing Management Practice",[["Marketing mix includes…?",["Product, price, place, promotion","Only price","Only product"],0],["Branding helps in…?",["Identifying a product","Hiding quality","Raising cost only"],0],["Advertising is a form of…?",["Promotion","Production","Transport"],0]]],
["hindichhand","📚","Hindi: Chhand Practice",[["Doha me kul charan hote hain…?",["Char (2 pankti, 4 charan)","Do","Chhah"],0],["Chaupai ke har charan me matra hoti hain…?",["16","11","24"],0],["Chhand me 'yati' ka arth hai…?",["Viraam / rukna","Tez bolna","Gaana"],0]]],
["englishnarration","✍️","English: Narration Practice",[["Direct: He said, “I am busy.” Indirect: He said that he…?",["was busy","is busy yesterday","busy"],0],["“Please help me,” she said. Indirect uses…?",["requested","ordered angrily","asked question"],0],["In indirect speech, 'today' often becomes…?",["that day","tomorrow","yesterday"],0]]]
];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — forfeiture, probability, financial markets &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w42l')+`</div></div>`+quizScript(LEARN_LIST,'w42l');

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('800 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 800 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 800 free everyday tools';
    t.desc='800 free on-device tools with instant search filter: dhaba thali order cost, dhaba daily earning and rent per day, commercial LPG, atta and rice needed, chai urn cost, table turnover, menu price, tandoor batch and paneer plate cost. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('500 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 500 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 500 free playable games';
    g.desc='500 free browser games with instant search filter: multiply by nineteen, divide by eleven, add and subtract six hundred ninety nine, paise to rupees, gross to pieces, leap years to days, multiple of twelve and fifteen picks. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Share Forfeiture Practice'))l.extra=(l.extra||'')+LEARN;
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/490 games/g,'500 games').replace(/780 on-device tools/g,'800 on-device tools').replace(/780 everyday tools/g,'800 everyday tools').replace(/780 free tools/g,'800 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'500 games').replace(/\d+ free tools/g,'800 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w42'))s.extra=(s.extra||'')+`<script>/*zx-search-w42*/try{IDX.push({t:'Tools — 800 free tools',u:'/tools/'},{t:'Games — 500 playable games',u:'/games/'},{t:'Dhaba thali order cost calculator',u:'/tools/#w42dhabathali'},{t:'Dhaba daily earning calculator',u:'/tools/#w42dhabaday'},{t:'Bulk party food order planner',u:'/tools/#w42bulkorder'},{t:'Multiply by nineteen sprint game',u:'/games/#w42gtimesnineteen'},{t:'Multiple of fifteen pick game',u:'/games/#w42gmultiplefifteen'},{t:'Share forfeiture practice',u:'/learn/'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
