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
  // the sharp picture comes whole, not in strips; until then the small one in the page is seen
  root.dataset.still = '';
  document.addEventListener('load', function (e) {
    if (e.target.matches && e.target.matches('.still .sharp')) delete root.dataset.still;
  }, true);
  // while a new version goes out its page can be somewhere before its scripts are: a few times it is loaded again by itself
  function again() {
    var times;
    try {
      times = Number(sessionStorage.getItem('again')) + 1;
      if (times > 4) return;
      sessionStorage.setItem('again', String(times));
      if (sessionStorage.getItem('again') !== String(times)) return;
    } catch (e) { return; /* without a count it would never end */ }
    function wait() { setTimeout(look, times * 2000); }
    // not from under somebody who types, nor into the browser's own page for no network
    function look() {
      if (document.hidden || document.querySelector('dialog[open]')) return wait();
      fetch('./', { cache: 'no-store' }).then(function (r) {
        if (r.ok && !document.querySelector('dialog[open]')) location.reload();
        else wait();
      }, wait);
    }
    wait();
  }
  document.addEventListener('lost', again);
  document.addEventListener('error', function (e) {
    // others' scripts, as an extension's, may fail as they like
    if (e.target.tagName === 'SCRIPT' && e.target.src.indexOf(location.origin + '/assets/') === 0) again();
  }, true);
  setTimeout(function () {
    var status = document.querySelector('[data-status]');
    if (root.dataset.opens && status) status.textContent = status.dataset.failed || '';
  }, 20000);
})();
