// 🏆 Lo que comparten las piezas del Ranking nuevo (ranking.jsx, ranking_semana.jsx, ranking_tarjeta.jsx): cuentas chicas,
// la cara de cada fila, la imagen de una tarjeta y a dónde lleva tocar a alguien. Nada de aquí pide datos.
import { useState } from 'react';
import { Escudo, escudoDe } from '../../escudo.jsx';
import { Cara, Bandera, trae, useSinHueco } from '../piezas.jsx';
import { MESES, PAIS, limpio, num, srcLogo } from '../../liga.js';

export const pct = (x) => parseFloat(String(x == null ? '' : x).replace(',', '.')) || 0;
export const coma = (x, d = 1) => Number(x || 0).toFixed(d).replace('.', ',');
export const evcDe = (f) => (f && typeof f.evc === 'number' ? f.evc : (f && f.ev) || 0);
export const medallero = (a, b) => (b.oro || 0) - (a.oro || 0) || (b.seg || 0) - (a.seg || 0) || (b.ter || 0) - (a.ter || 0) || (b.pts || 0) - (a.pts || 0);
export const wrDe = (f) => Math.round(pct(f.wr) || 0);
export const duDe = (f) => (f && Array.isArray(f.du) ? f.du : [0, 0]);
export const actDe = (f) => (f.ev || 0) + (f.lg || 0) + (duDe(f)[1] || 0);
export const rch = (f, i) => (f.rch || [0, 0])[i] || 0;
export const ordenOsv = (a, b) => (b.osv || 0) - (a.osv || 0) || (a.o || a.pos || 999) - (b.o || b.pos || 999);
export function req(L, id) {
  const q = (L.d.requisitos || []).find((x) => x.id === id);
  const m = q && /(\d+)/.exec((q.pide || [])[0] || '');
  return m ? Number(m[1]) : 0;
}

export const pl = (n, uno, varios) => num(n) + ' ' + (Number(n) === 1 ? uno : varios || uno + 's');
/** «Te falta 1 título», «Te faltan 3 títulos» */
export const tf = (n) => (Number(n) === 1 ? 'Te falta ' : 'Te faltan ');
export const mil = (n) => (n < 1000 ? num(n) : num(Math.round(n / 1000)) + ' mil');
export const nombrePais = (cc) => PAIS[cc] || String(cc || '').toUpperCase();
export const semDe = (sem, k) => { const g = sem && sem.g && sem.g[k]; return g && g.length ? g[g.length - 1] || 0 : 0; };
// el rango sólo se enseña a quien llegó a los eventos que pide el Competitivo
export const rgDe = (c, f) => (f && f.rg && evcDe(f) >= c.pide ? f.rg : '');

export const de = (x, c, ...a) => (typeof x === 'function' ? x(c, ...a) : x);
export const idDe = (f) => f.kk || f.k || f.nn;
export const reyes = (L) => L.filter((x) => x.p);
// la cara de una fila (`.cr` del artifact): una bandera, el logo de una crew o la persona. `t`: su lado (sin `t`, el del CSS)
export function Quien({ f, t, cls = '' }) {
  const [mal, setMal] = useState(false);
  const st = t ? { '--s': t + 'px' } : undefined;
  const c = 'cr' + (cls ? ' ' + cls : '');
  if (f.bd) return <span className={c + ' bd'} style={st}><Bandera cc={f.bd} /></span>;
  if (f.cr) {
    // el escudo que la crew armó en la página, su logo o, sin ninguno, sus letras
    const e = escudoDe(f.cr.logo, f.nn);
    if (e) return <span className={c + ' sq'} style={st} aria-hidden="true"><Escudo e={e} /></span>;
    const src = f.cr.logo && !mal ? srcLogo(f.cr.logo) : '';
    if (src) return <span className={c + ' sq'} style={st}><img alt="" src={src} loading="lazy" onError={() => setMal(true)} /></span>;
    return <span className={c} style={st} aria-hidden="true">{f.nn.slice(0, 2).toUpperCase()}</span>;
  }
  // los del Ranking Global que no son de la Liga traen su foto
  if (!f.k && f.ft && !mal) return <span className={c} style={st}><img alt="" src={f.ft} loading="lazy" onError={() => setMal(true)} /></span>;
  if (f.k) return <span className={c} style={st}><Cara n={f.n} k={f.k} t={t || 0} /></span>;
  return <span className={c} style={st} aria-hidden="true">{(f.nn.replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || '?').toUpperCase()}</span>;
}
// 🃏 qué tarjeta de alguien se enseña (`TA()` del artifact): la que pide este ranking; si no la tiene, la primera que tenga
export function cartaDe(f, pide) {
  if (!f || !f.k) return '';
  const c = f.c || [];
  return [pide, 'temporada', 'competitivo', 'servidor'].find((x) => x && c.includes(x)) || '';
}
/** La imagen de una tarjeta, suelta (el artifact la dibuja con un `<img>` y su CSS la mide): si la chica no existe, la grande;
 *  si tampoco, nada. Las anchas (con estilos de juego) las acomoda `vigilar()` de ancha.js, que main.jsx prende en toda la página */
export function Carta({ liga, k, carta, chica = false, className, alt = '' }) {
  const [n, setN] = useState(0);
  const g = useSinHueco(liga && k && carta ? liga.cartaUrl(k, carta, chica) : null);
  if (!g || n > 1) return null;
  const src = chica && n ? g.replace('.chica.webp', '.webp') : g;
  return <img className={className} alt={alt} src={src} {...trae(src)} onError={() => setN(n + 1)} />;
}
// «18 de diciembre», de una fecha ISO, en la zona de quien mira
export function diaMes(t) {
  const d = new Date(/^\d{4}-\d\d-\d\d$/.test(String(t)) ? t + 'T17:00:00Z' : t);
  return Number.isNaN(d.getTime()) ? '' : d.getDate() + ' de ' + MESES[d.getMonth()];
}
export const tieneCarta = (f, carta) => !!(f.k && carta && (f.c || []).includes(carta));

// a dónde lleva tocar a alguien: su perfil, el de su crew, el de su país o su ficha del Global
export const destino = (f) => (f.bd ? 'pais/' + f.bd : f.cr ? 'crew/' + encodeURIComponent(f.k) : f.k ? 'r/' + encodeURIComponent(f.k) : f.gk ? 'global/' + encodeURIComponent(f.gk) : '');
