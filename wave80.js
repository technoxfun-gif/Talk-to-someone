'use strict';
/* Infinity 2.0 Waves 299-302 (STAGING): Tools+20 (=1560), Games+10 (=880), Communities+10 (=340), final audit. On-device, estimates labelled, points only, no gambling. Production untouched. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function est(expr){return "return 'Estimated amount \\u2248 '+(Math.round(("+expr+")*100)/100).toLocaleString('en-IN')+' (estimate only).'"}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B');if(!q)return;if(i>=g[3].length){q.textContent='Done! Score '+score+' / '+g[3].length;b.innerHTML='';return}q.textContent=g[3][i][0];b.innerHTML='';g[3][i][1].forEach(function(o,idx){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){if(idx===g[3][i][2])score++;i++;show()};b.appendChild(btn)})}show()})})();</script>`}
/* Wave 299: Tools +20 = 1560 (plumber academy cost) */
const TOOL_SPECS=[["plumbday","🔧","Plumber Academy Daily Earning Estimate",[["Students present", 28], ["Fee per student per day ₹", 700], ["Daily cost ₹", 12500]],est("v[0]*v[1]-v[2]")],
["plumbrent","🏢","Plumber Academy Rent Per Day",[["Monthly rent ₹", 60000], ["Open days", 26]],est("v[0]/Math.max(1,v[1])")],
["plumbbatch","👥","Plumber Batch Fee Collection Estimate",[["Students in batch", 24], ["Monthly fee ₹", 5000]],est("v[0]*v[1]")],
["plumbmentor","🧑‍🏫","Plumber Mentor Cost Per Session",[["Mentor monthly pay ₹", 55000], ["Sessions per month", 44]],est("v[0]/Math.max(1,v[1])")],
["plumbkit","🎒","Plumber Starter Kit Order Estimate",[["Kits", 50], ["Cost per kit ₹", 3200]],est("v[0]*v[1]")],
["plumbmargin","📊","Plumber Academy Margin Percent Estimate",[["Monthly income ₹", 300000], ["Monthly cost ₹", 210000]],est("(v[0]-v[1])/Math.max(1,v[0])*100")],
["plumbhelper","🧹","Plumber Academy Helper Cost Per Day",[["Helper monthly pay ₹", 18000], ["Open days", 26]],est("v[0]/Math.max(1,v[1])")],
["plumbpayback","💰","Plumber Academy Setup Payback Months",[["Setup cost ₹", 700000], ["Monthly surplus ₹", 90000]],est("v[0]/Math.max(1,v[1])")],
["plumbdemo","✨","Plumber Demo Session Earning Estimate",[["Demo seats", 28], ["Fee per seat ₹", 449]],est("v[0]*v[1]")],
["plumbonline","💻","Plumber Online Class Earning Estimate",[["Online students", 65], ["Fee per student ₹", 999]],est("v[0]*v[1]")],
["plumbbreak","🎯","Plumber Break Even Students Estimate",[["Monthly fixed cost ₹", 210000], ["Fee per student ₹", 5000]],est("v[0]/Math.max(1,v[1])")],
["plumbseason","📅","Admission Season Plumber Planner",[["Expected students", 120], ["Seats per batch", 24]],est("v[0]/Math.max(1,v[1])")],
["plumbpipe","🛠️","Plumber Pipe Bundle Order Estimate",[["Bundles", 40], ["Cost per bundle ₹", 1800]],est("v[0]*v[1]")],
["plumbboard","🧱","Plumber Practice Wall Order Estimate",[["Practice walls", 12], ["Cost per wall ₹", 8500]],est("v[0]*v[1]")],
["plumbwaste","♻️","Plumber Unused Seat Wastage Estimate",[["Empty seats", 6], ["Fee per student ₹", 5000]],est("v[0]*v[1]")],
["plumbelec","💡","Plumber Academy Electricity Per Day",[["Monthly electricity ₹", 26000], ["Open days", 26]],est("v[0]/Math.max(1,v[1])")],
["plumbrefund","↩️","Plumber Fee Refund Estimate",[["Refund students", 3], ["Fee per student ₹", 5000]],est("v[0]*v[1]")],
["plumbworkshop","🪑","Plumber Workshop Seat Earning Estimate",[["Workshop seats", 40], ["Fee per seat ₹", 799]],est("v[0]*v[1]")],
["plumbbook","📚","Plumber Workbook Order Estimate",[["Workbooks", 100], ["Cost per workbook ₹", 350]],est("v[0]*v[1]")],
["plumbwrench","🔩","Plumber Wrench Set Order Estimate",[["Wrench sets", 30], ["Cost per set ₹", 1400]],est("v[0]*v[1]")]];
const TOOLS=CSS+`<div class="card"><h2>🆕 20 more tools — 1560 total</h2><p>Plumber academy calculators. On-device, estimates only.</p><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w80'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w80'+s[0]+i,f[0],f[1])}).join('')+btn("w80tool('"+s[0]+"')")+out('w80'+s[0]+'O'));
}).join('')+`</div></div><script>var W80T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w80tool(id){var s=W80T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w80'+id+i).value)||0);try{document.getElementById('w80'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w80'+id+'O').textContent='Please check the numbers.'}}
</script>`;
/* Wave 300: Games +10 interactive = 880 */
const SPRINTS=[["times57", "✖️", "Multiply By Fifty Seven Sprint", "Multiply by 57."], ["divide46", "➗", "Divide By Forty Six Sprint", "Divide by 46."], ["add4399", "➕", "Add Four Thousand Three Hundred Ninety Nine Sprint", "Add 4399."], ["sub4399", "➖", "Subtract Four Thousand Three Hundred Ninety Nine Sprint", "Subtract 4399."], ["leaguesmiles", "🧭", "Leagues To Miles Sprint", "How many miles in leagues? (1 league = 3 miles)"], ["bushelspecks", "🌾", "Bushels To Pecks Sprint", "How many pecks in bushels?"], ["chainsyards", "⛓️", "Chains To Yards Sprint", "How many yards in chains? (1 chain = 22 yards)"], ["rodsfeet", "📏", "Rods To Feet Sprint", "How many feet in rods? (1 rod = 16.5 feet)"]];
const PICKS=[["multiple375", "🔢", "Multiple Of Three Hundred Seventy Five Pick", "Which one is a multiple of 375?"], ["multiple380", "🎯", "Multiple Of Three Hundred Eighty Pick", "Which one is a multiple of 380?"]];
const GAMES=CSS+`<h2>🆕 10 interactive games — 880 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w80g'+g[0],g[1],g[2],`<p id="w80${g[0]}Q">${g[3]}</p><input id="w80${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w80sprintNew('"+g[0]+"')",'▶ New question')+btn("w80sprintCheck('"+g[0]+"')",'Check')+out('w80'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w80g'+g[0],g[1],g[2],`<p id="w80${g[0]}Q">${g[3]}</p><div id="w80${g[0]}B"></div>`+btn("w80pick('"+g[0]+"')",'▶ Start')+out('w80'+g[0]+'O'))}).join('')+
`</div><script>
function w80o(id,t){document.getElementById(id).textContent=t}
var W80SP={};
function w80sprintNew(id){var a,q,ans;
 if(id==='times57'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 57?';ans=a*57}
 else if(id==='divide46'){a=(11+Math.floor(Math.random()*89))*46;q='What is '+a+' ÷ 46?';ans=a/46}
 else if(id==='add4399'){a=101+Math.floor(Math.random()*899);q='What is '+a+' + 4399?';ans=a+4399}
 else if(id==='sub4399'){a=4400+Math.floor(Math.random()*400);q='What is '+a+' − 4399?';ans=a-4399}
 else if(id==='leaguesmiles'){a=1+Math.floor(Math.random()*19);q='How many miles are there in '+a+' leagues? (1 league = 3 miles)';ans=a*3}
 else if(id==='bushelspecks'){a=1+Math.floor(Math.random()*19);q='How many pecks are there in '+a+' bushels?';ans=a*4}
 else if(id==='chainsyards'){a=1+Math.floor(Math.random()*19);q='How many yards are there in '+a+' chains? (1 chain = 22 yards)';ans=a*22}
 else{a=(1+Math.floor(Math.random()*9))*2;q='How many feet are there in '+a+' rods? (1 rod = 16.5 feet)';ans=a*16.5}
 W80SP[id]=ans;w80o('w80'+id+'Q',q);document.getElementById('w80'+id+'I').value='';w80o('w80'+id+'O','')}
function w80sprintCheck(id){var v=parseFloat(document.getElementById('w80'+id+'I').value);if(W80SP[id]===undefined){w80o('w80'+id+'O','Tap New question first.');return}w80o('w80'+id+'O',Math.abs(v-W80SP[id])<0.01?'✅ Correct!':'❌ Answer was '+W80SP[id]+'. Try a new question.')}
function w80pick(id){var m=id==='multiple375'?375:380;var good=m*(2+Math.floor(Math.random()*11));var opts=[good];while(opts.length<4){var x=good+[-3,-2,-1,1,2,3][Math.floor(Math.random()*6)]*5;if(opts.indexOf(x)<0&&x>0)opts.push(x)}opts.sort(function(){return Math.random()-0.5});var b=document.getElementById('w80'+id+'B');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){w80o('w80'+id+'O',o===good?'✅ Correct!':'❌ Try again — tap Start for a new one.')};b.appendChild(btn)})}
</script>`;
/* Wave 301: Communities +10 = 340 */
const NEW_COMMUNITIES=[["bhakra-dam", "Bhakra Dam", "🏞️", "Bhakra dam", "Bhakra lovers: Sutlej river, Gobind Sagar lake and Himachal views.", "Lake views, dam history and Bilaspur trips."], ["hirakud-dam", "Hirakud Dam", "🌊", "Hirakud dam", "Hirakud lovers: Mahanadi river, Sambalpur and long earthen dam.", "Reservoir views and Odisha trips."], ["tehri-dam", "Tehri Dam", "🏔️", "Tehri dam", "Tehri lovers: Bhagirathi river, Garhwal hills and lake boating.", "Hill views, lake and Uttarakhand trips."], ["sardar-sarovar-dam", "Sardar Sarovar Dam", "🗽", "Sardar sarovar dam", "Sardar Sarovar lovers: Narmada river, Statue of Unity and Kevadia.", "Unity statue, river views and Gujarat trips."], ["nagarjuna-sagar-dam", "Nagarjuna Sagar Dam", "💧", "Nagarjuna sagar dam", "Nagarjuna Sagar lovers: Krishna river and Telangana-Andhra border views.", "Reservoir, hills and boat rides."], ["krishna-raja-sagar-dam", "Krishna Raja Sagar Dam", "🌸", "Krishna raja sagar dam", "KRS lovers: Kaveri river, Brindavan Gardens and Mysuru trips.", "Gardens, fountains and Mysuru days."], ["indira-sagar-dam", "Indira Sagar Dam", "🌅", "Indira sagar dam", "Indira Sagar lovers: Narmada river and Madhya Pradesh reservoir views.", "Sunsets, fishing stories and MP trips."], ["koyna-dam", "Koyna Dam", "🌧️", "Koyna dam", "Koyna lovers: Sahyadri hills, monsoon clouds and Maharashtra views.", "Monsoon hills and Satara trips."], ["rana-pratap-sagar-dam", "Rana Pratap Sagar Dam", "🏰", "Rana pratap sagar dam", "Rana Pratap Sagar lovers: Chambal river and Rajasthan gorge views.", "Chambal views and Kota trips."], ["mettur-dam", "Mettur Dam", "🌴", "Mettur dam", "Mettur lovers: Kaveri river, Stanley Reservoir and Tamil Nadu views.", "Reservoir park and Salem trips."]];
function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('1560 total')){t.extra=(t.extra||'')+TOOLS;t.title='Free Online Tools — 1560 Calculators & Utilities | ZEProX';t.h1='🛠️ ZEProX Tools — 1560 free everyday tools';t.desc='1560 free on-device tools with instant search filter: plumber academy daily earning and rent per day, batch fees, mentor cost, admission season planner and break-even students. No login.';}
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('880 total')){g.extra=(g.extra||'')+GAMES;g.title='Free Browser Games — 880 Playable Games | ZEProX';g.h1='🎮 ZEProX Games — 880 free playable games';g.desc='880 free browser games with instant search filter: multiply by fifty seven, divide by forty six, add and subtract four thousand three hundred ninety nine, leagues and chains sprints, multiple of three hundred seventy five and three hundred eighty picks. Points only, no gambling.';}
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const ch=SEO_PAGES['/communities/'];
  if(ch&&!(ch.extra||'').includes('340 total'))ch.extra=(ch.extra||'')+CSS+'<div class="card"><h2>🆕 10 new communities — 340 total</h2><div class="u-grid">'+NEW_COMMUNITIES.map(function(c){return card('w80c-'+c[0],c[2],c[1]+' community','<p>'+c[4]+'</p><p><a href="/communities/'+c[0]+'/">Open community →</a></p>')}).join('')+'</div></div>';
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/870 games/g,'880 games').replace(/1540 on-device tools/g,'1560 on-device tools').replace(/1540 everyday tools/g,'1560 everyday tools').replace(/1540 free tools/g,'1560 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'880 games').replace(/\d+ free tools/g,'1560 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w80'))s.extra=(s.extra||'')+`<script>/*zx-search-w80*/try{IDX.push({t:'Tools — 1560 free tools',u:'/tools/'},{t:'Games — 880 playable games',u:'/games/'},{t:'Plumber academy daily earning calculator',u:'/tools/#w80plumbday'},{t:'Admission season plumber planner',u:'/tools/#w80plumbseason'},{t:'Multiply by fifty seven sprint game',u:'/games/#w80gtimes57'},{t:'Bhakra Dam community',u:'/communities/bhakra-dam/'},{t:'Tehri Dam community',u:'/communities/tehri-dam/'})}catch(e){}</script>`;
}
module.exports={apply};
