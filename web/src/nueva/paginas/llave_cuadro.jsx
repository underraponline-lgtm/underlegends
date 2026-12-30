// 🪜 LAS PIEZAS DEL DIBUJO DE UNA LLAVE: las caras de un lado, cada cruce, las columnas por ronda y las rayas que los unen. Las
// comparten la llave en vivo (llave_viva.jsx) y la de doble eliminación (llave_doble.jsx). El marcado es el de la maqueta
// (`lado()`, `colD()`, `raya()` de perfiles.html); el CSS, `llave_maq.css`, que escribe el generador.
import { useLayoutEffect, useRef, useState } from 'react';
import { useAltoDe } from '../alto.jsx';
import { ju } from './eventos_util.jsx';
import { Persona } from './entidad_util.jsx';
import { nr, partes } from './llave_forma.js';

/** El nombre de un lado, con el nombre oficial de cada uno: «A y B» si es un equipo */
export const nomLado = (liga, s) => ju(partes(s).map((x) => liga.aka(x)));
export const esMio = (liga, s) => !!liga.yo && partes(s).some((x) => (liga.quien(x) || {}).k === liga.yo.k);
export const Nadie = () => <i className="px-a px-ai">?</i>;
/** La cara de alguien de la llave, por el nombre que trae */
export const CaraL = ({ liga, n, c = '' }) => <Persona k={(liga.quien(n) || {}).k || ''} n={n} c={c} t={c === 'xg' ? 224 : c === 'g' ? 116 : 64} />;
/** Las caras de uno o varios lados, encimadas (hasta tres) */
export const Caras = ({ liga, ls, c }) => <span className="px-du">{ls.flatMap(partes).slice(0, 3).map((n, i) => <CaraL key={i} liga={liga} n={n} c={c} />)}</span>;

/** Un lado que ya se sabe: se toca y arriba sale su camino. `g`: 'g' ganó, 'p' perdió, 'n' todavía no */
export function Lado({ liga, s, g, on, tocar, children }) {
  const ns = partes(s), n = nomLado(liga, s);
  return (
    <button type="button" className={'px-l ' + g} data-ql={s} aria-pressed={on} aria-label={n + (g === 'g' ? ', ganó' : g === 'p' ? ', perdió' : '')} onClick={() => tocar(s)}>
      <Caras liga={liga} ls={[s]} /><span>{ns.length > 1 ? ns.map((x, i) => <i key={i}>{i ? 'y ' : ''}{liga.aka(x)}</i>) : n}</span>{children}</button>
  );
}

/** Los botones de ronda del celular: ahí se ve de a una */
export const Rondas = ({ R, on, poner, id, que }) => (
  <div className="px-rs" id={id} role="group" aria-label={que}>{R.map((r, i) => <button key={i} type="button" aria-pressed={i === on} aria-label={nr(r.r)} onClick={() => poner(i)}>{nr(r.r).replace('Ronda ', 'R')}</button>)}</div>
);

// las rayas de una llave que no va de dos en uno: cada una sale de donde de verdad pasó el que ganó
function rayas(z) {
  const s = z && z.querySelector('svg.px-ry');
  if (!s) return;
  const e = z.offsetWidth ? z.getBoundingClientRect().width / z.offsetWidth : 1;
  const o = z.getBoundingClientRect(), C = Array.from(z.querySelectorAll('.px-ro2')).map((c) => Array.from(c.querySelectorAll('.px-x')));
  if (!C.length || !C[0].length || !C[0][0].offsetWidth || window.innerWidth < 741) { s.innerHTML = ''; return; }
  s.setAttribute('viewBox', '0 0 ' + o.width / e + ' ' + o.height / e);
  const de = (y, w) => Array.from(y.querySelectorAll('[data-ql]')).find((q) => q.dataset.ql === w);
  s.innerHTML = C.slice(0, -1).flatMap((A, i) => A.flatMap((x) => Array.from(x.querySelectorAll('.g')).map((g) => {
    const w = g.dataset.ql, d = C[i + 1].find((y) => de(y, w));
    if (!d) return '';
    const a = x.getBoundingClientRect(), b = de(d, w).getBoundingClientRect();
    const x0 = (a.right - o.left) / e, y0 = (a.top + a.height / 2 - o.top) / e, x1 = (b.left - o.left) / e, y1 = (b.top + b.height / 2 - o.top) / e;
    return '<path d="M' + x0 + ' ' + y0 + 'H' + (x0 + x1) / 2 + 'V' + y1 + 'H' + x1 + '"/>';
  }))).join('');
}
/** Las columnas, una por ronda. `cruce(b, i, r)`: lo que va en cada lugar. `raya`: con las líneas dibujadas (si no, las del CSS) */
export function Columnas({ R, on, id, raya = false, h: H = 'h3', cruce }) {
  const z = useRef(null);
  useLayoutEffect(() => {
    if (!raya) return undefined;
    const f = () => rayas(z.current);
    f();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(f);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  });
  const n = R.length;
  return (
    <div className={'px-ar r' + n + (raya ? ' ry' : '')} id={id} ref={z} style={{ '--nr': n }}>
      {raya ? <svg className="px-ry" aria-hidden="true" /> : null}
      {R.map((r, i) => (
        <div key={i} className={'px-ro2 k' + r.b.length + (i === on ? ' on' : '')} style={{ '--b': r.b.length }}><H>{nr(r.r)}</H>
          <div>{r.b.map((b, j) => <div key={j} className="px-xw">{cruce(b, i, r)}</div>)}</div></div>
      ))}
    </div>
  );
}

/** Las pestañas de los detalles: el cuadro mide lo que la más alta, hasta 300 px (`--pn`, la cuenta del artifact). `todas`: lo de adentro de cada una */
export function Pestana({ todas, children }) {
  const ref = useRef(null);
  const [h, setH] = useState(300);
  useAltoDe(ref, setH, true);
  return (
    <div className="px-pn" style={{ '--pn': Math.min(h, 300) + 'px' }}>{children}
      <span className="nv-alto" ref={ref} aria-hidden="true" inert="">{todas.map((x, i) => <div key={i} className="px-pn" style={{ '--pn': '0px' }}>{x}</div>)}</span></div>
  );
}

/** Un cuadro que no se achica mientras la llave cambia sola: guarda el alto más grande que tuvo. `de`: con otra llave (u otro ancho) empieza de cero */
export function useSinEncoger(de) {
  const ref = useRef(null), m = useRef({ de: null, h: 0, w: 0 });
  useLayoutEffect(() => {
    const e = ref.current;
    if (!e) return;
    const w = e.offsetWidth;
    if (m.current.de !== de || m.current.w !== w) m.current = { de, h: 0, w };
    e.style.minHeight = '';
    m.current.h = Math.max(m.current.h, Math.ceil(e.getBoundingClientRect().height)); // lo que se ve, con el zoom: la cuenta del artifact
    e.style.minHeight = m.current.h + 'px';
  });
  return ref;
}
