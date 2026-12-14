'use strict';
/* Infinity 2.0 Waves 115-118 (STAGING): Tools+20 (=640), Games+10 interactive (=420),
   Learn+10, Stories+2 (=14). On-device, estimates labelled, points only, no gambling. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B'),o=document.getElementById('${prefix}'+g[0]+'O');if(i>=g[3].length){q.textContent='🏁 Score '+score+'/'+g[3].length;b.innerHTML='<button class="u-btn">Play again</button>';b.querySelector('button').onclick=function(){i=0;score=0;show()};o.textContent='';return}var item=g[3][i];q.textContent=(i+1)+'. '+item[0];b.innerHTML=item[1].map(function(c,j){return '<button class="u-btn" data-j="'+j+'">'+c+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var ok=+btn.dataset.j===item[2];if(ok)score++;o.textContent=ok?'✅ Correct!':'❌ Answer: '+item[1][item[2]];i++;setTimeout(show,650)}})}show()})})();</script>`}

/* ---- Wave 115: Tools +20 = 640 (home service & repair cost, titles unique) ---- */
const TOOL_SPECS=[
['plumbervisit','🔧','Plumber Visit Cost Estimate',[['Visit charge ₹',350],['Labour hours',2],['Labour rate ₹ per hour',300],['Parts cost ₹',450]],"return 'Plumber visit ≈ ₹'+Math.round(v[0]+v[1]*v[2]+v[3]).toLocaleString('en-IN')+' at your rates (estimate).'"],
['electricianvisit','⚡','Electrician Visit Cost Estimate',[['Visit charge ₹',300],['Points to repair',4],['Rate per point ₹',150]],"return 'Electrician visit ≈ ₹'+Math.round(v[0]+v[1]*v[2]).toLocaleString('en-IN')+' at your rates. Switch off mains before any repair.'"],
['roompainting','🎨','One Room Painting Cost',[['Wall area sq ft',420],['Painting rate ₹ per sq ft',22],['Paint cans needed',2],['Price per can ₹',1450]],"return 'Painting one room ≈ ₹'+Math.round(v[0]*v[1]+v[2]*v[3]).toLocaleString('en-IN')+' (labour + paint, estimate).'"],
['pestcontrol','🐜','Pest Control Cost Per Visit',[['Home size sq ft',1100],['Rate ₹ per sq ft',3.5],['Visits per year',2]],"return 'Pest control ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per visit, ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' per year at your rate.'"],
['acservice','❄️','AC Service Yearly Cost',[['Service charge per AC ₹',650],['Number of ACs',2],['Services per year',2]],"return 'AC servicing ≈ ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' per year for '+v[1]+' ACs.'"],
['fridgerepair','🧊','Fridge Repair Budget Planner',[['Fridge age years',6],['Expected repair bill ₹',3800],['New fridge price ₹',32000]],"var pct=v[2]>0?v[1]/v[2]*100:0;return 'Repair is about '+pct.toFixed(0)+'% of a new fridge price. Many people repair if under ~30% and the fridge is not very old — your call.'"],
['washerservice','🫧','Washing Machine Service Cost',[['Service charge ₹',550],['Spare parts ₹',900],['Services per year',1]],"return 'Washing machine upkeep ≈ ₹'+Math.round((v[0]+v[1])*v[2]).toLocaleString('en-IN')+' per year at your rates.'"],
['geyserservice','♨️','Geyser Service And Safety Check Cost',[['Service charge ₹',500],['Heating element ₹',750],['Number of geysers',2]],"return 'Geyser service ≈ ₹'+Math.round((v[0]+v[1])*v[2]).toLocaleString('en-IN')+' total. Always get the safety valve checked.'"],
['chimneyclean','🍳','Kitchen Chimney Cleaning Cost',[['Cleaning charge ₹',900],['Filter replacement ₹',600],['Cleanings per year',2]],"return 'Chimney cleaning ≈ ₹'+Math.round((v[0]+v[1])*v[2]).toLocaleString('en-IN')+' per year at your rates.'"],
['sofaclean','🛋️','Sofa Shampoo Cleaning Cost',[['Sofa seats',5],['Rate per seat ₹',280]],"return 'Sofa cleaning ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' for a '+v[0]+'-seater at your rate.'"],
['carpetshampoo','🧶','Carpet Shampoo Cost By Area',[['Carpet area sq ft',90],['Rate ₹ per sq ft',14]],"return 'Carpet shampoo ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at your rate.'"],
['curtainwash','🪟','Curtain Washing Cost Estimate',[['Number of curtains',8],['Rate per curtain ₹',120]],"return 'Curtain washing ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' total at your rate.'"],
['purifierfilter','💧','Water Purifier Filter Yearly Cost',[['Filter set price ₹',2400],['Months one set lasts',8]],"return v[1]>0?'Filters cost ≈ ₹'+Math.round(v[0]*12/v[1]).toLocaleString('en-IN')+' per year at this change interval.':'Months must be above 0.'"],
['inverterbattery','🔋','Inverter Battery Replacement Saving',[['New battery price ₹',16500],['Months until replacement',24]],"return v[1]>0?'Save about ₹'+Math.round(v[0]/v[1]).toLocaleString('en-IN')+' per month to be ready in '+v[1]+' months.':'Months must be above 0.'"],
['societymaint','🏢','Society Maintenance Per Sq Ft',[['Monthly maintenance ₹',3850],['Flat area sq ft',1100]],"return v[1]>0?'Maintenance = ₹'+(v[0]/v[1]).toFixed(2)+' per sq ft per month.':'Area must be above 0.'"],
['deepclean','🧹','Home Deep Cleaning Cost',[['Home size sq ft',1200],['Rate ₹ per sq ft',6]],"return 'Deep cleaning ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at your rate.'"],
['windowclean','🪞','Window Cleaning Cost Estimate',[['Number of windows',10],['Rate per window ₹',90]],"return 'Window cleaning ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' total at your rate.'"],
['tankclean','🛢️','Water Tank Cleaning Cost',[['Tank capacity litres',1500],['Rate ₹ per 1000 litres',650]],"return 'Tank cleaning ≈ ₹'+Math.round(v[0]/1000*v[1]).toLocaleString('en-IN')+' at your rate.'"],
['dogfoodmonth','🐕','Dog Food Cost Per Month',[['Dry food kg per month',9],['Rate ₹ per kg',320],['Treats and extras ₹',600]],"return 'Dog food ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' per month at your rates.'"],
['petboarding','🐾','Pet Boarding Cost For Trip',[['Boarding rate per day ₹',700],['Trip days',6],['Number of pets',1]],"return 'Pet boarding ≈ ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' for the trip at your rate.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 640 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w34'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w34'+s[0]+i,f[0],f[1])}).join('')+btn("w34tool('"+s[0]+"')")+out('w34'+s[0]+'O'));
}).join('')+`</div><script>var W34T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w34tool(id){var s=W34T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w34'+id+i).value)||0);try{document.getElementById('w34'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w34'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 116: Games +10 interactive = 420 ---- */
const SPRINTS=[
['timeseleven','✖️','Multiply By Eleven Sprint','Multiply by 11.'],
['quarterprice','🏷️','Price After 25 Percent Off Sprint','Price after 25% off in ₹?'],
['averagetwo','⚖️','Average Of Two Numbers Sprint','Average?'],
['sumseries','➕','Sum One To N Sprint','Sum 1 to n?'],
['weekstodays','🗓️','Weeks To Days Sprint','How many days?'],
['hourstominutes','⏰','Hours To Minutes Sprint','How many minutes?'],
['kmtometres','📏','Kilometres To Metres Sprint','How many metres?'],
['kgtograms','⚖️','Kilograms To Grams Sprint','How many grams?']
];
const PICKS=[
['primepick','🔢','Prime Number Pick','Which one is prime?'],
['seasonmonth','🌦️','Season Month Pick (India)','Which season is it in?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 420 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w34g'+g[0],g[1],g[2],`<p id="w34${g[0]}Q">${g[3]}</p><input id="w34${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w34sprintNew('"+g[0]+"')",'▶ New question')+btn("w34sprintCheck('"+g[0]+"')",'Check')+out('w34'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w34g'+g[0],g[1],g[2],`<p id="w34${g[0]}Q">${g[3]}</p><div id="w34${g[0]}B"></div>`+btn("w34pick('"+g[0]+"')",'▶ Start')+out('w34'+g[0]+'O'))}).join('')+
`</div><script>
function w34o(id,t){document.getElementById(id).textContent=t}
var W34SP={};
function w34sprintNew(id){var a,b,q,ans;
 if(id==='timeseleven'){a=12+Math.floor(Math.random()*88);q='What is '+a+' × 11?';ans=a*11}
 else if(id==='quarterprice'){a=(2+Math.floor(Math.random()*49))*40;q='An item costs ₹'+a+'. After 25% discount, price in ₹?';ans=a*0.75}
 else if(id==='averagetwo'){a=10+Math.floor(Math.random()*90);b=a+2*Math.floor(Math.random()*30);q='What is the average of '+a+' and '+b+'?';ans=(a+b)/2}
 else if(id==='sumseries'){a=5+Math.floor(Math.random()*16);q='What is 1 + 2 + … + '+a+'?';ans=a*(a+1)/2}
 else if(id==='weekstodays'){a=2+Math.floor(Math.random()*51);q='How many days are there in '+a+' weeks?';ans=a*7}
 else if(id==='hourstominutes'){a=2+Math.floor(Math.random()*23);q='How many minutes are there in '+a+' hours?';ans=a*60}
 else if(id==='kmtometres'){a=2+Math.floor(Math.random()*98);q='How many metres are there in '+a+' kilometres?';ans=a*1000}
 else{a=2+Math.floor(Math.random()*48);q='How many grams are there in '+a+' kilograms?';ans=a*1000}
 W34SP[id]=ans;w34o('w34'+id+'Q',q);document.getElementById('w34'+id+'I').value='';w34o('w34'+id+'O','')}
function w34sprintCheck(id){if(W34SP[id]===undefined){w34o('w34'+id+'O','Press New question first.');return}var v=parseFloat(document.getElementById('w34'+id+'I').value);w34o('w34'+id+'O',v===W34SP[id]?'🎉 Correct — '+W34SP[id]+'!':'❌ It is '+W34SP[id]+'.')}
var W34PRIMES=[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97];
var W34SEASON=[['January','Winter'],['May','Summer'],['July','Monsoon'],['October','Post-monsoon'],['December','Winter'],['April','Summer'],['August','Monsoon'],['November','Post-monsoon']];
var W34PS={};
function w34pick(id){var ans,opts,q;
 if(id==='primepick'){ans=String(W34PRIMES[Math.floor(Math.random()*W34PRIMES.length)]);q='Which of these numbers is a prime number?';opts=[ans];while(opts.length<4){var c=String(4+Math.floor(Math.random()*96));if(W34PRIMES.indexOf(+c)<0&&opts.indexOf(c)<0)opts.push(c)}}
 else{var s=W34SEASON[Math.floor(Math.random()*W34SEASON.length)];ans=s[1];q='In most of India, '+s[0]+' falls in which season?';opts=['Winter','Summer','Monsoon','Post-monsoon']}
 opts.sort(function(){return Math.random()-.5});W34PS[id]=W34PS[id]||0;
 w34o('w34'+id+'Q',q);var box=document.getElementById('w34'+id+'B');box.innerHTML='';
 opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){if(o===ans){W34PS[id]++;w34o('w34'+id+'O','✅ Correct! Score '+W34PS[id])}else w34o('w34'+id+'O','❌ Answer: '+ans)};box.appendChild(b)})}
</script>`;

/* ---- Wave 117: Learn +10 ---- */
const LEARN_LIST=[
["accountequation","🧮","Accountancy: Accounting Equation",[["Assets = Liabilities + …?",["Expenses","Capital","Sales"],1],["Buying goods for cash: assets…?",["Increase only","Decrease only","One asset up, another down — total same"],2],["Capital increases with…?",["Drawings","Profit","Expenses"],1]]],
["cashbudget","💵","Accountancy: Cash Budget",[["Cash budget forecasts…?",["Cash receipts and payments","Only profit","Share prices"],0],["Opening cash balance is…?",["Ignored","The starting point","Always zero"],1],["A cash deficit means…?",["Extra profit","Need to arrange funds","No sales"],1]]],
["eoq","📦","Business: Economic Order Quantity",[["EOQ balances ordering cost with…?",["Carrying cost","Selling price","Rent"],0],["Ordering more often raises…?",["Carrying cost","Ordering cost","Profit always"],1],["EOQ helps decide…?",["How much to order at once","Whom to hire","Office colour"],0]]],
["breakevenlearn","🎯","Business: Break-Even Point",[["At break-even, profit is…?",["Maximum","Zero","Negative"],1],["Contribution = Sales − …?",["Fixed cost","Variable cost","Tax"],1],["Higher fixed cost means break-even units…?",["Fall","Stay same","Rise"],2]]],
["marketingmix","📣","Business: Marketing Mix",[["The 4 Ps are Product, Price, Place and…?",["Promotion","People only","Profit"],0],["Price skimming means starting price is…?",["Very low","High","Free"],1],["Distribution channel moves goods from producer to…?",["Bank","Consumer","Government"],1]]],
["ecommercelearn","🛒","Business: E-Commerce Basics",[["B2C means business sells to…?",["Another business","Consumer","Government"],1],["A payment gateway helps…?",["Accept online payments","Deliver parcels","Design logos"],0],["COD stands for…?",["Cash on delivery","Card on demand","Cost of dispatch"],0]]],
["insurancelearn","☂️","Business: Insurance Principles",[["Insurance works on the principle of…?",["Gambling","Sharing of risk","Guaranteed profit"],1],["Premium is paid by the…?",["Insurer","Insured","Bank"],1],["Utmost good faith means…?",["Hiding facts","Disclosing all material facts","Paying extra"],1]]],
["warehousing","🏭","Business: Warehousing",[["Warehouses mainly provide…?",["Storage and time utility","Loans","Advertising"],0],["Bonded warehouses store goods…?",["Before customs duty is paid","Only for farmers","Free forever"],0],["Cold storage is used for…?",["Perishable goods","Steel","Books only"],0]]],
["transportmodes","🚚","Business: Modes Of Transport",[["Cheapest mode for bulky goods over long distance is often…?",["Air","Waterways","Courier"],1],["Railways suit…?",["Heavy goods over land","Door-to-door parcels only","Overseas trade"],0],["Pipelines transport…?",["Passengers","Oil and gas","Letters"],1]]],
["hindiupsarg","🗣️","Hindi: Upsarg Aur Pratyay",[["'Prayog' me upsarg hai…?",["Pra","Yog","Pray"],0],["Shabd ke ant me judne wala ansh hai…?",["Upsarg","Pratyay","Sandhi"],1],["'Sundarta' me pratyay hai…?",["Sundar","Ta","Sun"],1]]]
];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — accounting equation, EOQ, marketing &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w34l')+`</div></div>`+quizScript(LEARN_LIST,'w34l');

/* ---- Wave 118: Stories +2 = 14 adventures ---- */
const STORIES_DATA={
banyantree:{title:'🌳 The Banyan Tree Post Office',nodes:{
start:{t:'At the edge of Meera’s village stands a banyan so old that a tiny post office box hangs from its lowest branch. Nobody remembers who put it there.',c:[['Open the box','box'],['Ask the tea-stall uncle','uncle']]},
box:{t:'Inside is one yellow envelope, addressed in pencil: “For whoever needs courage today.”',c:[['Open it','letter'],['Take it to school','school']]},
uncle:{t:'“Ah, that box,” uncle says, pouring chai. “People leave letters for strangers. Take one when you need it, leave one when you can.”',c:[['Open the box','box'],['Write a letter first','write']]},
letter:{t:'The letter reads: “Dear stranger, the exam / job / journey will go better than you fear. Drink water. Sleep early. You have done this before.” Meera laughs — she has a maths test tomorrow.',c:[['Keep the letter','keep'],['Leave a reply','reply']]},
school:{t:'Her teacher reads the address aloud and the whole class goes quiet. “Who needs courage today?” Three hands rise slowly.',c:[['Give it to your friend','friend'],['Open it together','letter']]},
write:{t:'Meera borrows a pen and writes on the back of a bill: “Dear stranger, the mangoes will ripen. Be patient with trees and with yourself.”',c:[['Put it in the box','end1']]},
keep:{t:'She keeps the letter in her geometry box. In the exam hall, her hands stop shaking by question two.',c:[['After the exam, return to the tree','reply']]},
reply:{t:'That evening Meera leaves her own letter: “Dear stranger, I was scared yesterday and it turned out fine. Your turn.”',c:[['Hang it in the box','end2']]},
friend:{t:'Her friend Kabir reads it twice, then stands straighter. “Okay,” he says. “Let’s go give that test our best.”',c:[['Walk to class together','end3']]},
end1:{t:'A week later, someone has added a line under hers: “The mangoes ripened. Thank you.” The banyan keeps its secrets and shares its courage. THE END 🌟',c:[['Read again','start']]},
end2:{t:'The box is never empty for long now. The village has a post office with no stamps, no fees — and perfect delivery. THE END 🌟',c:[['Read again','start']]},
end3:{t:'Both of them pass. Kabir leaves the next letter himself, addressed to “whoever needs courage today.” THE END 🌟',c:[['Read again','start']]}
}},
riverferry:{title:'⛵ The Last Ferry Of The Day',nodes:{
start:{t:'Arjun reaches the river ghat at sunset, just as the ferryman unties the last boat. His sister’s wedding is across the river, tonight.',c:[['Run and shout','run'],['Help push the boat','help']]},
run:{t:'“Wait!” The ferryman squints. “One more, then. But the river is in a mood — hold the lantern.”',c:[['Hold the lantern high','lantern'],['Sit quietly','quiet']]},
help:{t:'Arjun wades in and pushes. The ferryman nods approvingly. “Strong arms. You can row the second oar.”',c:[['Row together','row'],['Ask about the river','river']]},
lantern:{t:'The lantern light dances on black water. Mid-river, the boat slows — a sandbank, invisible in the dark.',c:[['Lean left as told','lean'],['Jump out and push','push']]},
quiet:{t:'Arjun sits still, listening to the oars. An old woman beside him shares roasted peanuts. “Wedding?” she asks. He nods, and she smiles like she knows everything.',c:[['Reach the far bank','bank']]},
row:{t:'Rowing in rhythm, they cross faster than the current expects. “You have done this before,” the ferryman says. “Only in dreams,” Arjun grins.',c:[['Reach the far bank','bank']]},
river:{t:'“The river gives and the river tests,” the ferryman says. “Tonight she tests. Row.”',c:[['Row together','row']]},
lean:{t:'Everyone leans left; the boat slides free with a soft sigh of sand. The far bank lights are close now.',c:[['Reach the far bank','bank']]},
push:{t:'Arjun jumps in — the water is only knee-deep. He pushes, the boat floats free, and everyone claps as he climbs back, dripping and proud.',c:[['Reach the far bank','bank']]},
bank:{t:'Music drifts from the wedding hall. Arjun runs up the steps, shoes squeaking, just as the varmala begins. His sister spots him and laughs with relief.',c:[['Join the celebration','end1'],['Thank the ferryman first','thanks']]},
thanks:{t:'Arjun runs back to the ghat. The ferryman waves off the extra coins. “Bring me wedding sweets tomorrow. That is the fare.”',c:[['Promise and run back','end2']]},
end1:{t:'He dances in wet shoes until midnight. Some journeys test you; this one delivered him exactly on time. THE END 🌟',c:[['Read again','start']]},
end2:{t:'Next morning, a box of laddoos crosses the river on the first ferry — the sweetest fare the river has ever carried. THE END 🌟',c:[['Read again','start']]}
}}
};
const STORIES=CSS+`<div class="card"><h2>🆕 2 new interactive stories — 14 adventures</h2><p>Original ZEProX choose-your-own-adventures. Your choices steer the ending; replay for different endings.</p><div class="u-grid">`+
Object.keys(STORIES_DATA).map(function(k){return card('w34story-'+k,'📖',STORIES_DATA[k].title.replace(/^\S+\s/,''),'<p id="w34story-'+k+'T"></p><div id="w34story-'+k+'B"></div>')}).join('')+
`</div></div><script>var W34ST=${JSON.stringify(STORIES_DATA)};
Object.keys(W34ST).forEach(function(k){function show(node){var n=W34ST[k].nodes[node];document.getElementById('w34story-'+k+'T').textContent=n.t;var b=document.getElementById('w34story-'+k+'B');b.innerHTML='';n.c.forEach(function(c){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=c[0];btn.onclick=function(){show(c[1])};b.appendChild(btn)})}show('start')});
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('640 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 640 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 640 free everyday tools';
    t.desc='640 free on-device tools with instant search filter: plumber and electrician visit cost, room painting, pest control, AC and geyser service, sofa and carpet cleaning, purifier filters, society maintenance, deep cleaning, dog food and pet boarding. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('420 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 420 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 420 free playable games';
    g.desc='420 free browser games with instant search filter: multiply by eleven, price after 25 percent off, average of two numbers, sum one to n, weeks to days, hours to minutes, unit conversions, prime number and season picks. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Accounting Equation'))l.extra=(l.extra||'')+LEARN;
  const st=SEO_PAGES['/stories/'];
  if(st&&!(st.extra||'').includes('14 adventures')){
    st.extra=(st.extra||'')+STORIES;
    st.desc='Free original interactive stories where you choose the ending — 14 adventures including The Banyan Tree Post Office and The Last Ferry Of The Day — plus prompts, riddles and clean jokes. No login.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/410 games/g,'420 games').replace(/620 on-device tools/g,'640 on-device tools').replace(/620 everyday tools/g,'640 everyday tools').replace(/620 free tools/g,'640 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'420 games').replace(/\d+ free tools/g,'640 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w34'))s.extra=(s.extra||'')+`<script>/*zx-search-w34*/try{IDX.push({t:'Tools — 640 free tools',u:'/tools/'},{t:'Games — 420 playable games',u:'/games/'},{t:'Plumber visit cost calculator',u:'/tools/#w34plumbervisit'},{t:'Room painting cost calculator',u:'/tools/#w34roompainting'},{t:'Dog food cost per month calculator',u:'/tools/#w34dogfoodmonth'},{t:'Multiply by eleven sprint game',u:'/games/#w34gtimeseleven'},{t:'Prime number pick game',u:'/games/#w34gprimepick'},{t:'Accounting equation practice',u:'/learn/#w34laccountequation'},{t:'The Banyan Tree Post Office story',u:'/stories/#w34story-banyantree'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
