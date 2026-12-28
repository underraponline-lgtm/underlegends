// La letra a mano («Caveat Brush»), servida por nosotros. Un `@font-face` dentro de un shadow root no se registra, así que se carga
// desde aquí la primera vez que alguien la necesita
import URL_MANO from './caveat-brush.woff2?url';

let va = null;
export function cargarMano() {
  if (va || typeof FontFace === 'undefined' || !document.fonts) return va;
  try { va = new FontFace('Caveat Brush', "url('" + URL_MANO + "') format('woff2')", { weight: '400', display: 'swap' }).load().then((f) => { document.fonts.add(f); }, () => { va = null; }); } catch (e) { va = null; }
  return va;
}
