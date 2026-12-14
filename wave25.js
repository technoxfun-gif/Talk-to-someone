'use strict';
/* Infinity 2.0 Waves 79-82 (STAGING): Tools+20 (=460), Games+10 interactive (=330),
   Communities+10 pages (=64), Stories+2 (=8 adventures). On-device, estimates labelled,
   points only, no gambling, honest zero-crowd community copy. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}.w25cells{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.w25cell{min-height:48px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:inherit;font-weight:800;cursor:pointer;font-size:20px}.w25cell.lit{background:#F0C419;color:#14121D}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 79: Tools +20 = 460 (business & marketing metrics, titles unique) ---- */
const TOOL_SPECS=[
['fcf','💵','Free Cash Flow (FCF)',[['Operating cash flow ₹',8000000],['Capital expenditure ₹',3000000]],"return 'Free cash flow = ₹'+(v[0]-v[1]).toLocaleString('en-IN')+' left after maintaining/growing assets.'"],
['burn','🔥','Monthly Burn Rate & Runway',[['Cash in bank ₹',12000000],['Monthly expenses ₹',1000000],['Monthly income ₹',400000]],"var b=v[1]-v[2];return b>0?'Net burn ₹'+b.toLocaleString('en-IN')+'/month → runway ≈ '+(v[0]/b).toFixed(1)+' months.':'Income covers expenses — no net burn. 🎉'"],
['churn','📉','Customer Churn Rate',[['Customers at start',1000],['Customers lost',60]],"return v[0]>0?'Churn = '+(v[1]/v[0]*100).toFixed(1)+'% · retention '+(100-v[1]/v[0]*100).toFixed(1)+'%.':'Start count must be above 0.'"],
['conv','🎯','Conversion Rate Calculator',[['Visitors',5000],['Conversions (sales/signups)',150]],"return v[0]>0?'Conversion rate = '+(v[1]/v[0]*100).toFixed(2)+'%.':'Visitors must be above 0.'"],
['ctr','🖱️','Click-Through Rate (CTR)',[['Impressions',50000],['Clicks',1250]],"return v[0]>0?'CTR = '+(v[1]/v[0]*100).toFixed(2)+'%.':'Impressions must be above 0.'"],
['cpc','💸','Cost Per Click (CPC)',[['Ad spend ₹',10000],['Clicks received',800]],"return v[1]>0?'CPC = ₹'+(v[0]/v[1]).toFixed(2)+' per click.':'Clicks must be above 0.'"],
['cpm','📣','Cost Per 1000 Impressions (CPM)',[['Ad spend ₹',10000],['Impressions',250000]],"return v[1]>0?'CPM = ₹'+(v[0]/v[1]*1000).toFixed(2)+' per 1,000 impressions.':'Impressions must be above 0.'"],
['roas','📈','Return on Ad Spend (ROAS)',[['Revenue from ads ₹',60000],['Ad spend ₹',15000]],"return v[1]>0?'ROAS = '+(v[0]/v[1]).toFixed(2)+'× (₹'+(v[0]/v[1]).toFixed(2)+' revenue per ₹1 spent).':'Spend must be above 0.'"],
['cac','🧲','Customer Acquisition Cost (CAC)',[['Marketing + sales spend ₹',200000],['New customers',400]],"return v[1]>0?'CAC = ₹'+(v[0]/v[1]).toFixed(0)+' per new customer.':'Customers must be above 0.'"],
['ltv','💎','Customer Lifetime Value (LTV)',[['Average order value ₹',800],['Orders per year',6],['Years as customer',3]],"return 'LTV ≈ ₹'+(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' revenue per customer over '+v[2]+' years (before costs).'"],
['bounce','↩️','Bounce Rate Calculator',[['Total sessions',10000],['Single-page sessions',4200]],"return v[0]>0?'Bounce rate = '+(v[1]/v[0]*100).toFixed(1)+'%.':'Sessions must be above 0.'"],
['engage','❤️','Engagement Rate (Social Media)',[['Followers',20000],['Likes + comments + shares',900]],"return v[0]>0?'Engagement = '+(v[1]/v[0]*100).toFixed(2)+'% of followers per post.':'Followers must be above 0.'"],
['invdays','📦','Inventory Days (Days in Stock)',[['Average inventory ₹',1500000],['Cost of goods sold / year ₹',9000000]],"return v[1]>0?'Stock stays ≈ '+(v[0]/v[1]*365).toFixed(0)+' days before selling.':'COGS must be above 0.'"],
['reorder','🔔','Reorder Point Calculator',[['Daily usage (units)',40],['Lead time (days)',7],['Safety stock (units)',100]],"return 'Reorder when stock falls to '+(v[0]*v[1]+v[2])+' units.'"],
['aov','🛒','Average Order Value (AOV)',[['Total revenue ₹',450000],['Number of orders',600]],"return v[1]>0?'AOV = ₹'+(v[0]/v[1]).toFixed(0)+' per order.':'Orders must be above 0.'"],
['cartabandon','🛍️','Cart Abandonment Rate',[['Carts created',2000],['Orders completed',640]],"return v[0]>0?'Abandonment = '+((v[0]-v[1])/v[0]*100).toFixed(1)+'% of carts never became orders.':'Carts must be above 0.'"],
['npsscore','⭐','Net Promoter Score (NPS)',[['Promoters (9–10)',55],['Passives (7–8)',30],['Detractors (0–6)',15]],"var t=v[0]+v[1]+v[2];return t>0?'NPS = '+Math.round((v[0]-v[2])/t*100)+' (scale −100 to +100).':'Enter at least one response.'"],
['marketshare','🥧','Market Share Calculator',[['Your sales ₹',30000000],['Total market sales ₹',400000000]],"return v[1]>0?'Market share = '+(v[0]/v[1]*100).toFixed(2)+'%.':'Market size must be above 0.'"],
['utilisation','🏭','Capacity Utilisation Rate',[['Actual output (units)',7500],['Maximum capacity (units)',10000]],"return v[1]>0?'Utilisation = '+(v[0]/v[1]*100).toFixed(1)+'% of full capacity.':'Capacity must be above 0.'"],
['absentee','🗓️','Absenteeism Rate Calculator',[['Days absent (all staff)',36],['Total working days (all staff)',1200]],"return v[1]>0?'Absenteeism = '+(v[0]/v[1]*100).toFixed(1)+'% of working days.':'Working days must be above 0.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 460 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w25'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w25'+s[0]+i,f[0],f[1])}).join('')+btn("w25tool('"+s[0]+"')")+out('w25'+s[0]+'O'));
}).join('')+`</div><script>var W25T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w25tool(id){var s=W25T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w25'+id+i).value)||0);try{document.getElementById('w25'+id+'O').textContent=new Function('v',s[2])(v)}catch(e){document.getElementById('w25'+id+'O').textContent='Check the numbers and try again.'}}</script>`;

/* ---- Wave 80: Games +10 interactive = 330 ---- */
const GAMES=CSS+`<h2>🆕 10 interactive games — 330 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w25gstar','⭐','Tap the Star',`<p>Tap the ⭐ as fast as you can — 10 rounds.</p><div class="w25cells" id="w25starG"></div>`+btn('w25star()','▶ Start')+out('w25starO')),
card('w25grps','✊','Rock Paper Scissors vs CPU',`<p>First to 5 wins.</p>`+btn("w25rps(0)",'✊ Rock')+btn("w25rps(1)",'✋ Paper')+btn("w25rps(2)",'✌️ Scissors')+out('w25rpsO')),
card('w25gsum','➕','Sum Sprint 30s',`<p id="w25sumQ">Add two numbers fast — 30 seconds.</p><input id="w25sumI" type="number" inputmode="numeric" aria-label="Your answer" placeholder="Answer">`+btn('w25sumStart()','▶ Start')+btn('w25sumCheck()','Check')+out('w25sumO')),
card('w25gletter','🔤','Letter Before & After',`<p id="w25letQ">Which letter comes next in the alphabet?</p><div id="w25letB"></div>`+btn('w25let()','▶ Start')+out('w25letO')),
card('w25gcoin','🪙','Coin Flip Streak',`<p>Guess heads or tails — build your streak.</p>`+btn("w25coin(0)",'Heads')+btn("w25coin(1)",'Tails')+out('w25coinO')),
card('w25gdice2','🎲','Dice Total Guess',`<p>Two dice will roll. Guess the total (2–12) before rolling.</p><input id="w25diceI" type="number" inputmode="numeric" aria-label="Guessed total" placeholder="Your guess 2–12">`+btn('w25dice()','🎲 Roll')+out('w25diceO')),
card('w25gfast','👆','Fast Fingers Count',`<p>Tap the button as many times as you can in 10 seconds.</p>`+btn('w25fastTap()','👆 TAP!')+btn('w25fastStart()','▶ Start')+out('w25fastO')),
card('w25gmemnum','🧠','Number Memory Ladder',`<p id="w25memQ">Memorise the number, then type it back. It grows each round.</p><input id="w25memI" type="number" inputmode="numeric" aria-label="Number you remember" placeholder="Type the number">`+btn('w25memStart()','▶ Start')+btn('w25memCheck()','Check')+out('w25memO')),
card('w25gwordcol','🎨','Colour Word Match',`<p id="w25colQ">Tap the button matching the WORD, not the ink colour.</p><div id="w25colB"></div>`+btn('w25col()','▶ Start')+out('w25colO')),
card('w25gtarget','🎯','Hit the Target Number',`<p id="w25tarQ">Use +1, +5, ×2 to reach the target exactly. Fewest moves wins.</p>`+btn('w25tarMove(1)','+1')+btn('w25tarMove(5)','+5')+btn('w25tarMove(0)','×2')+btn('w25tarStart()','▶ New target')+out('w25tarO'))
].join('')+`</div><script>
var w25starN=0,w25starT=0;
function w25star(){w25starN=0;w25starT=Date.now();w25starNext()}
function w25starNext(){var g=document.getElementById('w25starG'),o=document.getElementById('w25starO');if(w25starN>=10){g.innerHTML='';o.textContent='🏁 10 stars in '+((Date.now()-w25starT)/1000).toFixed(1)+'s';return}var pos=Math.floor(Math.random()*16);g.innerHTML='';for(var i=0;i<16;i++){var b=document.createElement('button');b.className='w25cell'+(i===pos?' lit':'');b.textContent=i===pos?'⭐':'·';b.setAttribute('aria-label',i===pos?'star':'empty');(function(hit){b.onclick=function(){if(hit){w25starN++;o.textContent='⭐ '+w25starN+'/10';w25starNext()}}})(i===pos);g.appendChild(b)}}
var w25rpsS=[0,0];
function w25rps(p){var names=['✊ Rock','✋ Paper','✌️ Scissors'],c=Math.floor(Math.random()*3),o=document.getElementById('w25rpsO');if(p===c)o.textContent='🤝 Draw — both '+names[p]+'. Score you '+w25rpsS[0]+'–'+w25rpsS[1]+' CPU';else if((p-c+3)%3===1){w25rpsS[0]++;o.textContent='✅ You win: '+names[p]+' beats '+names[c]+'. Score '+w25rpsS[0]+'–'+w25rpsS[1]}else{w25rpsS[1]++;o.textContent='❌ CPU wins: '+names[c]+' beats '+names[p]+'. Score '+w25rpsS[0]+'–'+w25rpsS[1]}if(w25rpsS[0]>=5||w25rpsS[1]>=5){o.textContent+=' 🏁 '+(w25rpsS[0]>=5?'You take the match!':'CPU takes the match.');w25rpsS=[0,0]}}
var w25sumA=0,w25sumB=0,w25sumScore=0,w25sumEnd=0;
function w25sumNext(){w25sumA=2+Math.floor(Math.random()*48);w25sumB=2+Math.floor(Math.random()*48);document.getElementById('w25sumQ').textContent=w25sumA+' + '+w25sumB+' = ?';document.getElementById('w25sumI').value=''}
function w25sumStart(){w25sumScore=0;w25sumEnd=Date.now()+30000;w25sumNext();document.getElementById('w25sumO').textContent='Go! 30 seconds ⏱️'}
function w25sumCheck(){var o=document.getElementById('w25sumO');if(!w25sumEnd){o.textContent='Press Start first.';return}if(Date.now()>w25sumEnd){o.textContent='🏁 Time! Score '+w25sumScore;w25sumEnd=0;return}var v=parseInt(document.getElementById('w25sumI').value,10);if(v===w25sumA+w25sumB){w25sumScore++;o.textContent='✅ Score '+w25sumScore+' · '+Math.ceil((w25sumEnd-Date.now())/1000)+'s left'}else o.textContent='❌ It was '+(w25sumA+w25sumB)+' · score '+w25sumScore;w25sumNext()}
var w25letScore=0,w25letAns='';
function w25let(){var i=1+Math.floor(Math.random()*24),after=Math.random()<0.5;w25letAns=String.fromCharCode(65+i+(after?1:-1));document.getElementById('w25letQ').textContent='Which letter comes '+(after?'AFTER':'BEFORE')+' '+String.fromCharCode(65+i)+'?';var opts=[w25letAns];while(opts.length<4){var x=String.fromCharCode(65+Math.floor(Math.random()*26));if(opts.indexOf(x)<0)opts.push(x)}opts.sort(function(){return Math.random()-0.5});var b=document.getElementById('w25letB');b.innerHTML='';opts.forEach(function(x){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=x;btn.onclick=function(){var o=document.getElementById('w25letO');if(x===w25letAns){w25letScore++;o.textContent='✅ Correct! Score '+w25letScore}else o.textContent='❌ Answer: '+w25letAns+' · score '+w25letScore;w25let()};b.appendChild(btn)})}
var w25coinStreak=0,w25coinBest=0;
function w25coin(g){var flip=Math.random()<0.5?0:1,o=document.getElementById('w25coinO');if(g===flip){w25coinStreak++;if(w25coinStreak>w25coinBest)w25coinBest=w25coinStreak;o.textContent='✅ '+(flip===0?'Heads':'Tails')+'! Streak '+w25coinStreak+' (best '+w25coinBest+')'}else{w25coinStreak=0;o.textContent='❌ It was '+(flip===0?'Heads':'Tails')+'. Streak reset (best '+w25coinBest+')'}}
function w25dice(){var d1=1+Math.floor(Math.random()*6),d2=1+Math.floor(Math.random()*6),g=parseInt(document.getElementById('w25diceI').value,10),o=document.getElementById('w25diceO');o.textContent='🎲 '+d1+' + '+d2+' = '+(d1+d2)+(g===d1+d2?' — 🎉 exact guess!':(Math.abs(g-(d1+d2))===1?' — so close, off by one!':''))}
var w25fastN=0,w25fastEnd=0;
function w25fastStart(){w25fastN=0;w25fastEnd=Date.now()+10000;document.getElementById('w25fastO').textContent='Go! Tap TAP! 👆'}
function w25fastTap(){var o=document.getElementById('w25fastO');if(!w25fastEnd){o.textContent='Press Start first.';return}if(Date.now()>w25fastEnd){o.textContent='🏁 '+w25fastN+' taps in 10s ('+(w25fastN/10).toFixed(1)+'/sec)';w25fastEnd=0;return}w25fastN++;o.textContent='👆 '+w25fastN+' taps · '+Math.ceil((w25fastEnd-Date.now())/1000)+'s left'}
var w25memNum='',w25memLen=3,w25memPhase=0;
function w25memStart(){w25memLen=3;w25memRound()}
function w25memRound(){w25memNum='';for(var i=0;i<w25memLen;i++)w25memNum+=Math.floor(Math.random()*10);w25memPhase=1;document.getElementById('w25memQ').textContent='Memorise: '+w25memNum;document.getElementById('w25memI').value='';setTimeout(function(){if(w25memPhase===1){w25memPhase=2;document.getElementById('w25memQ').textContent='Now type the '+w25memLen+'-digit number from memory.'}},2000+w25memLen*400)}
function w25memCheck(){var o=document.getElementById('w25memO');if(w25memPhase!==2){o.textContent='Wait for the number to hide, then type it.';return}if(document.getElementById('w25memI').value.trim()===w25memNum){o.textContent='✅ Correct! Level up — '+(w25memLen+1)+' digits next.';w25memLen++;w25memRound()}else{o.textContent='❌ It was '+w25memNum+'. You reached '+w25memLen+' digits.';w25memPhase=0}}
var w25colScore=0;
function w25col(){var cols=[['RED','#e11d48'],['BLUE','#2563eb'],['GREEN','#16a34a'],['GOLD','#d97706'],['PURPLE','#9333ea']];var word=cols[Math.floor(Math.random()*cols.length)],ink=cols[Math.floor(Math.random()*cols.length)];var q=document.getElementById('w25colQ');q.innerHTML='Tap the button matching the WORD: <span style="color:'+ink[1]+';font-size:22px;font-weight:900">'+word[0]+'</span>';var b=document.getElementById('w25colB');b.innerHTML='';cols.slice().sort(function(){return Math.random()-0.5}).forEach(function(c){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=c[0];btn.onclick=function(){var o=document.getElementById('w25colO');if(c[0]===word[0]){w25colScore++;o.textContent='✅ Correct! Score '+w25colScore}else o.textContent='❌ The word was '+word[0]+' · score '+w25colScore;w25col()};b.appendChild(btn)})}
var w25tarGoal=0,w25tarVal=1,w25tarMoves=0;
function w25tarStart(){w25tarGoal=20+Math.floor(Math.random()*80);w25tarVal=1;w25tarMoves=0;document.getElementById('w25tarQ').textContent='Start: 1 → reach exactly '+w25tarGoal+' using +1, +5, ×2.';document.getElementById('w25tarO').textContent='Current: 1 · moves 0'}
function w25tarMove(m){var o=document.getElementById('w25tarO');if(!w25tarGoal){o.textContent='Press New target first.';return}w25tarVal=m===0?w25tarVal*2:w25tarVal+m;w25tarMoves++;if(w25tarVal===w25tarGoal){o.textContent='🎉 Reached '+w25tarGoal+' in '+w25tarMoves+' moves!';w25tarGoal=0}else if(w25tarVal>w25tarGoal){o.textContent='💥 Overshot to '+w25tarVal+' (target '+w25tarGoal+'). Press New target.';w25tarGoal=0}else o.textContent='Current: '+w25tarVal+' · target '+w25tarGoal+' · moves '+w25tarMoves}
</script>`;

/* ---- Wave 81: Communities +10 pages = 64 ---- */
const NEW_COMMUNITIES=[
['cycling','Cycling','🚴','Cycling','Road, MTB and city cycling — routes, gear and ride stories from every country.','Beginner bikes, maintenance tips, long-ride planning and safety. Helmets and road rules first.'],
['cooking-recipes','Cooking & Recipes','👩‍🍳','Cooking','Home cooks swapping recipes, regional dishes and kitchen shortcuts.','Weeknight meals, baking basics, spice talk and budget cooking. Share ingredients clearly for allergies.'],
['photography-walks','Photo Walks','📸','Photo Walks','Street and travel photography walks — composition, light and honest feedback.','Phone photography welcome. No posting strangers’ faces without consent.'],
['board-exam-parents','Exam Parents','👨‍👩‍👧','Exam Parents','Parents supporting Class 10 and 12 students through board-exam season, calmly.','Study routines, stress support and result-day perspective. No pressure tactics or leaked-paper talk.'],
['remote-work','Remote Work','🏠','Remote Work','Working from home across time zones — focus, tools and healthy boundaries.','Async communication, home-office setups and timezone etiquette. No job spam.'],
['book-club','Book Club','📚','Book Club','One book at a time: reading picks, chapter talk and spoiler-safe discussion.','Fiction, non-fiction and regional literature in any language. Mark spoilers clearly.'],
['fitness-beginners','Fitness Beginners','🏋️','Fitness Beginners','Starting exercise from zero — walking plans, bodyweight basics and consistency.','Gentle progression and habit talk. Not medical advice; check with a doctor for health conditions.'],
['local-history','Local History','🏛️','Local History','The stories of your town, village and region — old photos, places and memories.','Heritage walks, oral history and archive finds. Respect private property and privacy.'],
['language-hindi','Hindi Language','🇮🇳','Hindi','Hindi bolne, seekhne aur sahitya par baat — sab ke liye khula samudaay.','Vyakaran, muhavare, kavita aur roz-marra ki Hindi. Sab ka swagat hai.'],
['stargazing','Stargazing','🔭','Stargazing','Night-sky watchers sharing constellations, planets and dark-sky spots.','Beginner telescopes, meteor showers and phone astrophotography. No astrology-as-science claims.']
];

/* ---- Wave 82: Stories +2 = 8 adventures ---- */
const STORIES_DATA={
kite:{title:'🪁 The Kite That Carried a Wish',nodes:{
start:{t:'On Makar Sankranti morning, little Tara ties a paper wish to her red kite: “Please let Dadi’s knees stop hurting.” The wind lifts the kite high over the rooftops.',c:[['Hold the string tight','hold'],['Let out more string','release']]},
hold:{t:'The kite dances above the water tanks. A neighbour’s blue kite drifts close, and its string crosses Tara’s.',c:[['Pull gently away','away'],['Wave to the neighbour','wave']]},
release:{t:'The kite climbs until it is a red dot near the sun. The wish paper flutters like a tiny flag.',c:[['Watch it soar','soar'],['Call Dadi to the terrace','dadi']]},
away:{t:'Tara steps sideways and frees her kite. The neighbour, an old man, laughs: “Good hands, beta!”',c:[['Smile and keep flying','soar']]},
wave:{t:'The neighbour waves back and points at the sky — a flock of pigeons circles the kites like slow dancers.',c:[['Watch the pigeons','soar']]},
soar:{t:'A strong gust tugs the string. The wish paper tears free and sails away over the river, glinting in the sun.',c:[['Chase it with your eyes','chase'],['Let it go with a smile','letgo']]},
dadi:{t:'Dadi climbs slowly to the terrace with her stick, squints at the red dot, and claps like a child.',c:[['Give Dadi the string','give']]},
chase:{t:'The paper lands on the temple steps, where the priest picks it up, reads it, and places it under a marigold.',c:[['Run to the temple','temple']]},
letgo:{t:'Tara watches until the paper vanishes. Somehow her heart feels lighter, as if the sky accepted the delivery.',c:[['Go down for til laddoos','end1']]},
give:{t:'Dadi holds the string with both hands, laughing as the kite pulls. “Your grandfather flew like this,” she says, eyes shining.',c:[['Fly together till sunset','end2']]},
temple:{t:'The priest smiles: “Wishes carried by wind reach quickly.” He gives Tara a marigold for Dadi.',c:[['Take the flower home','end3']]},
end1:{t:'That evening Dadi walks to the gate without her stick, just to show she can. Tara grins — the sky did its work. THE END 🌟',c:[['Read again','start']]},
end2:{t:'Grandmother and granddaughter fly the red kite until the first star appears, telling stories with every tug of the string. THE END 🌟',c:[['Read again','start']]},
end3:{t:'Dadi tucks the marigold behind her ear and declares herself “almost brand new”. The wish, everyone agrees, was delivered. THE END 🌟',c:[['Read again','start']]}
}},
library:{title:'📚 The Library at Midnight',nodes:{
start:{t:'Arjun returns a book late and finds the town library door open at midnight, lamplight spilling out. Inside, the books are whispering.',c:[['Step inside quietly','inside'],['Call out hello','hello']]},
inside:{t:'A paper crane flutters down from a shelf and lands on Arjun’s shoe, unfolding into a map of the library.',c:[['Follow the map','map'],['Pick up the crane','crane']]},
hello:{t:'“Shhh,” whisper a hundred books at once. Then one voice, kind and old: “We were waiting for a reader.”',c:[['Ask who is speaking','who'],['Step inside','inside']]},
map:{t:'The map leads between shelves that were not there in the daytime, to a small door labelled “Stories Not Yet Written”.',c:[['Open the small door','door'],['Knock first','knock']]},
crane:{t:'The crane refolds itself and perches on Arjun’s shoulder, pointing its beak toward the back shelves.',c:[['Follow the crane','map']]},
who:{t:'An encyclopedia slides off its shelf and opens to a page with Arjun’s name — and blank lines waiting below it.',c:[['Read the blank page','page']]},
door:{t:'Inside is a cosy room with one desk, one lamp, and a notebook with Arjun’s name on the cover.',c:[['Open the notebook','notebook']]},
knock:{t:'“Come in, come in,” chirps a dictionary. The small door swings open on its own.',c:[['Enter the room','door']]},
page:{t:'The blank lines shimmer. A pencil rolls toward Arjun across the floor, as if pushed by an invisible hand.',c:[['Pick up the pencil','write']]},
notebook:{t:'The first page says: “Every reader is a writer who has not started yet. Begin anywhere.”',c:[['Begin writing','write']]},
write:{t:'Arjun writes about a boy, a midnight library, and whispering books. The shelves sigh happily, and somewhere a new book settles into place.',c:[['Write till dawn','end1'],['Promise to return tomorrow','end2']]},
end1:{t:'At sunrise the librarian finds Arjun asleep at the desk, notebook full. She shelves it under “Local Authors” without a word. THE END 🌟',c:[['Read again','start']]},
end2:{t:'Arjun slips home as the sky lightens. The library door closes softly behind him — but now he knows its secret, and it knows his name. THE END 🌟',c:[['Read again','start']]}
}}
};
const STORIES=CSS+`<div class="card"><h2>🆕 2 new interactive stories — 8 adventures</h2><p>Original ZEProX choose-your-own-adventures. Your choices steer the ending; replay for different endings.</p><div class="u-grid">`+
Object.keys(STORIES_DATA).map(function(k){return card('w25story-'+k,'📖',STORIES_DATA[k].title.replace(/^\S+\s/,''),'<p id="w25story-'+k+'T"></p><div id="w25story-'+k+'B"></div>')}).join('')+
`</div></div><script>var W25ST=${JSON.stringify(STORIES_DATA)};
Object.keys(W25ST).forEach(function(k){function show(node){var n=W25ST[k].nodes[node];document.getElementById('w25story-'+k+'T').textContent=n.t;var b=document.getElementById('w25story-'+k+'B');b.innerHTML='';n.c.forEach(function(c){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=c[0];btn.onclick=function(){show(c[1])};b.appendChild(btn)})}show('start')});
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('460 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 460 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 460 free everyday tools';
    t.desc='460 free on-device tools with instant search filter: free cash flow, burn rate and runway, churn, conversion, CTR, CPC, CPM, ROAS, CAC, LTV, bounce and engagement rates, reorder point, AOV, NPS and market share. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('330 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 330 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 330 free playable games';
    g.desc='330 free browser games with instant search filter: tap the star, rock paper scissors vs CPU, sum sprint, letter before and after, coin streak, dice total guess, fast fingers, number memory ladder, colour word match and hit the target. No download, no login, no gambling.';
  }
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('64 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 64 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 64 free interest communities: cricket, gaming, music, anime, cycling, cooking, book club, remote work, Hindi language, stargazing and more. Anonymous rooms, no login. Adults 18+.';
  }
  const st=SEO_PAGES['/stories/'];
  if(st&&!(st.extra||'').includes('8 adventures')){
    st.extra=(st.extra||'')+STORIES;
    st.desc='Free original interactive stories where you choose the ending — 8 adventures including The Kite That Carried a Wish and The Library at Midnight — plus prompts, riddles and clean jokes. No login.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/320 games/g,'330 games').replace(/440 on-device tools/g,'460 on-device tools').replace(/440 everyday tools/g,'460 everyday tools').replace(/440 free tools/g,'460 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'330 games').replace(/\d+ free tools/g,'460 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w25'))s.extra=(s.extra||'')+`<script>/*zx-search-w25*/try{IDX.push({t:'Tools — 460 free tools',u:'/tools/'},{t:'Games — 330 playable games',u:'/games/'},{t:'Communities — 64 interest communities',u:'/communities/'},{t:'Stories — 8 interactive adventures',u:'/stories/'},{t:'Free cash flow calculator',u:'/tools/#w25fcf'},{t:'Burn rate and runway calculator',u:'/tools/#w25burn'},{t:'ROAS calculator',u:'/tools/#w25roas'},{t:'Rock Paper Scissors game',u:'/games/#w25grps'},{t:'Tap the Star game',u:'/games/#w25gstar'});${NEW_COMMUNITIES.map(function(c){return "IDX.push({t:"+JSON.stringify(c[1]+' community')+",u:'/communities/"+c[0]+"/'});"}).join('')}if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
