// 🪟 UNA SOLA VENTANA SOLA POR DÍA en el Lobby (decidido): la primera que pregunta se la lleva. La usan `paginas/lobby.jsx` y
// el camino de los nuevos (`camino.jsx`). Aparte, para que la cáscara no arrastre la pista entera sólo por preguntar
//
// 🪟 LO QUE CERRASTE NO VUELVE (31/12/2026, Dlx: «si le di X a un pop up, que ese mismo no aparezca cuando abra sesión en el mismo
// dispositivo o en otro»). Cada ventana tiene su nombre (`promo:<id>`, `premium`…) y cerrarla lo anota en `lg:cerradas`, que sigue a tu
// cuenta (`REGLAS` de ../sync_cuenta.js). Y ninguna salta hasta saber qué cerraste en los otros: `useCuentaLeida()`.
import { useEffect, useState } from 'react';
import { enSemanaNueva, tuto } from '../primera.js';
import { cuentaLeida, elegi } from '../sync_cuenta.js';

const hoyET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
/** ¿Le toca saltar sola a una ventana hoy? Una por día y por navegador: la primera que pregunta se la lleva */
export function unaPorDia(que) {
  try {
    const hoy = hoyET();
    const g = JSON.parse(localStorage.getItem('lg:lobby-sola') || 'null');
    if (g && g.dia === hoy) return g.que === que && !g.cerrada;
    localStorage.setItem('lg:lobby-sola', JSON.stringify({ dia: hoy, que }));
    return true;
  } catch (e) { return false; }
}
const CERRADAS = 'lg:cerradas';
const leeCerradas = () => { try { const x = JSON.parse(localStorage.getItem(CERRADAS) || 'null'); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; } };
/** ¿Ya la cerraste, acá o en otro dispositivo? */
export const cerrada = (id) => !!leeCerradas()[id];
/** Cerrarla para siempre. Se acuerda de las últimas 120 */
export function cierra(id) {
  try {
    const x = Object.assign(leeCerradas(), { [id]: Date.now() }), ks = Object.keys(x).sort((a, b) => x[b] - x[a]);
    localStorage.setItem(CERRADAS, JSON.stringify(Object.fromEntries(ks.slice(0, 120).map((k) => [k, x[k]]))));
  } catch (e) { /* se cierra igual */ }
  elegi();
}
/** ¿Se puede decidir qué salta? Cuando llegó lo de la cuenta, o a los 5 segundos si no llega */
export function useCuentaLeida() {
  const [si, setSi] = useState(cuentaLeida);
  useEffect(() => {
    if (si) return undefined;
    const t0 = Date.now(), t = setInterval(() => { if (cuentaLeida() || Date.now() - t0 > 5000) setSi(true); }, 250);
    return () => clearInterval(t);
  }, [si]);
  return si;
}
export function cerrarLaDeHoy() {
  try {
    const g = JSON.parse(localStorage.getItem('lg:lobby-sola') || 'null');
    if (g) localStorage.setItem('lg:lobby-sola', JSON.stringify(Object.assign(g, { cerrada: 1 })));
  } catch (e) { /* se cierra igual */ }
  elegi();
}
/** ¿Hay que pedir el camino de los nuevos? Lo mismo que `quierePista()` de nuevos.jsx, para quien tiene cuenta */
export const quiereCamino = () => enSemanaNueva() || (tuto() || {}).pista === 'si';
