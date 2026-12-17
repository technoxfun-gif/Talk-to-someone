/* ZEProX design helpers — Infinity 3 Wave 2/3 (staging).
   Hides section headings left empty after a search/filter hides all of
   their content (ZX3-020), and restores them when content returns.
   Wave 3 (ZX3-029/032): injects a hamburger button into the homepage,
   app-view and seoPage headers; below 1024px it toggles the primary nav
   as a dropdown panel (CSS in zx-design.css). Without JS the homepage /
   template scroll-strip nav remains as the fallback.
   Loaded with defer by the homepage and the seoPage template. */
(function () {
  'use strict';
  var navUid = 0;
  function addBurger(header, nav, place) {
    if (!header || !nav || header.querySelector('.zx-burger')) return;
    if (!nav.id) nav.id = 'zx-primary-nav-' + (++navUid);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'zx-burger';
    btn.setAttribute('aria-label', window.ZXI18N ? ZXI18N.tt('openMenu') : 'Open menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', nav.id);
    btn.innerHTML = '<span aria-hidden="true">☰</span>' +
      '<span class="zx-burger-label" aria-hidden="true" data-zx-i18n="menu">' + (window.ZXI18N ? ZXI18N.tt('menu') : 'Menu') + '</span>';
    function setOpen(open) {
      header.classList.toggle('zx-nav-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', window.ZXI18N ? ZXI18N.tt(open ? 'closeMenu' : 'openMenu') : (open ? 'Close menu' : 'Open menu'));
    }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!header.classList.contains('zx-nav-open'));
    });
    nav.addEventListener('click', function (e) {
      // Close after choosing a destination; keep open while expanding a
      // Connect/Explore <details> group.
      if (e.target.closest && e.target.closest('a,button')) setOpen(false);
    });
    document.addEventListener('click', function (e) {
      if (header.classList.contains('zx-nav-open') && !header.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('zx-nav-open')) {
        setOpen(false); btn.focus();
      }
    });
    place(btn);
    header.classList.add('zx-burger-ready');
  }
  function initBurgers() {
    var home = document.querySelector('.home-header');
    if (home) addBurger(home, home.querySelector('.zx-nav'), function (btn) {
      var act = home.querySelector('.zx-head-actions');
      if (act) home.insertBefore(btn, act); else home.appendChild(btn);
    });
    var seo = document.querySelector('header.site-head');
    if (seo) addBurger(seo, seo.querySelector('.zx-nav'), function (btn) {
      seo.insertBefore(btn, seo.lastElementChild);
    });
    document.querySelectorAll('header.sticky').forEach(function (header) {
      var nav = header.querySelector('nav');
      if (!nav) return; // chat header: toolbar wraps, no primary nav
      nav.classList.add('zx-app-nav');
      addBurger(header, nav, function (btn) {
        var inner = header.firstElementChild || header;
        inner.insertBefore(btn, inner.children[1] || null);
      });
    });
  }

  function initTheme() {
    var b = document.getElementById('themeBtn');
    if (!b || b.dataset.zxTheme) return;
    b.dataset.zxTheme = '1';
    try { if (localStorage.getItem('tts-theme') === 'light') document.body.classList.add('light'); } catch (e) {}
    b.addEventListener('click', function () {
      var on = document.body.classList.toggle('light');
      try { localStorage.setItem('tts-theme', on ? 'light' : 'dark'); } catch (e) {}
    });
  }

  function initHomeLang() {
    // Persist selector choice; brand/logo/codes are never translated.
    document.querySelectorAll('.lang-menu a[data-lang]').forEach(function (a) {
      a.addEventListener('click', function () {
        try { localStorage.setItem('tts-lang', a.getAttribute('data-lang')); } catch (e) {}
      });
    });
    var L = null;
    try { L = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    if (!L || L === 'en' || !/^[a-z]{2,3}$/.test(L)) return;
    if (document.documentElement.lang === L) return; // server already rendered it
    var sc = document.createElement('script');
    sc.src = '/zx-home-i18n.js';
    sc.onload = function () {
      var dict = window.ZXHOME && window.ZXHOME[L];
      if (!dict) return;
      var home = document.getElementById('homeView');
      if (!home) return;
      var walker = document.createTreeWalker(home, NodeFilter.SHOW_TEXT);
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach(function (n) {
        var t = n.textContent.trim();
        if (dict[t]) { n.textContent = n.textContent.replace(t, dict[t]); return; }
        var m = t.match(/^(\S{1,4} )(.+)$/);
        if (m && dict[m[2]]) n.textContent = n.textContent.replace(t, m[1] + dict[m[2]]);
      });
      document.documentElement.lang = L;
      document.documentElement.dir = (L === 'ur' || L === 'ar' || L === 'ps') ? 'rtl' : 'ltr';
      try { localStorage.setItem('tts-lang', L); } catch (e) {}
    };
    document.head.appendChild(sc);
  }
  function initLangSearch() {
    document.querySelectorAll('.lang-menu').forEach(function (menu) {
      if (menu.querySelector('.zx-lang-search')) return;
      var input = document.createElement('input');
      input.type = 'search'; input.className = 'zx-lang-search';
      input.placeholder = (window.ZXI18N ? ZXI18N.tt('searchLanguage') : 'Search language') + '…';
      input.setAttribute('aria-label', window.ZXI18N ? ZXI18N.tt('searchLanguage') : 'Search language');
      input.addEventListener('input', function () {
        var q = input.value.trim().toLowerCase();
        menu.querySelectorAll('a').forEach(function (a) {
          a.hidden = !!q && a.textContent.toLowerCase().indexOf(q) < 0 &&
            (a.getAttribute('hreflang') || '').toLowerCase().indexOf(q) < 0;
        });
      });
      input.addEventListener('click', function (e) { e.stopPropagation(); });
      menu.insertBefore(input, menu.firstChild);
    });
  }
  function isVisible(el) {
    if (!el || el.hidden) return false;
    var s = window.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden';
  }
  function hasVisibleContent(el) {
    if (!isVisible(el)) return false;
    if ((el.textContent || '').trim()) return true;
    // Element with no text still counts if it shows media/controls.
    // (Self-match matters: a card heading followed by a bare empty
    // textarea/input — Notepad, To-Do — must not be auto-hidden.)
    return el.matches('img,video,canvas,input,select,textarea,button,a[href]')
      || !!el.querySelector('img,video,canvas,input,select,textarea,button,a[href]');
  }
  function refreshHeadings() {
    var heads = document.querySelectorAll('main h2, main h3');
    heads.forEach(function (h) {
      if (!h.textContent.trim()) { h.style.display = 'none'; return; }
      var level = Number(h.tagName.slice(1));
      var node = h.nextElementSibling, any = false, seen = false;
      while (node) {
        if (/^H[1-6]$/.test(node.tagName) && Number(node.tagName.slice(1)) <= level) break;
        seen = true;
        if (hasVisibleContent(node)) { any = true; break; }
        node = node.nextElementSibling;
      }
      // Only auto-hide when there was following content and the filter
      // hid/emptied all of it; never hide a heading we did not assess.
      if (seen && !any) { h.dataset.zxAutoHidden = '1'; h.style.display = 'none'; }
      else if (h.dataset.zxAutoHidden) { delete h.dataset.zxAutoHidden; h.style.display = ''; }
    });
  }
  /* Nav dropdowns: ek time par ek hi khula, bahar click / Escape par band */
  function initDropdowns() {
    var groups = document.querySelectorAll('.zx-nav > details, .lang-switch');
    groups.forEach(function (d) {
      var sum = d.querySelector(':scope > summary');
      var menu = d.querySelector(':scope > .zx-menu, :scope > .lang-menu');
      if (sum && menu) sum.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var willOpen = !d.open;
        groups.forEach(function (o) { o.open = false; });
        d.open = willOpen;
        if (willOpen && window.innerWidth > 1023) {
          var r = sum.getBoundingClientRect();
          menu.style.position = 'fixed';
          menu.style.top = (r.bottom + 8) + 'px';
          menu.style.left = Math.max(12, Math.min(r.left, window.innerWidth - 280)) + 'px';
          menu.style.right = 'auto';
        } else { menu.style.position = ''; menu.style.top = ''; menu.style.left = ''; menu.style.right = ''; }
      });
      d.addEventListener('toggle', function () {
        if (!d.open) return;
        groups.forEach(function (o) { if (o !== d) o.open = false; });
      });
    });
    document.addEventListener('click', function (e) {
      groups.forEach(function (d) { if (d.open && !d.contains(e.target)) d.open = false; });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      groups.forEach(function (d) { d.open = false; });
    });
  }
  var timer = null;
  function schedule() { clearTimeout(timer); timer = setTimeout(refreshHeadings, 250); }
  /* Only filter/search inputs can empty a heading's section. Running
     refreshHeadings (getComputedStyle over every sibling) on EVERY
     click/input forced a full-page reflow right when Start was tapped. */
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t && (t.type === 'search' || (t.classList && t.classList.contains('zx-filter')))) schedule();
  }, true);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initBurgers(); initTheme(); initHomeLang(); initLangSearch(); initDropdowns(); schedule(); });
  } else { initBurgers(); initTheme(); initHomeLang(); initLangSearch(); initDropdowns(); schedule(); }
  window.__zxRefreshHeadings = refreshHeadings;
})();

/* ZXRB showcase: animated count + accordion gallery */
(function(){
  function init(){
    var accs=document.querySelectorAll('.zxrb-acc');
    accs.forEach(function(a){
      function open(){accs.forEach(function(o){o.classList.toggle('is-open',o===a);});}
      a.addEventListener('mouseenter',open);a.addEventListener('focus',open);a.addEventListener('click',open);
    });
    var nums=document.querySelectorAll('.zxrb-stat strong[data-count]');
    if(!nums.length)return;
    var reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function run(el){
      var target=Number(el.getAttribute('data-count'))||0;
      if(reduced||target===0){el.textContent=target.toLocaleString('en-IN');return;}
      var start=null;
      function tick(t){if(!start)start=t;var p=Math.min(1,(t-start)/1600);var e=1-Math.pow(1-p,3);el.textContent=Math.round(target*e).toLocaleString('en-IN');if(p<1)requestAnimationFrame(tick);}
      requestAnimationFrame(tick);
    }
    if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){run(en.target);io.unobserve(en.target);}});},{threshold:.4});
      nums.forEach(function(n){io.observe(n);});
    }else nums.forEach(run);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* ZXSMOOTH: pause heavy animations when offscreen */
(function(){
  if(!('IntersectionObserver' in window))return;
  function init(){
    var els=document.querySelectorAll('.hero,.zxrb-showcase,.zx-marquee,section');
    var io=new IntersectionObserver(function(es){es.forEach(function(en){en.target.classList.toggle('zx-paused',!en.isIntersecting);});},{rootMargin:'120px'});
    els.forEach(function(el){io.observe(el);});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
