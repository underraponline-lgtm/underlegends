// ✂️ LA MÁSCARA DE UN EFECTO DE LA TIENDA SOBRE UNA CARTA CON INSIGNIAS (22/12/2026). Los efectos de carta se dibujan sobre
// la forma de la carta: la toman de `--carta` (la misma imagen, estirada a su caja) y ubican sus piezas en porcentajes. Con
// las insignias la imagen es más ancha que la carta, y ahí todo se corría: la banda de País quedaba colgando en el aire, el
// aro del escudo de la Servidor, fuera del escudo. Ahora el efecto va en la caja de la carta y su máscara es la carta sola:
// se recorta acá, una vez por imagen, y sólo para quien tiene estilos Y un efecto puesto.
//
// 🎭 Y CON EL HUECO DE LAS INSIGNIAS, así el efecto no las pinta: el marco dorado de CT5 las cruzaba con una línea y el
// reflejo de C1 les teñía media. De la mitad que asoma se saca la otra media (son simétricas sobre su línea, `ANCHA[3]`).
// ⚠️ La misma cuenta está en Python para el VS y las piezas: `cuerpo_sin_insignias()` de bot/ancha.py
import { ANCHA, claseDe, esAncha, vigilar } from './ancha.js';

const hechas = new Map();
// 🔴 con su propia dirección: la imagen ya se cargó sin CORS y el navegador reusaría esa copia (la misma trampa que
// `carta()` de historia.js)
const pedir = (src) => fetch(src + (src.indexOf('?') < 0 ? '?' : '&') + 'lienzo=1', { mode: 'cors' }).then((r) => (r.ok ? r.blob() : Promise.reject(r.status)));

/** Cuánto mide media insignia en cada fila de la imagen (0: no hay), desde la línea de sus centros */
function medias(im, a, eje) {
  const w = Math.round(im.width * (a.iz || a.de)), de = a.iz ? 0 : im.width - w;
  const c = document.createElement('canvas');
  c.width = w; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, -de, 0);
  const d = g.getImageData(0, 0, w, im.height).data, m = new Array(im.height).fill(0);
  for (let y = 0; y < im.height; y++) {
    for (let i = 0; i < w; i++) {
      const x = a.iz ? i : w - 1 - i;
      if (d[(y * w + x) * 4 + 3] > 200) { m[y] = Math.abs(eje - de - x); break; }
    }
  }
  // las puntas no llegan a asomar (en la Competitiva la línea va más adentro): se cierran en 45°
  for (let y = 1; y < m.length; y++) m[y] = Math.max(m[y], m[y - 1] - 1);
  for (let y = m.length - 2; y >= 0; y--) m[y] = Math.max(m[y], m[y + 1] - 1);
  return m;
}

function cuerpo(src) {
  if (hechas.has(src)) return hechas.get(src);
  const p = pedir(src).then((b) => createImageBitmap(b)).then((im) => {
    const a = esAncha(claseDe(src), im.width, im.height);
    if (!a) return '';
    const c = document.createElement('canvas');
    c.width = Math.round(im.width * (1 - a.iz - a.de)); c.height = im.height;
    const g = c.getContext('2d'), x0 = Math.round(im.width * a.iz);
    g.drawImage(im, -x0, 0);
    const eje = ANCHA[claseDe(src)][3] * im.width;
    medias(im, a, eje).forEach((m, y) => { if (m > 0) g.clearRect(eje - x0 - m - 1, y, 2 * m + 2, 1); });
    return new Promise((ok) => c.toBlob((b) => ok(b ? URL.createObjectURL(b) : ''), 'image/png'));
  }).catch(() => { hechas.delete(src); return ''; });
  hechas.set(src, p);
  return p;
}

/** Le pone al efecto de la carta `im` (la capa que la envuelve o la de al lado, `ConEfecto`) su máscara recortada. Espera. */
export function mascara(im) {
  const capa = im.closest('.ta-raiz') || (im.parentElement && im.parentElement.querySelector(':scope > .ta-raiz'));
  if (!capa || !capa.style.getPropertyValue('--carta')) return Promise.resolve();
  const src = im.src;
  return cuerpo(src).then((u) => { if (u && im.src === src && capa.isConnected) capa.style.setProperty('--carta', "url('" + u + "')"); });
}

/** Las cartas con insignias, del tamaño de las demás en toda la página (ancha.js), y las máscaras de sus efectos */
export const cartasParejas = (raiz) => vigilar(raiz, mascara);
