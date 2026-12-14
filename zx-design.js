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
    btn.setAttribute('aria-label', 'Open menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', nav.id);
    btn.innerHTML = '<span aria-hidden="true">☰</span>' +
      '<span class="zx-burger-label" aria-hidden="true">Menu</span>';
    function setOpen(open) {
      header.classList.toggle('zx-nav-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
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
  function initLangSearch() {
    document.querySelectorAll('.lang-menu').forEach(function (menu) {
      if (menu.querySelector('.zx-lang-search')) return;
      var input = document.createElement('input');
      input.type = 'search'; input.className = 'zx-lang-search';
      input.placeholder = 'Search language…';
      input.setAttribute('aria-label', 'Search language');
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
    return !!el.querySelector('img,video,canvas,input,select,textarea,button,a[href]');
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
  var timer = null;
  function schedule() { clearTimeout(timer); timer = setTimeout(refreshHeadings, 60); }
  document.addEventListener('input', schedule, true);
  document.addEventListener('click', schedule, true);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initBurgers(); initTheme(); initLangSearch(); schedule(); });
  } else { initBurgers(); initTheme(); initLangSearch(); schedule(); }
  window.__zxRefreshHeadings = refreshHeadings;
})();
