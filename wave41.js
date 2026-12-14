'use strict';
/* Infinity 2.0 Waves 143-146 (STAGING): Tools+20 (=780), Games+10 interactive (=490),
   Communities+10 pages (=140), Assistants+10 (=110). On-device, estimates labelled,
   points only, no gambling, honest zero-crowd communities, rule-based assistants. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 143: Tools +20 = 780 (bakery / sweet shop cost) ---- */
const TOOL_SPECS=[
['birthdaycake','🎂','Birthday Cake Order Cost',[['Cake weight in kg',1.5],['Charge per kg ₹',650],['Decoration charge ₹',250]],"return 'Birthday cake ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' at your rates (estimate).'"],
['cakeperguest','🍰','Cake Cost Per Guest',[['Total cake cost ₹',1800],['Guests',30]],"return 'Cake ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per guest.'"],
['breadbatch','🍞','Bread Batch Ingredient Cost',[['Flour in kg',10],['Flour cost per kg ₹',42],['Yeast and other cost ₹',180]],"return 'One bread batch ingredients ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' (estimate).'"],
['loafcost','🥖','Cost Per Bread Loaf',[['Batch ingredient cost ₹',600],['Loaves from batch',24],['Oven fuel per batch ₹',150]],"return 'Cost ≈ ₹'+((v[0]+v[2])/Math.max(1,v[1])).toFixed(2)+' per loaf.'"],
['bakeryday','🧁','Bakery Daily Earning Estimate',[['Customers per day',140],['Average bill ₹',180],['Daily material cost ₹',9800]],"return 'Estimated daily earning ≈ ₹'+Math.round(v[0]*v[1]-v[2]).toLocaleString('en-IN')+' before rent and staff (estimate only).'"],
['bakeryrent','🏬','Bakery Rent Per Day',[['Monthly bakery rent ₹',30000],['Open days per month',28]],"return 'Rent ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per open day.'"],
['sweetbox','🍬','Sweet Box Packing Cost',[['Sweet boxes',200],['Box cost each ₹',28],['Ribbon and sticker each ₹',7]],"return 'Sweet box packing ≈ ₹'+Math.round(v[0]*(v[1]+v[2])).toLocaleString('en-IN')+' in total.'"],
['mithaikilo','🪔','Mithai Order Cost By Kilo',[['Mithai in kg',8],['Charge per kg ₹',560],['Delivery charge ₹',200]],"return 'Mithai order ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' including delivery.'"],
['cookiesbatch','🍪','Cookie Batch Profit Estimate',[['Cookies baked',120],['Selling price each ₹',35],['Batch cost ₹',1900]],"return 'If all sell, profit ≈ ₹'+Math.round(v[0]*v[1]-v[2]).toLocaleString('en-IN')+' per batch (estimate).'"],
['ovenelectric','🔌','Bakery Oven Electricity Cost Per Day',[['Oven power in kW',6],['Hours used per day',7],['Electricity rate per unit ₹',9]],"return 'Oven electricity ≈ ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' per day.'"],
['cakedelivery','🛵','Cake Home Delivery Charge Estimate',[['Distance in km',6],['Charge per km ₹',22],['Base charge ₹',50]],"return 'Delivery ≈ ₹'+Math.round(v[2]+v[0]*v[1]).toLocaleString('en-IN')+' at your rates.'"],
['bakingcourse','🎓','Baking Course Payback',[['Course fee ₹',30000],['Extra earning per month ₹',7000]],"return 'Course fee pays back in about '+Math.ceil(v[0]/Math.max(1,v[1]))+' months at your estimate.'"],
['eggscost','🥚','Eggs Cost For A Baking Day',[['Egg trays needed',6],['Price per tray of 30 ₹',195]],"return 'Eggs ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' for the day ('+(v[0]*30)+' eggs).'"],
['creamcost','🍦','Whipping Cream Cost Per Cake',[['Cream used per cake in litres',0.6],['Cream price per litre ₹',420]],"return 'Cream ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per cake.'"],
['wastagebakery','♻️','Bakery Unsold Wastage Cost',[['Unsold items per day',18],['Cost per item ₹',45]],"return 'Unsold wastage ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per day, about ₹'+Math.round(v[0]*v[1]*30).toLocaleString('en-IN')+' a month.'"],
['festivalsweets','🎆','Festival Sweet Order Planner',[['Gift boxes needed',150],['Sweets per box in grams',500],['Charge per kg ₹',620]],"return 'You need about '+(v[0]*v[1]/1000)+' kg sweets, costing ≈ ₹'+Math.round(v[0]*v[1]/1000*v[2]).toLocaleString('en-IN')+'.'"],
['bakerhelper','🧑‍🍳','Bakery Helper Cost Per Order',[['Monthly helper salary ₹',16000],['Orders per month',900]],"return 'Helper cost ≈ ₹'+(v[0]/Math.max(1,v[1])).toFixed(2)+' per order.'"],
['cakemargin','📈','Cake Selling Price From Cost',[['Cake making cost ₹',520],['Margin percent you want',45]],"return 'Selling price ≈ ₹'+Math.round(v[0]*(1+v[1]/100)).toLocaleString('en-IN')+' for a '+v[1]+'% margin on cost.'"],
['samosabatch','🥟','Samosa Batch Cost Per Piece',[['Batch ingredient cost ₹',850],['Samosas in batch',100],['Frying oil cost ₹',220]],"return 'Cost ≈ ₹'+((v[0]+v[2])/Math.max(1,v[1])).toFixed(2)+' per samosa.'"],
['bakerybreakeven','⚖️','Bakery Daily Break Even Sales',[['Daily fixed cost ₹',6500],['Average profit per customer ₹',85]],"return 'About '+Math.ceil(v[0]/Math.max(1,v[1]))+' customers a day cover fixed costs (estimate).'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 780 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w41'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w41'+s[0]+i,f[0],f[1])}).join('')+btn("w41tool('"+s[0]+"')")+out('w41'+s[0]+'O'));
}).join('')+`</div><script>var W41T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w41tool(id){var s=W41T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w41'+id+i).value)||0);try{document.getElementById('w41'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w41'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 144: Games +10 interactive = 490 ---- */
const SPRINTS=[
['timeseighteen','✖️','Multiply By Eighteen Sprint','Multiply by 18.'],
['divideten','➗','Divide By Ten Sprint','Divide by 10.'],
['add599','➕','Add Five Hundred Ninety Nine Sprint','Add 599.'],
['sub599','➖','Subtract Five Hundred Ninety Nine Sprint','Subtract 599.'],
['decadestoyears','🗓️','Decades To Years Sprint','How many years?'],
['yardstofeet','📏','Yards To Feet Sprint','How many feet?'],
['centuriestoyears','🏛️','Centuries To Years Sprint','How many years?'],
['kilogramstograms','⚖️','Kilograms To Grams Quick Sprint','How many grams?']
];
const PICKS=[
['multiplenine','9️⃣','Multiple Of Nine Pick','Which one is a multiple of 9?'],
['multipleeleven','🔢','Multiple Of Eleven Pick','Which one is a multiple of 11?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 490 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w41g'+g[0],g[1],g[2],`<p id="w41${g[0]}Q">${g[3]}</p><input id="w41${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w41sprintNew('"+g[0]+"')",'▶ New question')+btn("w41sprintCheck('"+g[0]+"')",'Check')+out('w41'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w41g'+g[0],g[1],g[2],`<p id="w41${g[0]}Q">${g[3]}</p><div id="w41${g[0]}B"></div>`+btn("w41pick('"+g[0]+"')",'▶ Start')+out('w41'+g[0]+'O'))}).join('')+
`</div><script>
function w41o(id,t){document.getElementById(id).textContent=t}
var W41SP={};
function w41sprintNew(id){var a,q,ans;
 if(id==='timeseighteen'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 18?';ans=a*18}
 else if(id==='divideten'){a=(11+Math.floor(Math.random()*89))*10;q='What is '+a+' ÷ 10?';ans=a/10}
 else if(id==='add599'){a=401+Math.floor(Math.random()*599);q='What is '+a+' + 599?';ans=a+599}
 else if(id==='sub599'){a=800+Math.floor(Math.random()*200);q='What is '+a+' − 599?';ans=a-599}
 else if(id==='decadestoyears'){a=1+Math.floor(Math.random()*12);q='How many years are there in '+a+' decades?';ans=a*10}
 else if(id==='yardstofeet'){a=2+Math.floor(Math.random()*18);q='How many feet are there in '+a+' yards? (1 yard = 3 feet)';ans=a*3}
 else if(id==='centuriestoyears'){a=1+Math.floor(Math.random()*9);q='How many years are there in '+a+' centuries?';ans=a*100}
 else{a=1+Math.floor(Math.random()*19);q='How many grams are there in '+a+' kilograms?';ans=a*1000}
 W41SP[id]=ans;w41o('w41'+id+'Q',q);document.getElementById('w41'+id+'I').value='';w41o('w41'+id+'O','')}
function w41sprintCheck(id){if(W41SP[id]===undefined){w41o('w41'+id+'O','Press New question first.');return}var v=parseFloat(document.getElementById('w41'+id+'I').value);w41o('w41'+id+'O',v===W41SP[id]?'🎉 Correct — '+W41SP[id]+'!':'❌ It is '+W41SP[id]+'.')}
var W41PS={};
function w41pick(id){var k=id==='multiplenine'?9:11;var ans=String((11+Math.floor(Math.random()*39))*k);var q='Which of these numbers is a multiple of '+k+'?';var opts=[ans];while(opts.length<4){var d=String(21+Math.floor(Math.random()*479));if(+d%k!==0&&opts.indexOf(d)<0)opts.push(d)}
 opts.sort(function(){return Math.random()-0.5});W41PS[id]=ans;w41o('w41'+id+'Q',q);w41o('w41'+id+'O','');
 var box=document.getElementById('w41'+id+'B');box.innerHTML='';
 opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){w41o('w41'+id+'O',o===W41PS[id]?'🎉 Correct!':'❌ Answer: '+W41PS[id])};box.appendChild(b)})}
</script>`;

/* ---- Wave 145: Communities +10 pages = 140 (Indian dance forms) ---- */
const NEW_COMMUNITIES=[
['kathak','Kathak','💃','Kathak','Kathak footwork, spins and storytelling practice.','Tatkar basics, chakkars, tukdas and ghungroo care.'],
['bharatanatyam','Bharatanatyam','🪔','Bharatanatyam','Bharatanatyam adavus, mudras and araimandi practice.','Basic adavus, hastas, posture and practice routines.'],
['kuchipudi','Kuchipudi','🎭','Kuchipudi','Kuchipudi dance drama, expressions and footwork.','Tarangam basics, abhinaya and costume traditions.'],
['odissi','Odissi','🌺','Odissi','Odissi tribhangi posture, mudras and temple dance heritage.','Chauka stance, basic steps and repertoire talk.'],
['manipuri','Manipuri','🌸','Manipuri','Manipuri Raas Leela grace, costume and gentle movements.','Potloi costume, hand gestures and devotional themes.'],
['mohiniyattam','Mohiniyattam','🦢','Mohiniyattam','Mohiniyattam flowing movements and Kerala tradition.','Swaying steps, expressions and kasavu costume care.'],
['kathakali','Kathakali','👺','Kathakali','Kathakali makeup, expressions and Kerala story dance.','Chutti makeup, eye movements and famous plays.'],
['sattriya','Sattriya','🛕','Sattriya','Sattriya dance from Assam monasteries and Krishna stories.','Basic steps, costume and sattra traditions.'],
['bhangra','Bhangra','🥁','Bhangra','Bhangra energy, dhol beats and Punjabi folk dance.','Basic steps, stamina tips and wedding dance practice.'],
['garba','Garba','🪔','Garba','Garba circles, dandiya sticks and Navratri dance practice.','Basic steps, spins, songs and festive outfit ideas.']
];

/* ---- Wave 146: Assistants +10 = 110 (bakery messages) ---- */
const ASSIST_SPECS=[
['cakeorder','🎂','Cake Order Confirmation','Customer name, cake, date — e.g. Rahul, chocolate 1 kg, Sunday 5 pm'],
['cakeready','✅','Cake Ready Pickup Message','Customer name, bakery name — e.g. Priya, Sweet Home Bakery'],
['bakeryoffer','🏷️','Bakery Offer Message Writer','Item, offer, last date — e.g. cookies, buy 1 get 1, Sunday'],
['newbake','🆕','New Bakery Item Launch','Item, bakery name — e.g. mango cheesecake, Sweet Home Bakery'],
['sweetorder','🍬','Festival Sweet Order Message','Festival, last order date — e.g. Diwali, 20 October'],
['bakeryreview','⭐','Bakery Review Request','Customer name, bakery name — e.g. Priya, Sweet Home Bakery'],
['bulkorder','📦','Bulk Cake Order Reply','Customer name, quantity — e.g. Sharma ji, 50 snack boxes'],
['bakeryvacancy','🧑‍🍳','Bakery Helper Vacancy Notice','Bakery name, timing — e.g. Sweet Home Bakery, 8 am to 6 pm'],
['egglessnote','🌿','Eggless Cake Options Message','Bakery name, flavours — e.g. Sweet Home Bakery, vanilla, pineapple, chocolate'],
['bakerythanks','🙏','Bakery Thank You Message','Customer name, bakery name — e.g. Priya, Sweet Home Bakery']
];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 110 total</h2><p>Honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w41a'+s[0],s[1],s[2],`<textarea id="w41a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w41assist('"+s[0]+"')",'✨ Generate')+out('w41a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w41assist(id){var v=document.getElementById('w41a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,—-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts.slice(1).join(', ');function cap(s){return s.charAt(0).toUpperCase()+s.slice(1)}var out='';
if(id==='cakeorder')out='Namaste '+cap(a)+' ji 🙏\\n\\nYour cake order is confirmed'+(b?' ('+b+')':'')+'. 🎂 We will keep it fresh and ready on time. Please call us if you need any change in design or message on the cake.';
else if(id==='cakeready')out='Namaste '+cap(a)+' ji 🙏\\n\\nYour cake is ready for pickup at '+(b?cap(b):'our bakery')+'. 🎂 Please collect it within a few hours so it stays fresh. Thank you!';
else if(id==='bakeryoffer')out='✨ Bakery Offer! ✨\\n\\n'+cap(a)+(b?' — '+b:'')+'.\\nFresh from the oven, limited stock. Visit us today! 🧁';
else if(id==='newbake')out='🆕 New at '+(b?cap(b):'our bakery')+'!\\n\\n'+cap(a)+' is now available, baked fresh every morning. Come and taste it today! 🍰';
else if(id==='sweetorder')out='🪔 '+cap(a)+' sweet orders are open!\\n\\nBook your mithai and gift boxes early'+(b?' — last order date: '+b:'')+'. Fresh, pure and made with love. Message us to order! 🍬';
else if(id==='bakeryreview')out='Namaste '+cap(a)+' ji 🙏\\n\\nThank you for ordering from '+(b?cap(b):'our bakery')+'. If you liked the taste, please share a few words of review — it helps our small bakery a lot! ⭐';
else if(id==='bulkorder')out='Namaste '+cap(a)+' ji 🙏\\n\\nThank you for your bulk order enquiry'+(b?' ('+b+')':'')+'. We will share the best price and delivery time shortly. Please share the date and delivery address.';
else if(id==='bakeryvacancy')out='🧑‍🍳 Vacancy\\n\\n'+cap(a)+' needs a bakery helper'+(b?' ('+b+')':'')+'. Please visit with your ID proof. Salary as per experience, freshers can also apply.';
else if(id==='egglessnote')out='🌿 100% eggless cakes available at '+cap(a)+'!\\n\\nPopular flavours: '+(b||'vanilla, pineapple and chocolate')+'.\\nMade fresh on order — message us to book your cake! 🎂';
else if(id==='bakerythanks')out='Dear '+cap(a)+',\\n\\nThank you for choosing '+(b?cap(b):'our bakery')+'. We hope every bite made you smile! 💖 Visit again soon.';
document.getElementById('w41a'+id+'O').textContent=out;}
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('780 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 780 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 780 free everyday tools';
    t.desc='780 free on-device tools with instant search filter: birthday cake order cost, cake per guest, bread batch and loaf cost, bakery daily earning and rent per day, sweet box packing, mithai by kilo, cookie profit, oven electricity and cake delivery. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('490 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 490 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 490 free playable games';
    g.desc='490 free browser games with instant search filter: multiply by eighteen, divide by ten, add and subtract five hundred ninety nine, decades to years, yards to feet, centuries to years, kilograms to grams, multiple of nine and eleven picks. No download, no login, no gambling.';
  }
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('140 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 140 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' community →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 140 free interest communities: cricket, gaming, music, anime, Kathak, Bharatanatyam, Kuchipudi, Odissi, Manipuri, Mohiniyattam, Kathakali, Sattriya, Bhangra and Garba. Anonymous rooms, no login. Adults 18+.';
  }
  const a=SEO_PAGES['/assistants/'];
  if(a&&!(a.extra||'').includes('110 total')){
    a.extra=(a.extra||'')+ASSIST;
    a.title='ZEProX AI Assistants — 110 Instant On-Device Helpers';
    a.h1='🤖 AI Assistants — 110 instant helpers';
    a.desc='110 free instant assistants on your device: cake order confirmations, cake ready pickup messages, bakery offers, new item launches, festival sweet orders, review requests, bulk order replies and eggless cake messages. Honest rule-based helpers, not an LLM. No login.';
  }
  const ai=SEO_PAGES['/ai/'];
  if(ai&&ai.extra)ai.extra=ai.extra.replace(/100 instant assistants/g,'110 instant assistants').replace(/100 free instant assistants/g,'110 free instant assistants');
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/480 games/g,'490 games').replace(/760 on-device tools/g,'780 on-device tools').replace(/760 everyday tools/g,'780 everyday tools').replace(/760 free tools/g,'780 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'490 games').replace(/\d+ free tools/g,'780 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w41'))s.extra=(s.extra||'')+`<script>/*zx-search-w41*/try{IDX.push({t:'Tools — 780 free tools',u:'/tools/'},{t:'Games — 490 playable games',u:'/games/'},{t:'Communities — 140 interest communities',u:'/communities/'},{t:'AI Assistants — 110 instant helpers',u:'/assistants/'},{t:'Birthday cake order cost calculator',u:'/tools/#w41birthdaycake'},{t:'Bakery daily earning calculator',u:'/tools/#w41bakeryday'},{t:'Festival sweet order planner',u:'/tools/#w41festivalsweets'},{t:'Multiply by eighteen sprint game',u:'/games/#w41gtimeseighteen'},{t:'Multiple of eleven pick game',u:'/games/#w41gmultipleeleven'},{t:'Kathak community',u:'/communities/kathak/'},{t:'Garba community',u:'/communities/garba/'},{t:'Cake order confirmation helper',u:'/assistants/#w41acakeorder'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
