'use strict';
/* Infinity 2.0 Waves 119-122 (STAGING): Tools+20 (=660), Games+10 interactive (=430),
   Communities+10 pages (=110), final audit in report. On-device, estimates labelled,
   points only, no gambling, honest zero-crowd community copy. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 119: Tools +20 = 660 (event & celebration services cost, titles unique) ---- */
const TOOL_SPECS=[
['tenthouse','⛺','Tent House Rental Estimate',[['Tent area sq ft',2000],['Rate ₹ per sq ft',18],['Days',2]],"return 'Tent rental ≈ ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' at your rate (estimate).'"],
['chairhire','🪑','Chair And Table Hire Cost',[['Chairs needed',200],['Rate per chair ₹',35],['Tables needed',25],['Rate per table ₹',120]],"return 'Chairs + tables ≈ ₹'+Math.round(v[0]*v[1]+v[2]*v[3]).toLocaleString('en-IN')+' at your rates.'"],
['soundsystem','🔊','Sound System Rental Estimate',[['Speakers needed',4],['Rate per speaker per day ₹',1500],['Days',1]],"return 'Sound system ≈ ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' at your rate. Mind local noise rules and timings.'"],
['eventphoto','📸','Event Photographer Cost Estimate',[['Hours of coverage',6],['Rate per hour ₹',2500],['Album cost ₹',8000]],"return 'Photographer ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' including album at your rates.'"],
['eventvideo','🎥','Event Videographer Cost Estimate',[['Hours of coverage',6],['Rate per hour ₹',3000],['Editing cost ₹',10000]],"return 'Videographer ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' including editing at your rates.'"],
['makeupartist','💄','Makeup Artist Booking Estimate',[['People to style',3],['Rate per person ₹',4500],['Travel charge ₹',1000]],"return 'Makeup booking ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' at your rates.'"],
['mehndiartist','🌿','Mehndi Artist Cost Estimate',[['People for mehndi',15],['Rate per person ₹',350]],"return 'Mehndi for '+v[0]+' people ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at your rate.'"],
['catererplate','🍽️','Caterer Cost By Plates',[['Guests expected',300],['Rate per plate ₹',550],['Extra buffer percent',10]],"var plates=Math.ceil(v[0]*(1+v[2]/100));return 'Plan about '+plates+' plates ≈ ₹'+Math.round(plates*v[1]).toLocaleString('en-IN')+' at your rate.'"],
['sweetskg','🍬','Sweets Order Cost By Kilo',[['Sweets needed kg',25],['Rate ₹ per kg',520],['Boxes needed',100],['Rate per box ₹',18]],"return 'Sweets + boxes ≈ ₹'+Math.round(v[0]*v[1]+v[2]*v[3]).toLocaleString('en-IN')+' at your rates.'"],
['flowerdecor','🌸','Flower Decoration Estimate',[['Garlands needed',40],['Rate per garland ₹',250],['Stage decoration ₹',12000]],"return 'Flower decoration ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' at your rates.'"],
['generatorhire','⚡','Generator Hire Cost Estimate',[['Generator size kVA',15],['Rate ₹ per kVA per day',450],['Days',1]],"return 'Generator hire ≈ ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' at your rate. Confirm fuel is included.'"],
['djbooking','🎧','DJ Booking Cost Estimate',[['Hours of music',4],['Rate per hour ₹',3500]],"return 'DJ ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at your rate. Check venue noise permission.'"],
['eventanchor','🎤','Event Anchor Host Fee Estimate',[['Programme hours',3],['Rate per hour ₹',2000]],"return 'Anchor/host ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at your rate.'"],
['returngifts','🎁','Return Gifts Budget Planner',[['Guests to gift',150],['Budget per gift ₹',200]],"return 'Return gifts budget ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' total.'"],
['invitecards','💌','Invitation Cards Printing Cost',[['Cards needed',250],['Rate per card ₹',28],['Design charge ₹',1500]],"return 'Invitation cards ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' at your rates.'"],
['venuerent','🏛️','Banquet Hall Rent Per Guest',[['Hall rent for the day ₹',65000],['Guests expected',300]],"return v[1]>0?'Hall rent works out to ₹'+Math.round(v[0]/v[1]).toLocaleString('en-IN')+' per guest.':'Guests must be above 0.'"],
['valetparking','🚗','Valet Parking Cost Estimate',[['Cars expected',80],['Valet drivers',4],['Rate per driver ₹',1200]],"return 'Valet team ≈ ₹'+Math.round(v[1]*v[2]).toLocaleString('en-IN')+' for about '+v[0]+' cars at your rate.'"],
['eventsecurity','🛡️','Event Security Guards Cost',[['Guards needed',6],['Hours on duty',8],['Rate per guard per hour ₹',180]],"return 'Security ≈ ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' at your rate.'"],
['venuecleanup','🧹','After-Event Cleaning Cost',[['Venue area sq ft',6000],['Rate ₹ per sq ft',2.5]],"return 'After-event cleaning ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at your rate.'"],
['halwaicost','👨‍🍳','Halwai Cook Team Cost Estimate',[['Cooks needed',5],['Rate per cook per day ₹',1600],['Helpers',8],['Rate per helper ₹',800]],"return 'Halwai team ≈ ₹'+Math.round(v[0]*v[1]+v[2]*v[3]).toLocaleString('en-IN')+' per day at your rates.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 660 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w35'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w35'+s[0]+i,f[0],f[1])}).join('')+btn("w35tool('"+s[0]+"')")+out('w35'+s[0]+'O'));
}).join('')+`</div><script>var W35T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w35tool(id){var s=W35T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w35'+id+i).value)||0);try{document.getElementById('w35'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w35'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 120: Games +10 interactive = 430 ---- */
const SPRINTS=[
['timestwelve','✖️','Multiply By Twelve Sprint','Multiply by 12.'],
['dividefour','➗','Divide By Four Sprint','Divide by 4.'],
['triplenumber','🔱','Triple The Number Sprint','Triple it.'],
['twentyoff','🏷️','Price After 20 Percent Off Sprint','Price after 20% off in ₹?'],
['litrestoml','🧪','Litres To Millilitres Sprint','How many millilitres?'],
['metrestocm','📏','Metres To Centimetres Sprint','How many centimetres?'],
['daystohours','🕐','Days To Hours Sprint','How many hours?'],
['dozentopieces','🥚','Dozen To Pieces Sprint','How many pieces?']
];
const PICKS=[
['evenpick','🔢','Even Number Pick','Which one is even?'],
['multiplefive','🖐️','Multiple Of Five Pick','Which one is a multiple of 5?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 430 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w35g'+g[0],g[1],g[2],`<p id="w35${g[0]}Q">${g[3]}</p><input id="w35${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w35sprintNew('"+g[0]+"')",'▶ New question')+btn("w35sprintCheck('"+g[0]+"')",'Check')+out('w35'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w35g'+g[0],g[1],g[2],`<p id="w35${g[0]}Q">${g[3]}</p><div id="w35${g[0]}B"></div>`+btn("w35pick('"+g[0]+"')",'▶ Start')+out('w35'+g[0]+'O'))}).join('')+
`</div><script>
function w35o(id,t){document.getElementById(id).textContent=t}
var W35SP={};
function w35sprintNew(id){var a,q,ans;
 if(id==='timestwelve'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 12?';ans=a*12}
 else if(id==='dividefour'){a=(11+Math.floor(Math.random()*89))*4;q='What is '+a+' ÷ 4?';ans=a/4}
 else if(id==='triplenumber'){a=13+Math.floor(Math.random()*87);q='What is triple of '+a+'?';ans=a*3}
 else if(id==='twentyoff'){a=(3+Math.floor(Math.random()*48))*50;q='An item costs ₹'+a+'. After 20% discount, price in ₹?';ans=a*0.8}
 else if(id==='litrestoml'){a=2+Math.floor(Math.random()*48);q='How many millilitres are there in '+a+' litres?';ans=a*1000}
 else if(id==='metrestocm'){a=2+Math.floor(Math.random()*98);q='How many centimetres are there in '+a+' metres?';ans=a*100}
 else if(id==='daystohours'){a=2+Math.floor(Math.random()*29);q='How many hours are there in '+a+' days?';ans=a*24}
 else{a=2+Math.floor(Math.random()*24);q='How many pieces are there in '+a+' dozen?';ans=a*12}
 W35SP[id]=ans;w35o('w35'+id+'Q',q);document.getElementById('w35'+id+'I').value='';w35o('w35'+id+'O','')}
function w35sprintCheck(id){if(W35SP[id]===undefined){w35o('w35'+id+'O','Press New question first.');return}var v=parseFloat(document.getElementById('w35'+id+'I').value);w35o('w35'+id+'O',v===W35SP[id]?'🎉 Correct — '+W35SP[id]+'!':'❌ It is '+W35SP[id]+'.')}
var W35PS={};
function w35pick(id){var ans,opts,q;
 if(id==='evenpick'){ans=String((5+Math.floor(Math.random()*45))*2);q='Which of these numbers is even?';opts=[ans];while(opts.length<4){var c=String(5+Math.floor(Math.random()*95));if(+c%2===1&&opts.indexOf(c)<0)opts.push(c)}}
 else{ans=String((3+Math.floor(Math.random()*37))*5);q='Which of these numbers is a multiple of 5?';opts=[ans];while(opts.length<4){var d=String(6+Math.floor(Math.random()*94));if(+d%5!==0&&opts.indexOf(d)<0)opts.push(d)}}
 opts.sort(function(){return Math.random()-.5});W35PS[id]=W35PS[id]||0;
 w35o('w35'+id+'Q',q);var box=document.getElementById('w35'+id+'B');box.innerHTML='';
 opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){if(o===ans){W35PS[id]++;w35o('w35'+id+'O','✅ Correct! Score '+W35PS[id])}else w35o('w35'+id+'O','❌ Answer: '+ans)};box.appendChild(b)})}
</script>`;

/* ---- Wave 121: Communities +10 pages = 110 ---- */
const NEW_COMMUNITIES=[
['harmonica','Harmonica','🎵','Harmonica','Mouth organ playing, bending notes and favourite tunes.','Beginner exercises, diatonic vs chromatic, and song practice.'],
['ukulele','Ukulele','🎸','Ukulele','Four strings, happy chords and sing-along songs.','First chords, strumming patterns and tuning tips.'],
['paper-quilling','Paper Quilling','🌀','Paper Quilling','Rolled paper strips turned into art, cards and jewellery.','Basic coils, tools, glue control and design ideas.'],
['macrame','Macrame','🪢','Macrame','Knotted wall hangings, plant hangers and bags.','Square knots, cord lengths and beginner projects.'],
['crochet','Crochet','🧶','Crochet','Hooks, yarn and handmade scarves, toys and blankets.','Chain stitch, reading patterns and yarn choices.'],
['bonsai','Bonsai','🌳','Bonsai','Miniature trees, pruning and patient shaping.','Species for beginners, wiring, watering and repotting.'],
['aquarium-keeping','Aquarium Keeping','🐠','Aquarium Keeping','Fish tanks, plants and water care at home.','Cycling a tank, stocking sense and algae control. No live-animal trading.'],
['beekeeping','Beekeeping','🐝','Beekeeping','Honey bees, hives and pollinator-friendly gardens.','Hive basics, protective gear and seasonal care. Learn from local experts first.'],
['rock-climbing','Rock Climbing','🧗','Rock Climbing','Bouldering, top-rope and outdoor crags.','Footwork, grades, safety checks and training. Always climb with trained partners and proper gear.'],
['sudoku-puzzles','Sudoku Puzzles','🔢','Sudoku Puzzles','Daily grids, solving techniques and personal bests.','Scanning, candidates, X-wings and friendly challenges.']
];

/* ---- Wave 122: final audit is documentation-only (report file); apply() below ---- */
function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('660 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 660 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 660 free everyday tools';
    t.desc='660 free on-device tools with instant search filter: tent house and chair hire, sound system, event photographer and videographer, makeup and mehndi artists, caterer plates, sweets, flower decoration, generator, DJ, return gifts and banquet hall rent. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('430 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 430 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 430 free playable games';
    g.desc='430 free browser games with instant search filter: multiply by twelve, divide by four, triple the number, price after 20 percent off, litres to millilitres, metres to centimetres, days to hours, dozen to pieces, even number and multiple of five picks. No download, no login, no gambling.';
  }
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('110 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 110 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' community →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 110 free interest communities: cricket, gaming, music, anime, harmonica, ukulele, paper quilling, macrame, crochet, bonsai, aquarium keeping, beekeeping, rock climbing and sudoku. Anonymous rooms, no login. Adults 18+.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/420 games/g,'430 games').replace(/640 on-device tools/g,'660 on-device tools').replace(/640 everyday tools/g,'660 everyday tools').replace(/640 free tools/g,'660 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'430 games').replace(/\d+ free tools/g,'660 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w35'))s.extra=(s.extra||'')+`<script>/*zx-search-w35*/try{IDX.push({t:'Tools — 660 free tools',u:'/tools/'},{t:'Games — 430 playable games',u:'/games/'},{t:'Communities — 110 interest communities',u:'/communities/'},{t:'Caterer cost by plates calculator',u:'/tools/#w35catererplate'},{t:'Tent house rental calculator',u:'/tools/#w35tenthouse'},{t:'Banquet hall rent per guest calculator',u:'/tools/#w35venuerent'},{t:'Multiply by twelve sprint game',u:'/games/#w35gtimestwelve'},{t:'Even number pick game',u:'/games/#w35gevenpick'},{t:'Ukulele community',u:'/communities/ukulele/'},{t:'Bonsai community',u:'/communities/bonsai/'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
