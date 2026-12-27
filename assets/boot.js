/* Общие исправления: старые iPhone, кнопка «Назад», окна и меню. Выполняется раньше остальных скриптов. */
(function () {
  'use strict';
  if (!window.structuredClone) window.structuredClone = function (v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); };

  // <dialog> появился в Safari 15.4: для более старых — простая замена
  if (!window.HTMLDialogElement) {
    HTMLElement.prototype.showModal = function () { this.setAttribute('open', ''); };
    HTMLElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
  }

  var depth = function () { return (history.state && history.state.d) || 0; };

  // уйти на предыдущую страницу сайта; если её нет (открыли по ссылке) — на запасную
  window.__goBack = function (fallback) {
    var same = false;
    try { same = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
    if (!same || history.length <= depth() + 1) { location.href = fallback; return; }
    var left = false;
    addEventListener('pagehide', function () { left = true; }, { once: true });
    history.go(-(depth() + 1));
    setTimeout(function () { if (!left) location.href = fallback; }, 900);
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-back-nav]');
    if (!b) return;
    e.preventDefault();
    var links = document.querySelectorAll('.crumbs a');
    window.__goBack(b.getAttribute('href') || (links.length ? links[links.length - 1].href : 'index.html'));
  });

  // системная «Назад» закрывает открытое окно или меню, а не уводит со страницы
  var push = function (kind) { history.pushState(Object.assign({}, history.state, { layer: kind, d: depth() + 1 }), ''); };
  var layer = function () { return history.state && history.state.layer; };
  var proto = (window.HTMLDialogElement || HTMLElement).prototype, show = proto.showModal, navAt = 0;
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href]')) navAt = Date.now(); }, true);

  proto.showModal = function () {
    var d = this;
    show.call(d);
    push('dialog');
    d.addEventListener('close', function () { if (layer() === 'dialog') history.back(); }, { once: true });
  };

  addEventListener('popstate', function () {
    if (layer() !== 'dialog') document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); });
    if (layer() !== 'menu') closeMenu();
  });

  function closeMenu() {
    if (!document.body.classList.contains('menu-open')) return;
    var b = document.getElementById('burger');
    if (b) b.click();
  }

  function init() {
    // после перезагрузки окна закрыты, лишняя метка не нужна
    if (layer()) { var s = Object.assign({}, history.state); delete s.layer; history.replaceState(s, ''); }
    var open = false;
    new MutationObserver(function () {
      var now = document.body.classList.contains('menu-open');
      if (now === open) return;
      open = now;
      if (now) push('menu');
      else if (layer() === 'menu' && Date.now() - navAt > 700) history.back();
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);

  // Safari возвращает страницу «замороженной»: закрываем меню, обновляем корзину, оживляем 3D
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    document.querySelectorAll('dialog[open]').forEach(function (d) { d.removeAttribute('open'); d.close && d.close(); });
    closeMenu();
    dispatchEvent(new Event('storage'));
    dispatchEvent(new CustomEvent('hasmat:cart'));
    var lost = [].some.call(document.querySelectorAll('canvas[data-engine]'), function (c) {
      var g = c.getContext('webgl2'); return g && g.isContextLost();
    });
    if (lost) location.reload();
  });
})();
