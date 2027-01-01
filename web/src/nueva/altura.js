// ↩️ VOLVER ATRÁS DEJA DONDE ESTABAS (31/12/2026).
//
// Bajas en el Ranking hasta el puesto 40, abres ese perfil, vuelves, y la página empezaba arriba de todo: había que buscarlo de nuevo.
// El navegador lo intenta solo, pero mueve la página ANTES de que la otra esté puesta, y después App.jsx la mandaba arriba.
//
// Cada lugar del historial lleva un número (`lgS`, en `history.state`): si al llegar ya lo tiene, es que se volvió, y se busca a qué
// altura había quedado. Si no lo tiene es una página nueva, que abre arriba como siempre. Vive en la memoria: al recargar se empieza de cero.
import { useState } from 'react';

const W = typeof window !== 'undefined' ? window : {};
const Y = new Map(), GUARDA = new Map();
let n = 0, aca = '', y = 0;

/** Adónde hay que volver, mientras la página se arma: `null` si se llegó a una nueva. Lo mira `PorPartes` para ponerla entera de una vez */
export const VUELVE = { a: null };

const marca = () => { try { return (history.state && history.state.lgS) || ''; } catch (e) { return ''; } };
function marcar() {
  aca = Date.now().toString(36) + '-' + (n += 1);
  try { history.replaceState(Object.assign({}, history.state, { lgS: aca }), ''); } catch (e) { /* sin historial: abre arriba */ }
}
const modo = (m) => { try { history.scrollRestoration = m; } catch (e) { /* queda el del navegador */ } };

let corta = null;
if (W.addEventListener) {
  if (marca()) aca = marca(); else marcar();
  W.addEventListener('scroll', () => { y = W.scrollY; }, { passive: true });
  W.addEventListener('lg:dir', () => {
    const m = marca();
    if (m && m === aca) return;            // se cerró una ventana: la página es la misma
    if (corta) corta();
    Y.set(aca, y);
    modo('manual');                        // si no, el navegador mueve la página que todavía está a la vista
    if (m) { aca = m; VUELVE.a = Y.get(m) || 0; } else { marcar(); VUELVE.a = null; }
  });
  W.addEventListener('pagehide', () => modo('auto'));      // al recargar, como siempre
}

/** Con la página de antes ya puesta: la deja donde estaba. Lo que todavía falta por llegar la estira, así que insiste un momento; si la
 *  persona toca o desliza, manda ella. Falso si no se está volviendo */
export function volverAlLugar() {
  const a = VUELVE.a;
  if (a === null) return false;
  const html = document.documentElement;
  const va = () => { const d = Math.min(a, html.scrollHeight - W.innerHeight); if (Math.abs(W.scrollY - d) > 1) W.scrollTo({ top: d, behavior: 'instant' }); };
  if (corta) corta();
  va();
  const E = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const T = [60, 200, 500, 1000, 1700].map((t) => setTimeout(va, t)), r = requestAnimationFrame(va);
  const o = typeof ResizeObserver === 'function' ? new ResizeObserver(va) : null;
  corta = () => { corta = null; VUELVE.a = null; T.forEach(clearTimeout); clearTimeout(f); cancelAnimationFrame(r); if (o) o.disconnect(); E.forEach((e) => W.removeEventListener(e, corto)); };
  const corto = () => { if (corta) corta(); }, f = setTimeout(corto, 2200);
  if (o) o.observe(document.body);
  E.forEach((e) => W.addEventListener(e, corto, { passive: true }));
  return true;
}

/** Como `useState`, para lo que cambia el alto de una página («Ver más»): si se vuelve atrás, sigue como estaba */
export function useAlVolver(clave, inicial) {
  const [v, setV] = useState(() => { const k = aca + '|' + clave; return VUELVE.a !== null && GUARDA.has(k) ? GUARDA.get(k) : inicial; });
  return [v, (x) => setV((antes) => { const z = typeof x === 'function' ? x(antes) : x; GUARDA.set(aca + '|' + clave, z); return z; })];
}
