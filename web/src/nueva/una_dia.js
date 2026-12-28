// 🪟 UNA SOLA VENTANA SOLA POR DÍA en el Lobby (decidido): la primera que pregunta se la lleva. La usan `paginas/lobby.jsx` y
// el camino de los nuevos (`camino.jsx`). Aparte, para que la cáscara no arrastre la pista entera sólo por preguntar
import { enSemanaNueva, tuto } from '../primera.js';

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
export function cerrarLaDeHoy() {
  try {
    const g = JSON.parse(localStorage.getItem('lg:lobby-sola') || 'null');
    if (g) localStorage.setItem('lg:lobby-sola', JSON.stringify(Object.assign(g, { cerrada: 1 })));
  } catch (e) { /* se cierra igual */ }
}
/** ¿Hay que pedir el camino de los nuevos? Lo mismo que `quierePista()` de nuevos.jsx, para quien tiene cuenta */
export const quiereCamino = () => enSemanaNueva() || (tuto() || {}).pista === 'si';
