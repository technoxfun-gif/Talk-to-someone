'use strict';
/* Infinity 2.0 Waves 455-458 (STAGING): Tools+20 (=2340), Games+10 (=1270 verified: 1258 cards + 12 section), Learn+10 (=619 cards), Wave 458 final audit. Communities 530 / Assistants 370 / Stories 70 unchanged. On-device, estimates labelled, points only, no gambling. Production untouched. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B');if(!q)return;if(i>=g[3].length){q.textContent='Done! Score '+score+' / '+g[3].length;b.innerHTML='';return}q.textContent=g[3][i][0];b.innerHTML='';g[3][i][1].forEach(function(o,idx){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){if(idx===g[3][i][2])score++;i++;show()};b.appendChild(btn)})}show()})})();<\/script>`}
/* Wave 455: Tools +20 = 2340 (cane craft academy cost) */
function est(expr){return "return 'Estimated amount \\u2248 '+(Math.round(("+expr+")*100)/100).toLocaleString('en-IN')+' (estimate only).'"}
const TOOL_SPECS=[
["ccday","🪑","Cane Craft Academy Daily Earning Estimate",[["Students present",18],["Fee per student per day ₹",2140],["Daily cost ₹",28600]],est("v[0]*v[1]-v[2]")],
["ccrent","🏢","Cane Craft Academy Rent Per Day Estimate",[["Monthly rent ₹",156000],["Working days",26]],est("v[0]/Math.max(v[1],1)")],
["ccbatch","👥","Cane Craft Academy Batch Fee Collection Estimate",[["Students in batch",22],["Fee per student ₹",46000]],est("v[0]*v[1]")],
["ccmentor","🧑‍🏫","Cane Craft Academy Mentor Cost Per Session Estimate",[["Mentor monthly pay ₹",162000],["Sessions per month",48]],est("v[0]/Math.max(v[1],1)")],
["cckit","🧰","Cane Craft Academy Starter Kit Cost Estimate",[["Kits",24],["Cost per kit ₹",10100]],est("v[0]*v[1]")],
["ccmargin","📊","Cane Craft Academy Margin Percent Estimate",[["Revenue ₹",1460000],["Cost ₹",1022000]],est("(v[0]-v[1])/Math.max(v[0],1)*100")],
["cchelper","🤝","Cane Craft Academy Helper Cost Per Day Estimate",[["Helpers",2],["Daily pay each ₹",1600]],est("v[0]*v[1]")],
["ccsetup","🏗️","Cane Craft Academy Setup Payback Months Estimate",[["Setup cost ₹",3300000],["Monthly surplus ₹",342000]],est("v[0]/Math.max(v[1],1)")],
["ccdemo","🔔","Cane Craft Academy Demo Seats Earning Estimate",[["Demo seats",48],["Fee per seat ₹",849]],est("v[0]*v[1]")],
["cconline","💻","Cane Craft Academy Online Class Earning Estimate",[["Online students",128],["Fee per student ₹",4800]],est("v[0]*v[1]")],
["ccbreak","⚖️","Cane Craft Academy Break Even Students Estimate",[["Monthly fixed cost ₹",654000],["Fee per student ₹",51000]],est("Math.ceil(v[0]/Math.max(v[1],1))")],
["ccseason","📅","Admission Season Cane Craft Academy Planner Estimate",[["Enquiries",480],["Conversion percent",17]],est("v[0]*v[1]/100")],
["ccbenches","🪑","Cane Craft Academy Practice Workbench Order Estimate",[["Practice workbenches",12],["Cost each ₹",42000]],est("v[0]*v[1]")],
["cctools","🔨","Cane Craft Academy Tool Set Order Estimate",[["Tool sets",30],["Cost per set ₹",9500]],est("v[0]*v[1]")],
["ccbundles","🎋","Cane Craft Academy Cane Bundle Order Estimate",[["Cane bundles",270],["Cost per bundle ₹",880]],est("v[0]*v[1]")],
["ccwaste","♻️","Cane Craft Academy Cane Wastage Cost Estimate",[["Bundles used",270],["Wastage percent",11],["Cost per bundle ₹",880]],est("v[0]*v[1]/100*v[2]")],
["ccelec","⚡","Cane Craft Academy Electricity Per Day Estimate",[["Units per day",182],["Rate per unit ₹",9]],est("v[0]*v[1]")],
["ccrefund","↩️","Cane Craft Academy Refund Reserve Estimate",[["Fees collected ₹",1080000],["Refund reserve percent",4]],est("v[0]*v[1]/100")],
["ccworkshop","🎟️","Cane Craft Academy Workshop Seats Earning Estimate",[["Workshop seats",30],["Fee per seat ₹",6600]],est("v[0]*v[1]")],
["ccbooks","📚","Cane Craft Academy Workbook Order Estimate",[["Workbooks",172],["Cost each ₹",520]],est("v[0]*v[1]")]];
const TOOLS=CSS+`<div class="card"><h2>🆕 20 more tools — 2340 total</h2><p>Cane craft academy calculators. On-device, estimates only.</p><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w119'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w119'+s[0]+i,f[0],f[1])}).join('')+btn("w119tool('"+s[0]+"')")+out('w119'+s[0]+'O'));
}).join('')+`</div></div><script>var W119T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w119tool(id){var s=W119T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w119'+id+i).value)||0);try{document.getElementById('w119'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w119'+id+'O').textContent='Please check the numbers.'}}
<\/script>`;
/* Wave 456: Games +10 interactive = 1270 verified (1258 cards + 12 section) */
const SPRINTS=[["times96","✖️","Multiply By Ninety Six Sprint","Multiply by 96."],["divide85","➗","Divide By Eighty Five Sprint","Divide by 85."],["add8299","➕","Add Eight Thousand Two Hundred Ninety Nine Sprint","Add 8299."],["sub8299","➖","Subtract Eight Thousand Two Hundred Ninety Nine Sprint","Subtract 8299."],["chairscane","🪑","Cane Craft Chairs Total Sprint","Chairs per row."],["basketcane","🧺","Cane Craft Baskets Made Sprint","Baskets per maker."],["stoolscane","🟤","Cane Craft Stools Total Sprint","Stools per stack."],["bundlescane","🎋","Cane Craft Bundles Total Sprint","Bundles per shelf."],["benchescane","🪑","Cane Craft Benches Total Sprint","Benches per room."],["makerscane","👥","Cane Craft Makers Total Sprint","Makers per team."]];
const GAMES=CSS+`<h2>🆕 10 interactive games — 1270 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w119g'+g[0],g[1],g[2],`<p id="w119${g[0]}Q">${g[3]}</p><input id="w119${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w119sprintNew('"+g[0]+"')",'New question')+btn("w119sprintCheck('"+g[0]+"')",'Check')+out('w119'+g[0]+'O'))}).join('')+
`</div><script>
function w119o(id,t){document.getElementById(id).textContent=t}
var W119SP={};
function w119sprintNew(id){var a,q,ans;
 if(id==='times96'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 96?';ans=a*96}
 else if(id==='divide85'){a=(11+Math.floor(Math.random()*89))*85;q='What is '+a+' ÷ 85?';ans=a/85}
 else if(id==='add8299'){a=101+Math.floor(Math.random()*899);q='What is '+a+' + 8299?';ans=a+8299}
 else if(id==='sub8299'){a=8300+Math.floor(Math.random()*400);q='What is '+a+' − 8299?';ans=a-8299}
 else if(id==='chairscane'){a=[6,8,10][Math.floor(Math.random()*3)];var b=[4,5,6][Math.floor(Math.random()*3)];q=b+' rows have '+a+' cane chairs each. Total chairs?';ans=a*b}
 else if(id==='basketcane'){a=[4,5,6][Math.floor(Math.random()*3)];q='Each maker weaves '+a+' cane baskets a week. How many baskets by 9 makers in a week?';ans=a*9}
 else if(id==='stoolscane'){a=[7,9,11][Math.floor(Math.random()*3)];var b=[3,4,5][Math.floor(Math.random()*3)];q=b+' stacks have '+a+' cane stools each. Total stools?';ans=a*b}
 else if(id==='bundlescane'){a=[12,15,18][Math.floor(Math.random()*3)];var b=[4,5,6][Math.floor(Math.random()*3)];q=b+' shelves hold '+a+' cane bundles each. Total bundles?';ans=a*b}
 else if(id==='benchescane'){a=[5,6,8][Math.floor(Math.random()*3)];var b=[3,4,5][Math.floor(Math.random()*3)];q=b+' rooms have '+a+' cane benches each. Total benches?';ans=a*b}
 else if(id==='makerscane'){a=[3,4,5][Math.floor(Math.random()*3)];var e=[3,4,5][Math.floor(Math.random()*3)];q=e+' teams have '+a+' cane makers each. Total makers?';ans=a*e}
 W119SP[id]=ans;w119o('w119'+id+'Q',q);w119o('w119'+id+'O','');var inp=document.getElementById('w119'+id+'I');if(inp)inp.value=''}
function w119sprintCheck(id){if(W119SP[id]===undefined)w119sprintNew(id);var v=parseFloat(document.getElementById('w119'+id+'I').value);w119o('w119'+id+'O',Math.abs(v-W119SP[id])<0.01?'✅ Correct! +10 points':'❌ Try again. Answer: '+W119SP[id])}
['times96','divide85','add8299','sub8299','chairscane','basketcane','stoolscane','bundlescane','benchescane','makerscane'].forEach(w119sprintNew);
<\/script>`;
/* Wave 457: Learn +10 (Phoenix drills) */
const LEARN=[
["cashflowphoenix","💵","Accountancy: Cash Flow Phoenix Drill",[["Interest received on investments is? ",["Operating","Investing","Financing"],1],["Repayment of a long-term loan is? ",["Financing outflow","Investing inflow","Operating inflow"],0],["Depreciation is added back because it is? ",["A cash expense","A non-cash expense","A financing item"],1]]],
["ratiophoenix","📊","Accountancy: Ratio Analysis Phoenix Drill",[["Liquid assets exclude which item? ",["Debtors","Cash","Stock"],2],["Proprietary ratio compares equity with? ",["Total assets","Sales","Current liabilities"],0],["Inventory turnover ratio measures? ",["Stock movement speed","Profit margin","Debt level"],0]]],
["partnershipphoenix","🤝","Accountancy: Partnership Phoenix Drill",[["Goodwill raised at admission is shared in? ",["Old ratio","Sacrificing ratio","Equal ratio"],1],["A partner's loan to the firm earns interest at? ",["6% p.a. if no agreement","12% always","No interest ever"],0],["Revaluation profit is shared in? ",["New ratio","Old ratio","Sacrificing ratio"],1]]],
["companyphoenix","🏢","Accountancy: Company Accounts Phoenix Drill",[["Minimum subscription is generally what percent of issue? ",["50%","75%","90%"],2],["Forfeited shares account balance is transferred to? ",["Capital reserve","General reserve","Profit and loss"],0],["Debentures issued as collateral security are? ",["A real liability","An additional security","Share capital"],1]]],
["indexphoenix","📈","Statistics: Index Numbers Phoenix Drill",[["Laspeyres index uses quantities of? ",["Current year","Base year","Average year"],1],["Index numbers are expressed as? ",["Percentages","Rupees","Ratios only"],0],["Chain base index compares with? ",["Fixed base year","Previous year","Next year"],1]]],
["demandphoenix","🛒","Economics: Demand Phoenix Drill",[["Giffen goods show demand rising when price? ",["Falls","Rises","Stays fixed"],1],["Cross elasticity for substitute goods is? ",["Negative","Positive","Zero"],1],["Movement along a demand curve is caused by change in? ",["Income","Own price","Taste"],1]]],
["marketingphoenix","📣","Business: Marketing Mix Phoenix Drill",[["Skimming pricing starts with price? ",["Low","High","Zero"],1],["Wholesalers are part of which P? ",["Product","Place","Promotion"],1],["Personal selling is which type of promotion? ",["Non-personal","Personal","Mass media"],1]]],
["sandhiphoenix","🔤","Hindi: Sandhi Phoenix Drill",[["रवीन्द्र = रवि + ? ",["इन्द्र","न्द्र","ईन्द्र"],0],["पवन में संधि है? ",["अयादि","गुण","यण"],0],["दिग्गज = दिक् + ? ",["गज","अगज","ग्गज"],0]]],
["speechphoenix","🗣️","English: Reported Speech Phoenix Drill",[["She said, 'I will come.' → She said she ___ come. ",["will","would","shall"],1],["He said, 'I saw her yesterday.' → He said he had seen her ___ . ",["yesterday","the previous day","tomorrow"],1],["'Please wait,' she said. → She requested me ___ wait. ",["to","for","that"],0]]],
["networkphoenix","🌐","Computer: Networks Phoenix Drill",[["LAN usually covers? ",["A building or campus","Many countries","The whole world"],0],["Which device connects different networks? ",["Router","Monitor","Keyboard"],0],["Wi-Fi uses which waves? ",["Sound waves","Radio waves","Water waves"],1]]]];
const LEARN_HTML=CSS+`<div class="card"><h2>🆕 10 more learn activities</h2><p>Instant checking, on your device.</p><div class="u-grid">`+quizCards(LEARN,'w119l')+`</div></div>`+quizScript(LEARN,'w119l');
/* Wave 458: final audit — counts/nav/search refresh only */
function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('2340 total')){t.extra=(t.extra||'')+TOOLS;t.title='Free Online Tools — 2340 Calculators & Utilities | ZEProX';t.h1='🛠️ ZEProX Tools — 2340 free everyday tools';t.desc='2340 free on-device tools: calculators, converters, planners and academy cost estimators. No login, estimates labelled.';}
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('1270 total')){g.extra=(g.extra||'')+GAMES;g.title='Free Browser Games — 1270 Playable Games | ZEProX';g.h1='🎮 ZEProX Games — 1270 free playable games';g.desc='1270 free browser games: puzzles, sprints, quizzes and arcade. Points only, no gambling, no download.';}
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('w119l'))l.extra=(l.extra||'')+LEARN_HTML;
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/1260 games/g,'1270 games').replace(/2320 on-device tools/g,'2340 on-device tools').replace(/2320 everyday tools/g,'2340 everyday tools').replace(/2320 free tools/g,'2340 free tools').replace(/\d+ browser games/g,'1270 browser games').replace(/\d+ interest communities/g,'530 interest communities');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'1270 games').replace(/\d+ browser games/g,'1270 browser games').replace(/\d+ interest communities/g,'530 interest communities').replace(/\d+ free tools/g,'2340 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w119'))s.extra=(s.extra||'')+`<script>/*zx-search-w119*/try{IDX.push({t:'Tools — 2340 free tools',u:'/tools/'},{t:'Games — 1270 playable games',u:'/games/'},{t:'Cane craft academy daily earning calculator',u:'/tools/#w119ccday'},{t:'Multiply by ninety six sprint game',u:'/games/#w119gtimes96'},{t:'Cash flow Phoenix drill',u:'/learn/#w119lcashflowphoenix'})}catch(e){}<\/script>`;
}
module.exports={apply};
