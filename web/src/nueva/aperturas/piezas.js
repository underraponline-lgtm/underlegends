// 🎁 El dibujo de una pieza de la Tienda que salió en un Drop (31/12/2026): puesta en lo tuyo —tu foto, tu nombre o tu tarjeta—, igual que en la
// Tienda, con los moldes del servidor. Se pide al llegar a los Drops; si no está a tiempo, la ficha va con el nombre (`fotoTitulo`).
import { pedirArteTienda } from '../../tienda_vista.js';
import { ranuraDe } from '../../puesto.js';
import { armarReal, piezaHtml } from '../paginas/tienda_vis.jsx';
import { W, accionTienda, donde } from '../paginas/tienda_util.jsx';

/** `(id) => { html, donde, poner }` para dibujar cualquier pieza, o `null` si no se pudo */
export async function piezasDe(liga, dc, k) {
  if (typeof W.conCuenta !== 'function') return null;
  const j = await W.conCuenta('/api/avisos/tienda', {});
  if (!j || !j.ok || !j.cat) return null;
  const A = await pedirArteTienda(j.arte_v);
  if (!A) return null;
  const X = armarReal(liga, dc, k, A.p, j.cat.piezas), S = { cat: j.cat };
  return (id) => {
    const p = j.cat.piezas[id];
    return p ? { html: piezaHtml(X, S, id), donde: donde(p), corto: p.c === 'carta' ? donde(p).replace('En tu t', 'T') : donde(p, true), poner: () => accionTienda({ accion: 'poner', ranura: ranuraDe(p), pieza: id }) } : null;
  };
}
//: una foto o una tarjeta que no carga se cambia por la inicial o la muestra (`data-ini`), como en la Tienda
const falla = (e) => { const t = e.target; if (t.tagName === 'IMG' && t.dataset.ini && t.getAttribute('src').indexOf('data:') !== 0) t.setAttribute('src', t.dataset.ini); };
/** Ajusta cada dibujo a su ficha: primero se lee todo y después se escribe todo */
export function mideFichas(li) {
  li.addEventListener('error', falla, true);
  li.querySelectorAll('img[data-ini]').forEach((i) => { if (i.complete && !i.naturalWidth) falla({ target: i }); });
  const L = [...li.querySelectorAll('.ap-pz')].map((e) => { const n = e.querySelector('.ta-nom'); return [e, e.clientWidth, e.clientHeight, n, n ? n.offsetWidth : 0]; });
  L.forEach(([e, w, h, n, an]) => {
    if (!w || !h) return;
    e.style.setProperty('--pf', Math.round(Math.min(h * 0.72, w * 0.62)) + 'px');
    e.style.setProperty('--pc', Math.round(Math.min(h * 0.94 * (300 / 438), w * 0.62)) + 'px');
    e.style.setProperty('--pe', Math.max(w / 320, h / 200).toFixed(4));
    if (n && an) n.style.fontSize = Math.max(14, Math.min((40 * w * 0.84) / an, h * 0.4)).toFixed(1) + 'px';
  });
}
