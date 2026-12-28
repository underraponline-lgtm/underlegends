// Los TAGs y los marcos que se pueden elegir, para el Inventario (pase_inventario.jsx) y «Lo tuyo» (cuenta_inicio.jsx).
import CAT from '../../tags_catalogo.json';

export const RR = { t1: 'Legendario', t2: 'Épico', t3: 'Raro', t4: 'Común' };
export const NIV = Object.keys(RR);
export const MARCOS = [['premium', 1, 'Premium'], ['plata', 15, 'Plata'], ['oro', 25, 'Oro'], ['embajador', 0, 'Embajador']];
const TIT = { nuevo: 'Es el título de tu semana de nuevo.', drop: 'Sale de un Dragón Drop.', ref: 'Es el título de invitar a tres amigos.' };
export const nTag = (t) => String(t || '').replace(/^pase:/, '').replace(/^[^\p{L}\p{N}]+/u, '').replace(' x%d', '').replace(' DE %d', '').toLowerCase().replace(/^./, (x) => x.toUpperCase());

/** Los TAGs de una tarjeta, los tuyos primero: `[{v, n, d, r, mio}]` (lo mismo que `opciones()` del Inventario de hoy) */
export function tagsDe(c, yo) {
  const out = [];
  for (const [t, r, d, g] of (CAT.cat && CAT.cat[c]) || []) {
    if (g !== 'siempre' && g !== 'temporada') continue;
    const x = ((yo.ganados || {})[c] || {})[t];
    out.push({ v: t, n: nTag(x ? x[0] : t), d, r, mio: !!(yo.dueno || (x && (g === 'siempre' || x[1] === yo.temp))) });
  }
  const tc = yo.titulo_carta || {}, tuyos = new Set(yo.titulos || []);
  for (const t of Object.keys(tc).length ? Object.keys(tc).filter((x) => tc[x] === c) : yo.titulos || []) {
    out.push({ v: 'pase:' + t, n: t, d: TIT[(yo.titulo_de || {})[t]] || 'Es un título del Pase Rapero.', r: 't1', mio: !!(yo.dueno || tuyos.has(t)) });
  }
  return out.sort((a, b) => NIV.indexOf(a.r) - NIV.indexOf(b.r));
}
