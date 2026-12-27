// 🃏 LA TARJETA DE CREW, DISEÑADA POR SU LÍDER (26/12/2026). Dlx: «que tengan completamente personalización sobre la
// tarjeta suya… que puedan modificar dónde van las estadísticas, en qué lado van las cosas, qué colores, qué texturas… y
// poco a poco vamos a añadir efectos… la única manera para que se haga eso es a través de los méritos, o de los rangos y
// de cómo trabaja una crew unida». Acá está la FUNCIÓN: qué se puede poner, dónde, qué se gana y cómo se valida. Cómo se ve
// en la página es del remake; el dibujo de web/src/crewcarta.jsx es neutro, para poder probarla.
//
// 🧩 27/12/2026, Dlx: «que dan más opciones, más variedad… que combinen con la estética de los clubs… que los líderes puedan
// seleccionar y mover las cosas, o intercambiar lugares». Las escenas, la letra condensada, las placas de papel y de cinta y
// el logo en círculo son el idioma de la página de Crews del remake; `soltar()`, `empujar()` e `intercambiar()`, el mover.
//
// CÓMO ES: la tarjeta es una cuadrícula de 12 columnas por 16 filas y cada pieza —el logo, el nombre, la sigla, la frase,
// las cifras, la gente, el tier y el puesto— va donde el Líder la ponga, en el tamaño que elija. Dos reglas de forma, y nada
// más: ninguna pieza encima de otra y ninguna cortada por la silueta. El logo y el nombre van siempre: sin ellos no se
// sabe de quién es.
//
// 🏆 QUÉ SE GANA (`ABRE`), con dos cosas que ya se miden y que se explican en una frase:
//   · el TIER de hoy (`t`): la tarjeta se ve desde Diamante, y lo de Maestro y Leyenda se apaga si la crew baja
//   · las SEMANAS UNIDAS (`u`): las semanas en que abrió el cofre, o sea en que compitió la mitad de la crew o más. No se
//     pierden nunca. Es la medida de «cómo trabaja unida»: no se compra ni la sube una sola persona. Medido el 26/12/2026,
//     en cuatro semanas la que más lleva tiene 4
// Un efecto o una textura nueva es UN RENGLÓN acá (y su dibujo). Nada de esto cuesta ni da Puntos de Tienda.
//
// ⚠️ Es puro: sin red, sin base y sin página. Lo importan el objeto (bot/crews.js), que es quien decide, y la página.
import { TEXTURAS, NOMBRE_TEXTURA, contraste, luz } from './escudo_piezas.js';

export const COLS = 12, FILAS = 16, ANCHO = 300, ALTO = 420;
/** Desde qué tier se ve la tarjeta (Diamante): el mismo `TARJETA` de bot/crews_tiers.py. */
export const TIER_CARTA = 4;
/** Cada cuánto se puede cambiar una tarjeta ya aprobada: como el nombre. Un pedido de arreglo no lo gasta. */
export const CAMBIO_MS = 30 * 86400000;
export const FRASE_MAX = 60;
export const CIFRAS_MAX = 6;

// ── las siluetas: polígonos en 300 × 420, para poder medir si una pieza se corta ──
export const SILUETAS = {
  recta: [[0, 0], [300, 0], [300, 420], [0, 420]],
  biselada: [[28, 0], [272, 0], [300, 28], [300, 392], [272, 420], [28, 420], [0, 392], [0, 28]],
  pico: [[0, 0], [300, 0], [300, 376], [150, 420], [0, 376]],
  estandarte: [[0, 0], [300, 0], [300, 420], [150, 378], [0, 420]],
  corona: [[0, 26], [75, 0], [150, 26], [225, 0], [300, 26], [300, 420], [0, 420]],
  escudo: [[0, 26], [150, 0], [300, 26], [300, 318], [262, 364], [206, 398], [150, 420], [94, 398], [38, 364], [0, 318]],
  rota: [[0, 0], [214, 0], [228, 20], [300, 20], [300, 420], [86, 420], [72, 400], [0, 400]],
  rasgada: rasgado(4).concat(rasgado(416).reverse()),
  diagonal: [[0, 26], [300, 0], [300, 394], [0, 420]],
  arco: Array.from({ length: 13 }, (_, i) => [150 - 150 * Math.cos((i * Math.PI) / 12), 70 - 70 * Math.sin((i * Math.PI) / 12)].map(Math.round)).concat([[300, 420], [0, 420]]),
  muesca: [[22, 0], [278, 0], [278, 22], [300, 22], [300, 398], [278, 398], [278, 420], [22, 420], [22, 398], [0, 398], [0, 22], [22, 22]],
  entrada: [[0, 0], [300, 0]].concat(media(300, 286, -1), [[300, 420], [0, 420]], media(0, 286, 1)),
  punta: [[0, 44], [150, 0], [300, 44], [300, 420], [0, 420]],
};
/** El borde de un papel roto, de lado a lado, alrededor de la altura `y`: siempre el mismo, y adentro del aire del marco. */
function rasgado(y) { return Array.from({ length: 31 }, (_, i) => [i * 10, y + (((i * 7919) % 13) - 6) * 0.62]); }
/** El mordisco de una entrada, en un costado. */
function media(x, y, hacia) { return Array.from({ length: 9 }, (_, i) => [x + hacia * 17 * Math.sin((i * Math.PI) / 8), y - hacia * -17 * Math.cos((i * Math.PI) / 8)].map(Math.round)); }
export const NOMBRE_SILUETA = { recta: 'Recta', biselada: 'Biselada', pico: 'Pico', estandarte: 'Estandarte', corona: 'Corona', escudo: 'Escudo', rota: 'Rota',
  rasgada: 'Papel rasgado', diagonal: 'Diagonal', arco: 'Arco', muesca: 'Muescas', entrada: 'Entrada', punta: 'Punta arriba' };

// ── las piezas: cuánto ocupa cada una en cada tamaño (columnas × filas) ──
export const PIEZAS = {
  logo: { c: [3, 3], m: [5, 5], g: [8, 7], x: [12, 9], fondo: [12, 16] },
  nombre: { c: [6, 1], m: [8, 2], g: [12, 2], x: [12, 3] },
  sigla: { c: [3, 1], m: [4, 2], g: [8, 4] },
  frase: { c: [6, 2], m: [8, 2], g: [12, 2] },
  gente: { c: [6, 2], m: [12, 2], g: [12, 4] },
  tier: { c: [3, 2], m: [4, 2], g: [6, 2] },
  puesto: { c: [3, 2], m: [4, 3], g: [6, 4] },
  figura: { c: [6, 2], m: [6, 3], g: [12, 3] },
  lider: { c: [6, 2], m: [6, 3], g: [12, 3] },
  banderas: { c: [4, 1], m: [6, 1], g: [12, 2] },
  racha: { c: [4, 1], m: [6, 1], g: [12, 2] },
  fundada: { c: [4, 1], m: [6, 1] },
  cifras: null, // su tamaño sale de cuántas son y de su forma: `tamano()`
};
export const NOMBRE_PIEZA = { logo: 'El logo', nombre: 'El nombre', sigla: 'La sigla', frase: 'La frase', gente: 'La gente', tier: 'El tier', puesto: 'El puesto', cifras: 'Las cifras',
  figura: 'La figura', lider: 'El Líder', banderas: 'Los países', racha: 'Las semanas unidas', fundada: 'Desde cuándo' };
export const OBLIGATORIAS = ['logo', 'nombre'];
export const LADOS = ['izq', 'centro', 'der'];
/** Cómo va puesta cada pieza: la letra suelta o sobre una placa. El logo tiene las suyas. La letra de una placa la pone
 *  `sobre()`, así se lee siempre. */
export const PIELES = { suelta: 'Suelta', papel: 'Papel', bloque: 'Bloque', cinta: 'Cinta', linea: 'Subrayada', caja: 'Caja' };
export const PIELES_LOGO = { suelta: 'Suelto', redondo: 'Círculo negro', blanco: 'Círculo blanco', pegatina: 'Pegatina', bloque: 'Sobre un bloque' };
export const pielesDe = (que) => (que === 'logo' ? PIELES_LOGO : que === 'tier' ? { suelta: 'Suelta' } : PIELES);
/** De qué color va: el de la letra o el del acento, que son los dos que se miran contra el fondo. */
export const TINTAS = { texto: 'Letra', acento: 'Acento' };
export const GIROS = [-4, -2, 0, 2, 4];
/** Blanco o negro, el que mejor se lee sobre una placa de ese color. */
export const sobre = (hex) => (contraste(hex, '030304') >= contraste(hex, 'f6f6f6') ? '030304' : 'f6f6f6');

// ── las cifras: de dónde sale cada una lo dice `cifrasCrew()` de web/src/crewcarta.js; sin dato, no se dibuja ──
export const CIFRAS = {
  puesto: ['Puesto', 'Su lugar en el ranking de crews'], puntos: ['Puntos', 'Los puntos de la temporada'], semana: ['Semana', 'Los puntos de esta semana'],
  gente: ['Gente', 'Cuántos son'], activos: ['Activos', 'Cuántos compitieron esta semana'], unidas: ['Unidas', 'Semanas en que compitió la mitad de la crew o más'],
  eventos: ['Eventos', 'Los eventos de toda su gente en la temporada'], podios: ['Podios', 'Los podios de toda su gente en la temporada'],
  duelos: ['Duelos', 'Los duelos ganados por toda su gente en la temporada'], letra: ['Nivel', 'La letra del medio de la crew'],
  paises: ['Países', 'De cuántos países es su gente'], dias: ['Días', 'Hace cuántos días se fundó'],
  oros: ['Ganados', 'Los eventos que ganó su gente en la temporada'], promedio: ['Cada uno', 'Los puntos de la temporada, repartidos entre todos'],
  porduelos: ['De duelos', 'Cuántos de sus duelos ganaron, en porcentaje'], mejor: ['Tope', 'La letra más alta de la crew'],
};
export const FORMAS_CIFRAS = ['fila', 'columna', 'grilla'];

// ── lo que se elige de una lista ──
export const FONDOS = { liso: 'Liso', degradado: 'Degradado', partido: 'Partido', diagonal: 'Diagonal', franja: 'Franja', rayos: 'Rayos', foco: 'Foco de luz', horizonte: 'Horizonte',
  corte: 'Dos bloques', rasgado: 'Papel roto', disco: 'Disco', aspa: 'Aspa', cuadros: 'Cuadros', escalera: 'Escalera', ondas: 'Ondas', brochazo: 'Brochazo' };
/** Las escenas: las mismas portadas que la página de Crews. `[nombre, hacia dónde se corre la foto (0 a 1), su parte más clara]`;
 *  lo claro se midió en cada imagen, y con eso se sabe si la letra se lee. La foto la trae la página (`foto(cual)`). */
export const ESCENAS = {
  ninguna: ['Sin escena', 0.5, ''], mercado: ['Mercado', 0.5, 'f3984a'], plaza: ['Plaza', 0.3, '4bcace'], lluvia: ['Lluvia', 0.5, 'db7add'], estudio: ['Estudio', 0.3, 'f8d8a1'],
  libreta: ['Libreta', 0.62, 'f340a8'], luna: ['Luna', 0.62, 'a9bed3'], metro: ['Metro', 0.5, 'f12de5'], microfono: ['Micrófono', 0.5, '4a77cc'],
};
const NOMBRE_ESCENA = Object.fromEntries(Object.entries(ESCENAS).map(([k, v]) => [k, v[0]]));
/** Cuánto tapa el color de la tarjeta a la escena, de 1 a 3: `VELOS` detrás de la letra (con eso se mide si se lee) y
 *  `ASOMA` en el resto. La sombra va sólo donde hay letra: si tapara todo, la foto no se vería. */
export const VELOS = [0, 0.68, 0.78, 0.86];
export const ASOMA = [0, 0.25, 0.42, 0.62];
export const TEXTURAS_CARTA = Object.assign({ ninguna: 'Sin textura' }, NOMBRE_TEXTURA);
export const MARCOS = { ninguno: 'Sin marco', fino: 'Fino', grueso: 'Grueso', doble: 'Doble', esquinas: 'Esquinas', remaches: 'Remaches', metal: 'Metal', escamas: 'Escamas de dragón', fuego: 'Fuego',
  interior: 'Línea adentro', punteado: 'Punteado', barras: 'Arriba y abajo', lado: 'De un lado', cinta: 'Cinta en las esquinas', neon: 'Neón' };
export const LETRAS = { condensada: 'Condensada', gruesa: 'Gruesa', ancha: 'Ancha', sombra: 'Con sombra', doble: 'Doble', angosta: 'Angosta', inclinada: 'Inclinada', contorno: 'Contorno', sello: 'Sello' };
export const EFECTOS = { ninguno: 'Sin efecto', brillo: 'Brillo que cruza', pulso: 'Pulso del logo', chispas: 'Chispas', humo: 'Humo', llamas: 'Llamas', aura: 'Aura', dragon: 'Aliento de dragón',
  lluvia: 'Lluvia', parpadeo: 'Neón que parpadea', ondas: 'Ondas de sonido', confeti: 'Confeti' };

/** 🏆 CON QUÉ SE ABRE CADA COSA. Lo que no está, es de todas las que tienen tarjeta. `t`: el tier de hoy; `u`: semanas unidas. */
export const ABRE = {
  silueta: { corona: { u: 3 }, escudo: { u: 5 }, rota: { t: 5 }, arco: { u: 2 }, punta: { u: 4 } },
  fondo: { rayos: { u: 2 }, foco: { u: 4 }, horizonte: { u: 6 }, ondas: { u: 3 }, brochazo: { u: 5 } },
  escena: { metro: { u: 3 }, microfono: { u: 5 } },
  textura: { zigzag: { u: 2 }, salpicado: { u: 3 }, cadena: { u: 5 }, escamas: { u: 8 } },
  marco: { esquinas: { u: 2 }, remaches: { u: 4 }, metal: { t: 5 }, escamas: { u: 8 }, fuego: { t: 6 }, cinta: { u: 3 }, neon: { u: 6 } },
  letra: { contorno: { u: 2 }, sello: { u: 4 }, doble: { u: 3 } },
  efecto: { brillo: { u: 2 }, pulso: { u: 4 }, chispas: { u: 6 }, humo: { u: 8 }, llamas: { u: 12 }, aura: { t: 5 }, dragon: { t: 6 }, lluvia: { u: 3 }, parpadeo: { u: 5 }, ondas: { u: 7 }, confeti: { u: 10 } },
};
const LISTAS = { silueta: SILUETAS, fondo: FONDOS, escena: ESCENAS, textura: TEXTURAS_CARTA, marco: MARCOS, letra: LETRAS, efecto: EFECTOS };
const NOMBRES = { silueta: NOMBRE_SILUETA, fondo: FONDOS, escena: NOMBRE_ESCENA, textura: TEXTURAS_CARTA, marco: MARCOS, letra: LETRAS, efecto: EFECTOS };
// lo de cada lista que va cuando lo elegido no está abierto
const BASE = { silueta: 'recta', fondo: 'liso', escena: 'ninguna', textura: 'ninguna', marco: 'fino', letra: 'gruesa', efecto: 'ninguno' };
export const QUE_LISTAS = Object.keys(LISTAS);

const tiene = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const num = (x) => Number(x) || 0;
/** Los méritos de una crew, siempre con todo: `t` el tier de hoy, `tm` el mejor al que llegó, `u` sus semanas unidas. */
export const meritos = (m) => ({ t: num(m && m.t), tm: Math.max(num(m && m.tm), num(m && m.t)), u: num(m && m.u) });
/** ¿Está abierto? */
export function abierto(lista, cual, m) {
  const pide = (ABRE[lista] || {})[cual];
  const x = meritos(m);
  return !pide || (x.t >= (pide.t || 0) && x.u >= (pide.u || 0));
}
/** Lo que falta, en palabras: «2 semanas unidas más» o «llegar a Maestro». `''` si ya está. `tiers`: sus nombres. */
export function leFalta(lista, cual, m, tiers = ['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Maestro', 'Leyenda']) {
  const pide = (ABRE[lista] || {})[cual];
  if (!pide || abierto(lista, cual, m)) return '';
  const x = meritos(m), falta = [];
  if (x.t < (pide.t || 0)) falta.push('llegar a ' + (tiers[pide.t] || 'más'));
  const u = (pide.u || 0) - x.u;
  if (u > 0) falta.push(u + (u === 1 ? ' semana unida más' : ' semanas unidas más'));
  return falta.join(' y ');
}
/** El catálogo como lo pide un editor: cada opción con su nombre, si está abierta y qué le falta. */
export const opciones = (lista, m, tiers) => Object.keys(LISTAS[lista]).map((k) => ({ k, nombre: NOMBRES[lista][k], abierta: abierto(lista, k, m), falta: leFalta(lista, k, m, tiers) }));
/** Lo próximo que se abre sumando semanas unidas: `{faltan, abre: [[lista, cual]]}`, o `null` si ya está todo. */
export function proximo(m) {
  const x = meritos(m);
  let mejor = 0;
  for (const g of Object.values(ABRE)) for (const p of Object.values(g)) if ((p.u || 0) > x.u && !(p.t > x.t) && (!mejor || p.u < mejor)) mejor = p.u;
  if (!mejor) return null;
  const abre = [];
  for (const [l, g] of Object.entries(ABRE)) for (const [k, p] of Object.entries(g)) if (p.u === mejor) abre.push([l, k]);
  return { faltan: mejor - x.u, abre };
}

// ── la cuadrícula ──
/** Cuántas columnas y filas ocupa una pieza de esta tarjeta. */
export function tamano(carta, que) {
  const p = (carta.piezas || {})[que];
  if (!p) return null;
  if (que !== 'cifras') return PIEZAS[que][p.t] || null;
  const n = ((carta.cifras || {}).cuales || []).length, f = (carta.cifras || {}).forma;
  if (!n) return null;
  return f === 'fila' ? [n <= 3 ? n * 3 : 12, 2] : f === 'columna' ? [3, n * 2] : [6, Math.ceil(n / 2) * 2];
}
/** La caja de una pieza en la cuadrícula: `{x, y, w, h}`. */
export function caja(carta, que) {
  const p = (carta.piezas || {})[que], t = tamano(carta, que);
  return p && t ? { x: p.x, y: p.y, w: t[0], h: t[1] } : null;
}
/** Y en píxeles de la tarjeta (300 × 420). La cuadrícula deja `AIRE` a los costados: es donde vive el marco. */
export const AIRE = 10;
export function enPixeles(c) {
  const cw = (ANCHO - AIRE * 2) / COLS, ch = (ALTO - AIRE * 2) / FILAS;
  return { x: AIRE + c.x * cw, y: AIRE + c.y * ch, w: c.w * cw, h: c.h * ch };
}
const esFondo = (carta, que) => que === 'logo' && ((carta.piezas || {}).logo || {}).t === 'fondo';
function adentro(poli, x, y) {
  let si = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [xi, yi] = poli[i], [xj, yj] = poli[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) si = !si;
  }
  return si;
}
/** ¿La silueta corta esta caja? Se mira el contorno de lo que se ve, con el aire que cada pieza deja a los lados. */
export function seCorta(silueta, c) {
  const poli = SILUETAS[silueta], r = enPixeles(c), a = 2;
  const x0 = r.x + a, x1 = r.x + r.w - a, y0 = r.y + a, y1 = r.y + r.h - a;
  for (let i = 0; i <= 12; i++) {
    const x = x0 + ((x1 - x0) * i) / 12, y = y0 + ((y1 - y0) * i) / 12;
    if (!adentro(poli, x, y0) || !adentro(poli, x, y1) || !adentro(poli, x0, y) || !adentro(poli, x1, y)) return true;
  }
  return false;
}
/** Lo que está mal puesto: `[['choca', 'logo', 'nombre'], ['corta', 'sigla'], ['afuera', 'cifras']]`, o `[]`. */
export function problemas(carta) {
  const xs = Object.keys(carta.piezas || {}).filter((q) => !esFondo(carta, q)).map((q) => [q, caja(carta, q)]).filter((x) => x[1]);
  const out = [];
  xs.forEach(([q, c], i) => {
    if (c.x < 0 || c.y < 0 || c.x + c.w > COLS || c.y + c.h > FILAS) { out.push(['afuera', q]); return; }
    if (seCorta(carta.silueta, c)) out.push(['corta', q]);
    for (const [q2, d] of xs.slice(i + 1)) if (c.x < d.x + d.w && d.x < c.x + c.w && c.y < d.y + d.h && d.y < c.y + c.h) out.push(['choca', q, q2]);
  });
  return out;
}
/** El lugar libre más cercano a `(x, y)` donde la pieza entra sin chocar ni cortarse, o `null` si no hay. */
export function lugarLibre(carta, que, x, y) {
  let mejor = null, dist = Infinity;
  const t = tamano(carta, que);
  if (!t) return null;
  for (let f = 0; f + t[1] <= FILAS; f++) {
    for (let c = 0; c + t[0] <= COLS; c++) {
      const d = (c - x) * (c - x) + (f - y) * (f - y);
      if (d >= dist) continue;
      const p = Object.assign({}, carta, { piezas: Object.assign({}, carta.piezas, { [que]: Object.assign({}, carta.piezas[que], { x: c, y: f }) }) });
      if (!problemas(p).some((z) => z.includes(que))) { mejor = [c, f]; dist = d; }
    }
  }
  return mejor;
}

// ── la frase: lo mismo que la descripción de una crew, más corta ──
export function fraseCarta(s) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if ([...t].length > FRASE_MAX || /[<>@`*_~|\\]|https?:|www\.|discord\.|\.gg\b|\b[a-z0-9-]+\.(com|net|org|gg|io|me|tv|app|xyz)\b/iu.test(t) || /[\p{Cc}\p{Cf}]/u.test(t)) return null;
  return t;
}

const HEX = /^[0-9a-f]{6}$/;
/** El color con el que nace cada pieza. */
export const tintaDe = (que) => (que === 'sigla' || que === 'puesto' || que === 'racha' ? 'acento' : 'texto');
/** Los colores de fondo sobre los que cae la letra: con dos colores a la vista, tiene que leerse en los dos. */
export function fondosDe(carta) {
  const cs = carta.fondo === 'liso' ? [carta.a] : [carta.a, carta.b];
  const claro = (ESCENAS[carta.escena] || [])[2];
  // con una escena detrás, el color va encima como un velo: se mira contra lo más claro y lo más oscuro que asoma
  return claro ? cs.flatMap((c) => [claro, '050508'].map((f) => mezcla(f, c, VELOS[carta.velo] || VELOS[3]))) : cs;
}
/** Un color encima de otro, con `cuanto` de opacidad. */
export function mezcla(abajo, arriba, cuanto) {
  const p = (h, i) => parseInt(h.slice(i, i + 2), 16);
  return [0, 2, 4].map((i) => Math.round(p(abajo, i) * (1 - cuanto) + p(arriba, i) * cuanto).toString(16).padStart(2, '0')).join('');
}
export const CONTRASTE_TEXTO = 4.5, CONTRASTE_ACENTO = 3;
/** Los colores que no se leen: `['texto']`, `['acento']`, los dos o ninguno. */
export function noSeLee(carta) {
  const mal = (col, min) => fondosDe(carta).some((f) => contraste(col, f) < min);
  return [mal(carta.texto, CONTRASTE_TEXTO) && 'texto', mal(carta.acento, CONTRASTE_ACENTO) && 'acento'].filter(Boolean);
}

/**
 * ✅ LA TARJETA LIMPIA, o `{error, cual}`. Sólo copia lo que conoce: lo que no está en el catálogo no pasa, y lo que venga de
 * más se pierde. NO mira lo que está cerrado (`cerradas()`): un borrador puede probarse todo. Pura.
 */
export function cartaValida(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { error: 'carta' };
  const out = { v: 1 };
  for (const l of QUE_LISTAS) { if (!tiene(LISTAS[l], d[l])) return { error: 'carta', cual: l }; out[l] = d[l]; }
  for (const c of ['a', 'b', 'texto', 'acento', 'cmarco']) { if (typeof d[c] !== 'string' || !HEX.test(d[c])) return { error: 'color', cual: c }; out[c] = d[c]; }
  if (![1, 2, 3].includes(d.fuerza)) return { error: 'carta', cual: 'fuerza' };
  out.fuerza = d.fuerza;
  if (![1, 2, 3].includes(d.velo)) return { error: 'carta', cual: 'velo' };
  out.velo = d.velo;
  if (d.frase !== undefined && typeof d.frase !== 'string') return { error: 'frase' };
  const fr = fraseCarta(d.frase);
  if (fr === null) return { error: 'frase' };
  out.frase = fr;
  const cs = d.cifras && Array.isArray(d.cifras.cuales) ? d.cifras.cuales : [];
  if (cs.length > CIFRAS_MAX || new Set(cs).size !== cs.length || !cs.every((x) => tiene(CIFRAS, x))) return { error: 'carta', cual: 'cifras' };
  const forma = (d.cifras && d.cifras.forma) || 'fila';
  if (!FORMAS_CIFRAS.includes(forma)) return { error: 'carta', cual: 'cifras' };
  if (forma === 'fila' && cs.length > 4) return { error: 'cifras_fila' };
  out.cifras = { cuales: cs.slice(), forma };
  const ps = d.piezas;
  if (!ps || typeof ps !== 'object' || Array.isArray(ps)) return { error: 'carta', cual: 'piezas' };
  out.piezas = {};
  for (const q of Object.keys(PIEZAS)) {
    const p = tiene(ps, q) ? ps[q] : null;
    if (!p) { if (OBLIGATORIAS.includes(q)) return { error: 'falta_pieza', cual: q }; continue; }
    if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || !LADOS.includes(p.lado) || (q !== 'cifras' && !tiene(PIEZAS[q], p.t))) return { error: 'carta', cual: q };
    if ((p.piel !== undefined && !tiene(pielesDe(q), p.piel)) || (p.tinta !== undefined && !tiene(TINTAS, p.tinta)) || (p.giro !== undefined && !GIROS.includes(p.giro))) return { error: 'carta', cual: q };
    // una pieza sin nada adentro no ocupa lugar
    if ((q === 'cifras' && !cs.length) || (q === 'frase' && !out.frase)) continue;
    out.piezas[q] = q === 'cifras' ? { x: p.x, y: p.y, lado: p.lado } : { x: p.x, y: p.y, t: p.t, lado: p.lado };
    // lo que está como siempre no se guarda: la misma tarjeta se escribe de una sola manera
    if (p.piel && p.piel !== 'suelta') out.piezas[q].piel = p.piel;
    if (p.tinta && p.tinta !== tintaDe(q)) out.piezas[q].tinta = p.tinta;
    if (p.giro) out.piezas[q].giro = p.giro;
  }
  if (esFondo(out, 'logo')) Object.assign(out.piezas.logo, { x: 0, y: 0 });
  const mal = problemas(out);
  if (mal.length) return { error: 'mal_puesta', cual: mal[0][0], piezas: mal[0].slice(1) };
  const col = noSeLee(out);
  if (col.length) return { error: 'no_se_lee', cual: col[0] };
  return { carta: out };
}
/** Lo elegido que la crew todavía no abrió: `[[lista, cual], …]`. */
export const cerradas = (carta, m) => QUE_LISTAS.filter((l) => !abierto(l, carta[l], m)).map((l) => [l, carta[l]]);
/** La tarjeta como se ve HOY: lo que se apagó al bajar de tier vuelve a lo de siempre, sin tocar lo guardado. Si la silueta
 *  de siempre corta alguna pieza no pasa nada: `recta` no corta ninguna. */
export function comoSeVe(carta, m) {
  const out = Object.assign({}, carta);
  for (const [l] of cerradas(carta, m)) out[l] = BASE[l];
  return out;
}
/** ¿Se muestra la tarjeta? Desde Diamante. */
export const seMuestra = (m) => meritos(m).t >= TIER_CARTA;

// ── para arrancar: nadie diseña bien desde una hoja en blanco ──
const P = (x, y, t, lado, mas) => Object.assign(t ? { x, y, t, lado: lado || 'centro' } : { x, y, lado: lado || 'centro' }, mas);
const F = (forma, ...cuales) => ({ cuales, forma });
/** Lo que no dice una plantilla va como en `desdePlantilla()`. Las primeras cinco son el idioma de la página de Crews. */
export const PLANTILLAS = {
  portada: { nombre: 'Portada', silueta: 'recta', fondo: 'liso', escena: 'mercado', marco: 'ninguno', textura: 'ninguna', cifras: F('fila', 'puntos', 'semana', 'gente'),
    piezas: { logo: P(0, 1, 'm', 'izq', { piel: 'redondo' }), tier: P(0, 7, 'm', 'izq'), nombre: P(0, 9, 'x', 'izq'), cifras: P(0, 13, '', 'izq'), puesto: P(8, 1, 'm', 'der') } },
  cartel: { nombre: 'Cartel', silueta: 'rasgada', fondo: 'corte', marco: 'ninguno', textura: 'ninguna', cifras: F('fila', 'activos', 'unidas', 'podios'),
    piezas: { sigla: P(0, 1, 'm', 'izq', { piel: 'papel', giro: -2 }), logo: P(2, 3, 'g', 'centro', { piel: 'blanco' }), nombre: P(0, 10, 'x', 'centro', { piel: 'cinta', giro: -2 }), cifras: P(1, 13) } },
  entrada: { nombre: 'Entrada', silueta: 'entrada', fondo: 'corte', marco: 'interior', textura: 'ninguna', cifras: F('fila', 'puntos', 'eventos', 'duelos', 'podios'),
    piezas: { banderas: P(0, 0, 'm', 'izq'), fundada: P(6, 0, 'm', 'der'), logo: P(0, 1, 'x', 'centro', { piel: 'redondo' }), nombre: P(1, 11, 'm', 'centro'), cifras: P(0, 13) } },
  figura: { nombre: 'La figura', silueta: 'diagonal', fondo: 'diagonal', escena: 'plaza', marco: 'barras', textura: 'ninguna', cifras: F('fila', 'puntos', 'porduelos', 'mejor'),
    piezas: { nombre: P(0, 2, 'x', 'izq'), logo: P(0, 5, 'm', 'izq', { piel: 'pegatina' }), tier: P(6, 6, 'g', 'der'), racha: P(6, 9, 'm', 'der'), figura: P(0, 10, 'g', 'izq', { piel: 'papel' }), cifras: P(1, 13) } },
  pared: { nombre: 'Pared pintada', silueta: 'recta', fondo: 'rasgado', textura: 'ladrillo', marco: 'fino', letra: 'sombra', cifras: F('grilla', 'puntos', 'gente', 'eventos', 'unidas'),
    piezas: { nombre: P(0, 0, 'x', 'centro', { giro: -2 }), logo: P(0, 4, 'm', 'izq', { piel: 'pegatina' }), cifras: P(6, 4), gente: P(0, 10, 'm', 'centro'), frase: P(0, 13, 'g', 'centro', { piel: 'papel' }) } },
  clasica: { nombre: 'Clásica', silueta: 'recta', letra: 'gruesa', cifras: F('fila', 'puntos', 'gente', 'unidas', 'podios'),
    piezas: { logo: P(2, 1, 'g'), nombre: P(0, 9, 'g'), cifras: P(0, 12), gente: P(0, 14, 'm') } },
  lateral: { nombre: 'De costado', silueta: 'biselada', marco: 'lado', cifras: F('columna', 'puntos', 'activos', 'eventos', 'duelos'),
    piezas: { cifras: P(9, 2, '', 'der'), logo: P(1, 2, 'g', 'izq'), tier: P(1, 9, 'm', 'izq'), nombre: P(0, 11, 'g', 'izq'), frase: P(0, 13, 'g', 'izq') } },
  numero: { nombre: 'El puesto manda', silueta: 'pico', cifras: F('grilla', 'puntos', 'semana', 'podios', 'paises'),
    piezas: { puesto: P(0, 0, 'g', 'izq'), logo: P(7, 0, 'm', 'der'), nombre: P(0, 6, 'x', 'izq'), cifras: P(3, 10) } },
  mural: { nombre: 'Mural', silueta: 'recta', fondo: 'disco', cifras: F('fila', 'gente', 'unidas', 'eventos'),
    piezas: { logo: P(0, 0, 'fondo'), sigla: P(0, 1, 'm', 'izq'), tier: P(8, 1, 'm', 'der'), nombre: P(0, 10, 'x'), cifras: P(1, 13) } },
  equipo: { nombre: 'Puro equipo', silueta: 'estandarte', escena: 'lluvia', fondo: 'liso', cifras: F('fila', 'activos', 'unidas', 'dias'),
    piezas: { nombre: P(0, 1, 'g'), logo: P(4, 3, 'm'), gente: P(0, 8, 'g'), cifras: P(1, 12) } },
  bandera: { nombre: 'Bandera', silueta: 'recta', fondo: 'aspa', cifras: F('columna', 'puntos', 'podios'),
    piezas: { sigla: P(0, 1, 'g', 'izq'), logo: P(7, 5, 'm', 'der'), nombre: P(0, 12, 'x', 'izq'), cifras: P(1, 6, '', 'izq') } },
  doble: { nombre: 'Líder y figura', silueta: 'muesca', fondo: 'cuadros', marco: 'doble', letra: 'ancha', textura: 'ninguna', cifras: F('fila', 'puntos', 'oros', 'promedio'),
    piezas: { logo: P(3, 1, 'm', 'centro', { piel: 'redondo' }), nombre: P(0, 6, 'g', 'centro', { piel: 'bloque' }), lider: P(0, 9, 'm', 'centro', { piel: 'papel' }), figura: P(6, 9, 'm', 'centro', { piel: 'papel' }), cifras: P(1, 13) } },
};
/** Las combinaciones de color para arrancar: fondo, segundo fondo, letra, acento y marco. */
export const PALETAS = {
  liga: ['101014', '2a0f22', 'f6f6f6', 'ff4d9d', 'e41373'], verde: ['0b0b0c', '0b4a40', 'f6f6f6', '4fd6ba', '29b298'], magenta: ['8f0a47', '14060d', 'ffffff', 'ffb3d3', 'f6f6f6'],
  cartel: ['f3f3f0', 'd9d8d0', '0b0b0c', 'b00d57', '0b0b0c'], oro: ['14110a', '3a2c08', 'fff6dc', 'f2b705', 'c9a227'], mar: ['07222b', '0c3d49', 'effbff', '5fc8c0', '29b298'],
  sangre: ['1c070a', '4a0f16', 'fff1f0', 'ff8a80', 'e5484d'], papel: ['f3ecdc', 'e0d3b8', '1a1712', '8a1c2f', '1a1712'], noche: ['0b0f24', '1f2a5c', 'f2f4ff', '9fb4ff', '9b5cff'],
  brasa: ['17100c', '5a2206', 'fff4ea', 'ff9a4d', 'ff7a1a'], selva: ['0c1a10', '1f4422', 'f3ffe9', '9be22d', '5f9a1c'], acero: ['15181c', '39424c', 'ffffff', 'c9d6e2', 'b8bcc4'],
  uva: ['160a26', '3b1a66', 'f8f2ff', 'd3a6ff', '9b5cff'], cielo: ['e9f4fb', 'c3dff0', '0c1c2a', '0b5a8a', '0c1c2a'],
};
/** Una tarjeta lista para tocar, de una plantilla y una paleta. */
export function desdePlantilla(cual, paleta) {
  const t = PLANTILLAS[tiene(PLANTILLAS, cual) ? cual : 'portada'], c = PALETAS[tiene(PALETAS, paleta) ? paleta : 'liga'];
  const carta = { v: 1, silueta: t.silueta, fondo: t.fondo || 'degradado', escena: t.escena || 'ninguna', textura: t.textura || 'puntos', marco: t.marco || 'fino', letra: t.letra || 'condensada', efecto: 'ninguno',
    a: c[0], b: c[1], texto: c[2], acento: c[3], cmarco: c[4], fuerza: 1, velo: 3, frase: '', cifras: { cuales: t.cifras.cuales.slice(), forma: t.cifras.forma }, piezas: JSON.parse(JSON.stringify(t.piezas)) };
  return t.escena ? conEscena(carta, t.escena) : carta;
}
/** Con esa escena detrás, y el velo más claro con el que la letra se lee: la foto se tiene que ver. */
export function conEscena(carta, escena) {
  const c = (velo) => con(carta, { escena, velo });
  return c([1, 2, 3].find((v) => !noSeLee(c(v)).length) || 3);
}
/**
 * 📐 Cambiar la forma puede dejar piezas cortadas: ésta las vuelve a acomodar, tocando lo menos posible. Primero sólo las
 * que quedaron mal, después corriendo todo un poco y al final con el logo un tamaño más chico. `null` si no hay forma.
 */
export function acomodar(carta) {
  if (!problemas(carta).length) return carta;
  const corre = (c, n) => con(c, { piezas: Object.fromEntries(Object.entries(c.piezas).map(([q, p]) => [q, esFondo(c, q) ? p : con(p, { y: p.y + n })])) });
  const mas = (c) => { const t = Object.keys(PIEZAS.logo), i = t.indexOf(c.piezas.logo.t); if (esFondo(c, 'logo') || i < 1) return null; const a = caja(c, 'logo'), n = vestir(c, 'logo', { t: t[i - 1] }), b = caja(n, 'logo'), quita = a.h - b.h;
    return con(n, { piezas: Object.fromEntries(Object.entries(n.piezas).map(([q, p]) => [q, q === 'logo' ? con(p, { x: Math.round(a.x + (a.w - b.w) / 2) }) : p.y >= a.y + a.h ? con(p, { y: p.y - quita }) : p])) }); };
  const bases = [carta, mas(carta)].filter(Boolean).flatMap((c) => [0, -1, 1, -2, 2].map((n) => corre(c, n)));
  for (const chicas of [false, true]) {
    for (const b of bases) {
      let c = b;
      for (let i = 0; c && i < 8; i++) {
        const q = [...new Set(problemas(c).flatMap((p) => p.slice(1)))].filter((k) => c.piezas[k] && !esFondo(c, k)).pop();
        if (!q) break;
        const p = c.piezas[q], ts = q === 'cifras' ? [] : Object.keys(PIEZAS[q]), l = lugarLibre(c, q, p.x, p.y), t = ts[ts.indexOf(p.t) - 1];
        // sin salto grande: una pieza que se va a la otra punta ya es otra tarjeta
        if (l && Math.abs(l[1] - p.y) <= 3) c = mover(c, q, l[0], l[1]);
        else c = chicas && t ? vestir(c, q, { t }) : null;
      }
      if (c && !problemas(c).length) return c;
    }
  }
  return null;
}
/** Una opción puesta en la tarjeta: la forma acomoda las piezas y la escena busca su velo; lo demás sólo cambia. */
export function con1(carta, lista, k) {
  if (lista === 'escena') return conEscena(carta, k);
  const c = con(carta, { [lista]: k });
  return lista === 'silueta' ? acomodar(c) || c : c;
}
/** 🎲 Una al azar, sólo con lo que la crew ya abrió. `r`: de 0 a 1 (para las pruebas). */
export function alAzar(m, r = Math.random) {
  const de = (xs) => xs[Math.floor(r() * xs.length)];
  const c = desdePlantilla(de(Object.keys(PLANTILLAS)), de(Object.keys(PALETAS)));
  for (const l of ['fondo', 'escena', 'textura', 'marco', 'letra', 'efecto']) c[l] = de(Object.keys(LISTAS[l]).filter((k) => abierto(l, k, m)));
  c.fuerza = de([1, 2, 3]);
  for (const q of Object.keys(c.piezas)) c.piezas[q].piel = r() < 0.6 ? 'suelta' : de(Object.keys(pielesDe(q)));
  // y dos piezas cambian de lugar, para que no salga siempre la misma plantilla
  const qs = Object.keys(c.piezas).filter((q) => !esFondo(c, q));
  const otra = intercambiar(c, de(qs), de(qs)) || c;
  // si con esos colores no se lee, sin la escena: las paletas se leen solas
  return noSeLee(otra).length ? Object.assign({}, otra, { escena: 'ninguna' }) : otra;
}

// ── tocar la tarjeta: cada una devuelve otra tarjeta, así deshacer es guardar la anterior ──
const con = (carta, x) => Object.assign({}, carta, x);
export const mover = (carta, que, x, y) => (carta.piezas[que] && !esFondo(carta, que) ? con(carta, { piezas: con(carta.piezas, { [que]: con(carta.piezas[que], { x, y }) }) }) : carta);
/** Cambia cómo va puesta una pieza: `{piel, tinta, giro}`, lo que venga. */
export const vestir = (carta, que, x) => (carta.piezas[que] ? con(carta, { piezas: con(carta.piezas, { [que]: con(carta.piezas[que], x) }) }) : carta);
export const alinear = (carta, que, lado) => (carta.piezas[que] ? con(carta, { piezas: con(carta.piezas, { [que]: con(carta.piezas[que], { lado }) }) }) : carta);
export function sacar(carta, que) {
  if (OBLIGATORIAS.includes(que) || !carta.piezas[que]) return carta;
  const ps = con(carta.piezas, {});
  delete ps[que];
  return con(carta, { piezas: ps });
}
/** Pone una pieza (o le cambia el tamaño) y le busca el lugar libre más cercano; `null` si no entra en ningún lado. */
export function poner(carta, que, t) {
  const antes = carta.piezas[que] || { x: 0, y: 0, lado: 'centro' };
  const p = que === 'cifras' ? con(antes, {}) : con(antes, { t: t || Object.keys(PIEZAS[que])[0] });
  const c = con(carta, { piezas: con(carta.piezas, { [que]: p }) });
  if (esFondo(c, que)) return mover0(c);
  const l = lugarLibre(c, que, antes.x, antes.y);
  return l ? mover(c, que, l[0], l[1]) : null;
}
const mover0 = (c) => con(c, { piezas: con(c.piezas, { logo: con(c.piezas.logo, { x: 0, y: 0 }) }) });
/** Cambia qué cifras van y cómo; les busca lugar si dejaron de entrar. `null` si no entran. */
export function ponerCifras(carta, cuales, forma) {
  const c = con(carta, { cifras: { cuales: cuales.slice(0, CIFRAS_MAX), forma } });
  if (!cuales.length) return sacar(c, 'cifras');
  if (forma === 'fila' && cuales.length > 4) return null;
  return poner(c, 'cifras');
}

// ── 🔀 elegir, mover e intercambiar ──
const encima = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const sueltas = (carta) => Object.keys(carta.piezas || {}).filter((q) => !esFondo(carta, q) && caja(carta, q));
const enLugar = (carta, x) => con(carta, { piezas: con(carta.piezas, Object.fromEntries(Object.entries(x).map(([q, p]) => [q, con(carta.piezas[q], p)]))) });
/** Qué pieza hay en un punto de la cuadrícula (con decimales), o `''`. El logo de fondo, sólo si no hay otra. */
export function queHay(carta, x, y) {
  const q = sueltas(carta).find((k) => { const c = caja(carta, k); return x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h; });
  return q || (esFondo(carta, 'logo') ? 'logo' : '');
}
/** De un punto del dibujo (300 × 420) a la cuadrícula. */
export const enCuadros = (px, py) => [((px - AIRE) * COLS) / (ANCHO - AIRE * 2), ((py - AIRE) * FILAS) / (ALTO - AIRE * 2)];
/**
 * 🔀 DOS PIEZAS CAMBIAN DE LUGAR, o `null` si no hay forma. Casi nunca miden lo mismo, así que no alcanza con cambiar las
 * esquinas: si una está arriba de la otra (o al lado), la de abajo sube a donde empezaba la primera, la primera termina
 * donde terminaba la otra y lo que hay en el medio se corre lo justo. Si así no entran, una va un tamaño más chica.
 */
export function intercambiar(carta, a, b) {
  if (a === b || !caja(carta, a) || !caja(carta, b) || esFondo(carta, a) || esFondo(carta, b)) return null;
  const menos = (q) => { const p = carta.piezas[q].t, ts = q === 'cifras' ? [] : Object.keys(PIEZAS[q]).filter((k) => k !== 'fondo'), i = ts.indexOf(p); return i > 0 ? ts[i - 1] : ''; };
  const chica = (c, q) => { const t = menos(q); return t ? enLugar(c, { [q]: { t } }) : null; };
  const tallas = [carta, chica(carta, a), chica(carta, b), chica(carta, a) && chica(chica(carta, a), b)].filter(Boolean);
  for (const c of tallas) {
    for (const x of cambios(c, carta, a, b)) {
      const n = enLugar(c, x);
      if (!problemas(n).length) return n;
    }
  }
  return null;
}
function cambios(c, antes, a, b) {
  const A = caja(antes, a), B = caja(antes, b), wa = caja(c, a), wb = caja(c, b), out = [];
  const tope = (v, w, max) => Math.max(0, Math.min(max - w, Math.round(v)));
  const lados = { [a]: antes.piezas[b].lado, [b]: antes.piezas[a].lado };
  const eje = (p, s, o, os, max, omax) => {
    // `p`: por dónde se ordenan (y, o x); `o`: el otro eje
    if (!(A[p] + A[s] <= B[p] || B[p] + B[s] <= A[p])) return;
    const [q1, C1, w1, q2, C2, w2] = A[p] < B[p] ? [a, A, wa, b, B, wb] : [b, B, wb, a, A, wa];
    const fin = C2[p] + C2[s], corre = w2[s] - C1[s];
    const medio = {};
    for (const q of sueltas(c)) { const k = caja(c, q); if (q !== a && q !== b && k[p] >= C1[p] + C1[s] && k[p] + k[s] <= C2[p]) medio[q] = { [p]: k[p] + corre }; }
    const cruza = C1[o] < C2[o] + C2[os] && C2[o] < C1[o] + C1[os];
    const enSuLugar = { [q1]: C1[o], [q2]: C2[o] }, enElDelOtro = { [q1]: tope(C2[o] + (C2[os] - w1[os]) / 2, w1[os], omax), [q2]: tope(C1[o] + (C1[os] - w2[os]) / 2, w2[os], omax) };
    for (const oo of cruza ? [enSuLugar, enElDelOtro] : [enElDelOtro, enSuLugar]) {
      for (const m of [medio, {}]) out.push({ ...m, [q1]: { [p]: tope(fin - w1[s], w1[s], max), [o]: oo[q1], ...(p === 'x' ? { lado: lados[q1] } : {}) }, [q2]: { [p]: C1[p], [o]: oo[q2], ...(p === 'x' ? { lado: lados[q2] } : {}) } });
    }
  };
  if (wa.w === wb.w && wa.h === wb.h) out.push({ [a]: { x: B.x, y: B.y, lado: lados[a] }, [b]: { x: A.x, y: A.y, lado: lados[b] } });
  eje('y', 'h', 'x', 'w', FILAS, COLS);
  eje('x', 'w', 'y', 'h', COLS, FILAS);
  // si comparte la fila con otras, cambian las dos filas enteras: «los países» y «desde cuándo» suben o bajan juntos
  const fila = (q) => { let y0 = caja(c, q).y, y1 = y0 + caja(c, q).h, qs = [q]; for (;;) { const m = sueltas(c).filter((k) => { const d = caja(c, k); return d.y < y1 && d.y + d.h > y0; }); y0 = Math.min(...m.map((k) => caja(c, k).y)); y1 = Math.max(...m.map((k) => caja(c, k).y + caja(c, k).h)); if (m.length === qs.length) return { qs: m, y0, y1 }; qs = m; } };
  let f1 = fila(a), f2 = fila(b);
  if (f1.y0 > f2.y0) [f1, f2] = [f2, f1];
  if (f1.y1 <= f2.y0) {
    const x = {}, corre = f2.y1 - f2.y0 - (f1.y1 - f1.y0);
    for (const q of sueltas(c)) { const y = caja(c, q).y; x[q] = { y: f1.qs.includes(q) ? y + f2.y1 - f1.y1 : f2.qs.includes(q) ? y - f2.y0 + f1.y0 : y >= f1.y1 && y < f2.y0 ? y + corre : y }; }
    out.push(x);
  }
  // el centro de cada una en el centro de la otra, y si no, lo más cerca que haya lugar
  const cen = (D, w) => ({ x: tope(D.x + (D.w - w.w) / 2, w.w, COLS), y: tope(D.y + (D.h - w.h) / 2, w.h, FILAS) });
  out.push({ [a]: cen(B, wa), [b]: cen(A, wb) });
  const pa = cen(B, wa), pb = cen(A, wb), sin = enLugar(c, { [a]: pa });
  delete sin.piezas[b];
  const la = lugarLibre(sin, a, pa.x, pa.y);
  if (la && Math.abs(la[0] - pa.x) + Math.abs(la[1] - pa.y) <= 3) {
    const n = enLugar(c, { [a]: { x: la[0], y: la[1] } }), lb = lugarLibre(n, b, pb.x, pb.y);
    if (lb && Math.abs(lb[0] - pb.x) + Math.abs(lb[1] - pb.y) <= 3) out.push({ [a]: { x: la[0], y: la[1] }, [b]: { x: lb[0], y: lb[1] } });
  }
  return out;
}
/** Con cuál choca una pieza puesta en `(x, y)`: la que más tapa, o `''`. */
function conCual(carta, que, x, y) {
  const c = Object.assign(caja(carta, que), { x, y });
  let mejor = '', area = 0;
  for (const q of sueltas(carta)) {
    if (q === que) continue;
    const d = caja(carta, q);
    if (!encima(c, d)) continue;
    const s = (Math.min(c.x + c.w, d.x + d.w) - Math.max(c.x, d.x)) * (Math.min(c.y + c.h, d.y + d.h) - Math.max(c.y, d.y));
    if (s > area) { area = s; mejor = q; }
  }
  return mejor;
}
/** ✋ Soltar una pieza en `(x, y)`: si el lugar está libre, queda ahí; si hay otra, cambian de lugar; si no se puede, va al
 *  lugar libre más cercano. `{carta, hizo: 'movio' | 'cambio' | 'acomodo' | 'nada', con}`: `con`, con quién cambió. */
export function soltar(carta, que, x, y) {
  const t = tamano(carta, que), p = (carta.piezas || {})[que];
  if (!t || esFondo(carta, que)) return { carta, hizo: 'nada', con: '' };
  const X = Math.max(0, Math.min(COLS - t[0], Math.round(x))), Y = Math.max(0, Math.min(FILAS - t[1], Math.round(y)));
  if (X === p.x && Y === p.y) return { carta, hizo: 'nada', con: '' };
  const ahi = mover(carta, que, X, Y);
  if (!problemas(ahi).some((z) => z.includes(que))) return { carta: ahi, hizo: 'movio', con: '' };
  const otra = conCual(carta, que, X, Y), n = otra && intercambiar(carta, que, otra);
  if (n) return { carta: n, hizo: 'cambio', con: otra };
  const l = lugarLibre(carta, que, X, Y);
  return l && (l[0] !== p.x || l[1] !== p.y) ? { carta: mover(carta, que, l[0], l[1]), hizo: 'acomodo', con: '' } : { carta, hizo: 'nada', con: otra };
}
/** ⬆️ Las flechas: un cuadro para ese lado (`dx`, `dy`: -1, 0 o 1). Si justo ahí hay otra pieza, cambian de lugar; si la
 *  silueta la corta, sigue hasta donde entre. Lo mismo que devuelve `soltar()`. */
export function empujar(carta, que, dx, dy) {
  const t = tamano(carta, que), p = (carta.piezas || {})[que];
  if (!t || esFondo(carta, que)) return { carta, hizo: 'nada', con: '' };
  for (let x = p.x + dx, y = p.y + dy; x >= 0 && y >= 0 && x + t[0] <= COLS && y + t[1] <= FILAS && (dx || dy); x += dx, y += dy) {
    const n = mover(carta, que, x, y);
    if (!problemas(n).some((z) => z.includes(que))) return { carta: n, hizo: 'movio', con: '' };
    const otra = conCual(carta, que, x, y), c = otra && intercambiar(carta, que, otra);
    if (c) return { carta: c, hizo: 'cambio', con: otra };
  }
  return { carta, hizo: 'nada', con: '' };
}
/** Un tamaño más grande (`1`) o más chico (`-1`), o `null` si no hay o no entra. */
export function agrandar(carta, que, cuanto) {
  if (que === 'cifras' || !carta.piezas[que]) return null;
  const ts = Object.keys(PIEZAS[que]), t = ts[ts.indexOf(carta.piezas[que].t) + cuanto];
  return t ? poner(carta, que, t) : null;
}
export { TEXTURAS, luz };
