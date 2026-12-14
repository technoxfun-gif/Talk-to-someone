'use strict';
/* Infinity 2.0 Waves 95-98 (STAGING): learn dup fix (wave26 rename), Tools+20 (=540),
   Games+10 interactive (=370), Communities+10 pages (=84). On-device, estimates labelled,
   points only, no gambling, honest zero-crowd community copy. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px}.u-card h3{margin:0 0 8px}.u-card input{width:100%;box-sizing:border-box;margin:4px 0;padding:9px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:8px 16px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-out{font-weight:700;min-height:1.4em;word-break:break-word}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 96: Tools +20 = 540 (home/hostel/running-cost metrics, titles unique) ---- */
const TOOL_SPECS=[
['messmeal','🍽️','Hostel Mess Cost Per Meal',[['Monthly mess fee ₹',3000],['Meals per day',3],['Days in month',30]],"var m=v[1]*v[2];return m>0?'Each mess meal ≈ ₹'+(v[0]/m).toFixed(1)+' ('+m+' meals/month).':'Meals and days must be above 0.'"],
['pgrentday','🏠','PG Rent Cost Per Day',[['Monthly PG rent ₹',6000],['Days stayed per month',30]],"return v[1]>0?'PG rent = ₹'+Math.round(v[0]/v[1])+' per day stayed.':'Days must be above 0.'"],
['coachinghour','🎓','Coaching Cost Per Hour',[['Monthly coaching fee ₹',2000],['Classes per month',20],['Hours per class',1.5]],"var h=v[1]*v[2];return h>0?'Coaching ≈ ₹'+Math.round(v[0]/h)+' per teaching hour.':'Classes and hours must be above 0.'"],
['milkmonth','🥛','Milk Cost Per Month',[['Price per litre ₹',60],['Litres per day',1]],"return 'Milk ≈ ₹'+Math.round(v[0]*v[1]*30).toLocaleString('en-IN')+'/month (₹'+Math.round(v[0]*v[1]*365).toLocaleString('en-IN')+'/year).'"],
['newspaperyear','📰','Newspaper Cost Per Year',[['Price per copy ₹',5],['Days delivered per week',7]],"return 'Newspaper ≈ ₹'+Math.round(v[0]*v[1]*52).toLocaleString('en-IN')+'/year.'"],
['tvperchannel','📺','TV Pack Cost Per Channel',[['Monthly pack price ₹',299],['Channels in pack',120]],"return v[1]>0?'Cost = ₹'+(v[0]/v[1]).toFixed(2)+' per channel per month.':'Channels must be above 0.'"],
['watercan','💧','Water Can Cost Per Litre',[['Can price ₹',40],['Can size litres',20]],"return v[1]>0?'Water = ₹'+(v[0]/v[1]).toFixed(2)+' per litre.':'Litres must be above 0.'"],
['lpgrefills','🔥','LPG Refills Per Year',[['Days one cylinder lasts',45]],"return v[0]>0?'About '+(365/v[0]).toFixed(1)+' refills per year.':'Days must be above 0.'"],
['fancost','🌀','Fan Electricity Cost Per Month',[['Fan watts',75],['Hours per day',12],['Rate ₹ per unit',7]],"return 'Fan ≈ ₹'+Math.round(v[0]*v[1]*30/1000*v[2])+'/month (estimate; BLDC fans use far less).'"],
['acperhour','❄️','AC Running Cost Per Hour',[['AC watts',1500],['Rate ₹ per unit',7]],"return 'AC ≈ ₹'+(v[0]/1000*v[1]).toFixed(1)+' per hour at full power (inverter ACs average less).'"],
['fridgeyear','🧊','Fridge Electricity Cost Per Year',[['Units used per year',300],['Rate ₹ per unit',7]],"return 'Fridge ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+'/year (check the star-label units for your model).'"],
['washingload','👕','Washing Machine Cost Per Load',[['Units per load',0.5],['Rate ₹ per unit',7],['Water+detergent ₹ per load',15]],"return 'Each load ≈ ₹'+(v[0]*v[1]+v[2]).toFixed(1)+' including water and detergent.'"],
['bikeperkm','🏍️','Bike Running Cost Per Kilometre',[['Petrol price ₹/litre',105],['Mileage km/litre',45]],"return v[1]>0?'Fuel cost = ₹'+(v[0]/v[1]).toFixed(2)+' per km (maintenance extra).':'Mileage must be above 0.'"],
['carperkm','🚗','Car Running Cost Per Kilometre',[['Petrol price ₹/litre',105],['Mileage km/litre',15]],"return v[1]>0?'Fuel cost = ₹'+(v[0]/v[1]).toFixed(2)+' per km (maintenance extra).':'Mileage must be above 0.'"],
['cyclesave','🚲','Cycling Savings vs Auto Per Month',[['Auto fare one way ₹',60],['Trips per month',40]],"return 'Cycling instead saves ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+'/month in fares — plus fitness.'"],
['walkcal','🚶','Walking Calories Per Kilometre',[['Your weight kg',60]],"return 'Walking burns roughly '+Math.round(v[0]*0.75)+' kcal per km at a brisk pace (estimate, varies by speed and terrain).'"],
['stridelength','👣','Stride Length From Steps',[['Distance walked metres',1000],['Steps taken',1300]],"return v[1]>0?'Average stride ≈ '+(v[0]/v[1]*100).toFixed(0)+' cm per step.':'Steps must be above 0.'"],
['dataperday','📶','Data Usage Per Day From Plan',[['Plan data GB',56],['Validity days',28]],"return v[1]>0?'You can use ≈ '+(v[0]/v[1]).toFixed(2)+' GB/day to make the plan last.':'Validity must be above 0.'"],
['studysessions','📚','Study Sessions Needed Per Week',[['Chapters to finish',12],['Chapters per session',1],['Weeks available',4]],"var s=v[1]*v[2];return s>0?'Plan ≈ '+(v[0]/s).toFixed(1)+' study sessions per week.':'Chapters per session and weeks must be above 0.'"],
['revisionperchapter','🗓️','Days Left for Revision Per Chapter',[['Days until exam',30],['Chapters to revise',10]],"return v[1]>0?'You have '+(v[0]/v[1]).toFixed(1)+' days per chapter — keep buffer days for mock tests.':'Chapters must be above 0.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 540 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w29'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w29'+s[0]+i,f[0],f[1])}).join('')+btn("w29tool('"+s[0]+"')")+out('w29'+s[0]+'O'));
}).join('')+`</div><script>var W29T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w29tool(id){var s=W29T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w29'+id+i).value)||0);try{document.getElementById('w29'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w29'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 97: Games +10 interactive = 370 ---- */
const GAMES=CSS+`<h2>🆕 10 interactive games — 370 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w29gsmaller','🔢','Tap the Smaller Number',`<p id="w29smQ">Which number is smaller?</p><div id="w29smB"></div>`+btn('w29sm()','▶ Start')+out('w29smO')),
card('w29goddeven','🎯','Odd or Even Tap',`<p id="w29oeQ">Is the number odd or even?</p>`+btn('w29oeStart()','▶ Start')+btn('w29oe(1)','Odd')+btn('w29oe(0)','Even')+out('w29oeO')),
card('w29ghearts','❤️','Count the Hearts',`<p id="w29htQ">How many ❤️ are in the row?</p><input id="w29htI" type="number" inputmode="numeric" aria-label="Count" placeholder="Count">`+btn('w29htNew()','▶ New row')+btn('w29htCheck()','Check')+out('w29htO')),
card('w29gbefore','🔤','Letter Before Challenge',`<p id="w29lbQ">What letter comes before?</p><div id="w29lbB"></div>`+btn('w29lb()','▶ Start')+out('w29lbO')),
card('w29gendswith','🅰️','Word Ends With',`<p id="w29ewQ">Which word ends with the given letter?</p><div id="w29ewB"></div>`+btn('w29ew()','▶ Start')+out('w29ewO')),
card('w29gafter','➕','Number After',`<p id="w29naQ">What number comes right after?</p><input id="w29naI" type="number" inputmode="numeric" aria-label="Next number" placeholder="Next number">`+btn('w29naNew()','▶ New number')+btn('w29naCheck()','Check')+out('w29naO')),
card('w29gcoin','🪙','Heads or Tails Guess',`<p>Guess the coin flip. Points only.</p>`+btn('w29coin(1)','Heads')+btn('w29coin(0)','Tails')+out('w29coinO')),
card('w29gchange500','💵','Change From ₹500',`<p id="w29chQ">You pay with ₹500. How much change?</p><input id="w29chI" type="number" inputmode="numeric" aria-label="Change" placeholder="Change ₹">`+btn('w29chNew()','▶ New bill')+btn('w29chCheck()','Check')+out('w29chO')),
card('w29glighter','🪶','Which Is Lighter',`<p id="w29ltQ">Which is usually lighter?</p><div id="w29ltB"></div>`+btn('w29lt()','▶ Start')+out('w29ltO')),
card('w29gvowel','🔡','Vowel or Consonant Tap',`<p id="w29vcQ">Is the letter a vowel or consonant?</p>`+btn('w29vcStart()','▶ Start')+btn('w29vc(1)','Vowel')+btn('w29vc(0)','Consonant')+out('w29vcO'))
].join('')+`</div><script>
function w29o(id,t){document.getElementById(id).textContent=t}
function w29opts(boxId,opts,ans,outId,scoreRef){var box=document.getElementById(boxId);box.innerHTML='';opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){if(String(o)===String(ans)){scoreRef.n++;w29o(outId,'✅ Correct! Score '+scoreRef.n)}else w29o(outId,'❌ Answer was '+ans+'. Score '+scoreRef.n)};box.appendChild(b)})}
var w29smS={n:0};
function w29sm(){var a=2+Math.floor(Math.random()*998),b=a;while(b===a)b=2+Math.floor(Math.random()*998);w29o('w29smQ','Which number is smaller?');w29opts('w29smB',[a,b],Math.min(a,b),'w29smO',w29smS)}
var w29oeN=0,w29oeS=0;
function w29oeStart(){w29oeN=1+Math.floor(Math.random()*999);w29o('w29oeQ','Is '+w29oeN+' odd or even?')}
function w29oe(call){if(!w29oeN){w29o('w29oeO','Press Start first.');return}var odd=w29oeN%2;if(odd===call){w29oeS++;w29o('w29oeO','✅ '+w29oeN+' is '+(odd?'odd':'even')+'. Score '+w29oeS)}else w29o('w29oeO','❌ '+w29oeN+' is '+(odd?'odd':'even')+'. Score '+w29oeS);w29oeStart()}
var w29htN=0;
function w29htNew(){w29htN=3+Math.floor(Math.random()*10);var row=[];for(var i=0;i<w29htN;i++)row.push('❤️');for(var j=0;j<3;j++)row.push('⭐');row.sort(function(){return Math.random()-.5});w29o('w29htQ','How many ❤️?  '+row.join(''));document.getElementById('w29htI').value='';w29o('w29htO','')}
function w29htCheck(){var v=parseInt(document.getElementById('w29htI').value,10);w29o('w29htO',v===w29htN?'🎉 Correct — '+w29htN+' hearts!':'❌ There were '+w29htN+' hearts.')}
var w29lbS={n:0};
function w29lb(){var i=1+Math.floor(Math.random()*25),letter=String.fromCharCode(65+i),ans=String.fromCharCode(64+i);w29o('w29lbQ','What letter comes before '+letter+'?');var opts=[ans];while(opts.length<4){var o=String.fromCharCode(65+Math.floor(Math.random()*26));if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(){return Math.random()-.5});w29opts('w29lbB',opts,ans,'w29lbO',w29lbS)}
var W29EW=[['T','Cat'],['G','Dog'],['N','Sun'],['E','Apple'],['R','Tiger'],['K','Book'],['P','Ship'],['D','Bird'],['Y','Sky'],['M','Drum']];var w29ewS={n:0};
function w29ew(){var p=W29EW[Math.floor(Math.random()*W29EW.length)];w29o('w29ewQ','Which word ends with “'+p[0]+'”?');var opts=[p[1]];while(opts.length<4){var o=W29EW[Math.floor(Math.random()*W29EW.length)][1];if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(){return Math.random()-.5});w29opts('w29ewB',opts,p[1],'w29ewO',w29ewS)}
var w29naN=0;
function w29naNew(){w29naN=9+Math.floor(Math.random()*990);w29o('w29naQ','What number comes right after '+w29naN+'?');document.getElementById('w29naI').value='';w29o('w29naO','')}
function w29naCheck(){var v=parseInt(document.getElementById('w29naI').value,10);w29o('w29naO',v===w29naN+1?'🎉 Correct — '+(w29naN+1)+'!':'❌ It is '+(w29naN+1)+'.')}
var w29coinS=0,w29coinStreak=0;
function w29coin(call){var heads=Math.random()<.5?1:0;if(heads===call){w29coinS++;w29coinStreak++;w29o('w29coinO','🪙 '+(heads?'Heads':'Tails')+' — correct! Score '+w29coinS+' · streak '+w29coinStreak)}else{w29coinStreak=0;w29o('w29coinO','🪙 '+(heads?'Heads':'Tails')+' — wrong. Score '+w29coinS)}}
var w29chBill=0;
function w29chNew(){w29chBill=55+Math.floor(Math.random()*440);w29o('w29chQ','Bill is ₹'+w29chBill+'. You pay ₹500. Change?');document.getElementById('w29chI').value='';w29o('w29chO','')}
function w29chCheck(){var v=parseInt(document.getElementById('w29chI').value,10);w29o('w29chO',v===500-w29chBill?'🎉 Correct — ₹'+(500-w29chBill)+' change!':'❌ Change is ₹'+(500-w29chBill)+'.')}
var W29LT=[['Feather','Brick'],['Cat','Elephant'],['Apple','Watermelon'],['Bicycle','Car'],['Dog','Horse'],['Guitar','Piano'],['Bucket','Anchor'],['Sparrow','Peacock']];var w29ltS={n:0};
function w29lt(){var p=W29LT[Math.floor(Math.random()*W29LT.length)];w29o('w29ltQ','Which is usually lighter?');var opts=p.slice().sort(function(){return Math.random()-.5});w29opts('w29ltB',opts,p[0],'w29ltO',w29ltS)}
var w29vcL='',w29vcS=0;
function w29vcStart(){w29vcL=String.fromCharCode(65+Math.floor(Math.random()*26));w29o('w29vcQ','Is “'+w29vcL+'” a vowel or consonant?')}
function w29vc(call){if(!w29vcL){w29o('w29vcO','Press Start first.');return}var vowel='AEIOU'.indexOf(w29vcL)>=0?1:0;if(vowel===call){w29vcS++;w29o('w29vcO','✅ '+w29vcL+' is a '+(vowel?'vowel':'consonant')+'. Score '+w29vcS)}else w29o('w29vcO','❌ '+w29vcL+' is a '+(vowel?'vowel':'consonant')+'. Score '+w29vcS);w29vcStart()}
</script>`;

/* ---- Wave 98: Communities +10 pages = 84 ---- */
const NEW_COMMUNITIES=[
['calligraphy','Calligraphy & Hand Lettering','✒️','Calligraphy','Beautiful handwriting, brush lettering and pen art.','Nib and brush basics, practice drills, Devanagari and Latin scripts, ink recommendations.'],
['birdwatching','Birdwatching','🦜','Birdwatching','Spot, identify and photograph birds near you.','Field guides, dawn walks, wetland and backyard species, ethical birding tips.'],
['pottery','Pottery & Clay','🏺','Pottery','Wheel throwing, hand building and glazing talk.','Clay types, kiln basics, beginner projects and studio safety.'],
['woodworking','Woodworking','🪵','Woodworking','Carpentry projects, tools and joinery for beginners.','Hand-tool basics, wood selection, small furniture builds and safety first.'],
['swimming','Swimming','🏊','Swimming','Strokes, pool training and open-water confidence.','Freestyle drills, breathing technique, gear and pool etiquette. Not a substitute for lifeguard-supervised learning.'],
['badminton','Badminton','🏸','Badminton','Smashes, footwork and friendly match talk.','Racket and string choices, doubles strategy, local court stories.'],
['table-tennis','Table Tennis','🏓','Table Tennis','Spin, serves and fast rallies.','Bat and rubber guide, serve practice, club and tournament talk.'],
['kabaddi','Kabaddi','🤼','Kabaddi','Raids, tackles and Pro Kabaddi discussion.','Rules for newcomers, team talk, fitness and mat vs mud kabaddi.'],
['magic-tricks','Magic & Card Tricks','🎩','Magic Tricks','Learn sleight of hand and stage magic basics.','Beginner card tricks, practice routines and performance tips. Keep secrets kind — no exposing others without permission.'],
['beatboxing','Beatboxing','🎤','Beatboxing','Vocal percussion, loops and rhythm practice.','Basic kick, hi-hat and snare sounds, daily drills and friendly battles.']
];

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('540 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 540 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 540 free everyday tools';
    t.desc='540 free on-device tools with instant search filter: hostel mess cost per meal, PG rent per day, coaching cost per hour, milk cost per month, fan and AC electricity cost, bike and car cost per km, cycling savings and revision planners. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('370 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 370 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 370 free playable games';
    g.desc='370 free browser games with instant search filter: tap the smaller number, odd or even tap, count the hearts, letter before challenge, word ends with, number after, heads or tails guess, change from ₹500, which is lighter and vowel or consonant tap. No download, no login, no gambling.';
  }
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('84 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 84 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 84 free interest communities: cricket, gaming, music, anime, calligraphy, birdwatching, pottery, swimming, badminton, kabaddi, magic tricks, beatboxing and more. Anonymous rooms, no login. Adults 18+.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/360 games/g,'370 games').replace(/520 on-device tools/g,'540 on-device tools').replace(/520 everyday tools/g,'540 everyday tools').replace(/520 free tools/g,'540 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'370 games').replace(/\d+ free tools/g,'540 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w29'))s.extra=(s.extra||'')+`<script>/*zx-search-w29*/try{IDX.push({t:'Tools — 540 free tools',u:'/tools/'},{t:'Games — 370 playable games',u:'/games/'},{t:'Communities — 84 interest communities',u:'/communities/'},{t:'Hostel mess cost per meal calculator',u:'/tools/#w29messmeal'},{t:'AC running cost per hour calculator',u:'/tools/#w29acperhour'},{t:'Calligraphy community',u:'/communities/calligraphy/'},{t:'Kabaddi community',u:'/communities/kabaddi/'})}catch(e){}</script>`;
}
module.exports={apply};
