'use strict';
/* Infinity 2.0 Wave 6 (LOCAL/STAGING): safety/security/perf audit fixes.
   - Search index was built before later hubs registered: append missing entries.
   - Discover hub links to new Assistants/Stories.
   Server-side: CSP frame-ancestors/base-uri/form-action/object-src added to
   SEC_HEADERS in server.js; flashcard self-XSS escape fixed in wave4.js. */
function apply(seoAdd,SEO_PAGES){
  const s=SEO_PAGES['/search/'];
  if(s&&!(s.extra||'').includes('zx-search-plus')){
    s.extra=(s.extra||'')+`<script>/*zx-search-plus*/try{IDX.push({t:'AI Assistants — 12 instant helpers',u:'/assistants/'},{t:'Stories — interactive adventures',u:'/stories/'},{t:'Planner — day plan goals budget',u:'/planner/'},{t:'Tools — 80 free tools',u:'/tools/'},{t:'Games — 54 playable games',u:'/games/'});if(typeof render==='function')render('');}catch(e){}</script>`;
  }
  const d=SEO_PAGES['/discover/'];
  if(d&&!(d.extra||'').includes('/assistants/')){
    d.extra=(d.extra||'')+'<div class="card"><h2>🆕 New in the universe</h2><p><a href="/assistants/">🤖 AI Assistants</a> · <a href="/stories/">📖 Stories</a> · <a href="/planner/">🗓️ Planner</a> · <a href="/daily/">📅 Daily</a> · <a href="/create/">🎨 Create</a></p></div>';
  }
}
module.exports={apply};
