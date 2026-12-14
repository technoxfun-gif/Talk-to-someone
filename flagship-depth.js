'use strict';
/*
 * ZEProX Infinity3 Wave3 Task3 — flagship depth (STAGING, not deployed).
 *
 * Learn (all 10 flagship /learn/<slug>/ pages): structured lesson
 * (goal -> understand -> worked example -> check questions), mistake
 * review, and Leitner spaced repetition. Progress lives ONLY in the
 * visitor's localStorage (zx-learn-v1:<slug>); nothing is uploaded.
 * The learning panel contains no chat links or stranger-contact CTAs —
 * education stays separate from the 18+ chat surfaces.
 *
 * Games (5 flagship pages: 2048, memory-match, word-scramble, sudoku,
 * snake): difficulty that really changes the game (spawn odds / pairs
 * + hide speed / word length / blanks / snake speed), levels, best
 * score + wins, save/resume and a sound toggle, all persisted in
 * localStorage (zx-game-v1:<slug>). Depth script runs AFTER the
 * extracted hub card script and wraps/redefines only that game's own
 * functions; the other 10 game flagships are untouched.
 *
 * Pure helpers below are exported for node tests and embedded verbatim
 * into the client script (Function#toString), so tested logic is the
 * shipped logic.
 */

var SRS_INTERVALS_DAYS = [0, 1, 3, 7, 14]; // Leitner boxes 1..5
function srsNext(box, correct, now) {
  var b = correct ? Math.min(5, (box || 1) + 1) : 1;
  return { box: b, due: now + SRS_INTERVALS_DAYS[b - 1] * 86400000 };
}
function gameLevel(slug, stats) {
  stats = stats || {};
  if (slug === '2048') { var t = stats.bestTile || 0; return t >= 1024 ? 5 : t >= 512 ? 4 : t >= 256 ? 3 : t >= 128 ? 2 : 1; }
  if (slug === 'snake') return Math.min(10, 1 + Math.floor(Math.max(0, (stats.best || 0) - 2) / 5));
  if (slug === 'word-scramble') return Math.min(10, 1 + Math.floor((stats.best || 0) / 5));
  return Math.min(10, 1 + (stats.wins || 0)); // memory-match, sudoku: one level per win/solve
}
var DIFFICULTY = {
  '2048': { easy: { fourProb: 0.05, label: 'Easy — 4-tiles spawn rarely (5%)' }, normal: { fourProb: 0.10, label: 'Normal — 4-tiles spawn 10% of the time' }, hard: { fourProb: 0.25, label: 'Hard — 4-tiles spawn often (25%)' } },
  'memory-match': { easy: { pairs: 6, hideMs: 900, label: 'Easy — 6 pairs, slow hide' }, normal: { pairs: 8, hideMs: 650, label: 'Normal — 8 pairs' }, hard: { pairs: 8, hideMs: 350, label: 'Hard — 8 pairs, fast hide' } },
  'word-scramble': { easy: { maxLen: 6, label: 'Easy — words up to 6 letters' }, normal: { maxLen: 7, label: 'Normal — words up to 7 letters' }, hard: { minLen: 7, label: 'Hard — 7+ letter words' } },
  'sudoku': { easy: { blanks: 6, label: 'Easy — 6 blanks' }, normal: { blanks: 8, label: 'Normal — 8 blanks' }, hard: { blanks: 11, label: 'Hard — 11 blanks' } },
  'snake': { easy: { ms: 220, label: 'Easy — slow snake' }, normal: { ms: 160, label: 'Normal speed' }, hard: { ms: 110, label: 'Hard — fast snake' } },
};
var GAME_SLUGS = Object.keys(DIFFICULTY);

/* Per-lesson content: goal, concept, worked example, common mistake,
 * 4 check questions [question, [options], answerIndex, why]. */
var LEARN = {
'vocabulary-flashcards': { goal: 'Recall word meanings from memory instead of recognising them on sight.',
  concept: 'Active recall beats re-reading: look at the word, say the meaning aloud BEFORE revealing it, then check. Words you miss return sooner (spaced repetition below); words you know return after longer gaps.',
  worked: 'Card: "resilient". Recall first: "able to bounce back". Reveal: "able to recover quickly" — a match, so this word moves to a longer review gap.',
  mistake: 'Flipping the card instantly and nodding along — recognition feels like knowledge but fades within a day.',
  q: [['"Serene" means…', ['Calm and peaceful', 'Very loud', 'Bright and clear'], 0, 'Serene = calm and peaceful; "bright and clear" is vivid.'],
      ['"Candid" means…', ['Very old', 'Honest and direct', 'Not proud'], 1, 'Candid = honest and direct.'],
      ['Which word means "exact"?', ['Rapid', 'Humble', 'Precise'], 2, 'Precise = exact; rapid = very fast, humble = not proud.'],
      ['"Ancient" is the opposite of…', ['Modern', 'Brave', 'Curious'], 0, 'Ancient = very old, the opposite of modern.']] },
'maths-practice': { goal: 'Compute two-digit addition, subtraction and multiplication accurately without a calculator.',
  concept: 'Break hard sums into friendly parts: 47 + 38 = 47 + 30 + 8. For multiplication, split one number: 23 × 6 = 20×6 + 3×6 = 120 + 18 = 138. Subtraction can be checked by adding back.',
  worked: '56 − 29: 56 − 30 = 26, then add back the extra 1 → 27. Check: 27 + 29 = 56 ✓.',
  mistake: 'Borrowing errors in subtraction (e.g. 52 − 38 = 24). The add-back check catches these instantly.',
  q: [['47 + 38 = ?', ['75', '85', '95'], 1, '47 + 30 = 77, + 8 = 85.'],
      ['52 − 38 = ?', ['14', '24', '16'], 0, '52 − 40 = 12, add back 2 → 14. Check: 14 + 38 = 52.'],
      ['23 × 6 = ?', ['126', '132', '138'], 2, '20×6 = 120 and 3×6 = 18, total 138.'],
      ['9 × 12 = ?', ['108', '96', '118'], 0, '9×10 + 9×2 = 90 + 18 = 108.']] },
'typing-practice': { goal: 'Type accurately first; speed follows accuracy.',
  concept: 'Keep eyes on the sentence, not the keyboard, and use the same finger for the same key every time. Words-per-minute here = words ÷ minutes, and a sentence only counts as perfect when every character matches.',
  worked: '"Practice makes progress every single day" is 6 words. Typed perfectly in 12 seconds (0.2 min): 6 ÷ 0.2 = 30 wpm.',
  mistake: 'Rushing and fixing errors with backspace — one error usually costs more time than typing 10% slower.',
  q: [['10 words typed in 30 seconds is…', ['10 wpm', '20 wpm', '30 wpm'], 1, '30 s = 0.5 min, so 10 ÷ 0.5 = 20 wpm.'],
      ['Best way to get faster?', ['Look at keys', 'Accuracy first, eyes on text', 'Use two fingers only'], 1, 'Consistent finger placement + accuracy builds speed safely.'],
      ['A sentence counts as "Perfect" when…', ['It is fast', 'Every character matches exactly', 'Most words match'], 1, 'The checker compares the whole sentence exactly.'],
      ['Home-row keys for the left hand are…', ['ASDF', 'QWER', 'ZXCV'], 0, 'Left fingers rest on A S D F, right on J K L ;.']] },
'general-knowledge-quiz': { goal: 'Build reliable general knowledge and learn from every miss.',
  concept: 'For each miss, note WHY the correct answer is right — a fact with a reason sticks far better than a fact alone. The mistake review below re-asks exactly the questions you missed.',
  worked: '"Red Planet" → Mars, because its iron-rich dust is rusty red. The reason (rust) makes the answer unforgettable.',
  mistake: 'Guessing the most familiar option (e.g. Venus for "Red Planet" because it is famous) instead of recalling the distinguishing fact.',
  q: [['Which planet is called the Red Planet?', ['Venus', 'Mars', 'Jupiter'], 1, 'Mars looks red from iron-oxide (rust) dust.'],
      ['Water is made of hydrogen and…', ['Carbon', 'Oxygen', 'Nitrogen'], 1, 'H₂O = two hydrogen + one oxygen.'],
      ['How many continents are there (common model)?', ['5', '6', '7'], 2, 'Seven: Africa, Antarctica, Asia, Europe, North America, Oceania/Australia, South America.'],
      ['Which is the largest ocean?', ['Atlantic', 'Indian', 'Pacific'], 2, 'The Pacific covers about a third of Earth’s surface.']] },
'geography-quiz': { goal: 'Know world capitals — including the trick ones exams love.',
  concept: 'Capitals are often NOT the biggest city: they were chosen for history or compromise. Learn each capital with its story and it stops being a trap.',
  worked: 'Australia → Canberra (not Sydney): built as a compromise between rival Sydney and Melbourne. Canada → Ottawa (not Toronto) for a similar reason.',
  mistake: 'Picking the largest/most famous city (Sydney, Toronto, Zurich) instead of the actual capital.',
  q: [['Capital of Japan?', ['Seoul', 'Tokyo', 'Beijing'], 1, 'Tokyo is Japan’s capital; Seoul is South Korea, Beijing is China.'],
      ['Capital of Australia?', ['Sydney', 'Perth', 'Canberra'], 2, 'Canberra was purpose-built as the capital.'],
      ['Capital of Canada?', ['Toronto', 'Ottawa', 'Vancouver'], 1, 'Ottawa, not the larger Toronto.'],
      ['The Sahara is…', ['A rainforest', 'The largest hot desert', 'A mountain range'], 1, 'The Sahara in North Africa is the largest hot desert.']] },
'english-speaking-practice': { goal: 'Speak everyday English sentences smoothly and politely.',
  concept: 'Listen first, then shadow: repeat immediately after the audio, copying rhythm and stress, not just words. Short polite frames ("Could you please…?", "That sounds interesting, tell me more") cover most real conversations.',
  worked: '"Could you please speak a little slower?" — stress PLEASE and SLOW-er. This one frame works in shops, classes and calls.',
  mistake: 'Translating word-by-word from your first language, which produces unnatural order. Learn whole frames instead.',
  q: [['Most polite way to ask for repetition?', ['Speak slow!', 'Could you please speak a little slower?', 'What?'], 1, '"Could you please…?" is the polite request frame.'],
      ['"Nice to meet you" is used…', ['When leaving', 'When first meeting someone', 'When apologising'], 1, 'It is a first-meeting greeting.'],
      ['"That sounds interesting, tell me more" shows…', ['Boredom', 'Interest and encouragement', 'Disagreement'], 1, 'It invites the speaker to continue.'],
      ['Shadowing means…', ['Reading silently', 'Repeating right after the audio, copying rhythm', 'Writing sentences'], 1, 'Shadowing trains pronunciation and fluency together.']] },
'html-css-js-playground': { goal: 'Understand the three layers of a web page: HTML structure, CSS style, JavaScript behaviour.',
  concept: 'HTML says WHAT is on the page (heading, button), CSS says how it LOOKS (colour, size), JavaScript says what it DOES (react to clicks). The preview here is sandboxed, so experiments cannot affect this site or your data.',
  worked: '<h2 style="color:#F0C419">Hello</h2> is structure + inline style. Adding onclick="this.textContent=\'Clicked!\'" adds behaviour.',
  mistake: 'Forgetting to close a tag (</h2>) — the browser then nests everything after it inside the heading.',
  q: [['Which language controls how a page LOOKS?', ['HTML', 'CSS', 'JavaScript'], 1, 'CSS = style: colours, layout, fonts.'],
      ['A heading is written as…', ['<h2>Title</h2>', '[h2]Title[/h2]', '{h2}Title{/h2}'], 0, 'HTML tags use angle brackets with a closing tag.'],
      ['JavaScript is used to…', ['Style text', 'React to clicks and change the page', 'Store images'], 1, 'JS adds behaviour/interactivity.'],
      ['The sandbox preview means your code…', ['Runs on ZEProX servers', 'Is isolated from this page and your data', 'Is saved forever'], 1, 'Sandboxed iframe = isolated from the parent page.']] },
'science-quiz': { goal: 'Recall core school science facts with the reason behind each.',
  concept: 'Attach a mechanism to every fact: plants make food BY photosynthesis USING sunlight, water and CO₂. Mechanisms survive exam pressure; bare facts do not.',
  worked: '"Force is measured in newtons" — because F = ma, and 1 newton accelerates 1 kg by 1 m/s². The unit follows from the formula.',
  mistake: 'Confusing units (joule = energy, watt = power, newton = force) — always ask "what quantity is this?"',
  q: [['SI unit of force is…', ['Joule', 'Newton', 'Watt'], 1, 'Force → newton; joule is energy, watt is power.'],
      ['Plants make food by…', ['Respiration', 'Photosynthesis', 'Evaporation'], 1, 'Photosynthesis uses sunlight + water + CO₂.'],
      ['Water boils at (sea level)…', ['90°C', '100°C', '120°C'], 1, '100°C at standard atmospheric pressure.'],
      ['Which gas do humans need to breathe?', ['Carbon dioxide', 'Nitrogen', 'Oxygen'], 2, 'Oxygen powers cellular respiration.']] },
'multiplication-tables': { goal: 'Recall multiplication tables instantly, in any order.',
  concept: 'Tables are repeated addition with patterns: the 9-table digits sum to 9 (18, 27, 36…), and ×5 always ends in 0 or 5. Learn patterns, then drill mixed order so recall is not position-based.',
  worked: '7 × 8: 7×4 = 28, double it → 56. Doubling from a known fact beats counting from 7×1 every time.',
  mistake: 'Only reciting in order (7, 14, 21…) — exams ask out of order, so practise shuffled questions.',
  q: [['7 × 8 = ?', ['54', '56', '63'], 1, '7×4=28, doubled = 56.'],
      ['9 × 7 = ?', ['63', '72', '56'], 0, '9-table: 6+3=9 ✓, answer 63.'],
      ['12 × 6 = ?', ['66', '72', '84'], 1, '10×6 + 2×6 = 60 + 12 = 72.'],
      ['15 × 4 = ?', ['45', '60', '75'], 1, '15×2=30, doubled = 60.']] },
'hindi-vocabulary-quiz': { goal: 'Learn everyday Hindi words with Devanagari recognition.',
  concept: 'Learn words inside tiny phrases: पानी चाहिए (paani chaahiye = "I need water") sticks better than पानी alone. Read the Devanagari aloud each time to build script recognition.',
  worked: 'धन्यवाद (dhanyavaad) = thank you. Use it after any help and the word becomes automatic within days.',
  mistake: 'Only reading the Roman transliteration — then real signs and menus in Devanagari stay unreadable.',
  q: [['पानी (paani) means…', ['Fire', 'Water', 'Food'], 1, 'पानी = water.'],
      ['धन्यवाद (dhanyavaad) means…', ['Hello', 'Sorry', 'Thank you'], 2, 'धन्यवाद = thank you.'],
      ['किताब (kitaab) means…', ['Book', 'Pen', 'School'], 0, 'किताब = book.'],
      ['दोस्त (dost) means…', ['Enemy', 'Friend', 'Brother'], 1, 'दोस्त = friend.']] },
};

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

var DEPTH_CSS = '<style>.zx-depth{border:1px solid rgba(255,255,255,.2);border-radius:18px;padding:16px;margin:16px 0;max-width:560px}'
  + '.zx-depth h2{margin:0 0 8px}.zx-depth h3{margin:14px 0 6px}.zx-depth .u-btn{min-height:44px}'
  + '.zx-depth select{font-size:16px;padding:10px;border-radius:10px;margin:4px 4px 4px 0}'
  + '.zx-depth .zx-opt{display:block;width:100%;text-align:left;margin:6px 0}'
  + '.zx-depth .zx-note{opacity:.85;font-size:.92em}</style>';

function learnExtra(slug) {
  var L = LEARN[slug];
  if (!L) return '';
  var data = JSON.stringify({ slug: slug, q: L.q });
  var html = DEPTH_CSS
    + '<section class="zx-depth" id="zxLearn" aria-label="Structured lesson">'
    + '<h2>Structured lesson</h2>'
    + '<p class="zx-note">Learning area only — no chat or strangers here. Your progress, mistakes and review schedule are saved only on this device (localStorage), never uploaded.</p>'
    + '<h3>Goal</h3><p>' + esc(L.goal) + '</p>'
    + '<h3>Step 1 · Understand</h3><p>' + esc(L.concept) + '</p>'
    + '<button class="u-btn" onclick="zxLearnSection(0)">Mark Step 1 done</button>'
    + '<h3>Step 2 · Worked example</h3><p>' + esc(L.worked) + '</p>'
    + '<p><strong>Common mistake:</strong> ' + esc(L.mistake) + '</p>'
    + '<button class="u-btn" onclick="zxLearnSection(1)">Mark Step 2 done</button>'
    + '<h3>Step 3 · Check yourself</h3><div id="zxLearnQ"></div>'
    + '<p class="u-out" id="zxLearnFb" role="status"></p>'
    + '<h3>Mistake review</h3><div id="zxLearnMistakes"></div>'
    + '<button class="u-btn" onclick="zxLearnReview(\'mistakes\')">Review my mistakes</button>'
    + '<h3>Spaced repetition</h3><p class="u-out" id="zxLearnDue"></p>'
    + '<button class="u-btn" onclick="zxLearnReview(\'due\')">Review due questions</button>'
    + '<button class="u-btn" onclick="zxLearnReview(\'all\')">Show all check questions</button>'
    + '<p class="u-out" id="zxLearnProg"></p>'
    + '<button class="u-btn" onclick="zxLearnReset()">Reset my progress on this device</button>'
    + '</section>';
  var js = '/*zx-depth*/\nvar ZX_LEARN=' + data + ';\n'
    + 'var SRS_INTERVALS_DAYS=' + JSON.stringify(SRS_INTERVALS_DAYS) + ';\n'
    + 'var srsNext=' + srsNext.toString() + ';\n'
    + LEARN_CLIENT;
  return html + '<script>\n' + js + '\n</script>';
}

var LEARN_CLIENT = [
"function zx$(i){return document.getElementById(i)}",
"var ZX_LKEY='zx-learn-v1:'+ZX_LEARN.slug;",
"function zxLearnLoad(){try{return JSON.parse(localStorage.getItem(ZX_LKEY))||{}}catch(e){return {}}}",
"function zxLearnSave(s){try{localStorage.setItem(ZX_LKEY,JSON.stringify(s))}catch(e){}}",
"var zxLS=zxLearnLoad();zxLS.sections=zxLS.sections||[false,false];zxLS.srs=zxLS.srs||{};zxLS.mistakes=zxLS.mistakes||{};zxLS.correct=zxLS.correct||{};",
"function zxEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')}",
"function zxLearnRender(list){var h='';list.forEach(function(qi){var q=ZX_LEARN.q[qi];h+='<p><strong>'+zxEsc(q[0])+'</strong></p>';q[1].forEach(function(o,oi){h+='<button class=\"u-btn zx-opt\" onclick=\"zxLearnAnswer('+qi+','+oi+')\">'+zxEsc(o)+'</button>'});});zx$('zxLearnQ').innerHTML=h||'<p>Nothing in this queue right now.</p>';zxLearnMeta()}",
"function zxLearnMeta(){var now=Date.now(),due=0,next=null;Object.keys(zxLS.srs).forEach(function(k){var r=zxLS.srs[k];if(r.due<=now)due++;else if(!next||r.due<next)next=r.due});zx$('zxLearnDue').textContent=due?due+' question(s) due for review now.':(next?'Nothing due now. Next review: '+new Date(next).toLocaleDateString()+'.':'Answer the check questions to start your review schedule (gaps grow 1, 3, 7, 14 days as you get them right).');",
"var mk=Object.keys(zxLS.mistakes);zx$('zxLearnMistakes').innerHTML=mk.length?mk.map(function(k){var m=zxLS.mistakes[k],q=ZX_LEARN.q[k];return '<p>✗ '+zxEsc(q[0])+'<br>You chose: '+zxEsc(q[1][m.chosen])+' · Correct: <strong>'+zxEsc(q[1][q[2]])+'</strong><br>'+zxEsc(q[3])+' (missed '+m.count+'×)</p>'}).join(''):'<p>No mistakes saved yet — missed questions will appear here for review.</p>';",
"var done=Object.keys(zxLS.correct).length+(zxLS.sections[0]?1:0)+(zxLS.sections[1]?1:0);zx$('zxLearnProg').textContent='Lesson progress on this device: '+Math.round(done/(ZX_LEARN.q.length+2)*100)+'% ('+Object.keys(zxLS.correct).length+'/'+ZX_LEARN.q.length+' check questions correct)'}",
"function zxLearnAnswer(qi,oi){var q=ZX_LEARN.q[qi],ok=oi===q[2],now=Date.now();var prev=zxLS.srs[qi]||{box:1};var nx=srsNext(prev.box,ok,now);zxLS.srs[qi]={box:nx.box,due:nx.due,seen:(prev.seen||0)+1};if(ok){zxLS.correct[qi]=true;delete zxLS.mistakes[qi]}else{var m=zxLS.mistakes[qi]||{count:0};m.chosen=oi;m.count++;m.ts=now;zxLS.mistakes[qi]=m;delete zxLS.correct[qi]}zxLearnSave(zxLS);zx$('zxLearnFb').textContent=(ok?'✅ Correct. ':'❌ Not quite. ')+q[3]+(ok?' Next review in '+SRS_INTERVALS_DAYS[nx.box-1]+' day(s).':' It stays in your mistake review and returns soon.');zxLearnMeta()}",
"function zxLearnReview(mode){var now=Date.now(),list=[];ZX_LEARN.q.forEach(function(q,qi){if(mode==='all')list.push(qi);else if(mode==='mistakes'&&zxLS.mistakes[qi])list.push(qi);else if(mode==='due'&&zxLS.srs[qi]&&zxLS.srs[qi].due<=now)list.push(qi)});zxLearnRender(list);zx$('zxLearnFb').textContent=list.length?'Showing '+list.length+' question(s): '+(mode==='mistakes'?'your saved mistakes':mode==='due'?'due for spaced review':'all check questions')+'.':'Queue empty — '+(mode==='mistakes'?'no saved mistakes. Well done!':'nothing due yet; come back on the date above.');return list}",
"function zxLearnSection(i){zxLS.sections[i]=!zxLS.sections[i];zxLearnSave(zxLS);zxLearnMeta()}",
"function zxLearnReset(){zxLS={sections:[false,false],srs:{},mistakes:{},correct:{}};try{localStorage.removeItem(ZX_LKEY)}catch(e){}zxLearnRender(ZX_LEARN.q.map(function(_,i){return i}));zx$('zxLearnFb').textContent='Progress cleared on this device.'}",
"zxLearnRender(ZX_LEARN.q.map(function(_,i){return i}));",
].join('\n');

var GAME_GOALS = {
  '2048': 'Level up by reaching bigger tiles: 128 → Level 2, 256 → 3, 512 → 4, 1024 → 5.',
  'memory-match': 'Level up with every completed board. Fewer moves = better best score.',
  'word-scramble': 'Level up every 5 correct words in your best run.',
  'sudoku': 'Level up with every solved puzzle.',
  'snake': 'Level up every 5 extra segments in your best length.',
};

function gameExtra(slug) {
  if (!DIFFICULTY[slug]) return '';
  var opts = ['easy', 'normal', 'hard'].map(function (d) {
    return '<option value="' + d + '">' + esc(DIFFICULTY[slug][d].label) + '</option>';
  }).join('');
  var html = DEPTH_CSS
    + '<section class="zx-depth" id="zxGame" aria-label="Game levels, difficulty and save">'
    + '<h2>Levels, difficulty &amp; save</h2>'
    + '<p>' + esc(GAME_GOALS[slug]) + '</p>'
    + '<p class="zx-note">Difficulty, level, best score, sound choice and your saved game stay only on this device (localStorage).</p>'
    + '<label>Difficulty <select id="zxDiff" onchange="zxGameDifficulty(this.value)">' + opts + '</select></label>'
    + '<button class="u-btn" id="zxSoundBtn" onclick="zxGameSound()">Sound: off</button>'
    + '<p class="u-out" id="zxGameMeta" role="status"></p>'
    + '<button class="u-btn" onclick="zxGameSaveBtn()">Save game</button>'
    + '<button class="u-btn" onclick="zxGameResume()">Resume saved game</button>'
    + '<button class="u-btn" onclick="zxGameReset()">Reset level &amp; save</button>'
    + '</section>';
  var js = '/*zx-depth*/\nvar ZX_GAME=' + JSON.stringify({ slug: slug, diff: DIFFICULTY[slug] }) + ';\n'
    + 'var gameLevel=' + gameLevel.toString() + ';\n'
    + GAME_CLIENT + '\n' + GAME_ADAPTERS[slug] + '\nzxGameInit();';
  return html + '<script>\n' + js + '\n</script>';
}

var GAME_CLIENT = [
"function zx$(i){return document.getElementById(i)}",
"var ZX_GKEY='zx-game-v1:'+ZX_GAME.slug;",
"function zxGameLoad(){try{return JSON.parse(localStorage.getItem(ZX_GKEY))||{}}catch(e){return {}}}",
"var zxGS=zxGameLoad();zxGS.difficulty=ZX_GAME.diff[zxGS.difficulty]?zxGS.difficulty:'normal';zxGS.sound=!!zxGS.sound;zxGS.best=zxGS.best||0;zxGS.wins=zxGS.wins||0;zxGS.plays=zxGS.plays||0;",
"function zxGamePersist(){try{localStorage.setItem(ZX_GKEY,JSON.stringify(zxGS))}catch(e){}}",
"function zxDiffCfg(){return ZX_GAME.diff[zxGS.difficulty]}",
"var zxAudio=null;function zxBeep(f){if(!zxGS.sound)return;try{var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;zxAudio=zxAudio||new AC();var o=zxAudio.createOscillator(),g=zxAudio.createGain();o.frequency.value=f||660;g.gain.value=0.08;o.connect(g);g.connect(zxAudio.destination);o.start();o.stop(zxAudio.currentTime+0.12)}catch(e){}}",
"function zxGameMeta(msg){var lv=gameLevel(ZX_GAME.slug,zxGS);zx$('zxGameMeta').textContent='Level '+lv+' · Difficulty: '+zxGS.difficulty+' · Best: '+zxGS.best+' · Wins/solves: '+zxGS.wins+' · Games: '+zxGS.plays+(zxGS.save?' · Saved game available':' · No saved game yet')+(msg?' — '+msg:'');zx$('zxSoundBtn').textContent='Sound: '+(zxGS.sound?'on':'off');if(zx$('zxDiff'))zx$('zxDiff').value=zxGS.difficulty;return lv}",
"function zxGameRecord(r){if(r.best!=null&&r.best>zxGS.best)zxGS.best=r.best;if(r.bestTile!=null&&r.bestTile>(zxGS.bestTile||0))zxGS.bestTile=r.bestTile;if(r.win){zxGS.wins++;zxBeep(880)}if(r.play)zxGS.plays++;zxGamePersist();zxGameMeta()}",
"function zxGameDifficulty(v){if(!ZX_GAME.diff[v])return;zxGS.difficulty=v;zxGamePersist();zxAdapter.applyDifficulty();zxBeep(520);zxGameMeta('difficulty set to '+v)}",
"function zxGameSound(){zxGS.sound=!zxGS.sound;zxGamePersist();zxGameMeta('sound '+(zxGS.sound?'on':'off'));zxBeep(660)}",
"function zxGameSaveBtn(){var s=zxAdapter.snapshot();if(!s){zxGameMeta('nothing to save yet — start a game first');return}zxGS.save=s;zxGS.savedAt=Date.now();zxGamePersist();zxBeep(740);zxGameMeta('game saved on this device')}",
"function zxGameResume(){if(!zxGS.save){zxGameMeta('no saved game on this device');return}zxAdapter.restore(zxGS.save);zxBeep(740);zxGameMeta('saved game resumed')}",
"function zxGameReset(){zxGS={difficulty:zxGS.difficulty,sound:zxGS.sound,best:0,wins:0,plays:0};zxGamePersist();zxAdapter.applyDifficulty();zxGameMeta('level, best and save cleared')}",
"function zxGameInit(){zxAdapter.init();zxGameMeta()}",
].join('\n');

var GAME_ADAPTERS = {
'2048': [
"var zxOrigMove2048=move2048;",
"spawn48=function(){var e=[];b48.forEach(function(r,y){r.forEach(function(v,x){if(!v)e.push([x,y])})});if(e.length){var p=e[Math.floor(Math.random()*e.length)];b48[p[1]][p[0]]=Math.random()<zxDiffCfg().fourProb?4:2}};",
"move2048=function(dx,dy){var before=sc48;zxOrigMove2048(dx,dy);var mt=Math.max.apply(null,b48.flat());if(sc48>before)zxBeep(600);zxGameRecord({best:sc48,bestTile:mt});zxGS.save={b:b48,s:sc48};zxGamePersist();zxGameMeta()};",
"var zxAdapter={init:function(){if(zxGS.save&&zxGS.save.b){b48=zxGS.save.b;sc48=zxGS.save.s||0;draw48()}},applyDifficulty:function(){},snapshot:function(){return b48?{b:b48,s:sc48}:null},restore:function(s){b48=s.b;sc48=s.s||0;draw48()}};",
].join('\n'),
'memory-match': [
"var zxMemDeck=[],zxMemMatched={};",
"initMem=function(){var cfg=zxDiffCfg();var icons=['🍎','🚀','🎸','⚽','🌙','🐶','🎨','✈️'].slice(0,cfg.pairs);zxMemDeck=icons.concat(icons).sort(function(){return Math.random()-.5});zxMemMatched={};memOpen=[];memDone=0;memMoves=0;zxMemDraw();zx$('mems').textContent='Find all '+cfg.pairs+' pairs'};",
"function zxMemDraw(){$('mem').innerHTML=zxMemDeck.map(function(v,i){var open=zxMemMatched[i];return '<button class=\"u-cell\" data-v=\"'+v+'\" data-i=\"'+i+'\" onclick=\"flipMem(this)\">'+(open?v:'?')+'</button>'}).join('')}",
"flipMem=function(el){if(el.textContent!=='?'||memOpen.length===2)return;el.textContent=el.dataset.v;memOpen.push(el);zxBeep(560);if(memOpen.length===2){memMoves++;if(memOpen[0].dataset.v===memOpen[1].dataset.v){memOpen.forEach(function(e){zxMemMatched[e.dataset.i]=true});memDone++;memOpen=[];zxBeep(780);$('mems').textContent='Pairs '+memDone+'/'+zxDiffCfg().pairs+' · moves '+memMoves;if(memDone===zxDiffCfg().pairs){$('mems').textContent='🎉 Finished in '+memMoves+' moves!';zxGameRecord({win:true,best:Math.max(zxGS.best,100-memMoves)})}}else{var pair=memOpen;memOpen=[];setTimeout(function(){pair.forEach(function(e){e.textContent='?'})},zxDiffCfg().hideMs)}}zxGS.save={deck:zxMemDeck,matched:zxMemMatched,done:memDone,moves:memMoves};zxGamePersist();zxGameMeta()};",
"var zxAdapter={init:function(){if(zxGS.save&&zxGS.save.deck){zxAdapter.restore(zxGS.save)}else initMem()},applyDifficulty:function(){zxGameRecord({play:true});initMem()},snapshot:function(){return {deck:zxMemDeck,matched:zxMemMatched,done:memDone,moves:memMoves}},restore:function(s){zxMemDeck=s.deck;zxMemMatched=s.matched||{};memDone=s.done||0;memMoves=s.moves||0;memOpen=[];zxMemDraw();$('mems').textContent='Pairs '+memDone+'/'+(zxMemDeck.length/2)+' · moves '+memMoves}};",
].join('\n'),
'word-scramble': [
"var ZX_WS_ALL=['planet','guitar','ocean','bridge','window','garden','rocket','puzzle','harbour','compass','festival','lantern','meadow','journey','curious','generous'];",
"function zxWsPool(){var c=zxDiffCfg();return ZX_WS_ALL.filter(function(w){return c.minLen?w.length>=c.minLen:w.length<=c.maxLen})}",
"wsNew=function(){var pool=zxWsPool();wsWord=pool[Math.floor(Math.random()*pool.length)];var scr=wsWord;for(var t=0;t<9&&scr===wsWord;t++)scr=wsWord.split('').sort(function(){return Math.random()-.5}).join('');$('wsW').textContent=scr.split('').join(' ');$('wsIn').value=''};",
"wsGo=function(){if($('wsIn').value.trim().toLowerCase()===wsWord){wsScore++;zxBeep(780);$('wss').textContent='✅ Correct! Score '+wsScore;zxGameRecord({best:wsScore});wsNew()}else{$('wss').textContent='❌ Try again';zxBeep(240)}zxGS.save={score:wsScore,word:wsWord};zxGamePersist();zxGameMeta()};",
"var zxAdapter={init:function(){if(zxGS.save&&zxGS.save.word){wsScore=zxGS.save.score||0;wsWord=zxGS.save.word;$('wsW').textContent=wsWord.split('').sort(function(){return Math.random()-.5}).join(' ');$('wss').textContent='Score '+wsScore}else wsNew()},applyDifficulty:function(){wsNew()},snapshot:function(){return {score:wsScore,word:wsWord}},restore:function(s){wsScore=s.score||0;wsWord=s.word;$('wsW').textContent=wsWord.split('').sort(function(){return Math.random()-.5}).join(' ');$('wss').textContent='Score '+wsScore}};",
].join('\n'),
'sudoku': [
"var zxSudWon=false;",
"initSud=function(){var base=[1,2,3,4];sudSol=[0,1,2,3].map(function(r){return base.map(function(_,c){return base[(c+(r%2?2:0)+Math.floor(r/2))%4]})});sudGrid=sudSol.map(function(r){return r.slice()});sudGiven=sudSol.map(function(){return[1,1,1,1]});var blanks=zxDiffCfg().blanks;while(blanks){var x=Math.floor(Math.random()*4),y=Math.floor(Math.random()*4);if(sudGrid[y][x]){sudGrid[y][x]=0;sudGiven[y][x]=0;blanks--}}zxSudWon=false;drawSud();$('suds').textContent='Tap a cell to cycle 1-4. '+zxDiffCfg().blanks+' blanks ('+zxGS.difficulty+').'};",
"var zxOrigTapSud=tapSud;",
"tapSud=function(x,y){zxOrigTapSud(x,y);zxBeep(560);if(!zxSudWon&&JSON.stringify(sudGrid)===JSON.stringify(sudSol)){zxSudWon=true;zxGameRecord({win:true,best:zxGS.wins+1})}zxGS.save={grid:sudGrid,given:sudGiven,sol:sudSol};zxGamePersist();zxGameMeta()};",
"var zxAdapter={init:function(){if(zxGS.save&&zxGS.save.grid){zxAdapter.restore(zxGS.save)}else initSud()},applyDifficulty:function(){zxGameRecord({play:true});initSud()},snapshot:function(){return {grid:sudGrid,given:sudGiven,sol:sudSol}},restore:function(s){sudGrid=s.grid;sudGiven=s.given;sudSol=s.sol;zxSudWon=JSON.stringify(sudGrid)===JSON.stringify(sudSol);drawSud()}};",
].join('\n'),
'snake': [
"function zxSnakeRun(){clearInterval(snT);var c=$('snake').getContext('2d');snT=setInterval(function(){var h=[sn[0][0]+snD[0],sn[0][1]+snD[1]];if(h[0]<0||h[0]>11||h[1]<0||h[1]>11||sn.some(function(s){return s[0]===h[0]&&s[1]===h[1]})){clearInterval(snT);$('snakes').textContent='Game over — length '+sn.length;zxBeep(200);zxGameRecord({best:sn.length});return}sn.unshift(h);if(h[0]===snFood[0]&&h[1]===snFood[1]){snFood=[Math.floor(Math.random()*12),Math.floor(Math.random()*12)];zxBeep(800);zxGameRecord({best:sn.length})}else sn.pop();c.clearRect(0,0,240,240);c.fillStyle='#ff5c5c';c.fillRect(snFood[0]*20,snFood[1]*20,18,18);c.fillStyle='#7CFC9A';sn.forEach(function(s){c.fillRect(s[0]*20,s[1]*20,18,18)});$('snakes').textContent='Length '+sn.length+' · Level '+gameLevel('snake',zxGS);zxGS.save={sn:sn,d:snD,food:snFood};zxGamePersist()},zxDiffCfg().ms)}",
"initSnake=function(){sn=[[6,6],[5,6]];snD=[1,0];snFood=[9,6];zxGameRecord({play:true});zxSnakeRun()};",
"var zxAdapter={init:function(){},applyDifficulty:function(){if(sn&&snT)zxSnakeRun()},snapshot:function(){return sn?{sn:sn,d:snD,food:snFood}:null},restore:function(s){sn=s.sn;snD=s.d;snFood=s.food;zxSnakeRun()}};",
].join('\n'),
};

function extraFor(hubKey, item) {
  if (hubKey === 'learn') return learnExtra(item.slug);
  if (hubKey === 'games') return gameExtra(item.slug);
  return '';
}

module.exports = { extraFor, LEARN, GAME_SLUGS, DIFFICULTY, srsNext, gameLevel, SRS_INTERVALS_DAYS };
