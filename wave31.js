'use strict';
/* Infinity 2.0 Waves 103-106 (STAGING): Tools+20 (=580), Games+10 interactive (=390),
   Communities+10 pages (=94), Stories+2 (=12 adventures). On-device, estimates labelled,
   points only, no gambling, honest zero-crowd community copy. */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}

/* ---- Wave 103: Tools +20 = 580 (home, food & celebration cost metrics, titles unique) ---- */
const TOOL_SPECS=[
['weddingperguest','💒','Wedding Cost Per Guest',[['Total wedding budget ₹',800000],['Expected guests',400]],"return v[1]>0?'Wedding works out to ₹'+Math.round(v[0]/v[1]).toLocaleString('en-IN')+' per guest.':'Guests must be above 0.'"],
['birthdayperguest','🎂','Birthday Party Cost Per Guest',[['Total party budget ₹',12000],['Guests invited',30]],"return v[1]>0?'Party cost ≈ ₹'+Math.round(v[0]/v[1])+' per guest.':'Guests must be above 0.'"],
['groceryperperson','🛒','Grocery Budget Per Person Per Day',[['Monthly grocery budget ₹',15000],['People in home',4]],"return v[1]>0?'Groceries ≈ ₹'+Math.round(v[0]/v[1]/30)+' per person per day.':'People must be above 0.'"],
['vegperperson','🥦','Vegetable Budget Per Person Per Week',[['Weekly vegetable spend ₹',900],['People in home',4]],"return v[1]>0?'Vegetables ≈ ₹'+Math.round(v[0]/v[1])+' per person per week.':'People must be above 0.'"],
['teapercup','☕','Home Tea Cost Per Cup',[['Tea leaves 250g price ₹',140],['Cups from 250g',100],['Milk + sugar per cup ₹',6]],"return v[1]>0?'Home tea ≈ ₹'+(v[0]/v[1]+v[2]).toFixed(1)+' per cup.':'Cups must be above 0.'"],
['breakfastperperson','🍳','Breakfast Cost Per Person',[['Monthly breakfast ingredient cost ₹',3600],['People eating',4],['Days per month',30]],"var d=v[1]*v[2];return d>0?'Breakfast ≈ ₹'+Math.round(v[0]/d)+' per person per day.':'People and days must be above 0.'"],
['thaliperperson','🍛','Home Thali Cost Per Person',[['Monthly lunch+dinner ingredient cost ₹',12000],['People eating',4],['Meals per day',2]],"var d=v[1]*v[2]*30;return d>0?'Home thali ≈ ₹'+Math.round(v[0]/d)+' per person per meal.':'People and meals must be above 0.'"],
['depositmonths','🔑','Rent Deposit in Months of Rent',[['Security deposit ₹',60000],['Monthly rent ₹',15000]],"return v[1]>0?'Deposit equals '+(v[0]/v[1]).toFixed(1)+' months of rent.':'Rent must be above 0.'"],
['maintenanceperday','🏢','Society Maintenance Cost Per Day',[['Monthly maintenance ₹',3500]],"return 'Maintenance ≈ ₹'+Math.round(v[0]/30)+' per day (₹'+Math.round(v[0]*12).toLocaleString('en-IN')+' per year).'"],
['cleaningpervisit','🧹','Home Cleaning Cost Per Visit',[['Monthly cleaning salary ₹',4000],['Visits per month',26]],"return v[1]>0?'Cleaning ≈ ₹'+Math.round(v[0]/v[1])+' per visit.':'Visits must be above 0.'"],
['cookpermeal','👨‍🍳','Cook Salary Cost Per Meal',[['Monthly cook salary ₹',9000],['Meals cooked per day',2],['Days per month',26]],"var d=v[1]*v[2];return d>0?'Cook salary ≈ ₹'+Math.round(v[0]/d)+' per meal cooked.':'Meals and days must be above 0.'"],
['driverperkm','🚗','Driver Salary Cost Per Kilometre',[['Monthly driver salary ₹',18000],['Kilometres driven per month',1200]],"return v[1]>0?'Driver salary adds ₹'+(v[0]/v[1]).toFixed(1)+' per km, before fuel.':'Kilometres must be above 0.'"],
['diwaligiftperperson','🪔','Festival Gift Budget Per Person',[['Total gift budget ₹',10000],['People to gift',20]],"return v[1]>0?'Gift budget = ₹'+Math.round(v[0]/v[1])+' per person.':'People must be above 0.'"],
['sweetboxshare','🍬','Sweet Box Cost Per Piece',[['Sweet box price ₹',480],['Pieces in box',24]],"return v[1]>0?'Each piece costs ₹'+(v[0]/v[1]).toFixed(1)+'.':'Pieces must be above 0.'"],
['fruitperperson','🍎','Fruit Budget Per Person Per Week',[['Weekly fruit spend ₹',700],['People in home',4]],"return v[1]>0?'Fruit ≈ ₹'+Math.round(v[0]/v[1])+' per person per week.':'People must be above 0.'"],
['snackpartyperperson','🍿','Party Snacks Budget Per Person',[['Snacks budget ₹',2000],['People at party',16]],"return v[1]>0?'Snacks budget = ₹'+Math.round(v[0]/v[1])+' per person.':'People must be above 0.'"],
['picnicperperson','🧺','Picnic Cost Per Person',[['Total picnic cost ₹',4500],['People going',9]],"return v[1]>0?'Picnic ≈ ₹'+Math.round(v[0]/v[1])+' per person.':'People must be above 0.'"],
['homerenovationpersqft','🏠','Home Renovation Cost Per Sq Ft',[['Renovation budget ₹',600000],['Home area sq ft',1000]],"return v[1]>0?'Renovation ≈ ₹'+Math.round(v[0]/v[1]).toLocaleString('en-IN')+' per sq ft. Estimate only — get written quotes.':'Area must be above 0.'"],
['furnitureperyear','🛋️','Furniture Cost Per Year of Use',[['Furniture price ₹',45000],['Years it will last',10]],"return v[1]>0?'Furniture ≈ ₹'+Math.round(v[0]/v[1]).toLocaleString('en-IN')+' per year of use.':'Years must be above 0.'"],
['applianceperyear','🔌','Appliance Cost Per Year of Use',[['Appliance price ₹',32000],['Expected life years',8],['Yearly electricity cost ₹',3600]],"return v[1]>0?'Total ≈ ₹'+Math.round(v[0]/v[1]+v[2]).toLocaleString('en-IN')+' per year including electricity.':'Years must be above 0.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 580 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w31'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w31'+s[0]+i,f[0],f[1])}).join('')+btn("w31tool('"+s[0]+"')")+out('w31'+s[0]+'O'));
}).join('')+`</div><script>var W31T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w31tool(id){var s=W31T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w31'+id+i).value)||0);try{document.getElementById('w31'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w31'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 104: Games +10 interactive = 390 ---- */
const GAMES=CSS+`<h2>🆕 10 interactive games — 390 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w31gmult5','✋','Multiply by Five Sprint',`<p id="w31m5Q">Multiply the number by 5.</p><input id="w31m5I" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w31m5New()','▶ New number')+btn('w31m5Check()','Check')+out('w31m5O')),
card('w31gdiv5','➗','Divide by Five Sprint',`<p id="w31d5Q">Divide the number by 5.</p><input id="w31d5I" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w31d5New()','▶ New number')+btn('w31d5Check()','Check')+out('w31d5O')),
card('w31groman','🏛️','Roman Numeral Pick',`<p id="w31rmQ">What number is this Roman numeral?</p><div id="w31rmB"></div>`+btn('w31rm()','▶ Start')+out('w31rmO')),
card('w31gcorners','🔷','Shape Corners Count',`<p id="w31cnQ">How many corners does the shape have?</p><div id="w31cnB"></div>`+btn('w31cn()','▶ Start')+out('w31cnO')),
card('w31gopposite','↔️','Opposite Word Pick',`<p id="w31opQ">Pick the opposite word.</p><div id="w31opB"></div>`+btn('w31op()','▶ Start')+out('w31opO')),
card('w31gsynonym','📚','Synonym Pick',`<p id="w31syQ">Pick the word with the same meaning.</p><div id="w31syB"></div>`+btn('w31sy()','▶ Start')+out('w31syO')),
card('w31gletterpos','🔤','Letter Position Guess',`<p id="w31lpQ">What position is the letter in the alphabet? (A=1)</p><input id="w31lpI" type="number" inputmode="numeric" aria-label="Position" placeholder="1–26">`+btn('w31lpNew()','▶ New letter')+btn('w31lpCheck()','Check')+out('w31lpO')),
card('w31gcountstars','⭐','Count the Stars',`<p id="w31csQ">How many ⭐ are in the row?</p><input id="w31csI" type="number" inputmode="numeric" aria-label="Count" placeholder="Count">`+btn('w31csNew()','▶ New row')+btn('w31csCheck()','Check')+out('w31csO')),
card('w31gcolormix','🎨','Colour Mixing Pick',`<p id="w31cmQ">What colour do you get?</p><div id="w31cmB"></div>`+btn('w31cm()','▶ Start')+out('w31cmO')),
card('w31gcountdown','⏬','Count Down by Three',`<p id="w31cdQ">What comes next counting down by 3?</p><input id="w31cdI" type="number" inputmode="numeric" aria-label="Next number" placeholder="Next number">`+btn('w31cdNew()','▶ New sequence')+btn('w31cdCheck()','Check')+out('w31cdO'))
].join('')+`</div><script>
function w31o(id,t){document.getElementById(id).textContent=t}
function w31opts(boxId,opts,ans,outId,scoreRef){var box=document.getElementById(boxId);box.innerHTML='';opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){if(String(o)===String(ans)){scoreRef.n++;w31o(outId,'✅ Correct! Score '+scoreRef.n)}else w31o(outId,'❌ Answer was '+ans+'. Score '+scoreRef.n)};box.appendChild(b)})}
var w31m5N=0;
function w31m5New(){w31m5N=7+Math.floor(Math.random()*193);w31o('w31m5Q','What is '+w31m5N+' × 5?');document.getElementById('w31m5I').value='';w31o('w31m5O','')}
function w31m5Check(){var v=parseInt(document.getElementById('w31m5I').value,10);w31o('w31m5O',v===w31m5N*5?'🎉 Correct — '+(w31m5N*5)+'!':'❌ It is '+(w31m5N*5)+'. Tip: ×10 then half.')}
var w31d5N=0;
function w31d5New(){w31d5N=(7+Math.floor(Math.random()*193))*5;w31o('w31d5Q','What is '+w31d5N+' ÷ 5?');document.getElementById('w31d5I').value='';w31o('w31d5O','')}
function w31d5Check(){var v=parseInt(document.getElementById('w31d5I').value,10);w31o('w31d5O',v===w31d5N/5?'🎉 Correct — '+(w31d5N/5)+'!':'❌ It is '+(w31d5N/5)+'.')}
var W31RM=[['IV',4],['IX',9],['XIV',14],['XIX',19],['XL',40],['XLIX',49],['LX',60],['XC',90],['CD',400],['CM',900]];var w31rmS={n:0};
function w31rm(){var p=W31RM[Math.floor(Math.random()*W31RM.length)];w31o('w31rmQ','What number is '+p[0]+'?');var opts=[p[1],p[1]+1,p[1]+10,Math.max(1,p[1]-1)].filter(function(x,i,a){return a.indexOf(x)===i});while(opts.length<4)opts.push(p[1]+opts.length+2);opts.sort(function(){return Math.random()-.5});w31opts('w31rmB',opts,p[1],'w31rmO',w31rmS)}
var W31CN=[['Triangle',3],['Square',4],['Pentagon',5],['Hexagon',6],['Heptagon',7],['Octagon',8],['Nonagon',9],['Decagon',10]];var w31cnS={n:0};
function w31cn(){var p=W31CN[Math.floor(Math.random()*W31CN.length)];w31o('w31cnQ','How many corners does a '+p[0].toLowerCase()+' have?');w31opts('w31cnB',[p[1]-1,p[1],p[1]+1,p[1]+2].sort(function(){return Math.random()-.5}),p[1],'w31cnO',w31cnS)}
var W31OP=[['hot','Cold',['Warm','Spicy','Dry']],['big','Small',['Tall','Heavy','Wide']],['fast','Slow',['Quick','Late','Early']],['happy','Sad',['Glad','Calm','Proud']],['near','Far',['Close','Beside','Inside']],['bright','Dark',['Shiny','Clear','Light']],['hard','Soft',['Strong','Rough','Solid']],['rich','Poor',['Wealthy','Lucky','Famous']]];var w31opS={n:0};
function w31op(){var p=W31OP[Math.floor(Math.random()*W31OP.length)];w31o('w31opQ','What is the opposite of “'+p[0]+'”?');w31opts('w31opB',[p[1]].concat(p[2]).sort(function(){return Math.random()-.5}),p[1],'w31opO',w31opS)}
var W31SY=[['rapid','Fast',['Slow','Weak','Late']],['brave','Fearless',['Shy','Careful','Quiet']],['ancient','Very old',['New','Broken','Hidden']],['generous','Giving',['Selfish','Strict','Proud']],['precise','Exact',['Rough','Quick','Loud']],['curious','Eager to learn',['Tired','Careless','Silent']],['humble','Modest',['Proud','Rude','Famous']],['vivid','Bright and clear',['Dull','Faint','Plain']]];var w31syS={n:0};
function w31sy(){var p=W31SY[Math.floor(Math.random()*W31SY.length)];w31o('w31syQ','Which word means the same as “'+p[0]+'”?');w31opts('w31syB',[p[1]].concat(p[2]).sort(function(){return Math.random()-.5}),p[1],'w31syO',w31syS)}
var w31lpN=0;
function w31lpNew(){w31lpN=1+Math.floor(Math.random()*26);w31o('w31lpQ','What position is “'+String.fromCharCode(64+w31lpN)+'” in the alphabet? (A=1)');document.getElementById('w31lpI').value='';w31o('w31lpO','')}
function w31lpCheck(){var v=parseInt(document.getElementById('w31lpI').value,10);w31o('w31lpO',v===w31lpN?'🎉 Correct — position '+w31lpN+'!':'❌ It is position '+w31lpN+'.')}
var w31csN=0;
function w31csNew(){w31csN=3+Math.floor(Math.random()*10);var row=[];for(var i=0;i<w31csN;i++)row.push('⭐');for(var j=0;j<3;j++)row.push('🌙');row.sort(function(){return Math.random()-.5});w31o('w31csQ','How many ⭐?  '+row.join(''));document.getElementById('w31csI').value='';w31o('w31csO','')}
function w31csCheck(){var v=parseInt(document.getElementById('w31csI').value,10);w31o('w31csO',v===w31csN?'🎉 Correct — '+w31csN+' stars!':'❌ There were '+w31csN+' stars.')}
var W31CM=[['red + yellow','Orange',['Green','Purple','Brown']],['blue + yellow','Green',['Orange','Pink','Grey']],['red + blue','Purple',['Green','Orange','Black']],['red + white','Pink',['Peach','Lavender','Cream']],['black + white','Grey',['Silver blue','Beige','Mint']],['blue + white','Light blue',['Turquoise','Lavender','Sky grey']]];var w31cmS={n:0};
function w31cm(){var p=W31CM[Math.floor(Math.random()*W31CM.length)];w31o('w31cmQ','Mixing paint: '+p[0]+' = ?');w31opts('w31cmB',[p[1]].concat(p[2]).sort(function(){return Math.random()-.5}),p[1],'w31cmO',w31cmS)}
var w31cdN=0;
function w31cdNew(){w31cdN=40+Math.floor(Math.random()*160);w31o('w31cdQ','Sequence: '+(w31cdN+9)+', '+(w31cdN+6)+', '+(w31cdN+3)+', ?');document.getElementById('w31cdI').value='';w31o('w31cdO','')}
function w31cdCheck(){var v=parseInt(document.getElementById('w31cdI').value,10);w31o('w31cdO',v===w31cdN?'🎉 Correct — '+w31cdN+'!':'❌ Next is '+w31cdN+' (minus 3 each time).')}
</script>`;

/* ---- Wave 105: Communities +10 pages = 94 ---- */
const NEW_COMMUNITIES=[
['origami-paper-art','Origami & Paper Art','🦢','Origami','Fold paper cranes, boats, boxes and modular art.','Beginner folds, paper choices, diagrams and photo-friendly practice.'],
['juggling','Juggling','🤹','Juggling','Three-ball patterns, clubs and flow arts practice.','Cascade basics, practice drills and safe indoor routines.'],
['roller-skating','Roller Skating','🛼','Roller Skating','Quad and inline skating skills, rinks and street safety.','Balance basics, protective gear, stopping techniques and local rink talk.'],
['archery','Archery','🏹','Archery','Recurve, compound and traditional bow talk.','Form basics, range safety, equipment choices. Always practise at a proper range with supervision.'],
['trekking','Trekking & Hiking','🥾','Trekking','Trails, hill walks and mountain preparation.','Route planning, fitness, gear lists and leave-no-trace ethics.'],
['fishing','Fishing','🎣','Fishing','River, lake and shore fishing stories and basics.','Tackle basics, local rules and licences, catch-and-release ethics.'],
['kite-flying','Kite Flying','🪁','Kite Flying','Patang season, kite making and safe flying spots.','Kite types, string safety, festival talk. Never use dangerous coated string.'],
['rangoli-art','Rangoli Art','🌺','Rangoli','Floor art with colours, flowers and stencils.','Beginner patterns, colour mixing and festival designs.'],
['mehndi-art','Mehndi Art','🌿','Mehndi','Henna designs, cones and occasion patterns.','Basic motifs, cone control, natural henna safety and care.'],
['embroidery','Embroidery & Stitching','🧵','Embroidery','Hand embroidery stitches, hoops and fabric art.','Running stitch to French knots, thread choices and project ideas.']
];

/* ---- Wave 106: Stories +2 = 12 adventures ---- */
const STORIES_DATA={
kitefestival:{title:'🪁 The Kite Festival Promise',nodes:{
start:{t:'On Makar Sankranti morning, Tara finds her grandfather’s old kite in the storeroom — deep blue, with a silver moon painted by hand.',c:[['Take it to the terrace','terrace'],['Ask Dada about the moon','dada']]},
terrace:{t:'The sky is already full of colours. Tara’s little brother holds the spool, bouncing. “Will it still fly, Didi?”',c:[['Launch it together','launch'],['Check the string first','string']]},
dada:{t:'Dada smiles. “Your grandmother painted that moon the year we met. She said a kite should carry a wish, not just wind.”',c:[['Make a wish and fly it','terrace'],['Ask what her wish was','wish']]},
string:{t:'The string is old but strong. Tara ties a fresh knot the way Dada taught her, twice around, then a tug to test.',c:[['Launch it now','launch']]},
wish:{t:'“Her wish,” Dada says, “was that our family would always gather under one sky.” From the terrace comes laughter and the smell of til laddoos.',c:[['Join everyone on the terrace','terrace']]},
launch:{t:'The blue kite climbs, wobbles, then steadies — silver moon shining against the morning. The whole terrace cheers.',c:[['Let out more string','high'],['Hand the spool to your brother','brother']]},
high:{t:'Higher and higher, until the kite is a small blue flag over the town. Tara whispers her wish into the wind.',c:[['Reel it in before lunch','end1'],['Fly until sunset','end2']]},
brother:{t:'Her brother holds the spool with both hands, eyes wide. “I am flying Dadi’s moon!” Dada laughs and feeds him a laddoo.',c:[['Take a family photo','end3']]},
end1:{t:'At lunch the kite rests beside Dada’s chair like an honoured guest. Some things fly best when they also come home. THE END 🌟',c:[['Read again','start']]},
end2:{t:'As the sun sets, Tara reels in the moon. The wish she sent up feels lighter now — and closer. THE END 🌟',c:[['Read again','start']]},
end3:{t:'The photo shows four generations under one sky, exactly as Dadi wished. Tara frames it beside the kite. THE END 🌟',c:[['Read again','start']]}
}},
seedlibrary:{title:'🌱 The Seed Library',nodes:{
start:{t:'In the corner of the school library, Ravi discovers a wooden box labelled “SEED LIBRARY — take one, return many.” Inside: paper envelopes of seeds.',c:[['Open an envelope','envelope'],['Ask the librarian','librarian']]},
envelope:{t:'The envelope says “Marigold — sown by Class 5, last spring. Grows fast, blooms gold.” Another says “Mint — careful, it spreads!”',c:[['Take the marigold','marigold'],['Take the mint','mint']]},
librarian:{t:'“Students borrow seeds in spring,” says the librarian, “grow them at home, and return fresh seeds in autumn. The library grows every year.”',c:[['Borrow marigold seeds','marigold'],['Borrow tomato seeds','tomato']]},
marigold:{t:'Ravi plants the marigold in a paint bucket on the balcony. In ten days, green shoots. In a month, the first gold flower.',c:[['Water it every morning','grow'],['Show your neighbour','neighbour']]},
mint:{t:'The mint grows like it has a train to catch. Soon Ravi’s mother is making mint chutney for the whole lane.',c:[['Share cuttings with friends','end1'],['Return seeds to the library','return']]},
tomato:{t:'Tomato seeds need patience. Ravi checks the pot daily, until one morning — two tiny leaves, like green ears listening.',c:[['Support the stem with a stick','grow']]},
neighbour:{t:'Aunty next door trades Ravi a curry-leaf sapling for marigold seeds. The balcony garden is becoming a lane garden.',c:[['Start a seed swap day','end2']]},
grow:{t:'By autumn, Ravi harvests dry seeds from the spent flowers — far more than he borrowed. He fills three envelopes.',c:[['Return them to the library','return']]},
return:{t:'The librarian stamps Ravi’s card: “Returned with interest.” His envelopes go into the box for next spring’s borrowers.',c:[['Write your name on an envelope','end3']]},
end1:{t:'By winter, half the lane has mint from Ravi’s one envelope. Some libraries lend books; this one lends beginnings. THE END 🌟',c:[['Read again','start']]},
end2:{t:'The first seed swap day fills the school courtyard with envelopes and stories. The box needs a bigger box. THE END 🌟',c:[['Read again','start']]},
end3:{t:'Next spring, a Class 5 student opens an envelope labelled “Marigold — grown by Ravi.” The library grows on. THE END 🌟',c:[['Read again','start']]}
}}
};
const STORIES=CSS+`<div class="card"><h2>🆕 2 new interactive stories — 12 adventures</h2><p>Original ZEProX choose-your-own-adventures. Your choices steer the ending; replay for different endings.</p><div class="u-grid">`+
Object.keys(STORIES_DATA).map(function(k){return card('w31story-'+k,'📖',STORIES_DATA[k].title.replace(/^\S+\s/,''),'<p id="w31story-'+k+'T"></p><div id="w31story-'+k+'B"></div>')}).join('')+
`</div></div><script>var W31ST=${JSON.stringify(STORIES_DATA)};
Object.keys(W31ST).forEach(function(k){function show(node){var n=W31ST[k].nodes[node];document.getElementById('w31story-'+k+'T').textContent=n.t;var b=document.getElementById('w31story-'+k+'B');b.innerHTML='';n.c.forEach(function(c){var btn=document.createElement('button');btn.className='u-btn';btn.textContent=c[0];btn.onclick=function(){show(c[1])};b.appendChild(btn)})}show('start')});
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('580 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 580 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 580 free everyday tools';
    t.desc='580 free on-device tools with instant search filter: wedding and birthday cost per guest, grocery budget per person per day, home tea cost per cup, thali cost per person, rent deposit in months, cook salary per meal, festival gift budget and renovation cost per sq ft. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('390 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 390 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 390 free playable games';
    g.desc='390 free browser games with instant search filter: multiply and divide by five sprints, Roman numeral pick, shape corners, opposite and synonym pick, letter position guess, count the stars, colour mixing and count down by three. No download, no login, no gambling.';
  }
  NEW_COMMUNITIES.forEach(function(c){
    if(!SEO_PAGES['/communities/'+c[0]+'/']){
      seoAdd('/communities/'+c[0]+'/',{title:(c[1]+' Chat Community – Free, No Login | ZEProX').slice(0,60),desc:('Join the free '+c[1]+' community: interest-matched anonymous chat and private invite rooms, no login. Public rooms paused for safety. Adults 18+.').slice(0,160),h1:c[2]+' '+c[1]+' community',crumb:c[1]+' community',intro:[c[4],'Use interest matching one-to-one, or create a private invite room for friends. Public group rooms are paused for safety. Free and anonymous with a temporary chat name; no crowd is promised.'],how:['Tap Start chatting with this interest.','Create a private invite room or join one with a code. Public rooms are paused for safety.','Keep it friendly; Block and Report always available.'],fh:'What people talk about here',fp:[c[5],'No harassment, spam, scams, sexual content or personal information. Adults 18+ only.'],faq:[['Free?','Yes, no login or app.'],['One-to-one instead?','Yes, choose the interest in setup.'],['Messages stored?','No, room messages are relayed live and not stored.']],rel:['communities','group-chat','world','safety'],ctaHref:'/?start=1&interest='+encodeURIComponent(c[3])},c[1]+' community');
    }
  });
  const cp=SEO_PAGES['/communities/'];
  if(cp&&!(cp.extra||'').includes('94 total')){
    cp.extra=(cp.extra||'')+'<div class="card"><h2>🆕 10 new communities — 94 total</h2><div class="grid">'+NEW_COMMUNITIES.map(function(c){return '<article class="tile"><h3>'+c[2]+' '+c[1]+'</h3><p>'+c[4]+'</p><a href="/communities/'+c[0]+'/">Open '+c[1]+' →</a></article>'}).join('')+'</div></div>';
    cp.desc='Join 94 free interest communities: cricket, gaming, music, anime, origami, juggling, roller skating, archery, trekking, fishing, kite flying, rangoli, mehndi, embroidery and more. Anonymous rooms, no login. Adults 18+.';
  }
  const st=SEO_PAGES['/stories/'];
  if(st&&!(st.extra||'').includes('12 adventures')){
    st.extra=(st.extra||'')+STORIES;
    st.desc='Free original interactive stories where you choose the ending — 12 adventures including The Kite Festival Promise and The Seed Library — plus prompts, riddles and clean jokes. No login.';
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/380 games/g,'390 games').replace(/560 on-device tools/g,'580 on-device tools').replace(/560 everyday tools/g,'580 everyday tools').replace(/560 free tools/g,'580 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'390 games').replace(/\d+ free tools/g,'580 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w31'))s.extra=(s.extra||'')+`<script>/*zx-search-w31*/try{IDX.push({t:'Tools — 580 free tools',u:'/tools/'},{t:'Games — 390 playable games',u:'/games/'},{t:'Communities — 94 interest communities',u:'/communities/'},{t:'Stories — 12 interactive adventures',u:'/stories/'},{t:'Wedding cost per guest calculator',u:'/tools/#w31weddingperguest'},{t:'Home tea cost per cup calculator',u:'/tools/#w31teapercup'},{t:'Roman numeral pick game',u:'/games/#w31groman'},{t:'Origami community',u:'/communities/origami-paper-art/'},{t:'Kite flying community',u:'/communities/kite-flying/'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
