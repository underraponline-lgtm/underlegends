// 🧩 Lo que comparten las partes de «Números» del Dashboard nuevo: la tabla, los tres números grandes, el «Qué hacer con esto» y las cuentas
// chicas. Mismas clases que el artifact (`tabla()`, `haz()` y `barras()` de `staff.html`); lo nuestro, en `dash_numeros.css`.
import { useState } from 'react';
import { limpio, siglaDe } from '../../liga.js';
import { wilson } from '../../dashboard.jsx';
import { Bt, Ini, Lo, cls, mil, pl } from './dash_nucleo.jsx';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** «9 de enero», de un día `2026-01-09` */
export const elDia = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || '')); return m ? Number(m[3]) + ' de ' + MESES[Number(m[2]) - 1] : ''; };
/** «9/1» */
export const corto = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || '')); return m ? Number(m[3]) + '/' + Number(m[2]) : ''; };
export const diaDe = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
/** «+18», «−4» o «Igual» */
export const signo = (n) => (n > 0 ? '+' + mil(n) : n < 0 ? '−' + mil(-n) : 'Igual');
export const cien = (a, b) => (b ? Math.round((100 * a) / b) : 0);
export const juntas = (L) => (L.length > 1 ? L.slice(0, -1).join(', ') + (/^i/i.test(L[L.length - 1]) ? ' e ' : ' y ') + L[L.length - 1] : L[0] || '');
export const suma = (xs, f) => xs.reduce((a, x) => a + (Number(f(x)) || 0), 0);
export const punto = (n) => String(n).replace('.', ',');
/** Un texto del Dashboard de antes, dicho como en la página nueva: sin emojis ni rayas, «tarjeta» y no «carta» */
export const limpiaT = (t) => String(t == null ? '' : t).replace(/\p{Extended_Pictographic}|\u200d|\ufe0f/gu, '').replace(/\s*[·—]\s*/g, ', ').replace(/\bcarta(s?)\b/g, 'tarjeta$1').replace(/\bCarta(s?)\b/g, 'Tarjeta$1').replace(/desde Discord/g, 'desde un servidor')
  .replace(/^Discord: /, 'En los servidores: ').replace(/\s{2,}/g, ' ').replace(/^[\s,:]+/, '').trim();
export const Mayu = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
/** Los días desde esa fecha, dichos: «hoy», «ayer», «hace 9 días» */
export const haceDias = (dia, hoy) => { const n = Math.max(0, Math.round((Date.parse(hoy + 'T12:00:00Z') - Date.parse(dia + 'T12:00:00Z')) / 864e5)); return n === 0 ? 'hoy' : n === 1 ? 'ayer' : 'hace ' + n + ' días'; };

/** La tabla del artifact: `H` los títulos, `L` las filas; la primera celda de cada fila es su nombre */
export const Tabla = ({ H, L, et }) => (
  <div className="sf-tw" role="region" aria-label={et} tabIndex={0}><table className="sf-t2"><thead><tr>{H.map((x, i) => <th key={i} scope="col" className={i ? undefined : 'n'}>{x || <span className="ocu">Qué</span>}</th>)}</tr></thead>
    <tbody>{L.map((r, j) => <tr key={j}>{r.map((x, i) => (i ? <td key={i}>{x}</td> : <th key={i} scope="row">{x}</th>))}</tr>)}</tbody></table></div>
);
/** Los números grandes en fila: `[[número, qué es]]` */
export const Grandes = ({ L }) => <ul className={'sf-vz' + ({ 2: ' c2', 4: ' c4' }[L.filter(Boolean).length] || '')}>{L.filter(Boolean).map(([n, t]) => <li key={t}><strong className="gr">{n}</strong><span>{t}</span></li>)}</ul>;
/** Las barras del artifact con algo más al lado del número: `[[texto, número, lo que se lee, clave]]` */
export function BarrasD({ L, tope }) {
  const m = tope || Math.max(1, ...L.map((x) => x[1] || 0));
  return <ul className="sf-br">{L.map((x, i) => <li key={(x[3] || x[0]) + i} className={i ? undefined : 'o'}><span>{x[0]}</span><b>{x[2] == null ? mil(x[1]) : x[2]}</b><i style={{ '--w': (x[1] || 0) / m }} /></li>)}</ul>;
}
export const Haz = ({ children, b, va, ...x }) => <div className="sf-hz"><p><b>Qué hacer con esto</b>{children}</p>{b ? <Bt k="n" onClick={va} {...x}>{b}</Bt> : null}</div>;
/** Lo que se abre para ver más, con el mismo dibujo que «Comparar dos semanas» */
export const Mas = ({ t, children, abierto }) => {
  const [a, setA] = useState(!!abierto);
  return <details className="nu-mas" open={a} onToggle={(e) => setA(e.currentTarget.open)}><summary>{t}</summary>{a ? <div>{children}</div> : null}</details>;
};
/** Una lista larga: los primeros, y el resto con un toque */
export function Lista({ xs, n = 6, k = 'sf-fs', children, todos = 'Ver todos' }) {
  const [a, setA] = useState(false);
  return <><ul className={k}>{(a ? xs : xs.slice(0, n)).map(children)}</ul>{xs.length > n ? <Bt k="f" aria-expanded={a} onClick={() => setA(!a)}>{a ? 'Ver menos' : todos + ' (' + mil(xs.length) + ')'}</Bt> : null}</>;
}
export const Nada = ({ children }) => <p className="nu-nada">{children}</p>;
/** Un porcentaje con su cantidad: `[cuántos cumplieron el plazo, cuántos volvieron]`. Con menos de 8 no hay porcentaje, y 0 de 0 no es 0 % */
export const MIN = 8;
export const parte = (par) => (!par || !par[0] ? 'sin dato' : par[0] < MIN ? mil(par[1]) + ' de ' + mil(par[0]) : cien(par[1], par[0]) + ' %');
export function deCuantos(par) {
  const [n, k] = par || [0, 0];
  if (!n) return 'todavía no se sabe';
  const [a, b] = wilson(k, n);
  return mil(k) + ' de ' + mil(n) + (n < 30 ? '. Son pocos: puede ser entre ' + Math.round(100 * a) + ' y ' + Math.round(100 * b) + ' %' : '');
}
/** Dos grupos: ¿la diferencia se nota, o puede ser suerte? */
export function veredicto(a, b) {
  const [na, ka] = a || [0, 0], [nb, kb] = b || [0, 0];
  if (na < 10 || nb < 10) return 'Todavía hay muy poca gente para comparar.';
  const [a1, a2] = wilson(ka, na), [b1, b2] = wilson(kb, nb);
  return a1 > b2 ? 'La diferencia es clara.' : a2 < b1 ? 'La diferencia es clara, pero al revés.' : 'Todavía puede ser suerte: la diferencia no es clara.';
}
/** Su nombre, que lleva a su perfil si es de la Liga */
export function Quien({ D, n, k }) {
  const f = k ? { k } : D.liga.quien ? D.liga.quien(n) : null;
  return f && f.k ? <button type="button" className="nu-q" onClick={() => (D.mira ? D.mira(f.k) : D.ir('r/' + f.k))}>{limpio(n || D.liga.nombreDe(f.k))}</button> : <>{limpio(n)}</>;
}
export const PrimeraSv = ({ sv }) => <><Lo sv={sv} z={36} /><span>{siglaDe(sv)}</span></>;
export const PrimeraIni = ({ k, n }) => <><Ini k={k} n={n} z={36} /><span>{n}</span></>;
export { cls, mil, pl };
