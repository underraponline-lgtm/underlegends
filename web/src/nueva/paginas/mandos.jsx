// 🎚️ LOS MANDOS DE LO QUE SUENA (el motor está en `sonando.js`): la línea que se arrastra, los botones, la velocidad y el volumen.
// Las mismas piezas en todos lados: la barra fija y la pantalla grande (`reproductor.jsx`), la ventana de la llave, el escenario y «Escuchar un evento».
import { useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import { mmss } from './eventos_util.jsx';
import { agrandar, alternar, anterior, bajado, brinca, largoDe, masRapido, mover, saltar, silencio, useAvance, volumen } from './sonando.js';
import css from './reproductor.css?inline';

export const estilo = () => usarCss('n-reproductor', css);

const I = ({ d, children, ...r }) => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...r}>{d ? <path d={d} /> : null}{children}</svg>;
const Atras = () => <I d="M6 5h3v14H6zM20 5v14L9 12z" />;
const Adelante = () => <I d="M15 5h3v14h-3zM4 5l11 7L4 19z" />;
const Diez = ({ va }) => <I viewBox="0 0 28 28" className="rp-10"><g transform={va ? undefined : 'matrix(-1 0 0 1 28 0)'}><path d="M14 5.2a9.6 9.6 0 1 0 9.6 9.6" fill="none" stroke="currentColor" strokeWidth="2.6" /><path d="M13.4.6v9.2L20 5.2z" /></g><text x="14" y="18.6" textAnchor="middle">10</text></I>;
const Bocina = ({ v }) => <I viewBox="0 0 26 24"><path d="M1 8h5l7-6v20l-7-6H1z" />{v ? <path d={v > 0.5 ? 'M17 7q4 5 0 10M20.5 3.5q7 8.5 0 17' : 'M17 7q4 5 0 10'} stroke="currentColor" strokeWidth="2.6" fill="none" /> : <path d="M17 8l7 8M24 8l-7 8" stroke="currentColor" strokeWidth="3" fill="none" />}</I>;
export const Grande = ({ sale }) => <I><path d={sale ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'} fill="none" stroke="currentColor" strokeWidth="3" /></I>;
export const Cruz = () => <I><path d="M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" strokeWidth="3.4" /></I>;

const CADA = 5; // segundos de cada barrita de `calor`
/** Las barras de dónde reaccionó la llamada, si alcanzan para decir algo (un adelanto de 30 segundos trae seis: son bloques) */
export const barrasDe = (calor, d) => { const b = (calor || []).slice(0, Math.max(1, Math.ceil(d / CADA))); return b.length >= 10 ? b : null; };

/**
 * La línea para adelantar y volver: se toca o se arrastra, y mientras tanto dice a qué segundo va. `calor`: las barras de fondo.
 * `quieta`: esa batalla no es la que suena, así que no se mueve.
 */
export function Linea({ y, calor, quieta = false, className = '' }) {
  estilo();
  const va = useAvance(), d = largoDe(y) || 1;
  const [a, setA] = useState(null), [en, setEn] = useState(null);      // a: adonde lo llevas · en: por dónde pasa el ratón
  const dedo = useRef(null);
  const t = quieta ? 0 : a == null ? Math.min(d, va) : a, B = barrasDe(calor, d), tope = B ? Math.max(4, ...B) : 1, dice = a == null ? en : a;
  const donde = (e) => { const r = e.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * d; };
  // ⚠️ El dedo se sigue acá y no en el `input`: en el iPhone una barra del navegador sólo se mueve si se agarra justo de la perilla. El `input`
  // queda para el teclado y los lectores de pantalla. Si el dedo se va para arriba o abajo, es que quería bajar la página: no se salta nada
  const baja = (e) => { if (quieta || e.button) return; dedo.current = donde(e); setA(dedo.current); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* sigue igual */ } };
  const mueve = (e) => { if (dedo.current != null) { dedo.current = donde(e); setA(dedo.current); } else if (e.pointerType === 'mouse') setEn(donde(e)); };
  const suelta = (e) => { if (dedo.current == null) return; const v = dedo.current; dedo.current = null; setA(null); if (e.type === 'pointerup') saltar(v); };
  return (
    <div className={'rp-l' + (B ? ' con' : '') + (a == null ? '' : ' va') + (className ? ' ' + className : '')} style={{ '--p': t / d, '--b': quieta ? 0 : Math.min(1, bajado() / d) }}
      title={B ? 'Las barras altas son donde más reaccionó la llamada' : undefined}
      onPointerDown={baja} onPointerMove={mueve} onPointerUp={suelta} onPointerCancel={suelta} onPointerLeave={() => setEn(null)} onClick={(e) => e.stopPropagation()}>
      <input type="range" min="0" max={d} step=".5" value={t} disabled={quieta} aria-label="Adelantar o volver en esta batalla" aria-valuetext={mmss(t) + ' de ' + mmss(d)} onChange={(e) => saltar(Number(e.target.value))} />
      {B ? <span className="rp-ba" aria-hidden="true">{B.map((c, i) => <i key={i} className={t >= i * CADA ? 'ya' : undefined} style={{ '--h': Math.round(14 + (c / tope) * 86) + '%' }} />)}</span> : null}
      <span className="rp-vi" aria-hidden="true"><u /><b /></span>
      {dice == null || quieta ? null : <em className="rp-di" aria-hidden="true" style={{ '--x': dice / d }}>{mmss(dice)}</em>}
    </div>
  );
}
/** «1:12 / 4:30» */
export function Reloj({ y, quieta }) { const t = useAvance(); return <time className="rp-re">{mmss(quieta ? 0 : t)}<i> / {mmss(largoDe(y))}</i></time>; }

export const BotonJuega = ({ S, alTocar, quieta, id }) => (
  <button type="button" id={id} className={'rp-pl' + (S.on && !quieta ? ' so' : '') + (S.carga && !quieta ? ' ca' : '')} aria-label={S.on && !quieta ? 'Pausar' : 'Escuchar'} onClick={alTocar || alternar}><span className="pl" aria-hidden="true" /></button>
);
/** Los de siempre, en orden. `medio`: el de escuchar */
export const Pasos = ({ S, quieta, medio }) => (
  <>
    <button type="button" className="rp-an" aria-label="Al principio, o la batalla anterior" title="Al principio, o la anterior (P)" disabled={quieta} onClick={anterior}><Atras /></button>
    <button type="button" className="rp-me" aria-label="Volver 10 segundos" title="Volver 10 segundos (J)" disabled={quieta} onClick={() => brinca(-10)}><Diez /></button>
    {medio}
    <button type="button" className="rp-ma" aria-label="Adelantar 10 segundos" title="Adelantar 10 segundos (L)" disabled={quieta} onClick={() => brinca(10)}><Diez va /></button>
    <button type="button" className="rp-si" aria-label="Batalla siguiente" title="Batalla siguiente (N)" disabled={quieta || S.i >= S.xs.length - 1} onClick={() => mover(1)}><Adelante /></button>
  </>
);
/** La velocidad, el volumen (con ratón: en el celular manda el del aparato) y la pantalla grande */
export const Gustos = ({ S, grande, quieta }) => (
  <>
    <button type="button" className="rp-ve" aria-label={'Velocidad: ' + String(S.vel).replace('.', ',')} title="Cambiar la velocidad" onClick={masRapido}>{String(S.vel).replace('.', ',')}×</button>
    <span className="rp-vo">
      <button type="button" aria-label={S.vol ? 'Quitar el sonido' : 'Poner el sonido'} title={(S.vol ? 'Quitar el sonido' : 'Poner el sonido') + ' (M)'} onClick={silencio}><Bocina v={S.vol} /></button>
      <input type="range" min="0" max="1" step=".05" aria-label="Volumen" value={S.vol} style={{ '--p': S.vol }} onChange={(e) => volumen(Number(e.target.value))} />
    </span>
    {grande ? <button type="button" className="rp-gr" aria-label="Verlo en grande" title="Verlo en grande" disabled={quieta} onClick={() => agrandar(true)}><Grande /></button> : null}
  </>
);
