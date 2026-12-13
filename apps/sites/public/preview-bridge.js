/*
 * Puente de la vista previa del editor (solo se carga en /preview-draft). Hace tres cosas:
 *  1. al recargar con un cambio nuevo, la pagina vuelve al mismo punto (el panel no puede leer el scroll de este iframe);
 *  2. un clic en un texto o foto avisa al panel cual es su campo (postMessage { type: 'pick', section, field }) y NO sigue el
 *     enlace ni el boton; el cursor pasa a mano y el elemento se insinua al pasar por encima;
 *  3. el panel puede pedir resaltar un campo o bajar hasta una seccion ({ type: 'highlight' | 'scroll-to' }).
 * La tabla "texto -> campo" la pone el servidor en data-map. No lee ni manda datos del sitio, solo claves de campo.
 */
(function () {
  var script = document.currentScript;
  var map = {};
  try { map = JSON.parse((script && script.getAttribute('data-map')) || '{}'); } catch (e) { map = {}; }
  var COLOR = '#7b5ce0';
  var hits = [];
  var marked = null;
  var selected = null;

  var key = 'draft-scroll:' + location.pathname;
  try {
    var saved = sessionStorage.getItem(key);
    if (saved) window.scrollTo(0, parseInt(saved, 10) || 0);
    window.addEventListener('scroll', function () { sessionStorage.setItem(key, String(window.scrollY)); }, { passive: true });
  } catch (e) { /* sin almacenamiento: queda arriba */ }

  var norm = function (s) { return (s || '').replace(/\s+/g, ' ').trim(); };

  function scan() {
    hits = [];
    var all = document.body ? document.body.querySelectorAll('*') : [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      var tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') continue;
      var hit = null;
      if (tag === 'IMG') {
        var m = /\/media\/([0-9a-f-]{36})\//i.exec(el.currentSrc || el.getAttribute('src') || '');
        if (m) hit = map['img:' + m[1].toLowerCase()];
      } else {
        var text = norm(el.textContent);
        if (text && text.length <= 600 && Object.prototype.hasOwnProperty.call(map, text)) {
          hit = map[text];
          // el mas profundo: si un hijo dice lo mismo, el hit es el hijo
          for (var c = 0; c < el.children.length; c++) if (norm(el.children[c].textContent) === text) { hit = null; break; }
        }
      }
      if (hit) hits.push({ el: el, section: hit.section, field: hit.field });
    }
  }

  /** El campo bajo el cursor; si no hay, la seccion cuando todo lo que hay dentro del bloque es de una sola. */
  function find(target) {
    var best = null;
    for (var i = 0; i < hits.length; i++) if (hits[i].el.contains(target) && (!best || best.el.contains(hits[i].el))) best = hits[i];
    if (best) return best;
    for (var a = target; a && a !== document.body; a = a.parentElement) {
      var sections = {};
      var count = 0;
      var first = null;
      for (var j = 0; j < hits.length; j++) {
        if (a.contains(hits[j].el) && !sections[hits[j].section]) { sections[hits[j].section] = 1; count++; first = hits[j]; }
      }
      if (count === 1) return { el: a, section: first.section, field: '' };
      if (count > 1) return null;
    }
    return null;
  }

  function outline(el, style) {
    if (!el) return;
    el.style.outline = style;
    el.style.outlineOffset = style ? '3px' : '';
  }
  var mark = function (el) { if (marked && marked !== selected) outline(marked, ''); marked = el; if (el && el !== selected) outline(el, '2px dashed ' + COLOR); };

  document.addEventListener('mouseover', function (event) {
    var hit = find(event.target);
    mark(hit ? hit.el : null);
    document.documentElement.style.cursor = hit ? 'pointer' : '';
  });
  document.addEventListener('click', function (event) {
    var hit = find(event.target);
    if (!hit) return;
    event.preventDefault();
    event.stopPropagation();
    parent.postMessage({ type: 'pick', section: hit.section, field: hit.field }, '*');
  }, true);

  function pick(section, field) {
    for (var i = 0; i < hits.length; i++) if (hits[i].section === section && (!field || hits[i].field === field)) return hits[i];
    return null;
  }
  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || typeof data.section !== 'string') return;
    if (data.type === 'highlight') {
      if (selected) outline(selected, '');
      var hit = data.field ? pick(data.section, data.field) : null;
      selected = hit ? hit.el : null;
      if (selected) {
        outline(selected, '2px solid ' + COLOR);
        var rect = selected.getBoundingClientRect();
        if (rect.top < 0 || rect.bottom > window.innerHeight) selected.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    } else if (data.type === 'scroll-to') {
      var first = pick(data.section, '');
      var target = first && (first.el.closest('section') || first.el);
      if (target) target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  });

  scan();
  window.addEventListener('load', scan);
  // Las islas (Vue) pintan despues de cargar: se vuelve a leer la pagina cuando cambia.
  var timer = null;
  if (window.MutationObserver && document.body) {
    new MutationObserver(function () { clearTimeout(timer); timer = setTimeout(scan, 300); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
})();
