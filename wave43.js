'use strict';
/* Infinity 2.0 Waves 151-154 (STAGING): Tools+20 (=820), Games+10 interactive (=510),
   Communities+10 pages (=150), Stories+2 (=20 adventures). On-device, estimates
   labelled, points only, no gambling, honest zero-crowd communities.
   Production untouched. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 151: Tools +20 = 820 (tea stall / juice corner cost) ---- */
const TOOL_SPECS=[
['chaicups','☕','Tea Stall Cups Per Day Earning',[['Cups sold per day',420],['Price per cup ₹',15],['Daily material cost ₹',3100]],"return 'Estimated daily earning ≈ ₹'+Math.round(v[0]*v[1]-v[2]).toLocaleString('en-IN')+' before rent (estimate only).'"],
['chaimilk','🥛','Tea Stall Milk Needed Per Day',[['Cups per day',420],['Milk per cup in ml',90]],"return 'Milk needed ≈ '+(v[0]*v[1]/1000).toFixed(1)+' litres per day.'"],
['chaileaves','🍃','Tea Leaves Needed Per Month',[['Cups per day',420],['Tea leaves per cup in grams',2.5]],"return 'Tea leaves ≈ '+(v[0]*v[1]*30/1000).toFixed(1)+' kg per month.'"],
['chaisugar','🍬','Sugar Needed For Tea Stall Monthly',[['Cups per day',420],['Sugar per cup in grams',8]],"return 'Sugar ≈ '+(v[0]*v[1]*30/1000).toFixed(1)+' kg per month.'"],
['kullad','🏺','Kullad Cup Cost Per Day',[['Kullads used per day',300],['Price per kullad ₹',4]],"return 'Kullads ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per day, about ₹'+Math.round(v[0]*v[1]*30).toLocaleString('en-IN')+' a month.'"],
['gingerchai','🫚','Ginger Cost For Adrak Chai Daily',[['Ginger used per day in grams',600],['Ginger price per kg ₹',140]],"return 'Ginger ≈ ₹'+Math.round(v[0]/1000*v[1]).toLocaleString('en-IN')+' per day.'"],
['chaigas','🔥','Tea Stall Gas Cylinder Days',[['Cups per day',420],['Cups from one cylinder',6500],['Cylinder price ₹',950]],"return 'One cylinder lasts about '+(v[1]/Math.max(1,v[0])).toFixed(1)+' days; gas ≈ ₹'+Math.round(v[2]*30*v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per month.'"],
['chaistallrent','🏬','Tea Stall Rent Per Day',[['Monthly stall rent ₹',12000],['Open days per month',30]],"return 'Rent ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per open day.'"],
['bunmaska','🍞','Bun Maska Batch Profit Estimate',[['Buns sold per day',90],['Price per bun maska ₹',40],['Cost per bun maska ₹',24]],"return 'Estimated profit ≈ ₹'+Math.round(v[0]*(v[1]-v[2])).toLocaleString('en-IN')+' per day before rent (estimate).'"],
['maggiplate','🍜','Maggi Plate Cost At Tea Stall',[['Maggi packets per plate',1.5],['Price per packet ₹',14],['Vegetable and gas cost ₹',12]],"return 'One plate costs ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' to make (estimate).'"],
['lemonjuice','🍋','Lemon Juice Glass Cost',[['Lemons per glass',1.5],['Price per lemon ₹',6],['Sugar and soda cost ₹',8]],"return 'One glass costs ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' to make (estimate).'"],
['sugarcanejuice','🎋','Sugarcane Juice Machine Payback',[['Machine price ₹',45000],['Extra earning per month ₹',9000]],"return 'Machine pays back in about '+Math.ceil(v[0]/Math.max(1,v[1]))+' months at your estimate.'"],
['coconutwater','🥥','Coconut Water Stall Daily Earning',[['Coconuts sold per day',130],['Price per coconut ₹',55],['Buying price per coconut ₹',34]],"return 'Estimated daily earning ≈ ₹'+Math.round(v[0]*(v[1]-v[2])).toLocaleString('en-IN')+' before transport (estimate).'"],
['chaibiscuit','🍪','Chai Biscuit Combo Margin',[['Combo price ₹',25],['Chai cost ₹',9],['Biscuit cost ₹',6]],"return 'Margin ≈ ₹'+Math.round(v[0]-v[1]-v[2]).toLocaleString('en-IN')+' per combo ('+Math.round((v[0]-v[1]-v[2])/Math.max(1,v[0])*100)+'% of price).'"],
['cuttingchai','🫖','Cutting Chai Half Cup Pricing',[['Full cup price ₹',20],['Cutting cup size percent of full',60]],"return 'A fair cutting price ≈ ₹'+Math.round(v[0]*v[1]/100).toLocaleString('en-IN')+' at '+v[1]+'% of the full cup.'"],
['chaithermos','🧴','Thermos Chai Rounds For Office Delivery',[['Cups to deliver',85],['Cups per thermos flask',22]],"return 'You need '+Math.ceil(v[0]/Math.max(1,v[1]))+' flask rounds for '+v[0]+' cups.'"],
['chaicourse','🎓','Chai Business Course Payback',[['Course fee ₹',15000],['Extra earning per month ₹',4000]],"return 'Course fee pays back in about '+Math.ceil(v[0]/Math.max(1,v[1]))+' months at your estimate.'"],
['chaifranchise','🏪','Small Chai Franchise Setup Budget',[['Stall setup cost ₹',85000],['First stock cost ₹',20000],['Licence and other cost ₹',8000]],"return 'Total setup budget ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' (estimate, verify local rules).'"],
['chaiwastage','♻️','Tea Stall Leftover Milk Wastage',[['Leftover milk per day in litres',2.5],['Milk price per litre ₹',62]],"return 'Leftover milk wastage ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per day, about ₹'+Math.round(v[0]*v[1]*30).toLocaleString('en-IN')+' a month.'"],
['chaibreakeven','⚖️','Tea Stall Break-Even Cups Per Day',[['Daily fixed cost ₹',2400],['Profit per cup ₹',6]],"return 'About '+Math.ceil(v[0]/Math.max(1,v[1]))+' cups a day cover fixed costs (estimate).'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 820 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w43'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w43'+s[0]+i,f[0],f[1])}).join('')+btn("w43tool('"+s[0]+"')")+out('w43'+s[0]+'O'));
}).join('')+`</div><script>var W43T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w43tool(id){var s=W43T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w43'+id+i).value)||0);try{document.getElementById('w43'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w43'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 152: Games +10 interactive = 510 ---- */
const SPRINTS=[
['timestwenty','✖️','Multiply By Twenty Sprint','Multiply by 20.'],
['dividetwelve','➗','Divide By Twelve Sprint','Divide by 12.'],
['add799','➕','Add Seven Hundred Ninety Nine Sprint','Add 799.'],
['sub799','➖','Subtract Seven Hundred Ninety Nine Sprint','Subtract 799.'],
['millenniayears','🏛️','Millennia To Years Sprint','How many years?'],
['reamsheets','📄','Ream To Sheets Sprint','How many sheets?'],
['fortnighthours','🕰️','Fortnights To Hours Sprint','How many hours?'],
['lakhtothousands','💵','Lakh To Thousands Sprint','How many thousands?']
];
const PICKS=[
['multiplesixteen','🔢','Multiple Of Sixteen Pick','Which one is a multiple of 16?'],
['multipleeighteen','🎯','Multiple Of Eighteen Pick','Which one is a multiple of 18?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 510 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w43g'+g[0],g[1],g[2],`<p id="w43${g[0]}Q">${g[3]}</p><input id="w43${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w43sprintNew('"+g[0]+"')",'▶ New question')+btn("w43sprintCheck('"+g[0]+"')",'Check')+out('w43'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w43g'+g[0],g[1],g[2],`<p id="w43${g[0]}Q">${g[3]}</p><div id="w43${g[0]}B"></div>`+btn("w43pick('"+g[0]+"')",'▶ Start')+out('w43'+g[0]+'O'))}).join('')+
`</div><script>
function w43o(id,t){document.getElementById(id).textContent=t}
var W43SP={};
function w43sprintNew(id){var a,q,ans;
 if(id==='timestwenty'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 20?';ans=a*20}
 else if(id==='dividetwelve'){a=(11+Math.floor(Math.random()*89))*12;q='What is '+a+' ÷ 12?';ans=a/12}
 else if(id==='add799'){a=201+Math.floor(Math.random()*799);q='What is '+a+' + 799?';ans=a+799}
 else if(id==='sub799'){a=1000+Math.floor(Math.random()*200);q='What is '+a+' − 799?';ans=a-799}
 else if(id==='millenniayears'){a=1+Math.floor(Math.random()*9);q='How many years are there in '+a+' millennia?';ans=a*1000}
 else if(id==='reamsheets'){a=1+Math.floor(Math.random()*9);q='How many sheets are there in '+a+' reams? (1 ream = 500 sheets)';ans=a*500}
 else if(id==='fortnighthours'){a=1+Math.floor(Math.random()*9);q='How many hours are there in '+a+' fortnights?';ans=a*336}
 else{a=1+Math.floor(Math.random()*19);q='How many thousands are there in '+a+' lakh?';ans=a*100}
 W43SP[id]=ans;w43o('w43'+id+'Q',q);document.getElementById('w43'+id+'I').value='';w43o('w43'+id+'O','')}
function w43sprintCheck(id){var v=parseFloat(document.getElementById('w43'+id+'I').value);if(W43SP[id]===undefined){w43o('w43'+id+'O','Tap New question first.');return}w43o('w43'+id+'O',v===W43SP[id]?'✅ Correct!':'❌ Answer was '+W43SP[id]+'. Try a new question.')}
function w43pick(id){var m=id==='multiplesixteen'?16:18;var good=m*(2+Math.floor(Math.random()*11));var opts=[good];while(opts.length<4){var x=good+[-2,-1,1,2,3][Math.floor(Math.random()*5)];if(x>0&&opts.indexOf(x)<0&&x%m!==0)opts.push(x)}opts.sort(function(){return Math.random()-0.5});var b=document.getElementById('w43'+id+'B');b.innerHTML='';opts.forEach(function(o){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=o;btn.onclick=function(){w43o('w43'+id+'O',o===good?'✅ Correct!':'❌ '+good+' was the multiple of '+m+'.')};b.appendChild(btn)});w43o('w43'+id+'O','Pick one.')}
</script>`;

/* ---- Wave 153: Communities +10 pages = 150 (Indian folk art & craft) ---- */
const NEW_COMMUNITIES=[
['warli-art','Warli Art','🌾','Warli art','Warli tribal painting, stick figures and harvest scenes.','Tarpa dance circles, rice-paste lines and wall painting basics.'],
['madhubani-art','Madhubani Art','🐟','Madhubani art','Madhubani painting from Mithila, fish, peacocks and borders.','Natural colours, bharni and kachni styles, border patterns.'],
['gond-art','Gond Art','🦚','Gond art','Gond tribal art, dotted trees, deer and peacocks.','Dot work technique, nature themes and colour choices.'],
['phad-painting','Phad Painting','📜','Phad painting','Phad scroll painting from Rajasthan and epic storytelling.','Pabuji and Devnarayan scrolls, natural pigments, composition.'],
['kalamkari','Kalamkari','🖊️','Kalamkari','Kalamkari pen work, temple hangings and natural dyes.','Bamboo kalam, mordant basics and motif drawing.'],
['pattachitra','Pattachitra','🪔','Pattachitra','Pattachitra cloth painting from Odisha and West Bengal.','Jagannath themes, fine borders and pigment preparation.'],
['miniature-painting','Miniature Painting','🖼️','Miniature painting','Indian miniature painting, fine brushes and court scenes.','Single-hair brush control, wasli paper and gold detailing.'],
['block-printing','Block Printing','🧱','Block printing','Hand block printing on cloth, wooden blocks and dyes.','Bagru and Sanganer styles, block carving and repeat patterns.'],
['bandhani','Bandhani','🔴','Bandhani','Bandhani tie and dye, tiny knots and festive dupattas.','Knotting technique, dye order and pattern planning.'],
['chikankari','Chikankari','🤍','Chikankari','Chikankari white embroidery from Lucknow on soft cloth.','Shadow work, murri and phanda stitches, thread choices.']
];

/* ---- Wave 154: Stories +2 = 20 adventures ---- */
const STORIES_DATA={
nightchaistall:{title:'☕ The Night Chai Stall',nodes:{
start:{t:'At 2 a.m. the highway is empty except for Ramesh and his chai stall, one bulb glowing. A truck slows down, then a young woman steps off a night bus, hugging her bag.',c:[['Serve the truck driver first','driver'],['Ask the woman if she is alright','woman']]},
driver:{t:'The driver, Balwant, wraps both hands around the glass. “Forty years on this road,” he says. “Your father made chai at this same spot.”',c:[['Ask about his father','father'],['Offer him a bun maska','bun']]},
woman:{t:'“My bus broke down two kilometres back,” she says. “I am Meera, going home for my sister’s wedding.” She looks at the dark road, worried.',c:[['Make her a strong adrak chai','adrak'],['Offer to call the bus depot','depot']]},
father:{t:'Balwant smiles. “He never let a tired driver leave without chai. Said sleepy drivers and hot chai cannot both win.” Ramesh refills his glass free.',c:[['Note the story in the stall diary','diary'],['Ask where he is headed','headed']]},
bun:{t:'Balwant eats slowly, watching the stars fade. “Keep the stall open at night, beta. Roads need lamps like this.”',c:[['Promise to keep the bulb burning','end1'],['Ask for his route stories','headed']]},
adrak:{t:'The ginger chai steadies her hands. Meera shows a photo of her sister’s mehndi. “I am the one who must tie the kangna,” she laughs, half crying.',c:[['Flag down the next truck for her','truck'],['Wait with her till dawn bus','dawn']]},
depot:{t:'The depot phone rings and rings. Ramesh hangs up and puts the kettle on instead. “Chai first. Buses always come eventually.”',c:[['Make adrak chai','adrak'],['Share the stall bench','bench']]},
diary:{t:'In the diary, under hundreds of names, Ramesh writes: Balwant, forty years, knew Baba. The page smells of cardamom.',c:[['Close the diary gently','end2']]},
headed:{t:'“Amritsar by sunrise,” Balwant says, standing. He leaves double the money. “For the next tired one who has nothing.”',c:[['Keep it in the kindness tin','tin'],['Refuse politely','refuse']]},
truck:{t:'A vegetable truck stops. The driver’s wife rides in front, and Meera climbs up beside her, waving the empty glass like a trophy.',c:[['Wave until the lights vanish','end3']]},
dawn:{t:'They talk till the sky turns the colour of weak chai. The dawn bus arrives, and Meera presses a wedding sweet box into his hands.',c:[['Accept with both hands','end3']]},
bench:{t:'On the bench, Meera teaches him a wedding song, very quietly, so as not to wake the highway dogs. One dog joins in anyway.',c:[['Sing the second line','dawn']]},
tin:{t:'The kindness tin rattles with old coins and new hope. Ramesh chalks on the board: Night chai — pay if you can.',c:[['Watch the sun rise','end1']]},
refuse:{t:'Balwant shakes his head. “Then give the next driver free chai and tell him Balwant sent it.” The truck rolls into the dark.',c:[['Write it on the board','tin']]},
end1:{t:'Some stalls sell chai. The best ones sell a reason to stop, rest, and reach home safe. THE END 🌟',c:[['Read again','start']]},
end2:{t:'The diary grows by one name a night, and the road grows a little less lonely. THE END 🌟',c:[['Read again','start']]},
end3:{t:'By sunrise the stall is quiet again — but somewhere a sister’s wedding has its kangna tied on time. THE END 🌟',c:[['Read again','start']]}
}},
paperlanternriver:{title:'🏮 The Paper Lantern River',nodes:{
start:{t:'On the last evening of the fair, old boatman Harilal finds a paper lantern floating against his boat, a folded note inside. His granddaughter Chinki leans over the side.',c:[['Open the note together','note'],['Lift the lantern gently first','lift']]},
note:{t:'The note says: “For whoever finds this — I wished for courage. Please float it further.” No name, only a drawn star.',c:[['Float it further tonight','float'],['Add your own wish below','addwish']]},
lift:{t:'The lantern is dry inside, its candle still warm. Someone launched it only minutes ago, upstream where the fair lights twinkle.',c:[['Row upstream to look','upstream'],['Read the note inside','note']]},
float:{t:'Chinki lights the candle again and sets the lantern free. It joins a slow river of other lights, each carrying somebody’s hope.',c:[['Follow it in the boat','follow'],['Watch from the bank','bank']]},
addwish:{t:'Chinki writes under the star: “Courage shared is courage doubled. — C.” Harilal adds a shaky second star.',c:[['Float it further','float'],['Keep it till tomorrow','keep']]},
upstream:{t:'Upstream, a boy stands alone on the steps, watching the water. “It was mine,” he admits. “I wished, then got scared it would sink.”',c:[['Invite him into the boat','invite'],['Show him the lantern is safe','show']]},
follow:{t:'They row behind the lantern as it bobs past sleeping boats and moonlit reeds. Chinki counts eleven other lanterns, then stops counting and just watches.',c:[['Sing the river song','song'],['Row quietly','quiet']]},
bank:{t:'From the bank, the lantern becomes one star among many. Chinki whispers her own wish so quietly even the river must lean in.',c:[['Walk home under the fair lights','end1']]},
keep:{t:'They keep the lantern on the boat’s prow overnight, a small moon of their own. In the morning they will launch it with the sunrise.',c:[['Sleep to the river sounds','end2']]},
invite:{t:'The boy, Dev, climbs in carefully. Together the three of them relaunch the lantern from mid-river, where the current is kind.',c:[['Cheer as it sails','cheer'],['Ask Dev about his wish','askwish']]},
show:{t:'Dev touches the dry paper and laughs with relief. “It floated! Maybe wishes do.”',c:[['Invite him into the boat','invite']]},
song:{t:'Harilal sings the old river song, Chinki hums, and somewhere another boat answers with a verse. The lanterns seem to sway in time.',c:[['Let the lantern go ahead','end3']]},
quiet:{t:'No words, only oars and water. The lantern rounds the bend and is gone, but neither of them feels it is lost.',c:[['Row home slowly','end3']]},
cheer:{t:'Dev cheers so loudly that a heron takes off, offended. The lantern sails on, brave as a tiny ship.',c:[['Row Dev back to the steps','end1']]},
askwish:{t:'“To speak on stage at school,” Dev says. Chinki nods seriously. “Then practise on us. We are a very kind audience.”',c:[['Listen to his speech','speech']]},
speech:{t:'On the rocking boat, Dev gives his speech to the river, the stars, and two kind listeners. He only stumbles once, and nobody minds.',c:[['Applaud loudly','end2']]},
end1:{t:'The fair lights fade, but one small lantern is still travelling, carrying courage further than anyone planned. THE END 🌟',c:[['Read again','start']]},
end2:{t:'Courage, it turns out, floats best when more than one pair of hands launches it. THE END 🌟',c:[['Read again','start']]},
end3:{t:'Rivers keep what we give them and carry it gently onward — wishes included. THE END 🌟',c:[['Read again','start']]}
}}
};
const STORIES=CSS+`<div class="card"><h2>🆕 2 new interactive stories — 20 adventures</h2><p>Original ZEProX choose-your-own-adventures. Your choices steer the ending; replay for different endings.</p><div class="u-grid">`+
Object.keys(STORIES_DATA).map(function(k){return card('w43story-'+k,'📖',STORIES_DATA[k].title.replace(/^\S+\s/,''),'<p id="w43story-'+k+'T"></p><div id="w43story-'+k+'B"></div>')}).join('')+
`</div></div><script>var W43ST=${JSON.stringify(STORIES_DATA)};
Object.keys(W43ST).forEach(function(k){function show(node){var n=W43ST[k].nodes[node];document.getElementById('w43story-'+k+'T').textContent=n.t;var b=document.getElementById('w43story-'+k+'B');b.innerHTML='';n.c.forEach(function(c){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=c[0];btn.onclick=function(){show(c[1])};b.appendChild(btn)})}show('start')});
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('820 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 820 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 820 free everyday tools';
    t.desc='820 free on-device tools with instant search filter: tea stall cups per day earning, milk, tea leaves and sugar needed, kullad cost, ginger chai cost, gas cylinder days, bun maska profit, lemon juice and coconut water stall earning. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('510 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 510 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 510 free playable games';
    g.desc='510 free browser games with instant search filter: multiply by twenty, divide by twelve, add and subtract seven hundred ninety nine, millennia to years, ream to sheets, fortnights to hours, lakh to thousands, multiple of sixteen and eighteen picks. No download, no login, no gambling.';
  }
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('150 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 150 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' community →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 150 free interest communities: cricket, gaming, music, anime, Warli, Madhubani, Gond, Phad, Kalamkari, Pattachitra, miniature painting, block printing, Bandhani and Chikankari. Anonymous rooms, no login. Adults 18+.';
  }
  const st=SEO_PAGES['/stories/'];
  if(st&&!(st.extra||'').includes('20 adventures')){
    st.extra=(st.extra||'')+STORIES;
    st.desc='Free original interactive stories where you choose the ending — 20 adventures including The Night Chai Stall and The Paper Lantern River — plus prompts, riddles and clean jokes. No login.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/500 games/g,'510 games').replace(/800 on-device tools/g,'820 on-device tools').replace(/800 everyday tools/g,'820 everyday tools').replace(/800 free tools/g,'820 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'510 games').replace(/\d+ free tools/g,'820 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w43'))s.extra=(s.extra||'')+`<script>/*zx-search-w43*/try{IDX.push({t:'Tools — 820 free tools',u:'/tools/'},{t:'Games — 510 playable games',u:'/games/'},{t:'Communities — 150 interest communities',u:'/communities/'},{t:'Stories — 20 interactive adventures',u:'/stories/'},{t:'Tea stall cups per day earning calculator',u:'/tools/#w43chaicups'},{t:'Coconut water stall daily earning calculator',u:'/tools/#w43coconutwater'},{t:'Multiply by twenty sprint game',u:'/games/#w43gtimestwenty'},{t:'Multiple of eighteen pick game',u:'/games/#w43gmultipleeighteen'},{t:'Warli art community',u:'/communities/warli-art/'},{t:'Madhubani art community',u:'/communities/madhubani-art/'},{t:'The Night Chai Stall story',u:'/stories/'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
