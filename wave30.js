'use strict';
/* Infinity 2.0 Waves 99-102 (STAGING): Tools+20 (=560), Games+10 interactive (=380),
   Learn+10, Assistants+10 (=70). On-device, estimates labelled, points only, no gambling,
   assistants honest rule-based (not an LLM). */
const CSS=`<style>.u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:14px}.u-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;min-width:0;content-visibility:auto;contain-intrinsic-size:auto 320px}.u-card h3{margin:0 0 8px}.u-card input,.u-card select,.u-card textarea{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:inherit;font-size:16px}.u-btn{background:linear-gradient(90deg,#F0C419,#ff9d5c);color:#14121D;border:0;border-radius:999px;padding:10px 16px;min-height:44px;font-weight:800;cursor:pointer;margin:4px 4px 4px 0}.u-btn:focus-visible,.u-card input:focus-visible{outline:3px solid #7ef0c9;outline-offset:2px}.u-out{font-weight:700;min-height:1.4em;word-break:break-word;white-space:pre-wrap}@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}</style>`;
function card(id,icon,name,inner){return `<div class="u-card" id="${id}"><h3>${icon} ${name}</h3>${inner}</div>`}
function num(id,ph,val){return `<input id="${id}" type="number" inputmode="decimal" aria-label="${ph}" placeholder="${ph}" value="${val}">`}
function out(id){return `<p class="u-out" id="${id}" aria-live="polite"></p>`}
function btn(fn,label){return `<button class="u-btn" onclick="${fn}">${label||'Calculate'}</button>`}
function quizCards(list,prefix){return list.map(function(g){return card(prefix+g[0],g[1],g[2],`<p id="${prefix}${g[0]}Q"></p><div id="${prefix}${g[0]}B"></div>`+out(prefix+g[0]+'O'))}).join('')}
function quizScript(list,prefix){return `<script>(function(){var D=${JSON.stringify(list)};D.forEach(function(g){var i=0,score=0;function show(){var q=document.getElementById('${prefix}'+g[0]+'Q'),b=document.getElementById('${prefix}'+g[0]+'B'),o=document.getElementById('${prefix}'+g[0]+'O');if(i>=g[3].length){q.textContent='🏁 Score '+score+'/'+g[3].length;b.innerHTML='<button class="u-btn">Play again</button>';b.querySelector('button').onclick=function(){i=0;score=0;show()};o.textContent='';return}var item=g[3][i];q.textContent=(i+1)+'. '+item[0];b.innerHTML=item[1].map(function(c,j){return '<button class="u-btn" data-j="'+j+'">'+c+'</button>'}).join('');b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){var ok=+btn.dataset.j===item[2];if(ok)score++;o.textContent=ok?'✅ Correct!':'❌ Answer: '+item[1][item[2]];i++;setTimeout(show,650)}})}show()})})();</script>`}

/* ---- Wave 99: Tools +20 = 560 (student & travel cost metrics, titles unique) ---- */
const TOOL_SPECS=[
['notebookpage','📓','Notebook Cost Per Page',[['Notebook price ₹',60],['Pages in notebook',200]],"return v[1]>0?'Each page costs ₹'+(v[0]/v[1]).toFixed(2)+' — write on both sides to halve waste.':'Pages must be above 0.'"],
['penday','🖊️','Pen Cost Per Day of Use',[['Pen price ₹',20],['Days one pen lasts',25]],"return v[1]>0?'Pen cost = ₹'+(v[0]/v[1]).toFixed(2)+' per day (₹'+Math.round(v[0]/v[1]*365)+' per year).':'Days must be above 0.'"],
['bagschoolyear','🎒','School Bag Cost Per Year',[['Bag price ₹',900],['Years bag will last',3]],"return v[1]>0?'Bag cost ≈ ₹'+Math.round(v[0]/v[1])+' per year of use.':'Years must be above 0.'"],
['uniformday','👔','Uniform Cost Per School Day',[['Uniform set price ₹',1200],['School days per year',220],['Years uniform lasts',2]],"var d=v[1]*v[2];return d>0?'Uniform ≈ ₹'+(v[0]/d).toFixed(1)+' per school day.':'School days and years must be above 0.'"],
['tiffinday','🍱','Home Tiffin Cost Per School Day',[['Monthly tiffin ingredient cost ₹',2200],['School days per month',22]],"return v[1]>0?'Home tiffin ≈ ₹'+Math.round(v[0]/v[1])+' per school day.':'School days must be above 0.'"],
['trainperkm','🚆','Train Fare Cost Per Kilometre',[['Ticket price ₹',450],['Journey distance km',600]],"return v[1]>0?'Train fare = ₹'+(v[0]/v[1]).toFixed(2)+' per km.':'Distance must be above 0.'"],
['busperkm','🚌','Bus Fare Cost Per Kilometre',[['Ticket price ₹',120],['Journey distance km',80]],"return v[1]>0?'Bus fare = ₹'+(v[0]/v[1]).toFixed(2)+' per km.':'Distance must be above 0.'"],
['rickshawperkm','🛺','Auto Rickshaw Fare Per Kilometre',[['Fare paid ₹',90],['Distance travelled km',6]],"return v[1]>0?'You paid ₹'+(v[0]/v[1]).toFixed(1)+' per km — compare with your city rate card.':'Distance must be above 0.'"],
['hostelpernight','🏨','Hostel Bed Cost Per Night',[['Monthly hostel rent ₹',7500],['Nights stayed per month',28]],"return v[1]>0?'Bed cost = ₹'+Math.round(v[0]/v[1])+' per night stayed.':'Nights must be above 0.'"],
['examformperpaper','📝','Exam Form Fee Per Paper',[['Total exam form fee ₹',1500],['Number of papers',6]],"return v[1]>0?'Fee works out to ₹'+Math.round(v[0]/v[1])+' per paper.':'Papers must be above 0.'"],
['bookperchapter','📖','Textbook Cost Per Chapter',[['Book price ₹',450],['Chapters in book',15]],"return v[1]>0?'Each chapter costs ₹'+Math.round(v[0]/v[1])+' — finish every chapter to get full value.':'Chapters must be above 0.'"],
['tuitionperclass','👩‍🏫','Tuition Fee Per Class Attended',[['Monthly tuition fee ₹',2500],['Classes attended per month',18]],"return v[1]>0?'Tuition = ₹'+Math.round(v[0]/v[1])+' per class attended. Missing classes raises this cost.':'Classes must be above 0.'"],
['photocopyperpage','🖨️','Photocopy Cost Per Page Bundle',[['Price per page ₹',2],['Pages to copy',120]],"return 'Copying '+v[1]+' pages costs ≈ ₹'+Math.round(v[0]*v[1])+'. Ask for a bulk rate above 100 pages.'"],
['spiralbinding','📚','Notes Printing + Binding Total',[['Printing cost per page ₹',3],['Pages',180],['Spiral binding charge ₹',60]],"return 'Print + bind total ≈ ₹'+Math.round(v[0]*v[1]+v[2])+'.'"],
['waterbottlefill','🍶','Bottled Water vs Refill Savings',[['Bottle price ₹',20],['Bottles bought per week',5]],"return 'Buying bottles costs ≈ ₹'+Math.round(v[0]*v[1]*52).toLocaleString('en-IN')+'/year. A refillable bottle saves most of this.'"],
['snackswap','🍎','Daily Snack Swap Savings',[['Daily packaged snack ₹',30],['Home snack cost ₹',12],['Days per month',26]],"return 'Swapping saves ≈ ₹'+Math.round((v[0]-v[1])*v[2])+'/month (₹'+Math.round((v[0]-v[1])*v[2]*12).toLocaleString('en-IN')+'/year).'"],
['cycletoschool','🚴','Cycling to School Yearly Savings',[['Auto/bus fare one way ₹',25],['School days per year',220]],"return 'Cycling both ways saves ≈ ₹'+Math.round(v[0]*2*v[1]).toLocaleString('en-IN')+' per school year in fares.'"],
['libraryperbook','🏛️','Library Membership Cost Per Book',[['Yearly membership ₹',600],['Books read per year',24]],"return v[1]>0?'Membership = ₹'+Math.round(v[0]/v[1])+' per book read.':'Books must be above 0.'"],
['mobilecoverpermonth','📱','Phone Cover Cost Per Month',[['Cover price ₹',349],['Months cover lasts',14]],"return v[1]>0?'Cover cost ≈ ₹'+Math.round(v[0]/v[1])+'/month of protection.':'Months must be above 0.'"],
['earbudsperhour','🎧','Earbuds Cost Per Listening Hour',[['Earbuds price ₹',1499],['Listening hours per day',2],['Years they last',2]],"var h=v[1]*365*v[2];return h>0?'Earbuds ≈ ₹'+(v[0]/h).toFixed(2)+' per listening hour.':'Hours and years must be above 0.'"]
];
const TOOLS=CSS+`<h2>🆕 20 more tools — 560 total</h2><div class="u-grid">`+TOOL_SPECS.map(function(s){
 return card('w30'+s[0],s[1],s[2],s[3].map(function(f,i){return num('w30'+s[0]+i,f[0],f[1])}).join('')+btn("w30tool('"+s[0]+"')")+out('w30'+s[0]+'O'));
}).join('')+`</div><script>var W30T=${JSON.stringify(TOOL_SPECS.map(function(s){return [s[0],s[3].length,s[4]]}))};
function w30tool(id){var s=W30T.filter(function(x){return x[0]===id})[0];var v=[];for(var i=0;i<s[1];i++)v.push(parseFloat(document.getElementById('w30'+id+i).value)||0);try{document.getElementById('w30'+id+'O').textContent=(new Function('v',s[2]))(v)}catch(e){document.getElementById('w30'+id+'O').textContent='Please check the numbers.'}}
</script>`;

/* ---- Wave 100: Games +10 interactive = 380 ---- */
const GAMES=CSS+`<h2>🆕 10 interactive games — 380 total</h2><p>Points only, no gambling, no download.</p><div class="u-grid">`+[
card('w30gmult3','✖️','Multiple of 3 Tap',`<p id="w30m3Q">Is the number a multiple of 3?</p>`+btn('w30m3Start()','▶ Start')+btn('w30m3(1)','Yes, multiple of 3')+btn('w30m3(0)','No')+out('w30m3O')),
card('w30gcountmoons','🌙','Count the Moons',`<p id="w30cmQ">How many 🌙 are in the row?</p><input id="w30cmI" type="number" inputmode="numeric" aria-label="Count" placeholder="Count">`+btn('w30cmNew()','▶ New row')+btn('w30cmCheck()','Check')+out('w30cmO')),
card('w30gadd10','🔟','Add Ten Sprint',`<p id="w30a10Q">Add 10 to the number.</p><input id="w30a10I" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w30a10New()','▶ New number')+btn('w30a10Check()','Check')+out('w30a10O')),
card('w30gcapitalcity','🏙️','Capital City Pick',`<p id="w30ccQ">Which is the capital?</p><div id="w30ccB"></div>`+btn('w30cc()','▶ Start')+out('w30ccO')),
card('w30goddword','🔍','Odd Word Out',`<p id="w30owQ">Which word does not belong?</p><div id="w30owB"></div>`+btn('w30ow()','▶ Start')+out('w30owO')),
card('w30gdouble','👯','Double the Number',`<p id="w30dbQ">Double the number.</p><input id="w30dbI" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w30dbNew()','▶ New number')+btn('w30dbCheck()','Check')+out('w30dbO')),
card('w30ghalf','🍕','Half the Number',`<p id="w30hfQ">Half the number.</p><input id="w30hfI" type="number" inputmode="numeric" aria-label="Answer" placeholder="Answer">`+btn('w30hfNew()','▶ New number')+btn('w30hfCheck()','Check')+out('w30hfO')),
card('w30ganimalbaby','🐣','Baby Animal Name',`<p id="w30abQ">What is the baby called?</p><div id="w30abB"></div>`+btn('w30ab()','▶ Start')+out('w30abO')),
card('w30gchange1000','💴','Change From ₹1000',`<p id="w30chQ">You pay with ₹1000. How much change?</p><input id="w30chI" type="number" inputmode="numeric" aria-label="Change" placeholder="Change ₹">`+btn('w30chNew()','▶ New bill')+btn('w30chCheck()','Check')+out('w30chO')),
card('w30gmonthdays','📅','Days in the Month',`<p id="w30mdQ">How many days does the month have?</p><div id="w30mdB"></div>`+btn('w30md()','▶ Start')+out('w30mdO'))
].join('')+`</div><script>
function w30o(id,t){document.getElementById(id).textContent=t}
function w30opts(boxId,opts,ans,outId,scoreRef){var box=document.getElementById(boxId);box.innerHTML='';opts.forEach(function(o){var b=document.createElement('button');b.className='u-btn';b.textContent=o;b.onclick=function(){if(String(o)===String(ans)){scoreRef.n++;w30o(outId,'✅ Correct! Score '+scoreRef.n)}else w30o(outId,'❌ Answer was '+ans+'. Score '+scoreRef.n)};box.appendChild(b)})}
var w30m3N=0,w30m3S=0;
function w30m3Start(){w30m3N=3+Math.floor(Math.random()*297);w30o('w30m3Q','Is '+w30m3N+' a multiple of 3?')}
function w30m3(call){if(!w30m3N){w30o('w30m3O','Press Start first.');return}var yes=w30m3N%3===0?1:0;if(yes===call){w30m3S++;w30o('w30m3O','✅ '+w30m3N+(yes?' is':' is not')+' a multiple of 3. Score '+w30m3S)}else w30o('w30m3O','❌ '+w30m3N+(yes?' is':' is not')+' a multiple of 3. Score '+w30m3S);w30m3Start()}
var w30cmN=0;
function w30cmNew(){w30cmN=3+Math.floor(Math.random()*10);var row=[];for(var i=0;i<w30cmN;i++)row.push('🌙');for(var j=0;j<3;j++)row.push('⭐');row.sort(function(){return Math.random()-.5});w30o('w30cmQ','How many 🌙?  '+row.join(''));document.getElementById('w30cmI').value='';w30o('w30cmO','')}
function w30cmCheck(){var v=parseInt(document.getElementById('w30cmI').value,10);w30o('w30cmO',v===w30cmN?'🎉 Correct — '+w30cmN+' moons!':'❌ There were '+w30cmN+' moons.')}
var w30a10N=0;
function w30a10New(){w30a10N=11+Math.floor(Math.random()*989);w30o('w30a10Q','What is '+w30a10N+' + 10?');document.getElementById('w30a10I').value='';w30o('w30a10O','')}
function w30a10Check(){var v=parseInt(document.getElementById('w30a10I').value,10);w30o('w30a10O',v===w30a10N+10?'🎉 Correct — '+(w30a10N+10)+'!':'❌ It is '+(w30a10N+10)+'.')}
var W30CC=[['Rajasthan','Jaipur'],['Maharashtra','Mumbai'],['Karnataka','Bengaluru'],['Tamil Nadu','Chennai'],['West Bengal','Kolkata'],['Gujarat','Gandhinagar'],['Punjab','Chandigarh'],['Kerala','Thiruvananthapuram'],['Uttar Pradesh','Lucknow'],['Madhya Pradesh','Bhopal']];var w30ccS={n:0};
function w30cc(){var p=W30CC[Math.floor(Math.random()*W30CC.length)];w30o('w30ccQ','What is the capital of '+p[0]+'?');var opts=[p[1]];while(opts.length<4){var o=W30CC[Math.floor(Math.random()*W30CC.length)][1];if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(){return Math.random()-.5});w30opts('w30ccB',opts,p[1],'w30ccO',w30ccS)}
var W30OW=[[['Apple','Banana','Mango','Carrot'],'Carrot'],[['Dog','Cat','Horse','Eagle'],'Eagle'],[['Red','Blue','Green','Monday'],'Monday'],[['Cricket','Football','Hockey','Chessboard'],'Chessboard'],[['River','Lake','Ocean','Mountain'],'Mountain'],[['Pen','Pencil','Eraser','Spoon'],'Spoon'],[['Bus','Train','Bicycle','Aeroplane'],'Bicycle'],[['Rose','Lotus','Sunflower','Mango tree'],'Mango tree']];var w30owS={n:0};
function w30ow(){var p=W30OW[Math.floor(Math.random()*W30OW.length)];w30o('w30owQ','Which word does not belong?');var opts=p[0].slice().sort(function(){return Math.random()-.5});w30opts('w30owB',opts,p[1],'w30owO',w30owS)}
var w30dbN=0;
function w30dbNew(){w30dbN=6+Math.floor(Math.random()*495);w30o('w30dbQ','What is double of '+w30dbN+'?');document.getElementById('w30dbI').value='';w30o('w30dbO','')}
function w30dbCheck(){var v=parseInt(document.getElementById('w30dbI').value,10);w30o('w30dbO',v===w30dbN*2?'🎉 Correct — '+(w30dbN*2)+'!':'❌ Double is '+(w30dbN*2)+'.')}
var w30hfN=0;
function w30hfNew(){w30hfN=(6+Math.floor(Math.random()*495))*2;w30o('w30hfQ','What is half of '+w30hfN+'?');document.getElementById('w30hfI').value='';w30o('w30hfO','')}
function w30hfCheck(){var v=parseInt(document.getElementById('w30hfI').value,10);w30o('w30hfO',v===w30hfN/2?'🎉 Correct — '+(w30hfN/2)+'!':'❌ Half is '+(w30hfN/2)+'.')}
var W30AB=[['dog','Puppy'],['cat','Kitten'],['cow','Calf'],['horse','Foal'],['duck','Duckling'],['frog','Tadpole'],['sheep','Lamb'],['goat','Kid'],['lion','Cub'],['hen','Chick']];var w30abS={n:0};
function w30ab(){var p=W30AB[Math.floor(Math.random()*W30AB.length)];w30o('w30abQ','What is a baby '+p[0]+' called?');var opts=[p[1]];while(opts.length<4){var o=W30AB[Math.floor(Math.random()*W30AB.length)][1];if(opts.indexOf(o)<0)opts.push(o)}opts.sort(function(){return Math.random()-.5});w30opts('w30abB',opts,p[1],'w30abO',w30abS)}
var w30chBill=0;
function w30chNew(){w30chBill=105+Math.floor(Math.random()*890);w30o('w30chQ','Bill is ₹'+w30chBill+'. You pay ₹1000. Change?');document.getElementById('w30chI').value='';w30o('w30chO','')}
function w30chCheck(){var v=parseInt(document.getElementById('w30chI').value,10);w30o('w30chO',v===1000-w30chBill?'🎉 Correct — ₹'+(1000-w30chBill)+' change!':'❌ Change is ₹'+(1000-w30chBill)+'.')}
var W30MD=[['January',31],['February (non-leap year)',28],['March',31],['April',30],['May',31],['June',30],['July',31],['August',31],['September',30],['October',31],['November',30],['December',31]];var w30mdS={n:0};
function w30md(){var p=W30MD[Math.floor(Math.random()*W30MD.length)];w30o('w30mdQ','How many days are in '+p[0]+'?');w30opts('w30mdB',[28,30,31],p[1],'w30mdO',w30mdS)}
</script>`;

/* ---- Wave 101: Learn +10 ---- */
const LEARN_LIST=[
["cashflow","💵","Accountancy: Cash Flow Statement",[["Cash flow from operating activities relates to…?",["Main business operations","Buying machinery","Issuing shares"],0],["Depreciation is added back because it is…?",["A non-cash expense","A cash expense","A liability"],0],["Dividend paid is shown under…?",["Financing activities","Operating activities","Investing activities"],0]]],
["correlation2","📈","Statistics: Correlation Basics",[["Correlation coefficient ranges between…?",["-1 and +1","0 and 100","-10 and +10"],0],["Perfect positive correlation value is…?",["+1","0","-1"],0],["Scatter diagram shows…?",["Relationship between two variables","Only averages","Time trend only"],0]]],
["marketforms","🏪","Economics: Market Forms",[["Perfect competition has…?",["Many buyers and sellers","One seller","Two sellers"],0],["Monopoly means…?",["Single seller","Many sellers","No seller"],0],["In oligopoly, firms are…?",["Few and interdependent","Countless","Always government owned"],0]]],
["entrepreneurship","🚀","Business: Entrepreneurship",[["An entrepreneur mainly…?",["Takes risk to start a venture","Avoids all risk","Only lends money"],0],["A startup pitch should clearly state…?",["Problem and solution","Only the logo colour","Founder's age"],0],["Bootstrapping means funding a business with…?",["Own savings and revenue","Only bank loans","Government grants only"],0]]],
["gravitation2","🌍","Physics: Gravitation (Free Fall)",[["Value of g on Earth is about…?",["9.8 m/s²","1.6 m/s²","25 m/s²"],0],["Weight of a body on the Moon is…?",["About one-sixth of Earth weight","Same as Earth","Zero"],0],["Free fall acceleration does not depend on…?",["Mass of the falling body","Value of g","Planet"],0]]],
["periodic","🧪","Chemistry: Periodic Table (Groups & Periods)",[["Elements in the same group have similar…?",["Chemical properties","Atomic masses","Colours"],0],["The modern periodic table is based on…?",["Atomic number","Atomic mass only","Discovery year"],0],["Noble gases are in group…?",["18","1","17"],0]]],
["nutrition2","🥗","Biology: Nutrition & Health",[["Which vitamin is made in skin with sunlight?",["Vitamin D","Vitamin C","Vitamin B12"],0],["Iron deficiency commonly causes…?",["Anaemia","Night blindness","Scurvy"],0],["A balanced diet contains…?",["All nutrients in right proportion","Only proteins","Only carbohydrates"],0]]],
["internetbasics","🌐","Computer: Internet Basics (Web & HTTPS)",[["WWW stands for…?",["World Wide Web","World Web Window","Wide World Web"],0],["A browser is used to…?",["View web pages","Print only","Store electricity"],0],["HTTPS is safer than HTTP because it…?",["Encrypts data","Loads ads","Uses no server"],0]]],
["constitution2","🏛️","Civics: Indian Constitution (Preamble & Rights)",[["The Constitution of India came into force on…?",["26 January 1950","15 August 1947","26 November 1949"],0],["Fundamental Rights are in which part?",["Part III","Part I","Part X"],0],["The Preamble declares India as…?",["Sovereign, socialist, secular, democratic republic","Monarchy","Theocracy"],0]]],
["hindikriya","🗣️","Hindi: Kriya (Verb)",[["'Ram khel raha hai' me kriya hai…?",["Khel raha hai","Ram","Hai keval"],0],["Kriya batati hai…?",["Kaam ya hona","Naam","Gunn"],0],["'Sita gaana gaati hai' me kriya…?",["Gaati hai","Sita","Gaana"],0]]]
];
const LEARN=CSS+`<div class="card"><h2>🆕 10 more activities — cash flow, market forms, kriya &amp; more</h2><p>Quick practice with instant checking. Commerce topics match Class 11–12 foundations.</p><div class="u-grid">`+quizCards(LEARN_LIST,'w30l')+`</div></div>`+quizScript(LEARN_LIST,'w30l');

/* ---- Wave 102: Assistants +10 = 70 ---- */
const ASSIST_SPECS=[
['getwell','🌸','Get Well Soon Message','Name + relation, e.g. Aarav, my classmate'],
['anniversary','💑','Anniversary Wish Writer','Couple + years, e.g. Uncle and Aunty, 25 years'],
['newjob','💼','New Job Congratulations','Person + job, e.g. Priya, bank clerk'],
['retirement','🌅','Retirement Wish Writer','Person + years of service, e.g. Sharma sir, 35 years'],
['housewarming','🏡','Housewarming Wish','Family + city, e.g. Gupta family, Jaipur'],
['babyshower','👶','New Baby Congratulations','Parents + baby name if known, e.g. Rohit and Neha'],
['examwish','🍀','Exam Good Luck Message','Student + exam, e.g. Kabir, Class 12 boards'],
['travelwish','✈️','Safe Journey Message','Person + place, e.g. Didi, Delhi'],
['sorry','🙏','Apology Message Helper','Person + mistake, e.g. my friend, forgot your birthday'],
['invitation2','💌','Event Invitation Text','Event + date/place, e.g. birthday party, Sunday 6 pm at home']
];
const ASSIST=CSS+`<div class="card"><h2>🆕 10 more assistants — 70 total</h2><p>Honest rule-based helpers on your device, not an LLM. Edit the output before using it.</p><div class="u-grid">`+ASSIST_SPECS.map(function(s){
 return card('w30a'+s[0],s[1],s[2],`<textarea id="w30a${s[0]}I" rows="3" aria-label="${s[2]} input" placeholder="${s[3]}"></textarea>`+btn("w30assist('"+s[0]+"')",'✨ Generate')+out('w30a'+s[0]+'O'));
}).join('')+`</div></div><script>
function w30assist(id){var v=document.getElementById('w30a'+id+'I').value.trim()||'your topic';var parts=v.split(/[,—-]/).map(function(s){return s.trim()}).filter(Boolean);var a=parts[0]||v,b=parts.slice(1).join(', ');var cap=function(s){return s.charAt(0).toUpperCase()+s.slice(1)};var out='';
if(id==='getwell')out='🌸 Get well soon, '+cap(a)+'!\\n\\nWishing you a speedy recovery and lots of rest'+(b?' — take good care, '+b:'')+'. We are all thinking of you and hope to see you healthy and smiling very soon. 💐';
else if(id==='anniversary')out='💑 Happy Anniversary, '+cap(a)+'!\\n\\n'+(b?'Congratulations on '+b+' of togetherness. ':'')+'May your love keep growing stronger with every year. Wishing you health, laughter and many more happy years together. 🎉';
else if(id==='newjob')out='💼 Congratulations, '+cap(a)+'!\\n\\nHeartiest congratulations on your new job'+(b?' as '+b:'')+'. Your hard work has paid off. Wishing you great success and growth in this new chapter! 🌟';
else if(id==='retirement')out='🌅 Happy Retirement, '+cap(a)+'!\\n\\nThank you for your dedication'+(b?' over '+b:'')+'. May this new chapter bring you rest, travel, family time and everything you postponed. You have earned it. 🙏';
else if(id==='housewarming')out='🏡 Congratulations, '+cap(a)+'!\\n\\nWarmest wishes on your new home'+(b?' in '+b:'')+'. May it be filled with laughter, good food and happy memories. Wishing you peace and prosperity in every corner. 🪔';
else if(id==='babyshower')out='👶 Congratulations, '+cap(a)+'!\\n\\nWelcome to the world, little one'+(b?' — '+b:'')+'! Wishing the baby good health and the parents lots of sleep, joy and beautiful first moments. 🎉';
else if(id==='examwish')out='🍀 All the best, '+cap(a)+'!\\n\\nGood luck for your exam'+(b?' ('+b+')':'')+'. Stay calm, read questions carefully, and trust your preparation. You have got this! 💪';
else if(id==='travelwish')out='✈️ Safe journey, '+cap(a)+'!\\n\\nHave a comfortable and safe trip'+(b?' to '+b:'')+'. Take care, enjoy, and let us know when you reach. Happy travels! 🧳';
else if(id==='sorry')out='Dear '+cap(a)+',\\n\\nI am truly sorry'+(b?' that I '+b:'')+'. It was my mistake and I understand how you must have felt. Please forgive me — I will be more careful. 🙏\\n\\n[Your name]';
else if(id==='invitation2')out='💌 You are invited!\\n\\nWe warmly invite you to our '+a+(b?' — '+b:'')+'. Your presence will make the occasion special. Please join us and bless us with your company.\\n\\nRSVP: [your number]';
document.getElementById('w30a'+id+'O').textContent=out;}
</script>`;

function apply(seoAdd,SEO_PAGES){
  const t=SEO_PAGES['/tools/'];
  if(t&&!(t.extra||'').includes('560 total')){
    t.extra=(t.extra||'')+TOOLS;
    t.title='Free Online Tools — 560 Calculators & Utilities | ZEProX';
    t.h1='🛠️ ZEProX Tools — 560 free everyday tools';
    t.desc='560 free on-device tools with instant search filter: notebook cost per page, uniform and tiffin cost per school day, train and bus fare per km, tuition fee per class, cycling to school savings, library cost per book and earbuds cost per hour. No login.';
  }
  const g=SEO_PAGES['/games/'];
  if(g&&!(g.extra||'').includes('380 total')){
    g.extra=(g.extra||'')+GAMES;
    g.title='Free Browser Games — 380 Playable Games | ZEProX';
    g.h1='🎮 ZEProX Games — 380 free playable games';
    g.desc='380 free browser games with instant search filter: multiple of 3 tap, count the moons, add ten sprint, capital city pick, odd word out, double and half the number, baby animal name, change from ₹1000 and days in the month. No download, no login, no gambling.';
  }
  const l=SEO_PAGES['/learn/'];
  if(l&&!(l.extra||'').includes('Accountancy: Cash Flow Statement'))l.extra=(l.extra||'')+LEARN;
  const a=SEO_PAGES['/assistants/'];
  if(a&&!(a.extra||'').includes('70 total')){
    a.extra=(a.extra||'')+ASSIST;
    a.title='ZEProX AI Assistants — 70 Instant On-Device Helpers';
    a.h1='🤖 AI Assistants — 70 instant helpers';
    a.desc='70 free instant assistants on your device: get well soon, anniversary, new job, retirement, housewarming, new baby, exam good luck, safe journey, apology and invitation messages. Honest rule-based helpers, not an LLM.';
  }
  const ai=SEO_PAGES['/ai/'];
  if(ai&&ai.extra)ai.extra=ai.extra.replace(/60 instant assistants/g,'70 instant assistants').replace(/60 free instant assistants/g,'70 free instant assistants');
  const d=SEO_PAGES['/discover/'];
  if(d&&d.extra)d.extra=d.extra.replace(/370 games/g,'380 games').replace(/540 on-device tools/g,'560 on-device tools').replace(/540 everyday tools/g,'560 everyday tools').replace(/540 free tools/g,'560 free tools');
  if(d&&d.intro)d.intro=d.intro.map(function(x){return x.replace(/\d+ games/g,'380 games').replace(/\d+ free tools/g,'560 free tools')});
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-w30'))s.extra=(s.extra||'')+`<script>/*zx-search-w30*/try{IDX.push({t:'Tools — 560 free tools',u:'/tools/'},{t:'Games — 380 playable games',u:'/games/'},{t:'AI Assistants — 70 instant helpers',u:'/assistants/'},{t:'Tuition fee per class calculator',u:'/tools/#w30tuitionperclass'},{t:'Train fare per km calculator',u:'/tools/#w30trainperkm'},{t:'Capital city pick game',u:'/games/#w30gcapitalcity'},{t:'Exam good luck message writer',u:'/assistants/#w30aexamwish'},{t:'Cash flow statement quiz',u:'/learn/#w30lcashflow'});if(typeof render==='function')render('');}catch(e){}</script>`;
}
module.exports={apply};
