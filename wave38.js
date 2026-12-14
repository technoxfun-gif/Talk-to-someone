'use strict';
/* Infinity 2.0 Waves 131-134 (STAGING): Tools+20 (=720), Games+10 interactive (=460),
   Learn+10 activities, Assistants+10 (=100). On-device, estimates labelled,
   points only, no gambling, honest rule-based assistants (not an LLM). */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B'),o=document.getElementById('${prefix}'+g[0]+'O');if(i>=g[3].length){q.textContent='🏁 Score '+score+'/'+g[3].length;b.innerHTML='<button class="u-btn">Play again</button>';b.querySelector('button').onclick=function(){i=0;score=0;show()};o.textContent='';return}var item=g[3][i];q.textContent=(i+1)+'. '+item[0];b.innerHTML=item[1].map(function(c,j){return '<button class="u-btn" data-j="'+j+'">'+c+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var ok=+btn.dataset.j===item[2];if(ok)score++;o.textContent=ok?'✅ Correct!':'❌ Answer: '+item[1][item[2]];i++;setTimeout(show,650)}})}show()})})();</script>`}

/* ---- Wave 131: Tools +20 = 720 (beauty parlour / salon cost, titles unique) ---- */
const TOOL_SPECS=[
['bridalmakeup','👰','Bridal Makeup Package Cost',[['Makeup charge ₹',12000],['Hairstyle and draping ₹',3000],['Trial session ₹',1500]],"return 'Bridal package ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' at your rates (estimate).'"],
['partymakeup','💄','Party Makeup Total Cost',[['Makeup charge ₹',1800],['Hairstyle ₹',700],['Lashes and extras ₹',300]],"return 'Party makeup ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' in total.'"],
['facialmonth','🧖','Facial Cost Per Month',[['Charge per facial ₹',900],['Facials per month',2]],"return 'Facials ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per month.'"],
['hairspa','💆','Hair Spa Yearly Cost',[['Charge per session ₹',1200],['Sessions per year',6]],"return 'Hair spa ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per year.'"],
['haircolour','🎨','Hair Colour Total Cost',[['Colour service ₹',2500],['Touch-up per visit ₹',900],['Touch-ups per year',4]],"return 'First year hair colour ≈ ₹'+Math.round(v[0]+v[1]*v[2]).toLocaleString('en-IN')+' (estimate).'"],
['threadwax','✨','Threading And Waxing Monthly Cost',[['Threading per visit ₹',60],['Threading visits per month',3],['Waxing per month ₹',600]],"return 'Threading and waxing ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' per month.'"],
['manipedi','💅','Manicure Pedicure Combo Cost',[['Manicure ₹',500],['Pedicure ₹',700],['Combo discount ₹',200]],"return 'Combo ≈ ₹'+Math.round(Math.max(0,v[0]+v[1]-v[2])).toLocaleString('en-IN')+' after discount.'"],
['parlourrent','🏬','Beauty Parlour Rent Per Day',[['Monthly parlour rent ₹',18000],['Open days per month',26]],"return 'Rent ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per open day (estimate).'"],
['parlourday','💇','Parlour Daily Earning Estimate',[['Clients per day',14],['Average bill per client ₹',650],['Product cost per day ₹',1800]],"return 'Estimated daily earning ≈ ₹'+Math.round(v[0]*v[1]-v[2]).toLocaleString('en-IN')+' before rent and staff (estimate only).'"],
['chairoccupancy','🪑','Salon Chair Occupancy Percentage',[['Chairs in salon',5],['Busy chair-hours per day',26],['Open hours per day',10]],"return 'Chair occupancy ≈ '+(v[1]/Math.max(1,v[0]*v[2])*100).toFixed(1)+'% of available chair time.'"],
['productclient','🧴','Product Cost Per Salon Client',[['Monthly product cost ₹',22000],['Clients per month',380]],"return 'Product cost ≈ ₹'+(v[0]/Math.max(1,v[1])).toFixed(2)+' per client.'"],
['staffclient','🧑‍🤝‍🧑','Staff Salary Cost Per Client',[['Monthly staff salary ₹',65000],['Clients per month',380]],"return 'Staff cost ≈ ₹'+(v[0]/Math.max(1,v[1])).toFixed(2)+' per client.'"],
['beautycourse','🎓','Beautician Course Fee Payback',[['Course fee ₹',45000],['Extra earning per month ₹',9000]],"return 'Course fee pays back in about '+Math.ceil(v[0]/Math.max(1,v[1]))+' months at your estimate.'"],
['homeservice','🏠','Home Beauty Service Travel Cost',[['Travel distance km',8],['Cost per km ₹',18],['Service charge ₹',1500]],"return 'Home service total ≈ ₹'+Math.round(v[2]+v[0]*v[1]*2).toLocaleString('en-IN')+' including return travel (estimate).'"],
['bridalmehndi','🌿','Bridal Mehndi Cost Estimate',[['Mehndi artist charge ₹',5100],['Guest mehndi per person ₹',250],['Guests',12]],"return 'Bridal plus guest mehndi ≈ ₹'+Math.round(v[0]+v[1]*v[2]).toLocaleString('en-IN')+' (estimate).'"],
['shampoobottle','🫧','Shampoo Bottle Lasting Days',[['Bottle size in ml',650],['Used per wash in ml',12],['Washes per week',3]],"return 'One bottle lasts about '+Math.floor(v[0]/Math.max(1,v[1])/(v[2]/7))+' days at this use.'"],
['salonelectric','💡','Salon Electricity Cost Per Day',[['Units used per day',28],['Rate per unit ₹',9]],"return 'Electricity ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per day at your rate.'"],
['appointmentslots','📅','Salon Appointment Slots Per Day',[['Chairs',5],['Open hours',10],['Average service minutes',45]],"return 'About '+Math.floor(v[0]*v[1]*60/Math.max(5,v[2]))+' appointment slots fit in a day.'"],
['packagesaving','🎁','Beauty Package Saving Calculator',[['Separate services total ₹',4200],['Package price ₹',3300]],"return 'Package saves ₹'+Math.round(Math.max(0,v[0]-v[1])).toLocaleString('en-IN')+' ('+(Math.max(0,v[0]-v[1])/Math.max(1,v[0])*100).toFixed(1)+'%) if you use every service.'"],
['keratin','🌟','Keratin Treatment Yearly Cost',[['Treatment charge ₹',6000],['Months it lasts',5],['Special shampoo per month ₹',400]],"return 'Keratin care ≈ ₹'+Math.round(v[0]*(12/Math.max(1,v[1]))+v[2]*12).toLocaleString('en-IN')+' per year (estimate).'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 720 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w38'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w38'+s[0]+i,f[0],f[1])}).join('')+btn("w38tool('"+s[0]+"')")+out('w38'+s[0]+'O'));
}).join('')+`</div><script>var W38T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w38tool(id){var s=W38T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w38'+id+i).value)||0);try{document.getElementById('w38'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w38'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 132: Games +10 interactive = 460 ---- */
const SPRINTS=[
['timesfifteen','✖️','Multiply By Fifteen Sprint','Multiply by 15.'],
['divideseven','➗','Divide By Seven Sprint','Divide by 7.'],
['add299','➕','Add Two Hundred Ninety Nine Sprint','Add 299.'],
['sub299','➖','Subtract Two Hundred Ninety Nine Sprint','Subtract 299.'],
['weekstominutes','🗓️','Weeks To Minutes Sprint','How many minutes?'],
['cmtometres','📏','Centimetres To Metres Sprint','How many metres?'],
['acrestosqft','🌾','Acres To Square Feet Sprint','How many square feet?'],
['grosstopieces','📦','Gross To Pieces Sprint','How many pieces?']
];
const PICKS=[
['multiplesix','6️⃣','Multiple Of Six Pick','Which one is a multiple of 6?'],
['squarepick','🟩','Perfect Square Pick','Which one is a perfect square?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 460 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w38g'+g[0],g[1],g[2],`<p id="w38${g[0]}Q">${g[3]}</p><input id="w38${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w38sprintNew('"+g[0]+"')",'▶ New question')+btn("w38sprintCheck('"+g[0]+"')",'Check')+out('w38'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w38g'+g[0],g[1],g[2],`<p id="w38${g[0]}Q">${g[3]}</p><div id="w38${g[0]}B"></div>`+btn("w38pick('"+g[0]+"')",'▶ Start')+out('w38'+g[0]+'O'))}).join('')+
`</div><script>
function w38o(id,t){document.getElementById(id).textContent=t}
var W38SP={};
function w38sprintNew(id){var a,q,ans;
 if(id==='timesfifteen'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 15?';ans=a*15}
 else if(id==='divideseven'){a=(11+Math.floor(Math.random()*89))*7;q='What is '+a+' ÷ 7?';ans=a/7}
 else if(id==='add299'){a=301+Math.floor(Math.random()*699);q='What is '+a+' + 299?';ans=a+299}
 else if(id==='sub299'){a=500+Math.floor(Math.random()*500);q='What is '+a+' − 299?';ans=a-299}
 else if(id==='weekstominutes'){a=1+Math.floor(Math.random()*8);q='How many minutes are there in '+a+' weeks?';ans=a*10080}
 else if(id==='cmtometres'){a=(2+Math.floor(Math.random()*48))*100;q='How many metres are there in '+a+' centimetres?';ans=a/100}
 else if(id==='acrestosqft'){a=1+Math.floor(Math.random()*9);q='How many square feet are there in '+a+' acres? (1 acre = 43,560 sq ft)';ans=a*43560}
 else{a=1+Math.floor(Math.random()*12);q='How many pieces are there in '+a+' gross? (1 gross = 144 pieces)';ans=a*144}
 W38SP[id]=ans;w38o('w38'+id+'Q',q);document.getElementById('w38'+id+'I').value='';w38o('w38'+id+'O','')}
function w38sprintCheck(id){if(W38SP[id]===undefined){w38o('w38'+id+'O','Press New question first.');return}var v=parseFloat(document.getElementById('w38'+id+'I').value);w38o('w38'+id+'O',v===W38SP[id]?'🎉 Correct — '+W38SP[id]+'!':'❌ It is '+W38SP[id]+'.')}
var W38PS={};
function w38pick(id){var ans,opts,q;
 if(id==='multiplesix'){ans=String((6+Math.floor(Math.random()*44))*6);q='Which of these numbers is a multiple of 6?';opts=[ans];while(opts.length<4){var d=String(11+Math.floor(Math.random()*289));if(+d%6!==0&&opts.indexOf(d)<0)opts.push(d)}}
 else{var sq=[16,25,36,49,64,81,100,121,144,169,196,225,256,289,324,361,400];ans=String(sq[Math.floor(Math.random()*sq.length)]);q='Which of these numbers is a perfect square?';opts=[ans];while(opts.length<4){var e=String(12+Math.floor(Math.random()*389));var r=Math.sqrt(+e);if(r!==Math.floor(r)&&opts.indexOf(e)<0)opts.push(e)}}
 opts.sort(function(){return Math.random()-0.5});W38PS[id]=ans;w38o('w38'+id+'Q',q);w38o('w38'+id+'O','');
 var box=document.getElementById('w38'+id+'B');box.innerHTML='';
 opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){w38o('w38'+id+'O',o===W38PS[id]?'🎉 Correct!':'❌ Answer: '+W38PS[id])};box.appendChild(b)})}
</script>`;

/* ---- Wave 133: Learn +10 activities ---- */
const LEARN_LIST=[
["goodwill","🌟","Accountancy: Goodwill Valuation",[["Goodwill is an…?",["Intangible asset","Current asset","Fictitious asset only"],0],["Super profit means profit…?",["Above normal profit","Below normal profit","Zero profit"],0],["Average profit method uses…?",["Average profit × years purchase","Capital only","Sales only"],0]]],
["partneradmission","🤝","Accountancy: Admission Of A Partner",[["A new partner brings capital and…?",["Share of goodwill","Only losses","Nothing"],0],["Sacrificing ratio is…?",["Old ratio − new ratio","New ratio − old ratio","Capital ratio"],0],["Revaluation profit is shared by…?",["Old partners","New partner only","Bank"],0]]],
["partnerretire","👋","Accountancy: Retirement Of A Partner",[["Gaining ratio is…?",["New ratio − old ratio","Old ratio − new ratio","Equal always"],0],["Retiring partner is paid for…?",["Capital, reserves and goodwill share","Only salary","Nothing"],0],["Goodwill on retirement is borne by…?",["Gaining partners","Retiring partner","Government"],0]]],
["dissolution","🏁","Accountancy: Dissolution Of Firm",[["On dissolution, assets are sold and…?",["Liabilities are paid","Business continues","Capital doubles"],0],["Realisation account shows…?",["Profit or loss on selling assets","Daily sales","Rent only"],0],["Outside liabilities are paid…?",["Before partners capital","After partners capital","Never"],0]]],
["shareissue","📜","Company: Issue Of Shares",[["Share capital is divided into…?",["Shares","Loans","Debentures"],0],["Money called on application is…?",["Application money","Dividend","Reserve"],0],["Shares issued above face value are at…?",["Premium","Discount","Par only"],0]]],
["debinterest","💸","Company: Debenture Interest",[["Debenture holders are…?",["Creditors of the company","Owners","Managers"],0],["Debenture interest is paid…?",["Even if there is a loss","Only from profit","Never"],0],["Debentures are shown under…?",["Non-current liabilities","Share capital","Current assets"],0]]],
["regression","📉","Statistics: Regression Basics",[["Regression studies…?",["Average relationship between variables","Only totals","Population"],0],["Regression lines are usually…?",["Two (Y on X and X on Y)","Ten","Zero"],0],["If r = 0, regression lines are…?",["Perpendicular","Same line","Parallel always"],0]]],
["marketingfunctions","🛍️","Business: Marketing Functions",[["Marketing starts with…?",["Understanding customer needs","Selling only","Packing only"],0],["Branding helps in…?",["Product identification","Avoiding quality","Hiding price"],0],["Warehousing creates…?",["Time utility","Form utility","No utility"],0]]],
["inflation","📈","Economics: Inflation Basics",[["Inflation means…?",["General rise in prices","Fall in all prices","More exports"],0],["Inflation reduces…?",["Purchasing power of money","Money supply always","Wages always"],0],["CPI is used to measure…?",["Retail price inflation","Share prices","Rainfall"],0]]],
["hindisamas","📚","Hindi: Samas",[["'Rajputra' me samas hai…?",["Tatpurush","Dwandwa","Avyayibhav"],0],["Dwandwa samas me dono pad…?",["Pradhan hote hain","Lupt hote hain","Ek hi hota hai"],0],["'Yathashakti' me samas hai…?",["Avyayibhav","Bahuvrihi","Karmadharaya"],0]]]
];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — goodwill, partner admission, regression &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w38l')+`</div></div>`+quizScript(LEARN_LIST,'w38l');

/* ---- Wave 134: Assistants +10 = 100 ---- */
const ASSIST_SPECS=[
['salonappt','📅','Salon Appointment Reminder','Client name, service, time — e.g. Priya, facial, tomorrow 11 am'],
['bridalbooking','👰','Bridal Booking Confirmation','Bride name, date, package — e.g. Ananya, 14 Feb, bridal package'],
['salonoffer','🏷️','Parlour Offer Message Writer','Service, discount, last date — e.g. hair spa, 30% off, Sunday'],
['salonhome','🏠','Home Beauty Service Announcement','Parlour name, area — e.g. Glow Parlour, Civil Lines'],
['salonpricelist','💇','Salon Price List Introduction','Salon name, popular services — e.g. Style Studio, haircut, facial, colour'],
['salonreview','⭐','Salon Review Request','Client name, salon name — e.g. Priya, Style Studio'],
['salonfestival','🎉','Parlour Festival Offer Message','Festival, offer — e.g. Diwali, free threading with facial'],
['salonnewservice','🆕','New Salon Service Launch','Service, salon name — e.g. keratin treatment, Style Studio'],
['salonvacancy','🧑‍💼','Beautician Vacancy Notice','Parlour name, timing — e.g. Glow Parlour, 10 am to 8 pm'],
['salonthanks','🙏','Parlour Thank You Visit Message','Client name, parlour name — e.g. Priya, Glow Parlour']
];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 100 total</h2><p>Honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w38a'+s[0],s[1],s[2],`<textarea id="w38a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w38assist('"+s[0]+"')",'✨ Generate')+out('w38a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w38assist(id){var v=document.getElementById('w38a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,—-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts.slice(1).join(', ');function cap(s){return s.charAt(0).toUpperCase()+s.slice(1)}var out='';
if(id==='salonappt')out='Namaste '+cap(a)+' ji 🙏\\n\\nThis is a gentle reminder of your appointment'+(b?' ('+b+')':'')+'. Please reach a little early. Reply to reschedule. See you soon! 💇';
else if(id==='bridalbooking')out='Dear '+cap(a)+',\\n\\nYour bridal booking is confirmed'+(b?' ('+b+')':'')+'. 💐 We will do a trial before the big day. Please share your outfit colours so we can plan your look. Thank you for trusting us!';
else if(id==='salonoffer')out='✨ Special Parlour Offer! ✨\\n\\n'+cap(a)+(b?' — '+b:'')+'.\\nBook your slot today, seats fill fast! 💄';
else if(id==='salonhome')out='🏠 Home service now available!\\n\\n'+cap(a)+(b?' now serves '+b:'')+' at your home — facial, waxing, threading and party makeup. Message us to book your slot! 💅';
else if(id==='salonpricelist')out='💇 Welcome to '+cap(a)+'!\\n\\nOur popular services: '+(b||'haircut, facial and colour')+'.\\nFair prices, clean tools and friendly service. Visit us or message for the full price list! ✨';
else if(id==='salonreview')out='Namaste '+cap(a)+' ji 🙏\\n\\nThank you for visiting '+(b?cap(b):'our salon')+'. If you liked our service, please share a few words of review — it helps our small business a lot! ⭐';
else if(id==='salonfestival')out='🎉 '+cap(a)+' Special! 🎉\\n\\n'+(b?cap(b)+'.':'Festive offers are live at our parlour.')+'\\nBook early to avoid the rush. Happy celebrations! ✨';
else if(id==='salonnewservice')out='🆕 New at '+(b?cap(b):'our salon')+'!\\n\\n'+cap(a)+' is now available. Introductory offer for the first few bookings — message us to reserve your slot! 💇';
else if(id==='salonvacancy')out='🧑‍💼 Vacancy\\n\\n'+cap(a)+' needs an experienced beautician'+(b?' ('+b+')':'')+'. Please visit with your ID proof and work samples. Salary as per experience.';
else if(id==='salonthanks')out='Dear '+cap(a)+',\\n\\nThank you for visiting '+(b?cap(b):'our parlour')+' today. We hope you loved your look! 💖 Visit again soon — your glow is our happiness.';
document.getElementById('w38a'+id+'O').textContent=out;}
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('720 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 720 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 720 free everyday tools';
    t.desc='720 free on-device tools with instant search filter: bridal and party makeup package, facial, hair spa and hair colour cost, threading and waxing, manicure pedicure combo, parlour rent per day and daily earning, chair occupancy and beautician course payback. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('460 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 460 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 460 free playable games';
    g.desc='460 free browser games with instant search filter: multiply by fifteen, divide by seven, add and subtract two hundred ninety nine, weeks to minutes, centimetres to metres, acres to square feet, gross to pieces, multiple of six and perfect square picks. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Goodwill Valuation'))l.extra=(l.extra||'')+LEARN;
  const a=SEO_PAGES['/assistants/'];
  if(a&&!(a.extra||'').includes('100 total')){
    a.extra=(a.extra||'')+ASSIST;
    a.title='ZEProX AI Assistants — 100 Instant On-Device Helpers';
    a.h1='🤖 AI Assistants — 100 instant helpers';
    a.desc='100 free instant assistants on your device: salon appointment reminders, bridal booking confirmations, parlour offers, home beauty service announcements, price list introductions, review requests, festival offers and vacancy notices. Honest rule-based helpers, not an LLM. No login.';
  }
  const ai=SEO_PAGES['/ai/'];
  if(ai&&ai.extra)ai.extra=ai.extra.replace(/90 instant assistants/g,'100 instant assistants').replace(/90 free instant assistants/g,'100 free instant assistants');
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/450 games/g,'460 games').replace(/700 on-device tools/g,'720 on-device tools').replace(/700 everyday tools/g,'720 everyday tools').replace(/700 free tools/g,'720 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'460 games').replace(/\d+ free tools/g,'720 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w38'))s.extra=(s.extra||'')+`<script>/*zx-search-w38*/try{IDX.push({t:'Tools — 720 free tools',u:'/tools/'},{t:'Games — 460 playable games',u:'/games/'},{t:'AI Assistants — 100 instant helpers',u:'/assistants/'},{t:'Bridal makeup package cost calculator',u:'/tools/#w38bridalmakeup'},{t:'Parlour daily earning calculator',u:'/tools/#w38parlourday'},{t:'Beautician course payback calculator',u:'/tools/#w38beautycourse'},{t:'Multiply by fifteen sprint game',u:'/games/#w38gtimesfifteen'},{t:'Perfect square pick game',u:'/games/#w38gsquarepick'},{t:'Goodwill valuation practice',u:'/learn/#w38lgoodwill'},{t:'Salon appointment reminder helper',u:'/assistants/#w38asalonappt'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
