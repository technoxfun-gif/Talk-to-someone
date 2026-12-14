'use strict';
/* Infinity 2.0 Waves 135-138 (STAGING): Tools+20 (=740), Games+10 interactive (=470),
   Communities+10 pages (=130), final audit. On-device, estimates labelled,
   points only, no gambling, honest zero-crowd communities. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 135: Tools +20 = 740 (mobile repair / electronics shop cost) ---- */
const TOOL_SPECS=[
['screenreplace','📱','Phone Screen Replacement Total Cost',[['Screen part price ₹',2800],['Labour charge ₹',600],['Tempered glass ₹',199]],"return 'Screen replacement ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' at your rates (estimate).'"],
['batteryreplace','🔋','Phone Battery Replacement Cost',[['Battery price ₹',1100],['Labour charge ₹',300]],"return 'Battery replacement ≈ ₹'+Math.round(v[0]+v[1]).toLocaleString('en-IN')+' in total.'"],
['chargingport','🔌','Charging Port Repair Cost',[['Port part ₹',350],['Labour charge ₹',450]],"return 'Charging port repair ≈ ₹'+Math.round(v[0]+v[1]).toLocaleString('en-IN')+' (estimate).'"],
['repairday','🛠️','Mobile Repair Shop Daily Earning',[['Repairs per day',18],['Average charge per repair ₹',650],['Parts cost per day ₹',5200]],"return 'Estimated daily earning ≈ ₹'+Math.round(v[0]*v[1]-v[2]).toLocaleString('en-IN')+' before rent and staff (estimate only).'"],
['repairrent','🏬','Repair Shop Rent Per Day',[['Monthly shop rent ₹',15000],['Open days per month',26]],"return 'Rent ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per open day.'"],
['accessorymargin','🎧','Mobile Accessory Profit Margin',[['Selling price ₹',499],['Purchase price ₹',260]],"return 'Profit ₹'+Math.round(v[0]-v[1]).toLocaleString('en-IN')+' per piece ('+((v[0]-v[1])/Math.max(1,v[0])*100).toFixed(1)+'% margin).'"],
['coverstock','📦','Phone Cover Stock Value',[['Covers in stock',240],['Average cost per cover ₹',95]],"return 'Cover stock is worth about ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at cost.'"],
['rechargemargin','📶','Mobile Recharge Commission Estimate',[['Recharges per day',60],['Average recharge ₹',239],['Commission percent',3]],"return 'Recharge commission ≈ ₹'+Math.round(v[0]*v[1]*v[2]/100).toLocaleString('en-IN')+' per day at your rate (estimate).'"],
['datarecovery','💾','Data Recovery Service Charge',[['Base charge ₹',1500],['Data size in GB',32],['Charge per GB ₹',40]],"return 'Data recovery ≈ ₹'+Math.round(v[0]+v[1]*v[2]).toLocaleString('en-IN')+' (estimate; recovery is never guaranteed).'"],
['softwareflash','💿','Phone Software Flashing Charge',[['Flashing charge ₹',500],['Backup charge ₹',200]],"return 'Software service ≈ ₹'+Math.round(v[0]+v[1]).toLocaleString('en-IN')+' including backup.'"],
['motherboard','🧩','Motherboard Repair Cost Estimate',[['Chip or part cost ₹',1800],['Labour charge ₹',1200]],"return 'Motherboard repair ≈ ₹'+Math.round(v[0]+v[1]).toLocaleString('en-IN')+' (estimate; success depends on damage).'"],
['waterdamage','💧','Water Damage Cleaning Cost',[['Cleaning charge ₹',800],['Parts replaced ₹',600]],"return 'Water-damage service ≈ ₹'+Math.round(v[0]+v[1]).toLocaleString('en-IN')+' (estimate).'"],
['repairwarranty','🛡️','Repair Warranty Claim Cost Share',[['Warranty claims per month',6],['Average claim cost ₹',700],['Repairs per month',420]],"return 'Warranty cost ≈ ₹'+(v[0]*v[1]/Math.max(1,v[2])).toFixed(2)+' per repair done.'"],
['technicianpay','🧑‍🔧','Technician Salary Cost Per Repair',[['Monthly technician salary ₹',28000],['Repairs per month',420]],"return 'Technician cost ≈ ₹'+(v[0]/Math.max(1,v[1])).toFixed(2)+' per repair.'"],
['repaircourse','🎓','Mobile Repair Course Payback',[['Course fee ₹',35000],['Extra earning per month ₹',8000]],"return 'Course fee pays back in about '+Math.ceil(v[0]/Math.max(1,v[1]))+' months at your estimate.'"],
['spareparts','🧰','Spare Parts Monthly Purchase Budget',[['Screens per month',90],['Average screen cost ₹',1600],['Batteries per month',70],['Average battery cost ₹',650]],"return 'Monthly parts budget ≈ ₹'+Math.round(v[0]*v[1]+v[2]*v[3]).toLocaleString('en-IN')+' for screens and batteries.'"],
['usedphone','♻️','Used Phone Resale Profit',[['Buying price ₹',6500],['Repair cost ₹',900],['Selling price ₹',9500]],"return 'Resale profit ≈ ₹'+Math.round(v[2]-v[0]-v[1]).toLocaleString('en-IN')+' if it sells at your price.'"],
['exchangevalue','🔄','Phone Exchange Value Estimate',[['Original price ₹',18000],['Age in years',2],['Depreciation percent per year',35]],"return 'Rough exchange value ≈ ₹'+Math.round(v[0]*Math.pow(1-v[2]/100,v[1])).toLocaleString('en-IN')+' (very rough estimate).'"],
['repairtime','⏱️','Repair Jobs Finished Per Day',[['Technicians',2],['Working hours per day',9],['Average minutes per repair',40]],"return 'About '+Math.floor(v[0]*v[1]*60/Math.max(5,v[2]))+' repair jobs can finish in a day.'"],
['shopbreakeven','⚖️','Repair Shop Daily Break Even Jobs',[['Daily fixed cost ₹',2600],['Average profit per repair ₹',380]],"return 'About '+Math.ceil(v[0]/Math.max(1,v[1]))+' repairs a day cover fixed costs (estimate).'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 740 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w39'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w39'+s[0]+i,f[0],f[1])}).join('')+btn("w39tool('"+s[0]+"')")+out('w39'+s[0]+'O'));
}).join('')+`</div><script>var W39T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w39tool(id){var s=W39T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w39'+id+i).value)||0);try{document.getElementById('w39'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w39'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 136: Games +10 interactive = 470 ---- */
const SPRINTS=[
['timessixteen','✖️','Multiply By Sixteen Sprint','Multiply by 16.'],
['divideeight','➗','Divide By Eight Sprint','Divide by 8.'],
['add399','➕','Add Three Hundred Ninety Nine Sprint','Add 399.'],
['sub399','➖','Subtract Three Hundred Ninety Nine Sprint','Subtract 399.'],
['fortnightdays','🗓️','Fortnights To Days Sprint','How many days?'],
['mmtoinches','📏','Millimetres To Centimetres Sprint','How many centimetres?'],
['hectarestom2','🌾','Hectares To Square Metres Sprint','How many square metres?'],
['dozentogross','📦','Dozen To Pieces Quick Sprint','How many pieces?']
];
const PICKS=[
['multipleseven','7️⃣','Multiple Of Seven Pick','Which one is a multiple of 7?'],
['cubepick','🧊','Perfect Cube Pick','Which one is a perfect cube?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 470 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w39g'+g[0],g[1],g[2],`<p id="w39${g[0]}Q">${g[3]}</p><input id="w39${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w39sprintNew('"+g[0]+"')",'▶ New question')+btn("w39sprintCheck('"+g[0]+"')",'Check')+out('w39'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w39g'+g[0],g[1],g[2],`<p id="w39${g[0]}Q">${g[3]}</p><div id="w39${g[0]}B"></div>`+btn("w39pick('"+g[0]+"')",'▶ Start')+out('w39'+g[0]+'O'))}).join('')+
`</div><script>
function w39o(id,t){document.getElementById(id).textContent=t}
var W39SP={};
function w39sprintNew(id){var a,q,ans;
 if(id==='timessixteen'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 16?';ans=a*16}
 else if(id==='divideeight'){a=(11+Math.floor(Math.random()*89))*8;q='What is '+a+' ÷ 8?';ans=a/8}
 else if(id==='add399'){a=401+Math.floor(Math.random()*599);q='What is '+a+' + 399?';ans=a+399}
 else if(id==='sub399'){a=600+Math.floor(Math.random()*400);q='What is '+a+' − 399?';ans=a-399}
 else if(id==='fortnightdays'){a=1+Math.floor(Math.random()*12);q='How many days are there in '+a+' fortnights? (1 fortnight = 14 days)';ans=a*14}
 else if(id==='mmtoinches'){a=(2+Math.floor(Math.random()*48))*10;q='How many centimetres are there in '+a+' millimetres?';ans=a/10}
 else if(id==='hectarestom2'){a=1+Math.floor(Math.random()*9);q='How many square metres are there in '+a+' hectares? (1 hectare = 10,000 sq m)';ans=a*10000}
 else{a=1+Math.floor(Math.random()*20);q='How many pieces are there in '+a+' dozen? (1 dozen = 12 pieces)';ans=a*12}
 W39SP[id]=ans;w39o('w39'+id+'Q',q);document.getElementById('w39'+id+'I').value='';w39o('w39'+id+'O','')}
function w39sprintCheck(id){if(W39SP[id]===undefined){w39o('w39'+id+'O','Press New question first.');return}var v=parseFloat(document.getElementById('w39'+id+'I').value);w39o('w39'+id+'O',v===W39SP[id]?'🎉 Correct — '+W39SP[id]+'!':'❌ It is '+W39SP[id]+'.')}
var W39PS={};
function w39pick(id){var ans,opts,q;
 if(id==='multipleseven'){ans=String((7+Math.floor(Math.random()*43))*7);q='Which of these numbers is a multiple of 7?';opts=[ans];while(opts.length<4){var d=String(11+Math.floor(Math.random()*339));if(+d%7!==0&&opts.indexOf(d)<0)opts.push(d)}}
 else{var cb=[8,27,64,125,216,343,512,729,1000];ans=String(cb[Math.floor(Math.random()*cb.length)]);q='Which of these numbers is a perfect cube?';opts=[ans];while(opts.length<4){var e=String(9+Math.floor(Math.random()*992));var r=Math.round(Math.cbrt(+e));if(r*r*r!==+e&&opts.indexOf(e)<0)opts.push(e)}}
 opts.sort(function(){return Math.random()-0.5});W39PS[id]=ans;w39o('w39'+id+'Q',q);w39o('w39'+id+'O','');
 var box=document.getElementById('w39'+id+'B');box.innerHTML='';
 opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){w39o('w39'+id+'O',o===W39PS[id]?'🎉 Correct!':'❌ Answer: '+W39PS[id])};box.appendChild(b)})}
</script>`;

/* ---- Wave 137: Communities +10 pages = 130 ---- */
const NEW_COMMUNITIES=[
['harmonium','Harmonium','🎹','Harmonium','Bellows, reeds and bhajan or classical harmonium practice.','Hand position, pumping technique, raga practice and reed care.'],
['sitar','Sitar','🪕','Sitar','Sitar practice, ragas and meend technique.','Tuning, mizrab basics, gamaka practice and instrument care.'],
['dholak','Dholak','🥁','Dholak','Dholak beats for folk, bhajan and wedding songs.','Basic thekas, hand technique and playing with singers.'],
['mridangam','Mridangam','🪘','Mridangam','Carnatic rhythm, korvais and mridangam practice.','Solkattu, adi talam patterns and practice routines.'],
['veena','Veena','🎵','Veena','Saraswati veena practice and Carnatic melodies.','Fretting, gamakas, varnam practice and string care.'],
['sarod','Sarod','🎶','Sarod','Sarod tone, ragas and fingerboard practice.','Nail technique, tuning, alap practice and instrument care.'],
['santoor','Santoor','🔔','Santoor','Santoor hammers, strings and Kashmiri melodies.','Tuning many strings, striking technique and simple ragas.'],
['shehnai','Shehnai','📯','Shehnai','Shehnai breath, reeds and wedding melodies.','Reed making basics, breath control and favourite tunes.'],
['pakhawaj','Pakhawaj','🪘','Pakhawaj','Dhrupad rhythm and pakhawaj bols.','Chautal patterns, hand technique and accompaniment basics.'],
['ghatam','Ghatam','🏺','Ghatam','Clay pot percussion, Carnatic rhythm and finger technique.','Choosing a ghatam, basic strokes and tala practice.']
];

/* ---- Wave 138: apply + counts (final audit in report) ---- */
function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('740 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 740 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 740 free everyday tools';
    t.desc='740 free on-device tools with instant search filter: phone screen and battery replacement cost, charging port and motherboard repair, mobile repair shop daily earning, accessory margin, recharge commission and used phone resale profit. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('470 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 470 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 470 free playable games';
    g.desc='470 free browser games with instant search filter: multiply by sixteen, divide by eight, add and subtract three hundred ninety nine, fortnights to days, millimetres to centimetres, hectares to square metres, dozen to pieces, multiple of seven and perfect cube picks. No download, no login, no gambling.';
  }
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('130 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 130 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' community →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 130 free interest communities: cricket, gaming, music, anime, harmonium, sitar, dholak, mridangam, veena, sarod, santoor, shehnai, pakhawaj and ghatam. Anonymous rooms, no login. Adults 18+.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/460 games/g,'470 games').replace(/720 on-device tools/g,'740 on-device tools').replace(/720 everyday tools/g,'740 everyday tools').replace(/720 free tools/g,'740 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'470 games').replace(/\d+ free tools/g,'740 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w39'))s.extra=(s.extra||'')+`<script>/*zx-search-w39*/try{IDX.push({t:'Tools — 740 free tools',u:'/tools/'},{t:'Games — 470 playable games',u:'/games/'},{t:'Communities — 130 interest communities',u:'/communities/'},{t:'Phone screen replacement cost calculator',u:'/tools/#w39screenreplace'},{t:'Mobile repair shop daily earning calculator',u:'/tools/#w39repairday'},{t:'Used phone resale profit calculator',u:'/tools/#w39usedphone'},{t:'Multiply by sixteen sprint game',u:'/games/#w39gtimessixteen'},{t:'Perfect cube pick game',u:'/games/#w39gcubepick'},{t:'Harmonium community',u:'/communities/harmonium/'},{t:'Sitar community',u:'/communities/sitar/'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
