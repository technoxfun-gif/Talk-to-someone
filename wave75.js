'use strict';
/* Infinity 2.0 Waves 279-282 (STAGING): Tools+20 (=1460), Games+10 (=830), Learn+10, Assistants+10 (=230). On-device, estimates labelled, points only, no gambling. Production untouched. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function est(expr){return "return 'Estimated amount \\u2248 '+(Math.round(("+expr+")*100)/100).toLocaleString('en-IN')+' (estimate only).'"}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B');if(!q)return;if(i>=g[3].length){q.textContent='Done! Score '+score+' / '+g[3].length;b.innerHTML='';return}q.textContent=g[3][i][0];b.innerHTML='';g[3][i][1].forEach(function(o,idx){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){if(idx===g[3][i][2])score++;i++;show()};b.appendChild(btn)})}show()})})();</script>`}
/* Wave 279: Tools +20 = 1460 (makeup academy cost) */
const TOOL_SPECS=[
["makeupday","💄","Makeup Academy Daily Earning Estimate",[["Students present",38],["Fee per student per day ₹",900],["Daily cost ₹",19500]],est("v[0]*v[1]-v[2]")],
["makeuprent","🏢","Makeup Academy Rent Per Day",[["Monthly rent ₹",95000],["Open days",26]],est("v[0]/Math.max(1,v[1])")],
["makeupbatch","👥","Makeup Batch Fee Collection Estimate",[["Students in batch",24],["Monthly fee ₹",6500]],est("v[0]*v[1]")],
["makeupmentor","🧑‍🏫","Makeup Mentor Cost Per Session",[["Mentor monthly pay ₹",75000],["Sessions per month",44]],est("v[0]/Math.max(1,v[1])")],
["makeupkit","🎒","Makeup Starter Kit Order Estimate",[["Kits",50],["Cost per kit ₹",3500]],est("v[0]*v[1]")],
["makeupmargin","📊","Makeup Academy Margin Percent Estimate",[["Monthly income ₹",380000],["Monthly cost ₹",280000]],est("(v[0]-v[1])/Math.max(1,v[0])*100")],
["makeuphelper","🧹","Makeup Academy Helper Cost Per Day",[["Helper monthly pay ₹",20000],["Open days",26]],est("v[0]/Math.max(1,v[1])")],
["makeuppayback","💰","Makeup Academy Setup Payback Months",[["Setup cost ₹",800000],["Monthly surplus ₹",100000]],est("v[0]/Math.max(1,v[1])")],
["makeupdemo","✨","Makeup Demo Session Earning Estimate",[["Demo seats",30],["Fee per seat ₹",499]],est("v[0]*v[1]")],
["makeuponline","💻","Makeup Online Class Earning Estimate",[["Online students",70],["Fee per student ₹",1200]],est("v[0]*v[1]")],
["makeupbreakeven","⚖️","Makeup Break-Even Students Estimate",[["Monthly fixed cost ₹",280000],["Fee per student ₹",6500]],est("Math.ceil(v[0]/Math.max(1,v[1]))")],
["makeupseason","📅","Makeup Admission Season Planner",[["Target admissions",160],["Admission days",45]],est("v[0]/Math.max(1,v[1])")],
["makeupbrush","🖌️","Makeup Brush Set Order Estimate",[["Brush sets",40],["Cost per set ₹",1200]],est("v[0]*v[1]")],
["makeupchair","🪑","Makeup Studio Chair Order Estimate",[["Chairs",10],["Cost per chair ₹",9500]],est("v[0]*v[1]")],
["makeupwastage","🗑️","Makeup Academy Unused Seat Wastage Estimate",[["Empty seats",5],["Fee per seat ₹",6500]],est("v[0]*v[1]")],
["makeupelectric","⚡","Makeup Academy Electricity Cost Per Day",[["Monthly bill ₹",24000],["Open days",26]],est("v[0]/Math.max(1,v[1])")],
["makeuprefund","↩️","Makeup Academy Fee Refund Estimate",[["Refunds",4],["Average refund ₹",4000]],est("v[0]*v[1]")],
["makeupworkshop","🛠️","Makeup Workshop Seat Earning Estimate",[["Workshop seats",28],["Fee per seat ₹",999]],est("v[0]*v[1]")],
["makeupworkbook","📘","Makeup Workbook Order Estimate",[["Workbooks",110],["Cost per workbook ₹",320]],est("v[0]*v[1]")],
["makeupbridal","👰","Bridal Makeup Practice Earning Estimate",[["Practice bookings",18],["Fee per booking ₹",2500]],est("v[0]*v[1]")]
];
const TOOLS=CSS+`<div class="card"><h2>🆕 20 more tools — 1460 total</h2><p>Makeup academy calculators. On-device, estimates only.</p><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w75'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w75'+s[0]+i,f[0],f[1])}).join('')+btn("w75tool('"+s[0]+"')")+out('w75'+s[0]+'O'));
}).join('')+`</div></div><script>var W75T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w75tool(id){var s=W75T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w75'+id+i).value)||0);try{document.getElementById('w75'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w75'+id+'O').textContent='Please check the numbers.'}}
</script>`;
/* Wave 280: Games +10 interactive = 830 */
const SPRINTS=[["times52","✖️","Multiply By Fifty Two Sprint","Multiply by 52."],["divide41","➗","Divide By Forty One Sprint","Divide by 41."],["add3899","➕","Add Three Thousand Eight Hundred Ninety Nine Sprint","Add 3899."],["sub3899","➖","Subtract Three Thousand Eight Hundred Ninety Nine Sprint","Subtract 3899."],["kgmg","⚖️","Kilograms To Milligrams Sprint Plus","How many milligrams in kilograms?"],["kllitres","🧊","Kilolitres To Litres Sprint","How many litres in kilolitres?"],["sqkmsqm","📐","Square Kilometres To Square Metres Sprint","How many square metres in square kilometres?"],["metrescmpro","📏","Metres To Centimetres Sprint Pro","How many centimetres in metres?"]];
const PICKS=[["multiple325","🔢","Multiple Of Three Hundred Twenty Five Pick","Which one is a multiple of 325?"],["multiple330","🎯","Multiple Of Three Hundred Thirty Pick","Which one is a multiple of 330?"]];
const GAMES=CSS+`<h2>🆕 10 interactive games — 830 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w75g'+g[0],g[1],g[2],`<p id="w75${g[0]}Q">${g[3]}</p><input id="w75${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w75sprintNew('"+g[0]+"')",'▶ New question')+btn("w75sprintCheck('"+g[0]+"')",'Check')+out('w75'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w75g'+g[0],g[1],g[2],`<p id="w75${g[0]}Q">${g[3]}</p><div id="w75${g[0]}B"></div>`+btn("w75pick('"+g[0]+"')",'▶ Start')+out('w75'+g[0]+'O'))}).join('')+
`</div><script>
function w75o(id,t){document.getElementById(id).textContent=t}
var W75SP={};
function w75sprintNew(id){var a,q,ans;
 if(id==='times52'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 52?';ans=a*52}
 else if(id==='divide41'){a=(11+Math.floor(Math.random()*89))*41;q='What is '+a+' ÷ 41?';ans=a/41}
 else if(id==='add3899'){a=101+Math.floor(Math.random()*899);q='What is '+a+' + 3899?';ans=a+3899}
 else if(id==='sub3899'){a=4000+Math.floor(Math.random()*400);q='What is '+a+' − 3899?';ans=a-3899}
 else if(id==='kgmg'){a=1+Math.floor(Math.random()*9);q='How many milligrams are there in '+a+' kilograms?';ans=a*1000000}
 else if(id==='kllitres'){a=1+Math.floor(Math.random()*19);q='How many litres are there in '+a+' kilolitres?';ans=a*1000}
 else if(id==='sqkmsqm'){a=1+Math.floor(Math.random()*9);q='How many square metres are there in '+a+' square kilometres?';ans=a*1000000}
 else{a=1+Math.floor(Math.random()*99);q='How many centimetres are there in '+a+' metres?';ans=a*100}
 W75SP[id]=ans;w75o('w75'+id+'Q',q);document.getElementById('w75'+id+'I').value='';w75o('w75'+id+'O','')}
function w75sprintCheck(id){var v=parseFloat(document.getElementById('w75'+id+'I').value);if(W75SP[id]===undefined){w75o('w75'+id+'O','Tap New question first.');return}w75o('w75'+id+'O',v===W75SP[id]?'✅ Correct!':'❌ Answer was '+W75SP[id]+'. Try a new question.')}
function w75pick(id){var m=id==='multiple325'?325:330;var good=m*(2+Math.floor(Math.random()*11));var opts=[good];while(opts.length<4){var x=good+[-3,-2,-1,1,2,3][Math.floor(Math.random()*6)]*5;if(opts.indexOf(x)<0&&x>0)opts.push(x)}opts.sort(function(){return Math.random()-0.5});var b=document.getElementById('w75'+id+'B');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){w75o('w75'+id+'O',o===good?'✅ Correct!':'❌ Try again — tap Start for a new one.')};b.appendChild(btn)})}
</script>`;
/* Wave 281: Learn +10 (Summit drills) */
const LEARN=[
["cashflowsummit","💵","Accountancy: Cash Flow Summit Drill",[["Cash flow statement is prepared as per?",["AS-3","AS-10","AS-16"],0],["Interest received is which activity for non-financial enterprise?",["Investing","Financing","Operating only"],0],["Closing cash = opening cash plus?",["Net cash flow","Profit only","Sales"],0]]],
["ratiosummit","📐","Accountancy: Ratio Analysis Summit Drill",[["Current ratio ideal is?",["2:1","1:1","4:1"],0],["Debt-equity ratio measures?",["Long-term solvency","Liquidity","Profitability"],0],["Gross profit ratio = gross profit divided by?",["Revenue from operations","Capital","Assets"],0]]],
["partnersummit","🤝","Accountancy: Partnership Summit Drill",[["In absence of deed, profit sharing ratio is?",["Equal","Capital ratio","Unequal"],0],["Interest on drawings is charged when?",["Deed allows","Always","Never"],0],["Goodwill at admission is shared by old partners in?",["Sacrificing ratio","Equal ratio","New ratio"],0]]],
["companysummit","🏢","Accountancy: Company Accounts Summit Drill",[["Share application money is shown as?",["Other current liabilities","Share capital","Reserve"],0],["Debentures are?",["Long-term borrowings","Share capital","Current assets"],0],["Dividend is paid on?",["Paid-up capital","Called-up only","Authorised capital"],0]]],
["indexsummit","📈","Statistics: Index Numbers Summit Drill",[["Base year index is always?",["100","0","50"],0],["CPI measures change in?",["Retail prices","Wholesale prices","Exports"],0],["Laspeyres index uses weights of?",["Base year","Current year","Average year"],0]]],
["demandsummit","📉","Economics: Demand Summit Drill",[["Law of demand: price rises, quantity demanded?",["Falls","Rises","Stays"],0],["Movement along demand curve is due to?",["Own price change","Income change","Taste change"],0],["Perfectly elastic demand curve is?",["Horizontal","Vertical","Downward"],0]]],
["marketingsummit","📣","Business: Marketing Mix Summit Drill",[["4 Ps include product, price, place and?",["Promotion","People only","Profit"],0],["Branding helps in?",["Product identification","Tax saving","Cost rise"],0],["Personal selling is?",["Direct communication","Mass media","Only online"],0]]],
["sandhisummit","🕉️","Hindi: Sandhi Summit Drill",[["विद्यालय ka sandhi-vichhed?",["विद्या + आलय","विद्य + आलय","विद्या + लय"],0],["महेश me kaunsi sandhi hai?",["Gun sandhi","Vriddhi sandhi","Yan sandhi"],0],["सूर्योदय = ?",["सूर्य + उदय","सूर्या + उदय","सूर्य + दय"],0]]],
["reportedsummit","🗣️","English: Reported Speech Summit Drill",[["He said, 'I am busy.' → He said that he ___ busy.",["was","is","am"],0],["She said, 'I will come.' → She said she ___ come.",["would","will","shall"],0],["They said, 'We won.' → They said they ___ won.",["had","have","has"],0]]],
["networksummit","🌐","Computer: Networks Summit Drill",[["LAN stands for?",["Local Area Network","Large Area Node","Linked Access Net"],0],["Which device connects different networks?",["Router","Monitor","Printer"],0],["WWW was invented by?",["Tim Berners-Lee","Bill Gates","Charles Babbage"],0]]]
];
const LEARN_HTML=CSS+`<div class="card"><h2>🆕 10 more learn activities</h2><p>Instant checking, on your device.</p><div class="u-grid">`+quizCards(LEARN,'w75l')+`</div></div>`+quizScript(LEARN,'w75l');
/* Wave 282: Assistants +10 = 230 (makeup academy messages) */
const ASSIST_SPECS=[["makeupadmission","💄","Makeup Academy Admission Confirmation","Student name, batch — e.g. Aarav, Morning batch"],["makeupfeereminder","💳","Makeup Academy Fee Reminder Message","Student name, due date — e.g. Meera, 10th"],["makeupoffer","🏷️","Makeup Academy Offer Message","Offer, last date — e.g. free demo week, Sunday"],["makeupdemoinvite","✨","Makeup Demo Class Invitation","Student name, date — e.g. Kabir, Saturday"],["makeupreview","⭐","Makeup Academy Review Request","Student name, academy — e.g. Aarav, Glow Academy"],["makeupnewbatch","🆕","Makeup New Batch Announcement","Batch, start date — e.g. Bridal batch, Monday"],["makeupparentmeet","👨‍👩‍👧","Makeup Academy Parent Meeting Invitation","Student name, date — e.g. Aarav, Sunday"],["makeupvacancy","🧑‍🏫","Makeup Trainer Vacancy Notice","Role, academy — e.g. makeup trainer, Glow Academy"],["makeupholiday","📅","Makeup Academy Holiday Notice","Day, reason — e.g. Sunday, festival holiday"],["makeupthanks","🙏","Makeup Academy Thank You Message","Student name, academy — e.g. Aarav, Glow Academy"]];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 230 total</h2><p>Honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w75a'+s[0],s[1],s[2],`<textarea id="w75a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w75assist('"+s[0]+"')",'✨ Generate')+out('w75a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w75assist(id){var v=document.getElementById('w75a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,—-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts.slice(1).join(', ');var T={
 makeupadmission:'Dear '+a+', your makeup academy admission is confirmed'+(b?' for '+b:'')+'. Please reach 10 minutes early and bring your starter kit. Welcome!',
 makeupfeereminder:'Dear '+a+', this is a gentle reminder that your makeup course fee is due'+(b?' by '+b:'')+'. Please pay at the academy desk or reply if you need help.',
 makeupoffer:'Special offer: '+a+(b?' — valid till '+b:'')+'. Join our makeup batches and learn bridal, party and everyday looks step by step. Reply to book your seat!',
 makeupdemoinvite:'Dear '+a+', you are invited to a free makeup demo class'+(b?' on '+b:'')+'. Come, watch a live look and see how easy learning can be!',
 makeupreview:'Dear '+a+', thank you for learning with '+(b||'our academy')+'. If our classes helped your makeup skills, please share a short review — it helps other learners a lot!',
 makeupnewbatch:'New makeup batch announcement: '+a+(b?', starting '+b:'')+'. Limited seats for personal attention. Reply to reserve your seat today!',
 makeupparentmeet:'Dear parent of '+a+', we invite you to a parent meeting'+(b?' on '+b:'')+' to discuss makeup course progress and practice at home. Your presence will encourage your child!',
 makeupvacancy:'Vacancy: '+a+' wanted at '+(b||'our makeup academy')+'. Good makeup skills and patience with beginners are essential. Please reply with your experience to apply.',
 makeupholiday:'Holiday notice: the makeup academy will remain closed on '+a+(b?' due to '+b:'')+'. Classes will resume as usual after the holiday. Keep practising at home!',
 makeupthanks:'Dear '+a+', thank you for choosing '+(b||'our makeup academy')+'. Keep practising a little every day — small daily practice builds big confidence!'
};document.getElementById('w75a'+id+'O').textContent=T[id]||('Message for '+a+(b?': '+b:''))}
</script>`;
function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('1460 total')){t.extra=(t.extra||'')+TOOLS;t.title='Free Online Tools — 1460 Calculators & Utilities | ZEProX';t.h1='🛠️ ZEProX Tools — 1460 free everyday tools';t.desc='1460 free on-device tools with instant search filter: makeup academy daily earning and rent per day, batch fees, mentor cost, admission season planner and break-even students. No login.';}
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('830 total')){g.extra=(g.extra||'')+GAMES;g.title='Free Browser Games — 830 Playable Games | ZEProX';g.h1='🎮 ZEProX Games — 830 free playable games';g.desc='830 free browser games with instant search filter: multiply by fifty two, divide by forty one, add and subtract three thousand eight hundred ninety nine, kilograms and kilolitres sprints, multiple of three hundred twenty five and three hundred thirty picks. Points only, no gambling.';}
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('w75l'))l.extra=(l.extra||'')+LEARN_HTML;
  const a=SEO_PAGES['/assistants/'];
  if(a&&!(a.extra||'').includes('230 total')){a.extra=(a.extra||'')+ASSIST;a.title='ZEProX AI Assistants — 230 Instant On-Device Helpers';a.h1='🤖 AI Assistants — 230 instant helpers';a.desc='230 free instant assistants on your device: makeup academy admission confirmations, fee reminders, demo class invitations, new batch announcements and vacancy notices. Honest rule-based helpers, not an LLM. No login.';}
  const ai=SEO_PAGES['/ai/'];
  if(ai&&ai.extra)ai.extra=ai.extra.replace(/220 instant/g,'230 instant').replace(/220 rule-based/g,'230 rule-based');
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/820 games/g,'830 games').replace(/1440 on-device tools/g,'1460 on-device tools').replace(/1440 everyday tools/g,'1460 everyday tools').replace(/1440 free tools/g,'1460 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'830 games').replace(/\d+ free tools/g,'1460 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w75'))s.extra=(s.extra||'')+`<script>/*zx-search-w75*/try{IDX.push({t:'Tools — 1460 free tools',u:'/tools/'},{t:'Games — 830 playable games',u:'/games/'},{t:'Assistants — 230 instant helpers',u:'/assistants/'},{t:'Makeup academy daily earning calculator',u:'/tools/#w75makeupday'},{t:'Admission season makeup planner',u:'/tools/#w75makeupseason'},{t:'Multiply by fifty two sprint game',u:'/games/#w75gtimes52'},{t:'Cash flow summit drill',u:'/learn/#w75lcashflowsummit'},{t:'Makeup academy admission confirmation assistant',u:'/assistants/#w75amakeupadmission'})}catch(e){}</script>`;
}
module.exports={apply};
