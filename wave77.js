'use strict';
/* Infinity 2.0 Waves 287-290 (STAGING): Tools+20 (=1500), Games+10 (=850), Learn+10, final audit. On-device, estimates labelled, points only, no gambling. Production untouched. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function est(expr){return "return 'Estimated amount \\u2248 '+(Math.round(("+expr+")*100)/100).toLocaleString('en-IN')+' (estimate only).'"}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B');if(!q)return;if(i>=g[3].length){q.textContent='Done! Score '+score+' / '+g[3].length;b.innerHTML='';return}q.textContent=g[3][i][0];b.innerHTML='';g[3][i][1].forEach(function(o,idx){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){if(idx===g[3][i][2])score++;i++;show()};b.appendChild(btn)})}show()})})();</script>`}
/* Wave 287: Tools +20 = 1500 (tattoo academy cost; adults 18+ training context, hygiene first) */
const TOOL_SPECS=[
["tatday", "🖋️", "Tattoo Academy Daily Earning Estimate", [["Students present", 30], ["Fee per student per day ₹", 900], ["Daily cost ₹", 17500]],est("v[0]*v[1]-v[2]")],
["tatrent", "🏢", "Tattoo Academy Rent Per Day", [["Monthly rent ₹", 85000], ["Open days", 26]],est("v[0]/Math.max(1,v[1])")],
["tatbatch", "👥", "Tattoo Batch Fee Collection Estimate", [["Students in batch", 20], ["Monthly fee ₹", 6500]],est("v[0]*v[1]")],
["tatmentor", "🧑‍🏫", "Tattoo Mentor Cost Per Session", [["Mentor monthly pay ₹", 70000], ["Sessions per month", 44]],est("v[0]/Math.max(1,v[1])")],
["tatkit", "🎒", "Tattoo Starter Kit Order Estimate", [["Kits", 45], ["Cost per kit ₹", 3500]],est("v[0]*v[1]")],
["tatmargin", "📊", "Tattoo Academy Margin Percent Estimate", [["Monthly income ₹", 350000], ["Monthly cost ₹", 255000]],est("(v[0]-v[1])/Math.max(1,v[0])*100")],
["tathelper", "🧹", "Tattoo Academy Helper Cost Per Day", [["Helper monthly pay ₹", 18000], ["Open days", 26]],est("v[0]/Math.max(1,v[1])")],
["tatpayback", "💰", "Tattoo Academy Setup Payback Months", [["Setup cost ₹", 700000], ["Monthly surplus ₹", 95000]],est("v[0]/Math.max(1,v[1])")],
["tatdemo", "✨", "Tattoo Demo Session Earning Estimate", [["Demo seats", 24], ["Fee per seat ₹", 499]],est("v[0]*v[1]")],
["tatonline", "💻", "Tattoo Online Class Earning Estimate", [["Online students", 60], ["Fee per student ₹", 1099]],est("v[0]*v[1]")],
["tatbreakeven", "⚖️", "Tattoo Break-Even Students Estimate", [["Monthly fixed cost ₹", 255000], ["Fee per student ₹", 6500]],est("Math.ceil(v[0]/Math.max(1,v[1]))")],
["tatseason", "📅", "Tattoo Admission Season Planner", [["Target admissions", 130], ["Admission days", 42]],est("v[0]/Math.max(1,v[1])")],
["tatink", "🎨", "Tattoo Ink Set Order Estimate", [["Ink sets", 40], ["Cost per set ₹", 1200]],est("v[0]*v[1]")],
["tatbed", "🛏️", "Tattoo Studio Bed Order Estimate", [["Beds", 8], ["Cost per bed ₹", 15000]],est("v[0]*v[1]")],
["tatwastage", "🗑️", "Tattoo Academy Unused Seat Wastage Estimate", [["Empty seats", 4], ["Fee per seat ₹", 6500]],est("v[0]*v[1]")],
["tatelectric", "⚡", "Tattoo Academy Electricity Cost Per Day", [["Monthly bill ₹", 22000], ["Open days", 26]],est("v[0]/Math.max(1,v[1])")],
["tatrefund", "↩️", "Tattoo Academy Fee Refund Estimate", [["Refunds", 3], ["Average refund ₹", 4000]],est("v[0]*v[1]")],
["tatworkshop", "🛠️", "Tattoo Workshop Seat Earning Estimate", [["Workshop seats", 24], ["Fee per seat ₹", 999]],est("v[0]*v[1]")],
["tatworkbook", "📘", "Tattoo Workbook Order Estimate", [["Workbooks", 100], ["Cost per workbook ₹", 320]],est("v[0]*v[1]")],
["tatpractice", "🌸", "Tattoo Practice Skin Order Estimate", [["Practice skins", 200], ["Cost per skin ₹", 150]],est("v[0]*v[1]")]
];
const TOOLS=CSS+`<div class="card"><h2>🆕 20 more tools — 1500 total</h2><p>Tattoo academy calculators (adults 18+; hygiene and licensed practice first). On-device, estimates only.</p><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w77'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w77'+s[0]+i,f[0],f[1])}).join('')+btn("w77tool('"+s[0]+"')")+out('w77'+s[0]+'O'));
}).join('')+`</div></div><script>var W77T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w77tool(id){var s=W77T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w77'+id+i).value)||0);try{document.getElementById('w77'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w77'+id+'O').textContent='Please check the numbers.'}}
</script>`;
/* Wave 288: Games +10 interactive = 850 */
const SPRINTS=[["times54","✖️","Multiply By Fifty Four Sprint","Multiply by 54."],["divide43","➗","Divide By Forty Three Sprint","Divide by 43."],["add4099","➕","Add Four Thousand Ninety Nine Sprint","Add 4099."],["sub4099","➖","Subtract Four Thousand Ninety Nine Sprint","Subtract 4099."],["hectaresares","🌾","Hectares To Ares Sprint Plus","How many ares in hectares?"],["sqmha","📐","Square Metres To Hectares Sprint","How many hectares in square metres?"],["gallonslitres","🧪","Gallons To Litres Sprint","About how many litres in gallons? (1 gallon ≈ 4 litres)"],["milestonnes","⚖️","Miles To Kilometres Sprint Plus","About how many kilometres in miles? (1 mile ≈ 1.6 km)"]];
const PICKS=[["multiple345","🔢","Multiple Of Three Hundred Forty Five Pick","Which one is a multiple of 345?"],["multiple350","🎯","Multiple Of Three Hundred Fifty Pick","Which one is a multiple of 350?"]];
const GAMES=CSS+`<h2>🆕 10 interactive games — 850 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w77g'+g[0],g[1],g[2],`<p id="w77${g[0]}Q">${g[3]}</p><input id="w77${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w77sprintNew('"+g[0]+"')",'▶ New question')+btn("w77sprintCheck('"+g[0]+"')",'Check')+out('w77'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w77g'+g[0],g[1],g[2],`<p id="w77${g[0]}Q">${g[3]}</p><div id="w77${g[0]}B"></div>`+btn("w77pick('"+g[0]+"')",'▶ Start')+out('w77'+g[0]+'O'))}).join('')+
`</div><script>
function w77o(id,t){document.getElementById(id).textContent=t}
var W77SP={};
function w77sprintNew(id){var a,q,ans;
 if(id==='times54'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 54?';ans=a*54}
 else if(id==='divide43'){a=(11+Math.floor(Math.random()*89))*43;q='What is '+a+' ÷ 43?';ans=a/43}
 else if(id==='add4099'){a=101+Math.floor(Math.random()*899);q='What is '+a+' + 4099?';ans=a+4099}
 else if(id==='sub4099'){a=4200+Math.floor(Math.random()*400);q='What is '+a+' − 4099?';ans=a-4099}
 else if(id==='hectaresares'){a=1+Math.floor(Math.random()*19);q='How many ares are there in '+a+' hectares?';ans=a*100}
 else if(id==='sqmha'){a=(1+Math.floor(Math.random()*19))*10000;q='How many hectares are there in '+a+' square metres?';ans=a/10000}
 else if(id==='gallonslitres'){a=1+Math.floor(Math.random()*19);q='About how many litres are there in '+a+' gallons? (1 gallon ≈ 4 litres)';ans=a*4}
 else{a=(1+Math.floor(Math.random()*19))*5;q='About how many kilometres are there in '+a+' miles? (1 mile ≈ 1.6 km)';ans=a*1.6}
 W77SP[id]=ans;w77o('w77'+id+'Q',q);document.getElementById('w77'+id+'I').value='';w77o('w77'+id+'O','')}
function w77sprintCheck(id){var v=parseFloat(document.getElementById('w77'+id+'I').value);if(W77SP[id]===undefined){w77o('w77'+id+'O','Tap New question first.');return}w77o('w77'+id+'O',Math.abs(v-W77SP[id])<0.01?'✅ Correct!':'❌ Answer was '+W77SP[id]+'. Try a new question.')}
function w77pick(id){var m=id==='multiple345'?345:350;var good=m*(2+Math.floor(Math.random()*11));var opts=[good];while(opts.length<4){var x=good+[-3,-2,-1,1,2,3][Math.floor(Math.random()*6)]*5;if(opts.indexOf(x)<0&&x>0)opts.push(x)}opts.sort(function(){return Math.random()-0.5});var b=document.getElementById('w77'+id+'B');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){w77o('w77'+id+'O',o===good?'✅ Correct!':'❌ Try again — tap Start for a new one.')};b.appendChild(btn)})}
</script>`;
/* Wave 289: Learn +10 (Pinnacle drills) */
const LEARN=[["cashflowpinnacle", "💵", "Accountancy: Cash Flow Pinnacle Drill", [["Cash flow from operations excludes?", ["Dividend paid", "Cash sales", "Wages paid"], 0], ["Purchase of machinery is?", ["Investing outflow", "Operating inflow", "Financing inflow"], 0], ["Cash equivalents are investments maturing within?", ["3 months", "3 years", "10 years"], 0]]], ["ratiopinnacle", "📐", "Accountancy: Ratio Analysis Pinnacle Drill", [["Quick ratio excludes?", ["Inventory", "Cash", "Debtors"], 0], ["Proprietary ratio = shareholders funds divided by?", ["Total assets", "Sales", "Debt"], 0], ["Operating ratio measures?", ["Operating cost vs revenue", "Liquidity", "Solvency"], 0]]], ["partnerpinnacle", "🤝", "Accountancy: Partnership Pinnacle Drill", [["At retirement, goodwill is adjusted in?", ["Gaining ratio", "Sacrificing ratio", "Equal ratio"], 0], ["Partner loan interest without deed is?", ["6% p.a.", "12% p.a.", "Nil"], 0], ["Revaluation profit is shared by partners in?", ["Old ratio", "New ratio", "Equal ratio"], 0]]], ["companypinnacle", "🏢", "Accountancy: Company Accounts Pinnacle Drill", [["Calls in arrears are shown as?", ["Deduction from share capital", "Asset", "Reserve"], 0], ["Premium on redemption of debentures is?", ["Loss", "Profit", "Asset"], 0], ["Bonus shares are issued from?", ["Reserves", "Borrowings", "Sales"], 0]]], ["indexpinnacle", "📈", "Statistics: Index Numbers Pinnacle Drill", [["Paasche index uses weights of?", ["Current year", "Base year", "First year"], 0], ["Fisher index is also called?", ["Ideal index", "Simple index", "Chain index"], 0], ["Index numbers help measure?", ["Price change", "Profit only", "Population"], 0]]], ["demandpinnacle", "📉", "Economics: Demand Pinnacle Drill", [["Giffen goods show demand rising when price?", ["Rises", "Falls", "Stays"], 0], ["Cross elasticity measures demand change due to?", ["Related good price", "Own income", "Tax only"], 0], ["Unit elastic demand means elasticity equals?", ["1", "0", "Infinity"], 0]]], ["marketingpinnacle", "📣", "Business: Marketing Mix Pinnacle Drill", [["Price skimming means initial price is?", ["High", "Low", "Zero"], 0], ["Channel of distribution moves goods from?", ["Producer to consumer", "Consumer to bank", "Bank to producer"], 0], ["Sales promotion includes?", ["Discount offers", "Only salary", "Rent"], 0]]], ["sandhipinnacle", "🕉️", "Hindi: Sandhi Pinnacle Drill", [["पुस्तकालय = ?", ["पुस्तक + आलय", "पुस्त + कालय", "पुस्तका + लय"], 0], ["देवेन्द्र me sandhi hai?", ["Gun", "Yan", "Vriddhi"], 0], ["नयन = ?", ["ने + अन", "नय + न", "ना + यन"], 0]]], ["reportedpinnacle", "🗣️", "English: Reported Speech Pinnacle Drill", [["He said, 'I have finished.' → He said he ___ finished.", ["had", "has", "have"], 0], ["She said, 'Open the door.' → She told me ___ the door.", ["to open", "open", "opens"], 0], ["They said, 'We are ready.' → They said they ___ ready.", ["were", "are", "is"], 0]]], ["networkpinnacle", "🌐", "Computer: Networks Pinnacle Drill", [["HTTP is used for?", ["Web pages", "Printing only", "Charging"], 0], ["IP address identifies a?", ["Device on network", "Person", "File"], 0], ["Wi-Fi uses?", ["Radio waves", "Water pipes", "Sound only"], 0]]]];
const LEARN_HTML=CSS+`<div class="card"><h2>🆕 10 more learn activities</h2><p>Instant checking, on your device.</p><div class="u-grid">`+quizCards(LEARN,'w77l')+`</div></div>`+quizScript(LEARN,'w77l');
/* Wave 290: final audit counts */
function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('1500 total')){t.extra=(t.extra||'')+TOOLS;t.title='Free Online Tools — 1500 Calculators & Utilities | ZEProX';t.h1='🛠️ ZEProX Tools — 1500 free everyday tools';t.desc='1500 free on-device tools with instant search filter: tattoo academy daily earning and rent per day, batch fees, mentor cost, admission season planner and break-even students. No login.';}
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('850 total')){g.extra=(g.extra||'')+GAMES;g.title='Free Browser Games — 850 Playable Games | ZEProX';g.h1='🎮 ZEProX Games — 850 free playable games';g.desc='850 free browser games with instant search filter: multiply by fifty four, divide by forty three, add and subtract four thousand ninety nine, hectares and gallons sprints, multiple of three hundred forty five and three hundred fifty picks. Points only, no gambling.';}
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('w77l'))l.extra=(l.extra||'')+LEARN_HTML;
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/840 games/g,'850 games').replace(/1480 on-device tools/g,'1500 on-device tools').replace(/1480 everyday tools/g,'1500 everyday tools').replace(/1480 free tools/g,'1500 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'850 games').replace(/\d+ free tools/g,'1500 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w77'))s.extra=(s.extra||'')+`<script>/*zx-search-w77*/try{IDX.push({t:'Tools — 1500 free tools',u:'/tools/'},{t:'Games — 850 playable games',u:'/games/'},{t:'Tattoo academy daily earning calculator',u:'/tools/#w77tatday'},{t:'Admission season tattoo planner',u:'/tools/#w77tatseason'},{t:'Multiply by fifty four sprint game',u:'/games/#w77gtimes54'},{t:'Cash flow pinnacle drill',u:'/learn/#w77lcashflowpinnacle'})}catch(e){}</script>`;
}
module.exports={apply};
