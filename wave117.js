'use strict';
/* Infinity 2.0 Waves 447-450 (STAGING): Tools+20 (=2300), Games+10 (=1250 verified: 1238 cards + 12 section), Learn+10 (=609 cards), Assistants+10 (=370). Communities 520 / Stories 68 unchanged. On-device, estimates labelled, points only, no gambling, honest rule-based assistants. Production untouched. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B');if(!q)return;if(i>=g[3].length){q.textContent='Done! Score '+score+' / '+g[3].length;b.innerHTML='';return}q.textContent=g[3][i][0];b.innerHTML='';g[3][i][1].forEach(function(o,idx){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){if(idx===g[3][i][2])score++;i++;show()};b.appendChild(btn)})}show()})})();<\/script>`}
/* Wave 447: Tools +20 = 2300 (paper craft academy cost) */
function est(expr){return "return 'Estimated amount \\u2248 '+(Math.round(("+expr+")*100)/100).toLocaleString('en-IN')+' (estimate only).'"}
const TOOL_SPECS=[
["pcday","✂️","Paper Craft Academy Daily Earning Estimate",[["Students present",18],["Fee per student per day ₹",2010],["Daily cost ₹",27000]],est("v[0]*v[1]-v[2]")],
["pcrent","🏢","Paper Craft Academy Rent Per Day Estimate",[["Monthly rent ₹",146000],["Working days",26]],est("v[0]/Math.max(v[1],1)")],
["pcbatch","👥","Paper Craft Academy Batch Fee Collection Estimate",[["Students in batch",22],["Fee per student ₹",43000]],est("v[0]*v[1]")],
["pcmentor","🧑‍🏫","Paper Craft Academy Mentor Cost Per Session Estimate",[["Mentor monthly pay ₹",152000],["Sessions per month",48]],est("v[0]/Math.max(v[1],1)")],
["pckit","🧰","Paper Craft Academy Starter Kit Cost Estimate",[["Kits",24],["Cost per kit ₹",9500]],est("v[0]*v[1]")],
["pcmargin","📊","Paper Craft Academy Margin Percent Estimate",[["Revenue ₹",1360000],["Cost ₹",952000]],est("(v[0]-v[1])/Math.max(v[0],1)*100")],
["pchelper","🤝","Paper Craft Academy Helper Cost Per Day Estimate",[["Helpers",2],["Daily pay each ₹",1500]],est("v[0]*v[1]")],
["pcsetup","🏗️","Paper Craft Academy Setup Payback Months Estimate",[["Setup cost ₹",3100000],["Monthly surplus ₹",320000]],est("v[0]/Math.max(v[1],1)")],
["pcdemo","🔔","Paper Craft Academy Demo Seats Earning Estimate",[["Demo seats",48],["Fee per seat ₹",769]],est("v[0]*v[1]")],
["pconline","💻","Paper Craft Academy Online Class Earning Estimate",[["Online students",120],["Fee per student ₹",4500]],est("v[0]*v[1]")],
["pcbreak","⚖️","Paper Craft Academy Break Even Students Estimate",[["Monthly fixed cost ₹",614000],["Fee per student ₹",48000]],est("Math.ceil(v[0]/Math.max(v[1],1))")],
["pcseason","📅","Admission Season Paper Craft Academy Planner Estimate",[["Enquiries",460],["Conversion percent",17]],est("v[0]*v[1]/100")],
["pcbenches","🪑","Paper Craft Academy Practice Workbench Order Estimate",[["Practice workbenches",12],["Cost each ₹",39000]],est("v[0]*v[1]")],
["pctools","🔨","Paper Craft Academy Tool Set Order Estimate",[["Tool sets",30],["Cost per set ₹",8900]],est("v[0]*v[1]")],
["pcpaper","📄","Paper Craft Academy Craft Paper Order Estimate",[["Paper packs",340],["Cost per pack ₹",640]],est("v[0]*v[1]")],
["pcwaste","♻️","Paper Craft Academy Paper Wastage Cost Estimate",[["Paper packs used",340],["Wastage percent",11],["Cost per pack ₹",640]],est("v[0]*v[1]/100*v[2]")],
["pcelec","⚡","Paper Craft Academy Electricity Per Day Estimate",[["Units per day",170],["Rate per unit ₹",9]],est("v[0]*v[1]")],
["pcrefund","↩️","Paper Craft Academy Refund Reserve Estimate",[["Fees collected ₹",1000000],["Refund reserve percent",4]],est("v[0]*v[1]/100")],
["pcworkshop","🎟️","Paper Craft Academy Workshop Seats Earning Estimate",[["Workshop seats",30],["Fee per seat ₹",6100]],est("v[0]*v[1]")],
["pcbooks","📚","Paper Craft Academy Workbook Order Estimate",[["Workbooks",160],["Cost each ₹",480]],est("v[0]*v[1]")]];
const TOOLS=CSS+`<div class="card"><h2>🆕 20 more tools — 2300 total</h2><p>Paper craft academy calculators. On-device, estimates only.</p><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w117'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w117'+s[0]+i,f[0],f[1])}).join('')+btn("w117tool('"+s[0]+"')")+out('w117'+s[0]+'O'));
}).join('')+`</div></div><script>var W117T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w117tool(id){var s=W117T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w117'+id+i).value)||0);try{document.getElementById('w117'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w117'+id+'O').textContent='Please check the numbers.'}}
<\/script>`;
/* Wave 448: Games +10 interactive = 1250 verified (1238 cards + 12 section) */
const SPRINTS=[["times94","✖️","Multiply By Ninety Four Sprint","Multiply by 94."],["divide83","➗","Divide By Eighty Three Sprint","Divide by 83."],["add8099","➕","Add Eight Thousand Ninety Nine Sprint","Add 8099."],["sub8099","➖","Subtract Eight Thousand Ninety Nine Sprint","Subtract 8099."],["cranespc","🦢","Paper Craft Cranes Total Sprint","Cranes per folder."],["cardspc","💌","Paper Craft Cards Total Sprint","Cards per rack."],["lanternspc","🏮","Paper Craft Lanterns Made Sprint","Lanterns per maker."],["stripspc","🎗️","Paper Craft Paper Strips Total Sprint","Strips per quilling art."],["benchespc","🪑","Paper Craft Benches Total Sprint","Benches per room."],["makerspc","👥","Paper Craft Makers Total Sprint","Makers per team."]];
const GAMES=CSS+`<h2>🆕 10 interactive games — 1250 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w117g'+g[0],g[1],g[2],`<p id="w117${g[0]}Q">${g[3]}</p><input id="w117${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w117sprintNew('"+g[0]+"')",'New question')+btn("w117sprintCheck('"+g[0]+"')",'Check')+out('w117'+g[0]+'O'))}).join('')+
`</div><script>
function w117o(id,t){document.getElementById(id).textContent=t}
var W117SP={};
function w117sprintNew(id){var a,q,ans;
 if(id==='times94'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 94?';ans=a*94}
 else if(id==='divide83'){a=(11+Math.floor(Math.random()*89))*83;q='What is '+a+' ÷ 83?';ans=a/83}
 else if(id==='add8099'){a=101+Math.floor(Math.random()*899);q='What is '+a+' + 8099?';ans=a+8099}
 else if(id==='sub8099'){a=8100+Math.floor(Math.random()*400);q='What is '+a+' − 8099?';ans=a-8099}
 else if(id==='cranespc'){a=[8,10,12][Math.floor(Math.random()*3)];var b=[4,5,6][Math.floor(Math.random()*3)];q=b+' folders fold '+a+' paper cranes each. Total cranes?';ans=a*b}
 else if(id==='cardspc'){a=[9,12,15][Math.floor(Math.random()*3)];var b=[3,4,5][Math.floor(Math.random()*3)];q=b+' racks hold '+a+' handmade cards each. Total cards?';ans=a*b}
 else if(id==='lanternspc'){a=[4,5,6][Math.floor(Math.random()*3)];q='Each maker makes '+a+' paper lanterns a week. How many lanterns by 9 makers in a week?';ans=a*9}
 else if(id==='stripspc'){a=[14,16,20][Math.floor(Math.random()*3)];var b=[4,5,6][Math.floor(Math.random()*3)];q=b+' quilling arts use '+a+' paper strips each. Total strips?';ans=a*b}
 else if(id==='benchespc'){a=[5,6,8][Math.floor(Math.random()*3)];var b=[3,4,5][Math.floor(Math.random()*3)];q=b+' rooms have '+a+' benches each. Total benches?';ans=a*b}
 else if(id==='makerspc'){a=[3,4,5][Math.floor(Math.random()*3)];var e=[3,4,5][Math.floor(Math.random()*3)];q=e+' teams have '+a+' paper makers each. Total makers?';ans=a*e}
 W117SP[id]=ans;w117o('w117'+id+'Q',q);w117o('w117'+id+'O','');var inp=document.getElementById('w117'+id+'I');if(inp)inp.value=''}
function w117sprintCheck(id){if(W117SP[id]===undefined)w117sprintNew(id);var v=parseFloat(document.getElementById('w117'+id+'I').value);w117o('w117'+id+'O',Math.abs(v-W117SP[id])<0.01?'✅ Correct! +10 points':'❌ Try again. Answer: '+W117SP[id])}
['times94','divide83','add8099','sub8099','cranespc','cardspc','lanternspc','stripspc','benchespc','makerspc'].forEach(w117sprintNew);
<\/script>`;
/* Wave 449: Learn +10 (Hercules drills) */
const LEARN=[
["cashflowhercules","💵","Accountancy: Cash Flow Hercules Drill",[["Dividend paid is which activity?",["Financing","Operating","Investing"],0],["Sale of machinery is?",["Financing inflow","Investing inflow","Operating outflow"],1],["Tax paid is normally shown under?",["Operating","Investing","Financing"],0]]],
["ratiohercules","📊","Accountancy: Ratio Analysis Hercules Drill",[["Current ratio ideal is commonly?",["1:1","2:1","4:1"],1],["Debt-equity ratio compares debt with?",["Equity","Sales","Stock"],0],["Gross profit ratio uses which base?",["Net sales","Capital","Assets"],0]]],
["partnershiphercules","🤝","Accountancy: Partnership Hercules Drill",[["Maximum partners in a partnership firm in India?",["20","50","No limit"],1],["Interest on capital without deed is?",["Not allowed","6%","12%"],0],["Sacrificing ratio is used at partner's?",["Retirement","Admission","Death"],1]]],
["companyhercules","🏢","Accountancy: Company Accounts Hercules Drill",[["Share application money is shown as?",["Current liability until allotment","Fixed asset","Reserve"],0],["Calls in arrears are deducted from?",["Subscribed capital","Debentures","Goodwill"],0],["Debenture interest is a?",["Charge against profit","Appropriation","Dividend"],0]]],
["indexhercules","📈","Statistics: Index Numbers Hercules Drill",[["Paasche index uses quantities of?",["Base year","Current year","Both equally"],1],["Consumer price index measures change in?",["Retail prices","Share prices","Land prices"],0],["Fisher index is also called?",["Ideal index","Simple index","Chain index"],0]]],
["demandhercules","🛒","Economics: Demand Hercules Drill",[["When income rises, demand for normal goods?",["Falls","Rises","Becomes zero"],1],["Complementary goods: petrol price rises, car demand?",["Rises","Falls","Unchanged always"],1],["Perfectly elastic demand curve is?",["Horizontal","Vertical","Upward"],0]]],
["marketinghercules","📣","Business: Marketing Mix Hercules Drill",[["Penetration pricing starts with price?",["High","Low","Zero"],1],["Packaging is part of?",["Product","Place","Price"],0],["Advertising is a form of?",["Personal selling","Non-personal promotion","Distribution"],1]]],
["sandhihercules","🔤","Hindi: Sandhi Hercules Drill",[["विद्यार्थी = विद्या + ?",["अर्थी","र्थी","आर्थी"],0],["सूर्योदय में संधि है?",["गुण","यण","वृद्धि"],0],["महोत्सव = महा + ?",["उत्सव","त्सव","ओत्सव"],0]]],
["speechhercules","🗣️","English: Reported Speech Hercules Drill",[["He said, 'I am busy.' → He said he ___ busy.",["is","was","am"],1],["She said, 'I can swim.' → She said she ___ swim.",["could","can","shall"],0],["'Do not shout,' he said. → He told me ___ shout.",["to not","not to","no"],1]]],
["networkhercules","🌐","Computer: Networks Hercules Drill",[["WAN stands for?",["Wide Area Network","Web Area Node","Wireless Access Name"],0],["Which cable carries data as light?",["Optical fibre","Copper pair","Power cable"],0],["IP address identifies a device on a?",["Network","Printer tray","Monitor"],0]]]];
const LEARN_HTML=CSS+`<div class="card"><h2>🆕 10 more learn activities</h2><p>Instant checking, on your device.</p><div class="u-grid">`+quizCards(LEARN,'w117l')+`</div></div>`+quizScript(LEARN,'w117l');
/* Wave 450: Assistants +10 = 370 (paper craft academy messages) */
const ASSIST_SPECS=[["pcadmission","🎬","Paper Craft Academy Admission Confirmation","Student name, batch — e.g. Aarav, Morning batch"],["pcfeereminder","💳","Paper Craft Academy Fee Reminder Message","Student name, due date"],["pcoffer","🎁","Paper Craft Academy Offer Message","Offer details, valid till"],["pcdemoinvite","✂️","Paper Craft Academy Demo Invitation","Student name, demo date"],["pcreview","⭐","Paper Craft Academy Review Request Message","Student name"],["pcnewbatch","🆕","Paper Craft Academy New Batch Announcement","Start date, time"],["pcparentmeet","👨‍👩‍👧","Paper Craft Academy Parent Meeting Invitation","Meeting date, time"],["pcvacancy","💼","Paper Craft Academy Trainer Vacancy Message","Role, experience"],["pcholiday","🌴","Paper Craft Academy Holiday Notice Message","Holiday name, reopening date"],["pcthanks","🙏","Paper Craft Academy Thank You Message","Student name"]];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 370 total</h2><p>Honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w117a'+s[0],s[1],s[2],`<textarea id="w117a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w117assist('"+s[0]+"')",'✨ Generate')+out('w117a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w117assist(id){var v=document.getElementById('w117a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,\\u2014-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts[1]||'';var T={
  pcadmission:'Dear '+a+', your paper craft academy admission is confirmed'+(b?' for '+b:'')+'. Please bring your craft folder and reach 10 minutes early. Welcome!',
  pcfeereminder:'Dear '+a+', this is a gentle reminder that your paper craft course fee is due'+(b?' by '+b:'')+'. Please pay at the academy desk or reply if you need help.',
  pcoffer:'Special offer at our paper craft academy: '+a+(b?' — valid till '+b:'')+'. Seats are limited, reply to book your place.',
  pcdemoinvite:'Dear '+a+', you are invited to a free paper craft demo class'+(b?' on '+b:'')+'. Come, fold a sample crane and meet the mentor.',
  pcreview:'Dear '+a+', thank you for learning with us. If you enjoyed the paper craft course, please share a short review — it helps new students a lot.',
  pcnewbatch:'New paper craft batch starts'+(a?' '+a:'')+(b?' at '+b:'')+'. Limited seats — reply to reserve yours.',
  pcparentmeet:'Dear parents, you are invited to a meeting at the paper craft academy'+(a?' on '+a:'')+(b?' at '+b:'')+'. We will share progress and project plans.',
  pcvacancy:'We are hiring: '+a+(b?' ('+b+')':'')+' at our paper craft academy. Interested candidates, please reply with your details.',
  pcholiday:'The paper craft academy will remain closed for '+a+(b?'. Classes reopen '+b:'')+'. Happy holidays!',
  pcthanks:'Dear '+a+', thank you for choosing our paper craft academy. Keep folding and creating — we are proud of your progress.'
};document.getElementById('w117a'+id+'O').textContent=T[id]||v}
<\/script>`;
function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('2300 total')){t.extra=(t.extra||'')+TOOLS;t.title='Free Online Tools — 2300 Calculators & Utilities | ZEProX';t.h1='🛠️ ZEProX Tools — 2300 free everyday tools';t.desc='2300 free on-device tools: calculators, converters, planners and academy cost estimators. No login, estimates labelled.';}
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('1250 total')){g.extra=(g.extra||'')+GAMES;g.title='Free Browser Games — 1250 Playable Games | ZEProX';g.h1='🎮 ZEProX Games — 1250 free playable games';g.desc='1250 free browser games: puzzles, sprints, quizzes and arcade. Points only, no gambling, no download.';}
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('w117l'))l.extra=(l.extra||'')+LEARN_HTML;
  const a=SEO_PAGES['/assistants/'];
  if(a&&!(a.extra||'').includes('370 total')){a.extra=(a.extra||'')+ASSIST;a.title='ZEProX AI Assistants — 370 Instant On-Device Helpers';a.h1='🤖 AI Assistants — 370 instant helpers';a.desc='370 free rule-based on-device helpers for messages, study and work. Not an LLM; edit before using.';}
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/1240 games/g,'1250 games').replace(/2280 on-device tools/g,'2300 on-device tools').replace(/2280 everyday tools/g,'2300 everyday tools').replace(/2280 free tools/g,'2300 free tools').replace(/360 instant helpers/g,'370 instant helpers').replace(/360 rule-based assistants/g,'370 rule-based assistants').replace(/\d+ browser games/g,'1250 browser games').replace(/\d+ interest communities/g,'520 interest communities');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'1250 games').replace(/\d+ browser games/g,'1250 browser games').replace(/\d+ interest communities/g,'520 interest communities').replace(/\d+ free tools/g,'2300 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w117'))s.extra=(s.extra||'')+`<script>/*zx-search-w117*/try{IDX.push({t:'Tools — 2300 free tools',u:'/tools/'},{t:'Games — 1250 playable games',u:'/games/'},{t:'Assistants — 370 instant helpers',u:'/assistants/'},{t:'Paper craft academy daily earning calculator',u:'/tools/#w117pcday'},{t:'Multiply by ninety four sprint game',u:'/games/#w117gtimes94'},{t:'Cash flow Hercules drill',u:'/learn/#w117lcashflowhercules'})}catch(e){}<\/script>`;
}
module.exports={apply};
