'use strict';
/*
 * AI Lab honesty+routing check (Infinity3 Wave3 Task4).
 * Usage: node scripts/ai-lab-check.js [baseUrl]   (default http://127.0.0.1:3215)
 * Fetches /ai/, /ai/lab/, /assistants/ (+ ?full=1), asserts honest labels,
 * download sizes, WebGPU-vs-CPU routing, the 5 opt-in enhancement workflows,
 * absence of stale fake-AI claims, and that every inline script parses.
 * Exits non-zero on any failure. Does not download any model.
 */
const base = (process.argv[2] || 'http://127.0.0.1:3215').replace(/\/$/, '');
let failures = 0;
function ok(cond, label) {
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond) failures++;
}
async function get(path) {
  const r = await fetch(base + path);
  const body = await r.text();
  ok(r.status === 200, path + ' HTTP ' + r.status + ' (' + body.length + ' bytes)');
  return body;
}
function parseScripts(path, html) {
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter((m) => !/application\/ld\+json/.test(m[1]) && m[2].trim());
  let bad = 0;
  for (const [, , code] of scripts) {
    try { new Function(code); } catch (e) { bad++; console.log('  script parse error in ' + path + ': ' + e.message); }
  }
  ok(bad === 0, path + ' inline scripts parse (' + scripts.length + ' scripts, ' + bad + ' bad)');
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  let ldBad = 0;
  for (const [, code] of ld) { try { JSON.parse(code); } catch { ldBad++; } }
  ok(ldBad === 0, path + ' JSON-LD valid (' + ld.length + ' blocks)');
}
function has(html, needle, label) { ok(html.includes(needle), label + ' — contains: ' + needle.slice(0, 80)); }
function lacks(html, needle, label) { ok(!html.includes(needle), label + ' — absent: ' + needle.slice(0, 80)); }

(async () => {
  const lab = await get('/ai/lab/');
  const ai = await get('/ai/');
  const assist = await get('/assistants/');
  const assistFull = await get('/assistants/?full=1');

  // Lab: honesty table, runtime truth, sizes, consent gate, device routing.
  has(lab, 'zx-ai-honesty', 'lab honesty card');
  has(lab, 'Honest labels, sizes &amp; routing', 'lab honesty heading');
  has(lab, 'WebGPU vs CPU, honestly', 'lab runtime section');
  has(lab, 'they do not use WebGPU even if your device has it', 'lab CPU/WASM truth');
  has(lab, 'no CPU fallback', 'lab WebLLM no-CPU-fallback label');
  for (const size of ['~67 MB', '~100 MB', '~65 MB', '~300 MB', '~23 MB', '~90 MB', '~350–500 MB', '~150–250', '~300–450']) {
    has(lab, size, 'lab download size ' + size);
  }
  has(lab, 'zx-consent-', 'lab download consent gate');
  has(lab, 'DATA-SAVER ON', 'lab data-saver warning');
  has(lab, 'requestAdapter', 'lab WebGPU adapter check');
  has(lab, 'do not load both', 'lab duplicate WebLLM routing');
  has(lab, 'are rule-based templates, not AI models', 'lab assistants label');
  // Stale claims fixed.
  lacks(lab, 'Is this a chatbot LLM?</h3><p>No.', 'lab stale chatbot FAQ');
  has(lab, 'small real language model (SmolLM2-135M/360M or Qwen2.5-0.5B', 'lab corrected chatbot FAQ');
  lacks(lab, 'WebGPU, when present, can speed some models in newer runtimes', 'lab vague WebGPU claim');
  lacks(lab, 'AI-powered (real model, on-device): sentiment analysis and toxicity classification in this lab.', 'lab incomplete neural list');
  has(lab, 'image classification (CPU/WASM), and WebLLM chat', 'lab complete neural list');
  has(lab, 'Chat (WebLLM, WebGPU required, no CPU fallback): SmolLM2-135M-Instruct', 'lab model cards WebLLM');
  has(lab, 'Image: Xenova/vit-base-patch16-224', 'lab model cards ViT');

  // AI hub: labels, stale count fixed, 5 enhancement workflows.
  has(ai, 'zx-ai-honesty', 'ai honesty card');
  has(ai, '470 rule-based message template cards', 'ai assistants honest count');
  lacks(ai, '20 on-device helpers', 'ai stale 20 helpers');
  lacks(ai, 'ZEProX AI Assistants</a>', 'ai stale AI Assistants name');
  lacks(ai, 'Planned modules, only when tested', 'ai stale planned modules');
  has(ai, 'External service (MyMemory)', 'ai translator external label');
  has(ai, 'Keyword rule bot — not AI', 'ai website bot label');
  has(ai, 'id="zx-enhance"', 'ai enhancement panel');
  for (const id of ['zxEnhStarterBtn', 'zxEnhScamBtn', 'zxEnhQuizBtn', 'zxEnhCoachBtn', 'zxEnhMatchBtn']) {
    has(ai, 'id="' + id + '"', 'ai enhancement workflow ' + id);
  }
  has(ai, 'Toxicity is not scam detection', 'ai scam caveat');
  has(ai, 'rule result above still stands', 'ai graceful fallback copy');
  has(ai, 'Xenova/all-MiniLM-L6-v2', 'ai embeddings model');
  has(ai, 'Xenova/toxic-bert', 'ai toxicity model');
  has(ai, 'Xenova/distilbert-base-cased-distilled-squad', 'ai QA model');
  has(ai, 'Xenova/distilbert-base-uncased-finetuned-sst-2-english', 'ai sentiment model');
  // Enhancement reads existing rule outputs (connected, not standalone).
  for (const src of ['"scIn"', '"qzOut"', '"ccOut"', '"kaIn"']) has(ai, src, 'ai enhancement reads rule output ' + src);

  // Assistants: honest card + per-card badge observer, full page still intact.
  has(assist, '470 rule-based templates, not AI', 'assistants honesty card');
  has(assist, 'Rule-based template · not AI · no download', 'assistants per-card badge');
  has(assist, 'MutationObserver', 'assistants badge observer for load-more');
  const cards = (assistFull.match(/class="u-card"/g) || []).length;
  ok(cards >= 470, 'assistants ?full=1 u-cards >= 470 (got ' + cards + ')');
  has(assistFull, 'zx-ai-honesty', 'assistants full honesty card');

  parseScripts('/ai/lab/', lab);
  parseScripts('/ai/', ai);
  parseScripts('/assistants/', assist);

  console.log(failures === 0 ? 'AI-LAB CHECK: ALL PASS' : 'AI-LAB CHECK: ' + failures + ' FAILURES');
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error('AI-LAB CHECK ERROR', e); process.exit(1); });
