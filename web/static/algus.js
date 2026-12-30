// Before the first paint: whom the page opens for, so that nothing stands there that is taken away again. The page's own
// script (src/islands/lumekuul.ts) takes over from here; if it never comes, that is said.
(function () {
  var root = document.documentElement;
  // a short one (1-…) does not say before it is opened whether there are words with it
  var link = /^#(?:#|%23)*(?:1-[0-9A-Za-z]{3}|[0-9A-Za-z]{3,900}(-[0-9A-Za-z])?)/.exec(location.hash);
  root.dataset.opens = !link ? 'empty' : !history.state || history.state.sealed ? 'sent' : history.state.mine ? 'mine' : 'again';
  if (link && link[1]) root.dataset.worded = '';
  // a browser's own "share" would send it in place of the link, also while the house is on its way or does not come
  var canonical = link && document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.remove();
  // the picture comes whole, not in strips; until then the snow falls in a plain ball
  root.dataset.still = '';
  document.addEventListener('load', function (e) {
    if (e.target.matches && e.target.matches('.still img')) delete root.dataset.still;
  }, true);
  setTimeout(function () {
    var status = document.querySelector('[data-status]');
    if (root.dataset.opens && status) status.textContent = status.dataset.failed || '';
  }, 20000);
})();
