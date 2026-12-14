'use strict';
/*
 * ZEProX Infinity 3 Wave 3 Task 5 — Contact/Support center + policy rewrite.
 * STAGING ONLY until Shivam approves a deploy. Registered from server.js
 * AFTER universe/flagship and after the Wave-1 privacy seoSet, so these
 * pages are the final word and no earlier wave copy can override them.
 *
 * Every factual claim below was checked against the actual code:
 *  - zx-consent.js: GTM/AdSense injected only after per-category opt-in;
 *    choice in localStorage (zx-consent-v1); withdraw via footer
 *    "Privacy choices" (revoking a loaded category reloads the page).
 *  - safety.js: zeprox_sid httpOnly cookie (180 days, SameSite=Lax, Secure
 *    on HTTPS); only the SHA-256 hash of the token is persisted; bans
 *    (7-day default), mutual blocks (max 500/session), strikes (24h decay),
 *    age flags and a metadata-only report queue (max 1000, no message text
 *    from the web client) in data/safety-state.json + data/reports.json.
 *  - Feature flags default DISABLED (fail-closed): video, voice, photo,
 *    confessions, public rooms. Server rejects them; text chat, private
 *    invite-code rooms, stickers/gifts/games, ScrollX and AI Friend remain.
 *  - 18+ is self-declaration + birth year only (year-only check). It is
 *    NOT ID/document verification and anyone can lie about their year.
 *  - WebRTC code (currently unreachable while video/voice are disabled)
 *    is STUN-only (stun.l.google.com:19302), no TURN: if re-enabled, a
 *    peer could learn your IP address from ICE candidates.
 *  - Aggregate metrics are in-memory counters only (no IDs, IPs,
 *    usernames or messages) and reset on restart.
 *  - /sw.js is still served (third-party Monetag worker file) but no page
 *    in this codebase registers it. Disclosed as-is; removal is an owner
 *    decision (ZX3-009), not silently claimed away here.
 *
 * OWNER ACTION REQUIRED (do not invent): ZEProX has not yet published an
 * operator legal name, a private contact email, or a grievance officer.
 * Pages below say so openly with a visible placeholder instead of a fake
 * address. The only public route that exists today is in-app Report plus
 * the public GitHub issue tracker already linked from /contact/.
 */
const UPDATED = '14 December 2026';
const GITHUB_ISSUES = 'https://github.com/technoxfun-gif/ZEProX/issues';

const OWNER_PLACEHOLDER =
  '<div class="card"><h2>⚠️ Owner action required — private contact not yet published</h2>' +
  '<p>ZEProX has <strong>not yet published</strong> an operator legal name, a private contact ' +
  'email address, or a named grievance officer. This is a known gap (tracked as ZX3-008), ' +
  'not a hidden detail: until the owner publishes those details here, there is no private ' +
  'email route and no named officer to write to. We will not invent an address or a person.</p>' +
  '<p>What works today: <strong>Report inside a live chat</strong> (fastest for abuse), the ' +
  'self-service steps on this page, local emergency services (112 in India) for immediate ' +
  'danger, and the <a href="' + GITHUB_ISSUES + '" rel="noopener">public GitHub issue tracker</a> ' +
  'for non-sensitive bugs and feedback. GitHub issues are public — never post personal ' +
  'information, private conversations, passwords, verification codes, or exploit details there.</p></div>';

const DISABLED_NOTE =
  'Temporarily disabled for safety review: video calling, voice messages and voice rooms, ' +
  'photo/image sending, confessions, and public group rooms are switched off by default and ' +
  'rejected by the server. Text chat, private invite-code rooms, stickers, gifts, games, ' +
  'ScrollX and the clearly labelled AI Friend still work. Older pages or screenshots that ' +
  'show video, photos or confessions do not describe the current service.';

const AGE_NOTE =
  'Adults 18+ only, by self-declaration: before chatting you must declare that you are 18 ' +
  'or older and give a birth year, which the server re-checks (a year-only check, so someone ' +
  'who turns 18 later this calendar year passes). This is not ID or document verification ' +
  'and a person can lie about their year, so treat the 18+ rule as a barrier, not proof. ' +
  'If someone says or appears to be under 18, end the chat at once, do not ask for photos ' +
  'or personal details, and use Block and Report.';

const SESSION_NOTE =
  'One essential cookie, zeprox_sid, keeps you safe across refreshes: it is a random token ' +
  'in an httpOnly cookie (180 days, SameSite=Lax, Secure on HTTPS) and only a SHA-256 hash ' +
  'of it is stored on the server. That hash is what age-declaration flags, blocks, strikes, ' +
  'bans and report records attach to, so a block or ban survives a refresh and a server ' +
  'restart. Honest limit: clearing cookies or using another browser or device creates a new ' +
  'session, so cookie-based bans can be evaded; no IP or device fingerprinting is used to ' +
  'stop that.';

const CONSENT_NOTE =
  'Analytics (Google Tag Manager) and advertising (Google AdSense) scripts are not in the ' +
  'page HTML and load only if you accept that category in the consent banner. Consent Mode ' +
  'starts fully denied; rejecting keeps chat fully working. If you accept, Google and its ' +
  'partners may set cookies and use data under their own policies, including for personalised ' +
  'ads. Change or withdraw your choice anytime with Privacy choices in the footer; withdrawing ' +
  'a category that already loaded reloads the page so the Google scripts are removed.';

const METRICS_NOTE =
  'Running the service uses privacy-safe aggregate counters only: page-section views, chat ' +
  'starts, matches, waiting-time buckets and a safety-report count, kept in server memory ' +
  'with no IDs, IP addresses, usernames or messages, and reset whenever the server restarts. ' +
  'They are totals for operating the site, never a per-person history.';

const MESSAGES_NOTE =
  'Private chat messages are relayed live between the two paired people and are not stored ' +
  'on the server, so there is no chat history to recover, leak, or hand over later. The same ' +
  'applies to private-room messages. Anything you type is still visible to the other person, ' +
  'who may remember or screenshot it — never share identifying or sensitive details.';

const WEBRTC_NOTE =
  'About video and voice if they ever return: they are currently disabled, so no WebRTC ' +
  'connection is set up. The dormant code is peer-to-peer with STUN only ' +
  '(stun.l.google.com:19302) and no TURN relay, which means a call partner could learn your ' +
  'IP address from connection candidates. ZEProX would not record such a call, but the other ' +
  'person could. Do not treat any future video or voice feature as IP-anonymous unless a ' +
  'TURN relay is added and this page is updated to say so.';

function page(obj) { return obj; }

function register(seoAdd, SEO_PAGES) {
  const add = (path, obj, label) => { SEO_PAGES[path] = obj; seoAdd(path, obj, label); };

  /* ---------------- Contact / Support center ---------------- */
  add('/contact/', page({
    title: 'Contact ZEProX – Support Center',
    desc: 'ZEProX support center: general help, safety reports, privacy and deletion requests, abuse, copyright, grievances, security and FAQ. Adults 18+.',
    h1: 'Contact & Support Center', crumb: 'Contact',
    intro: [
      'Pick the route that matches your problem below. Abuse inside a live chat is fastest with the Report button in that chat — it ends the conversation immediately and needs no reply from anyone.',
      'Honest limit first: ZEProX has not yet published a private contact email, an operator legal name, or a grievance officer. The routes that exist today are in-app Report, the self-service pages in this support center, emergency services for immediate danger, and a public GitHub issue tracker for non-sensitive bugs and feedback.',
      'Last updated: ' + UPDATED + '. Never send passwords, verification codes, payment details or private conversations to anyone claiming to be ZEProX support.',
    ],
    how: [
      'In danger or a child at risk: call local emergency services first (112 in India).',
      'Abuse in a live chat: tap Report, then Block. See Safety report.',
      'Everything else: choose the matching support page below and follow its steps.',
    ],
    fh: 'Choose your route',
    fp: [DISABLED_NOTE, AGE_NOTE],
    extra:
      '<div class="card"><h2>Support routes</h2><ul>' +
      '<li><a href="/contact/general/">General contact &amp; feedback</a> — bugs, accessibility, suggestions</li>' +
      '<li><a href="/contact/safety-report/">Safety report</a> — report a person, child-safety routes</li>' +
      '<li><a href="/contact/abuse/">Abuse, harassment &amp; scams</a> — impersonation, non-consensual images</li>' +
      '<li><a href="/contact/privacy-request/">Privacy request</a> — access, correction, questions</li>' +
      '<li><a href="/contact/deletion/">Data deletion</a> — remove what is on your device, request deletion</li>' +
      '<li><a href="/contact/copyright/">Copyright</a> — takedown and counter-notice information</li>' +
      '<li><a href="/contact/grievance/">Grievance procedure</a> — formal complaints and escalation</li>' +
      '<li><a href="/contact/security/">Security vulnerability</a> — responsible disclosure</li>' +
      '<li><a href="/contact/faq/">Support FAQ</a> — bans, disabled features, chat recovery, consent</li>' +
      '</ul></div>' + OWNER_PLACEHOLDER,
    faq: [
      ['Is there a contact email address?', 'Not yet. No private email is published today, and this page will say so until the owner publishes one. Use in-app Report for abuse and the public GitHub tracker only for non-sensitive issues.'],
      ['Can support recover a deleted or past chat?', 'No. Private messages are relayed live and not stored, so nobody can retrieve or review a past private conversation.'],
      ['How fast will I get a reply?', 'No response time is promised. In-app Report and Block act immediately; other routes have no published service-level commitment until a private contact and grievance officer exist.'],
    ],
    rel: ['contact/safety-report', 'contact/faq', 'safety', 'privacy', 'terms'],
  }), 'Contact & Support');

  add('/contact/general/', page({
    title: 'General Contact & Feedback | ZEProX',
    desc: 'Contact ZEProX about bugs, accessibility, feedback and general questions. What to include, and what never to post publicly.',
    h1: 'General Contact & Feedback', crumb: 'General Contact',
    intro: [
      'For website bugs, broken pages, accessibility problems, translation errors and feature suggestions, the public route that exists today is the GitHub issue tracker: ' + GITHUB_ISSUES,
      'A good report names the page URL, your browser and device, what you expected, and what happened instead. Screenshots help only if they contain no personal information and no private conversation.',
      'Last updated: ' + UPDATED + '.',
    ],
    how: [
      'Check the Support FAQ first — bans, disabled video/photo features and consent are answered there.',
      'Open the GitHub issue tracker and use a clear title.',
      'Describe the problem with page, browser and steps; remove all personal information first.',
    ],
    fh: 'What not to put in a public issue',
    fp: [
      'GitHub issues are public and searchable. Never post your real name, address, phone number, email, passwords, verification codes, payment details, private chat content, another person identity, or security exploit details. For abuse use in-app Report; for child safety use the Safety report page and authorities; for vulnerabilities use the Security page guidance.',
      'There is no private email route yet, so general feedback that needs privacy cannot be sent privately today. That gap is stated openly on the support center and tracked for the owner to close.',
    ],
    extra: OWNER_PLACEHOLDER,
    faq: [
      ['Where do I report a website bug?', 'On the public GitHub issue tracker linked above, with the page URL and browser, and no personal information.'],
      ['Can I suggest a feature privately?', 'Not today — no private contact email is published yet. Public suggestions can go to the GitHub tracker.'],
    ],
    rel: ['contact', 'contact/faq', 'contact/security', 'about'],
  }), 'General Contact');

  add('/contact/safety-report/', page({
    title: 'Safety Report – Report a Person | ZEProX',
    desc: 'How to report abuse on ZEProX: in-chat Report and Block, what is recorded, child-safety and emergency routes. Adults 18+.',
    h1: 'Safety Report', crumb: 'Safety Report',
    intro: [
      'The fastest safety action is inside the chat: tap Report. It ends the conversation at once, blocks that session from rematching with you, and records a report against their session. Block alone also ends the chat and prevents rematching, without a report.',
      'If a child is in immediate danger or a serious crime is happening, contact local emergency services first (112 in India). Do not wait for ZEProX.',
      'Last updated: ' + UPDATED + '.',
    ],
    how: [
      'Tap Report during the chat (choose spam, abuse, fake, unsafe or other if asked).',
      'Leave with Next or Stop if you only want out; use Block to never rematch that session.',
      'For child exploitation: do not download, save or forward material; report in chat, then contact police, cybercrime.gov.in (India) or report.cybertip.org (NCMEC CyberTipline).',
    ],
    fh: 'What a report records — and what it cannot do',
    fp: [
      'A report stores metadata only: time, reason category, context, the two temporary chat names, and hashed session IDs. The web client sends no message excerpt, so report records contain no chat text. Reports from 3 distinct sessions ban the reported session (7-day default ban); 3 abusive-language strikes do the same. There is no moderation dashboard yet, so the report queue is reviewed manually and no review time is promised.',
      MESSAGES_NOTE,
      AGE_NOTE,
      'Because private messages are not stored, nobody can review a past conversation after it ends. Reporting during the live chat is what makes enforcement possible. If someone threatens you off ZEProX or knows where you live, contact local police and preserve evidence on your own device as they advise.',
    ],
    faq: [
      ['What happens when I report someone?', 'The chat ends, that session cannot rematch with you, and a metadata-only report is recorded. Reports from 3 distinct sessions ban that session for 7 days by default.'],
      ['Can ZEProX read my past chat to investigate?', 'No. Private messages are relayed live and not stored, so there is nothing to retrieve or review afterwards.'],
      ['Someone said they are under 18. What do I do?', 'End the chat immediately, do not request photos or details, and tap Block and Report. If a child is at risk, contact emergency services or the child-safety routes above.'],
    ],
    rel: ['safety', 'reporting', 'contact/abuse', 'community-guidelines'],
  }), 'Safety Report');

  add('/contact/abuse/', page({
    title: 'Abuse, Harassment & Scams | ZEProX',
    desc: 'Report harassment, scams, impersonation and non-consensual images on ZEProX, and protect yourself from fraud and extortion.',
    h1: 'Abuse, Harassment & Scams', crumb: 'Abuse & Scams',
    intro: [
      'Harassment, threats, hate, sexual pressure, scams, impersonation, extortion and non-consensual intimate images are prohibited on ZEProX. In a live chat, Report and Block act immediately; this page covers abuse that continues outside one chat or needs a takedown-style request.',
      'ZEProX staff will never ask for your password, verification code, money, gift cards or crypto. Anyone claiming to be staff and asking for those is a scammer — leave and report.',
      'Last updated: ' + UPDATED + '.',
    ],
    how: [
      'In chat: Report, then Block. Do not argue, pay, or move to another app when pressured.',
      'Threats, extortion or stalking: contact local police (112 in India for emergencies) and keep evidence on your device.',
      'Non-consensual image of you: do not re-share it; note where you saw it and use the grievance/copyright routes plus authorities where needed.',
    ],
    fh: 'Honest limits of takedown here',
    fp: [
      'Photo sending, video, voice and confessions are currently disabled, and private messages are not stored, so ZEProX usually holds no copy of abusive content to remove or hand over. Public ScrollX posts exist only in server memory and disappear on restart; there is no per-post report button yet, which is a known gap. A private abuse-desk email is also not published yet, so sensitive abuse reports cannot be sent privately to ZEProX today — use authorities for anything serious and never post personal details on the public GitHub tracker.',
      DISABLED_NOTE,
    ],
    extra: OWNER_PLACEHOLDER,
    faq: [
      ['Someone is blackmailing me. What should I do?', 'Stop replying, do not pay, save evidence on your device, and contact local police or cybercrime.gov.in in India. Report and block the session in ZEProX as well.'],
      ['Can ZEProX delete a photo someone sent?', 'Photo sending is disabled and private content is not stored, so there is normally no server copy to delete. If the image appears elsewhere, report it to that platform and to authorities.'],
    ],
    rel: ['contact/safety-report', 'safety', 'acceptable-use', 'contact/grievance'],
  }), 'Abuse & Scams');

  add('/contact/privacy-request/', page({
    title: 'Privacy Request | ZEProX',
    desc: 'Make a privacy request to ZEProX: what data exists without an account, access and correction, consent choices and limits.',
    h1: 'Privacy Request', crumb: 'Privacy Request',
    intro: [
      'ZEProX has no accounts, so there is usually no personal profile to access, correct or export. This page explains what does exist, what you can control yourself right now, and how a formal privacy request would work once a private contact is published.',
      'Last updated: ' + UPDATED + '. Read the Privacy Policy and Cookie Policy for the full picture.',
    ],
    how: [
      'Change analytics/ads consent anytime: Privacy choices in the footer.',
      'See or remove on-device data: clear site data in your browser (see Data deletion).',
      'For a formal request, use the grievance procedure page; include only the minimum detail needed and no passwords or chat content.',
    ],
    fh: 'What data a request could even cover',
    fp: [
      SESSION_NOTE,
      'Server-side safety records are keyed by a hashed session ID, not by your name or email, because ZEProX never collects those to chat. Without your session cookie, the operator cannot tell which hashed record is yours, and ZEProX will not ask you to send the cookie token — treat it like a password. Aggregate metrics contain no per-person data at all.',
      CONSENT_NOTE,
      METRICS_NOTE,
    ],
    extra: OWNER_PLACEHOLDER,
    faq: [
      ['Can I get a copy of my chat history?', 'No. Private messages are relayed live and not stored, so no chat history exists to copy or export.'],
      ['How do I withdraw analytics or ads consent?', 'Use Privacy choices in the footer, reject or customise, and save. Withdrawing a category that already loaded reloads the page to remove the Google scripts.'],
    ],
    rel: ['privacy', 'cookies', 'contact/deletion', 'data-retention'],
  }), 'Privacy Request');

  add('/contact/deletion/', page({
    title: 'Data Deletion Request | ZEProX',
    desc: 'Delete your ZEProX data: clear local storage and the session cookie yourself, what server safety records remain, and their retention.',
    h1: 'Data Deletion', crumb: 'Data Deletion',
    intro: [
      'There is no account to delete. Almost everything ZEProX keeps about your visit is on your own device, and you can delete it yourself in under a minute. This page is exact about the small server-side remainder.',
      'Last updated: ' + UPDATED + '.',
    ],
    how: [
      'In your browser site settings for zeprox.cyou, clear site data / cookies and local storage.',
      'That removes your consent choice, language, theme, favourites, notes, streak, poll token and the zeprox_sid session cookie from this device.',
      'Close the tab. Your next visit starts as a brand-new anonymous session.',
    ],
    fh: 'What remains on the server, honestly',
    fp: [
      'Safety records keyed by the hash of your old session token may remain: an age-declaration flag, block lists, strike counts, a ban until it expires (7-day default), distinct-reporter sets, and metadata-only report records (queue capped at the most recent 1000). They contain no name, email, phone number or message text, and once you delete the cookie nobody can link that hash back to you — including you, which is why a deletion request cannot identify a specific record without the token. Never send your session token to anyone.',
      'Safety records expire automatically: age-declaration flags and block lists after 180 days, strike records after 24 hours, distinct-reporter sets after 30 days, and report records after 90 days (or sooner once 1000 newer reports exist). Bans expire after 7 days by default. See the Data Retention page for the full table.',
      'Deleting your cookie also ends your block list and any ban attached to that session. That is a known limit of cookie-based safety, stated openly rather than hidden.',
    ],
    extra: OWNER_PLACEHOLDER,
    faq: [
      ['How do I delete my account?', 'There is no account. Clear site data for zeprox.cyou in your browser and close the tab; that deletes everything stored on your device.'],
      ['Can ZEProX delete my safety records on request?', 'Records are keyed by a one-way hash with no name or email attached, so a specific record cannot be identified as yours without the session token, which you must never share. Bans expire after 7 days by default; age flags and block lists expire after 180 days, reporter sets after 30 days, and report records after 90 days or 1000 newer reports, whichever comes first.'],
    ],
    rel: ['data-retention', 'privacy', 'cookies', 'contact/privacy-request'],
  }), 'Data Deletion');

  add('/contact/copyright/', page({
    title: 'Copyright & Takedown | ZEProX',
    desc: 'Copyright complaints on ZEProX: what a takedown notice should contain, counter-notices, repeat infringers and current limits.',
    h1: 'Copyright', crumb: 'Copyright',
    intro: [
      'ZEProX respects copyright. Most user content here is ephemeral — private messages are relayed live and not stored, and photo, video, voice and confessions are currently disabled — so there is usually no hosted copy to take down. Site pages, tools, games and ScrollX posts are the surfaces a copyright complaint could concern.',
      'Last updated: ' + UPDATED + '. This page is information, not legal advice.',
    ],
    how: [
      'Identify the copyrighted work and the exact ZEProX URL where you believe it appears.',
      'State that you are the rights holder or authorised to act, and that the use is not authorised.',
      'Send the notice through the grievance route once a private contact is published; do not post personal documents on the public GitHub tracker.',
    ],
    fh: 'Counter-notice and repeat infringers',
    fp: [
      'If your content was removed and you believe that was a mistake or the use is lawful, a counter-notice should identify the removed material and URL, state your good-faith belief, and give contact details for the dispute. Repeat infringers may have sessions banned under the Acceptable Use policy; because there are no accounts, enforcement attaches to sessions, which is a real limit.',
      'No copyright agent, operator legal name or private email is published yet. Inventing one would be worse than saying so: until the owner publishes those details, formal notices have no private destination, and this placeholder is the honest status.',
    ],
    extra: OWNER_PLACEHOLDER,
    faq: [
      ['Someone shared my work in a private chat. Can you remove it?', 'Private messages are not stored and photo sending is disabled, so ZEProX holds no copy to remove. Report the session in chat; for copies on other platforms, complain there.'],
      ['Where do I send a formal takedown notice?', 'No private copyright contact is published yet — see the owner-action notice above. Do not post personal documents publicly.'],
    ],
    rel: ['contact/grievance', 'acceptable-use', 'terms', 'contact'],
  }), 'Copyright');

  add('/contact/grievance/', page({
    title: 'Grievance Procedure | ZEProX',
    desc: 'ZEProX grievance procedure: how to file a formal complaint, what to include, escalation, and the unpublished grievance officer gap.',
    h1: 'Grievance Procedure', crumb: 'Grievance Procedure',
    intro: [
      'This page sets out how a formal grievance about ZEProX should be filed and escalated, and states plainly which part is not in place yet: no grievance officer name or private contact is published today.',
      'Emergencies and child safety never wait for a grievance process — call local emergency services (112 in India) and use the Safety report routes first.',
      'Last updated: ' + UPDATED + '.',
    ],
    how: [
      'Step 1 — In-chat problem: use Report and Block first; they act immediately.',
      'Step 2 — Written grievance: describe the issue, the page or feature, date and time, and the outcome you seek. Include no passwords, codes or private chat content.',
      'Step 3 — Escalation: if unresolved, restate the grievance referencing the first attempt, or approach the appropriate authority or consumer/cybercrime portal in your country.',
    ],
    fh: 'What is missing, and what is not promised',
    fp: [
      'Until the owner publishes an operator legal name, a private grievance email and a named grievance officer, a written grievance has no private destination and no acknowledgement or resolution timeline can honestly be promised. ZEProX does not claim compliance with any specific grievance timeline while that gap exists. When those details are published, this page must be updated with the officer name, contact, acknowledgement time and resolution time before any compliance claim is made.',
      'The public GitHub issue tracker remains available for non-sensitive complaints only. Never file a grievance containing personal information, abuse evidence or another person identity in public.',
    ],
    extra: OWNER_PLACEHOLDER,
    faq: [
      ['Who is the grievance officer?', 'Not yet published. No officer name or private contact exists today; the owner-action notice above is the current status, tracked as ZX3-008.'],
      ['How long will my grievance take?', 'No timeline is promised until a grievance officer and private contact are published. In-chat Report and Block still act immediately.'],
    ],
    rel: ['contact', 'contact/safety-report', 'privacy', 'terms'],
  }), 'Grievance Procedure');

  add('/contact/security/', page({
    title: 'Security Vulnerability Disclosure | ZEProX',
    desc: 'Responsibly disclose a ZEProX security vulnerability: scope, rules for testing, what to include, and current contact limits.',
    h1: 'Security Vulnerability Disclosure', crumb: 'Security Disclosure',
    intro: [
      'If you found a security flaw in ZEProX, thank you for reporting it responsibly. This page defines scope and rules so testing never harms other users.',
      'Last updated: ' + UPDATED + '.',
    ],
    how: [
      'Test only your own session and devices. Never access, alter or exfiltrate another person data or chats.',
      'No denial-of-service, spam, social engineering, or automated scanning that degrades the service.',
      'Report the affected URL or feature, impact, and minimal reproduction steps — without posting exploit details or personal data in public.',
    ],
    fh: 'Contact limit and safe harbour honesty',
    fp: [
      'No private security email is published yet, so there is currently no confidential disclosure channel; do not publish working exploit details on the public GitHub tracker. A non-sensitive heads-up that a flaw exists in a named feature, without reproduction details, is the most that should go public until the owner publishes a private contact.',
      'No bug bounty is offered and no safe-harbour legal promise is made on this page. Good-faith research that follows the rules above will not be treated as abuse by ZEProX, but that sentence is a policy intention, not a legal guarantee.',
      WEBRTC_NOTE,
    ],
    extra: OWNER_PLACEHOLDER,
    faq: [
      ['Is there a bug bounty?', 'No. No bounty programme exists and none is promised.'],
      ['Can I test with automated scanners?', 'No scanning that degrades the service or touches other users. Manual testing of your own session only.'],
    ],
    rel: ['contact/general', 'privacy', 'safety', 'contact/grievance'],
  }), 'Security Disclosure');

  add('/contact/faq/', page({
    title: 'Support FAQ | ZEProX',
    desc: 'ZEProX support FAQ: bans and appeals, disabled video and photos, chat recovery, consent, deletion, age rule and empty matching.',
    h1: 'Support FAQ', crumb: 'Support FAQ',
    intro: [
      'Straight answers about how ZEProX actually works today, including the limits. If your problem is abuse in a live chat, use Report in that chat first.',
      'Last updated: ' + UPDATED + '.',
    ],
    how: [
      'Banned or warned: read the ban answers below; bans expire.',
      'Feature missing: video, voice, photos, confessions and public rooms are disabled on purpose.',
      'Privacy control: Privacy choices in the footer, plus clearing site data.',
    ],
    fh: 'The short version',
    fp: [DISABLED_NOTE, AGE_NOTE, MESSAGES_NOTE],
    faq: [
      ['Why was I banned, and for how long?', 'Bans follow 3 abusive-language strikes or reports from 3 distinct sessions, and last 7 days by default. The ban attaches to your session cookie, so it survives refresh.'],
      ['Can I appeal a ban?', 'There is no appeal form or private contact yet, and no account to reinstate. Non-sensitive appeals can be raised on the public GitHub tracker without personal information; otherwise the ban expires on its own.'],
      ['Why can I not send photos or start video?', 'Photo sending, video, voice, confessions and public rooms are temporarily disabled for safety review and rejected by the server. Text chat still works.'],
      ['Can support recover my chat or tell me who someone was?', 'No. Messages are not stored and strangers are known only by temporary chat names. Nobody can identify or retrieve a past conversation.'],
      ['Why is nobody matching with me?', 'Matching depends on who is actually online; filters are a preference and widen after about ten seconds. ZEProX does not use fake users or fake online counts, so quiet times can mean waiting. The labelled AI Friend is available meanwhile.'],
      ['How do I stop analytics and ads?', 'Reject them in the consent banner or via Privacy choices in the footer. They load only after you accept that category, and chat works fully if you reject.'],
      ['How do I delete my data?', 'Clear site data for zeprox.cyou in your browser. There is no account; see the Data deletion page for the small hashed safety-record remainder.'],
      ['Is ZEProX really 18+?', 'The rule is 18+ with a self-declaration and birth-year check. It is not ID verification, so if someone seems under 18, leave and report.'],
    ],
    rel: ['contact', 'contact/safety-report', 'safety', 'privacy'],
  }), 'Support FAQ');

  /* ---------------- Policy pages (rewritten) ---------------- */
  add('/privacy/', page({
    title: 'Privacy Policy, No Account Needed | ZEProX',
    desc: 'ZEProX privacy: no login, email or phone; messages not stored; session cookie, consent-gated Google, aggregate metrics, local storage.',
    h1: 'Privacy Policy', crumb: 'Privacy',
    intro: [
      'Effective and last updated: ' + UPDATED + '. ZEProX asks for as little personal information as possible: no account, no email, no phone number, no password and no profile photo to chat. You use a temporary chat name plus optional preferences (gender preference, interests, language, country) that are used to match you and shown to your match.',
      MESSAGES_NOTE,
    ],
    how: [
      'Use a chat name that does not identify you.',
      'Keep real name, address, school, workplace, phone, passwords and money details private.',
      'Control analytics/ads in Privacy choices; clear site data to delete on-device data.',
    ],
    fh: 'Exactly what is processed',
    fp: [
      SESSION_NOTE,
      'Safety records: hashed session IDs with age-declaration flags, mutual block lists (up to 500 per session), strike counts, bans (7-day default expiry), distinct-reporter sets, and a metadata-only report queue (time, reason, context, chat names, session hashes; no message text from the web client; most recent 1000 kept). See Data Retention for periods and gaps.',
      CONSENT_NOTE,
      METRICS_NOTE,
      'On your device: local storage holds your consent choice, language, theme, favourites, notes/todos and similar tool data, visit streak, poll token, auto-translate and AI-memory preferences. It stays in your browser until you clear site data. See the Cookie Policy for the key list.',
      'Technical data: like any website, the hosting infrastructure receives your IP address and browser details to deliver pages, rate-limit abuse and keep the service running. Your IP is never shown to chat partners. Rate-limit counters are held in memory.',
      DISABLED_NOTE,
      WEBRTC_NOTE,
      'Telegram: an optional bot may be unavailable. If you use it, Telegram provides your Telegram chat ID so messages can be relayed; the session identity is hashed like the web cookie, age declaration still applies, and Telegram handles your account under its own policy.',
      'A service-worker file is still served at /sw.js containing third-party Monetag code, but no ZEProX page in the current codebase registers it, so a fresh visit does not install it. Whether that file should exist at all is an open owner decision; if you previously allowed notifications from this site, you can revoke them in browser site settings.',
      'Your rights: with no account and no stored messages there is usually nothing identifiable to access, correct or delete on the server; on-device data is yours to clear anytime. Formal requests follow the Privacy request and Grievance pages. No operator legal name or private contact email is published yet — that gap is stated, not hidden.',
    ],
    faq: [
      ['Do I need an account or email?', 'No. No login, email, phone number or registration is required to chat.'],
      ['Are private messages stored?', 'No. They are relayed live and not stored on the server. Safety records hold hashed session IDs and report metadata only, never chat text from the web client.'],
      ['What cookies and tracking exist?', 'One essential safety session cookie, plus Google analytics/ads only after you accept that category. Rejecting keeps chat fully working.'],
      ['Can other users see my IP address?', 'Not in text chat. Video and voice are disabled; if they return with STUN only, a peer could learn your IP, and this policy says so openly.'],
    ],
    rel: ['cookies', 'data-retention', 'contact/privacy-request', 'safety'],
  }), 'Privacy Policy');

  add('/cookies/', page({
    title: 'Cookie Policy | ZEProX',
    desc: 'ZEProX cookie policy: one essential safety session cookie, local storage keys, and Google cookies only after consent.',
    h1: 'Cookie Policy', crumb: 'Cookie Policy',
    intro: [
      'Last updated: ' + UPDATED + '. ZEProX sets one essential cookie itself. Everything else is either local storage on your device or Google cookies that exist only if you accept analytics or ads.',
      CONSENT_NOTE,
    ],
    how: [
      'Essential cookie: zeprox_sid keeps age flags, blocks, strikes, bans and reports working across refreshes.',
      'Consent choice: stored on-device as zx-consent-v1; change it via Privacy choices in the footer.',
      'Delete everything: clear site data for zeprox.cyou in your browser.',
    ],
    fh: 'The details',
    fp: [
      SESSION_NOTE,
      'Local storage keys used by features include zx-consent-v1 (privacy choice), tts-lang and tts-theme (language/theme), ttsStreak and ttsLastDay (visit streak), ttsPollToken (one daily poll vote), ttsSeenChat, tts-auto-translate, zx-favs, zx-note, zx-todo and similar tool keys (zx-habits, zx-gratitude, zx-focus, zx-poem, zx-story), and tts-ai-memory with tts-ai-memory-consent (only if you enable AI memory). They contain preferences and your own tool entries, stay on your device, and are deleted by clearing site data.',
      'If you accept analytics, Google Tag Manager loads with Consent Mode granting analytics storage only (ad storage stays denied unless you also accept ads). If you accept ads, Google AdSense loads and Google and its partners may set advertising cookies, including for personalised ads, under Google policies. Rejecting both means neither script loads at all.',
      'Blocking the essential session cookie in your browser will break chat entry, because the server requires a safety session before matching. Blocking Google cookies or rejecting consent never breaks chat.',
    ],
    table: {
      head: ['Name', 'Type', 'Purpose', 'Lifetime'],
      rows: [
        ['zeprox_sid', 'Essential cookie (httpOnly)', 'Safety session: age flag, blocks, strikes, bans, reports (hash stored server-side)', '180 days'],
        ['zx-consent-v1', 'Local storage', 'Your analytics/ads consent choice', 'Until you clear site data'],
        ['tts-lang, tts-theme', 'Local storage', 'Language and theme preferences', 'Until you clear site data'],
        ['ttsStreak, ttsLastDay, ttsPollToken, ttsSeenChat', 'Local storage', 'Visit streak, daily poll, seen-chat flag', 'Until you clear site data'],
        ['zx-favs, zx-note, zx-todo and tool keys', 'Local storage', 'Favourites and your own tool entries', 'Until you clear site data'],
        ['Google analytics/ads cookies', 'Third-party, consent only', 'Analytics and advertising if you accept those categories', 'Set by Google under its policies'],
      ],
    },
    faq: [
      ['Does ZEProX track me without consent?', 'No Google analytics or ads script loads before you accept that category. The essential session cookie and on-device preferences are the only defaults.'],
      ['How do I withdraw consent?', 'Privacy choices in the footer. Withdrawing a loaded category reloads the page so Google scripts are removed; also clear site data to remove cookies already set.'],
    ],
    rel: ['privacy', 'contact/privacy-request', 'contact/deletion', 'terms'],
  }), 'Cookie Policy');

  add('/terms/', page({
    title: 'Terms of Use – ZEProX Anonymous Chat',
    desc: 'ZEProX terms: adults 18+ by self-declaration, acceptable use, disabled features, enforcement, no guarantees, privacy summary.',
    h1: 'Terms of Use', crumb: 'Terms of Use',
    intro: [
      'Last updated: ' + UPDATED + '. By using ZEProX you agree to these terms and to the Acceptable Use policy and Community Guidelines, which form part of them. If you do not agree, do not use the service.',
      AGE_NOTE,
    ],
    how: [
      'Use a temporary chat name that does not identify you.',
      'Follow the Acceptable Use policy; respect a no the first time.',
      'Leave, Block or Report anyone who makes you uncomfortable.',
    ],
    fh: 'Service, enforcement and limits',
    fp: [
      'ZEProX provides anonymous one-to-one text chat, private invite-code rooms, interest matching, a labelled AI Friend, and tools/games/learn pages. ' + DISABLED_NOTE + ' Features may change, be limited, or be withdrawn for safety or operational reasons without notice.',
      'Enforcement: an automated filter masks abusive words, phone numbers, emails, links and secret codes; warnings and strikes, blocks, report-based bans (3 distinct reporters, 7-day default) and session removal may follow rule-breaking. Because there are no accounts, enforcement attaches to session cookies and can be evaded by clearing cookies — a stated limit, not a guarantee of a safe environment.',
      MESSAGES_NOTE + ' Other users may remember or screenshot what you share; you are responsible for what you send and for protecting your own information.',
      'The service is provided as available, without guarantees of matching, availability, other users behaviour, or fitness for any purpose. Matching depends on who is online; filters widen if nobody suitable waits. Nothing here is medical, legal, financial or emergency help — contact qualified professionals or emergency services where needed.',
      'Privacy, cookies and retention are described in the Privacy Policy, Cookie Policy and Data Retention pages. No operator legal name, private contact email or grievance officer is published yet; the Grievance Procedure page states that gap and the routes that exist today. These terms may be updated; the date above changes when they are.',
    ],
    faq: [
      ['What is the minimum age?', '18 or older, confirmed by self-declaration and birth year. It is not ID verification; under-18s must not use ZEProX.'],
      ['Can abusive users be removed?', 'Yes — filtering, strikes, blocks and reports from 3 distinct sessions can ban a session for 7 days by default. Cookie clearing can evade bans, which is stated openly.'],
      ['Is matching or availability guaranteed?', 'No. The service is as-available and matching depends on who is online. No fake users are used to fill quiet times.'],
    ],
    rel: ['acceptable-use', 'community-guidelines', 'privacy', 'contact/grievance'],
  }), 'Terms of Use');

  add('/acceptable-use/', page({
    title: 'Acceptable Use Policy | ZEProX',
    desc: 'ZEProX acceptable use: prohibited content and behaviour, consent, scams, automation, enforcement and appeals. Adults 18+.',
    h1: 'Acceptable Use Policy', crumb: 'Acceptable Use',
    intro: [
      'Last updated: ' + UPDATED + '. This policy applies to one-to-one chat, private rooms, ScrollX, the AI Friend, tools/games pages and any Telegram bot access. It forms part of the Terms of Use.',
      AGE_NOTE,
    ],
    how: [
      'Be an adult, be respectful, and respect consent and boundaries.',
      'Never share or solicit personal, financial or account information.',
      'Report abuse in chat; leave any conversation that feels wrong.',
    ],
    fh: 'Prohibited behaviour',
    fp: [
      'Absolutely prohibited: any sexual content involving minors, grooming, requesting photos from a minor, non-consensual intimate images, and illegal content or activity. Also prohibited: harassment, threats, hate, stalking, extortion, scams and fraud, spam and advertising, impersonation (including pretending to be staff or to be a real person when you are not), doxxing, encouraging self-harm or violence, and attempts to obtain passwords, verification codes, payment or personal data.',
      'Technical abuse is prohibited: bypassing safety flags, bans or rate limits, automated mass messaging or scraping that degrades the service, probing other users sessions, and distributing malware or phishing links. The safety filter masking links, numbers and abusive words is a guardrail, not permission to test its edges.',
      DISABLED_NOTE + ' Attempting to re-enable or circumvent disabled video, voice, photo, confession or public-room features is a violation.',
      'Enforcement may include message filtering, warnings and strikes, blocks, 7-day session bans (3 strikes or reports from 3 distinct sessions), longer or repeated bans for serious abuse, and reporting to authorities where the law requires. Appeals: no private appeal channel exists yet; non-sensitive appeals may use the public GitHub tracker without personal information, and bans expire on their own.',
    ],
    faq: [
      ['What happens if I break these rules?', 'Filtering, strikes, blocks and session bans, plus reporting to authorities for serious illegal behaviour where required.'],
      ['Can I advertise or share my social handles?', 'No spam or advertising, and sharing personal contact details is unsafe and filtered. Keep conversation on ZEProX and keep identity private.'],
    ],
    rel: ['community-guidelines', 'terms', 'safety', 'reporting'],
  }), 'Acceptable Use');

  add('/community-guidelines/', page({
    title: 'Community Guidelines | ZEProX',
    desc: 'ZEProX community guidelines in plain language: adults 18+, respect and consent, privacy, honesty, safety and enforcement.',
    h1: 'Community Guidelines', crumb: 'Community Guidelines',
    intro: [
      'Last updated: ' + UPDATED + '. ZEProX is for adults to have friendly anonymous conversations. Talk to people as you would want to be talked to, respect a no the first time, and leave any conversation that stops feeling good. Nobody owes anyone a reply, a photo, a call or personal details.',
      'These guidelines are the plain-language version of the Acceptable Use policy and form part of the Terms of Use.',
    ],
    how: [
      'Be 18 or older and use a chat name, never your real identity.',
      'Keep personal details private — yours and everyone else.',
      'Use Next to leave, Block to avoid someone, Report abuse as it happens.',
    ],
    fh: 'The rules, plainly',
    fp: [
      '1. Adults only. If someone says or appears to be under 18, end the chat and report. Sexual content involving minors or grooming is absolutely prohibited and reported where the law requires.',
      '2. Respect and consent. No harassment, threats, hate or repeated unwanted contact. Anything sexual only between consenting adults, and consent can be withdrawn anytime. Non-consensual intimate images are prohibited.',
      '3. Privacy. Never share or ask for real names, addresses, phone numbers, emails, passwords, school or workplace, financial details or codes. Do not screenshot people to embarrass or expose them.',
      '4. Honesty. No scams, spam, advertising or impersonation. AI Friend characters are clearly labelled AI; humans must not pretend otherwise.',
      '5. Safety first. Do not encourage self-harm, violence or illegal activity. In immediate danger contact emergency services (112 in India). For child exploitation: do not download or forward material; report in chat and to police, cybercrime.gov.in or report.cybertip.org.',
      DISABLED_NOTE,
      'Enforcement: filters mask abusive words, numbers, emails and links; Block prevents rematching; Report records metadata against a session; 3 strikes or reports from 3 distinct sessions ban a session for 7 days by default. Private messages are not stored, so reporting live matters.',
    ],
    faq: [
      ['Who do these guidelines apply to?', 'Everyone on ZEProX — chat, private rooms, ScrollX, AI Friend and any bot access. Adults 18+ only.'],
      ['How do I report someone?', 'Tap Report inside the chat. It ends the conversation, blocks rematching, and repeated reports ban the session.'],
    ],
    rel: ['acceptable-use', 'safety', 'reporting', 'terms'],
  }), 'Community Guidelines');

  add('/safety/', page({
    title: 'Anonymous Chat Safety Tips | ZEProX',
    desc: 'ZEProX safety center: 18+ self-declaration limits, session-cookie blocks and bans, reporting, disabled media, and staying safe.',
    h1: 'Safety Center', crumb: 'Safety',
    intro: [
      'Last updated: ' + UPDATED + '. No stranger-chat service can guarantee every person will behave well. ZEProX gives you a temporary chat name, a safety filter, and Next, Block and Report controls — plus honest limits, stated here instead of marketing promises.',
      AGE_NOTE,
    ],
    how: [
      'Use a chat name that does not identify you; share no personal details.',
      'Tap Next to leave, Block to never rematch that session, Report abuse as it happens.',
      'In immediate danger call emergency services (112 in India) before anything else.',
    ],
    fh: 'How safety actually works here',
    fp: [
      DISABLED_NOTE,
      SESSION_NOTE,
      'The filter masks abusive words, phone numbers, emails, links and secret-code patterns in one-to-one and room messages. It is automated and imperfect: coded language and new spellings can slip through, so your judgement and the Report button still matter. Three abusive-language strikes, or reports from 3 distinct sessions, ban a session for 7 days by default.',
      'Reporting records metadata only (time, reason, chat names, hashed session IDs) with no message text, because private messages are not stored. There is no moderation dashboard yet; the queue is reviewed manually and no review time is promised. Public rooms and confessions are disabled; ScrollX posts live only in server memory, have no per-post report yet, and disappear on restart.',
      WEBRTC_NOTE,
      'Child safety: if you encounter child sexual abuse material or grooming, do not download, save, screenshot or forward it. Leave, Report, and contact local police or 112 in India, cybercrime.gov.in, or the NCMEC CyberTipline at report.cybertip.org.',
      'Scam safety: never send money, gift cards, crypto, passwords or verification codes, and be sceptical of emergencies, prizes, investments or anyone pushing you to another app. ZEProX staff will never ask for those things.',
    ],
    faq: [
      ['Is anonymous chat completely safe?', 'No service can guarantee that. Use a temporary name, protect personal information, and use Block and Report. Age here is self-declared, not ID-verified.'],
      ['Are chat messages stored?', 'No. Private messages are relayed live and not stored. Report records hold metadata only, with no chat text.'],
      ['What should I do if someone is abusive?', 'Report during the chat, then Block. For threats or danger, contact local police or emergency services.'],
    ],
    rel: ['reporting', 'contact/safety-report', 'community-guidelines', 'privacy'],
  }), 'Safety Center');

  add('/reporting/', page({
    title: 'Reporting & Appeals | ZEProX',
    desc: 'How reporting, blocking, strikes, bans and appeals work on ZEProX, what is recorded, and the honest limits.',
    h1: 'Reporting & Appeals', crumb: 'Reporting',
    intro: [
      'Last updated: ' + UPDATED + '. This page explains exactly what Block, Report, strikes and bans do, what is recorded, and how appeals work today — including where the system is weak.',
    ],
    how: [
      'Next: leave and find someone else. Stop: leave the queue.',
      'Block: end the chat and never rematch that session, including after refresh.',
      'Report: Block plus a metadata-only report record against that session.',
    ],
    fh: 'Thresholds, records and appeals',
    fp: [
      'Thresholds: 3 abusive-language strikes (strikes decay after 24 hours) or reports from 3 distinct sessions ban a session for 7 days by default. Blocks are mutual and stored as hashed session pairs, up to 500 per session. A session never pairs with itself, and blocked pairs are excluded even when matching filters relax.',
      'Records: report queue entries hold time, reason category (spam, abuse, fake, unsafe, other), context, temporary chat names and hashed session IDs. The web client sends no excerpt, so no message text is kept. The queue keeps the most recent 1000 reports. There is no moderation UI yet; review is manual and no timeline is promised. You receive no case number and no outcome notification.',
      SESSION_NOTE + ' That also means a determined person can evade a ban with a new browser, and reports attach to sessions, not verified identities.',
      'Appeals: there is no appeal form, account, or private contact yet. A non-sensitive appeal may be raised on the public GitHub tracker without personal information; otherwise bans expire after 7 days by default. Serious safety reports belong with authorities as well as in-chat Report — see Safety report.',
      MESSAGES_NOTE,
    ],
    faq: [
      ['Will I be told the outcome of my report?', 'No. There is no case number or notification system. Report and Block protect you immediately regardless.'],
      ['Can a banned person just come back?', 'Clearing cookies or using another browser creates a new session, so yes, bans can be evaded. Block and report again; no fingerprinting is used.'],
    ],
    rel: ['contact/safety-report', 'safety', 'acceptable-use', 'contact/faq'],
  }), 'Reporting & Appeals');

  add('/data-retention/', page({
    title: 'Data Retention | ZEProX',
    desc: 'ZEProX data retention: what is kept, where, and for how long — messages, safety records, metrics and local storage.',
    h1: 'Data Retention', crumb: 'Data Retention',
    intro: [
      'Last updated: ' + UPDATED + '. The shortest retention is for the most sensitive thing: private chat messages are not stored at all. This page lists everything else with its actual period, including the automatic expiry period for every safety record.',
    ],
    how: [
      'Messages: relayed live, zero server retention.',
      'On-device data: yours until you clear site data.',
      'Safety records: hashed, capped, and automatically expired — see table.',
    ],
    fh: 'Retention in detail',
    fp: [
      METRICS_NOTE,
      'ScrollX posts and poll votes live in server memory only and are lost on restart. Confessions, public rooms, photo, voice and video are disabled, so no such content is accepted or retained. Private-room messages are relayed live like one-to-one chat.',
      'Automatic expiry runs in the server code: expired records are pruned when the safety store loads and at most hourly after that, and each safety map is capped at 50,000 sessions with expired/oldest records evicted first. The safety file still lives on the hosting instance disk, so a redeploy or instance replacement can clear it sooner than these periods — expiry is a maximum, not a promise that a record survives that long.',
      'Hosting and rate-limit data: IP-based rate-limit counters are in memory and reset on restart. The hosting provider may keep its own technical logs under its policies; ZEProX does not publish a log-retention period for the host because none has been confirmed by the owner.',
    ],
    table: {
      head: ['Data', 'Where', 'Retention'],
      rows: [
        ['Private chat and room messages', 'Relayed live only', 'Not stored'],
        ['Session cookie zeprox_sid', 'Your browser; hash on server', 'Cookie 180 days; hash in safety records below'],
        ['Age-declaration flag', 'Server safety file (hashed ID)', '180 days, then you declare again'],
        ['Block lists', 'Server safety file (hashed IDs)', 'Up to 500 per session; each block expires after 180 days'],
        ['Strikes', 'Server safety file (hashed ID)', 'Record expires after 24 hours'],
        ['Distinct-reporter sets', 'Server safety file (hashed IDs)', 'Only reporters from the last 30 days count; older entries expire'],
        ['Bans', 'Server safety file (hashed ID)', '7 days by default, then expired on next check'],
        ['Report records', 'Server report queue (metadata only)', '90 days, and at most the most recent 1000 kept'],
        ['Aggregate metrics', 'Server memory', 'Reset on restart'],
        ['ScrollX posts, poll votes', 'Server memory', 'Lost on restart'],
        ['Consent, preferences, tool data', 'Your browser local storage', 'Until you clear site data'],
        ['Google analytics/ads data', 'Google, only after consent', 'Under Google policies'],
      ],
    },
    faq: [
      ['How long are chats kept?', 'They are not kept. Private messages are relayed live with zero server retention.'],
      ['When are safety records deleted?', 'Automatically: bans after 7 days by default, strikes after 24 hours, distinct-reporter sets after 30 days, report records after 90 days (or 1000 newer reports), and age flags and block lists after 180 days. A redeploy can clear the safety file sooner.'],
    ],
    rel: ['privacy', 'contact/deletion', 'cookies', 'reporting'],
  }), 'Data Retention');

  return [
    '/contact/', '/contact/general/', '/contact/safety-report/', '/contact/abuse/',
    '/contact/privacy-request/', '/contact/deletion/', '/contact/copyright/',
    '/contact/grievance/', '/contact/security/', '/contact/faq/',
    '/privacy/', '/cookies/', '/terms/', '/acceptable-use/',
    '/community-guidelines/', '/safety/', '/reporting/', '/data-retention/',
  ];
}

module.exports = { register };
