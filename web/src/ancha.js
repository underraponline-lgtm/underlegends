// 🎭 LA CARTA CON ESTILOS DE JUEGO, DEL MISMO TAMAÑO QUE LAS DEMÁS (22/12/2026). Las insignias salen por un costado, así que
// la imagen de quien tiene estilos es más ANCHA que la de quien no. Donde una carta se ajusta por ancho (una grilla, un VS)
// eso la achicaba entera: hasta un 9 % más chica que la de al lado, y corrida. Acá se compara el CUERPO de la carta y no la
// caja de la imagen: la imagen ancha guarda el lugar EXACTO de una carta sin estilos y se pinta más grande, con las
// insignias saliendo de esa caja. La carta sin estilos no se toca: para ella esto no hace nada.
//
// Va en un solo lugar y no en cada página: `vigilar()` escucha las imágenes que terminan de cargar adentro de `raiz` (el
// `load` no sube, pero sí se atrapa bajando) y arregla las que son anchas. Así vale igual para `<Carta>`, para una <img>
// suelta y para el arte de la Tienda, que llega como texto.
//
// ⚠️ LO LEE TAMBIÉN PYTHON (bot/ancha.py), que lo mete en las imágenes que se arman con cartas: el VS de bot/kit.py, La
// noche, las piezas de redes y el ranking. Por eso no importa nada y usa `export` sólo adelante de una declaración.

/** `[proporción sin estilos, lo que se agrega a la izquierda, a la derecha, la línea de los centros de las insignias]`, las
 *  tres últimas en fracción de la imagen CON estilos: de `SALE` y `CARTAS` (comun/estilos_juego.py) y, la Competitiva y la
 *  de País, medido en su PNG */
export const ANCHA = { temporada: [900 / 1314, 0, 30 / 330, 299.6 / 330], competitivo: [957 / 1479, 17 / 336, 0, 31.5 / 336], servidor: [1200 / 1839, 27 / 327, 0, 31.5 / 327], pais: [924 / 1230, 0, 27 / 335, 302.5 / 335], crewiz: [900 / 1314, 30 / 330, 0, 30.4 / 330] };

// 🃏 LA DE LA CREW (27/12/2026) es la Temporada de quien la eligió, con el mismo cuerpo. A la derecha sus estilos salen igual que
// en la Temporada, así que es de esa clase; a la izquierda es `crewiz`, y se sabe por la `i` del final de su versión
// (`crew.webp?v=1a2b3c4d5ei`, bot/cartas_crew.py)
const CREW = /\/crew(?:-m)?(?:\.chica)?\.webp(?:\?v=[0-9a-f]*(i?))?/;
/** ¿Es la imagen de una tarjeta de crew? Trae su propio marco: ni el del Pase ni un efecto de la Tienda le van encima */
export const esDeCrew = (src) => CREW.test(String(src || '').slice(0, 400));
// (la foto con su marco, `-m`, NO: es más ancha por el marco, tenga insignias o no)
const CLASE = /\/(temporada|competitivo|servidor|pais|sv-[a-z0-9]+)(?:\.chica)?\.(?:webp|png)|;cual=([a-z]+);/;
/** Qué carta es una imagen por su dirección, o '' (una de liga). `;cual=servidor;` es la forma de decirlo en un `data:` */
export function claseDe(src) {
  const s = String(src || '').slice(0, 400), w = CREW.exec(s);
  if (w) return w[1] ? 'crewiz' : 'temporada';
  const m = CLASE.exec(s);
  return !m ? '' : m[2] || (m[1].slice(0, 3) === 'sv-' ? 'servidor' : m[1]);
}

/** `{prop, iz, de}` si una imagen de `w`×`h` es una carta con insignias, o `null` si es una carta como las demás */
export function esAncha(cual, w, h) {
  const a = ANCHA[cual];
  return a && w > 0 && h > 0 && w / h > a[0] * 1.02 ? { prop: a[0], iz: a[1], de: a[2] } : null;
}

// la forma (ancho / alto) de la caja con la que se hizo la cuenta de cada imagen
const FORMA = new WeakMap();
const PUESTO = ['object-fit', 'aspect-ratio', 'scale', 'translate', '--an-s'];
function soltar(im) {
  if (!im.hasAttribute('data-ancha')) return;
  PUESTO.forEach((p) => im.style.removeProperty(p));
  im.removeAttribute('data-ancha');
}

/** Pone una imagen ancha en el lugar de una carta sin estilos. `true` si la tocó */
export function arreglar(im) {
  const a = esAncha(claseDe(im.currentSrc || im.src), im.naturalWidth, im.naturalHeight);
  soltar(im);
  if (!a) return false;
  const W = im.ownerDocument.defaultView, fit = W.getComputedStyle(im).objectFit;
  const cubre = fit === 'cover';
  im.setAttribute('data-ancha', '1');
  // la caja: la de una carta sin estilos (con el ancho o el alto automático, sale de esta proporción)
  im.style.setProperty('aspect-ratio', String(a.prop));
  im.style.setProperty('object-fit', 'contain');
  const cs = W.getComputedStyle(im);
  // sin lugar todavía (una pestaña cerrada): la caja más común, justa para una carta
  const w = im.offsetWidth || 300, h = im.offsetHeight || w / a.prop;
  FORMA.set(im, w / h);
  const ancha = im.naturalWidth / im.naturalHeight;
  // en una caja de otra forma que RECORTA la carta, no hay cómo igualar sin destapar lo recortado: queda como estaba
  if (cubre && Math.abs(w / h / a.prop - 1) > 0.04) { soltar(im); return false; }
  const num = (s, d) => { const x = parseFloat(s); return isNaN(x) ? d : x; };
  const lugar = (s, libre) => (/%/.test(s) ? num(s, 50) / 100 * libre : num(s, 0));
  const op = String(cs.objectPosition || '50% 50%').split(' ');
  // dónde queda el cuerpo de una carta sin estilos en esta caja, y dónde quedó el de esta
  const hn = cubre ? Math.max(h, w / a.prop) : Math.min(h, w / a.prop), wn = hn * a.prop;
  const ha = Math.min(h, w / ancha), wa = ha * ancha;
  const s = hn / ha;
  const xn = lugar(op[0], w - wn), yn = lugar(op[1] || '50%', h - hn);
  const xa = lugar(op[0], w - wa) + a.iz * wa, ya = lugar(op[1] || '50%', h - ha);
  // se escala alrededor del origen que la imagen ya tenía, y se corre lo que falta. `transform` va aparte (la que gira en
  // un abanico, la que se centra con translate(-50%, -50%)): se corre en su mismo ángulo y sin agrandarle el corrimiento
  const og = String(cs.transformOrigin || '').split(' ');
  const ox = num(og[0], w / 2), oy = num(og[1], h / 2);
  const tx = xn - ox - s * (xa - ox), ty = yn - oy - s * (ya - oy);
  let m = [1, 0, 0, 1, 0, 0];
  const mt = /^matrix\(([^)]+)\)/.exec(cs.transform || '');
  if (mt) m = mt[1].split(',').map(Number);
  const dx = m[0] * tx + m[2] * ty + m[4] * (1 - s), dy = m[1] * tx + m[3] * ty + m[5] * (1 - s);
  const pc = (x, t) => (x / t * 100).toFixed(3) + '%';
  im.style.setProperty('scale', s.toFixed(5));
  im.style.setProperty('--an-s', s.toFixed(5));   // para la animación que la da vuelta (`an-voltea`, vivo.css)
  im.style.setProperty('translate', pc(dx, w) + ' ' + pc(dy, h));
  return true;
}

/** Arregla las cartas anchas que carguen adentro de `raiz`. `alArreglar(img)`: algo más para hacer con cada una */
export function vigilar(raiz, alArreglar) {
  // ⚠️ la cuenta es para la FORMA de la caja, y ésa puede cambiar después: el arte de la Tienda y el brillo del marco llenan
  // la caja de la imagen de abajo, y si cargan antes que ella la miden todavía sin arreglar (salían dos cartas, una más
  // chica que la otra). También al girar el celular o al abrir una pestaña que estaba escondida
  const W = (raiz.ownerDocument || raiz).defaultView;
  const ojo = W && W.ResizeObserver ? new W.ResizeObserver((es) => es.forEach(({ target: im }) => {
    const w = im.offsetWidth, h = im.offsetHeight;
    if (h && Math.abs(w / h / (FORMA.get(im) || 1) - 1) > 0.004) arreglar(im);
  })) : null;
  raiz.addEventListener('load', (e) => {
    const im = e.target;
    if (!im || im.tagName !== 'IMG') return;
    if (!arreglar(im)) { if (ojo) ojo.unobserve(im); return; }
    if (ojo) ojo.observe(im);
    if (alArreglar) alArreglar(im);
  }, true);
}

/** Dónde pintar en un lienzo una carta de `iw`×`ih` para que su CUERPO ocupe `w`×`h` desde (`x`, `y`): `[x, y, w, h]` */
export function enLienzo(cual, iw, ih, x, y, w, h) {
  const a = esAncha(cual, iw, ih);
  if (!a) return [x, y, w, h];
  const wa = w / (1 - a.iz - a.de);
  return [x - a.iz * wa, y, wa, h];
}
/** La proporción (ancho / alto) del cuerpo de la carta de una imagen */
export function proporcion(cual, iw, ih) { const a = esAncha(cual, iw, ih); return a ? a.prop : iw / ih; }
