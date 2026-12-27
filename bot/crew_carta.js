// 🃏 LA TARJETA DE CREW, DISEÑADA POR SU LÍDER (26/12/2026). Dlx: «que tengan completamente personalización sobre la
// tarjeta suya… que puedan modificar dónde van las estadísticas, en qué lado van las cosas, qué colores, qué texturas… y
// poco a poco vamos a añadir efectos… la única manera para que se haga eso es a través de los méritos, o de los rangos y
// de cómo trabaja una crew unida». Acá está la FUNCIÓN: qué se puede poner, dónde, qué se gana y cómo se valida. Cómo se ve
// en la página es del remake; el dibujo de web/src/crewcarta.jsx es neutro, para poder probarla.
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
import { TEXTURAS, NOMBRE_TEXTURA, contraste } from './escudo_piezas.js';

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
};
export const NOMBRE_SILUETA = { recta: 'Recta', biselada: 'Biselada', pico: 'Pico', estandarte: 'Estandarte', corona: 'Corona', escudo: 'Escudo', rota: 'Rota' };

// ── las piezas: cuánto ocupa cada una en cada tamaño (columnas × filas) ──
export const PIEZAS = {
  logo: { c: [3, 3], m: [5, 5], g: [8, 7], fondo: [12, 16] },
  nombre: { c: [6, 1], m: [8, 2], g: [12, 2], x: [12, 3] },
  sigla: { c: [3, 1], m: [4, 2], g: [8, 4] },
  frase: { c: [6, 2], m: [8, 2], g: [12, 2] },
  gente: { c: [6, 2], m: [12, 2], g: [12, 4] },
  tier: { c: [3, 2], m: [4, 2], g: [6, 2] },
  puesto: { c: [3, 2], m: [4, 3], g: [6, 4] },
  cifras: null, // su tamaño sale de cuántas son y de su forma: `tamano()`
};
export const NOMBRE_PIEZA = { logo: 'El logo', nombre: 'El nombre', sigla: 'La sigla', frase: 'La frase', gente: 'La gente', tier: 'El tier', puesto: 'El puesto', cifras: 'Las cifras' };
export const OBLIGATORIAS = ['logo', 'nombre'];
export const LADOS = ['izq', 'centro', 'der'];

// ── las cifras: de dónde sale cada una lo dice `cifrasCrew()` de web/src/crewcarta.js; sin dato, no se dibuja ──
export const CIFRAS = {
  puesto: ['Puesto', 'Su lugar en el ranking de crews'], puntos: ['Puntos', 'Los puntos de la temporada'], semana: ['Semana', 'Los puntos de esta semana'],
  gente: ['Gente', 'Cuántos son'], activos: ['Activos', 'Cuántos compitieron esta semana'], unidas: ['Unidas', 'Semanas en que compitió la mitad de la crew o más'],
  eventos: ['Eventos', 'Los eventos de toda su gente en la temporada'], podios: ['Podios', 'Los podios de toda su gente en la temporada'],
  duelos: ['Duelos', 'Los duelos ganados por toda su gente en la temporada'], letra: ['Nivel', 'La letra del medio de la crew'],
  paises: ['Países', 'De cuántos países es su gente'], dias: ['Días', 'Hace cuántos días se fundó'],
};
export const FORMAS_CIFRAS = ['fila', 'columna', 'grilla'];

// ── lo que se elige de una lista ──
export const FONDOS = { liso: 'Liso', degradado: 'Degradado', partido: 'Partido', diagonal: 'Diagonal', franja: 'Franja', rayos: 'Rayos', foco: 'Foco de luz', horizonte: 'Horizonte' };
export const TEXTURAS_CARTA = Object.assign({ ninguna: 'Sin textura' }, NOMBRE_TEXTURA);
export const MARCOS = { ninguno: 'Sin marco', fino: 'Fino', grueso: 'Grueso', doble: 'Doble', esquinas: 'Esquinas', remaches: 'Remaches', metal: 'Metal', escamas: 'Escamas de dragón', fuego: 'Fuego' };
export const LETRAS = { gruesa: 'Gruesa', angosta: 'Angosta', inclinada: 'Inclinada', contorno: 'Contorno', sello: 'Sello' };
export const EFECTOS = { ninguno: 'Sin efecto', brillo: 'Brillo que cruza', pulso: 'Pulso del logo', chispas: 'Chispas', humo: 'Humo', llamas: 'Llamas', aura: 'Aura', dragon: 'Aliento de dragón' };

/** 🏆 CON QUÉ SE ABRE CADA COSA. Lo que no está, es de todas las que tienen tarjeta. `t`: el tier de hoy; `u`: semanas unidas. */
export const ABRE = {
  silueta: { corona: { u: 3 }, escudo: { u: 5 }, rota: { t: 5 } },
  fondo: { rayos: { u: 2 }, foco: { u: 4 }, horizonte: { u: 6 } },
  textura: { zigzag: { u: 2 }, salpicado: { u: 3 }, cadena: { u: 5 }, escamas: { u: 8 } },
  marco: { esquinas: { u: 2 }, remaches: { u: 4 }, metal: { t: 5 }, escamas: { u: 8 }, fuego: { t: 6 } },
  letra: { contorno: { u: 2 }, sello: { u: 4 } },
  efecto: { brillo: { u: 2 }, pulso: { u: 4 }, chispas: { u: 6 }, humo: { u: 8 }, llamas: { u: 12 }, aura: { t: 5 }, dragon: { t: 6 } },
};
const LISTAS = { silueta: SILUETAS, fondo: FONDOS, textura: TEXTURAS_CARTA, marco: MARCOS, letra: LETRAS, efecto: EFECTOS };
const NOMBRES = { silueta: NOMBRE_SILUETA, fondo: FONDOS, textura: TEXTURAS_CARTA, marco: MARCOS, letra: LETRAS, efecto: EFECTOS };
// lo de cada lista que va cuando lo elegido no está abierto
const BASE = { silueta: 'recta', fondo: 'liso', textura: 'ninguna', marco: 'fino', letra: 'gruesa', efecto: 'ninguno' };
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
/** Los colores de fondo sobre los que cae la letra: con dos colores a la vista, tiene que leerse en los dos. */
export const fondosDe = (carta) => (carta.fondo === 'liso' ? [carta.a] : [carta.a, carta.b]);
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
    // una pieza sin nada adentro no ocupa lugar
    if ((q === 'cifras' && !cs.length) || (q === 'frase' && !out.frase)) continue;
    out.piezas[q] = q === 'cifras' ? { x: p.x, y: p.y, lado: p.lado } : { x: p.x, y: p.y, t: p.t, lado: p.lado };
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
const P = (x, y, t, lado) => (t ? { x, y, t, lado: lado || 'centro' } : { x, y, lado: lado || 'centro' });
export const PLANTILLAS = {
  clasica: { nombre: 'Clásica', silueta: 'recta', cifras: { cuales: ['puntos', 'gente', 'unidas', 'podios'], forma: 'fila' },
    piezas: { logo: P(2, 1, 'g'), nombre: P(0, 9, 'g'), cifras: P(0, 12), gente: P(0, 14, 'm') } },
  lateral: { nombre: 'De costado', silueta: 'biselada', cifras: { cuales: ['puntos', 'activos', 'eventos', 'duelos'], forma: 'columna' },
    piezas: { cifras: P(9, 2, '', 'der'), logo: P(1, 2, 'g', 'izq'), tier: P(1, 9, 'm', 'izq'), nombre: P(0, 11, 'g', 'izq'), frase: P(0, 13, 'g', 'izq') } },
  numero: { nombre: 'El puesto manda', silueta: 'pico', cifras: { cuales: ['puntos', 'semana', 'podios', 'paises'], forma: 'grilla' },
    piezas: { puesto: P(0, 0, 'g', 'izq'), logo: P(7, 0, 'm', 'der'), nombre: P(0, 6, 'x', 'izq'), cifras: P(3, 10) } },
  mural: { nombre: 'Mural', silueta: 'recta', cifras: { cuales: ['gente', 'unidas', 'eventos'], forma: 'fila' },
    piezas: { logo: P(0, 0, 'fondo'), sigla: P(0, 1, 'm', 'izq'), tier: P(8, 1, 'm', 'der'), nombre: P(0, 10, 'x'), cifras: P(1, 13) } },
  equipo: { nombre: 'Puro equipo', silueta: 'estandarte', cifras: { cuales: ['activos', 'unidas', 'dias'], forma: 'fila' },
    piezas: { nombre: P(0, 1, 'g'), logo: P(4, 3, 'm'), gente: P(0, 8, 'g'), cifras: P(1, 12) } },
  bandera: { nombre: 'Bandera', silueta: 'recta', cifras: { cuales: ['puntos', 'podios'], forma: 'columna' },
    piezas: { sigla: P(0, 1, 'g', 'izq'), logo: P(7, 5, 'm', 'der'), nombre: P(0, 12, 'x', 'izq'), cifras: P(1, 6, '', 'izq') } },
};
/** Las combinaciones de color para arrancar: fondo, segundo fondo, letra, acento y marco. */
export const PALETAS = {
  liga: ['101014', '2a0f22', 'f6f6f6', 'ff4d9d', 'e41373'], oro: ['14110a', '3a2c08', 'fff6dc', 'f2b705', 'c9a227'], mar: ['07222b', '0c3d49', 'effbff', '5fc8c0', '29b298'],
  sangre: ['1c070a', '4a0f16', 'fff1f0', 'ff8a80', 'e5484d'], papel: ['f3ecdc', 'e0d3b8', '1a1712', '8a1c2f', '1a1712'], noche: ['0b0f24', '1f2a5c', 'f2f4ff', '9fb4ff', '9b5cff'],
};
/** Una tarjeta lista para tocar, de una plantilla y una paleta. */
export function desdePlantilla(cual, paleta) {
  const t = PLANTILLAS[tiene(PLANTILLAS, cual) ? cual : 'clasica'], c = PALETAS[tiene(PALETAS, paleta) ? paleta : 'liga'];
  return { v: 1, silueta: t.silueta, fondo: 'degradado', textura: 'puntos', marco: 'fino', letra: 'gruesa', efecto: 'ninguno', a: c[0], b: c[1], texto: c[2], acento: c[3], cmarco: c[4],
    fuerza: 1, frase: '', cifras: { cuales: t.cifras.cuales.slice(), forma: t.cifras.forma }, piezas: JSON.parse(JSON.stringify(t.piezas)) };
}
/** 🎲 Una al azar, sólo con lo que la crew ya abrió. `r`: de 0 a 1 (para las pruebas). */
export function alAzar(m, r = Math.random) {
  const de = (xs) => xs[Math.floor(r() * xs.length)];
  const c = desdePlantilla(de(Object.keys(PLANTILLAS)), de(Object.keys(PALETAS)));
  for (const l of ['fondo', 'textura', 'marco', 'letra', 'efecto']) c[l] = de(Object.keys(LISTAS[l]).filter((k) => abierto(l, k, m)));
  c.fuerza = de([1, 2, 3]);
  return c;
}

// ── tocar la tarjeta: cada una devuelve otra tarjeta, así deshacer es guardar la anterior ──
const con = (carta, x) => Object.assign({}, carta, x);
export const mover = (carta, que, x, y) => (carta.piezas[que] && !esFondo(carta, que) ? con(carta, { piezas: con(carta.piezas, { [que]: con(carta.piezas[que], { x, y }) }) }) : carta);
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
  const p = que === 'cifras' ? { x: antes.x, y: antes.y, lado: antes.lado } : { x: antes.x, y: antes.y, t: t || Object.keys(PIEZAS[que])[0], lado: antes.lado };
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
export { TEXTURAS };
