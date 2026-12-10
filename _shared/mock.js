/* Спільний рушій макета: екрани-картинки без логіки.
 *
 * Кожен екран (або стан екрана) — окремий блок:
 *   <section data-route="#/trip/stop" data-title="Рейс · СТОП" data-level="2" data-waiting> … </section>
 * Перехід — будь-який елемент з data-go="#/інший/екран".
 * Рушій показує один блок за адресою після # і ховає решту. Більше нічого він не робить.
 *
 * Для скриптів (Playwright, відео):
 *   window.__ROUTES__ — усі екрани в порядку розмітки: {hash, title, level, waiting}
 *   window.__TOUR__   — якщо сторінка задала свій порядок показу, інакше те саме, що __ROUTES__
 */
(function () {
  'use strict';
  var screens = Array.prototype.slice.call(document.querySelectorAll('[data-route]'));
  if (!screens.length) return;

  window.__ROUTES__ = screens.map(function (s) {
    return {
      hash: s.getAttribute('data-route'),
      title: s.getAttribute('data-title') || '',
      level: Number(s.getAttribute('data-level')) || 0,
      waiting: s.hasAttribute('data-waiting')
    };
  });
  if (!window.__TOUR__) window.__TOUR__ = window.__ROUTES__.map(function (r) { return r.hash; });

  var first = screens[0].getAttribute('data-route');

  function show() {
    var hash = location.hash || first;
    var found = false;
    screens.forEach(function (s) {
      var on = s.getAttribute('data-route') === hash;
      s.hidden = !on;
      if (on) found = true;
    });
    if (!found) { location.replace(first); return; }
    document.documentElement.setAttribute('data-current', hash);
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', show);
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-go]') : null;
    if (!el) return;
    e.preventDefault();
    var to = el.getAttribute('data-go');
    if (to === location.hash) show(); else location.hash = to;
  });
  show();
})();
