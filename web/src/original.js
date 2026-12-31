// 🇪🇸 LO QUE DECÍA EN ESPAÑOL (31/12/2026). `ingles.js` cambia el texto de la página, y el contador de toques lee el texto del botón: el mismo
// botón contaba como dos, «comprar» y «buy». Acá queda lo que decía antes de traducirlo, y `toques.js` cuenta siempre eso.
const T = new WeakMap(), A = new WeakMap();
let hay = false;
/** `n` (un nodo de texto) decía `antes` y ahora dice `ahora` */
export function eraTexto(n, antes, ahora) { hay = true; T.set(n, [ahora, antes]); }
/** Lo mismo con un atributo (`aria-label`, `title`, `placeholder`) */
export function eraAtributo(el, a, antes, ahora) { hay = true; const m = A.get(el) || {}; m[a] = [ahora, antes]; A.set(el, m); }
const nodo = (n) => { const x = T.get(n); return x && x[0] === n.nodeValue ? x[1] : n.nodeValue; };
/** El atributo en español, o `''` */
export function atributoDe(el, a) {
  const v = el.getAttribute(a) || '', x = hay && v ? (A.get(el) || {})[a] : null;
  return x && x[0] === v ? x[1] : v;
}
/** Todo el texto de `el`, en español, con un espacio entre pedazo y pedazo («Seguir» y «Lo sigues» son dos). `uno`: sólo el primero */
export function textoDe(el, uno) {
  const L = [];
  let n;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while ((n = w.nextNode())) { const t = nodo(n).trim(); if (t && !/^(STYLE|SCRIPT)$/.test(n.parentNode.nodeName)) { L.push(t); if (uno) break; } }
  return L.join(' ');
}
