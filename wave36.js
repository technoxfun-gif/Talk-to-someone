'use strict';
/* Infinity 2.0 Waves 123-126 (STAGING): Tools+20 (=680), Games+10 interactive (=440),
   Learn+10, Assistants+10 (=90). On-device, estimates labelled, points only,
   no gambling, honest rule-based assistants (not an LLM). */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B'),o=document.getElementById('${prefix}'+g[0]+'O');if(i>=g[3].length){q.textContent='🏁 Score '+score+'/'+g[3].length;b.innerHTML='<button class="u-btn">Play again</button>';b.querySelector('button').onclick=function(){i=0;score=0;show()};o.textContent='';return}var item=g[3][i];q.textContent=(i+1)+'. '+item[0];b.innerHTML=item[1].map(function(c,j){return '<button class="u-btn" data-j="'+j+'">'+c+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var ok=+btn.dataset.j===item[2];if(ok)score++;o.textContent=ok?'✅ Correct!':'❌ Answer: '+item[1][item[2]];i++;setTimeout(show,650)}})}show()})})();</script>`}

/* ---- Wave 123: Tools +20 = 680 (small shop / kirana running cost, titles unique) ---- */
const TOOL_SPECS=[
['shoprentday','🏪','Kirana Shop Rent Per Day',[['Monthly shop rent ₹',12000],['Open days per month',28]],"return 'Rent ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per open day (estimate).'"],
['shopstock','📦','Shop Opening Stock Budget',[['Shelves to fill',40],['Average stock value per shelf ₹',2500]],"return 'Opening stock ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at your estimate.'"],
['dailyfootfall','🚶','Shop Daily Footfall Sales Estimate',[['Visitors per day',180],['Buyers out of 100 visitors',55],['Average bill ₹',220]],"return 'Estimated daily sales ≈ ₹'+Math.round(v[0]*v[1]/100*v[2]).toLocaleString('en-IN')+' (estimate only).'"],
['shelfspace','🗄️','Shelf Space Per Product',[['Total shelf length in feet',60],['Products to display',240]],"return 'About '+(v[0]*12/Math.max(1,v[1])).toFixed(1)+' inches of shelf per product.'"],
['fridgecost','🧊','Shop Fridge Electricity Cost',[['Fridge power in watts',180],['Hours on per day',24],['Electricity rate ₹ per unit',8]],"return 'Fridge electricity ≈ ₹'+Math.round(v[0]/1000*v[1]*30*v[2]).toLocaleString('en-IN')+' per month at your rate.'"],
['packingcost','🛍️','Packing Bag Cost Per Order',[['Bags in one pack',500],['Pack price ₹',450],['Bags used per order',1]],"return 'Packing cost ≈ ₹'+(v[1]/Math.max(1,v[0])*v[2]).toFixed(2)+' per order.'"],
['deliveryboy','🛵','Home Delivery Cost Per Order',[['Delivery person daily pay ₹',600],['Orders delivered per day',35],['Fuel cost per day ₹',200]],"return 'Delivery cost ≈ ₹'+((v[0]+v[2])/Math.max(1,v[1])).toFixed(2)+' per order (estimate).'"],
['udhaari','📒','Udhaari Credit Days Cost',[['Average credit given ₹',40000],['Average days to repay',20],['Your borrowing rate % per year',12]],"return 'Credit cost ≈ ₹'+Math.round(v[0]*v[2]/100*v[1]/365).toLocaleString('en-IN')+' for that period at your rate.'"],
['wastage','🗑️','Perishable Wastage Cost',[['Perishable stock bought ₹ per week',15000],['Wastage percent',6]],"return 'Wastage ≈ ₹'+Math.round(v[0]*v[1]/100).toLocaleString('en-IN')+' per week, about ₹'+Math.round(v[0]*v[1]/100*52).toLocaleString('en-IN')+' a year.'"],
['pricechange','🏷️','Price Tag Change Workload',[['Products with new price',120],['Minutes per tag',1]],"return 'Tag changing takes about '+(v[0]*v[1]/60).toFixed(1)+' hours of work.'"],
['cashcounter','💵','Cash Counter Denomination Total',[['₹500 notes',24],['₹200 notes',15],['₹100 notes',30],['₹50 notes',20]],"return 'Cash counted = ₹'+Math.round(v[0]*500+v[1]*200+v[2]*100+v[3]*50).toLocaleString('en-IN')+'.'"],
['coinchange','🪙','Coin Change Needed Per Day',[['Cash customers per day',140],['Average change given ₹',18]],"return 'Keep about ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' in small notes and coins ready (estimate).'"],
['shoplight','💡','Shop Lighting Electricity Cost',[['Tube lights and bulbs',12],['Watts each',18],['Hours on per day',13],['Rate ₹ per unit',8]],"return 'Lighting ≈ ₹'+Math.round(v[0]*v[1]/1000*v[2]*30*v[3]).toLocaleString('en-IN')+' per month at your rate.'"],
['signboard','🪧','Shop Signboard Cost Per Year',[['Signboard making cost ₹',18000],['Years it will last',5],['Yearly maintenance ₹',1000]],"return 'Signboard cost ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])+v[2]).toLocaleString('en-IN')+' per year.'"],
['cctv','📹','Shop CCTV Setup Estimate',[['Cameras needed',4],['Cost per camera ₹',2200],['Recorder and wiring ₹',9000]],"return 'CCTV setup ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' at your rates (estimate).'"],
['weighscale','⚖️','Weighing Scale Payback Days',[['Scale price ₹',3500],['Saving per day from accurate weighing ₹',60]],"return 'Scale pays back in about '+Math.ceil(v[0]/Math.max(1,v[1]))+' days at your estimate.'"],
['bulkdiscount','🎁','Bulk Pack Saving Per Unit',[['Single pack price ₹',45],['Units in bulk pack',12],['Bulk pack price ₹',480]],"return 'Bulk price is ₹'+(v[2]/Math.max(1,v[1])).toFixed(2)+' per unit, saving ₹'+Math.max(0,v[0]-v[2]/Math.max(1,v[1])).toFixed(2)+' per unit.'"],
['expirystock','⏳','Near-Expiry Stock Value At Risk',[['Stock expiring this month ₹',9000],['Percent likely to sell in time',70]],"return 'Value at risk ≈ ₹'+Math.round(v[0]*(100-v[1])/100).toLocaleString('en-IN')+'. Discount early to recover more.'"],
['shophelper','🧑‍🤝‍🧑','Shop Helper Cost Per Hour',[['Monthly salary ₹',14000],['Working days per month',26],['Hours per day',10]],"return 'Helper cost ≈ ₹'+(v[0]/Math.max(1,v[1]*v[2])).toFixed(2)+' per hour.'"],
['festivestock','🎉','Festival Extra Stock Budget',[['Normal weekly stock ₹',60000],['Festival increase percent',45]],"return 'Festival week stock ≈ ₹'+Math.round(v[0]*(1+v[1]/100)).toLocaleString('en-IN')+', extra ₹'+Math.round(v[0]*v[1]/100).toLocaleString('en-IN')+'.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 680 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w36'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w36'+s[0]+i,f[0],f[1])}).join('')+btn("w36tool('"+s[0]+"')")+out('w36'+s[0]+'O'));
}).join('')+`</div><script>var W36T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w36tool(id){var s=W36T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w36'+id+i).value)||0);try{document.getElementById('w36'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w36'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 124: Games +10 interactive = 440 ---- */
const SPRINTS=[
['timesthirteen','✖️','Multiply By Thirteen Sprint','Multiply by 13.'],
['dividefive','➗','Divide By Five Sprint','Divide by 5.'],
['addninetynine','➕','Add Ninety Nine Sprint','Add 99.'],
['subninetynine','➖','Subtract Ninety Nine Sprint','Subtract 99.'],
['cmtomm','📏','Centimetres To Millimetres Sprint','How many millimetres?'],
['tonnestokg','⚖️','Tonnes To Kilograms Sprint','How many kilograms?'],
['yearstomonths','🗓️','Years To Months Sprint','How many months?'],
['hourstoseconds','⏱️','Hours To Seconds Sprint','How many seconds?']
];
const PICKS=[
['oddpick','🔢','Odd Number Pick','Which one is odd?'],
['multiplethree','3️⃣','Multiple Of Three Pick','Which one is a multiple of 3?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 440 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w36g'+g[0],g[1],g[2],`<p id="w36${g[0]}Q">${g[3]}</p><input id="w36${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w36sprintNew('"+g[0]+"')",'▶ New question')+btn("w36sprintCheck('"+g[0]+"')",'Check')+out('w36'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w36g'+g[0],g[1],g[2],`<p id="w36${g[0]}Q">${g[3]}</p><div id="w36${g[0]}B"></div>`+btn("w36pick('"+g[0]+"')",'▶ Start')+out('w36'+g[0]+'O'))}).join('')+
`</div><script>
function w36o(id,t){document.getElementById(id).textContent=t}
var W36SP={};
function w36sprintNew(id){var a,q,ans;
 if(id==='timesthirteen'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 13?';ans=a*13}
 else if(id==='dividefive'){a=(11+Math.floor(Math.random()*189))*5;q='What is '+a+' ÷ 5?';ans=a/5}
 else if(id==='addninetynine'){a=101+Math.floor(Math.random()*899);q='What is '+a+' + 99?';ans=a+99}
 else if(id==='subninetynine'){a=200+Math.floor(Math.random()*800);q='What is '+a+' − 99?';ans=a-99}
 else if(id==='cmtomm'){a=2+Math.floor(Math.random()*98);q='How many millimetres are there in '+a+' centimetres?';ans=a*10}
 else if(id==='tonnestokg'){a=2+Math.floor(Math.random()*48);q='How many kilograms are there in '+a+' tonnes?';ans=a*1000}
 else if(id==='yearstomonths'){a=2+Math.floor(Math.random()*29);q='How many months are there in '+a+' years?';ans=a*12}
 else{a=1+Math.floor(Math.random()*12);q='How many seconds are there in '+a+' hours?';ans=a*3600}
 W36SP[id]=ans;w36o('w36'+id+'Q',q);document.getElementById('w36'+id+'I').value='';w36o('w36'+id+'O','')}
function w36sprintCheck(id){if(W36SP[id]===undefined){w36o('w36'+id+'O','Press New question first.');return}var v=parseFloat(document.getElementById('w36'+id+'I').value);w36o('w36'+id+'O',v===W36SP[id]?'🎉 Correct — '+W36SP[id]+'!':'❌ It is '+W36SP[id]+'.')}
var W36PS={};
function w36pick(id){var ans,opts,q;
 if(id==='oddpick'){ans=String(5+2*Math.floor(Math.random()*45));q='Which of these numbers is odd?';opts=[ans];while(opts.length<4){var c=String((5+Math.floor(Math.random()*45))*2);if(opts.indexOf(c)<0)opts.push(c)}}
 else{ans=String((4+Math.floor(Math.random()*32))*3);q='Which of these numbers is a multiple of 3?';opts=[ans];while(opts.length<4){var d=String(7+Math.floor(Math.random()*93));if(+d%3!==0&&opts.indexOf(d)<0)opts.push(d)}}
 opts.sort(function(){return Math.random()-0.5});W36PS[id]=ans;w36o('w36'+id+'Q',q);w36o('w36'+id+'O','');
 var box=document.getElementById('w36'+id+'B');box.innerHTML='';
 opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){w36o('w36'+id+'O',o===W36PS[id]?'🎉 Correct!':'❌ Answer: '+W36PS[id])};box.appendChild(b)})}
</script>`;

/* ---- Wave 125: Learn +10 activities ---- */
const LEARN_LIST=[
["accstandards","📐","Accountancy: Accounting Standards",[["Accounting standards mainly ensure…?",["Uniformity and comparability","Higher profit","No taxes"],0],["In India, accounting standards are issued by…?",["RBI","ICAI","SEBI only"],1],["Following standards improves…?",["Reliability of accounts","Shop rent","Sales price"],0]]],
["deprmethods","📉","Accountancy: Depreciation Methods",[["Straight line method charges depreciation on…?",["Original cost","Written down value","Market price"],0],["WDV method gives higher depreciation in…?",["Later years","Early years","Never"],1],["Depreciation is charged because assets…?",["Gain value","Lose value with use and time","Are free"],1]]],
["provisionreserve","🛡️","Accountancy: Provisions And Reserves",[["A provision is created for…?",["A known liability of uncertain amount","Celebration","Extra profit"],0],["Reserves are created out of…?",["Profits","Loans","Capital only"],0],["Provision for doubtful debts is shown…?",["As an asset","Deducted from debtors","In cash book"],1]]],
["billsexchange2","🧾","Accountancy: Bills Of Exchange Practice",[["The person who draws a bill is the…?",["Drawee","Drawer","Payee only"],1],["A bill is accepted by the…?",["Drawer","Drawee","Bank always"],1],["Dishonour of a bill means…?",["It is paid early","It is not paid on due date","It is lost"],1]]],
["soletrade","🏪","Business: Sole Proprietorship",[["A sole proprietor has…?",["Limited liability","Unlimited liability","No liability"],1],["Sole proprietorship is controlled by…?",["One owner","Government","Shareholders"],0],["Its biggest advantage is…?",["Easy to start and quick decisions","Huge capital","No risk"],0]]],
["partnershipdeed","🤝","Business: Partnership Deed",[["A partnership deed is…?",["A written agreement between partners","A loan","A tax form"],0],["Without a deed, profits are shared…?",["By capital","Equally","By age"],1],["Interest on capital is allowed only if…?",["Deed permits it","Always","Never"],0]]],
["coopform","👥","Business: Cooperative Society",[["Cooperative society works on the principle of…?",["One share one vote","One member one vote","Profit only"],1],["Main aim of a cooperative is…?",["Service to members","Maximum profit","Monopoly"],0],["Registration of cooperatives is…?",["Compulsory","Not needed","Illegal"],0]]],
["statcorrelation2","📊","Statistics: Correlation Practice",[["Correlation coefficient ranges between…?",["0 and 1","−1 and +1","−10 and +10"],1],["r = +1 means…?",["Perfect positive correlation","No correlation","Perfect negative"],0],["Height and weight usually show…?",["Negative correlation","Positive correlation","Zero always"],1]]],
["indexnumbers2","📈","Statistics: Index Numbers Practice",[["Base year index is taken as…?",["0","100","1000"],1],["Consumer price index measures…?",["Cost of living change","Exports","Population"],0],["Laspeyres index uses quantities of…?",["Current year","Base year","Next year"],1]]],
["hindikarak","📚","Hindi: Karak",[["Karak ke kul bhed hain…?",["6","8","10"],1],["'Ram ne khana khaya' me 'ne' karak hai…?",["Karta","Karma","Karan"],0],["Sampradan karak ka chihn hai…?",["Se","Ko / ke liye","Me"],1]]]
];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — accounting standards, partnership deed, correlation &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w36l')+`</div></div>`+quizScript(LEARN_LIST,'w36l');

/* ---- Wave 126: Assistants +10 = 90 ---- */
const ASSIST_SPECS=[
['shopopening','🏪','Shop Opening Announcement','Shop name, place, opening date — e.g. Sharma Kirana, Station Road, 15 December'],
['saleoffer','🏷️','Sale Offer Message Writer','Product, discount, last date — e.g. winter jackets, 30% off, Sunday'],
['feereminder','💳','Polite Fee Reminder','Name, amount, due date — e.g. Rohan, ₹2,000, 10th'],
['holidaynotice','🌴','Shop Holiday Notice','Shop name, closed dates, reason — e.g. Sharma Kirana, 25-26 Dec, festival'],
['newarrival','🆕','New Arrival Announcement','Product, shop name — e.g. fresh laddoo, Gupta Sweets'],
['deliveryupdate','🛵','Delivery Update Message','Customer name, item, time — e.g. Priya, grocery order, 6 pm'],
['pricehike','📈','Price Change Notice','Product, old price, new price — e.g. milk, ₹28, ₹30'],
['loyaltythanks','🙏','Loyal Customer Thank You','Customer name, shop name — e.g. Uncle ji, Sharma Kirana'],
['jobvacancy','🧑‍💼','Shop Helper Vacancy Notice','Shop name, work, timing — e.g. Sharma Kirana, counter helper, 9 am to 9 pm'],
['feedbackask','⭐','Customer Feedback Request','Shop name, service — e.g. Gupta Sweets, home delivery']
];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 90 total</h2><p>Honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w36a'+s[0],s[1],s[2],`<textarea id="w36a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w36assist('"+s[0]+"')",'✨ Generate')+out('w36a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w36assist(id){var v=document.getElementById('w36a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,—-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts.slice(1).join(', ');var cap=function(s){return s.charAt(0).toUpperCase()+s.slice(1)};var out='';
if(id==='shopopening')out='🎉 Grand Opening! 🎉\\n\\n'+cap(a)+' is now open'+(b?' — '+b:'')+'.\\nFresh stock, fair prices and friendly service. Please visit and bless our new beginning! 🙏';
else if(id==='saleoffer')out='🏷️ Special Offer!\\n\\n'+cap(a)+(b?' — '+b:'')+'.\\nHurry, stock is limited. Visit today and save! 🛍️';
else if(id==='feereminder')out='Namaste '+cap(a)+' ji,\\n\\nThis is a gentle reminder about the pending fee'+(b?' ('+b+')':'')+'. Kindly clear it at your convenience. Thank you for your support. 🙏';
else if(id==='holidaynotice')out='📢 Holiday Notice\\n\\n'+cap(a)+' will remain closed'+(b?' ('+b+')':'')+'.\\nWe will reopen after the break. Thank you for your understanding! 🙏';
else if(id==='newarrival')out='🆕 New Arrival!\\n\\n'+cap(a)+' is now available'+(b?' at '+b:'')+'.\\nCome and try it today! ✨';
else if(id==='deliveryupdate')out='Namaste '+cap(a)+' ji,\\n\\nYour '+ (b?b:'order') +' is on the way and will reach you soon. Please keep your phone nearby. Thank you! 🛵';
else if(id==='pricehike')out='📢 Price Update\\n\\nDue to rising costs, the price of '+a+(b?' changes ('+b+')':'')+' from tomorrow. We have kept the increase as small as possible. Thank you for understanding. 🙏';
else if(id==='loyaltythanks')out='Dear '+cap(a)+',\\n\\nThank you for being a loyal customer'+(b?' of '+b:'')+'. Your trust means everything to us. We look forward to serving you always! 🙏';
else if(id==='jobvacancy')out='🧑‍💼 Vacancy\\n\\n'+cap(a)+' needs a helper'+(b?' ('+b+')':'')+'. Honest and hardworking candidates may visit the shop with ID proof. Salary as per experience.';
else if(id==='feedbackask')out='Namaste! 🙏\\n\\nThank you for choosing '+cap(a)+(b?' for '+b:'')+'. How was your experience? Your feedback helps us serve you better. Please share a few words! ⭐';
document.getElementById('w36a'+id+'O').textContent=out;}
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('680 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 680 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 680 free everyday tools';
    t.desc='680 free on-device tools with instant search filter: kirana shop rent per day, opening stock, footfall sales, shelf space, fridge and lighting electricity, delivery cost, udhaari credit, wastage, cash counter and festival stock. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('440 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 440 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 440 free playable games';
    g.desc='440 free browser games with instant search filter: multiply by thirteen, divide by five, add and subtract ninety nine, centimetres to millimetres, tonnes to kilograms, years to months, hours to seconds, odd number and multiple of three picks. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Accounting Standards'))l.extra=(l.extra||'')+LEARN;
  const a=SEO_PAGES['/assistants/'];
  if(a&&!(a.extra||'').includes('90 total')){
    a.extra=(a.extra||'')+ASSIST;
    a.title='ZEProX AI Assistants — 90 Instant On-Device Helpers';
    a.h1='🤖 AI Assistants — 90 instant helpers';
    a.desc='90 free instant assistants on your device: shop opening and sale announcements, fee reminders, holiday notices, new arrivals, delivery updates, price change notices, vacancy and feedback messages. Honest rule-based helpers, not an LLM.';
  }
  const ai=SEO_PAGES['/ai/'];
  if(ai&&ai.extra)ai.extra=ai.extra.replace(/80 instant assistants/g,'90 instant assistants').replace(/80 free instant assistants/g,'90 free instant assistants');
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/430 games/g,'440 games').replace(/660 on-device tools/g,'680 on-device tools').replace(/660 everyday tools/g,'680 everyday tools').replace(/660 free tools/g,'680 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'440 games').replace(/\d+ free tools/g,'680 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w36'))s.extra=(s.extra||'')+`<script>/*zx-search-w36*/try{IDX.push({t:'Tools — 680 free tools',u:'/tools/'},{t:'Games — 440 playable games',u:'/games/'},{t:'AI Assistants — 90 instant helpers',u:'/assistants/'},{t:'Kirana shop rent per day calculator',u:'/tools/#w36shoprentday'},{t:'Shop daily footfall sales calculator',u:'/tools/#w36dailyfootfall'},{t:'Cash counter denomination calculator',u:'/tools/#w36cashcounter'},{t:'Multiply by thirteen sprint game',u:'/games/#w36gtimesthirteen'},{t:'Odd number pick game',u:'/games/#w36goddpick'},{t:'Accounting standards practice',u:'/learn/#w36laccstandards'},{t:'Shop opening announcement helper',u:'/assistants/#w36ashopopening'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
