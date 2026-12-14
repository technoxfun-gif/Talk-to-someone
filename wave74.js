'use strict';
/* Infinity 2.0 Waves 275-278 (STAGING): Tools+20 (=1440), Games+10 (=820), Communities+10 (=310), final audit. On-device, estimates labelled, points only, no gambling. Production untouched. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function est(expr){return "return 'Estimated amount \\u2248 '+(Math.round(("+expr+")*100)/100).toLocaleString('en-IN')+' (estimate only).'"}
/* Wave 275: Tools +20 = 1440 (fashion design academy cost) */
const TOOL_SPECS=[
["fashionday","👗","Fashion Design Academy Daily Earning Estimate",[["Students present",42],["Fee per student per day ₹",850],["Daily cost ₹",20500]],est("v[0]*v[1]-v[2]")],
["fashionrent","🏢","Fashion Design Academy Rent Per Day",[["Monthly rent ₹",105000],["Open days",26]],est("v[0]/Math.max(1,v[1])")],
["fashionbatch","👥","Fashion Design Batch Fee Collection Estimate",[["Students in batch",26],["Monthly fee ₹",6000]],est("v[0]*v[1]")],
["fashionmentor","🧑‍🏫","Fashion Design Mentor Cost Per Session",[["Mentor monthly pay ₹",80000],["Sessions per month",44]],est("v[0]/Math.max(1,v[1])")],
["fashionkit","🎒","Fashion Design Starter Kit Order Estimate",[["Kits",55],["Cost per kit ₹",2200]],est("v[0]*v[1]")],
["fashionmargin","📊","Fashion Design Academy Margin Percent Estimate",[["Monthly income ₹",400000],["Monthly cost ₹",295000]],est("(v[0]-v[1])/Math.max(1,v[0])*100")],
["fashionhelper","🧹","Fashion Design Academy Helper Cost Per Day",[["Helper monthly pay ₹",21000],["Open days",26]],est("v[0]/Math.max(1,v[1])")],
["fashionpayback","💰","Fashion Design Academy Setup Payback Months",[["Setup cost ₹",850000],["Monthly surplus ₹",105000]],est("v[0]/Math.max(1,v[1])")],
["fashiondemo","🎨","Fashion Design Demo Session Earning Estimate",[["Demo seats",32],["Fee per seat ₹",499]],est("v[0]*v[1]")],
["fashiononline","💻","Fashion Design Online Class Earning Estimate",[["Online students",75],["Fee per student ₹",1400]],est("v[0]*v[1]")],
["fashionbreakeven","⚖️","Fashion Design Break-Even Students Estimate",[["Monthly fixed cost ₹",295000],["Fee per student ₹",6000]],est("Math.ceil(v[0]/Math.max(1,v[1]))")],
["fashionseason","📅","Fashion Design Admission Season Planner",[["Target admissions",170],["Admission days",45]],est("v[0]/Math.max(1,v[1])")],
["fashionfabric","🧵","Fashion Fabric Sample Order Estimate",[["Sample boxes",38],["Cost per box ₹",1650]],est("v[0]*v[1]")],
["fashionmachine","🪡","Fashion Sewing Machine Order Estimate",[["Machines",12],["Cost per machine ₹",18500]],est("v[0]*v[1]")],
["fashionwastage","🗑️","Fashion Academy Unused Seat Wastage Estimate",[["Empty seats",6],["Fee per seat ₹",6000]],est("v[0]*v[1]")],
["fashionelectric","⚡","Fashion Academy Electricity Cost Per Day",[["Monthly bill ₹",26000],["Open days",26]],est("v[0]/Math.max(1,v[1])")],
["fashionrefund","↩️","Fashion Academy Fee Refund Estimate",[["Refunds",4],["Average refund ₹",4500]],est("v[0]*v[1]")],
["fashionworkshop","🛠️","Fashion Design Workshop Seat Earning Estimate",[["Workshop seats",30],["Fee per seat ₹",999]],est("v[0]*v[1]")],
["fashionworkbook","📘","Fashion Design Workbook Order Estimate",[["Workbooks",120],["Cost per workbook ₹",350]],est("v[0]*v[1]")],
["fashionshow","🌟","Fashion Show Entry Earning Estimate",[["Entries",24],["Entry fee ₹",1500]],est("v[0]*v[1]")]
];
const TOOLS=CSS+`<div class="card"><h2>🆕 20 more tools — 1440 total</h2><p>Fashion design academy calculators. On-device, estimates only.</p><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w74'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w74'+s[0]+i,f[0],f[1])}).join('')+btn("w74tool('"+s[0]+"')")+out('w74'+s[0]+'O'));
}).join('')+`</div></div><script>var W74T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w74tool(id){var s=W74T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w74'+id+i).value)||0);try{document.getElementById('w74'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w74'+id+'O').textContent='Please check the numbers.'}}
</script>`;
/* Wave 276: Games +10 interactive = 820 */
const SPRINTS=[["times51","✖️","Multiply By Fifty One Sprint","Multiply by 51."],["divide40","➗","Divide By Forty Sprint","Divide by 40."],["add3799","➕","Add Three Thousand Seven Hundred Ninety Nine Sprint","Add 3799."],["sub3799","➖","Subtract Three Thousand Seven Hundred Ninety Nine Sprint","Subtract 3799."],["sqmiacre","📐","Square Miles To Acres Sprint","How many acres in square miles?"],["cuftcuin","🧊","Cubic Feet To Cubic Inches Sprint","How many cubic inches in cubic feet?"],["tonneskg","⚖️","Metric Tonnes To Kilograms Sprint","How many kilograms in metric tonnes?"],["kmmetres","📏","Kilometres To Metres Sprint Pro","How many metres in kilometres?"]];
const PICKS=[["multiple315","🔢","Multiple Of Three Hundred Fifteen Pick","Which one is a multiple of 315?"],["multiple320","🎯","Multiple Of Three Hundred Twenty Pick","Which one is a multiple of 320?"]];
const GAMES=CSS+`<h2>🆕 10 interactive games — 820 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w74g'+g[0],g[1],g[2],`<p id="w74${g[0]}Q">${g[3]}</p><input id="w74${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w74sprintNew('"+g[0]+"')",'▶ New question')+btn("w74sprintCheck('"+g[0]+"')",'Check')+out('w74'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w74g'+g[0],g[1],g[2],`<p id="w74${g[0]}Q">${g[3]}</p><div id="w74${g[0]}B"></div>`+btn("w74pick('"+g[0]+"')",'▶ Start')+out('w74'+g[0]+'O'))}).join('')+
`</div><script>
function w74o(id,t){document.getElementById(id).textContent=t}
var W74SP={};
function w74sprintNew(id){var a,q,ans;
 if(id==='times51'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 51?';ans=a*51}
 else if(id==='divide40'){a=(11+Math.floor(Math.random()*89))*40;q='What is '+a+' ÷ 40?';ans=a/40}
 else if(id==='add3799'){a=101+Math.floor(Math.random()*899);q='What is '+a+' + 3799?';ans=a+3799}
 else if(id==='sub3799'){a=3900+Math.floor(Math.random()*400);q='What is '+a+' − 3799?';ans=a-3799}
 else if(id==='sqmiacre'){a=1+Math.floor(Math.random()*19);q='How many acres are there in '+a+' square miles?';ans=a*640}
 else if(id==='cuftcuin'){a=1+Math.floor(Math.random()*19);q='How many cubic inches are there in '+a+' cubic feet?';ans=a*1728}
 else if(id==='tonneskg'){a=1+Math.floor(Math.random()*19);q='How many kilograms are there in '+a+' metric tonnes?';ans=a*1000}
 else{a=1+Math.floor(Math.random()*19);q='How many metres are there in '+a+' kilometres?';ans=a*1000}
 W74SP[id]=ans;w74o('w74'+id+'Q',q);document.getElementById('w74'+id+'I').value='';w74o('w74'+id+'O','')}
function w74sprintCheck(id){var v=parseFloat(document.getElementById('w74'+id+'I').value);if(W74SP[id]===undefined){w74o('w74'+id+'O','Tap New question first.');return}w74o('w74'+id+'O',v===W74SP[id]?'✅ Correct!':'❌ Answer was '+W74SP[id]+'. Try a new question.')}
function w74pick(id){var m=id==='multiple315'?315:320;var good=m*(2+Math.floor(Math.random()*11));var opts=[good];while(opts.length<4){var x=good+[-3,-2,-1,1,2,3][Math.floor(Math.random()*6)]*5;if(opts.indexOf(x)<0&&x>0)opts.push(x)}opts.sort(function(){return Math.random()-0.5});var b=document.getElementById('w74'+id+'B');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){w74o('w74'+id+'O',o===good?'✅ Correct!':'❌ Try again — tap Start for a new one.')};b.appendChild(btn)})}
</script>`;
/* Wave 277: Communities +10 = 310 (Indian forts) */
const NEW_COMMUNITIES=[
["amber-fort","Amber Fort","🏰","Amber fort","Amber Fort lovers: hilltop ramparts, mirror halls and Jaipur views.","Ramparts, mirror halls and views."],
["golconda-fort","Golconda Fort","🧱","Golconda fort","Golconda lovers: acoustic gateways, diamond history and Hyderabad skyline.","Gateways, diamonds and skyline."],
["agra-fort","Agra Fort","🕌","Agra fort","Agra Fort lovers: red sandstone walls, palaces and Yamuna views.","Sandstone, palaces and river."],
["chittorgarh-fort","Chittorgarh Fort","⚔️","Chittorgarh fort","Chittorgarh lovers: vast ramparts, victory towers and brave legends.","Ramparts, towers and legends."],
["kumbhalgarh-fort","Kumbhalgarh Fort","🧗","Kumbhalgarh fort","Kumbhalgarh lovers: the great wall, Aravalli hills and sunset views.","Great wall, hills and sunset."],
["jaisalmer-fort","Jaisalmer Fort","🌵","Jaisalmer fort","Jaisalmer lovers: golden sandstone, living fort lanes and desert sunsets.","Golden lanes and desert."],
["sinhagad-fort","Sinhagad Fort","⛰️","Sinhagad fort","Sinhagad lovers: Pune treks, monsoon clouds and Maratha history.","Treks, clouds and history."],
["murud-janjira","Murud-Janjira","🌊","Murud-Janjira","Murud-Janjira lovers: sea fort walls, boat rides and Konkan coast.","Sea fort, boats and coast."],
["bekal-fort","Bekal Fort","🌴","Bekal fort","Bekal lovers: Kerala coast ramparts, palm views and sea breeze.","Coast, palms and breeze."],
["kangra-fort","Kangra Fort","🏔️","Kangra fort","Kangra lovers: Himalayan foothills, old temples and valley views.","Foothills, temples and valley."]
];
function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('1440 total')){t.extra=(t.extra||'')+TOOLS;t.title='Free Online Tools — 1440 Calculators & Utilities | ZEProX';t.h1='🛠️ ZEProX Tools — 1440 free everyday tools';t.desc='1440 free on-device tools with instant search filter: fashion design academy daily earning and rent per day, batch fees, mentor cost, admission season planner and break-even students. No login.';}
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('820 total')){g.extra=(g.extra||'')+GAMES;g.title='Free Browser Games — 820 Playable Games | ZEProX';g.h1='🎮 ZEProX Games — 820 free playable games';g.desc='820 free browser games with instant search filter: multiply by fifty one, divide by forty, add and subtract three thousand seven hundred ninety nine, square miles and cubic feet sprints, multiple of three hundred fifteen and three hundred twenty picks. Points only, no gambling.';}
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('310 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 310 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/\">Open '+c[1]+' community →</a></article>'}).join('')+'</div></div>';
    cp.title='Communities — 310 Interest Groups | ZEProX';cp.h1='👥 ZEProX Communities — 310 interest groups';cp.desc='310 free interest communities with interest-matched chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+. Honest zero-crowd rooms, no fake members.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/810 games/g,'820 games').replace(/1420 on-device tools/g,'1440 on-device tools').replace(/1420 everyday tools/g,'1440 everyday tools').replace(/1420 free tools/g,'1440 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'820 games').replace(/\d+ free tools/g,'1440 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w74'))s.extra=(s.extra||'')+`<script>/*zx-search-w74*/try{IDX.push({t:'Tools — 1440 free tools',u:'/tools/'},{t:'Games — 820 playable games',u:'/games/'},{t:'Communities — 310 interest groups',u:'/communities/'},{t:'Fashion design academy daily earning calculator',u:'/tools/#w74fashionday'},{t:'Admission season fashion planner',u:'/tools/#w74fashionseason'},{t:'Multiply by fifty one sprint game',u:'/games/#w74gtimes51'},{t:'Amber Fort community',u:'/communities/amber-fort/'})}catch(e){}</script>`;
}
module.exports={apply};
