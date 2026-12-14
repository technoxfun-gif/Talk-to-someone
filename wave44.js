'use strict';
/* Infinity 2.0 Waves 155-158 (STAGING): Tools+20 (=840), Games+10 interactive (=520),
   Learn+10, Assistants+10 (=120). On-device, estimates labelled, points only,
   no gambling, honest rule-based assistants. Production untouched. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B');if(!q)return;if(i>=g[3].length){q.textContent='Done! Score '+score+' / '+g[3].length;b.innerHTML='';return}q.textContent=g[3][i][0];b.innerHTML='';g[3][i][1].forEach(function(o,idx){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){if(idx===g[3][i][2])score++;i++;show()};b.appendChild(btn)})}show()})})();</script>`}

/* ---- Wave 155: Tools +20 = 840 (flower shop / florist cost) ---- */
const TOOL_SPECS=[["bouquetorder", "💐", "Bouquet Order Cost", [["Bouquets ordered", 6],
["Price per bouquet ₹", 450],
["Delivery charge ₹", 120]], "return 'Bouquet order ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' at your rates (estimate).'"],
["flowershopday", "🌸", "Flower Shop Daily Earning Estimate", [["Customers per day", 140],
["Average bill ₹", 220],
["Daily flower purchase ₹", 15000]], "return 'Estimated daily earning ≈ ₹'+Math.round(v[0]*v[1]-v[2]).toLocaleString('en-IN')+' before rent (estimate only).'"],
["flowershoprent", "🏬", "Flower Shop Rent Per Day", [["Monthly shop rent ₹", 28000],
["Open days per month", 30]], "return 'Rent ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per open day.'"],
["garlandcost", "🌼", "Marigold Garland Cost Per Piece", [["Flowers per garland", 60],
["Cost per flower ₹", 3],
["Making charge ₹", 40]], "return 'One garland costs ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' to make (estimate).'"],
["rosebunch", "🌹", "Rose Bunch Price From Cost", [["Roses in bunch", 20],
["Cost per rose ₹", 18],
["Wrapping cost ₹", 60]], "return 'Bunch cost ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+'; price above this for profit.'"],
["weddingflowers", "💒", "Wedding Flower Decoration Budget", [["Stage decoration ₹", 18000],
["Entrance flowers ₹", 7000],
["Garlands and bouquets ₹", 9000]], "return 'Wedding flower budget ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' (estimate).'"],
["flowerwastage", "🥀", "Unsold Flower Wastage Per Day", [["Unsold flowers per day", 90],
["Cost per flower ₹", 12]], "return 'Wastage ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per day, about ₹'+Math.round(v[0]*v[1]*30).toLocaleString('en-IN')+' a month.'"],
["mandiflowers", "🧺", "Flower Mandi Purchase Budget", [["Baskets bought", 25],
["Price per basket ₹", 650]], "return 'Mandi purchase ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' for this lot.'"],
["fridgeflowers", "❄️", "Flower Fridge Electricity Per Month", [["Fridge power in watts", 350],
["Hours run per day", 20],
["Electricity rate ₹ per unit", 8]], "return 'Fridge electricity ≈ ₹'+Math.round(v[0]*v[1]*30/1000*v[2]).toLocaleString('en-IN')+' per month (estimate).'"],
["bouquetmargin", "📈", "Bouquet Profit Margin Per Piece", [["Selling price ₹", 550],
["Making cost ₹", 330]], "return 'Profit ≈ ₹'+Math.round(v[0]-v[1]).toLocaleString('en-IN')+' per bouquet, about '+Math.round((v[0]-v[1])/Math.max(1,v[0])*100)+'% of price.'"],
["floristcourse", "🎓", "Florist Course Payback", [["Course fee ₹", 20000],
["Extra earning per month ₹", 5000]], "return 'Course fee pays back in about '+Math.ceil(v[0]/Math.max(1,v[1]))+' months at your estimate.'"],
["flowerdelivery", "🛵", "Flower Delivery Cost Per Order", [["Petrol and time cost per trip ₹", 90],
["Orders per trip", 3]], "return 'Delivery cost ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per order.'"],
["festivalflowers", "🪔", "Festival Flower Stock Planner", [["Expected garlands sold", 800],
["Flowers per garland", 50]], "return 'You need about '+(v[0]*v[1]).toLocaleString('en-IN')+' flowers for the festival rush.'"],
["artificialflowers", "🌷", "Artificial Flower Stock Value", [["Artificial bunches in stock", 240],
["Cost per bunch ₹", 180]], "return 'Stock value ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at cost.'"],
["plantpot", "🪴", "Potted Plant Selling Price Helper", [["Plant cost ₹", 140],
["Pot and soil cost ₹", 90],
["Profit wanted ₹", 120]], "return 'Suggested selling price ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' (your estimate).'"],
["flowerhelper", "🧑‍🌾", "Flower Shop Helper Cost Per Day", [["Helper monthly salary ₹", 14000],
["Working days per month", 26]], "return 'Helper cost ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per working day.'"],
["bulkflowers", "🎉", "Bulk Party Flower Order Planner", [["Tables to decorate", 30],
["Flower cost per table ₹", 400],
["Stage flowers ₹", 6000]], "return 'Bulk flower order ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' (estimate).'"],
["flowerbreak", "⚖️", "Flower Shop Break-Even Bouquets", [["Daily fixed cost ₹", 3600],
["Profit per bouquet ₹", 180]], "return 'About '+Math.ceil(v[0]/Math.max(1,v[1]))+' bouquets a day cover fixed costs (estimate).'"],
["jasmineweight", "🤍", "Jasmine String Weight Planner", [["Strings to make", 120],
["Jasmine per string in grams", 80]], "return 'Jasmine needed ≈ '+(v[0]*v[1]/1000).toFixed(1)+' kg.'"],
["flowerpack", "🎁", "Gift Flower Box Cost", [["Flowers cost ₹", 700],
["Box and ribbon ₹", 250],
["Card and packing ₹", 80]], "return 'Gift flower box cost ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+'; price above this.'"]];
const TOOLS=CSS+`<h2>🆕 20 more tools — 840 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w44'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w44'+s[0]+i,f[0],f[1])}).join('')+btn("w44tool('"+s[0]+"')")+out('w44'+s[0]+'O'));
}).join('')+`</div><script>var W44T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w44tool(id){var s=W44T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w44'+id+i).value)||0);try{document.getElementById('w44'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w44'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 156: Games +10 interactive = 520 ---- */
const SPRINTS=[["timestwentyone", "✖️", "Multiply By Twenty One Sprint", "Multiply by 21."], ["dividethirteen", "➗", "Divide By Thirteen Sprint", "Divide by 13."], ["add899", "➕", "Add Eight Hundred Ninety Nine Sprint", "Add 899."], ["sub899", "➖", "Subtract Eight Hundred Ninety Nine Sprint", "Subtract 899."], ["croretolakh", "💵", "Crore To Lakh Sprint", "How many lakh?"], ["dozenpairs", "🧦", "Dozen Pairs To Pieces Sprint", "How many pieces?"], ["yearstodays", "📅", "Years To Days Sprint", "How many days? (ignore leap years)"], ["kgtograms", "⚖️", "Kilograms To Grams Sprint Challenge", "How many grams?"]];
const PICKS=[["multiple20", "🔢", "Multiple Of Twenty Pick", "Which one is a multiple of 20?"], ["multiple24", "🎯", "Multiple Of Twenty Four Pick", "Which one is a multiple of 24?"]];
const GAMES=CSS+`<h2>🆕 10 interactive games — 520 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w44g'+g[0],g[1],g[2],`<p id="w44${g[0]}Q">${g[3]}</p><input id="w44${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w44sprintNew('"+g[0]+"')",'▶ New question')+btn("w44sprintCheck('"+g[0]+"')",'Check')+out('w44'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w44g'+g[0],g[1],g[2],`<p id="w44${g[0]}Q">${g[3]}</p><div id="w44${g[0]}B"></div>`+btn("w44pick('"+g[0]+"')",'▶ Start')+out('w44'+g[0]+'O'))}).join('')+
`</div><script>
function w44o(id,t){document.getElementById(id).textContent=t}
var W44SP={};
function w44sprintNew(id){var a,q,ans;
 if(id==='timestwentyone'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 21?';ans=a*21}
 else if(id==='dividethirteen'){a=(11+Math.floor(Math.random()*89))*13;q='What is '+a+' ÷ 13?';ans=a/13}
 else if(id==='add899'){a=101+Math.floor(Math.random()*899);q='What is '+a+' + 899?';ans=a+899}
 else if(id==='sub899'){a=1000+Math.floor(Math.random()*200);q='What is '+a+' − 899?';ans=a-899}
 else if(id==='croretolakh'){a=1+Math.floor(Math.random()*19);q='How many lakh are there in '+a+' crore?';ans=a*100}
 else if(id==='dozenpairs'){a=1+Math.floor(Math.random()*19);q='How many pieces are there in '+a+' dozen pairs?';ans=a*24}
 else if(id==='yearstodays'){a=1+Math.floor(Math.random()*19);q='How many days are there in '+a+' years? (ignore leap years)';ans=a*365}
 else{a=1+Math.floor(Math.random()*99);q='How many grams are there in '+a+' kilograms?';ans=a*1000}
 W44SP[id]=ans;w44o('w44'+id+'Q',q);document.getElementById('w44'+id+'I').value='';w44o('w44'+id+'O','')}
function w44sprintCheck(id){var v=parseFloat(document.getElementById('w44'+id+'I').value);if(W44SP[id]===undefined){w44o('w44'+id+'O','Tap New question first.');return}w44o('w44'+id+'O',v===W44SP[id]?'✅ Correct!':'❌ Answer was '+W44SP[id]+'. Try a new question.')}
function w44pick(id){var m=id==='multiple20'?20:24;var good=m*(2+Math.floor(Math.random()*11));var opts=[good];while(opts.length<4){var x=good+[-3,-2,-1,1,2,3][Math.floor(Math.random()*6)];if(x>0&&opts.indexOf(x)<0&&x%m!==0)opts.push(x)}opts.sort(function(){return Math.random()-0.5});var b=document.getElementById('w44'+id+'B');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){w44o('w44'+id+'O',o===good?'✅ Correct!':'❌ '+good+' was the multiple of '+m+'.')};b.appendChild(btn)});w44o('w44'+id+'O','Pick one.')}
</script>`;

/* ---- Wave 157: Learn +10 activities ---- */
const LEARN_LIST=[["cashbook", "💵", "Accountancy: Cash Book Basics", [["Cash book records…?", ["Cash and bank transactions", "Only credit sales", "Stock only"], 0],
["Contra entry affects…?", ["Cash and bank both", "Only sales", "Only purchases"], 0],
["Petty cash book is for…?", ["Small expenses", "Big loans", "Share capital"], 0]]],
["bankrecon2", "🏦", "Accountancy: Bank Reconciliation Practice", [["BRS is prepared to match…?", ["Cash book and pass book", "Sales and purchases", "Assets and liabilities"], 0],
["Cheque issued but not presented causes…?", ["Pass book balance higher", "Cash book higher", "No difference"], 0],
["Bank charges in pass book need entry in…?", ["Cash book", "Journal proper only", "Ledger of sales"], 0]]],
["inventoryval", "📦", "Accountancy: Inventory Valuation", [["Closing stock is valued at…?", ["Cost or net realisable value, whichever is lower", "Selling price always", "Market price always"], 0],
["FIFO means goods sold are…?", ["Oldest first", "Newest first", "Random"], 0],
["Closing stock appears in…?", ["Trading account and balance sheet", "Only cash book", "Only journal"], 0]]],
["statisticalseries", "📊", "Statistics: Statistical Series", [["Individual series shows…?", ["Each observation separately", "Only classes", "Only totals"], 0],
["Discrete series has…?", ["Exact values with frequencies", "Class intervals", "No frequency"], 0],
["Continuous series uses…?", ["Class intervals", "Single values only", "Names only"], 0]]],
["demandforecast", "📈", "Economics: Demand Forecasting Basics", [["Demand forecasting helps in…?", ["Planning production and stock", "Avoiding all risk", "Fixing tax"], 0],
["Trend projection uses…?", ["Past demand data", "Only guesses", "Weather only"], 0],
["Survey method collects…?", ["Consumer intentions", "Only prices", "Only costs"], 0]]],
["entrepreneurship2", "🚀", "Business: Entrepreneurship Development", [["Entrepreneurship means…?", ["Creating and running a business with risk", "Only getting a job", "Only lending money"], 0],
["Startup India supports…?", ["New startups", "Only big companies", "Only imports"], 0],
["An incubator provides…?", ["Mentoring and workspace", "Only loans", "Only advertisements"], 0]]],
["consumerrights", "🛡️", "Business: Consumer Protection Practice", [["Consumer Protection Act protects…?", ["Buyers of goods and services", "Only sellers", "Only producers"], 0],
["Right to safety means protection from…?", ["Hazardous goods", "High prices only", "Advertisements"], 0],
["Consumer complaint can be filed in…?", ["Consumer commission", "Police station only", "Bank"], 0]]],
["hindivachya", "📚", "Hindi: Vachya Parichay", [["'Ram ne khana khaya' me vachya hai…?", ["Kartri vachya", "Karma vachya", "Bhav vachya"], 0],
["Karma vachya me pradhan hota hai…?", ["Karma", "Karta", "Kriya visheshan"], 0],
["'Mujhse chala nahi jata' me vachya hai…?", ["Bhav vachya", "Kartri vachya", "Karma vachya"], 0]]],
["englishmodals", "🔤", "English: Modal Verbs Practice", [["'You must wear a helmet' shows…?", ["Obligation", "Permission", "Possibility"], 0],
["'May I come in?' asks for…?", ["Permission", "Advice", "Ability"], 0],
["'She can swim' shows…?", ["Ability", "Obligation", "Habit"], 0]]],
["gstbasics", "🧾", "Commerce: GST Basics Practice", [["GST is a tax on…?", ["Supply of goods and services", "Income only", "Property only"], 0],
["CGST is collected by…?", ["Central government", "State government", "Municipality"], 0],
["Input tax credit means credit for tax paid on…?", ["Purchases", "Sales", "Salary"], 0]]]];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — cash book, GST basics, modal verbs &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w44l')+`</div></div>`+quizScript(LEARN_LIST,'w44l');

/* ---- Wave 158: Assistants +10 = 120 ---- */
const ASSIST_SPECS=[["bouquetconfirm", "💐", "Bouquet Order Confirmation", "Customer name, bouquet, time — e.g. Priya, rose bouquet, today 6 pm"], ["flowerready", "🌸", "Flower Order Ready Pickup", "Customer name, shop name — e.g. Rahul, Fresh Flowers"], ["flowershopoffer", "🏷️", "Flower Shop Offer Message", "Offer, last date — e.g. 20% off bouquets, Sunday"], ["weddingflowerquote", "💒", "Wedding Flower Booking Reply", "Customer name, date — e.g. Ananya, 14 Feb"], ["flowerreview", "⭐", "Flower Shop Review Request", "Customer name, shop name — e.g. Priya, Fresh Flowers"], ["festivalgarland", "🪔", "Festival Garland Pre-Order Message", "Festival, shop name — e.g. Diwali, Fresh Flowers"], ["flowerdeliveryupdate", "🛵", "Flower Delivery Update Message", "Customer name, time — e.g. Rahul, within 30 minutes"], ["floristvacancy", "🧑‍🌾", "Florist Helper Vacancy Notice", "Shop name, timing — e.g. Fresh Flowers, 8 am to 8 pm"], ["newflowersarrived", "🌷", "Fresh Flowers Arrived Announcement", "Flower name, shop name — e.g. Dutch roses, Fresh Flowers"], ["flowerthanks", "🙏", "Flower Shop Thank You Message", "Customer name, shop name — e.g. Priya, Fresh Flowers"]];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 120 total</h2><p>Honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w44a'+s[0],s[1],s[2],`<textarea id="w44a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w44assist('"+s[0]+"')",'✨ Generate')+out('w44a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w44assist(id){var v=document.getElementById('w44a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,—-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts.slice(1).join(', ');function cap(s){return s.charAt(0).toUpperCase()+s.slice(1)}var out='';
if(id==='bouquetconfirm')out='Namaste '+cap(a)+' ji 🙏\\n\\nYour bouquet order is confirmed'+(b?' ('+b+')':'')+'. 💐 We will keep it fresh and ready. Thank you for choosing us!';
else if(id==='flowerready')out='Namaste '+cap(a)+' ji 🙏\\n\\nYour flower order is ready for pickup'+(b?' at '+cap(b):'')+'. 🌸 Please collect it soon so the flowers stay fresh.';
else if(id==='flowershopoffer')out='🌸 Special Flower Offer! 🌸\\n\\n'+cap(a)+(b?' — valid till '+b:'')+'.\\nOrder fresh bouquets and garlands today! 💐';
else if(id==='weddingflowerquote')out='Dear '+cap(a)+',\\n\\nThank you for your wedding flower enquiry'+(b?' for '+b:'')+'. 💒 We will share decoration options and an honest estimate. Please share your venue and colour theme.';
else if(id==='flowerreview')out='Namaste '+cap(a)+' ji 🙏\\n\\nThank you for buying flowers from '+(b?cap(b):'our shop')+'. If you liked the freshness, please share a few words of review — it helps our small shop a lot! ⭐';
else if(id==='festivalgarland')out='🪔 '+cap(a)+' garland pre-orders are open'+(b?' at '+cap(b):'')+'!\\n\\nBook marigold garlands and pooja flowers early to avoid the rush. Fresh flowers, fair prices. 🌼';
else if(id==='flowerdeliveryupdate')out='Namaste '+cap(a)+' ji 🙏\\n\\nYour flowers are on the way'+(b?' and should reach '+b:'')+'. 🛵 Please keep your phone nearby.';
else if(id==='floristvacancy')out='🧑‍🌾 Vacancy\\n\\n'+cap(a)+' needs a florist helper'+(b?' ('+b+')':'')+'. Garland making experience is a plus. Please visit the shop with ID proof. Salary as per experience.';
else if(id==='newflowersarrived')out='🌷 Fresh arrival!\\n\\n'+cap(a)+' have just arrived'+(b?' at '+cap(b):'')+'. Limited stock — order your bouquet today! 💐';
else if(id==='flowerthanks')out='Dear '+cap(a)+',\\n\\nThank you for visiting '+(b?cap(b):'our flower shop')+' today. 🌸 We hope the flowers bring smiles at home. Visit again soon!';
document.getElementById('w44a'+id+'O').textContent=out;}
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('840 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 840 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 840 free everyday tools';
    t.desc='840 free on-device tools with instant search filter: bouquet order cost, flower shop daily earning and rent per day, marigold garland cost, rose bunch price, wedding flower budget, unsold flower wastage, mandi purchase and florist course payback. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('520 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 520 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 520 free playable games';
    g.desc='520 free browser games with instant search filter: multiply by twenty one, divide by thirteen, add and subtract eight hundred ninety nine, crore to lakh, dozen pairs to pieces, years to days, kilograms to grams, multiple of twenty and twenty four picks. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Cash Book Basics'))l.extra=(l.extra||'')+LEARN;
  const a=SEO_PAGES['/assistants/'];
  if(a&&!(a.extra||'').includes('120 total')){
    a.extra=(a.extra||'')+ASSIST;
    a.title='ZEProX AI Assistants — 120 Instant On-Device Helpers';
    a.h1='🤖 AI Assistants — 120 instant helpers';
    a.desc='120 free instant assistants on your device: bouquet order confirmations, flower pickup and delivery updates, flower shop offers, wedding flower replies, festival garland pre-orders, review requests and florist vacancy notices. Honest rule-based helpers, not an LLM. No login.';
  }
  const ai=SEO_PAGES['/ai/'];
  if(ai&&ai.extra)ai.extra=ai.extra.replace(/110 instant assistants/g,'120 instant assistants').replace(/110 free instant assistants/g,'120 free instant assistants');
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/510 games/g,'520 games').replace(/820 on-device tools/g,'840 on-device tools').replace(/820 everyday tools/g,'840 everyday tools').replace(/820 free tools/g,'840 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'520 games').replace(/\d+ free tools/g,'840 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w44'))s.extra=(s.extra||'')+`<script>/*zx-search-w44*/try{IDX.push({t:'Tools — 840 free tools',u:'/tools/'},{t:'Games — 520 playable games',u:'/games/'},{t:'AI Assistants — 120 instant helpers',u:'/assistants/'},{t:'Bouquet order cost calculator',u:'/tools/#w44bouquetorder'},{t:'Flower shop daily earning calculator',u:'/tools/#w44flowershopday'},{t:'Wedding flower decoration budget',u:'/tools/#w44weddingflowers'},{t:'Multiply by twenty one sprint game',u:'/games/#w44gtimestwentyone'},{t:'Multiple of twenty four pick game',u:'/games/#w44gmultiple24'},{t:'Cash book basics practice',u:'/learn/#w44lcashbook'},{t:'Bouquet order confirmation helper',u:'/assistants/#w44abouquetconfirm'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
