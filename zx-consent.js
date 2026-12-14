/* ZEProX consent gate (Infinity3 Wave1 E).
   Google Tag Manager (analytics) and AdSense (ads) are NOT present in page
   HTML and are injected only after the visitor accepts that category.
   Choice is stored on-device in localStorage; withdraw/change anytime via
   the footer "Privacy choices" button (data-zx-consent-open). */
(function () {
  'use strict';
  var KEY = 'zx-consent-v1';
  var GTM_ID = 'GTM-PD57N8JW';
  var ADS_CLIENT = 'ca-pub-4955491745019521';
  var loaded = { analytics: false, ads: false };

  var STR = {
    en: { title: 'Your privacy choices', body: 'Chat messages are relayed live and are not stored on our server. Your language, theme and this choice are saved on this device. Analytics (Google Tag Manager) and ads (Google AdSense) load only if you accept them; Google may then set cookies. Rejecting keeps chat fully working.', accept: 'Accept all', reject: 'Reject all', custom: 'Customize', save: 'Save choices', analytics: 'Analytics', ads: 'Ads', privacy: 'Privacy policy', settings: 'Privacy choices' },
    hi: { title: 'आपकी गोपनीयता पसंद', body: 'चैट संदेश लाइव भेजे जाते हैं और हमारे सर्वर पर नहीं रखे जाते। आपकी भाषा, थीम और यह पसंद इस डिवाइस पर सेव होती है। Analytics (Google Tag Manager) और ads (Google AdSense) केवल आपकी स्वीकृति पर लोड होते हैं; तब Google cookies लगा सकता है। अस्वीकार करने पर भी चैट पूरी तरह चलती है।', accept: 'सभी स्वीकारें', reject: 'सभी अस्वीकारें', custom: 'चुनें', save: 'पसंद सेव करें', analytics: 'Analytics', ads: 'Ads', privacy: 'Privacy policy', settings: 'Privacy choices' },
    ur: { title: 'آپ کی پرائیویسی پسند', body: 'چیٹ پیغامات لائیو بھیجے جاتے ہیں اور ہمارے سرور پر محفوظ نہیں ہوتے۔ آپ کی زبان، تھیم اور یہ پسند اس ڈیوائس پر محفوظ ہوتی ہے۔ Analytics (Google Tag Manager) اور ads (Google AdSense) صرف آپ کی اجازت پر لوڈ ہوتے ہیں؛ تب Google cookies لگا سکتا ہے۔ انکار پر بھی چیٹ مکمل چلتی ہے۔', accept: 'سب قبول کریں', reject: 'سب رد کریں', custom: 'منتخب کریں', save: 'پسند محفوظ کریں', analytics: 'Analytics', ads: 'Ads', privacy: 'Privacy policy', settings: 'Privacy choices' },
    ar: { title: 'خيارات الخصوصية', body: 'تُرسل رسائل الدردشة مباشرة ولا تُحفظ على خادمنا. تُحفظ لغتك والمظهر وهذا الاختيار على هذا الجهاز. لا تُحمَّل أدوات التحليلات (Google Tag Manager) والإعلانات (Google AdSense) إلا بموافقتك؛ عندها قد يضع Google ملفات تعريف ارتباط. الرفض لا يمنع الدردشة.', accept: 'قبول الكل', reject: 'رفض الكل', custom: 'تخصيص', save: 'حفظ الخيارات', analytics: 'Analytics', ads: 'Ads', privacy: 'Privacy policy', settings: 'Privacy choices' },
    my: { title: 'ကိုယ်ရေးကိုယ်တာ ရွေးချယ်မှု', body: 'ချတ်မက်ဆေ့ချ်များကို တိုက်ရိုက်ပို့ပြီး ကျွန်ုပ်တို့ server တွင် မသိမ်းပါ။ သင့်ဘာသာ၊ theme နှင့် ဤရွေးချယ်မှုကို ဤ device တွင် သိမ်းသည်။ Analytics (Google Tag Manager) နှင့် ads (Google AdSense) ကို သင်လက်ခံမှသာ load လုပ်ပြီး Google က cookies ထားနိုင်သည်။ ငြင်းပယ်လျှင်လည်း ချတ် အပြည့်အဝ အလုပ်လုပ်သည်။', accept: 'အားလုံး လက်ခံပါ', reject: 'အားလုံး ငြင်းပါ', custom: 'ရွေးချယ်ပါ', save: 'သိမ်းပါ', analytics: 'Analytics', ads: 'Ads', privacy: 'Privacy policy', settings: 'Privacy choices' }
  };
  var lang = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
  var t = STR[lang] || STR.en;

  function readChoice() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var c = JSON.parse(raw);
      if (!c || c.v !== 1 || typeof c.analytics !== 'boolean' || typeof c.ads !== 'boolean') return null;
      return c;
    } catch (e) { return null; }
  }
  function storeChoice(c) {
    try { localStorage.setItem(KEY, JSON.stringify({ v: 1, analytics: !!c.analytics, ads: !!c.ads, ts: new Date().toISOString() })); } catch (e) {}
    window.__zxConsent = { analytics: !!c.analytics, ads: !!c.ads };
  }

  function loadAnalytics(adsGranted) {
    if (loaded.analytics) return;
    loaded.analytics = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = window.gtag || gtag;
    /* Consent Mode v2: everything denied by default, then grant only what
       the visitor accepted, before the GTM container itself loads. */
    gtag('consent', 'default', {
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
      analytics_storage: 'denied', functionality_storage: 'granted', security_storage: 'granted'
    });
    gtag('consent', 'update', {
      analytics_storage: 'granted',
      ad_storage: adsGranted ? 'granted' : 'denied',
      ad_user_data: adsGranted ? 'granted' : 'denied',
      ad_personalization: adsGranted ? 'granted' : 'denied'
    });
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var j = document.createElement('script');
    j.async = true;
    j.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    document.head.appendChild(j);
  }
  function loadAds() {
    if (loaded.ads) return;
    loaded.ads = true;
    var j = document.createElement('script');
    j.async = true;
    j.crossOrigin = 'anonymous';
    j.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ADS_CLIENT;
    document.head.appendChild(j);
  }
  function applyChoice(c) {
    window.__zxConsent = { analytics: !!c.analytics, ads: !!c.ads };
    if (c.analytics) loadAnalytics(c.ads);
    if (c.ads) loadAds();
  }

  var banner = null;
  function buildBanner() {
    if (banner) return banner;
    var style = document.createElement('style');
    style.textContent =
      '#zx-consent{position:fixed;inset-inline:12px;bottom:12px;z-index:9999;max-width:640px;margin:0 auto;background:#14121D;color:#fff;border:1px solid rgba(255,255,255,.35);border-radius:18px;padding:18px 20px;box-shadow:0 18px 50px rgba(0,0,0,.5);font:400 15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Devanagari","Nirmala UI",sans-serif}' +
      '#zx-consent h2{margin:0 0 8px;font-size:18px}#zx-consent p{margin:0 0 14px;color:#E6E9FF}' +
      '#zx-consent a{color:#F0C419}.zx-consent-btns{display:flex;flex-wrap:wrap;gap:10px}' +
      '#zx-consent button{cursor:pointer;border-radius:999px;padding:10px 18px;font-weight:800;font-size:15px;border:2px solid #F0C419;background:#F0C419;color:#14121D}' +
      '#zx-consent button.zx-secondary{background:transparent;color:#fff;border-color:rgba(255,255,255,.6)}' +
      '#zx-consent button:focus-visible{outline:3px solid #4CE0B3;outline-offset:2px}' +
      '#zx-consent-custom{display:none;margin:0 0 14px;gap:18px;flex-wrap:wrap}' +
      '#zx-consent-custom.open{display:flex}#zx-consent-custom label{display:inline-flex;gap:8px;align-items:center;font-weight:700;cursor:pointer}' +
      '#zx-consent-custom input{width:20px;height:20px;accent-color:#F0C419}';
    document.head.appendChild(style);

    banner = document.createElement('section');
    banner.id = 'zx-consent';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', t.title);
    banner.hidden = true;
    banner.innerHTML =
      '<h2></h2><p></p>' +
      '<div id="zx-consent-custom">' +
      '<label><input type="checkbox" id="zx-consent-analytics"> <span data-k="analytics"></span></label>' +
      '<label><input type="checkbox" id="zx-consent-ads"> <span data-k="ads"></span></label></div>' +
      '<div class="zx-consent-btns">' +
      '<button type="button" id="zx-consent-accept"></button>' +
      '<button type="button" id="zx-consent-reject"></button>' +
      '<button type="button" id="zx-consent-customize" class="zx-secondary" aria-expanded="false"></button>' +
      '<button type="button" id="zx-consent-save" class="zx-secondary" hidden></button>' +
      '</div>';
    banner.querySelector('h2').textContent = t.title;
    var p = banner.querySelector('p');
    p.textContent = t.body + ' ';
    var link = document.createElement('a');
    link.href = '/privacy/';
    link.textContent = t.privacy;
    p.appendChild(link);
    banner.querySelector('[data-k="analytics"]').textContent = t.analytics;
    banner.querySelector('[data-k="ads"]').textContent = t.ads;
    banner.querySelector('#zx-consent-accept').textContent = t.accept;
    banner.querySelector('#zx-consent-reject').textContent = t.reject;
    banner.querySelector('#zx-consent-customize').textContent = t.custom;
    banner.querySelector('#zx-consent-save').textContent = t.save;
    document.body.appendChild(banner);

    function save(c) {
      var revokeLoaded = (loaded.analytics && !c.analytics) || (loaded.ads && !c.ads);
      storeChoice(c);
      banner.hidden = true;
      if (revokeLoaded) { location.reload(); return; } /* unload already-loaded Google scripts */
      applyChoice(c);
    }
    banner.querySelector('#zx-consent-accept').addEventListener('click', function () { save({ analytics: true, ads: true }); });
    banner.querySelector('#zx-consent-reject').addEventListener('click', function () { save({ analytics: false, ads: false }); });
    var customBtn = banner.querySelector('#zx-consent-customize');
    customBtn.addEventListener('click', function () {
      var panel = banner.querySelector('#zx-consent-custom');
      var open = panel.classList.toggle('open');
      customBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      banner.querySelector('#zx-consent-save').hidden = !open;
    });
    banner.querySelector('#zx-consent-save').addEventListener('click', function () {
      save({
        analytics: banner.querySelector('#zx-consent-analytics').checked,
        ads: banner.querySelector('#zx-consent-ads').checked
      });
    });
    return banner;
  }

  function openSettings() {
    var b = buildBanner();
    var c = readChoice() || { analytics: false, ads: false };
    b.querySelector('#zx-consent-analytics').checked = !!c.analytics;
    b.querySelector('#zx-consent-ads').checked = !!c.ads;
    b.hidden = false;
    var first = b.querySelector('#zx-consent-accept');
    if (first) first.focus();
  }
  window.zxOpenConsentSettings = openSettings;

  function wireFooter() {
    var btns = document.querySelectorAll('[data-zx-consent-open]');
    if (!btns.length) {
      var footer = document.querySelector('footer');
      if (footer) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-zx-consent-open', '');
        b.textContent = t.settings;
        b.style.cssText = 'background:none;border:0;color:inherit;text-decoration:underline;cursor:pointer;font:inherit;padding:6px';
        footer.appendChild(b);
        btns = [b];
      }
    }
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); openSettings(); });
    });
  }

  function init() {
    wireFooter();
    var choice = readChoice();
    if (choice) { applyChoice(choice); return; }
    window.__zxConsent = { analytics: false, ads: false };
    buildBanner().hidden = false;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
