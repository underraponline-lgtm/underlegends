// 📏 LOS ALTOS FIJOS: un cuadro guarda el alto de su versión más larga, y cambiar de opción no mueve lo de abajo (regla de Dlx).
// Es `fija()` y `mide()` del artifact. Allá se dibuja cada versión y se vuelve atrás; aquí las otras versiones van escondidas en la
// misma casilla (`.nv-alto`, base.css) y un ResizeObserver mira cuánto mide la más alta: sirve igual cuando cambian los datos o la letra.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// ⚠️ La casilla escondida es una etiqueta propia (`<nv-alto>`) y no un `span`: una regla como `.luz span{display:block}` le quitaba la
// grilla, las copias quedaban una debajo de otra y el cuadro crecía 3.700 px (29/12/2026, Premios del mes).

// Va con `class` y no con `className`: en una etiqueta propia React 18 escribe `classname`, que no pinta nada.
// 👁️ uno solo mira todas las casillas: primero se leen todos los altos y después se ponen. Con uno por casilla, el alto que ponía la primera
// obligaba a acomodar la página otra vez para medir la segunda (257 ms en el Ranking, 30/12/2026)
const MIRADOS = new Map();
let unRO = null;

/** Avisa cuánto mide `ref`, ahora y cada vez que cambia. `justo`: sin el zoom de las pantallas anchas (el `offsetHeight` del artifact);
 *  sin eso, lo que se ve en la pantalla (su `getBoundingClientRect()`) */
export function useAltoDe(ref, al, justo = false) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver !== 'function') return undefined;
    MIRADOS.set(el, { al, justo });
    if (!unRO) unRO = new ResizeObserver((xs) => {
      const L = [];
      xs.forEach(({ target: e }) => { const m = MIRADOS.get(e); if (m) L.push([m.al, Math.ceil(m.justo ? e.offsetHeight : e.getBoundingClientRect().height)]); });
      L.forEach(([f, h]) => f(h));
    });
    unRO.observe(el);
    return () => { MIRADOS.delete(el); unRO.unobserve(el); };
  }, [al, justo]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Mide la más alta de `otras`, escondidas en la misma casilla, y se lo dice a `al` (para una variable de CSS). Va adentro del cuadro */
export function Medida({ al, otras, style }) {
  const ref = useRef(null);
  useAltoDe(ref, al, true);
  return <nv-alto class="nv-alto" ref={ref} aria-hidden="true" inert="" style={style}>{otras}</nv-alto>;
}

/** Para una lista que arranca con todo a la vista y después se filtra: al cambiar `dep` no baja del alto que ya tenía.
 *  Antes del primer cambio no fija nada: mide lo que mida, con sus fotos y sus letras cargadas */
export function useNoBaja(ref, dep) {
  const m = useRef({ e: null, ro: null, w: 0, h: 0, dep });
  // la lista puede llegar después (con los datos): se engancha cuando aparece
  useLayoutEffect(() => {
    const e = ref.current, x = m.current;
    if (e !== x.e) {
      if (x.ro) x.ro.disconnect();
      Object.assign(x, { e, ro: null, w: 0, h: 0, dep });
      if (!e || typeof ResizeObserver !== 'function') return;
      x.ro = new ResizeObserver(() => {
        const w = e.clientWidth;
        if (x.w && x.w !== w) e.style.minHeight = '';
        x.h = x.w === w && e.style.minHeight ? Math.max(x.h, e.offsetHeight) : e.offsetHeight;
        x.w = w;
      });
      x.ro.observe(e);
    } else if (e && x.dep !== dep) { x.dep = dep; if (x.h) e.style.minHeight = x.h + 'px'; }
  });
  useEffect(() => () => { if (m.current.ro) m.current.ro.disconnect(); m.current.e = null; }, []);
}

/** De muchas páginas de una lista, las `cuantas` con más letras: la más alta sale de ahí y no hace falta dibujarlas todas.
 *  `peso(x)`: cuántas letras tiene un renglón */
export const lasLargas = (paginas, peso, cuantas = 4) => paginas.map((p) => [p.reduce((t, x) => t + 40 + peso(x), 0), p])
  .sort((a, b) => b[0] - a[0]).slice(0, cuantas).map((x) => x[1]);
export const enPaginas = (L, n) => { const R = []; for (let i = 0; i < L.length; i += n) R.push(L.slice(i, i + n)); return R; };

/** Un cuadro que nunca es más bajo que la más alta de `otras` (las demás versiones de lo que lleva adentro) */
export function AltoFijo({ como: Tag = 'div', className, otras, justo = false, style, children, ...resto }) {
  const ref = useRef(null);
  const [h, setH] = useState(0);
  useAltoDe(ref, setH, justo);
  return (
    <Tag className={className} style={h ? Object.assign({}, style, { minHeight: h + 'px' }) : style} {...resto}>
      {children}
      <nv-alto class="nv-alto" ref={ref} aria-hidden="true" inert="">
        {otras.map((x, i) => (x && x.cls !== undefined ? <Tag key={i} className={x.cls}>{x.con}</Tag> : <Tag key={i} className={className}>{x}</Tag>))}
      </nv-alto>
    </Tag>
  );
}
