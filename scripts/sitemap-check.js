// Sitemap quality checker: node scripts/sitemap-check.js [baseUrl]
const base=process.argv[2]||'https://talk-to-someone.onrender.com';
(async()=>{const sm=await (await fetch(base+'/sitemap.xml')).text();const urls=[...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);console.log('URLs',urls.length);let bad=0;const titles=new Set();
for(const u of urls){const r=await fetch(u.replace('https://talk-to-someone.onrender.com',base));const h=await r.text();const t=(h.match(/<title>(.*?)<\/title>/)||[])[1]||'';const h1=(h.match(/<h1[ >]/g)||[]).length;
if(r.status!==200||h1!==1||titles.has(t)){bad++;console.log('BAD',u,r.status,'h1',h1,'title',t)}titles.add(t)}
console.log(bad?bad+' problems':'All OK');process.exit(bad?1:0)})();
