'use strict';
/* Infinity 2.0 Waves 127-130 (STAGING): Tools+20 (=700), Games+10 interactive (=450),
   Communities+10 pages (=120), Stories+2 (=16). On-device, estimates labelled,
   points only, no gambling, honest zero-crowd community copy. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 127: Tools +20 = 700 (tailoring / boutique cost, titles unique) ---- */
const TOOL_SPECS=[
['blousestitch','👚','Blouse Stitching Cost Estimate',[['Stitching charge ₹',450],['Lining and material ₹',180],['Buttons and hooks ₹',40]],"return 'Total blouse cost ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' at your rates.'"],
['suitstitch','👗','Suit Stitching Total Cost',[['Cloth cost ₹',1400],['Stitching charge ₹',800],['Dupatta finishing ₹',150]],"return 'Complete suit ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' (estimate).'"],
['kurtacloth','🧵','Cloth Needed For A Kurta',[['Kurta length in inches',42],['Sleeve length in inches',18],['Cloth width in inches',44]],"return 'Buy about '+((v[0]+v[1]+12)/36).toFixed(2)+' metres of '+v[2]+'-inch wide cloth (allow extra for shrinkage).'"],
['shirtcloth','👕','Cloth Needed For A Shirt',[['Shirt length in inches',30],['Sleeve length in inches',24]],"return 'Buy about '+((v[0]*2+v[1]+10)/36).toFixed(2)+' metres for a full-sleeve shirt (estimate).'"],
['trousercloth','👖','Cloth Needed For Trousers',[['Trouser length in inches',40],['Waist in inches',34]],"return 'Buy about '+((v[0]*2+8)/36).toFixed(2)+' metres for waist '+v[1]+' inches (estimate).'"],
['alteration','✂️','Alteration Cost For Garments',[['Charge per garment ₹',120],['Number of garments',6]],"return 'Alteration total ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+'.'"],
['tailorday','🪡','Tailor Daily Earning Estimate',[['Garments stitched per day',5],['Average charge per garment ₹',500],['Material cost per day ₹',300]],"return 'Estimated daily earning ≈ ₹'+Math.round(v[0]*v[1]-v[2]).toLocaleString('en-IN')+' after material (estimate only).'"],
['machinepayback','🧶','Sewing Machine Payback Days',[['Machine price ₹',9500],['Saving or earning per day ₹',250]],"return 'Machine pays back in about '+Math.ceil(v[0]/Math.max(1,v[1]))+' working days at your estimate.'"],
['threadcost','🧵','Thread And Button Cost Per Garment',[['Thread reels used',2],['Price per reel ₹',25],['Buttons and hooks ₹',35]],"return 'Small materials ≈ ₹'+Math.round(v[0]*v[1]+v[2])+' per garment.'"],
['fallpico','🥻','Saree Fall Pico Total Cost',[['Fall stitching ₹',120],['Pico charge ₹',80],['Ironing ₹',60]],"return 'Saree finishing total ≈ ₹'+Math.round(v[0]+v[1]+v[2])+'.'"],
['lehengastitch','💃','Lehenga Stitching Cost Estimate',[['Skirt stitching ₹',1200],['Blouse stitching ₹',600],['Cancan and lining ₹',700]],"return 'Lehenga stitching ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' plus cloth (estimate).'"],
['schooluniform','🎒','School Uniform Set Cost',[['Shirt cloth and stitching ₹',650],['Pant cloth and stitching ₹',750],['Sets needed',2]],"return 'Uniform sets ≈ ₹'+Math.round((v[0]+v[1])*v[2]).toLocaleString('en-IN')+' in total.'"],
['boutiquerent','🏬','Boutique Rent Per Day',[['Monthly boutique rent ₹',15000],['Open days per month',26]],"return 'Rent ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per open day (estimate).'"],
['orderqueue','📋','Tailoring Order Waiting Days',[['Orders already in queue',18],['Orders finished per day',4]],"return 'A new order waits about '+Math.ceil(v[0]/Math.max(1,v[1]))+' working days.'"],
['clothwastage','📐','Cloth Wastage Percentage',[['Cloth bought in metres',3],['Cloth actually used in metres',2.6]],"return 'Wastage ≈ '+Math.max(0,(v[0]-v[1])/Math.max(0.01,v[0])*100).toFixed(1)+'% of the cloth.'"],
['embroidery','🌸','Embroidery Cost By Design Size',[['Design area in square inches',40],['Rate per square inch ₹',6]],"return 'Embroidery ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' at your rate (estimate).'"],
['zipbutton','🔘','Zip And Button Replacement Cost',[['Zip price ₹',60],['Tailor charge ₹',100],['Garments',3]],"return 'Total replacement cost ≈ ₹'+Math.round((v[0]+v[1])*v[2]).toLocaleString('en-IN')+'.'"],
['dryclean','🧺','Dry Cleaning Monthly Cost',[['Charge per garment ₹',180],['Garments per month',8]],"return 'Dry cleaning ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' per month.'"],
['fabricperwear','👘','Fabric Cost Per Wear',[['Total garment cost ₹',2400],['Expected number of wears',30]],"return 'Cost per wear ≈ ₹'+(v[0]/Math.max(1,v[1])).toFixed(2)+'. Wearing it more lowers this.'"],
['festiveorder','🎉','Festive Season Tailoring Income',[['Festive orders',60],['Average charge per order ₹',700],['Helper and material cost ₹',9000]],"return 'Estimated festive income ≈ ₹'+Math.round(v[0]*v[1]-v[2]).toLocaleString('en-IN')+' after costs (estimate only).'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 700 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w37'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w37'+s[0]+i,f[0],f[1])}).join('')+btn("w37tool('"+s[0]+"')")+out('w37'+s[0]+'O'));
}).join('')+`</div><script>var W37T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w37tool(id){var s=W37T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w37'+id+i).value)||0);try{document.getElementById('w37'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w37'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 128: Games +10 interactive = 450 ---- */
const SPRINTS=[
['timesfourteen','✖️','Multiply By Fourteen Sprint','Multiply by 14.'],
['dividesix','➗','Divide By Six Sprint','Divide by 6.'],
['add199','➕','Add One Hundred Ninety Nine Sprint','Add 199.'],
['sub199','➖','Subtract One Hundred Ninety Nine Sprint','Subtract 199.'],
['weekstohours','🗓️','Weeks To Hours Sprint','How many hours?'],
['daystominutes','⏰','Days To Minutes Sprint','How many minutes?'],
['metrestomm','📏','Metres To Millimetres Sprint','How many millimetres?'],
['quintaltokg','⚖️','Quintals To Kilograms Sprint','How many kilograms?']
];
const PICKS=[
['compositepick','🔢','Composite Number Pick','Which one is composite?'],
['multiplefour','4️⃣','Multiple Of Four Pick','Which one is a multiple of 4?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 450 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w37g'+g[0],g[1],g[2],`<p id="w37${g[0]}Q">${g[3]}</p><input id="w37${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w37sprintNew('"+g[0]+"')",'▶ New question')+btn("w37sprintCheck('"+g[0]+"')",'Check')+out('w37'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w37g'+g[0],g[1],g[2],`<p id="w37${g[0]}Q">${g[3]}</p><div id="w37${g[0]}B"></div>`+btn("w37pick('"+g[0]+"')",'▶ Start')+out('w37'+g[0]+'O'))}).join('')+
`</div><script>
function w37o(id,t){document.getElementById(id).textContent=t}
var W37SP={};
function w37sprintNew(id){var a,q,ans;
 if(id==='timesfourteen'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 14?';ans=a*14}
 else if(id==='dividesix'){a=(11+Math.floor(Math.random()*89))*6;q='What is '+a+' ÷ 6?';ans=a/6}
 else if(id==='add199'){a=201+Math.floor(Math.random()*799);q='What is '+a+' + 199?';ans=a+199}
 else if(id==='sub199'){a=400+Math.floor(Math.random()*600);q='What is '+a+' − 199?';ans=a-199}
 else if(id==='weekstohours'){a=1+Math.floor(Math.random()*12);q='How many hours are there in '+a+' weeks?';ans=a*168}
 else if(id==='daystominutes'){a=1+Math.floor(Math.random()*14);q='How many minutes are there in '+a+' days?';ans=a*1440}
 else if(id==='metrestomm'){a=2+Math.floor(Math.random()*48);q='How many millimetres are there in '+a+' metres?';ans=a*1000}
 else{a=2+Math.floor(Math.random()*38);q='How many kilograms are there in '+a+' quintals?';ans=a*100}
 W37SP[id]=ans;w37o('w37'+id+'Q',q);document.getElementById('w37'+id+'I').value='';w37o('w37'+id+'O','')}
function w37sprintCheck(id){if(W37SP[id]===undefined){w37o('w37'+id+'O','Press New question first.');return}var v=parseFloat(document.getElementById('w37'+id+'I').value);w37o('w37'+id+'O',v===W37SP[id]?'🎉 Correct — '+W37SP[id]+'!':'❌ It is '+W37SP[id]+'.')}
var W37PS={};
function w37pick(id){var ans,opts,q;
 if(id==='compositepick'){var comp=[4,6,8,9,10,12,14,15,16,18,20,21,22,24,25,26,27,28,30,32,33,34,35,36,38,39,40,42,44,45,46,48,49,50];var primes=[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47];ans=String(comp[Math.floor(Math.random()*comp.length)]);q='Which of these numbers is composite (not prime)?';opts=[ans];while(opts.length<4){var c=String(primes[Math.floor(Math.random()*primes.length)]);if(opts.indexOf(c)<0)opts.push(c)}}
 else{ans=String((6+Math.floor(Math.random()*44))*4);q='Which of these numbers is a multiple of 4?';opts=[ans];while(opts.length<4){var d=String(9+Math.floor(Math.random()*191));if(+d%4!==0&&opts.indexOf(d)<0)opts.push(d)}}
 opts.sort(function(){return Math.random()-0.5});W37PS[id]=ans;w37o('w37'+id+'Q',q);w37o('w37'+id+'O','');
 var box=document.getElementById('w37'+id+'B');box.innerHTML='';
 opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){w37o('w37'+id+'O',o===W37PS[id]?'🎉 Correct!':'❌ Answer: '+W37PS[id])};box.appendChild(b)})}
</script>`;

/* ---- Wave 129: Communities +10 pages = 120 ---- */
const NEW_COMMUNITIES=[
['violin','Violin','🎻','Violin','Bowing, vibrato and favourite violin pieces.','Posture basics, first scales, practice routines and instrument care.'],
['bansuri-flute','Bansuri Flute','🪈','Bansuri Flute','Bamboo flute breath, fingering and ragas.','Choosing a bansuri, embouchure practice and simple melodies.'],
['tabla-rhythm','Tabla Rhythm','🥁','Tabla Rhythm','Bols, taals and rhythm practice for tabla lovers.','Keherwa and teentaal basics, hand technique and practice partners.'],
['sewing-tailoring','Sewing And Tailoring','🧵','Sewing And Tailoring','Stitching, patterns and garment-making at home.','Machine basics, measurements, fabric choices and project help.'],
['quilting','Quilting','🛏️','Quilting','Patchwork quilts, blocks and cosy handmade blankets.','Block patterns, fabric pairing, batting and finishing edges.'],
['weaving-loom','Weaving Loom','🧶','Weaving Loom','Handloom weaving, warp and weft, woven cloth and mats.','Loom types, warping basics and beginner weave patterns.'],
['leather-craft','Leather Craft','👜','Leather Craft','Wallets, belts and bags made by hand from leather.','Tools, stitching, edge finishing and sourcing responsibly. No animal trading.'],
['glass-painting','Glass Painting','🖼️','Glass Painting','Painting on glass bottles, jars and window panes.','Outliners, glass colours, curing and upcycling old bottles.'],
['sand-art','Sand Art','🏖️','Sand Art','Coloured sand pictures, bottles and rangoli-style designs.','Layering bottles, stencils and keeping designs from shifting.'],
['puppetry','Puppetry','🎭','Puppetry','Hand puppets, shadow puppets and small stage shows.','Making puppets from socks and paper, voices and short scripts.']
];

/* ---- Wave 130: Stories +2 = 16 adventures ---- */
const STORIES_DATA={
rainrooftop:{title:'🌧️ The Rainy Rooftop Garden',nodes:{
start:{t:'Meera climbs to the rooftop with a steel mug of chai. The first monsoon rain has just stopped, and her tomato seedlings are bent flat by the downpour. A sparrow shakes water off its wings nearby.',c:[['Lift the seedlings gently','lift'],['Check the rain barrel first','barrel']]},
lift:{t:'She ties each seedling to a bamboo stick with soft thread. One stem is snapped clean. She presses the broken piece into wet soil, hoping it roots.',c:[['Water the rest lightly','water'],['Call her grandfather for advice','call']]},
barrel:{t:'The rain barrel is brimming. A paper boat from the neighbour boy floats on top, carrying a tiny flag that says CAPTAIN. Meera laughs and fishes it out.',c:[['Return the boat downstairs','return'],['Save the water for tomorrow','save']]},
water:{t:'As she waters, the sparrow hops closer, watching for worms in the soft soil. The sun breaks through and every leaf shines.',c:[['Sit and finish the chai','end1'],['Plant marigold seeds too','marigold']]},
call:{t:'Grandfather says, “Broken stems root fastest in monsoon. Give it shade for two days.” He also asks if the mangoes downstairs are ripe yet.',c:[['Shade the broken stem','shade'],['Check the mangoes','mango']]},
return:{t:'The neighbour boy, Captain Aarav, salutes when she returns his boat. He trades her a fistful of mint seeds from his balcony pot.',c:[['Plant the mint seeds','mint'],['Invite him to see the garden','invite']]},
save:{t:'She covers the barrel with a mesh so mosquitoes cannot breed, and labels it with chalk: RAIN BANK — 40 LITRES.',c:[['Water the seedlings from it','water'],['Rest with the chai','end2']]},
marigold:{t:'Marigold seeds go in along the edge. In a month they will guard the tomatoes from pests and glow orange after every rain.',c:[['Watch the sunset','end1']]},
shade:{t:'She props an old umbrella over the broken stem. By evening, tiny white roots already show at the cut.',c:[['Tell grandfather the news','end3']]},
mango:{t:'Two mangoes are golden and soft. She carries them up like treasure and shares one with the sparrow, who only wants the peel.',c:[['Eat slowly, watching clouds','end2']]},
mint:{t:'Mint seeds are dust-small. She sprinkles them on a wide pot and covers them with a wet cloth, the way her mother taught her.',c:[['Label the pot','end3']]},
invite:{t:'Captain Aarav inspects the garden and declares the tomato row his fleet. He promises to water it whenever Meera travels.',c:[['Shake hands on the deal','end1']]},
end1:{t:'The rooftop smells of wet earth and chai. Small gardens, Meera thinks, are just patience you can eat. THE END 🌟',c:[['Read again','start']]},
end2:{t:'Below, the city steams in the evening light. Above it, one small garden holds the rain a little longer. THE END 🌟',c:[['Read again','start']]},
end3:{t:'A week later the broken stem stands on its own roots. Monsoon breaks things, and monsoon mends them too. THE END 🌟',c:[['Read again','start']]}
}},
nightmarket:{title:'🏮 The Night Market Lantern',nodes:{
start:{t:'Kabir sells paper lanterns at the night market with his aunt. Tonight the wind keeps snuffing the sample lantern, and a little girl in a yellow frock is watching, hoping it lights.',c:[['Shield the flame with a glass jar','jar'],['Move the stall behind the tea cart','move']]},
jar:{t:'Inside the jar, the flame steadies and the red paper glows like a small sun. The girl claps. Three customers stop to look.',c:[['Light two more lanterns','more'],['Ask the girl to pick a colour','pick']]},
move:{t:'Behind the tea cart the wind dies. Steam from the kettle curls around the lanterns, making them look like floating moons.',c:[['Hang lanterns on a string','string'],['Offer the girl a free small lantern','gift']]},
more:{t:'Soon five lanterns glow in a row. A photographer asks permission and takes a picture for the market notice board.',c:[['Help aunt count the day sales','count'],['Wave at the camera','wave']]},
pick:{t:'She picks the blue one, “like the sky before stars”. Her father pays, and she carries it away with both hands, very carefully.',c:[['Watch her go','end1'],['Light a blue one for the stall','more']]},
string:{t:'Kabir strings eight lanterns between two poles. The whole corner of the market turns warm and gold, and the tea seller sends over two free cups.',c:[['Drink tea with aunt','tea'],['Sell lanterns to the crowd','crowd']]},
gift:{t:'Aunt nods approval. The girl promises to hang it by her window “so the moon is not lonely”.',c:[['Wave goodbye','end2'],['Hang more lanterns','string']]},
count:{t:'Sales are the best this month. Aunt puts aside money for Kabir school books and a new pair of shoes.',c:[['Thank aunt','end3']]},
wave:{t:'The photo goes up on the notice board the next day: Kabir grinning under a sky of paper moons.',c:[['Show aunt the photo','end3']]},
tea:{t:'The tea is strong with ginger. Aunt says every market night teaches one new thing; tonight it was glass jars and patience.',c:[['Pack up slowly','end1']]},
crowd:{t:'By closing time only two lanterns remain. Kabir gives one to the tea seller and keeps one for home.',c:[['Walk home under its light','end2']]},
end1:{t:'Some nights, a small flame in a glass jar is enough to light a whole corner of the world. THE END 🌟',c:[['Read again','start']]},
end2:{t:'The lantern swings gently as he walks. Somewhere, a window glows blue, keeping the moon company. THE END 🌟',c:[['Read again','start']]},
end3:{t:'Books, shoes, and a stall that glows — not bad for one windy night at the market. THE END 🌟',c:[['Read again','start']]}
}}
};
const STORIES=CSS+`<div class="card"><h2>🆕 2 new interactive stories — 16 adventures</h2><p>Original ZEProX choose-your-own-adventures. Your choices steer the ending; replay for different endings.</p><div class="u-grid">`+
Object.keys(STORIES_DATA).map(function(k){return card('w37story-'+k,'📖',STORIES_DATA[k].title.replace(/^\S+\s/,''),'<p id="w37story-'+k+'T"></p><div id="w37story-'+k+'B"></div>')}).join('')+
`</div></div><script>var W37ST=${JSON.stringify(STORIES_DATA)};
Object.keys(W37ST).forEach(function(k){function show(node){var n=W37ST[k].nodes[node];document.getElementById('w37story-'+k+'T').textContent=n.t;var b=document.getElementById('w37story-'+k+'B');b.innerHTML='';n.c.forEach(function(c){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=c[0];btn.onclick=function(){show(c[1])};b.appendChild(btn)})}show('start')});
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('700 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 700 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 700 free everyday tools';
    t.desc='700 free on-device tools with instant search filter: blouse and suit stitching cost, cloth needed for kurta, shirt and trousers, alteration cost, tailor daily earning, sewing machine payback, saree fall pico and lehenga stitching. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('450 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 450 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 450 free playable games';
    g.desc='450 free browser games with instant search filter: multiply by fourteen, divide by six, add and subtract one hundred ninety nine, weeks to hours, days to minutes, metres to millimetres, quintals to kilograms, composite and multiple of four picks. No download, no login, no gambling.';
  }
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('120 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 120 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' community →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 120 free interest communities: cricket, gaming, music, anime, violin, bansuri flute, tabla, sewing and tailoring, quilting, weaving, leather craft, glass painting, sand art and puppetry. Anonymous rooms, no login. Adults 18+.';
  }
  const st=SEO_PAGES['/stories/'];
  if(st&&!(st.extra||'').includes('16 adventures')){
    st.extra=(st.extra||'')+STORIES;
    st.desc='Free original interactive stories where you choose the ending — 16 adventures including The Rainy Rooftop Garden and The Night Market Lantern — plus prompts, riddles and clean jokes. No login.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/440 games/g,'450 games').replace(/680 on-device tools/g,'700 on-device tools').replace(/680 everyday tools/g,'700 everyday tools').replace(/680 free tools/g,'700 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'450 games').replace(/\d+ free tools/g,'700 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w37'))s.extra=(s.extra||'')+`<script>/*zx-search-w37*/try{IDX.push({t:'Tools — 700 free tools',u:'/tools/'},{t:'Games — 450 playable games',u:'/games/'},{t:'Communities — 120 interest communities',u:'/communities/'},{t:'Stories — 16 interactive adventures',u:'/stories/'},{t:'Blouse stitching cost calculator',u:'/tools/#w37blousestitch'},{t:'Cloth needed for kurta calculator',u:'/tools/#w37kurtacloth'},{t:'Tailor daily earning calculator',u:'/tools/#w37tailorday'},{t:'Multiply by fourteen sprint game',u:'/games/#w37gtimesfourteen'},{t:'Composite number pick game',u:'/games/#w37gcompositepick'},{t:'Violin community',u:'/communities/violin/'},{t:'Sewing and tailoring community',u:'/communities/sewing-tailoring/'},{t:'The Rainy Rooftop Garden story',u:'/stories/#w37story-rainrooftop'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
