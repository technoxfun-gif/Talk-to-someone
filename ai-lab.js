'use strict';
/*
 * ZEProX AI Lab honesty + routing (Infinity3 Wave3 Task4) — STAGING, no deploy.
 *
 * Audit findings this module fixes (verified against the local render of
 * /ai/, /ai/lab/ and /assistants/ on 14 Dec 2026):
 *  - Stale/incomplete claims: /ai/lab/ "Which tools are really AI?" and the
 *    /ai/ AI Lab card listed only sentiment+toxicity as neural, omitting QA,
 *    summarization, embeddings, image classification and WebLLM chat; the
 *    lab FAQ still said "Is this a chatbot LLM? No" after WebLLM shipped;
 *    /ai/ still said "20 on-device helpers" / "ZEProX AI Assistants" for what
 *    is now 470 rule-based template cards, and listed already-shipped tools
 *    (translator, starters) as "planned".
 *  - Runtime truth: the Transformers.js pipelines on this site pass no
 *    `device` option, so they run on CPU/WASM — WebGPU is NOT used by them
 *    even when present. Only WebLLM chat uses WebGPU, and it has no CPU
 *    fallback (fallback = smaller WebLLM model, still WebGPU, or the
 *    rule-based AI Friend). Copy now says exactly that.
 *  - Download consent: model sizes were in card text, but a single click on
 *    "Load model & analyse" started a 23-300 MB download with no explicit
 *    confirmation and no data-saver/slow-connection warning. A capture-phase
 *    gate now confirms size + runtime + data warning once per tool per
 *    session before any model download starts. Nothing auto-downloads.
 *  - Labels everywhere: badge injection adds Neural / Rule-based / Template /
 *    Dataset / Browser API / External service badges to every card on /ai/
 *    and /ai/lab/, and a MutationObserver badges every assistant template
 *    card on /assistants/ (including load-more batches) as
 *    "Rule-based template - not AI".
 *  - Routing: one honesty table per page (tool, type, runtime, download,
 *    fallback) plus a live device check (WebGPU adapter, connection,
 *    data-saver, memory, cores) that recommends CPU/WASM tools vs WebLLM
 *    vs rule-based fallbacks. The two WebLLM chat cards are routed:
 *    selector = recommended, single-model card = same Qwen model, do not
 *    load both (memory).
 *  - Five rule workflows on /ai/ gain OPTIONAL on-device neural enhancement
 *    (opt-in per model, size-labelled, graceful fallback to the rule result):
 *      1. Conversation starters (templates) -> embeddings topic ranking
 *      2. Scam detector (heuristic)         -> toxicity second opinion
 *         (labelled: toxicity is not scam detection; heuristic stays primary)
 *      3. Quiz generator (rule/dataset)     -> extractive QA over quiz text
 *      4. Conversation coach (templates)    -> sentiment tone check
 *      5. Knowledge/recommender (dataset)   -> embeddings community match
 *    Enhancement models are the same Transformers.js CPU/WASM models as the
 *    lab; English-focused limits are stated. No fake AI claims: rule and
 *    template tools are never called AI models anywhere in this module.
 *
 * Idempotent: pages already containing the zx-ai-honesty-v1 marker are left
 * untouched. Missing pages are skipped (parse/registration failure of this
 * module is caught by the caller in server.js, leaving originals in place).
 */

const MARKER = 'zx-ai-honesty-v1';

const BADGE_CSS = '<style>.zx-badge{display:inline-block;margin-left:8px;padding:2px 9px;'
  + 'border-radius:999px;font-size:12px;font-weight:700;vertical-align:middle;'
  + 'background:rgba(240,196,25,.18);border:1px solid rgba(240,196,25,.55);color:inherit}'
  + '.zx-badge-neural{background:rgba(80,200,140,.18);border-color:rgba(80,200,140,.6)}'
  + '.zx-badge-ext{background:rgba(255,140,90,.18);border-color:rgba(255,140,90,.6)}'
  + '.zx-table{width:100%;border-collapse:collapse;font-size:14px}'
  + '.zx-table th,.zx-table td{border:1px solid rgba(127,127,127,.35);padding:6px 8px;text-align:left;vertical-align:top}'
  + '</style>';

function table(rows) {
  return '<div style="overflow-x:auto"><table class="zx-table"><thead><tr>'
    + '<th>Tool</th><th>Honest type</th><th>Runs on</th><th>Download (approx.)</th><th>Fallback</th>'
    + '</tr></thead><tbody>'
    + rows.map(function (r) {
      return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
    }).join('')
    + '</tbody></table></div>';
}

/* ---------------- /ai/lab/ ---------------- */

const LAB_ROWS = [
  ['Sentiment model', 'Neural model (DistilBERT SST-2)', 'CPU/WASM in your browser — WebGPU not used', '~67 MB + runtime', 'Rule-based fallback card'],
  ['Toxicity model', 'Neural model (toxic-bert)', 'CPU/WASM — WebGPU not used', '~100 MB class + runtime', 'Rule-based fallback card; Block/Report'],
  ['Rule-based fallback', 'Rule-based word list — not AI', 'On-device rules', 'None', 'Always works, no download'],
  ['Question answering', 'Neural model (DistilBERT SQuAD, extractive)', 'CPU/WASM — WebGPU not used', '~65 MB class', 'Read the passage yourself; it finds answers in your text only'],
  ['Summarization', 'Neural model (distilbart-cnn)', 'CPU/WASM — WebGPU not used, desktop recommended', '~300 MB class', 'Document analysis extractive summary (rule-based)'],
  ['Semantic search', 'Neural embeddings (all-MiniLM-L6-v2)', 'CPU/WASM — WebGPU not used', '~23 MB class', 'Keyword search on Discover'],
  ['Speech (speak/listen)', 'Browser API — not our model', 'Your browser; recognition may use your browser vendor service', 'No model download from us', 'Type instead'],
  ['Conversational AI (single-model card)', 'Neural LLM (Qwen2.5-0.5B via WebLLM)', 'WebGPU required — no CPU fallback', '~350–500 MB', 'Rule-based AI Friend, or the selector card below (same model — do not load both)'],
  ['AI model selector (recommended chat)', 'Neural LLM (SmolLM2-135M / 360M / Qwen2.5-0.5B via WebLLM)', 'WebGPU required — no CPU fallback', '~150–250 / ~300–450 / ~350–500 MB', 'Rule-based AI Friend'],
  ['Document analysis', 'Rule-based extractive — not AI', 'On-device rules', 'None', 'Neural summarization/QA above (opt-in)'],
  ['PDF text extract', 'Library (pdf.js from CDN) — not AI, no OCR', 'On-device after library loads', 'Library download from CDN (size varies)', 'Paste text into Document analysis'],
  ['Image understanding', 'Neural model (ViT image classification)', 'CPU/WASM — WebGPU not used', '~90 MB class', 'None needed; labels are guesses, never identification'],
  ['Export/delete AI data', 'Local storage control — not AI', 'This device only', 'None', 'Clear browser site data'],
];

const LAB_CARD = '<div class="card" id="zx-ai-honesty"><h2>🏷️ Honest labels, sizes &amp; routing (read before downloading)</h2>'
  + '<p><strong>Neural model</strong> = a real machine-learning model runs in your browser after an opt-in download. '
  + '<strong>Rule-based / template / dataset</strong> = hand-written rules, word lists or fixed text — useful, fast and private, but <strong>not AI</strong> and never labelled as AI here. '
  + '<strong>Browser API</strong> = your browser does the work (speech recognition may use your browser vendor service). '
  + '<strong>External service</strong> = your text is sent to that provider (only the translator on the <a href="/ai/">AI hub</a>, MyMemory).</p>'
  + '<p><strong>WebGPU vs CPU, honestly:</strong> the Transformers.js tools (sentiment, toxicity, QA, summarization, embeddings, image) run on <strong>CPU/WASM</strong> on this site — they do not use WebGPU even if your device has it, so they work without WebGPU but can be slow on phones. '
  + 'Only the WebLLM chat models use <strong>WebGPU, and they require it</strong>: there is no CPU fallback for WebLLM. Without WebGPU, use the CPU/WASM tools above or the rule-based AI Friend.</p>'
  + '<p><strong>Download warnings:</strong> sizes below are approximate quantized model downloads plus runtime/library files, cached by your browser after first load. '
  + 'Nothing downloads until you press a load button <em>and</em> confirm the size. On limited data, use Wi-Fi — especially for summarization (~300 MB) and WebLLM chat (~150–500 MB). '
  + 'Models are English-focused and can be wrong (slang, sarcasm, other languages); they never replace Block, Report or human judgement.</p>'
  + table(LAB_ROWS)
  + '<p id="zxDeviceOut" aria-live="polite">Checking your device (WebGPU, connection, data-saver)…</p>'
  + '<p>Routing: <strong>no WebGPU</strong> → CPU/WASM models + rule-based tools. <strong>WebGPU + Wi-Fi + desktop</strong> → model selector chat (start with SmolLM2-135M if unsure). '
  + '<strong>Data-saver or slow connection</strong> → rule-based tools first; smallest neural download is embeddings (~23 MB). '
  + 'Five rule workflows on the <a href="/ai/#zx-enhance">AI hub</a> can optionally be enhanced by these same on-device models. '
  + 'The 470 helpers on <a href="/assistants/">/assistants/</a> are rule-based templates, not AI models.</p></div>';

const LAB_SCRIPT = '<script>(function(){/*' + MARKER + '-lab*/'
  // Badge injection for existing lab cards.
  + 'var badges=[["Sentiment model","Neural model · CPU/WASM · ~67 MB","zx-badge-neural"],'
  + '["Toxicity model","Neural model · CPU/WASM · ~100 MB","zx-badge-neural"],'
  + '["Rule-based fallback","Rule-based · not AI · no download",""],'
  + '["Question answering","Neural model · CPU/WASM · ~65 MB","zx-badge-neural"],'
  + '["Summarization","Neural model · CPU/WASM · ~300 MB","zx-badge-neural"],'
  + '["Semantic search","Neural embeddings · CPU/WASM · ~23 MB","zx-badge-neural"],'
  + '["Speech (browser APIs","Browser API · no model download",""],'
  + '["Conversational AI (WebLLM","Neural LLM · WebGPU required · ~350–500 MB","zx-badge-neural"],'
  + '["AI model selector","Neural LLM · WebGPU required · ~150–500 MB","zx-badge-neural"],'
  + '["Document analysis","Rule-based extractive · not AI · no download",""],'
  + '["PDF text","Library + neural image model · see card",""],'
  + '["Unified AI assistant","Router · labels inside",""],'
  + '["Model cards","Reference · names, licences, sizes",""],'
  + '["Your device","Device check · no download",""]];'
  + 'document.querySelectorAll("h2").forEach(function(h){if(h.querySelector(".zx-badge"))return;'
  + 'for(var i=0;i<badges.length;i++){if(h.textContent.indexOf(badges[i][0])>-1){'
  + 'var s=document.createElement("span");s.className="zx-badge "+badges[i][2];s.textContent=badges[i][1];h.appendChild(s);break;}}});'
  // Device / routing check (adapter-level WebGPU, connection, data-saver).
  + 'var out=document.getElementById("zxDeviceOut");'
  + 'function connText(){var c=navigator.connection||{};var bits=[];'
  + 'if(c.effectiveType)bits.push("connection "+c.effectiveType);'
  + 'if(c.downlink)bits.push("~"+c.downlink+" Mbps (browser estimate)");'
  + 'if(c.saveData)bits.push("DATA-SAVER ON — avoid model downloads on this connection");'
  + 'return bits.length?bits.join(" · "):"connection unknown";}'
  + 'function deviceText(gpu){var mem=navigator.deviceMemory?navigator.deviceMemory+" GB memory (browser estimate)":"memory unknown";'
  + 'var cores=navigator.hardwareConcurrency?navigator.hardwareConcurrency+" CPU threads":"CPU threads unknown";'
  + 'var rec=gpu?"WebGPU adapter found: WebLLM chat can run (Wi-Fi + desktop recommended; start with SmolLM2-135M if unsure). CPU/WASM models also work."'
  + ':"No usable WebGPU adapter: WebLLM chat will not run here (no CPU fallback). Use the CPU/WASM models (embeddings is smallest, ~23 MB) or rule-based tools.";'
  + 'out.textContent="Your device: "+(gpu?"WebGPU available":"WebGPU not available")+" · "+mem+" · "+cores+" · "+connText()+". "+rec;}'
  + 'if(navigator.gpu&&navigator.gpu.requestAdapter){navigator.gpu.requestAdapter().then(function(a){deviceText(!!a);}).catch(function(){deviceText(false);});}'
  + 'else{deviceText(false);}'
  // Download consent gate: confirm size+runtime once per tool per session.
  + 'var gate={labSentBtn:["sentiment model","~67 MB plus runtime","CPU/WASM (WebGPU not used)"],'
  + 'labToxBtn:["toxicity model","~100 MB class plus runtime","CPU/WASM (WebGPU not used)"],'
  + 'labQaBtn:["question-answering model","~65 MB class plus runtime","CPU/WASM (WebGPU not used)"],'
  + 'labSumBtn:["summarization model","~300 MB class plus runtime — desktop + Wi-Fi strongly recommended","CPU/WASM (WebGPU not used)"],'
  + 'labEmbBtn:["embeddings model","~23 MB class plus runtime","CPU/WASM (WebGPU not used)"],'
  + 'imgBtn:["image classification model","~90 MB class plus runtime","CPU/WASM (WebGPU not used)"],'
  + 'labChatLoad:["Qwen2.5-0.5B chat model (WebLLM)","~350–500 MB","WebGPU required, no CPU fallback"],'
  + 'labSelLoad:["selected chat model (WebLLM)","~150–500 MB depending on model (see table)","WebGPU required, no CPU fallback"]};'
  + 'document.addEventListener("click",function(ev){var t=ev.target;var id=t&&t.id;'
  + 'if(!id||!gate[id])return;var key="zx-consent-"+id;'
  + 'try{if(sessionStorage.getItem(key))return;}catch(e){}'
  + 'var c=navigator.connection||{};var warn=(c.saveData||/^(slow-)?2g$/.test(c.effectiveType||"")||c.effectiveType==="3g")'
  + '?"\\n\\nWARNING: your browser reports "+(c.saveData?"data-saver ON":"a slow connection ("+c.effectiveType+")")+". This download may use a lot of mobile data.":"";'
  + 'var g=gate[id];var ok=window.confirm("Download the "+g[0]+"?\\n\\nSize: "+g[1]+", cached by your browser after first load.\\nRuns on: "+g[2]+".\\nYour text is processed on your device and is not sent to our server."+warn+"\\n\\nPress OK to download, Cancel to keep using the no-download rule-based tools.");'
  + 'if(!ok){ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation();return;}'
  + 'try{sessionStorage.setItem(key,"1");}catch(e){}'
  + '},true);'
  + '})();</script>';

/* ---------------- /ai/ ---------------- */

const AI_ROWS = [
  ['AI Friend characters (Milo, Aisha, Priya, Sara)', 'Rule-based characters — not neural AI, never a real person', 'On-device rules', 'None', 'Human matching first'],
  ['Translator', 'External service (MyMemory) — text is sent to that provider', 'External API', 'None (uses data per request)', 'Phrase tutor below (dataset, offline)'],
  ['Conversation starter generator', 'Template list — not AI', 'On-device', 'None', 'Optional embeddings enhancement below (~23 MB)'],
  ['Language tutor phrases', 'Dataset/template — not AI', 'On-device', 'None', 'Language practice chat with a person'],
  ['Country guide / knowledge assistant', 'Dataset Q&amp;A — not AI', 'On-device dataset', 'None', 'World Explorer pages'],
  ['Quiz generator', 'Rule-based over a fixed question bank — not AI', 'On-device', 'None', 'Optional neural QA enhancement below (~65 MB)'],
  ['Community recommender', 'Rule-based matching table — not AI', 'On-device', 'None', 'Optional embeddings enhancement below (~23 MB)'],
  ['Website assistant', 'Keyword rule bot — not AI, not a human', 'On-device', 'None', 'Safety Center / help pages'],
  ['Scam &amp; phishing detector', 'Heuristic rules — not AI, not a guarantee', 'On-device', 'None', 'Optional toxicity second opinion below (~100 MB); Block/Report'],
  ['Conversation coach', 'Template lines — not AI', 'On-device', 'None', 'Optional sentiment tone check below (~67 MB)'],
  ['Voice assistant', 'Browser speech APIs — recognition may use your browser vendor service', 'Your browser', 'No model download from us', 'Type instead'],
  ['470 assistants (/assistants/)', 'Rule-based message templates — not AI models', 'On-device', 'None', 'AI Lab neural models (opt-in download)'],
  ['AI Lab neural tools (/ai/lab/)', 'Neural models (Transformers.js CPU/WASM; WebLLM chat needs WebGPU)', 'Your device after opt-in download', '~23–500 MB depending on model', 'Every rule tool above keeps working without them'],
];

function enhSection(id, title, ruleText, btnText) {
  return '<div style="border-top:1px solid rgba(127,127,127,.35);padding:10px 0">'
    + '<h3>' + title + '</h3><p>' + ruleText + '</p>'
    + '<p><button type="button" class="chip" id="' + id + 'Btn">' + btnText + '</button></p>'
    + '<p id="' + id + 'Out" aria-live="polite"></p></div>';
}

const AI_CARD = '<div class="card" id="zx-ai-honesty"><h2>🏷️ Honest labels: what is really AI here?</h2>'
  + '<p>Most tools on this page are <strong>rule-based, template or dataset tools — not AI models</strong>. That is deliberate: they are instant, private and work on any phone. '
  + 'Real neural models live in the <a href="/ai/lab/">AI Lab</a> and download only with your consent (CPU/WASM models ~23–300 MB; WebLLM chat ~150–500 MB and needs WebGPU, with no CPU fallback). '
  + 'The only tool here that sends your text anywhere is the translator (external MyMemory service). Voice recognition may use your browser vendor service.</p>'
  + table(AI_ROWS) + '</div>'
  + '<div class="card" id="zx-enhance"><h2>✨ Optional neural enhancement for 5 rule workflows (opt-in)</h2>'
  + '<p>Each workflow below works fully with rules/templates and <strong>no download</strong>. If you choose, a real on-device neural model (Transformers.js, CPU/WASM — WebGPU not used) can add a second opinion. '
  + 'You confirm the download size first; models are cached by your browser after first load, are English-focused, and can be wrong. '
  + 'If a model cannot load on your device, the rule result above still stands — nothing breaks. Your text is processed on your device and is not sent to our server.</p>'
  + '<p><label>Topic / interest for workflows 1 and 5: <input class="search" id="zxEnhTopic" placeholder="e.g. cricket, cooking, Hindi practice"></label></p>'
  + enhSection('zxEnhStarter', '1. Conversation starters (templates) → neural topic ranking',
    'Rule first: press “Give me a starter” above (template list, no download). Enhancement ranks those same templates by meaning against your topic using neural embeddings.',
    '⬇️ Enhance with embeddings model (~23 MB, CPU/WASM)')
  + enhSection('zxEnhScam', '2. Scam detector (heuristic) → neural toxicity second opinion',
    'Rule first: paste a message in the scam detector above and press Check (heuristic, no download). Enhancement adds a toxicity model opinion on the same text. <strong>Toxicity is not scam detection</strong> — a polite scam can score low. The heuristic result and your judgement stay primary; Block/Report always.',
    '⬇️ Enhance with toxicity model (~100 MB class, CPU/WASM)')
  + '<p><label>Question for workflow 3: <input class="search" id="zxEnhQuestion" placeholder="Ask about the generated quiz text"></label></p>'
  + enhSection('zxEnhQuiz', '3. Quiz generator (rule/dataset) → neural question answering',
    'Rule first: generate a quiz above (fixed question bank, no download). Enhancement uses an extractive QA model to find the answer to your question inside that quiz text. It cannot use outside facts.',
    '⬇️ Enhance with QA model (~65 MB class, CPU/WASM)')
  + enhSection('zxEnhCoach', '4. Conversation coach (templates) → neural tone check',
    'Rule first: press “Coach me” above (template lines, no download). Enhancement checks the tone of those lines with a sentiment model.',
    '⬇️ Enhance with sentiment model (~67 MB, CPU/WASM)')
  + enhSection('zxEnhMatch', '5. Knowledge / recommender (dataset + rules) → neural community match',
    'Rule first: use the community recommender or knowledge assistant above (no download). Enhancement matches your topic/interest to communities by meaning using neural embeddings.',
    '⬇️ Enhance with embeddings model (~23 MB, CPU/WASM)')
  + '</div>';

const AI_SCRIPT = '<script>(function(){/*' + MARKER + '-ai*/'
  + 'var badges=[["AI Translator","External service · text sent to MyMemory","zx-badge-ext"],'
  + '["Conversation starter generator","Template · not AI · no download",""],'
  + '["Language tutor phrases","Dataset · not AI · no download",""],'
  + '["Country guide","Dataset · not AI · no download",""],'
  + '["Quiz generator","Rule-based · not AI · no download",""],'
  + '["Community recommender","Rule-based · not AI · no download",""],'
  + '["Website assistant","Keyword rule bot · not AI",""],'
  + '["More tutor phrases","Dataset · not AI · no download",""],'
  + '["Scam","Heuristic rules · not AI · no download",""],'
  + '["Conversation coach","Template · not AI · no download",""],'
  + '["Voice assistant","Browser speech API",""],'
  + '["Knowledge assistant","Dataset Q&A · not AI · no download",""],'
  + '["SEO research","Measured data · not a tool",""],'
  + '["AI Lab — genuine","Neural models · opt-in download","zx-badge-neural"],'
  + '["Cultural exchange","Chat presets · not AI",""],'
  + '["Message templates","Rule-based templates · not AI",""],'
  + '["Instant assistants","Rule-based templates · not AI",""]];'
  + 'document.querySelectorAll("h2").forEach(function(h){if(h.querySelector(".zx-badge"))return;'
  + 'for(var i=0;i<badges.length;i++){if(h.textContent.indexOf(badges[i][0])>-1){'
  + 'var s=document.createElement("span");s.className="zx-badge "+badges[i][2];s.textContent=badges[i][1];h.appendChild(s);break;}}});'
  // Shared opt-in model loader with consent + graceful fallback.
  + 'var pipes={};'
  + 'function consent(name,size){var c=navigator.connection||{};'
  + 'var warn=(c.saveData||/^(slow-)?2g$/.test(c.effectiveType||"")||c.effectiveType==="3g")'
  + '?"\\n\\nWARNING: your browser reports "+(c.saveData?"data-saver ON":"a slow connection ("+c.effectiveType+")")+".":"";'
  + 'return window.confirm("Download the "+name+"?\\n\\nSize: "+size+" plus runtime, cached by your browser after first load.\\nRuns on: CPU/WASM in your browser (WebGPU not used). English-focused; can be wrong.\\nYour text stays on your device."+warn+"\\n\\nCancel keeps the no-download rule result.");}'
  + 'async function loadPipe(task,model,name,size,out){var k=task+"|"+model;if(pipes[k])return pipes[k];'
  + 'if(!consent(name,size)){out.textContent="No download — rule result above still stands.";return null;}'
  + 'out.textContent="Downloading "+name+" ("+size+")… first load can take a while on slow connections.";'
  + 'var mod=await import("https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2");mod.env.allowLocalModels=false;'
  + 'var pipe=await mod.pipeline(task,model,{quantized:true,progress_callback:function(e){'
  + 'if(e&&e.progress!=null)out.textContent="Downloading "+name+": "+Math.round(e.progress)+"% ("+(e.file||"")+")";}});'
  + 'pipes[k]=pipe;return pipe;}'
  + 'function fail(out,e){out.textContent="⚠️ Model could not load on this browser/device ("+((e&&e.message)||e)+"). No problem — the rule-based result above still stands and needs no download.";}'
  + 'function el(id){return document.getElementById(id);}'
  + 'function textOf(id){var n=el(id);return n?(n.innerText||n.textContent||"").trim():"";}'
  + 'async function embed(pipe,text){var r=await pipe(text,{pooling:"mean",normalize:true});return Array.prototype.slice.call(r.data);}'
  + 'function cos(a,b){var s=0;for(var i=0;i<Math.min(a.length,b.length);i++)s+=a[i]*b[i];return s;}'
  + 'async function rank(pipe,query,items){var q=await embed(pipe,query);var scored=[];'
  + 'for(var i=0;i<items.length;i++){var v=await embed(pipe,items[i]);scored.push({t:items[i],s:cos(q,v)});}'
  + 'scored.sort(function(a,b){return b.s-a.s;});return scored;}'
  // 1. Starters -> embeddings ranking of the template list.
  + 'var starters=["What is the best food in your city?","Which song is stuck in your head today?",'
  + '"If you could visit any country tomorrow, where?","What hobby makes you lose track of time?",'
  + '"Teach me one word in your language","What is a small thing that made you smile this week?",'
  + '"Cricket, football or gaming — pick one and defend it!","What does your perfect Sunday look like?"];'
  + 'el("zxEnhStarterBtn").onclick=async function(){var out=el("zxEnhStarterOut");var topic=el("zxEnhTopic").value.trim();'
  + 'if(!topic){out.textContent="Type a topic above first (rule templates need no download — “Give me a starter” works without this).";return;}'
  + 'this.disabled=true;try{var pipe=await loadPipe("feature-extraction","Xenova/all-MiniLM-L6-v2","embeddings model","~23 MB class",out);'
  + 'if(!pipe)return;var r=await rank(pipe,topic,starters);'
  + 'out.textContent="🤖 Neural ranking (embeddings, on-device) for “"+topic+"”: "+r.slice(0,3).map(function(x){return "“"+x.t+"” ("+Math.round(x.s*100)+"% meaning match)";}).join(" · ")+". Templates unchanged — pick any, or use the random rule starter above.";'
  + '}catch(e){fail(out,e);}finally{this.disabled=false;}};'
  // 2. Scam heuristic -> toxicity second opinion.
  + 'el("zxEnhScamBtn").onclick=async function(){var out=el("zxEnhScamOut");var msg=(el("scIn")||{}).value||"";msg=msg.trim();'
  + 'if(!msg){out.textContent="Paste a message in the scam detector above and press Check first (heuristic, no download), then enhance here.";return;}'
  + 'this.disabled=true;try{var pipe=await loadPipe("text-classification","Xenova/toxic-bert","toxicity model","~100 MB class",out);'
  + 'if(!pipe)return;var r=await pipe(msg,{topk:3});var top=(Array.isArray(r)?r:[r]).sort(function(a,b){return b.score-a.score;}).slice(0,3);'
  + 'out.textContent="🤖 Toxicity second opinion (neural, on-device): "+top.map(function(x){return x.label+" "+Math.round(x.score*100)+"%";}).join(" · ")+". Remember: toxicity ≠ scam — a polite scam can score low. Trust the heuristic warnings above and Block/Report.";'
  + '}catch(e){fail(out,e);}finally{this.disabled=false;}};'
  // 3. Quiz -> extractive QA over quiz text.
  + 'el("zxEnhQuizBtn").onclick=async function(){var out=el("zxEnhQuizOut");var ctx=textOf("qzOut");var q=el("zxEnhQuestion").value.trim();'
  + 'if(ctx.length<20){out.textContent="Generate a quiz above first (rule-based, no download), then ask a question about it here.";return;}'
  + 'if(!q){out.textContent="Type a question about the generated quiz text first.";return;}'
  + 'this.disabled=true;try{var pipe=await loadPipe("question-answering","Xenova/distilbert-base-cased-distilled-squad","question-answering model","~65 MB class",out);'
  + 'if(!pipe)return;var r=await pipe(q,ctx.slice(0,2000));'
  + 'out.textContent="🤖 Neural QA answer from the quiz text (on-device): "+r.answer+" ("+Math.round(r.score*100)+"% confidence). Extractive only — it cannot use outside facts.";'
  + '}catch(e){fail(out,e);}finally{this.disabled=false;}};'
  // 4. Coach templates -> sentiment tone check.
  + 'el("zxEnhCoachBtn").onclick=async function(){var out=el("zxEnhCoachOut");var lines=textOf("ccOut");'
  + 'if(!lines){out.textContent="Press “Coach me” above first (templates, no download), then check its tone here.";return;}'
  + 'this.disabled=true;try{var pipe=await loadPipe("sentiment-analysis","Xenova/distilbert-base-uncased-finetuned-sst-2-english","sentiment model","~67 MB",out);'
  + 'if(!pipe)return;var r=await pipe(lines.slice(0,1000));var top=(Array.isArray(r)?r:[r])[0];'
  + 'out.textContent="🤖 Neural tone check (sentiment model, on-device): "+top.label+" ("+Math.round(top.score*100)+"% confidence) for the coach lines above. English-focused; sarcasm and other languages can mislead it.";'
  + '}catch(e){fail(out,e);}finally{this.disabled=false;}};'
  // 5. Knowledge/recommender -> embeddings community match.
  + 'var communities=["Cricket community — matches, players, IPL","Movies community — films, series, recommendations",'
  + '"Technology community — phones, coding, gadgets","Language Exchange community — practise Hindi, English, Spanish",'
  + '"Travel community — places, cultures, food journeys","Food community — recipes and street food",'
  + '"Books community — novels, poetry, reading","Gaming community — mobile, PC, esports",'
  + '"Music community — songs, artists, playlists","Study community — subjects, exams, motivation"];'
  + 'el("zxEnhMatchBtn").onclick=async function(){var out=el("zxEnhMatchOut");'
  + 'var topic=el("zxEnhTopic").value.trim()||(((el("kaIn")||{}).value)||"").trim();'
  + 'if(!topic){out.textContent="Type a topic/interest above first (the rule recommender above needs no download).";return;}'
  + 'this.disabled=true;try{var pipe=await loadPipe("feature-extraction","Xenova/all-MiniLM-L6-v2","embeddings model","~23 MB class",out);'
  + 'if(!pipe)return;var r=await rank(pipe,topic,communities);'
  + 'out.textContent="🤖 Neural community match (embeddings, on-device) for “"+topic+"”: "+r.slice(0,3).map(function(x){return x.t+" ("+Math.round(x.s*100)+"% meaning match)";}).join(" · ")+". Compare with the rule recommender above — either is fine.";'
  + '}catch(e){fail(out,e);}finally{this.disabled=false;}};'
  + '})();</script>';

/* ---------------- /assistants/ ---------------- */

const ASSIST_CARD = '<div class="card" id="zx-ai-honesty"><h2>🏷️ Honest label: 470 rule-based templates, not AI</h2>'
  + '<p>Every helper on this page is a <strong>rule-based message template</strong> (fixed text with your words filled in, simple word rules, or small calculators). '
  + 'They are <strong>not AI models</strong>, not a large language model, and they download nothing — your text never leaves your device. '
  + 'Edit any output before using it; templates can sound generic or wrong for your situation.</p>'
  + '<p>Want a real neural model instead? The <a href="/ai/lab/">AI Lab</a> runs genuine on-device models after an opt-in download '
  + '(Transformers.js CPU/WASM ~23–300 MB; WebLLM chat ~150–500 MB, WebGPU required with no CPU fallback). '
  + 'Five rule workflows on the <a href="/ai/#zx-enhance">AI hub</a> (starters, scam check, quiz, coach, recommender) can optionally be enhanced by those models, '
  + 'with the rule result kept as fallback. No download is ever required to use the templates here.</p></div>';

const ASSIST_SCRIPT = '<script>(function(){/*' + MARKER + '-assistants*/'
  + 'function badgeAll(){document.querySelectorAll(".u-card h3").forEach(function(h){'
  + 'if(h.querySelector(".zx-badge"))return;var s=document.createElement("span");'
  + 's.className="zx-badge";s.textContent="Rule-based template · not AI · no download";h.appendChild(s);});}'
  + 'badgeAll();var pending=false;'
  + 'if(window.MutationObserver){var mo=new MutationObserver(function(){if(pending)return;pending=true;'
  + 'setTimeout(function(){pending=false;badgeAll();},150);});'
  + 'mo.observe(document.body,{childList:true,subtree:true});}'
  + '})();</script>';

/* ---------------- stale-copy fixes ---------------- */

function replaceAll(str, pairs) {
  let out = String(str || '');
  for (const [from, to] of pairs) {
    if (typeof from === 'string') out = out.split(from).join(to);
    else out = out.replace(from, to);
  }
  return out;
}

function fixLab(p) {
  if (Array.isArray(p.fp)) {
    p.fp = p.fp.map(function (t) {
      return replaceAll(t, [[
        'AI-powered (real model, on-device): sentiment analysis and toxicity classification in this lab. External AI service: the translator on the AI hub sends text to MyMemory when you use it. Browser speech: voice assistant uses your browser speech APIs.',
        'Neural models (real models, on-device, opt-in download): sentiment, toxicity, question answering, summarization and semantic embeddings (Transformers.js on CPU/WASM — WebGPU not used), image classification (CPU/WASM), and WebLLM chat (SmolLM2/Qwen2.5, WebGPU required, no CPU fallback). External service: the translator on the AI hub sends text to MyMemory when you use it. Browser speech: voice tools use your browser speech APIs (recognition may use your browser vendor service). Rule-based/library tools in this lab: word-list fallback, document analysis and PDF text extract — labelled as such, not AI.',
      ]]);
    });
  }
  if (Array.isArray(p.faq)) {
    p.faq = p.faq.map(function (qa) {
      if (qa[0] === 'Is this a chatbot LLM?') {
        return [qa[0], 'Partly: the WebLLM chat cards run a small real language model (SmolLM2-135M/360M or Qwen2.5-0.5B, ~150–500 MB download, WebGPU required, no CPU fallback) in your browser. The sentiment, toxicity, QA, summarization, embeddings and image tools are smaller task-specific neural models on CPU/WASM, not chatbots. Rule-based tools are labelled as rules, never as AI. Small models make mistakes and know little recent fact.'];
      }
      return qa;
    });
  }
  p.extra = replaceAll(p.extra, [
    ['Models run on CPU/WASM by default here. WebGPU, when present, can speed some models in newer runtimes; we never auto-download anything.',
      'Transformers.js models on this page run on CPU/WASM — WebGPU is not used by them even when present. Only WebLLM chat uses WebGPU, and it requires it (no CPU fallback). We never auto-download anything; every model load asks you to confirm its size first.'],
    ['<strong>Local AI (real model, your device):</strong> WebLLM chat below, sentiment, toxicity, question answering, summarization, semantic embeddings. <strong>External service:</strong> translator on the <a href="/ai/">AI hub</a> (MyMemory). <strong>Rule-based/dataset:</strong> AI Friend characters, starter generator, phrase tutor, country guide, quiz generator, scam detector.',
      '<strong>Neural models (real models, your device, opt-in download):</strong> WebLLM chat (WebGPU required), sentiment, toxicity, question answering, summarization, semantic embeddings and image classification (CPU/WASM). <strong>External service:</strong> translator on the <a href="/ai/">AI hub</a> (MyMemory). <strong>Browser API:</strong> speech. <strong>Rule-based/dataset/library:</strong> AI Friend characters, starter generator, phrase tutor, country guide, quiz generator, scam detector, word-list fallback, document analysis, PDF text extract. Routing: use the model selector chat (choose size by device); the single-model chat card is the same Qwen2.5-0.5B — do not load both.'],
    ['Runtime: Transformers.js',
      'Image: Xenova/vit-base-patch16-224 · Apache-2.0 · ~90 MB class · CPU/WASM · guesses only, never identification. Chat (WebLLM, WebGPU required, no CPU fallback): SmolLM2-135M-Instruct ~150–250 MB, SmolLM2-360M-Instruct ~300–450 MB, Qwen2.5-0.5B-Instruct ~350–500 MB, all Apache-2.0, small-model limits apply. Runtime: Transformers.js'],
  ]);
}

function fixAi(p) {
  if (Array.isArray(p.fp)) {
    p.fp = p.fp.map(function (t) {
      return replaceAll(t, [[
        'Existing: AI Friend characters, message translation button, safety filter, report and block tools. Planned modules, only when tested and privacy-disclosed: AI translator improvements, conversation starters, community guide, matchmaker suggestions from your chosen preferences, and stronger multilingual safety detection. We will not claim an AI feature works before it is implemented and tested.',
        'Existing and labelled honestly below: rule-based AI Friend characters (not neural AI, never a real person), external-service translator (MyMemory), template/dataset/rule tools (starters, tutor phrases, country guide, quiz, recommender, website bot, scam heuristic, coach, knowledge Q&A), browser voice tools, 470 rule-based message templates on /assistants/ (not AI models), and genuine neural models in the AI Lab (Transformers.js CPU/WASM; WebLLM chat needs WebGPU) that download only with your consent. We will not claim an AI feature works before it is implemented and tested.',
      ]]);
    });
  }
  p.extra = replaceAll(p.extra, [
    ['<strong>AI-powered:</strong> sentiment + toxicity neural models in your browser (opt-in download). <strong>External service:</strong> translator (MyMemory). <strong>Browser speech:</strong> voice assistant. <strong>Rule-based/dataset:</strong> every other tool on this page, labelled as such.',
      '<strong>Neural models:</strong> sentiment, toxicity, QA, summarization, embeddings and image classification (CPU/WASM, ~23–300 MB opt-in downloads) plus WebLLM chat (~150–500 MB, WebGPU required, no CPU fallback) in your browser. <strong>External service:</strong> translator (MyMemory). <strong>Browser speech:</strong> voice assistant. <strong>Rule-based/template/dataset:</strong> every other tool on this page, labelled as such — not AI models.'],
    [/<h2>🤖 Instant assistants<\/h2><p>\d+ on-device helpers for grammar, summaries, quizzes, study plans and more: <a href="\/assistants\/">ZEProX AI Assistants<\/a><\/p>/,
      '<h2>🤖 Message templates (rule-based, not AI)</h2><p>470 rule-based message template cards for grammar, summaries, quizzes, study plans and more — instant and private, but not AI models and no download: <a href="/assistants/">ZEProX message templates</a></p>'],
  ]);
}

function register(seoAdd, SEO_PAGES) {
  const done = [];
  const lab = SEO_PAGES['/ai/lab/'];
  if (lab && !(lab.extra || '').includes(MARKER)) {
    fixLab(lab);
    lab.extra = (lab.extra || '') + BADGE_CSS + LAB_CARD + LAB_SCRIPT;
    done.push('/ai/lab/');
  }
  const ai = SEO_PAGES['/ai/'];
  if (ai && !(ai.extra || '').includes(MARKER)) {
    fixAi(ai);
    ai.extra = (ai.extra || '') + BADGE_CSS + AI_CARD + AI_SCRIPT;
    done.push('/ai/');
  }
  const assist = SEO_PAGES['/assistants/'];
  if (assist && !(assist.extra || '').includes(MARKER)) {
    assist.extra = (assist.extra || '') + BADGE_CSS + ASSIST_CARD + ASSIST_SCRIPT;
    // perf-hubs serves ?full=1 from its stored originalExtra, bypassing the
    // paginated extra above — append there too so labels exist on both.
    try {
      const hub = require('./perf-hubs')._hubs.assistants;
      if (hub && hub.originalExtra && !hub.originalExtra.includes(MARKER)) {
        hub.originalExtra += BADGE_CSS + ASSIST_CARD + ASSIST_SCRIPT;
      }
    } catch (e) { /* paginated page still labelled */ }
    done.push('/assistants/');
  }
  if (done.length) console.log('ai-lab honesty+routing registered:', done.join(' '));
  return done;
}

module.exports = { register, MARKER, LAB_ROWS, AI_ROWS };
