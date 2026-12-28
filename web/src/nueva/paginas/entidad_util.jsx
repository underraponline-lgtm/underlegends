// Las piezas chicas de las páginas de un servidor, un famoso y una competencia (`perfiles_sv.jsx`, `perfiles_global.jsx`),
// con el marcado de la maqueta. ⚠️ Sus clases empiezan por `px-`: el CSS de una página se queda puesto al pasar a otra, y con
// `pf-` (las del perfil de un rapero, una crew y un país) se pisarían.
import { useEffect, useRef, useState } from 'react';
import { Bandera, Cara } from '../piezas.jsx';
import { enlace } from '../../piezas.jsx';

const SVG = {
  ig: <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17 7h.01" /></>,
  tiktok: <path d="M14 4v11a4 4 0 1 1-4-4M14 4c.4 2.7 2 4.3 5 4.5" />,
  youtube: <><rect x="3" y="6" width="18" height="12" rx="3" /><path d="M10.5 9.5l4.5 2.5-4.5 2.5z" /></>,
  com: <path d="M12 15V4M8 7.5L12 3.5l4 4M5 12v8h14v-8" />, play: <path d="M8 5l11 7-11 7z" fill="currentColor" />,
  der: <path d="M8 4l8 8-8 8" />, izq: <path d="M16 4l-8 8 8 8" />, otra: <path d="M7 17L17 7M9 7h8v8" />,
};
export const Ico = ({ k, t = 26 }) => (
  <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SVG[k]}</svg>
);
/** Un nombre gigante que siempre entra: hasta 9 letras en un renglón; más largo se parte en dos o tres parejos */
export function Nomb({ n }) {
  const P = String(n).split(' ');
  let L = [String(n)];
  if (P.length > 1 && n.length > 9) {
    const m = Math.max(...P.map((x) => x.length), Math.ceil(n.length / Math.min(P.length, 3)));
    L = [''];
    P.forEach((p) => { const u = L[L.length - 1]; if (u && (u + ' ' + p).length > m + 1) L.push(p); else L[L.length - 1] = (u + ' ' + p).trim(); });
  } else if (n.length > 16) {
    const z = Math.ceil(n.length / Math.ceil(n.length / 12));
    L = n.match(new RegExp('.{1,' + z + '}', 'g')) || [n];
  }
  // las letras anchas (M, C) pueden pasarse: se achica hasta que entra, también al girar el celular
  const h = useRef(null);
  useEffect(() => {
    const e = h.current;
    if (!e) return undefined;
    const medir = () => { e.style.fontSize = ''; const f = e.clientWidth / Math.max(1, e.scrollWidth); if (f < 1) e.style.fontSize = Math.floor(parseFloat(getComputedStyle(e).fontSize) * f * 0.995) + 'px'; };
    medir();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(medir);
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [n]);
  return <h1 ref={h} className="gr px-no" style={{ '--l': Math.max(...L.map((x) => x.length), 5), '--r': L.length }} aria-label={n}>{L.map((x, i) => <span key={i} aria-hidden="true">{x}</span>)}</h1>;
}
/** Una fila que se arrastra; en la computadora, con flechas a los costados */
export function Fila({ cls = '', que = 'más', children }) {
  const fr = useRef(null), [lim, setLim] = useState([true, false]);
  const medir = () => { const e = fr.current; if (e) { const a = [e.scrollLeft < 8, e.scrollLeft + e.clientWidth > e.scrollWidth - 8]; setLim((b) => (a[0] === b[0] && a[1] === b[1] ? b : a)); } };
  useEffect(() => { medir(); });
  const mover = (s) => { const e = fr.current; if (e) e.scrollBy({ left: s * e.clientWidth * 0.8, behavior: window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  return (
    <div className={'px-fi ' + cls}>
      <div className="px-fr" ref={fr} tabIndex={0} role="group" aria-label={que} onScroll={medir}>{children}</div>
      <button type="button" className="px-fl i" disabled={lim[0]} onClick={() => mover(-1)} aria-label={'Ver ' + que + ' de antes'}><Ico k="izq" /></button>
      <button type="button" className="px-fl d" disabled={lim[1]} onClick={() => mover(1)} aria-label={'Ver más: ' + que}><Ico k="der" /></button>
    </div>
  );
}
/** Compartir: el menú del teléfono o, en la computadora, el enlace copiado */
export function Compartir({ ruta, texto }) {
  const [dijo, setDijo] = useState('');
  const dar = async () => {
    const url = enlace('#/' + ruta);
    if (navigator.share && window.matchMedia && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'Under Legends', text: texto, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    let t = 'Enlace copiado';
    try { await navigator.clipboard.writeText(url); } catch (e) { t = 'No pude copiarlo'; }
    setDijo(t); setTimeout(() => setDijo(''), 2500);
  };
  return <button type="button" className="px-cp" onClick={dar} aria-live="polite"><Ico k="com" /><span>{dijo || 'Compartir'}</span></button>;
}
/** El botón de seguir o avisar, con las dos palabras una sobre otra: no cambia de ancho */
export const Sigue = ({ si, a = 'Seguir', b = 'Siguiendo', c = '', onClick }) => (
  <button type="button" className={'bt n k px-sg ' + c + (si ? ' hecho' : '')} aria-pressed={si} onClick={onClick}>
    <span className="px-dos"><i aria-hidden={si || undefined}>{a}</i><i aria-hidden={!si || undefined}>{b}</i></span></button>
);
/** La cara de alguien en su caja (`Cara` respeta «ocultar mi foto») */
export const Persona = ({ k, n, c = '', t = 128 }) => <i className={'px-a ' + c}><Cara k={k} n={n} t={t} /></i>;
export const Ban = ({ cc }) => (cc ? <span className="px-bn"><Bandera cc={cc} /></span> : null);
export const Filtro = ({ L, on, poner }) => (
  <div className="px-fs" role="group" aria-label="Filtrar">{L.map(([k, t]) => <button key={k} type="button" aria-pressed={k === on} onClick={() => poner(k)}>{t}</button>)}</div>
);
export const Paginas = ({ p, t, ir }) => (t > 1 ? (
  <div className="px-pg"><button type="button" disabled={!p} onClick={() => ir(p - 1)}>Más nuevos</button><span role="status">{p + 1} de {t}</span>
    <button type="button" disabled={p >= t - 1} onClick={() => ir(p + 1)}>Más viejos</button></div>
) : null);
/** Baja hasta una parte de esta página */
export const bajar = (e, id) => {
  const r = e.currentTarget.closest('.pfx'), x = r && r.querySelector('#' + id);
  if (x) x.scrollIntoView({ block: 'start', behavior: window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
};
