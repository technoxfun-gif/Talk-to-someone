'use strict';
/* Infinity 2.0 Waves 139-142 (STAGING): Tools+20 (=760), Games+10 interactive (=480),
   Learn+10 activities, Stories+2 (=18 adventures). On-device, estimates labelled,
   points only, no gambling. Production untouched. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B'),o=document.getElementById('${prefix}'+g[0]+'O');if(i>=g[3].length){q.textContent='🏁 Score '+score+'/'+g[3].length;b.innerHTML='<button class="u-btn">Play again</button>';b.querySelector('button').onclick=function(){i=0;score=0;show()};o.textContent='';return}var item=g[3][i];q.textContent=(i+1)+'. '+item[0];b.innerHTML=item[1].map(function(c,j){return '<button class="u-btn" data-j="'+j+'">'+c+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var ok=+btn.dataset.j===item[2];if(ok)score++;o.textContent=ok?'✅ Correct!':'❌ Answer: '+item[1][item[2]];i++;setTimeout(show,650)}})}show()})})();</script>`}

/* ---- Wave 139: Tools +20 = 760 (photo studio / printing cost) ---- */
const TOOL_SPECS=[
['passportphoto','🪪','Passport Photo Studio Total Cost',[['Photo session charge ₹',150],['Extra print sets',2],['Charge per extra set ₹',60]],"return 'Passport photos ≈ ₹'+Math.round(v[0]+v[1]*v[2]).toLocaleString('en-IN')+' in total (estimate).'"],
['weddingshoot','💒','Wedding Photography Package Cost',[['Photographer charge ₹',25000],['Album cost ₹',12000],['Video editing ₹',8000]],"return 'Wedding package ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' at your rates (estimate).'"],
['photoprint','🖼️','Photo Print Order Cost',[['Prints needed',40],['Charge per print ₹',18],['Delivery charge ₹',60]],"return 'Photo prints ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' including delivery.'"],
['framecost','🖼️','Photo Frame Making Cost',[['Frame size in inches (long side)',18],['Charge per inch ₹',45],['Glass and backing ₹',250]],"return 'Framing ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' (estimate).'"],
['studiorent','🏬','Photo Studio Rent Per Day',[['Monthly studio rent ₹',22000],['Open days per month',26]],"return 'Rent ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per open day.'"],
['studioday','📸','Photo Studio Daily Earning',[['Customers per day',35],['Average bill ₹',320],['Daily material cost ₹',2400]],"return 'Estimated daily earning ≈ ₹'+Math.round(v[0]*v[1]-v[2]).toLocaleString('en-IN')+' before rent and staff (estimate only).'"],
['camerarental','📷','Camera Rental Cost For A Shoot',[['Rental per day ₹',1800],['Shoot days',3],['Lens rental per day ₹',700]],"return 'Camera and lens rental ≈ ₹'+Math.round((v[0]+v[2])*v[1]).toLocaleString('en-IN')+' for the shoot.'"],
['albumcost','📖','Photo Album Printing Cost',[['Pages in album',40],['Printing cost per page ₹',55],['Cover cost ₹',900]],"return 'Album ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' (estimate).'"],
['photocopybulk','🖨️','Bulk Photocopy Order Cost',[['Pages to copy',800],['Charge per page ₹',2],['Binding sets',4],['Binding charge per set ₹',80]],"return 'Bulk photocopy ≈ ₹'+Math.round(v[0]*v[1]+v[2]*v[3]).toLocaleString('en-IN')+' including binding.'"],
['lamination','✨','Document Lamination Cost',[['Documents to laminate',25],['Charge per document ₹',40]],"return 'Lamination ≈ ₹'+Math.round(v[0]*v[1]).toLocaleString('en-IN')+' in total.'"],
['bannerprint','🎪','Flex Banner Printing Cost',[['Banner width in feet',10],['Banner height in feet',4],['Charge per sq ft ₹',35]],"return 'Banner printing ≈ ₹'+Math.round(v[0]*v[1]*v[2]).toLocaleString('en-IN')+' (estimate).'"],
['visitingcard','💳','Visiting Card Printing Cost',[['Cards needed',500],['Charge per 100 cards ₹',180],['Design charge ₹',300]],"return 'Visiting cards ≈ ₹'+Math.round(v[0]/100*v[1]+v[2]).toLocaleString('en-IN')+' including design.'"],
['mugprint','☕','Photo Mug Printing Cost',[['Mugs needed',12],['Blank mug cost ₹',140],['Printing charge per mug ₹',90]],"return 'Photo mugs ≈ ₹'+Math.round(v[0]*(v[1]+v[2])).toLocaleString('en-IN')+' in total.'"],
['tshirtprint','👕','Custom T Shirt Printing Cost',[['T shirts needed',30],['Blank t shirt ₹',220],['Print charge per piece ₹',110]],"return 'Custom t-shirts ≈ ₹'+Math.round(v[0]*(v[1]+v[2])).toLocaleString('en-IN')+' (estimate).'"],
['prewedding','💑','Pre Wedding Shoot Cost',[['Photographer charge ₹',15000],['Location fee ₹',5000],['Outfit and makeup ₹',7000]],"return 'Pre-wedding shoot ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' at your rates.'"],
['babyshoot','👶','Baby Photo Shoot Package Cost',[['Shoot charge ₹',6000],['Props and outfits ₹',1500],['Album cost ₹',3500]],"return 'Baby shoot package ≈ ₹'+Math.round(v[0]+v[1]+v[2]).toLocaleString('en-IN')+' (estimate).'"],
['productphoto','🛍️','Product Photography Cost Per Item',[['Shoot day charge ₹',9000],['Products photographed',60]],"return 'Product photography ≈ ₹'+Math.round(v[0]/Math.max(1,v[1])).toLocaleString('en-IN')+' per product.'"],
['dronehire','🚁','Drone Shoot Hire Cost',[['Drone hire per hour ₹',4500],['Hours needed',2],['Operator travel ₹',1000]],"return 'Drone shoot ≈ ₹'+Math.round(v[0]*v[1]+v[2]).toLocaleString('en-IN')+' (only where flying is legally permitted).'"],
['photocourse','🎓','Photography Course Payback',[['Course fee ₹',40000],['Extra earning per month ₹',9000]],"return 'Course fee pays back in about '+Math.ceil(v[0]/Math.max(1,v[1]))+' months at your estimate.'"],
['studioprintday','🧾','Studio Print Jobs Per Day Needed',[['Daily fixed cost ₹',3200],['Average profit per job ₹',160]],"return 'About '+Math.ceil(v[0]/Math.max(1,v[1]))+' print jobs a day cover fixed costs (estimate).'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 760 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w40'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w40'+s[0]+i,f[0],f[1])}).join('')+btn("w40tool('"+s[0]+"')")+out('w40'+s[0]+'O'));
}).join('')+`</div><script>var W40T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w40tool(id){var s=W40T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w40'+id+i).value)||0);try{document.getElementById('w40'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w40'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 140: Games +10 interactive = 480 ---- */
const SPRINTS=[
['timesseventeen','✖️','Multiply By Seventeen Sprint','Multiply by 17.'],
['dividenine','➗','Divide By Nine Sprint','Divide by 9.'],
['add499','➕','Add Four Hundred Ninety Nine Sprint','Add 499.'],
['sub499','➖','Subtract Four Hundred Ninety Nine Sprint','Subtract 499.'],
['yearstoweeks','🗓️','Years To Weeks Sprint','How many weeks?'],
['feetstoinches','📏','Feet To Inches Sprint','How many inches?'],
['litrestomillilitres','🧴','Litres To Millilitres Quick Sprint','How many millilitres?'],
['scorespieces','📦','Score To Pieces Sprint','How many pieces?']
];
const PICKS=[
['multipleeight','8️⃣','Multiple Of Eight Pick','Which one is a multiple of 8?'],
['triangularpick','🔺','Triangular Number Pick','Which one is a triangular number?']
];
const GAMES=CSS+`<h2>🆕 10 interactive games — 480 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+
SPRINTS.map(function(g){return card('w40g'+g[0],g[1],g[2],`<p id="w40${g[0]}Q">${g[3]}</p><input id="w40${g[0]}I" type="number" inputmode="decimal" aria-label="Answer" placeholder="Answer">`+btn("w40sprintNew('"+g[0]+"')",'▶ New question')+btn("w40sprintCheck('"+g[0]+"')",'Check')+out('w40'+g[0]+'O'))}).join('')+
PICKS.map(function(g){return card('w40g'+g[0],g[1],g[2],`<p id="w40${g[0]}Q">${g[3]}</p><div id="w40${g[0]}B"></div>`+btn("w40pick('"+g[0]+"')",'▶ Start')+out('w40'+g[0]+'O'))}).join('')+
`</div><script>
function w40o(id,t){document.getElementById(id).textContent=t}
var W40SP={};
function w40sprintNew(id){var a,q,ans;
 if(id==='timesseventeen'){a=11+Math.floor(Math.random()*89);q='What is '+a+' × 17?';ans=a*17}
 else if(id==='dividenine'){a=(11+Math.floor(Math.random()*89))*9;q='What is '+a+' ÷ 9?';ans=a/9}
 else if(id==='add499'){a=501+Math.floor(Math.random()*499);q='What is '+a+' + 499?';ans=a+499}
 else if(id==='sub499'){a=700+Math.floor(Math.random()*300);q='What is '+a+' − 499?';ans=a-499}
 else if(id==='yearstoweeks'){a=1+Math.floor(Math.random()*9);q='About how many weeks are there in '+a+' years? (1 year ≈ 52 weeks)';ans=a*52}
 else if(id==='feetstoinches'){a=2+Math.floor(Math.random()*11);q='How many inches are there in '+a+' feet? (1 foot = 12 inches)';ans=a*12}
 else if(id==='litrestomillilitres'){a=1+Math.floor(Math.random()*9);q='How many millilitres are there in '+a+' litres?';ans=a*1000}
 else{a=1+Math.floor(Math.random()*15);q='How many pieces are there in '+a+' score? (1 score = 20 pieces)';ans=a*20}
 W40SP[id]=ans;w40o('w40'+id+'Q',q);document.getElementById('w40'+id+'I').value='';w40o('w40'+id+'O','')}
function w40sprintCheck(id){if(W40SP[id]===undefined){w40o('w40'+id+'O','Press New question first.');return}var v=parseFloat(document.getElementById('w40'+id+'I').value);w40o('w40'+id+'O',v===W40SP[id]?'🎉 Correct — '+W40SP[id]+'!':'❌ It is '+W40SP[id]+'.')}
var W40PS={};
function w40pick(id){var ans,opts,q;
 if(id==='multipleeight'){ans=String((8+Math.floor(Math.random()*42))*8);q='Which of these numbers is a multiple of 8?';opts=[ans];while(opts.length<4){var d=String(11+Math.floor(Math.random()*389));if(+d%8!==0&&opts.indexOf(d)<0)opts.push(d)}}
 else{var tr=[10,15,21,28,36,45,55,66,78,91,105,120];ans=String(tr[Math.floor(Math.random()*tr.length)]);q='Which of these numbers is a triangular number?';opts=[ans];while(opts.length<4){var e=String(11+Math.floor(Math.random()*110));var n=Math.floor((Math.sqrt(8*(+e)+1)-1)/2);if(n*(n+1)/2!==+e&&opts.indexOf(e)<0)opts.push(e)}}
 opts.sort(function(){return Math.random()-0.5});W40PS[id]=ans;w40o('w40'+id+'Q',q);w40o('w40'+id+'O','');
 var box=document.getElementById('w40'+id+'B');box.innerHTML='';
 opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){w40o('w40'+id+'O',o===W40PS[id]?'🎉 Correct!':'❌ Answer: '+W40PS[id])};box.appendChild(b)})}
</script>`;

/* ---- Wave 141: Learn +10 activities ---- */
const LEARN_LIST=[
["cashflowindirect","💵","Accountancy: Cash Flow Indirect Method",[["Depreciation is added back because it is…?",["A non-cash expense","Cash received","A liability"],0],["Operating activities relate to…?",["Main business operations","Only loans","Only shares"],0],["Interest paid is usually shown under…?",["Financing activities","Investing only","Nowhere"],0]]],
["ratioanalysispractice","📊","Accountancy: Ratio Analysis Practice",[["Current ratio = current assets ÷ …?",["Current liabilities","Capital","Sales"],0],["Debt-equity ratio shows…?",["Long-term solvency","Daily cash","Stock level"],0],["Gross profit ratio uses…?",["Gross profit and net sales","Only capital","Only debt"],0]]],
["companyaccounts","🏢","Company Accounts Basics Practice",[["Preference shareholders get dividend…?",["Before equity shareholders","After equity only","Never"],0],["Calls in arrears means…?",["Called money not yet paid","Extra money paid","Dividend due"],0],["Securities premium can be used for…?",["Issuing bonus shares","Paying salary","Daily expenses"],0]]],
["statisticsdispersionpractice","📐","Statistics: Dispersion Practice",[["Range = highest value − …?",["Lowest value","Mean","Median"],0],["Standard deviation measures…?",["Spread around the mean","Only total","Only mode"],0],["Quartile deviation uses…?",["Q3 and Q1","Maximum only","Mean only"],0]]],
["nationalincomepractice","🌏","Economics: National Income Practice",[["GDP measures value of…?",["Final goods and services","All intermediate goods twice","Only imports"],0],["Transfer payments are…?",["Excluded from national income","Always included","Exports"],0],["NDP = GDP − …?",["Depreciation","Tax only","Population"],0]]],
["moneybankingpractice","🏦","Economics: Money And Banking Practice",[["Central bank of India is…?",["Reserve Bank of India","SBI only","World Bank"],0],["Repo rate is the rate at which RBI…?",["Lends to banks","Borrows from public","Pays pension"],0],["Demand deposits can be withdrawn…?",["On demand","After 10 years only","Never"],0]]],
["businessethics","🤝","Business: Social Responsibility",[["Business responsibility includes…?",["Fair treatment of workers","Only profit","Hiding defects"],0],["Consumer protection means…?",["Safe, honest products","False advertising","Overcharging"],0],["Environment care by business includes…?",["Reducing pollution","Wasting water","Burning waste openly"],0]]],
["entrepreneurshippractice","🚀","Business: Entrepreneurship Practice",[["An entrepreneur mainly…?",["Takes risk to start a venture","Avoids all decisions","Only lends money"],0],["A startup idea should first check…?",["Customer need","Office colour","Logo size only"],0],["Break-even point is where…?",["Revenue equals total cost","Profit is maximum","Sales are zero"],0]]],
["hindialankar","📚","Hindi: Alankar Practice",[["'Charan kamal' me alankar hai…?",["Rupak","Upma","Yamak"],0],["Upma alankar me hota hai…?",["Tulna (jaise/sa)","Ek shabd ke do arth","Virodh"],0],["'Kanak kanak te sau guni' me alankar hai…?",["Yamak","Rupak","Atishayokti"],0]]],
["englishreported","✍️","English: Reported Speech Practice",[["He said, “I am busy.” → He said that he…?",["was busy","is busy now only","will busy"],0],["She asked, “Are you ready?” → She asked if I…?",["was ready","am ready yesterday","ready"],0],["They said, “We will come.” → They said they…?",["would come","will come yesterday","comes"],0]]]
];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — cash flow, ratios, national income &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w40l')+`</div></div>`+quizScript(LEARN_LIST,'w40l');

/* ---- Wave 142: Stories +2 = 18 adventures ---- */
const STORIES_DATA={
monsoonlibrary:{title:'📚 The Monsoon Library Cart',nodes:{
start:{t:'Rain drums on the tin roof as Tara pushes her library cart under the bus-stop shelter. A soaked schoolboy, Imran, stares at the picture books but keeps his hands behind his back.',c:[['Offer him a towel and a book','towel'],['Ask which story he likes','ask']]},
towel:{t:'He dries his hands carefully before touching a book about a clever fox. “My sister reads this to me,” he says, “but she is at tuition today.”',c:[['Read the first page aloud','read'],['Let him read to you','himread']]},
ask:{t:'“Trains,” he says at once. Tara finds a book of mountain railways, its pages smelling of old paper and rain.',c:[['Open the train book together','train'],['Find a train puzzle too','puzzle']]},
read:{t:'The fox story makes Imran laugh so loudly that two waiting aunties look up and smile. One asks if the cart has a cookbook.',c:[['Find the cookbook','cookbook'],['Finish the fox story first','finish']]},
himread:{t:'Imran reads slowly, finger under each word. When he finishes a whole page, he looks up as if he has climbed a hill.',c:[['Give him a reading star sticker','sticker'],['Ask him to read one more page','more']]},
train:{t:'They trace the toy train route through tunnels and tea gardens. Imran promises to save two rupees a week for a train ride one day.',c:[['Mark the route with a bookmark','bookmark'],['Watch the rain ease','rain']]},
puzzle:{t:'The puzzle shows a station with forty tiny people. Imran finds the station master first and declares himself champion.',c:[['Challenge the aunties to find the cat','cat'],['Pack the puzzle for his sister','pack']]},
cookbook:{t:'The cookbook has a rainy-day pakora recipe. The auntie copies it on the back of a bus ticket and promises to try it tonight.',c:[['Ask for a taste review tomorrow','end1'],['Suggest a chai recipe too','chai']]},
finish:{t:'The fox outwits everyone and shares the mangoes in the end. Imran nods: “Sharing is the clever part.”',c:[['Lend him the book for a week','lend'],['Note his name in the register','register']]},
sticker:{t:'The gold star goes on his notebook, not his shirt, “so it lasts”. His bus arrives, splashing through puddles.',c:[['Wave him off','end2'],['Hand him the fox book too','lend']]},
more:{t:'The second page is harder, but he sounds out every word. Tara writes his name on the cart’s reader-of-the-week card.',c:[['Show him the card','end2']]},
bookmark:{t:'Tara makes a bookmark from a bus ticket and stamps it with the cart’s little ink train. Imran tucks it in like treasure.',c:[['Wait for his bus together','end3']]},
rain:{t:'The rain thins to silver threads. People hurry out, but Imran stays to finish the last tunnel page.',c:[['Close the book gently','end3']]},
cat:{t:'The aunties hunt for the puzzle cat and find it asleep on a suitcase. Everyone cheers; the bus stop feels like a small festival.',c:[['Take a group photo','end1']]},
pack:{t:'Tara wraps the puzzle in a plastic sheet against the rain. “For your sister,” she says, “champion’s orders.”',c:[['Watch him run to his bus','end2']]},
chai:{t:'They swap chai tricks — crushed ginger, a pinch of black pepper. The shelter smells of rain and spices.',c:[['Write the recipe in the cart diary','end1']]},
lend:{t:'She writes the date in pencil inside the cover. “One week, Captain Reader.” He salutes with the book held dry under his shirt.',c:[['Push the cart home','end3']]},
register:{t:'His name goes in the register in big careful letters. Tara adds a small train doodle beside it.',c:[['Close the cart for the day','end2']]},
end1:{t:'A library cart, a bus stop, and a rainy afternoon — sometimes that is all a neighbourhood needs. THE END 🌟',c:[['Read again','start']]},
end2:{t:'The cart rolls home through shining streets, one reader richer than this morning. THE END 🌟',c:[['Read again','start']]},
end3:{t:'Some books travel by train, some by cart, and the best ones travel from hand to hand. THE END 🌟',c:[['Read again','start']]}
}},
clocktowerkite:{title:'🪁 The Clock Tower Kite',nodes:{
start:{t:'Old clock-keeper Joseph finds a red kite tangled on the clock tower railing at dawn. Below, a girl named Sana waves both arms — it is hers, lost yesterday.',c:[['Untangle the kite carefully','untangle'],['Call down for her to wait','call']]},
untangle:{t:'The string is knotted around a gargoyle’s ear. Joseph works patiently while the big clock ticks above his head.',c:[['Free the last knot','free'],['Check the kite tail','tail']]},
call:{t:'Sana waits by the tower door, hopping from foot to foot. Joseph lowers the kite on a rope, inch by inch, like a red fish.',c:[['Lower it all the way','lower'],['Ask her about the kite','ask']]},
free:{t:'The kite comes free with only one small tear. Joseph patches it with tape from his clock toolbox.',c:[['Carry it downstairs','down'],['Test it from the railing','test']]},
tail:{t:'The tail is missing two bows. Joseph ties on ribbons from the festival box — blue and gold.',c:[['Carry it downstairs','down'],['Wave the ribbons at Sana','wave']]},
lower:{t:'Sana catches the kite and hugs it. “It slept on the clock tower!” she announces to the pigeons.',c:[['Invite her to see the clock','invite'],['Ask where she flies it','where']]},
ask:{t:'“My grandfather made it,” Sana says. “He says red kites can find their way home.” Joseph believes her completely.',c:[['Invite her to see the clock','invite'],['Help her rewind the string','string']]},
down:{t:'Ninety-eight steps down, Joseph counts as always. Sana meets him at the door with a cup of tea from the stall.',c:[['Drink tea together','tea'],['Hand over the kite','hand']]},
test:{t:'From the railing, the patched kite lifts and dances over the square. Early risers stop to watch the red speck climb.',c:[['Reel it in gently','reel'],['Let Sana hold the string below','hold']]},
wave:{t:'Sana waves back with both arms. The ribbons flutter like tiny flags over the waking town.',c:[['Carry it downstairs','down']]},
invite:{t:'Inside, Sana watches the great gears turn. Joseph lets her oil one small wheel, very seriously, with the brass can.',c:[['Show her the bell rope','bell'],['Tell her the tower’s age','age']]},
where:{t:'“The river ground, every Sunday,” she says. “You should come. Grandfather brings oranges.”',c:[['Accept the invitation','end1'],['Ask about grandfather','grandfather']]},
string:{t:'They wind the string together, Sana holding the spool. The knot count is three — “lucky knots,” Joseph declares.',c:[['Wish her good wind','end2']]},
tea:{t:'The tea is sweet and hot. Sana asks how the clock knows the time, and Joseph taps his chest: “It listens to the town.”',c:[['Finish tea, wave goodbye','end3']]},
hand:{t:'She takes the kite with both hands, then bows like a knight receiving a sword. Joseph bows back, creaking slightly.',c:[['Watch her run home','end2']]},
reel:{t:'He reels it in hand over hand. The patch holds; the kite lands soft as a leaf on the railing.',c:[['Carry it downstairs','down']]},
hold:{t:'Below, Sana takes the string and the kite leaps higher. Her laugh rings up the tower better than any bell.',c:[['Clap from the railing','end1']]},
bell:{t:'The bell rope is thick as her wrist. “One day,” Joseph says, “when you are taller, you may ring the noon bell.”',c:[['Promise to grow fast','end3']]},
age:{t:'“One hundred and twelve years,” Joseph says. Sana whistles. “Older than grandfather. He will be jealous.”',c:[['Laugh together','end3']]},
grandfather:{t:'Grandfather, it turns out, once repaired this very clock. Joseph remembers him — “the man who whistled at gears.”',c:[['Send him regards','end1']]},
end1:{t:'On Sunday there are oranges, a red kite, and an old clock-keeper learning to fly again. THE END 🌟',c:[['Read again','start']]},
end2:{t:'The kite goes home, the clock keeps time, and the town wakes a little happier. THE END 🌟',c:[['Read again','start']]},
end3:{t:'Some towers tell the time. The best ones also keep stories. THE END 🌟',c:[['Read again','start']]}
}}
};
const STORIES=CSS+`<div class="card"><h2>🆕 2 new interactive stories — 18 adventures</h2><p>Original ZEProX choose-your-own-adventures. Your choices steer the ending; replay for different endings.</p><div class="u-grid">`+
Object.keys(STORIES_DATA).map(function(k){return card('w40story-'+k,'📖',STORIES_DATA[k].title.replace(/^\S+\s/,''),'<p id="w40story-'+k+'T"></p><div id="w40story-'+k+'B"></div>')}).join('')+
`</div></div><script>var W40ST=${JSON.stringify(STORIES_DATA)};
Object.keys(W40ST).forEach(function(k){function show(node){var n=W40ST[k].nodes[node];document.getElementById('w40story-'+k+'T').textContent=n.t;var b=document.getElementById('w40story-'+k+'B');b.innerHTML='';n.c.forEach(function(c){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=c[0];btn.onclick=function(){show(c[1])};b.appendChild(btn)})}show('start')});
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('760 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 760 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 760 free everyday tools';
    t.desc='760 free on-device tools with instant search filter: passport photo and wedding photography cost, photo prints and framing, studio rent and daily earning, camera rental, album printing, bulk photocopy, banner, visiting card, mug and t-shirt printing. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('480 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 480 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 480 free playable games';
    g.desc='480 free browser games with instant search filter: multiply by seventeen, divide by nine, add and subtract four hundred ninety nine, years to weeks, feet to inches, litres to millilitres, score to pieces, multiple of eight and triangular number picks. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Cash Flow Indirect Method'))l.extra=(l.extra||'')+LEARN;
  const st=SEO_PAGES['/stories/'];
  if(st&&!(st.extra||'').includes('18 adventures')){
    st.extra=(st.extra||'')+STORIES;
    st.desc='Free original interactive stories where you choose the ending — 18 adventures including The Monsoon Library Cart and The Clock Tower Kite — plus prompts, riddles and clean jokes. No login.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/470 games/g,'480 games').replace(/740 on-device tools/g,'760 on-device tools').replace(/740 everyday tools/g,'760 everyday tools').replace(/740 free tools/g,'760 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'480 games').replace(/\d+ free tools/g,'760 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w40'))s.extra=(s.extra||'')+`<script>/*zx-search-w40*/try{IDX.push({t:'Tools — 760 free tools',u:'/tools/'},{t:'Games — 480 playable games',u:'/games/'},{t:'Stories — 18 interactive adventures',u:'/stories/'},{t:'Passport photo studio cost calculator',u:'/tools/#w40passportphoto'},{t:'Wedding photography package cost calculator',u:'/tools/#w40weddingshoot'},{t:'Photo studio daily earning calculator',u:'/tools/#w40studioday'},{t:'Multiply by seventeen sprint game',u:'/games/#w40gtimesseventeen'},{t:'Triangular number pick game',u:'/games/#w40gtriangularpick'},{t:'Cash flow indirect method practice',u:'/learn/#w40lcashflowindirect'},{t:'The Monsoon Library Cart story',u:'/stories/#w40story-monsoonlibrary'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
