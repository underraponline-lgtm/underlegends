// La ventana de la maqueta (`.fdw`): a la izquierda el dibujo, a la derecha lo que dice y abajo el botón. En el teléfono sube
// desde el pie, con el dibujo arriba. Se cierra con la ✕, tocando afuera, con Escape o deslizando hacia abajo, y el foco
// vuelve al botón que la abrió. Va adentro de la página que la usa: la página no se mueve.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { usarCss } from '../css.js';
import css from './ventana.css?inline';
import { despide } from './mueve.js';

const COL = ['#ffd84d', '#f6f6f6', '#e41373', '#29b298', '#0b0b0d'];
/** Las tiras que caen al terminar algo bueno */
export const Tiras = () => (
  <div className="fd-tr" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--x': ((i * 41) % 100) + '%', '--co': COL[i % 5], '--g': ((i * 67) % 180) + 'deg', '--d': (1.5 + ((i * 7) % 10) / 9).toFixed(2) + 's', '--r': (((i * 13) % 12) / 22).toFixed(2) + 's', '--l': (i % 2 ? -1 : 1) * (12 + ((i * 5) % 50)) + 'px' }} />)}</div>
);
/** `k`: el color de la izquierda (`v` verde, `a` amarillo, `m` rosa, `n` negro) · `v`: el dibujo · `p`: lo de abajo · `paso`: al
 *  cambiar, el foco va al título */
export function Ventana({ abierta, alCerrar, k = 'v', v, titulo, p, paso, className, children }) {
  usarCss('n-ventana', css);
  const ref = useRef(null), tit = useRef(null), de = useRef(null), cierra = useRef(alCerrar), antes = useRef(''), afuera = useRef(false), dedo = useRef(null);
  cierra.current = alCerrar;
  const pide = () => { const d = ref.current; if (d && d.open) despide(d, () => { if (d.open) d.close(); }); };
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) { const r = d.getRootNode(); de.current = r.activeElement || document.activeElement; d.showModal(); antes.current = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; } else if (!abierta && d.open) d.close();
  }, [abierta]);
  useEffect(() => { if (abierta && tit.current) tit.current.focus({ preventScroll: true }); }, [abierta, paso]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return undefined;
    const alCierre = () => {
      document.documentElement.style.overflow = antes.current; d.style.translate = '';
      const a = de.current; de.current = null;
      if (a && a.isConnected && a.focus) a.focus({ preventScroll: true });
      if (cierra.current) cierra.current();
    };
    // deslizar hacia abajo la cierra (sólo en el teléfono, y con la lista arriba del todo)
    const baja = (e) => { const c = e.target.closest('.fd-c'); dedo.current = window.innerWidth > 740 || (c && c.scrollTop > 0) || e.target.closest('input,textarea,select') ? null : [e.touches[0].clientY, 0]; };
    const mueve = (e) => { const q = dedo.current; if (!q) return; q[1] = e.touches[0].clientY - q[0]; d.style.transition = 'none'; d.style.translate = '0 ' + Math.max(0, q[1]) + 'px'; };
    const suelta = () => { const q = dedo.current; dedo.current = null; if (!q) return; d.style.transition = ''; if (q[1] > 90) despide(d, () => { if (d.open) d.close(); }); else d.style.translate = ''; };
    d.addEventListener('close', alCierre);
    d.addEventListener('touchstart', baja, { passive: true });
    d.addEventListener('touchmove', mueve, { passive: true });
    d.addEventListener('touchend', suelta);
    return () => { d.removeEventListener('close', alCierre); d.removeEventListener('touchstart', baja); d.removeEventListener('touchmove', mueve); d.removeEventListener('touchend', suelta); if (d.open) { d.close(); document.documentElement.style.overflow = antes.current; } };
  }, []);
  const borde = (e) => { const q = ref.current.getBoundingClientRect(); return e.target === ref.current && (e.clientX < q.left || e.clientX > q.right || e.clientY < q.top || e.clientY > q.bottom); };
  return (
    <dialog ref={ref} className={'fdw k' + k + (className ? ' ' + className : '')} aria-label={typeof titulo === 'string' ? titulo : undefined}
      onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); pide(); } }}
      onPointerDown={(e) => { afuera.current = borde(e); }} onClick={(e) => { if (afuera.current && borde(e)) pide(); }}>
      {abierta ? (
        <><div className="fd-v">{v}</div><div className="fd-c"><h2 className="gr" tabIndex={-1} ref={tit}>{titulo}</h2>{children}</div>{p ? <div className="fd-p">{p}</div> : null}
          <button type="button" className="fd-x" aria-label="Cerrar" onClick={pide}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button></>
      ) : null}
    </dialog>
  );
}
