/* ZEProX design helpers — Infinity 3 Wave 2 (staging).
   Hides section headings left empty after a search/filter hides all of
   their content (ZX3-020), and restores them when content returns.
   Loaded with defer by the homepage and the seoPage template. */
(function () {
  'use strict';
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
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
  window.__zxRefreshHeadings = refreshHeadings;
})();
