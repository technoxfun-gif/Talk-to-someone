'use strict';
/*
 * Infinity 3 Wave 2 (Task 4) — sitemap eligibility / indexation quality gate.
 * STAGING ONLY until Shivam approves a deploy. See report:
 * goals/chat-with-strangers-website/files/infinity3-seo-quality-wave2.md
 *
 * Evidence (local crawl of all 994 sitemap URLs, 14 Dec 2026):
 *  - 670 /communities/* pages: median 146 words, 80% of 5-word shingles are
 *    template boilerplate (present on >=50 pages), median max Jaccard
 *    similarity to nearest sibling 0.70, median only 19 unique shingles.
 *    They carry no members, posts or activity data, so most are thin
 *    doorway-style pages. Only the original curated broad-interest set
 *    (first 6 + Wave-2 36 = 42) stays indexable; the other 628 become
 *    discovery-only: still served 200, internally linked from the
 *    /communities/ hub, but noindex,follow and out of the sitemap.
 *  - /search/ and /my/ are utility/personal pages with no search intent:
 *    noindex,follow, out of the sitemap, URLs unchanged.
 *  - Everything else (home, core keyword/trust pages, hubs, blog, 59
 *    language landings, 217 country hubs) stays indexable. Country pages
 *    keep indexation because each carries unique factual data (capital,
 *    languages, time zone, culture notes) and distinct search intent.
 *
 * No URL is deleted or redirected by this module. To re-admit a community
 * page later: enrich it with genuinely unique content (and real demand),
 * then add its slug to INDEXABLE_COMMUNITIES.
 */
const INDEXABLE_COMMUNITIES = new Set([
  'cricket', 'gaming', 'music', 'anime', 'study', 'language-exchange',
  'football', 'movies', 'technology', 'education', 'travel', 'food',
  'books', 'fitness', 'photography', 'art-design', 'automobiles', 'comedy',
  'writing-poetry', 'chess', 'yoga-wellness', 'pets', 'startups-business',
  'space-science', 'fashion-beauty', 'gardening', 'history-culture',
  'careers', 'dance', 'programming', 'mathematics', 'environment',
  'motorcycles', 'podcasts', 'board-games', 'running-fitness',
  'personal-finance', 'parenting-family', 'camping-outdoors',
  'knitting-crafts', 'astronomy', 'sneakers-streetwear',
]);
const NOINDEX_UTILITY = new Set(['/search/', '/my/']);

function isIndexable(path) {
  if (NOINDEX_UTILITY.has(path)) return false;
  const m = /^\/communities\/([^/]+)\/$/.exec(path);
  if (m) return INDEXABLE_COMMUNITIES.has(m[1]);
  return true;
}
function robotsFor(path) {
  return isIndexable(path) ? 'index, follow' : 'noindex, follow';
}

/*
 * Honest country/community copy: never imply an active community, members
 * online, or a working group room. Community pages are interest-preference
 * landing pages; matching depends on who is actually online. Country pages
 * already state nobody is promised online (verified 217/217) and are left
 * untouched. Applied centrally after all waves register, so wave files
 * (which generated the "Join the free X community" descriptions) do not
 * each need editing.
 */
function applyHonestCopy(seoPages) {
  for (const [path, p] of Object.entries(seoPages)) {
    const m = /^\/communities\/([^/]+)\/$/.exec(path);
    if (!m || !p) continue;
    const name = (p.title || '').replace(/ Chat Community.*$/, '') || m[1];
    p.desc = (name + ' interest chat on ZEProX — anonymous, no login. Preference only: no members or activity claimed; matching depends on who is online. Adults 18+.').slice(0, 160);
    if (Array.isArray(p.intro)) {
      p.intro = p.intro.map((t) => /group rooms?/i.test(t)
        ? 'This is an interest-preference page, not a member community: there is no member list and no activity is claimed here. Set this interest and ZEProX will prefer a stranger who shares it; if nobody suitable is waiting, matching widens so a conversation can still happen. Free and anonymous, with a temporary chat name only.'
        : t);
    }
    if (Array.isArray(p.how)) {
      p.how = p.how.map((t) => /group rooms?|public room|create your own/i.test(t)
        ? 'Matching prefers someone with this interest, then widens if nobody suitable waits.'
        : t);
    }
    if (Array.isArray(p.faq)) {
      p.faq = p.faq.map(([q, a]) => /one-to-one instead/i.test(q)
        ? ['Is anyone from this interest online now?', 'Not promised. This page sets a preference only; matching depends on who is actually online, and widens if nobody suitable waits.']
        : [q, a]);
    }
  }
  const hub = seoPages['/communities/'];
  if (hub) {
    hub.desc = 'Interest-preference pages for anonymous chat on ZEProX: pick a topic and matching prefers a stranger who shares it. No member counts or activity are claimed. No login. Adults 18+.'
      .slice(0, 160);
  }
}

module.exports = { INDEXABLE_COMMUNITIES, NOINDEX_UTILITY, isIndexable, robotsFor, applyHonestCopy };
