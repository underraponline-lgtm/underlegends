// 👆 LO QUE SE TOCA Y EL CAMINO DE CADA VISITA, para las dos páginas (App.jsx y nueva/medir.js). Estaba en App.jsx; salió el
// 27/12/2026 sin cambiar nada, para no tener dos copias que cuenten distinto
import { alSoltar, soltar } from './contar.js';
import { noEsGente } from './errores.js';
import { DUENO } from './liga.js';
import { atributoDe, textoDe } from './original.js';
import { alVer } from './visto.js';

/** 🔗 El canal del link por el que se llegó (`?de=urbanstreet` o `?utm_source=…`), o `''`. La misma regla que `CANAL` de
 *  bot/avisos.js: minúsculas, números y guiones, de 2 a 30 */
export function canalDe(busqueda) {
  try {
    const q = new URLSearchParams(busqueda || '');
    const c = String(q.get('de') || q.get('utm_source') || '').trim().toLowerCase();
    return /^[a-z0-9][a-z0-9-]{1,29}$/.test(c) ? c : '';
  } catch (e) { return ''; }
}
// 👆 QUÉ SE TOCA EN TODA LA PÁGINA (Dlx, 16/10/2026: «asegurate que todo esté trackeado, así vemos qué cosas se
// presionan más»). Cada toque de un botón o un link, en cualquier sección, como «sección:etiqueta»: el texto del botón
// sin números ni emojis, o adónde lleva el link. Se juntan y salen de a tandas (cada 15 s o al irse), así un toque no
// es un pedido. Nunca quién: el Worker sólo suma (`clics()` en bot/avisos.js)
// 🧍 (31/12/2026) un botón que dice el nombre de alguien («Felicitar a Konan») contaba uno por persona, y el botón de verdad no se veía: el
// nombre pasa a «alguien». Los nombres los pone la página (`ponNombres()`), y se buscan tal cual están escritos
let _nombres = null;
export const ponNombres = (f) => { _nombres = f; };
function sinNombres(t) {
  const N = _nombres && _nombres();
  if (!N || !N.size) return t;
  const p = t.split(' ');
  const out = [];
  for (let i = 0; i < p.length; i++) {
    let n = Math.min(4, p.length - i);
    for (; n > 0; n--) if (N.has(p.slice(i, i + n).join(' ').replace(/^[«"(¿¡]+|[»").,:;?!]+$/g, ''))) break;
    if (n > 0) { out.push('alguien'); i += n - 1; } else out.push(p[i]);
  }
  return out.join(' ');
}
/** Lo que dice un botón, en español. Un campo o un menú, su nombre: el texto de un `select` son todas sus opciones juntas */
function diceClic(el) {
  const al = atributoDe(el, 'aria-label');
  if (al) return al;
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
    const l = (el.labels && el.labels[0]) || null;
    return (l && textoDe(l, true)) || atributoDe(el, 'title') || atributoDe(el, 'placeholder') || el.name || el.type || '';
  }
  return textoDe(el);
}
const IR_A = { r: 'perfil', sv: 'servidor', crew: 'crew', pais: 'país', llave: 'llave', evento: 'evento' };
export function etiquetaClic(el) {
  if (!el || !el.getAttribute) return '';
  const dc = el.getAttribute('data-clic');
  if (dc) return dc.slice(0, 40);
  const href = el.getAttribute('href') || '';
  if (href && el.tagName === 'A') {
    if (/^https?:\/\//i.test(href) && !/underlegends\.pages\.dev/i.test(href)) {
      try { return '→ ' + new URL(href).hostname.replace(/^www\./, '').slice(0, 30); } catch (e) { return '→ afuera'; }
    }
    const seg = href.replace(/^https?:\/\/[^/]+/, '').replace(/^\/?#?\/?(freestyle-rap\/)?/, '').split(/[/?#]/)[0];
    return '→ ' + (IR_A[seg] || seg || 'inicio').slice(0, 30);
  }
  const t = sinNombres(String(diceClic(el)).replace(/\s+/g, ' ').trim()).replace(/\d+([.,]\d+)*/g, '#')
    // (con `u`, cada punto de c\u00F3digo por separado: el selector de variante y el unidor se van solos, a prop\u00F3sito)
    // eslint-disable-next-line no-misleading-character-class
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const limpio = t.replace(/[^\p{L}\p{N} #·.,¿?¡!'()/&+_→«»-]/gu, '').trim().slice(0, 40);
  if (limpio && /\p{L}/u.test(limpio)) return limpio;
  const cl = String(el.getAttribute('class') || '').split(/\s+/)[0];
  return cl ? '.' + cl.replace(/[^a-z0-9-]/gi, '').slice(0, 30) : '';
}
const _CLICS = { c: {}, t: null };
// 👣 Y LOS MISMOS TOQUES EN ORDEN (25/12/2026, bot/pasos.js; lo dice /privacidad): `[[paso, cuándo], …]`, en el mismo pedido.
// Ni los robots ni las vistas previas ni Dlx. Quién eres lo sabe el Worker por tu sesión; sin cuenta, va sólo el código al
// azar de esta pestaña
const _PASOS = [];
/** El código al azar de esta pestaña (`sessionStorage`: se olvida al cerrarla), o `''` sin almacenamiento. ⚠️ Los pasos llevan
 *  OTRO que «estoy en la página» (`lg:aqui`): aquél sí se guarda con tu ID cuando entras, y con el mismo se podría saber de
 *  quién era un camino sin cuenta, que es lo que /privacidad promete que no */
export function codigoPestana(donde) {
  try {
    let k = sessionStorage.getItem(donde) || '';
    if (!/^[a-z0-9]{10,24}$/.test(k)) {
      k = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      sessionStorage.setItem(donde, k);
    }
    return k;
  } catch (e) { return ''; }
}
/** `calla`: no pone el reloj de los 15 segundos, sale con la tanda que siga o al irse (visto.js) */
export function anotarPaso(que, calla) {
  if (noEsGente() || esDuenoAca()) return;
  _PASOS.push([String(que).slice(0, 64), Date.now()]);
  if (_PASOS.length >= 40) mandarClics();
  else if (!calla && !_CLICS.t) _CLICS.t = setTimeout(mandarClics, 15000);
}
alVer((que) => anotarPaso(que, true));
//: el canal del link, de la dirección con la que se abrió (`__lgAbrio`, web/montar.py): cuando esto corre, el `?de=` de quien
//: llega por primera vez ya se perdió en el salto a la bienvenida o al pasar de `/?…#/x` a `/freestyle-rap/x`
export const LLEGO_DE = typeof window !== 'undefined' ? canalDe(window.__lgAbrio || window.location.search) : '';
/** De dónde llegó esta pestaña, una vez por carga: el `?de=` del link, o el sitio de antes (sólo su dominio), o «directo» */
export function anotarLlegada() {
  let de = LLEGO_DE;
  if (!de) {
    try {
      const h = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
      // volver de entrar con Discord o recargar no es llegar
      if (h === location.hostname || /(^|\.)discord\.com$/.test(h)) return;
      let nueva = true;
      try { nueva = performance.getEntriesByType('navigation')[0].type === 'navigate'; } catch (e) { nueva = true; }
      if (!nueva) return;
      de = h || 'directo';
    } catch (e) { de = 'directo'; }
  }
  anotarPaso('llega:' + de.slice(0, 40));
}
/** 📦 Los toques que haya, para la tanda (`contar.js`), o `null` */
function tandaClics() {
  if (_CLICS.t) { clearTimeout(_CLICS.t); _CLICS.t = null; }
  const c = _CLICS.c;
  _CLICS.c = {};
  _sueltos = 0;
  const ps = _PASOS.splice(0, 40), k = ps.length ? codigoPestana('lg:paso') : '';
  if (!Object.keys(c).length && !k) return null;
  const ya = Date.now();
  return ['clics', k ? { c, k, p: ps.map(([q, t]) => [q, Math.round((ya - t) / 1000)]) } : { c }];
}
alSoltar(tandaClics);
const mandarClics = () => soltar();
// 📻 LO QUE SE USA SIN TOCAR UN BOTÓN: los minutos que suena la radio, una tecla. Sale con la tanda que siga, y sola recién cuando se
// juntan `SOLA`: escuchar una hora no son sesenta pedidos (31/12/2026, Dlx: «traquear cada acción… qué opciones son usadas»)
const SOLA = 10;
let _sueltos = 0;
export function sumarUso(zona, que, n = 1) {
  if (noEsGente() || esDuenoAca()) return;
  const k = (zona + ':' + que).slice(0, 64);
  _CLICS.c[k] = Math.min(200, (_CLICS.c[k] || 0) + n);
  _sueltos += n;
  if (_sueltos >= SOLA) mandarClics();
}
export function contarClic(seccion, el) {
  // ni los robots ni el navegador de Dlx: con cien personas por día, los suyos movían la lista
  if (noEsGente() || esDuenoAca()) return;
  const e = etiquetaClic(el);
  const s = String(seccion || 'otra').replace(/[^a-z0-9-]/gi, '').toLowerCase().slice(0, 20) || 'otra';
  if (!e) return;
  const k = s + ':' + e;
  if (!_CLICS.c[k] && Object.keys(_CLICS.c).length >= 40) mandarClics();
  _CLICS.c[k] = Math.min(200, (_CLICS.c[k] || 0) + 1);
  if (!_CLICS.t) _CLICS.t = setTimeout(mandarClics, 15000);
  anotarPaso(k);
}
/** 🙈 ¿Es el navegador de Dlx? Por su cuenta guardada (`lg:dc`) y no por `quienMira()`: la lente de Mods no lo cambia */
export function esDuenoAca() {
  try { return String((JSON.parse(localStorage.getItem('lg:dc') || 'null') || {}).id || '') === DUENO; } catch (e) { return false; }
}
