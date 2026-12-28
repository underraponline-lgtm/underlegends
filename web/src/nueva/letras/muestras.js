// Las cuatro letras de la muestra de Premium («Tu AKA, en tu letra»), servidas por nosotros y nunca desde Google (Dlx, 28/12/2026).
// Son libres (licencia SIL Open Font). Se bajan recién al abrir la ventana; un `@font-face` en un shadow root no se registra
import ROCKER from './new-rocker.woff2?url';
import SEDGWICK from './sedgwick-ave-display.woff2?url';
import WET from './rubik-wet-paint.woff2?url';
import MANIA from './metal-mania.woff2?url';

let ya = false;
export function cargarMuestras() {
  if (ya || typeof FontFace === 'undefined' || !document.fonts) return;
  ya = true;
  [['New Rocker', ROCKER], ['Sedgwick Ave Display', SEDGWICK], ['Rubik Wet Paint', WET], ['Metal Mania', MANIA]].forEach(([n, u]) => {
    try { new FontFace(n, "url('" + u + "') format('woff2')", { weight: '400', display: 'swap' }).load().then((f) => document.fonts.add(f), () => { ya = false; }); } catch (e) { ya = false; }
  });
}
