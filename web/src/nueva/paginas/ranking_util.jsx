// 🏆 Lo que comparten las piezas del Ranking nuevo (ranking.jsx, ranking_semana.jsx, ranking_tarjeta.jsx): cuentas chicas,
// la cara de una fila y a dónde lleva tocarla. Nada de aquí pide datos.
import { useState } from 'react';
import { Cara, Bandera, escena } from '../piezas.jsx';
import { PAIS, limpio, num, srcLogo } from '../../liga.js';

// 🖼️ Lo que la maqueta usa y hoy no está publicado: el escenario de arriba, la pared de la tabla, el papel de los escalones
// y el borde rasgado. Sus rutas están en la lista de escenas de ../piezas.jsx (en el R2 público) y se piden con `escena()`:
// mientras no estén subidas, el <img> no se dibuja y los fondos quedan en su color plano.
export const ESCENAS = ['escena', 'muro', 'papel2', 'rasgado'];
export const fondoCss = (liga, k) => { const u = ESCENAS.indexOf(k) >= 0 ? escena(liga, k) : ''; return u ? "url('" + u + "')" : 'none'; };

// ── lo copiado de web/src/ranking.jsx (no está exportado) ──────────────────────────────────────────────────────────────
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
export const mil = (n) => (n < 1000 ? num(n) : num(Math.round(n / 1000)) + ' mil');
export const nombrePais = (cc) => PAIS[cc] || String(cc || '').toUpperCase();
export const semDe = (sem, k) => { const g = sem && sem.g && sem.g[k]; return g && g.length ? g[g.length - 1] || 0 : 0; };
// el rango sólo se enseña a quien llegó a los eventos que pide el Competitivo
export const rgDe = (c, f) => (f && f.rg && evcDe(f) >= c.pide ? f.rg : '');

export const de = (x, c, ...a) => (typeof x === 'function' ? x(c, ...a) : x);
export const idDe = (f) => f.kk || f.k || f.nn;
export const reyes = (L) => L.filter((x) => x.p);

// la cara de una fila: una bandera, el logo de una crew o la persona
export function Quien({ f, t = 48 }) {
  const [mal, setMal] = useState(false);
  if (f.bd) return <span className="rk-cr rk-bd" style={{ '--s': t + 'px' }}><Bandera cc={f.bd} /></span>;
  if (f.cr) {
    // ⚠️ el escudo armado de una crew (escudo.jsx de hoy) no se trae: dibuja con las clases de hoy. Va su logo, o sus letras
    const src = f.cr.logo && !mal ? srcLogo(f.cr.logo) : '';
    return (
      <span className="rk-cr rk-sq" style={{ '--s': t + 'px' }}>
        {src ? <img alt="" src={src} loading="lazy" onError={() => setMal(true)} /> : f.nn.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  if (f.k) return <span className="rk-cr" style={{ '--s': t + 'px' }}><Cara n={f.n} k={f.k} t={t} /></span>;
  return <span className="rk-cr" style={{ '--s': t + 'px' }} aria-hidden="true">{(f.nn.replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || '?').toUpperCase()}</span>;
}
export const tieneCarta = (f, carta) => !!(f.k && carta && (f.c || []).includes(carta));

// a dónde lleva tocar a alguien: su perfil, el de su crew, el de su país o su ficha del Global
export const destino = (f) => (f.bd ? 'pais/' + f.bd : f.cr ? 'crew/' + encodeURIComponent(f.k) : f.k ? 'r/' + encodeURIComponent(f.k) : f.gk ? 'global/' + encodeURIComponent(f.gk) : '');
