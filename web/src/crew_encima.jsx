// 🃏 LO QUE CADA UNO LE PONE A SU TEMPORADA, SOBRE LA DE SU CREW (27/12/2026, Dlx: «los efectos… y todo lo demás que va para las
// tarjetas de Temporada»). La tarjeta de crew se dibuja en vivo, no es una imagen, y un efecto de la Tienda viene como un molde
// con la carta en el medio (`<img src="__CARTA__">`): lo que va antes está detrás, lo que va después, encima. Acá la tarjeta viva
// toma el lugar de esa imagen, con lo que el efecto le hace (el brillo, el aura, el destello) y con su forma (forma.js).
import { useLayoutEffect, useMemo, useRef } from 'react';
import { filaPuntos, SILUETAS } from '../../bot/crew_carta.js';
import EST from './estilos_juego.json';
import { EST_LADO, EST_X, EST_Y } from './crewcarta.jsx';
import { capa, datosFx, llenar, molde } from './puesto.js';
import { aLaForma, camino, filaCss, imagenDe } from './forma.js';

const FORMA = Object.fromEntries(EST.estilos.map(([k, , f]) => [k, EST.familias.find((x) => x[0] === f)[1]]));
/** Los estilos de juego que asoman, como huecos: el efecto pasa por detrás, igual que en la Temporada. */
function huecos(ej, lado) {
  const X = lado === 'izq' ? 300 - EST_X : EST_X, f = EST_LADO / 100;
  return (ej || []).slice(0, 3).map(([k], i) => {
    const q = FORMA[k]; if (!q) return '';
    const [x0, y0, x1, y1] = EST.caja[q];
    return '<path d="' + EST.formas[q] + '" stroke="#000" stroke-width="3" transform="translate(' + (X - ((x0 + x1) / 2) * f).toFixed(2) + ' ' + (EST_Y[i] - ((y0 + y1) / 2) * f).toFixed(2) + ') scale(' + f + ')"/>';
  }).join('');
}
/** La forma con sus insignias, para el brillo que recorre el marco del Oro (`ConMarco`). */
export const BrilloCrew = ({ carta, ej }) => <svg viewBox="0 0 300 438" style={{ display: 'block', width: '100%', overflow: 'visible' }} aria-hidden="true"
  dangerouslySetInnerHTML={{ __html: '<path d="' + camino(SILUETAS[carta.silueta] || SILUETAS.recta) + '"/>' + huecos(ej, carta.estilos).replace(/#000/g, 'none') }} />;
const MEDIO = '<img alt="" src="__CARTA__">', DOBLE = /<img class="ta-g (ta-g\d)"[^>]*>/g;

/** ¿Tiene un efecto de la Tienda puesto en su Temporada? Entonces el que eligió el Líder no va: dos a la vez se tapan. */
export const conEfectoPropio = (P) => !!molde(P, 'carta', 'carta');

export function EfectoVivo({ P, k, carta, ej, children }) {
  const h = molde(P, 'carta', 'carta'), viva = useRef(null), sonda = useRef(null), pol = SILUETAS[carta.silueta] || SILUETAS.recta;
  const src = useMemo(() => imagenDe(pol, huecos(ej, carta.estilos)), [pol, ej, carta.estilos]);
  // lo que el efecto le hace a la imagen de la carta (`.ta-c10 img{filter…}`), a la tarjeta viva: se lee del propio arte
  useLayoutEffect(() => {
    const im = sonda.current && sonda.current.querySelector('img.ct-sonda'), el = viva.current;
    if (!im || !el) return undefined;
    const s = getComputedStyle(im);
    if (s.filter !== 'none') el.style.filter = s.filter;
    if (s.animationName !== 'none') for (const p of ['Name', 'Duration', 'TimingFunction', 'Delay', 'IterationCount', 'Direction', 'FillMode']) el.style['animation' + p] = s['animation' + p];
    return () => { el.removeAttribute('style'); };
  }, [h]);
  if (!h) return children;
  const abre = h.slice(0, h.indexOf('>') + 1), corte = h.indexOf(MEDIO), forma = (t) => aLaForma(llenar(t, { carta: src }), pol);
  const antes = corte < 0 ? '' : h.slice(abre.length, corte), despues = corte < 0 ? h.slice(abre.length) : h.slice(corte + MEDIO.length);
  const d = datosFx(k, ''), estilo = { ...d.style, ...filaCss(filaPuntos(carta)) }, dobles = [...despues.matchAll(DOBLE)].map((m) => m[1]), clase = (/class="([^"]*)"/.exec(abre) || [])[1] || '';
  return (
    <span className="ct-host ct-crew">
      <span ref={sonda} className="ct-pas">{capa('ct-fx', abre + forma(antes) + '<img class="ct-sonda" alt=""></div>', d.attrs, src, estilo)}</span>
      <span ref={viva} className="ct-viva">{children}</span>
      {/* las copias corridas del Glitch: la misma tarjeta, dos veces más */}
      {dobles.length ? <span className="ta-raiz ct-fx" aria-hidden="true"><span className={clase}>{dobles.map((g) => <span key={g} className={'ta-g ' + g}>{children}</span>)}</span></span> : null}
      {capa('ct-fx', abre + forma(despues.replace(DOBLE, '')), d.attrs, src, estilo)}
    </span>
  );
}
