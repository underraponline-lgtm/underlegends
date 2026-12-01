// 🔎 UNA FOTO NO SE ESTIRA MÁS DE 1,5× (01/12/2026, Dlx: «asegúrate que todo esté en máxima calidad, las imágenes… acá no
// lo está»). Tres de cada cuatro caras de Discord miden 256 px (medido sobre 40 de la tabla: 30 de 256, 4 de 1024) y el
// CDN no da más: `size=` es un tope, no un pedido. La cara del perfil se dibuja a 210 px y el cartel de SE BUSCA de la
// Tienda a 366: en una pantalla 2x eso es estirarla 1,64× y 2,86×, y se ve borrosa. Donde el píxel no existe, la foto se
// dibuja más chica adentro de su lugar —el fondo de la caja hace de marco— en vez de inflarla.
//
// Se mide en vivo (un solo ResizeObserver para todas): lo que cuenta es el ancho de verdad por la densidad de esa pantalla,
// que cambia con el zoom de `.app`, el ancho de la ventana y el monitor. En una pantalla 1x o con una foto grande, nada.
export const TOPE_FOTO = 1.5;

let ro = null;
const escala = new WeakMap();

function medir(img) {
  // se fue de la página: se deja de mirar (si no, el observador la retiene)
  if (!img.isConnected) { if (ro) ro.unobserve(img); return; }
  if (!img.naturalWidth) return;
  const s0 = escala.get(img) || 1;
  // el ancho dibujado sin la escala que ya le pusimos (getBoundingClientRect trae el zoom de `.app` y la transformación)
  const r = img.getBoundingClientRect();
  const w = r.width / s0, h = r.height / s0;
  if (!w || !h) return;
  // cuánto se estira cada píxel de la foto («cover»: el lado que más se agranda) en píxeles de esta pantalla
  const estira = Math.max(w / img.naturalWidth, h / img.naturalHeight) * (window.devicePixelRatio || 1);
  const s = Math.min(1, TOPE_FOTO / estira);
  // menos de un 3 % no se nota y sólo movería la cara
  const s1 = s > 0.97 ? 1 : Math.round(s * 1000) / 1000;
  if (s1 === s0) return;
  escala.set(img, s1);
  if (s1 === 1) {
    img.style.removeProperty('transform');
    img.style.removeProperty('border-radius');
    img.removeAttribute('data-tope');
    return;
  }
  img.style.transform = 'scale(' + s1 + ')';
  // `data-tope`: para que una página le ponga su marco (el cartel de SE BUSCA de la Tienda: la foto pegada en el papel)
  img.setAttribute('data-tope', '');
  // redonda si su caja es redonda: la foto achicada queda con la misma forma, y el fondo de la caja alrededor
  const p = img.closest('.cara, .ct-in, [class*="cara"]') || img.parentElement;
  const br = p ? getComputedStyle(p).borderRadius : '';
  if (br && br !== '0px') img.style.borderRadius = br;
}

/** Para el `onLoad` de una foto que se dibuja grande: la vigila y la achica si se estira más de `TOPE_FOTO`. */
export function topeFoto(e) {
  const img = e && (e.currentTarget || e.target || e);
  if (!img || typeof window === 'undefined') return;
  if (!ro && 'ResizeObserver' in window) ro = new ResizeObserver((xs) => xs.forEach((x) => medir(x.target)));
  medir(img);
  if (ro) ro.observe(img);
}
