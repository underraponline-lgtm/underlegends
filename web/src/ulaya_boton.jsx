// 💬 ULAYA, LA BURBUJA (22/12/2026, Dlx: «muy importante. Sí, hay que hacer eso ya»). Un botón con su cara, abajo a la
// izquierda, que abre un panel donde se le pregunta algo y contesta con la Guía. Acá va SÓLO el botón, que está en todas las
// páginas: el panel, el buscador y las respuestas (ulaya.jsx) son un pedazo aparte que baja al abrirla.
//   · sube si abajo hay algo pegado (una barra, el regalo del Pase, los links del pie): la misma cuenta que «Volver arriba»
//   · se corre al bajar por la página y vuelve al subir (con pantalla ancha hay margen y se queda): no se pone encima de lo que se está leyendo
//   · la × la esconde y se recuerda (`lg:ulaya`). Vuelve desde la Guía, que también la abre: `abrirUlaya()`
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { PIES, cuantoSube } from './abajo.jsx';

const W = typeof window !== 'undefined' ? window : {};
const LLAVE = 'lg:ulaya';
const escondida = () => { try { return localStorage.getItem(LLAVE) === 'no'; } catch (e) { return false; } };
const recordar = (si) => { try { if (si) localStorage.setItem(LLAVE, 'no'); else localStorage.removeItem(LLAVE); } catch (e) { /* sin memoria: se esconde hasta recargar */ } };
/** Abrirla desde otra parte de la página, también si estaba escondida */
export const abrirUlaya = () => W.dispatchEvent(new Event('lg:ulaya'));

// si el pedazo no baja (sin internet), que al menos quede el camino a la Guía
function NoBajo({ onCerrar }) {
  return (
    <div className="ulb-mal" role="alert">
      <p>No pude abrirme. Mira la Guía mientras tanto.</p>
      <a className="btn verde chico" href="#/guia" onClick={onCerrar}>La Guía</a>
      <button type="button" className="btn borde chico" onClick={onCerrar}>Cerrar</button>
    </div>
  );
}
const Panel = lazy(() => import('./ulaya.jsx').then((m) => ({ default: m.Ulaya })).catch(() => ({ default: NoBajo })));

const ENCIMA = PIES + ', .pie-marca, .pfl, .modt-lap';

export function BotonUlaya({ liga, pagina }) {
  const [oculta, setOculta] = useState(escondida);
  const [abierta, setAbierta] = useState(false);
  const [fuera, setFuera] = useState(false);
  const [nota, setNota] = useState(false);
  const caja = useRef(null);
  const boton = useRef(null);

  useEffect(() => {
    const f = () => setAbierta(true);
    W.addEventListener('lg:ulaya', f);
    return () => W.removeEventListener('lg:ulaya', f);
  }, []);

  useEffect(() => {
    if (oculta || abierta) return undefined;
    let cuadro = 0, quieto = 0, antes = W.scrollY;
    const mirar = () => {
      cuadro = 0;
      if (caja.current) caja.current.style.setProperty('--ulb-sube', cuantoSube(caja.current, ENCIMA) + 'px');
      const y = W.scrollY;
      if (y < 80) setFuera(false); else if (Math.abs(y - antes) > 6) setFuera(y > antes);
      antes = y;
    };
    const pedir = () => {
      if (!cuadro) cuadro = requestAnimationFrame(mirar);
      clearTimeout(quieto);
      quieto = setTimeout(() => { if (!cuadro) cuadro = requestAnimationFrame(mirar); }, 320);
    };
    W.addEventListener('scroll', pedir, { passive: true });
    W.addEventListener('resize', pedir);
    // el regalo del Pase y las barras de una página aparecen solos, sin que nadie se mueva
    const cada = setInterval(() => { if (!document.hidden) pedir(); }, 2000);
    mirar();
    return () => {
      W.removeEventListener('scroll', pedir);
      W.removeEventListener('resize', pedir);
      clearInterval(cada);
      clearTimeout(quieto);
      if (cuadro) cancelAnimationFrame(cuadro);
    };
  }, [oculta, abierta, pagina]);

  useEffect(() => {
    if (!nota) return undefined;
    const t = setTimeout(() => setNota(false), 5000);
    return () => clearTimeout(t);
  }, [nota]);

  const cerrar = useCallback((volver) => {
    setAbierta(false);
    if (volver) requestAnimationFrame(() => { if (boton.current) boton.current.focus({ preventScroll: true }); });
  }, []);
  const esconder = (si) => { recordar(si); setOculta(si); setNota(si); };

  return (
    <>
      {!oculta ? (
        <div ref={caja} className={'ulb' + (fuera ? ' fuera' : '') + (abierta ? ' abierta' : '')}>
          <button ref={boton} type="button" className="ulb-b" aria-haspopup="dialog" aria-expanded={abierta} aria-label="Pregúntale a ULAYA" title="Pregúntale a ULAYA" onClick={() => setAbierta(true)}>
            <img src="/pj/ulaya.webp" alt="" width="128" height="128" loading="lazy" decoding="async" />
            <span className="ulb-q" aria-hidden="true">?</span>
          </button>
          <button type="button" className="ulb-x" aria-label="Esconder a ULAYA" title="Esconder a ULAYA" onClick={() => esconder(true)}><i aria-hidden="true">×</i></button>
        </div>
      ) : null}
      {nota ? <p className="ulb-nota" role="status">Listo. Si me necesitas, estoy en la Guía.</p> : null}
      {abierta ? <Suspense fallback={null}><Panel liga={liga} pagina={pagina} oculta={oculta} onOcultar={esconder} onCerrar={cerrar} /></Suspense> : null}
    </>
  );
}
