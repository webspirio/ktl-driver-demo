/* Живий демо-режим: ролі пов'язані між собою.
 *
 * Вмикається параметром ?live в адресі (driver/index.html?live#/home/new) або коли сторінку
 * відкрито в demo.html. Без ?live сторінка поводиться як раніше (перегляд за сценарієм не змінюється).
 *
 * Правила — у _shared/live-rules.js (window.LIVE_RULES):
 *   enter — коли роль заходить на екран, повідомлення йде іншим ролям (send), а якщо їх немає
 *           поруч чи ввімкнено «офіс відповідає сам» — через кілька секунд іде відповідь (auto);
 *   click — кнопка веде деінде, ніж у сценарії (to / toState), ставить напис очікування (hold)
 *           або теж надсилає повідомлення.
 * Ролі говорять через BroadcastChannel (у межах одного браузера: вкладки й рамки demo.html).
 */
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  if (!params.has('live')) return;
  var R = window.LIVE_RULES;
  if (!R) return;

  var path = location.pathname;
  var ROLE = /\/driver\//.test(path) ? 'driver' : (path.match(/roles\/([\w-]+)\.html/) || [])[1];
  if (!ROLE) return;

  var KEY = 'ktl-live-v1';
  var bus = 'BroadcastChannel' in window ? new BroadcastChannel('ktl-live') : null;
  var seen = {};          // роль → коли востаннє чули
  var remoteNav = false;  // перехід прийшов від іншої ролі: правила входу не спрацьовують
  var autoTimer = null;

  function state() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
  function patch(fn) { var s = state(); fn(s); save(s); return s; }
  function post(msg) { msg.from = msg.from || ROLE; msg.at = Date.now(); if (bus) bus.postMessage(msg); }
  function here() { return location.hash || (window.__ROUTES__ && window.__ROUTES__[0] && window.__ROUTES__[0].hash) || ''; }

  // ---------- вигляд: сповіщення, напис очікування, «поки нічого» ----------
  var css = document.createElement('style');
  css.textContent =
    '.live-toast{pointer-events:none;position:fixed;left:50%;top:12px;transform:translate(-50%,-140%);z-index:9999;max-width:min(92vw,520px);' +
    'background:#111;color:#fff;border-radius:18px;padding:12px 16px 12px 14px;font:600 15px/1.35 inherit;display:flex;gap:10px;' +
    'align-items:flex-start;box-shadow:0 10px 30px rgba(0,0,0,.25);transition:transform .35s cubic-bezier(.2,.9,.3,1.2)}' +
    '.live-toast.on{transform:translate(-50%,0)}.live-toast b{display:block;font-size:12px;font-weight:600;opacity:.7;margin-bottom:2px}' +
    '.live-toast i{flex:none;width:10px;height:10px;border-radius:50%;background:#2E7D32;margin-top:5px;font-style:normal}' +
    '.live-toast.wait i{background:#F9A825;animation:livepulse 1s infinite alternate}' +
    '@keyframes livepulse{from{opacity:.35}to{opacity:1}}' +
    '.live-hold{position:sticky;top:0;z-index:50;margin:0;background:#FFF4D6;color:#5A4300;border-bottom:1px solid #F0D58A;' +
    'padding:10px 16px;font:600 14px/1.35 inherit;display:flex;gap:10px;align-items:center}' +
    '.live-hold i{flex:none;width:10px;height:10px;border-radius:50%;background:#F9A825;animation:livepulse 1s infinite alternate}' +
    '.live-idle{position:fixed;inset:0;z-index:9000;background:rgba(244,245,247,.94);display:flex;align-items:center;justify-content:center;padding:24px}' +
    '.live-idle__card{background:#fff;border-radius:24px;padding:28px 26px;max-width:420px;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.08)}' +
    '.live-idle__card h2{margin:0 0 8px;font-size:22px}.live-idle__card p{margin:0 0 18px;color:#4A535C;font-size:16px;line-height:1.45}' +
    '.live-idle__card button{font:inherit;font-size:15px;border:2px solid #111;background:#fff;border-radius:999px;padding:10px 18px;cursor:pointer}' +
    '@media (min-width:1000px){.live-toast{font-size:24px;padding:18px 26px 18px 20px;border-radius:24px;top:20px}.live-toast b{font-size:17px}' +
    '.live-toast i{width:14px;height:14px;margin-top:9px}.live-hold{font-size:22px;padding:16px 28px}.live-hold i{width:14px;height:14px}' +
    '.live-idle__card{max-width:640px;padding:44px 48px}.live-idle__card h2{font-size:36px}.live-idle__card p{font-size:24px}.live-idle__card button{font-size:22px;padding:14px 26px}}';
  document.head.appendChild(css);

  var toastEl = null, toastTimer = null;
  function toast(text, who, wait) {
    if (!text) return;
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'live-toast'; document.body.appendChild(toastEl); }
    toastEl.innerHTML = '<i></i><div>' + (who ? '<b>' + who + '</b>' : '') + text + '</div>';
    toastEl.classList.toggle('wait', !!wait);
    requestAnimationFrame(function () { toastEl.classList.add('on'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, wait ? 3200 : 4200);
  }

  function renderHold() {
    var old = document.querySelector('.live-hold'); if (old) old.remove();
    var h = (state().hold || {})[ROLE];
    if (!h || h.route !== here()) return;
    var sec = document.querySelector('[data-route="' + h.route + '"]');
    if (!sec) return;
    var bar = document.createElement('div');
    bar.className = 'live-hold';
    bar.innerHTML = '<i></i><span>' + h.text + '</span>';
    sec.insertBefore(bar, sec.firstChild);
  }

  function renderIdle() {
    var old = document.querySelector('.live-idle'); if (old) old.remove();
    var idle = R.idle && R.idle[ROLE];
    if (!idle || !(state().idle || {})[ROLE]) return;
    var d = document.createElement('div');
    d.className = 'live-idle';
    d.innerHTML = '<div class="live-idle__card"><h2>' + idle.title + '</h2><p>' + idle.text + '</p>' +
      '<button type="button">Показати екран</button></div>';
    d.querySelector('button').onclick = function () { patch(function (s) { (s.idle = s.idle || {})[ROLE] = false; }); renderIdle(); };
    document.body.appendChild(d);
  }

  // ---------- навігація ----------
  function go(route, remote) {
    if (!route || route === here()) { renderHold(); return; }
    remoteNav = !!remote;
    location.hash = route;
  }

  function present(role) { return seen[role] && Date.now() - seen[role] < 4000; }
  function autoOn(sends) {
    if (state().auto === true) return true;
    return !(sends || []).some(function (x) { return !x.quiet && x.to !== ROLE && present(x.to); });
  }

  function applySet(set) { if (set) patch(function (s) { s.vars = Object.assign(s.vars || {}, set); }); }

  function setHold(role, route, text) {
    patch(function (s) { s.hold = s.hold || {}; if (text) s.hold[role] = { route: route, text: text }; else delete s.hold[role]; });
  }

  // Виконати дію правила: повідомлення, напис очікування, змінні, авто-відповідь.
  function fire(rule, routeNow) {
    applySet(rule.set);
    if (rule.hold) setHold(ROLE, rule.holdOn || routeNow, rule.hold);
    var sends = rule.send || [];
    if (sends.length) {
      var who = (R.names && R.names[ROLE]) || ROLE;
      // Спершу спільний стан, тоді повідомлення: адресат читає стан, щойно його отримає.
      patch(function (s) {
        s.idle = s.idle || {};
        sends.forEach(function (x) { if (x.go) s.idle[x.to] = false; });
        (s.log = s.log || []).push({ at: Date.now(), from: ROLE, to: sends.filter(function (x) { return !x.quiet; }).map(function (x) { return x.to; }), note: rule.note });
      });
      post({ t: 'send', note: rule.note, who: who, send: sends });
    }
    clearTimeout(autoTimer);
    if (rule.auto && autoOn(sends)) {
      toast(rule.auto.wait || 'Надіслано. Чекаємо відповідь…', null, true);
      var a = rule.auto;
      autoTimer = setTimeout(function () {
        applySet(a.set);
        setHold(ROLE, null, null);
        patch(function (s) { (s.log = s.log || []).push({ at: Date.now(), from: a.by || 'office', to: [ROLE], note: a.note, auto: true }); });
        post({ t: 'auto', note: a.note, who: a.who, role: ROLE });
        go(a.go, true);
        toast(a.note, a.who);
      }, a.after || 3500);
    }
  }

  // Правила входу на екран.
  window.addEventListener('hashchange', function () {
    var remote = remoteNav; remoteNav = false;
    renderHold();
    (R.enter || []).forEach(function (r) {
      if (r.role === ROLE && r.route === here() && (!remote || r.alsoRemote)) fire(r, here());
    });
  });

  // Правила кнопок: спрацьовують раніше за рушій mock.js.
  window.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-go]') : null;
    if (!el) return;
    var target = el.getAttribute('data-go');
    var from = here();
    var text = (el.textContent || '').replace(/\s+/g, ' ');
    var rule = (R.click || []).filter(function (r) {
      return r.role === ROLE && r.go === target && (!r.at || r.at === from) && (!r.text || text.indexOf(r.text) !== -1);
    })[0];
    if (!rule) return;
    var to = rule.to || target;
    if (rule.toState) { var v = (state().vars || {})[rule.toState]; if (v) to = v; }
    if (rule.hold && !rule.holdOn) rule = Object.assign({}, rule, { holdOn: to });
    e.preventDefault(); e.stopPropagation();
    fire(rule, from);
    if (to === here()) renderHold(); else go(to, !!rule.silentEnter);
  }, true);

  // Повідомлення від інших ролей.
  if (bus) bus.onmessage = function (ev) {
    var m = ev.data || {};
    if (m.from && m.from !== ROLE) seen[m.from] = Date.now();
    if (m.t === 'hello' && m.from !== ROLE && !m.reply) post({ t: 'hello', reply: true });
    if (m.t === 'reset') { clearTimeout(autoTimer); go((R.start || {})[ROLE], true); renderIdle(); renderHold(); return; }
    if (m.t === 'state') { renderIdle(); renderHold(); return; }
    if (m.t !== 'send') return;
    (m.send || []).forEach(function (x) {
      if (x.to !== ROLE) return;
      clearTimeout(autoTimer);
      if (x.set) applySet(x.set);
      if (x.go) { setHold(ROLE, null, null); patch(function (s) { (s.idle = s.idle || {})[ROLE] = false; }); }
      if (x.hold) setHold(ROLE, x.go || here(), x.hold);
      renderIdle();
      if (x.go) go(x.go, true); else renderHold();
      if (!x.quiet) toast(x.note || m.note, m.who);
    });
  };

  setInterval(function () { post({ t: 'hello' }); }, 1500);
  post({ t: 'hello' });

  // Перший вхід: якщо стану ще немає — почати з нуля.
  if (!localStorage.getItem(KEY)) save({ idle: Object.assign({}, R.idleAtStart || {}), vars: {}, hold: {}, log: [] });
  renderIdle();
  renderHold();

  window.__LIVE__ = { role: ROLE, state: state, reset: function () { localStorage.removeItem(KEY); } };
})();
