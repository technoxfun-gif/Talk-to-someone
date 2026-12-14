'use strict';
/* Infinity 2.0 Waves 111-114 (STAGING): Tools+20 (=620), Games+10 interactive (=410),
   Communities+6 pages (=100), Assistants+10 (=80). On-device, estimates labelled,
   points only, no gambling, honest zero-crowd community copy. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 111: Tools +20 = 620 (garden & farm cost metrics, titles unique) ---- */
const TOOL_SPECS=[
['seedpacket','🌱','Seed Packet Cost Per Plant',[['Seed packet price ₹',60],['Seeds in packet',100],['Germination percent',80]],"var g=v[1]*v[2]/100;return g>0?'About '+Math.round(g)+' plants may sprout — seed cost ≈ ₹'+(v[0]/g).toFixed(2)+' per plant (estimate).':'Check seeds and germination.'"],
['potsoil','🪴','Potting Soil Needed For Pots',[['Number of pots',12],['Soil per pot litres',6],['Soil bag size litres',20]],"return v[2]>0?'You need about '+Math.ceil(v[0]*v[1]/v[2])+' bags ('+(v[0]*v[1])+' litres total).':'Bag size must be above 0.'"],
['compost','♻️','Compost Bin Fill Days',[['Bin capacity litres',80],['Kitchen waste per day litres',2.5]],"return v[1]>0?'Bin fills in about '+Math.round(v[0]/v[1])+' days at this rate.':'Daily waste must be above 0.'"],
['wateringcan','🚿','Watering Can Refills For Garden',[['Plants to water',24],['Water per plant litres',0.5],['Can capacity litres',5]],"return v[2]>0?'Total water '+(v[0]*v[1])+' litres — about '+Math.ceil(v[0]*v[1]/v[2])+' can refills.':'Can capacity must be above 0.'"],
['fertiliserplant','🧪','Fertiliser Cost Per Plant',[['Fertiliser bag price ₹',450],['Bag weight kg',10],['Dose per plant grams',20]],"var plants=v[1]*1000/v[2];return v[2]>0?'One bag covers about '+Math.round(plants)+' plants — ≈ ₹'+(v[0]/plants).toFixed(2)+' per plant.':'Dose must be above 0.'"],
['harvestplant','🍅','Harvest Value Per Plant (Your Rate)',[['Harvest per plant kg',4],['Your selling rate ₹ per kg',30],['Plants grown',15]],"return 'Harvest ≈ '+(v[0]*v[2])+' kg, value ≈ ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' at your rate (estimate, not a promise).'"],
['vegbed','🥬','Vegetable Bed Plants That Fit',[['Bed length ft',10],['Bed width ft',4],['Spacing per plant ft',1]],"return v[2]>0?'About '+Math.floor(v[0]/v[2])*Math.floor(v[1]/v[2])+' plants fit at this spacing.':'Spacing must be above 0.'"],
['terracepots','🏠','Terrace Garden Pots Weight',[['Number of pots',20],['Wet weight per pot kg',9],['Terrace safe extra load kg',300]],"var w=v[0]*v[1];return 'Total wet weight ≈ '+w+' kg — '+(w<=v[2]?'within':'ABOVE')+' your stated safe load of '+v[2]+' kg. When unsure, ask a civil engineer.'"],
['dripemitters','💧','Drip Irrigation Emitters Needed',[['Rows of plants',6],['Plants per row',18],['Emitters per plant',1]],"return 'You need about '+Math.round(v[0]*v[1]*v[2])+' emitters, plus a few spares.'"],
['mulchbags','🍂','Mulch Bags For Garden Beds',[['Bed area sq ft',120],['Coverage per mulch bag sq ft',18]],"return v[1]>0?'About '+Math.ceil(v[0]/v[1])+' mulch bags for one layer.':'Coverage must be above 0.'"],
['rainbarrel','🌧️','Rain Barrel Water Days',[['Barrel capacity litres',200],['Garden water use per day litres',25]],"return v[1]>0?'A full barrel lasts about '+(v[0]/v[1]).toFixed(1)+' days of watering.':'Daily use must be above 0.'"],
['cowfeed','🐄','Cow Feed Cost Per Day',[['Dry fodder kg per day',6],['Fodder rate ₹ per kg',8],['Concentrate kg per day',2],['Concentrate rate ₹ per kg',28]],"return 'Feed ≈ ₹'+Math.round(v[0]*v[1]+v[2]*v[3])+' per cow per day at your rates (estimate).'"],
['goatfeed','🐐','Goat Feed Cost Per Month',[['Feed per goat per day ₹',35],['Number of goats',8],['Days in month',30]],"return 'Feed ≈ ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' per month for '+v[1]+' goats.'"],
['poultryegg','🥚','Poultry Feed Cost Per Egg',[['Feed cost per hen per month ₹',180],['Eggs per hen per month',20]],"return v[1]>0?'Feed cost ≈ ₹'+(v[0]/v[1]).toFixed(2)+' per egg (feed only, not full cost).':'Eggs must be above 0.'"],
['milkvalue','🥛','Daily Milk Value (Your Rate)',[['Milk per day litres',14],['Your rate ₹ per litre',42]],"return 'Milk value ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per day, about ₹'+Math.round(v[0]*v[1]*30).toLocaleString('en-IN')+' in 30 days at your rate.'"],
['tractorhire','🚜','Tractor Hire Cost For Field',[['Field size acres',3],['Hire rate ₹ per acre',1200]],"return 'Tractor hire ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at your rate.'"],
['ploughing','🌾','Ploughing Cost Per Acre Share',[['Total ploughing bill ₹',7500],['Field size acres',2.5]],"return v[1]>0?'Ploughing = ₹'+Math.round(v[0]/v[1]).toLocaleString('en-IN')+' per acre.':'Acres must be above 0.'"],
['seedperacre','🌰','Seed Needed For Field',[['Field size acres',4],['Seed rate kg per acre',12]],"return 'You need about '+(v[0]*v[1])+' kg of seed at this rate. Confirm rate for your crop and variety.'"],
['croptransport','🛻','Crop Transport Cost Per Quintal',[['Transport bill ₹',3600],['Crop quantity quintals',18]],"return v[1]>0?'Transport = ₹'+Math.round(v[0]/v[1])+' per quintal.':'Quantity must be above 0.'"],
['mandicharges','🧺','Mandi Charges Estimate (Your Rate)',[['Crop sale value ₹',85000],['Commission percent',2],['Other charges ₹',1200]],"return 'Charges ≈ ₹'+Math.round(v[0]*v[1]/100+v[2]).toLocaleString('en-IN')+' — you keep about ₹'+Math.round(v[0]-v[0]*v[1]/100-v[2]).toLocaleString('en-IN')+' (your rates, estimate).'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 620 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w33'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w33'+s[0]+i,f[0],f[1])}).join('')+btn("w33tool('"+s[0]+"')")+out('w33'+s[0]+'O'));
}).join('')+`</div><script>var W33T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w33tool(id){var s=W33T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w33'+id+i).value)||0);try{document.getElementById('w33'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w33'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 112: Games +10 interactive = 410 ---- */
const SPRINTS=[
['triperim','🔺','Triangle Perimeter Sprint','Perimeter in cm?'],
['rectarea','▭','Rectangle Area Sprint','Area in cm²?'],
['cuberoot','🧊','Cube Root Sprint','Cube root?'],
['subnine','9️⃣','Subtract Nine Sprint','Subtract 9.'],
['halfof','½','Half Of The Number Sprint','Half of it?'],
['quarterof','¼','Quarter Of The Number Sprint','One quarter?'],
['halfprice','🏷️','Half Price Sprint','Price after 50% off in ₹?']
];
const PICKS=[
['monthnum','🗓️','Month Number Pick','Which month is number…?'],
['direction','🧭','Opposite Direction Pick','Opposite direction?'],
['continent','🌏','Continent Pick','Which continent is it in?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 410 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w33g'+g[0],g[1],g[2],`<p id="w33${g[0]}Q">${g[3]}</p><input id="w33${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w33sprintNew('"+g[0]+"')",'▶ New question')+btn("w33sprintCheck('"+g[0]+"')",'Check')+out('w33'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w33g'+g[0],g[1],g[2],`<p id="w33${g[0]}Q">${g[3]}</p><div id="w33${g[0]}B"></div>`+btn("w33pick('"+g[0]+"')",'▶ Start')+out('w33'+g[0]+'O'))}).join('')+
`</div><script>
function w33o(id,t){document.getElementById(id).textContent=t}
var W33SP={};
function w33sprintNew(id){var a,b,q,ans;
 if(id==='triperim'){a=3+Math.floor(Math.random()*20);b=3+Math.floor(Math.random()*20);var c=3+Math.floor(Math.random()*20);q='A triangle has sides '+a+', '+b+' and '+c+' cm. Perimeter in cm?';ans=a+b+c}
 else if(id==='rectarea'){a=3+Math.floor(Math.random()*23);b=2+Math.floor(Math.random()*18);q='A rectangle is '+a+' cm by '+b+' cm. Area in cm²?';ans=a*b}
 else if(id==='cuberoot'){a=2+Math.floor(Math.random()*11);q='What is the cube root of '+(a*a*a)+'?';ans=a}
 else if(id==='subnine'){a=20+Math.floor(Math.random()*980);q='What is '+a+' − 9?';ans=a-9}
 else if(id==='halfof'){a=(3+Math.floor(Math.random()*200))*2;q='What is half of '+a+'?';ans=a/2}
 else if(id==='quarterof'){a=(3+Math.floor(Math.random()*150))*4;q='What is one quarter of '+a+'?';ans=a/4}
 else{a=(2+Math.floor(Math.random()*99))*20;q='An item costs ₹'+a+'. After 50% discount, price in ₹?';ans=a/2}
 W33SP[id]=ans;w33o('w33'+id+'Q',q);document.getElementById('w33'+id+'I').value='';w33o('w33'+id+'O','')}
function w33sprintCheck(id){if(W33SP[id]===undefined){w33o('w33'+id+'O','Press New question first.');return}var v=parseFloat(document.getElementById('w33'+id+'I').value);w33o('w33'+id+'O',v===W33SP[id]?'🎉 Correct — '+W33SP[id]+'!':'❌ It is '+W33SP[id]+'.')}
var W33MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
var W33DIR=[['North','South'],['East','West'],['North-East','South-West'],['North-West','South-East']];
var W33CONT=[['India','Asia'],['Brazil','South America'],['Egypt','Africa'],['France','Europe'],['Canada','North America'],['Australia','Oceania'],['Japan','Asia'],['Kenya','Africa'],['Chile','South America'],['Norway','Europe']];
var W33PS={};
function w33pick(id){var ans,opts,q;
 if(id==='monthnum'){var i=Math.floor(Math.random()*12);ans=W33MONTHS[i];q='Which month is month number '+(i+1)+' of the year?';opts=[ans];while(opts.length<4){var o=W33MONTHS[Math.floor(Math.random()*12)];if(opts.indexOf(o)<0)opts.push(o)}}
 else if(id==='direction'){var d=W33DIR[Math.floor(Math.random()*W33DIR.length)];var flip=Math.random()<.5;ans=flip?d[1]:d[0];q='What is the opposite direction of '+(flip?d[0]:d[1])+'?';opts=['North','South','East','West','North-East','South-West','North-West','South-East'].filter(function(x){return x===ans||Math.random()<.5}).slice(0,4);if(opts.indexOf(ans)<0)opts[0]=ans}
 else{var c=W33CONT[Math.floor(Math.random()*W33CONT.length)];ans=c[1];q=c[0]+' is in which continent?';opts=[ans];var all=['Asia','Africa','Europe','North America','South America','Oceania'];while(opts.length<4){var o2=all[Math.floor(Math.random()*all.length)];if(opts.indexOf(o2)<0)opts.push(o2)}}
 opts.sort(function(){return Math.random()-.5});W33PS[id]=W33PS[id]||0;
 w33o('w33'+id+'Q',q);var box=document.getElementById('w33'+id+'B');box.innerHTML='';
 opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){if(o===ans){W33PS[id]++;w33o('w33'+id+'O','✅ Correct! Score '+W33PS[id])}else w33o('w33'+id+'O','❌ Answer: '+ans)};box.appendChild(b)})}
</script>`;

/* ---- Wave 113: Communities +6 pages = 100 ---- */
const NEW_COMMUNITIES=[
['coin-collecting','Coin Collecting','🪙','Coin Collecting','Old coins, commemorative issues and collection care.','Identifying coins, safe storage, and spotting fakes. No buying/selling pressure, no price promises.'],
['stamp-collecting','Stamp Collecting','📮','Stamp Collecting','Philately — stamps, first day covers and postal history.','Themes to collect, album care, and reading stamp catalogues.'],
['soap-making','Soap Making','🧼','Soap Making','Handmade soap, melt-and-pour and natural ingredients.','Beginner recipes, moulds, curing and skin-safety basics.'],
['candle-making','Candle Making','🕯️','Candle Making','Scented, soy and festival candles made at home.','Wax types, wick sizing, fragrance loads and fire safety.'],
['terrarium','Terrarium & Bottle Gardens','🌿','Terrarium','Mini glass gardens, moss jars and closed ecosystems.','Layering, plant choices, light and watering balance.'],
['speedcubing','Speedcubing','🧩','Speedcubing','Rubik’s cube solving, algorithms and personal bests.','Beginner method, finger tricks, cube care and friendly races.']
];

/* ---- Wave 114: Assistants +10 = 80 ---- */
const ASSIST_SPECS=[
['hostelleave','🏫','Hostel Leave Application','Name, days, reason — e.g. Aarav, 3 days, family function'],
['buspass','🚌','Bus Pass Application Helper','Name, route, class/job — e.g. Priya, MG Road to College, Class 11'],
['librarybook','📚','Library Book Request','Book + author, your name — e.g. Wings of Fire, A. P. J. Abdul Kalam, Rohan'],
['sportsday','🏃','Sports Day Speech Helper','School/event, chief guest — e.g. annual sports day, District Sports Officer'],
['scienceproject','🔬','Science Project Explanation','Project name + what it does — e.g. rainwater harvesting model, saves roof water'],
['poemtopic','✒️','Poem Starter On A Topic','Topic + mood — e.g. monsoon, happy'],
['storymoral','📖','Story With Moral Writer','Moral + characters — e.g. honesty, a shopkeeper and a boy'],
['anchoring','🎤','Anchoring Script Helper','Event + first item — e.g. annual day, welcome dance'],
['prizedist','🏆','Prize Distribution Speech','Event + principal name — e.g. prize distribution, Principal Sharma'],
['debateboth','⚖️','Debate For And Against','Topic — e.g. mobile phones in school']
];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 80 total</h2><p>Honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w33a'+s[0],s[1],s[2],`<textarea id="w33a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w33assist('"+s[0]+"')",'✨ Generate')+out('w33a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w33assist(id){var v=document.getElementById('w33a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,—-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts.slice(1).join(', ');var cap=function(s){return s.charAt(0).toUpperCase()+s.slice(1)};var out='';
if(id==='hostelleave')out='To,\\nThe Hostel Warden,\\n\\nSubject: Application for leave\\n\\nRespected Sir/Madam,\\nI, '+cap(a)+', respectfully request leave'+(b?' for '+b:'')+'. I will complete all missed work after returning. Kindly grant me leave.\\n\\nYours obediently,\\n'+cap(a);
else if(id==='buspass')out='To,\\nThe Depot Manager,\\n\\nSubject: Application for student bus pass\\n\\nRespected Sir/Madam,\\nI, '+cap(a)+(b?', '+b:'')+', request a monthly bus pass for my daily travel. I have attached my ID proof and photo. Kindly issue the pass.\\n\\nThank you,\\n'+cap(a);
else if(id==='librarybook')out='Respected Librarian,\\n\\nI would like to request the book \\u201c'+cap(a)+'\\u201d'+(b?' ('+b+')':'')+' for our library. Many students want to read it. Please add it to the next purchase list if possible.\\n\\nThank you.';
else if(id==='sportsday')out='Sports Day Speech\\n\\nGood morning everyone. Welcome to our '+a+(b?', graced by '+b:'')+'. Sports teach us discipline, teamwork and never giving up. Let us play fair, cheer loud and give our best. Best of luck to all participants! 🏃';
else if(id==='scienceproject')out='My Science Project: '+cap(a)+'\\n\\nAim: To show '+(b?b:'how this idea works in daily life')+'.\\nHow it works: [explain in 3 simple steps].\\nUse: It helps people save time, money or resources.\\nConclusion: Small science ideas can solve real problems.';
else if(id==='poemtopic')out='A poem on '+a+(b?' ('+b+' mood)':'')+':\\n\\nWhen '+a+' comes to my door,\\nMy heart begins to sing once more.\\nThe world looks new, the sky looks wide,\\nWith hope and joy on every side.\\n\\n[Add your own 4 lines to finish it!]';
else if(id==='storymoral')out='Story — Moral: '+cap(a)+'\\n\\nOnce there lived '+(b?b:'a kind old man and a young boy')+'. One day a small choice tested them. They chose the right path even when it was hard, and everyone around them learned something good.\\n\\nMoral: '+cap(a)+' always wins in the end.';
else if(id==='anchoring')out='Anchoring Script — '+cap(a)+'\\n\\nGood morning everyone! A warm welcome to '+a+'. We begin our programme with '+(b?b:'the first performance')+'. Please give a big round of applause! 👏\\n\\n[After the item] Thank you for that wonderful performance. Next, we have…';
else if(id==='prizedist')out='Prize Distribution Speech\\n\\nRespected '+(b?cap(b):'Principal')+', teachers and dear friends, welcome to our '+a+'. Today we honour hard work, discipline and talent. Congratulations to all prize winners — keep shining! 🏆';
else if(id==='debateboth')out='Debate: '+cap(a)+'\\n\\n✅ FOR: It helps people learn, stay connected and save time when used wisely.\\n❌ AGAINST: It can distract, waste time and harm health if there is no limit.\\n⚖️ Conclusion: The answer is balance — clear rules and self-control.';
document.getElementById('w33a'+id+'O').textContent=out;}
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('620 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 620 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 620 free everyday tools';
    t.desc='620 free on-device tools with instant search filter: seed cost per plant, potting soil, compost days, fertiliser per plant, harvest value, drip emitters, rain barrel days, cow and goat feed cost, milk value, tractor hire, seed per acre and mandi charges. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('410 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 410 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 410 free playable games';
    g.desc='410 free browser games with instant search filter: triangle perimeter, rectangle area, cube root, subtract nine, half and quarter sprints, half price, month number, opposite direction and continent pick. No download, no login.';
  }
  const a=SEO_PAGES['/assistants/'];
  if(a&&!(a.extra||'').includes('80 total')){
    a.extra=(a.extra||'')+ASSIST;
    a.title='ZEProX AI Assistants — 80 Instant On-Device Helpers';
    a.h1='🤖 AI Assistants — 80 instant helpers';
    a.desc='80 free instant assistants on your device: hostel leave and bus pass applications, library book request, sports day and prize distribution speeches, science project explanation, poem and story starters, anchoring script and debate points. Honest rule-based helpers, not an LLM.';
  }
  const ai=SEO_PAGES['/ai/'];
  if(ai&&ai.extra)ai.extra=ai.extra.replace(/70 instant assistants/g,'80 instant assistants').replace(/70 free instant assistants/g,'80 free instant assistants');
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('100 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 6 new communities — 100 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' community →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 100 free interest communities: cricket, gaming, music, anime, coin and stamp collecting, soap and candle making, terrariums, speedcubing and more. Anonymous rooms, no login. Adults 18+.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/400 games/g,'410 games').replace(/600 on-device tools/g,'620 on-device tools').replace(/600 everyday tools/g,'620 everyday tools').replace(/600 free tools/g,'620 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'410 games').replace(/\d+ free tools/g,'620 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w33'))s.extra=(s.extra||'')+`<script>/*zx-search-w33*/try{IDX.push({t:'Tools — 620 free tools',u:'/tools/'},{t:'Games — 410 playable games',u:'/games/'},{t:'AI Assistants — 80 instant helpers',u:'/assistants/'},{t:'Communities — 100 interest communities',u:'/communities/'},{t:'Seed cost per plant calculator',u:'/tools/#w33seedpacket'},{t:'Cow feed cost per day calculator',u:'/tools/#w33cowfeed'},{t:'Cube root sprint game',u:'/games/#w33gcuberoot'},{t:'Continent pick game',u:'/games/#w33gcontinent'},{t:'Speedcubing community',u:'/communities/speedcubing/'},{t:'Coin collecting community',u:'/communities/coin-collecting/'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
