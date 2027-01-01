// 🧩 LO QUE SE VE, PRIMERO; EL RESTO, DE A UNA SECCIÓN.
//
// Una página larga se armaba entera de una vez: en un celular, segundos sin poder ni deslizar, y la pantalla de carga esperando por
// secciones que están tres pantallas más abajo (30/12/2026). Acá las primeras salen juntas y las demás van entrando solas, de a una, en
// los ratos libres, apenas se va la pantalla de carga. Con el primer toque o deslizada entran todas: nadie llega a un hueco.
import { Children, startTransition, useEffect, useRef, useState } from 'react';
import { VUELVE } from './altura.js';

const W = typeof window !== 'undefined' ? window : {};
export const libre = (f) => (W.requestIdleCallback ? W.requestIdleCallback(f, { timeout: 500 }) : setTimeout(f, 60));
export const noLibre = (t) => (W.cancelIdleCallback ? W.cancelIdleCallback(t) : clearTimeout(t));
/** ¿Sigue puesta la pantalla de carga? (web/montar.py y carga/carga.js) */
export const cargando = () => { const c = document.documentElement.classList; return c.contains('lg-carga-js') && !c.contains('lg-fuera') && !c.contains('sin-pagina'); };

/** Mientras te vas de una página y la otra entra (App.jsx, mueve.js), no se arma nada más: la que dejas no sigue sumando secciones que ya
 *  nadie va a ver, y el celular se dedica a lo que viene. `hasta`, en `performance.now()` */
export const ENTRA = { hasta: 0 };

/** Falso en el primer dibujo, y verdadero un instante después, ya entrada la página: para lo que se arma aunque todavía no se vea */
export function useLuego() {
  const [ya, setYa] = useState(false);
  useEffect(() => {
    let t = 0, r = 0;
    const va = () => { const f = ENTRA.hasta - performance.now(); if (f > 0) r = setTimeout(va, f + 20); else t = libre(() => startTransition(() => setYa(true))); };
    va();
    return () => { clearTimeout(r); noLibre(t); };
  }, []);
  return ya;
}

/**
 * Hace `fn(elemento)` apenas exista: una sección que `PorPartes` todavía no puso (`#/eventos/avisos`). Devuelve cómo soltarlo.
 * Espera hasta 20 s: con 3,6 el enlace a una publicación —al que llevan los avisos de comentarios— dejaba arriba de todo al
 * celular que tardaba más (31/12/2026). Si la persona ya se movió por su cuenta, se suelta: no se la lleva a otro lado
 */
const SE_MUEVE = ['wheel', 'touchmove', 'keydown'];
export function cuandoEste(busca, fn, n = 250) {
  let t = 0, q = n;
  const suelta = () => { clearTimeout(t); for (const k of SE_MUEVE) window.removeEventListener(k, suelta, true); };
  const va = () => { const e = busca(); if (e) { suelta(); fn(e); } else if (q > 0) { q -= 1; t = setTimeout(va, 80); } else suelta(); };
  for (const k of SE_MUEVE) window.addEventListener(k, suelta, { capture: true, passive: true });
  va();
  return suelta;
}

/** `primero`: cuántas de las secciones de adentro salen de entrada. `alPoner`: se llama cuando ya entraron todas (para volver a medir) */
export function PorPartes({ primero = 1, alPoner, children }) {
  const xs = Children.toArray(children), n = xs.length;
  const [van, setVan] = useState(() => (VUELVE.a ? 1e3 : primero));      // volviendo atrás, entera: hay que bajar hasta donde estaba
  const falta = van < n;
  useEffect(() => {
    if (!falta) return undefined;
    let t = 0, o = null;
    let r = 0;
    const sigue = () => {
      const f = ENTRA.hasta - performance.now();
      if (f > 0) { r = setTimeout(sigue, f + 20); return; }
      t = libre(() => { if (ENTRA.hasta > performance.now()) sigue(); else startTransition(() => setVan((v) => v + 1)); });
    };
    if (cargando()) {
      o = new MutationObserver(() => { if (!cargando()) { o.disconnect(); o = null; sigue(); } });
      o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    } else sigue();
    // yéndose (`lg-sale`) ya se ve la página: el que desliza ahí también las quiere
    // (al cambiar de página se vuelve arriba solo, y eso también cuenta como deslizar: ese no)
    const ya = (e) => { if (e.type === 'scroll' && W.scrollY < 8) return; if (!cargando() || document.documentElement.classList.contains('lg-sale')) setVan(1e3); };
    const E = ['scroll', 'wheel', 'touchmove', 'keydown'];
    E.forEach((e) => W.addEventListener(e, ya, { passive: true }));
    return () => { noLibre(t); clearTimeout(r); if (o) o.disconnect(); E.forEach((e) => W.removeEventListener(e, ya)); };
  }, [van, falta]);
  const avisa = useRef(alPoner);
  avisa.current = alPoner;
  useEffect(() => { if (!falta && primero < n && avisa.current) avisa.current(); }, [falta]); // eslint-disable-line react-hooks/exhaustive-deps
  // mientras faltan, un alto de más abajo: con una sola sección puesta, el pie de la página asomaba un instante y se iba
  return falta ? [...xs.slice(0, van), <i key="pp-falta" aria-hidden="true" style={{ display: 'block', height: '100vh' }} />] : xs;
}
