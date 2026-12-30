// 🧩 LO QUE SE VE, PRIMERO; EL RESTO, DE A UNA SECCIÓN.
//
// Una página larga se armaba entera de una vez: en un celular, segundos sin poder ni deslizar, y la pantalla de carga esperando por
// secciones que están tres pantallas más abajo (30/12/2026). Acá las primeras salen juntas y las demás van entrando solas, de a una, en
// los ratos libres, apenas se va la pantalla de carga. Con el primer toque o deslizada entran todas: nadie llega a un hueco.
import { Children, startTransition, useEffect, useState } from 'react';

const W = typeof window !== 'undefined' ? window : {};
export const libre = (f) => (W.requestIdleCallback ? W.requestIdleCallback(f, { timeout: 500 }) : setTimeout(f, 60));
export const noLibre = (t) => (W.cancelIdleCallback ? W.cancelIdleCallback(t) : clearTimeout(t));
/** ¿Sigue puesta la pantalla de carga? (web/montar.py y carga/carga.js) */
export const cargando = () => { const c = document.documentElement.classList; return c.contains('lg-carga-js') && !c.contains('lg-fuera') && !c.contains('sin-pagina'); };

/** `primero`: cuántas de las secciones de adentro salen de entrada */
export function PorPartes({ primero = 1, children }) {
  const xs = Children.toArray(children), n = xs.length;
  const [van, setVan] = useState(primero);
  const falta = van < n;
  useEffect(() => {
    if (!falta) return undefined;
    let t = 0, o = null;
    const sigue = () => { t = libre(() => startTransition(() => setVan((v) => v + 1))); };
    if (cargando()) {
      o = new MutationObserver(() => { if (!cargando()) { o.disconnect(); o = null; sigue(); } });
      o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    } else sigue();
    // yéndose (`lg-sale`) ya se ve la página: el que desliza ahí también las quiere
    const ya = () => { if (!cargando() || document.documentElement.classList.contains('lg-sale')) setVan(1e3); };
    const E = ['scroll', 'wheel', 'touchmove', 'keydown'];
    E.forEach((e) => W.addEventListener(e, ya, { passive: true }));
    return () => { noLibre(t); if (o) o.disconnect(); E.forEach((e) => W.removeEventListener(e, ya)); };
  }, [van, falta]);
  return xs.slice(0, van);
}
