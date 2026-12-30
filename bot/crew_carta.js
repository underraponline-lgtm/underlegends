// 🃏 LA TARJETA DE CREW, DISEÑADA POR SU LÍDER (26/12/2026). Dlx: «que tengan completamente personalización sobre la
// tarjeta suya… que puedan modificar dónde van las estadísticas, en qué lado van las cosas, qué colores, qué texturas… y
// poco a poco vamos a añadir efectos… la única manera para que se haga eso es a través de los méritos, o de los rangos y
// de cómo trabaja una crew unida». Acá está la FUNCIÓN: qué se puede poner, dónde, qué se gana y cómo se valida. El
// dibujo está en web/src/crewcarta.jsx.
//
// 🧩 27/12/2026, Dlx: «que dan más opciones, más variedad… que combinen con la estética de los clubs… que los líderes puedan
// seleccionar y mover las cosas, o intercambiar lugares». Las escenas, la letra condensada, las placas de papel y de cinta y
// el logo en círculo son el idioma de la página de Crews del remake.
//
// 🧑 ES LA TARJETA DE CADA RAPERO, NO LA DE LA CREW (27/12/2026, Dlx: «que aparezca el perfil del usuario, así como las demás
// tarjetas, y aparezca información de la crew, pero sea la cara del usuario y así demuestra que es participante»). El Líder
// diseña UN modelo y a cada miembro le sale con su foto, su nombre y sus cifras. Lo guardado no nombra a nadie: quién es lo
// dice quien la dibuja. Los compañeros (`gente`) son una pieza que se puede poner o no.
//
// 🧱 LA PLANTILLA MANDA (27/12/2026, Dlx: «a menos que nosotros pongamos restricciones de cómo pueden ir las cosas, pero dar
// personalidad… que sigan como nuestra plantilla, pero no del todo, sino que pueden intercambiar»). Hasta ese día cada pieza iba
// en cualquier lado y en cualquier tamaño, y cumpliendo las reglas igual se podía desarmar el diseño. Ahora cada plantilla dice sus
// LUGARES y qué se puede cambiar en ella: `turnos` (piezas que se cambian de lugar), `pila` (renglones que cambian de orden),
// `bandas` (partes que se dan vuelta) y `huecos` (lugares chicos donde el Líder elige qué va). ⚠️ Lo guardado son esas
// ELECCIONES, nunca una posición: dónde queda cada pieza lo calcula `armar()`, acá y en el servidor. Así ninguna tarjeta puede
// quedar desarmada, y si mañana se retoca una plantilla, las que ya la usan se acomodan solas.
//
// 🎴 ES LA TEMPORADA, EN EDICIÓN CREW (27/12/2026, acordado con el remake y el chat General): misma medida (300 × 438) y el
// mismo OVR, que sale de `datos/temporada_pool.json` y acá no se vuelve a calcular. La edición no regala la tarjeta: la tiene
// quien ya tiene la Temporada (`verificados.puede()`), y lo dice `tieneEdicion()` de web/src/crewcarta.jsx.
//
// 👥 LA PIDE LA GENTE, NO EL TIER: con cinco miembros verificados. Si bajan, una semana de plazo y se apaga sin borrarse
// (`porGente()`). Medido el 27/12/2026: con Diamante no la tenía ninguna de las 13 crews; con cinco, tres.
//
// 🏆 QUÉ SE GANA (`ABRE`), con dos cosas que ya se miden y que se explican en una frase:
//   · el TIER de hoy (`t`): lo de Diamante, Maestro y Leyenda se apaga si la crew baja, y vuelve cuando vuelve
//   · las SEMANAS UNIDAS (`u`): las semanas en que abrió el cofre, o sea en que compitió la mitad de la crew o más. No se
//     pierden nunca. Es la medida de «cómo trabaja unida»: no se compra ni la sube una sola persona. Medido el 26/12/2026,
//     en cuatro semanas la que más lleva tiene 4
// Un efecto o una textura nueva es UN RENGLÓN acá (y su dibujo). Nada de esto cuesta ni da Puntos de Tienda.
//
// ⚠️ Es puro: sin red, sin base y sin página. Lo importan el objeto (bot/crews.js), que es quien decide, y la página.
import { TEXTURAS, NOMBRE_TEXTURA, contraste, luz } from './escudo_piezas.js';

export const COLS = 12, FILAS = 16, ANCHO = 300, ALTO = 438;
/** Cuántos miembros verificados pide (Dlx, 27/12/2026: «creo que 5 es buena»): el mismo `GENTE_TARJETA` de bot/crews_tiers.py. */
export const MIN_GENTE = 5;
/** Si bajan de ésos, lo que tiene el Líder para buscar a alguien antes de que la tarjeta se apague. */
export const PLAZO_MS = 7 * 86400000;
/** Cada cuánto se puede cambiar una tarjeta ya aprobada: como el nombre. Un pedido de arreglo no lo gasta. */
export const CAMBIO_MS = 30 * 86400000;
export const FRASE_MAX = 60;

// ── las siluetas: polígonos en 300 × 438 (la medida de la Temporada), para poder medir si una pieza se corta ──
export const SILUETAS = {
  recta: [[0, 0], [300, 0], [300, 438], [0, 438]],
  biselada: [[28, 0], [272, 0], [300, 28], [300, 410], [272, 438], [28, 438], [0, 410], [0, 28]],
  pico: [[0, 0], [300, 0], [300, 394], [150, 438], [0, 394]],
  estandarte: [[0, 0], [300, 0], [300, 438], [150, 396], [0, 438]],
  corona: [[0, 26], [75, 0], [150, 26], [225, 0], [300, 26], [300, 438], [0, 438]],
  escudo: [[0, 26], [150, 0], [300, 26], [300, 334], [262, 381], [206, 416], [150, 438], [94, 416], [38, 381], [0, 334]],
  rota: [[0, 0], [214, 0], [228, 20], [300, 20], [300, 438], [86, 438], [72, 418], [0, 418]],
  rasgada: rasgado(4).concat(rasgado(434).reverse()),
  diagonal: [[0, 26], [300, 0], [300, 412], [0, 438]],
  arco: Array.from({ length: 13 }, (_, i) => [150 - 150 * Math.cos((i * Math.PI) / 12), 70 - 70 * Math.sin((i * Math.PI) / 12)].map(Math.round)).concat([[300, 438], [0, 438]]),
  muesca: [[22, 0], [278, 0], [278, 22], [300, 22], [300, 416], [278, 416], [278, 438], [22, 438], [22, 416], [0, 416], [0, 22], [22, 22]],
  entrada: [[0, 0], [300, 0]].concat(media(300, 298, -1), [[300, 438], [0, 438]], media(0, 298, 1)),
  punta: [[0, 44], [150, 0], [300, 44], [300, 438], [0, 438]],
  // la tela colgada de las cuatro puntas, y la etiqueta con una esquina despegada
  tela: [].concat(...[[2, 3, 298, 3, 0, 1], [298, 3, 298, 435, -1, 0], [298, 435, 2, 435, 0, -1], [2, 435, 2, 3, 1, 0]].map(([x, y, X, Y, dx, dy]) =>
    Array.from({ length: 12 }, (_, i) => { const p = i / 12, s = Math.sin(Math.PI * p) * 6; return [x + (X - x) * p + dx * s, y + (Y - y) * p + dy * s]; }))),
  etiqueta: [[20, 0, 270], [280, 0, 0], [0, 0, 0], [20, 418, 180]].flatMap(([x, y, g], i) => (i === 2 ? [[300, 412], [274, 438]] : Array.from({ length: 6 }, (_, k) => { const a = ((i === 0 ? 180 : i === 1 ? 270 : 90) + k * 18) * Math.PI / 180; return [x + 20 * Math.cos(a), (y || 20) + 20 * Math.sin(a)]; }))),
};
/** El borde de un papel roto, de lado a lado, alrededor de la altura `y`: siempre el mismo, y adentro del aire del marco. */
function rasgado(y) { return Array.from({ length: 31 }, (_, i) => [i * 10, y + (((i * 7919) % 13) - 6) * 0.62]); }
/** El mordisco de una entrada, en un costado. */
function media(x, y, hacia) { return Array.from({ length: 9 }, (_, i) => [x + hacia * 17 * Math.sin((i * Math.PI) / 8), y - hacia * -17 * Math.cos((i * Math.PI) / 8)].map(Math.round)); }
export const NOMBRE_SILUETA = { recta: 'Recta', biselada: 'Biselada', pico: 'Pico', estandarte: 'Estandarte', corona: 'Corona', escudo: 'Escudo', rota: 'Rota',
  rasgada: 'Papel rasgado', diagonal: 'Diagonal', arco: 'Arco', muesca: 'Muescas', entrada: 'Entrada', punta: 'Punta arriba', tela: 'Tela colgada', etiqueta: 'Etiqueta' };

// ── las piezas: cuánto ocupa cada una en cada tamaño (columnas × filas) ──
export const PIEZAS = {
  // del rapero. ⚠️ La foto, el OVR y su nombre no bajan de acá: más chicos dejaba de leerse como la Temporada de alguien
  foto: { m: [6, 6], a: [6, 8], l: [8, 6], g: [8, 8], q: [9, 9], x: [12, 9], fondo: [12, 16] },
  ovr: { m: [3, 3], g: [4, 3], x: [6, 5] },
  rapero: { m: [8, 2], g: [12, 2], x: [12, 3] },
  suyas: null, // sus cifras: el tamaño sale de cuántas son, como `cifras`
  rol: { c: [4, 1], m: [6, 1], g: [12, 2] },
  rango: { c: [2, 2], m: [3, 3], g: [4, 4] },
  pais: { c: [2, 1], m: [3, 2], g: [6, 3] },
  desde: { c: [6, 1], m: [12, 1] },
  // de la crew
  logo: { c: [3, 3], m: [5, 5], g: [8, 7], x: [12, 9], fondo: [12, 16] },
  nombre: { c: [6, 1], b: [6, 2], m: [8, 2], g: [12, 2], x: [12, 3], v: [4, 14] }, // `v`: de costado, de abajo hacia arriba
  hola: { c: [6, 1], m: [12, 1] },
  sigla: { c: [3, 1], b: [3, 2], m: [4, 2], g: [8, 4] },
  frase: { c: [6, 2], m: [8, 2], g: [12, 2] },
  gente: { c: [6, 2], m: [12, 2], l: [12, 3], g: [12, 4] },
  tier: { m: [4, 2], g: [6, 2] },
  puesto: { c: [3, 2], m: [4, 3], g: [6, 4] },
  figura: { c: [6, 2], m: [6, 3], g: [12, 3] },
  lider: { c: [6, 2], m: [6, 3], g: [12, 3] },
  banderas: { c: [4, 1], m: [6, 1], g: [12, 2] },
  racha: { c: [4, 1], m: [6, 1], g: [12, 2] },
  fundada: { m: [6, 1] },
  cifras: null, // su tamaño sale de cuántas son y de su forma: `tamano()`
};
export const NOMBRE_PIEZA = { foto: 'Su foto', ovr: 'Su OVR', rapero: 'Su nombre', suyas: 'Sus cifras', rol: 'Su rol', rango: 'Su rango', pais: 'Su país', desde: 'Desde cuándo está',
  logo: 'El logo', nombre: 'La crew', hola: '«Hola, soy de»', sigla: 'La sigla', frase: 'La frase', gente: 'Los compañeros', tier: 'El tier', puesto: 'El puesto', cifras: 'Las cifras',
  figura: 'La figura', lider: 'El Líder', banderas: 'Los países', racha: 'Las semanas unidas', fundada: 'La fundación' };
/** Las piezas que cambian con cada rapero: las demás salen iguales para toda la crew. */
export const DEL_RAPERO = ['foto', 'ovr', 'rapero', 'suyas', 'rol', 'rango', 'pais', 'desde'];
export const OBLIGATORIAS = ['foto', 'ovr', 'rapero', 'suyas', 'logo', 'nombre'];
/** 🔢 LAS SEIS DE LA TEMPORADA, con sus mismas siglas y en su orden (27/12/2026, Dlx: «al menos necesitamos eso»): van siempre, en la
 *  forma que dice la plantilla. */
export const SEIS = ['puntos', 'eventos', 'podios', 'misiones', 'racha', 'mw'];
export const ROL_CARTA = { lider: 'Líder', colider: 'Colíder', veterano: 'Veterano', miembro: 'Miembro' };
/** Cómo va puesta cada pieza: la letra suelta o sobre una placa. El logo tiene las suyas. La letra de una placa la pone
 *  `sobre()`, así se lee siempre. */
export const PIELES = { suelta: 'Suelta', papel: 'Papel', bloque: 'Bloque', cinta: 'Cinta', linea: 'Subrayada', caja: 'Caja', pleno: 'De lado a lado' };
export const PIELES_LOGO = { suelta: 'Suelto', redondo: 'Círculo negro', blanco: 'Círculo blanco', pegatina: 'Pegatina', bloque: 'Sobre un bloque', parche: 'Parche cosido' };
export const PIELES_FOTO = { suelta: 'Entera', borde: 'Hasta el borde', fundida: 'Se deshace en puntos', redondo: 'Círculo negro', blanco: 'Círculo blanco', escudo: 'Con la forma del logo', papel: 'Foto pegada', rasgada: 'Papel roto', bloque: 'Sobre un bloque', parche: 'Parche cosido' };
export const pielesDe = (que) => (que === 'logo' ? PIELES_LOGO : que === 'foto' ? PIELES_FOTO : que === 'pais' ? { suelta: 'Suelta' } : que === 'tier' ? { suelta: 'Suelta' } : PIELES);
/** De qué color va: el de la letra o el del acento, que son los dos que se miran contra el fondo. */
export const TINTAS = { texto: 'Letra', acento: 'Acento' };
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
/** Las del rapero (`cifrasSuyas()`), en su propia pieza. */
export const SUYAS = {
  puntos: ['PTS', 'Sus puntos de la temporada'], eventos: ['EVT', 'En cuántos eventos compitió en la temporada'], podios: ['POD', 'Sus podios de la temporada'],
  misiones: ['MIS', 'Las misiones que cumplió en la temporada'], racha: ['RCH', 'Su racha de eventos: la de hoy y la más larga'], mw: ['MW', 'En el Most Wanted: a cuántos cazó y cuántas veces lo cazaron'],
};
/** Las dos piezas de cifras y de qué catálogo sale cada una. */
export const BLOQUES = { cifras: CIFRAS, suyas: SUYAS };
/** El rótulo de una cifra: si la tarjeta lleva las dos piezas, lo que se repite («Puntos») dice cuál es de la crew. */
export const rotulo = (carta, que, k) => (que === 'cifras' && (carta.piezas || {}).suyas && (tiene(SUYAS, k) || k === 'puesto') ? BLOQUES[que][k][0] + ' crew' : BLOQUES[que][k][0]);
// ── lo que se elige de una lista ──
export const FONDOS = { liso: 'Liso', degradado: 'Degradado', partido: 'Partido', diagonal: 'Diagonal', franja: 'Franja', rayos: 'Rayos', foco: 'Foco de luz', horizonte: 'Horizonte',
  corte: 'Dos bloques', rasgado: 'Papel roto', disco: 'Disco', aspa: 'Aspa', cuadros: 'Cuadros', escalera: 'Escalera', ondas: 'Ondas', brochazo: 'Brochazo', persiana: 'Persiana pintada' };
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
/** Detrás de la letra que cae sobre la foto de fondo. */
export const VELO_FOTO = 0.86;
export const TEXTURAS_CARTA = Object.assign({ ninguna: 'Sin textura' }, NOMBRE_TEXTURA, { tela: 'Tela' });
export const MARCOS = { ninguno: 'Sin marco', fino: 'Fino', grueso: 'Grueso', doble: 'Doble', esquinas: 'Esquinas', remaches: 'Remaches', metal: 'Metal', escamas: 'Escamas de dragón', fuego: 'Fuego',
  interior: 'Línea adentro', talon: 'Línea de corte', punteado: 'Punteado', barras: 'Arriba y abajo', lado: 'De un lado', cinta: 'Cinta en las esquinas', neon: 'Neón', costura: 'Costura y ojales', pegatina: 'Borde de sticker', riel: 'Rieles de metal' };
export const LETRAS = { condensada: 'Condensada', gruesa: 'Gruesa', ancha: 'Ancha', sombra: 'Con sombra', doble: 'Doble', angosta: 'Angosta', inclinada: 'Inclinada', contorno: 'Contorno', sello: 'Sello', llena: 'Llena su lugar', marcador: 'Marcador' };
export const EFECTOS = { ninguno: 'Sin efecto', brillo: 'Brillo que cruza', pulso: 'Pulso del logo', chispas: 'Chispas', humo: 'Humo', llamas: 'Llamas', aura: 'Aura', dragon: 'Aliento de dragón',
  lluvia: 'Lluvia', parpadeo: 'Neón que parpadea', ondas: 'Ondas de sonido', confeti: 'Confeti' };

/** 🏆 CON QUÉ SE ABRE CADA COSA. Lo que no está, es de todas las que tienen tarjeta. `t`: el tier de hoy; `u`: semanas unidas. */
export const ABRE = {
  silueta: { corona: { u: 3 }, escudo: { u: 5 }, rota: { t: 5 }, arco: { u: 2 }, punta: { u: 4 } },
  fondo: { rayos: { u: 2 }, foco: { u: 4 }, horizonte: { u: 6 }, ondas: { u: 3 }, brochazo: { u: 5 } },
  escena: { metro: { u: 3 }, microfono: { u: 5 } },
  textura: { zigzag: { u: 2 }, salpicado: { u: 3 }, cadena: { u: 5 }, escamas: { u: 8 } },
  marco: { esquinas: { u: 2 }, remaches: { u: 4 }, metal: { t: 4 }, escamas: { u: 8 }, fuego: { t: 6 }, cinta: { u: 3 }, neon: { u: 6 } },
  letra: { contorno: { u: 2 }, sello: { u: 4 }, doble: { u: 3 } },
  efecto: { brillo: { u: 2 }, pulso: { u: 4 }, chispas: { u: 6 }, humo: { u: 8 }, llamas: { u: 12 }, aura: { t: 5 }, dragon: { t: 6 }, lluvia: { u: 3 }, parpadeo: { u: 5 }, ondas: { u: 7 }, confeti: { u: 10 } },
};
const LISTAS = { silueta: SILUETAS, fondo: FONDOS, escena: ESCENAS, textura: TEXTURAS_CARTA, marco: MARCOS, letra: LETRAS, efecto: EFECTOS };
const NOMBRES = { silueta: NOMBRE_SILUETA, fondo: FONDOS, escena: NOMBRE_ESCENA, textura: TEXTURAS_CARTA, marco: MARCOS, letra: LETRAS, efecto: EFECTOS };
// lo de cada lista que va cuando lo elegido no está abierto
const BASE = { silueta: 'recta', fondo: 'liso', escena: 'ninguna', textura: 'ninguna', marco: 'fino', letra: 'gruesa', efecto: 'ninguno' };
export const QUE_LISTAS = Object.keys(LISTAS);
const QUE_ES = { silueta: 'Forma', fondo: 'Fondo', escena: 'Escena', textura: 'Textura', marco: 'Marco', letra: 'Letra', efecto: 'Efecto' };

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
const esBloque = (que) => tiene(BLOQUES, que);
/** Con la foto de fondo, el lugar de la cara: ahí no va nada encima. */
export const CARA = { x: 3, y: 2, w: 6, h: 6 };
/** Cuántas columnas y filas ocupa una pieza de esta tarjeta. */
export function tamano(carta, que) {
  const p = (carta.piezas || {})[que];
  if (!p) return null;
  if (!esBloque(que)) return PIEZAS[que][p.t] || null;
  const n = ((carta[que] || {}).cuales || []).length, f = (carta[que] || {}).forma;
  return !n ? null : f === 'columna' ? [3, n * 2] : f === 'tres' ? [6, Math.ceil(n / 3) * 2] : f === 'grilla' ? [4, Math.ceil(n / 2) * 2] : [que === 'suyas' ? 12 : n * 3, 2];
}
/** La caja de una pieza en la cuadrícula: `{x, y, w, h}`. */
export function caja(carta, que) {
  const p = (carta.piezas || {})[que], t = tamano(carta, que);
  return p && t ? { x: p.x, y: p.y, w: t[0], h: t[1] } : null;
}
/** La cuadrícula deja `AIRE` a los costados: es donde vive el marco. */
export const AIRE = 10;
/**
 * 📐 LA FORMA NO MUEVE LAS PIEZAS (27/12/2026). Cuando la silueta corta alguna, la cuadrícula entera se achica hasta caber: el
 * diseño queda igual. Antes se corrían las que chocaban y salía otra tarjeta. `[izquierda, arriba, derecha, abajo]`, en píxeles;
 * la prueba arma cada orden posible de cada plantilla en cada forma y mira que no se corte ninguna.
 */
const AIRES = { biselada: [14, 20, 14, 20], pico: [10, 10, 10, 46], estandarte: [10, 10, 10, 46], corona: [10, 30, 10, 10], escudo: [30, 26, 30, 70], rota: [10, 28, 10, 28], rasgada: [10, 18, 10, 18],
  diagonal: [10, 32, 10, 32], arco: [16, 46, 16, 10], muesca: [18, 26, 18, 26], entrada: [22, 10, 22, 10], punta: [10, 46, 10, 10], tela: [19, 21, 19, 20], etiqueta: [12, 12, 12, 28] };
const NORMAL = [AIRE, AIRE, AIRE, AIRE];
// 🧵 éstas se meten unos píxeles a lo largo de todo un borde: la caja no se corta, pero un marco grueso ya pisa la letra
// («HOLA, SOY DE» en la tela, 27/12/2026). Llevan siempre su aire
const ONDEAN = ['tela', 'rasgada'];

/**
 * 🏷️ EL TAG VA EN TODAS (27/12/2026, Dlx: «también necesitamos el tag, porque va en todas; entonces es un elemento más a
 * personalizar: el lugar y la forma»). El texto y el color son de cada rapero, los mismos de su Temporada: el color dice el nivel,
 * y por eso el Líder no lo elige. Elige dónde va (`LUGARES_TAG`) y qué forma tiene (`FORMAS_TAG`).
 *
 * 📐 NO TAPA NADA: menos en la foto, va en un renglón propio de `TAG_ALTO` píxeles que se abre en un corte limpio de la cuadrícula, y
 * los demás se achican parejo para hacerle lugar. Donde una pieza ancha cruza ese corte, ese lugar está cerrado (`tagCerrado()`).
 * El renglón viaja en el aire: `[izquierda, arriba, derecha, abajo, corte, alto, ancla]`.
 */
export const LUGARES_TAG = { foto: 'En su foto', sobre: 'Sobre su nombre', bajo: 'Debajo de su nombre', arriba: 'Arriba de todo', abajo: 'Abajo de todo' };
export const FORMAS_TAG = { pastilla: 'Pastilla', cinta: 'Cinta', bloque: 'Bloque', sesgada: 'Inclinada', papel: 'Papel roto', ticket: 'Ticket', punta: 'Placa en punta', parche: 'Parche cosido' };
export const TAG_ALTO = 25;
/** Lo más ancho que puede ser: con esto se mide si la silueta lo corta. */
export const TAG_ANCHO = 216;
/** Lo más angosto: con menos, «🎟️ PRIMER EVENTO PENDIENTE» queda en 7 píxeles. */
export const TAG_MIN = 158;
/** El corte de la cuadrícula donde se abre el renglón del TAG, o -1 (en la foto no abre ninguno). */
function corteTag(carta, lugar) {
  if (lugar === 'arriba') return 0;
  if (lugar === 'abajo') return FILAS;
  const n = lugar === 'foto' ? null : caja(carta, 'rapero');
  return n ? (lugar === 'sobre' ? Math.floor(n.y) : Math.ceil(n.y + n.h)) : -1;
}
const esColumna = (carta, q) => { const c = caja(carta, q); return c.w <= 4 && (c.x === 0 || c.x + c.w === COLS); };
/** Las columnas que le quedan al renglón: una pieza angosta del costado lo puede cruzar, una ancha no (`null`). */
function columnasTag(carta, corte) {
  let x0 = 0, x1 = COLS;
  for (const q of sueltas(carta)) {
    const c = caja(carta, q), cruza = c.y < corte && c.y + c.h > corte, tira = carta.piezas[q].piel === 'pleno' && c.h > 8;
    if (!cruza && !tira) continue;
    if (!esColumna(carta, q)) return null;
    if (c.x === 0) x0 = Math.max(x0, c.w); else x1 = Math.min(x1, c.x);
  }
  return x1 - x0 >= 7 ? [x0, x1] : null;
}
/** Lo que el TAG le suma al aire: `[corte, alto, ancla]`, o nada. `ancla`: el renglón que esa plantilla no deja mover (la línea de
 *  corte de la Entrada, el borde de la foto del Cartel, el pie de la persiana). */
function franja(carta) {
  const y = carta.tag ? corteTag(carta, carta.tag.lugar) : -1;
  return y < 0 ? [] : [y, TAG_ALTO, (PLANTILLAS[carta.molde] || {}).ancla || 0];
}
/** El aire de esta tarjeta: el de siempre, o el de su forma si con el de siempre algo se corta. */
export function aireDe(carta) {
  const f = franja(carta), a = f.length ? NORMAL.concat(f) : NORMAL, suyo = AIRES[carta.silueta];
  if (!suyo) return a;
  return ONDEAN.includes(carta.silueta) || sueltas(carta).some((q) => !alBorde(carta, q) && seCorta(carta.silueta, caja(carta, q), a)) || tagCortado(carta, a) ? (f.length ? suyo.concat(f) : suyo) : a;
}
/** La altura, en píxeles, de un renglón de la cuadrícula. `tras`: ya pasado el TAG, si se abre justo ahí. */
function alturaDe(y, aire, tras) {
  const [, arriba, , abajo, corte = 0, alto = 0, ancla = 0] = aire, ch = (ALTO - arriba - abajo) / FILAS;
  if (!alto) return arriba + y * ch;
  // el lugar del TAG sale sólo de su lado del ancla: lo del otro lado no se mueve
  const antes = !!ancla && (corte < ancla || (corte === ancla && ancla > FILAS / 2)), de = ancla && !antes ? ancla : 0, hasta = antes ? ancla : FILAS;
  if (y < de || y > hasta || (y === hasta && hasta < FILAS && !(corte === hasta && !tras))) return arriba + y * ch;
  if (y === de && de > 0 && !(corte === de && tras)) return arriba + y * ch;
  return arriba + de * ch + (y - de) * (((hasta - de) * ch - alto) / (hasta - de)) + (y > corte || (y === corte && tras) ? alto : 0);
}
/** Una caja de la cuadrícula en píxeles de la tarjeta (300 × 438). `aire`: el de `aireDe()`. */
export function enPixeles(c, aire = NORMAL) {
  const cw = (ANCHO - aire[0] - aire[2]) / COLS, y = alturaDe(c.y, aire, true);
  return { x: aire[0] + c.x * cw, y, w: c.w * cw, h: alturaDe(c.y + c.h, aire, false) - y };
}
const esFondo = (carta, que) => ((carta.piezas || {})[que] || {}).t === 'fondo';
/** La foto que llega al borde (o se deshace antes) la corta la forma de la tarjeta, y así tiene que ser. */
const alBorde = (carta, que) => que === 'foto' && ['borde', 'fundida'].includes(((carta.piezas || {}).foto || {}).piel);
const encima = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const sueltas = (carta) => Object.keys(carta.piezas || {}).filter((q) => !esFondo(carta, q) && caja(carta, q));
function adentro(poli, x, y) {
  let si = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const p = poli[i], q = poli[j];
    if ((p[1] > y) !== (q[1] > y) && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) si = !si;
  }
  return si;
}
/** ¿La silueta corta esta caja? Se mira el contorno de lo que se ve, con el aire que cada pieza deja a los lados. */
const CORTES = new Map();
export function seCorta(silueta, c, aire = NORMAL) {
  const k = [silueta, c.x, c.y, c.w, c.h, aire].join();
  if (!CORTES.has(k)) CORTES.set(k, corta(silueta, enPixeles(c, aire)));
  return CORTES.get(k);
}
function corta(silueta, r) {
  const poli = SILUETAS[silueta], a = 2, x0 = r.x + a, x1 = r.x + r.w - a, y0 = r.y + a, y1 = r.y + r.h - a;
  for (let i = 0; i <= 12; i++) {
    const x = x0 + ((x1 - x0) * i) / 12, y = y0 + ((y1 - y0) * i) / 12;
    if (!adentro(poli, x, y0) || !adentro(poli, x, y1) || !adentro(poli, x0, y) || !adentro(poli, x1, y)) return true;
  }
  return false;
}
const seCortaPx = (silueta, r) => { const k = [silueta, r.x, r.y, r.w, r.h, 'px'].join(); if (!CORTES.has(k)) CORTES.set(k, corta(silueta, r)); return CORTES.get(k); };
/**
 * 🏷️ LA CAJA DEL TAG en píxeles: `{x, y, w, h, lado, giro}`, o `null`. En la foto va apoyado en su borde de abajo y gira con ella; en
 * un renglón, del lado del nombre (o centrado, arriba y abajo de todo).
 */
export function cajaTag(carta, aire = aireDe(carta)) {
  const { lugar } = carta.tag || {};
  if (lugar === 'foto') {
    const f = carta.piezas.foto, c = f && f.t !== 'fondo' && caja(carta, 'foto');
    if (!c) return null;
    const r = enPixeles(c, aire), w = Math.min(TAG_ANCHO, r.w - 8);
    return w < TAG_MIN ? null : { x: r.x + (r.w - w) / 2, y: r.y + r.h - TAG_ALTO - 7, w, h: TAG_ALTO, lado: 'centro', giro: f.giro ? [f.giro, r.x + r.w / 2, r.y + r.h / 2] : undefined };
  }
  const corte = corteTag(carta, lugar), cols = corte < 0 ? null : columnasTag(carta, corte);
  if (!cols) return null;
  // debajo o encima de su nombre, arranca donde arranca el nombre: si no, los dos quedan corridos
  const nom = lugar === 'sobre' || lugar === 'bajo' ? caja(carta, 'rapero') : null;
  if (nom && carta.piezas.rapero.lado === 'izq') cols[0] = Math.max(cols[0], Math.min(nom.x, cols[1] - 7));
  if (nom && carta.piezas.rapero.lado === 'der') cols[1] = Math.min(cols[1], Math.max(nom.x + nom.w, cols[0] + 7));
  const cw = (ANCHO - aire[0] - aire[2]) / COLS, x = aire[0] + cols[0] * cw, todo = (cols[1] - cols[0]) * cw, w = Math.min(TAG_ANCHO, todo);
  const lado = lugar === 'sobre' || lugar === 'bajo' ? carta.piezas.rapero.lado : 'centro';
  return { x: lado === 'izq' ? x : lado === 'der' ? x + todo - w : x + (todo - w) / 2, y: alturaDe(corte, aire, false), w, h: TAG_ALTO, lado };
}
function tagCortado(carta, aire) { const r = carta.tag ? cajaTag(carta, aire) : null; return !!r && !(carta.tag.lugar === 'foto' && alBorde(carta, 'foto')) && seCortaPx(carta.silueta, r); }
/** Los estilos se salen de la tarjeta: hasta dónde llegan hacia adentro. */
const ESTILOS_ENTRAN = 25;
/** Achicado más que esto, el logo deja de leerse. */
const LOGO_MIN = 42;
/**
 * 🎯 DÓNDE SE DIBUJA EL LOGO: `{x, y, lado}` en píxeles. `hasta`: hasta qué altura bajan sus estilos (0: no tiene). Un logo centrado
 * se queda en el centro de su columna, debajo del OVR: si los estilos lo pisan, se achica o sube, y no se corre a un costado
 * (30/12/2026, Dlx: «centrar ahí el círculo»).
 */
export function cajaLogo(carta, aire = aireDe(carta), hasta = 0) {
  const p = carta.piezas.logo, r = enPixeles(caja(carta, 'logo'), aire), todo = Math.min(r.w, r.h) - 10, izq = carta.estilos === 'izq', dentro = izq ? ESTILOS_ENTRAN : ANCHO - ESTILOS_ENTRAN;
  const pisa = hasta && r.y < hasta && r.y + r.h > ESTILOS_ZONA[0] && (izq ? r.x < dentro : r.x + r.w > dentro);
  const eje = p.lado === 'izq' ? r.x + 5 + todo / 2 : p.lado === 'der' ? r.x + r.w - 5 - todo / 2 : r.x + r.w / 2;
  const alLado = pisa ? 2 * (Math.abs(dentro - eje) - 4) : todo, arriba = pisa ? ESTILOS_ZONA[0] - 6 - r.y : todo, cabe = Math.min(todo, Math.max(alLado, arriba));
  if (!pisa || cabe >= LOGO_MIN) return { x: eje - cabe / 2, y: cabe > alLado ? r.y + Math.max(0, (arriba - cabe) / 2) : r.y + (r.h - cabe) / 2, lado: cabe };
  // no hay lugar ni achicándolo: ahí sí se corre hacia adentro
  const w = r.w - 16, x = izq ? r.x + 16 : r.x, lado = Math.min(w, r.h) - 10;
  return { x: p.lado === 'izq' ? x + 5 : p.lado === 'der' ? x + w - lado - 5 : x + (w - lado) / 2, y: r.y + (r.h - lado) / 2, lado };
}
/** Cuánto se corre el OVR con su logo, en píxeles, cuando van uno debajo del otro y los estilos empujan al logo: la columna se mueve entera. */
export function correOVR(carta, aire = aireDe(carta), hasta = 0) {
  const o = caja(carta, 'ovr'), b = esFondo(carta, 'logo') ? null : caja(carta, 'logo');
  if (!b || !hasta || o.w > 4 || Math.abs(o.x + o.w / 2 - b.x - b.w / 2) > 0.6) return 0;
  const l = cajaLogo(carta, aire, hasta), l0 = cajaLogo(carta, aire);
  return l.x + l.lado / 2 - l0.x - l0.lado / 2;
}
/** La línea de corte de la Entrada, en píxeles: baja y sube con sus piezas. Fija, con otra forma tachaba el rol. */
export const lineaCorte = (carta) => (carta.molde === 'entrada' ? alturaDe(11, aireDe(carta), true) : ALTO * 0.68);
/**
 * 🐉 EL DRAGÓN DE UNDER LEGENDS VA EN TODAS (30/12/2026, Dlx: «poner el dragón… blanco en alguna parte de la tarjeta y que sea
 * obligatorio»). No es una pieza: no se elige, no se mueve, no se guarda y no se puede sacar. El lugar sale solo, el primero que esté
 * libre: con la foto que llena la tarjeta, debajo del logo de la crew; al final del renglón del TAG, como en la Temporada; una esquina
 * de arriba de su foto; o cualquier hueco de la tarjeta. Si queda en la columna del logo o del OVR, va en su mismo centro (Dlx:
 * «debajo del icono de crew el logo de UL centrado, no así chueco»).
 * Nunca tapa otra pieza, el TAG, los estilos ni la cara, y ninguna forma lo corta (la prueba arma todas).
 */
/** Lo que mide en la Temporada (`.c-ul` de 01_Temporada/normal_v3.css): 25 de alto, que es también el renglón del TAG. */
export const UL_ANCHO = 31, UL_ALTO = 25;
/** Lo que queda libre entre el dragón y el borde de la tarjeta: por ahí pasan los marcos. */
const UL_BORDE = 13;
/** Dónde va: `{x, y, w, h, en}` en píxeles. `en`: 'logo', 'tag', 'foto' o 'libre'. */
export function cajaUL(carta, aire = aireDe(carta)) {
  const w = UL_ANCHO, h = UL_ALTO, fondo = esFondo(carta, 'foto'), rf = enPixeles(fondo ? CARA : caja(carta, 'foto'), aire), t = carta.tag ? cajaTag(carta, aire) : null;
  // la cara: el centro de su foto, sin las esquinas
  const cara = fondo ? rf : { x: rf.x + rf.w * 0.29, y: rf.y + rf.h * 0.12, w: rf.w * 0.42, h: rf.h * 0.8 };
  const ej = { x: carta.estilos === 'izq' ? 0 : ANCHO - ESTILOS_ENTRAN, y: ESTILOS_ZONA[0], w: ESTILOS_ENTRAN, h: ESTILOS_ZONA[1] - ESTILOS_ZONA[0] };
  const otras = sueltas(carta).filter((q) => q !== 'foto').map((q) => enPixeles(caja(carta, q), aire)).concat(cara, ej, t || []);
  const va = (x, y) => { const r = { x, y, w, h }; return x >= UL_BORDE && y >= UL_BORDE && x + w <= ANCHO - UL_BORDE && y + h <= ALTO - UL_BORDE && !otras.some((o) => encima(r, o)) && !seCortaPx(carta.silueta, r); };
  const primero = (xs, en) => { const p = xs.find(([x, y]) => va(x, y)); return p ? { x: p[0], y: p[1], w, h, en } : null; };
  const der = ANCHO - UL_BORDE - w, pasos = [0, 4, 8, 12, 16, 20, 26, 32], lados = rf.x + rf.w / 2 > ANCHO / 2 ? [1, 0] : [0, 1]; // primero la esquina de afuera
  // el centro de la columna del logo y el de la del OVR
  const lg = esFondo(carta, 'logo') ? null : cajaLogo(carta, aire), po = carta.piezas.ovr, ro = enPixeles(caja(carta, 'ovr'), aire);
  const ejes = [lg && lg.x + lg.lado / 2, po.lado === 'centro' ? ro.x + ro.w / 2 : null].filter((x) => x !== null).map((x) => x - w / 2);
  let r = null;
  if (fondo) r = primero([lg && [ejes[0], Math.max(lg.y + lg.lado + 6, enPixeles(caja(carta, 'logo'), aire).y + enPixeles(caja(carta, 'logo'), aire).h)], po.lado === 'centro' && [ejes[ejes.length - 1], ro.y + ro.h + 4]].filter((p) => p && p[1] + h + 6 <= ESTILOS_ZONA[0]), 'logo');
  if (!r && t && carta.tag.lugar !== 'foto') {
    const y = t.y + (t.h - h) / 2;
    const cerca = ejes.filter((x) => (t.lado === 'der' ? x < UL_BORDE + 24 : x > der - 24)).map((x) => [x, y]);
    r = primero(cerca.concat(pasos.flatMap((d) => (t.lado === 'der' ? [[UL_BORDE + d, y], [der - d, y]] : [[der - d, y], [UL_BORDE + d, y]]))), 'tag');
  }
  // adentro de la foto y no sobre su borde de papel
  const b = { papel: 13, parche: 13, rasgada: 10 }[(carta.piezas.foto || {}).piel] || 6;
  if (!r && !fondo) r = primero(pasos.flatMap((d) => [0, 4, 8, 12].flatMap((e) => lados.map((l) => [l ? rf.x + rf.w - w - b - d : rf.x + b + d, rf.y + b + e]))), 'foto');
  // la foto que llena la tarjeta: a un costado de la cara, debajo de lo que haya en esa esquina
  if (!r && fondo) for (let y = UL_BORDE; !r && y + h + 6 <= ESTILOS_ZONA[0]; y += 3) r = [der, UL_BORDE].filter((x) => va(x, y - (y > UL_BORDE + 6 ? 6 : 0))).map((x) => primero([[x, y]], 'foto'))[0] || null;
  if (r) return r;
  const libres = [];
  for (let y = ALTO - UL_BORDE - h; y >= UL_BORDE; y -= 3) for (let x = der; x >= UL_BORDE; x -= 3) libres.push([x, y]);
  return primero(libres, 'libre');
}
/** ⚪ Dónde va una fila de puntos (un efecto de la Tienda pone uno por evento): al pie de su foto, y si ahí está el TAG, encima de
 *  él. `[x, y, ancho]` en píxeles, sin meterse debajo de sus estilos. */
export function filaPuntos(carta) {
  const aire = aireDe(carta), f = carta.piezas.foto.t === 'fondo' ? enPixeles(CARA, aire) : enPixeles(caja(carta, 'foto'), aire), t = carta.tag ? cajaTag(carta, aire) : null;
  const y0 = f.y + f.h - 9, y = t && t.y < y0 + 8 && t.y + t.h > y0 - 8 ? t.y - 7 : y0, izq = carta.estilos === 'izq', a = Math.max(f.x + 6, izq ? 30 : 0), b = Math.min(f.x + f.w - 6, izq ? ANCHO : 270);
  return [Math.round(a), Math.round(y), Math.round(b - a)];
}
/** Hasta dónde puede bajar el TAG sobre la cara de una foto de fondo: el mentón. */
const MENTON = 18;
/** Por qué el TAG no puede ir ahí en esta tarjeta, o `''`. */
export function tagCerrado(carta, lugar) {
  const c = Object.assign({}, carta, { tag: Object.assign({}, carta.tag, { lugar }) }), aire = aireDe(c), r = cajaTag(c, aire);
  if (!r) return lugar === 'foto' ? (esFondo(c, 'foto') ? 'Su foto llena la tarjeta: ponlo sobre su nombre.' : 'Su foto es muy angosta para el TAG.') : 'Ahí hay una pieza de por medio.';
  if (esFondo(c, 'foto') && lugar !== 'foto') { const f = enPixeles(CARA); if (r.x < f.x + f.w && r.x + r.w > f.x && r.y < f.y + f.h - MENTON && r.y + r.h > f.y) return 'Ahí taparía su cara.'; }
  if (seCortaPx(c.silueta, r) || sueltas(c).some((q) => !alBorde(c, q) && seCorta(c.silueta, caja(c, q), aire))) return 'Con esta forma, ahí se corta.';
  return '';
}
/** Los lugares del TAG en esta tarjeta: `{lugar: por qué no}` (`''`: se puede). */
export const lugaresTag = (carta) => Object.fromEntries(Object.keys(LUGARES_TAG).map((l) => [l, tagCerrado(carta, l)]));
/** Lo que está mal puesto, o `[]`. Con las plantillas de hoy nunca hay nada: es la red por si una nueva sale mal medida. */
export function problemas(carta) {
  const out = [], aire = aireDe(carta), xs = sueltas(carta).map((q) => [q, caja(carta, q)]);
  if (esFondo(carta, 'foto') && esFondo(carta, 'logo')) out.push(['choca', 'foto', 'logo']);
  xs.forEach(([q, c], i) => {
    if (c.x < 0 || c.y < 0 || c.x + c.w > COLS || c.y + c.h > FILAS) out.push(['afuera', q]);
    else if (!alBorde(carta, q) && seCorta(carta.silueta, c, aire)) out.push(['corta', q]);
    if (esFondo(carta, 'foto') && encima(c, CARA)) out.push(['tapa', q]);
    for (const [q2, d] of xs.slice(i + 1)) if (encima(c, d)) out.push(['choca', q, q2]);
  });
  if (carta.tag && tagCerrado(carta, carta.tag.lugar)) out.push(['tag', carta.tag.lugar]);
  return out;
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
export const tintaDe = (que) => (['sigla', 'puesto', 'racha', 'rol', 'rango'].includes(que) ? 'acento' : 'texto');
/** Los colores de fondo sobre los que cae la letra: con dos colores a la vista, tiene que leerse en los dos. */
export function fondosDe(carta) {
  const cs = carta.fondo === 'liso' ? [carta.a] : [carta.a, carta.b];
  // la foto de fondo es de cada uno y no se puede medir: se cuenta con lo más claro y lo más oscuro que puede tener
  if (esFondo(carta, 'foto')) return cs.flatMap((c) => ['ffffff', '000000'].map((f) => mezcla(f, c, VELO_FOTO)));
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

/** Las placas que tapan el fondo. El Líder puede sumar hasta `PLACAS_MAX` a las que ya trae la plantilla: con más, nada manda. */
const PLACAS = ['papel', 'bloque', 'cinta'];
export const PLACAS_MAX = 2;
/** Cómo puede ir puesta una pieza EN ESTA tarjeta: `{clave: nombre}`. De lado a lado, sólo donde ya iba así la plantilla. */
export function pielesEn(carta, que) {
  const p = carta.piezas[que], todas = pielesDe(que);
  if (!p || (que === 'logo' && p.t === 'fondo')) return {};
  const b = caja(carta, que), pleno = (armar(con0(carta, { ropa: {} })).piezas[que] || {}).piel === 'pleno';
  const va = que === 'foto' ? (k) => (p.t === 'fondo' ? ['suelta', 'rasgada', 'borde', 'fundida'].includes(k) : k !== 'borde' || b.x === 0 || b.y === 0 || b.x + b.w === COLS)
    : que === 'logo' ? () => true : esBloque(que) || p.t === 'v' ? (k) => (pleno ? k === 'pleno' : k === 'suelta') : (k) => (k === 'pleno') === pleno;
  return Object.fromEntries(Object.entries(todas).filter(([k]) => va(k)));
}
const con0 = (carta, x) => Object.assign({}, carta, x);
const sumadas = (carta) => Object.entries(carta.ropa || {}).filter(([q, r]) => q !== 'foto' && q !== 'logo' && PLACAS.includes(r.piel)).length;
/** ¿`xs` es la misma lista que `de`, en otro orden? */
const permuta = (xs, de) => Array.isArray(xs) && xs.length === de.length && de.every((x) => xs.includes(x));

/**
 * ✅ LA TARJETA LIMPIA, o `{error, cual}`. Sólo copia lo que conoce: lo que no está en el catálogo no pasa, y lo que venga de
 * más se pierde, también las posiciones: las calcula `armar()`. NO mira lo que está cerrado (`cerradas()`): un borrador puede
 * probarse todo. Pura.
 */
export function cartaValida(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { error: 'carta' };
  if (!tiene(PLANTILLAS, d.molde)) return { error: 'carta', cual: 'molde' };
  const out = { v: 2, molde: d.molde }, m = PLANTILLAS[d.molde], malo = (cual) => ({ error: 'carta', cual });
  for (const l of QUE_LISTAS) { if (!tiene(LISTAS[l], d[l])) return malo(l); out[l] = d[l]; }
  if (!vaCon(d.molde, 'marco', d.marco)) return malo('marco');
  for (const c of ['a', 'b', 'texto', 'acento', 'cmarco']) { if (typeof d[c] !== 'string' || !HEX.test(d[c])) return { error: 'color', cual: c }; out[c] = d[c]; }
  if (![1, 2, 3].includes(d.fuerza)) return malo('fuerza');
  // una sola cosa fuerte detrás: con una escena, la textura va suave
  out.fuerza = out.escena === 'ninguna' ? d.fuerza : 1;
  if (![1, 2, 3].includes(d.velo)) return malo('velo');
  out.velo = d.velo;
  if (d.frase !== undefined && typeof d.frase !== 'string') return { error: 'frase' };
  const fr = fraseCarta(d.frase);
  if (fr === null) return { error: 'frase' };
  out.frase = fr;
  if (!tiene(LADOS_ESTILOS, d.estilos)) return malo('estilos');
  out.estilos = d.estilos;
  // 🏷️ sin decir dónde (una guardada antes de que hubiera TAG), va donde nace en su plantilla
  const tg = d.tag === undefined ? tagDe(m) : d.tag;
  if (!tg || !tiene(LUGARES_TAG, tg.lugar) || !tiene(FORMAS_TAG, tg.forma)) return malo('tag');
  out.tag = { lugar: tg.lugar, forma: tg.forma };
  const ts = losTurnos(m), hs = losHuecos(m), bs = lasBandas(m), pila = laPila(m);
  if (!Array.isArray(d.turnos) || d.turnos.length !== ts.length || !ts.every((t, i) => permuta(d.turnos[i], t))) return malo('turnos');
  if (!permuta(d.filas, pila.map((_, i) => i))) return malo('filas');
  if (!Array.isArray(d.vueltas) || d.vueltas.length !== bs.length || !d.vueltas.every((x) => x === 0 || x === 1)) return malo('vueltas');
  if (!Array.isArray(d.huecos) || d.huecos.length !== hs.length) return malo('huecos');
  const puestas = d.huecos.filter(Boolean), cs = d.cifras && Array.isArray(d.cifras.cuales) ? d.cifras.cuales : [];
  if (new Set(puestas).size !== puestas.length || !hs.every((h, i) => (d.huecos[i] === '' ? !h.fijo : paraHueco(h).includes(d.huecos[i])))) return malo('huecos');
  const deCifras = hs[d.huecos.indexOf('cifras')];
  if (new Set(cs).size !== cs.length || !cs.every((x) => tiene(CIFRAS, x)) || (deCifras && (!cs.length || cs.length > cifrasEn(deCifras)))) return malo('cifras');
  Object.assign(out, { turnos: d.turnos.map((t) => t.slice()), filas: d.filas.slice(), vueltas: d.vueltas.slice(), huecos: d.huecos.map((h) => (h === 'frase' && !out.frase ? '' : h)), cifras: { cuales: deCifras ? cs.slice() : [], forma: 'fila' }, ropa: {} });
  const limpia = armar(out), ropa = d.ropa && typeof d.ropa === 'object' && !Array.isArray(d.ropa) ? d.ropa : {};
  // en el orden de las piezas: la misma tarjeta se escribe de una sola manera
  for (const q of Object.keys(PIEZAS)) {
    if (!tiene(ropa, q) || !limpia.piezas[q]) continue;
    const r = ropa[q] || {}, w = {};
    if (r.piel !== undefined) { if (typeof r.piel !== 'string' || !tiene(pielesEn(limpia, q), r.piel)) return malo(q); w.piel = r.piel; }
    if (r.tinta !== undefined) { if (!tiene(TINTAS, r.tinta) || SIN_TINTA.includes(q)) return malo(q); w.tinta = r.tinta; }
    if (w.piel || w.tinta) out.ropa[q] = w;
  }
  if (sumadas(out) > PLACAS_MAX) return { error: 'placas' };
  const carta = armar(out), mal = problemas(carta);
  if (mal.length) return { error: 'mal_puesta', cual: mal[0][0], piezas: mal[0].slice(1) };
  const col = noSeLee(carta);
  if (col.length) return { error: 'no_se_lee', cual: col[0] };
  return { carta };
}
/** Las piezas que no llevan color propio. */
export const SIN_TINTA = ['logo', 'tier', 'foto', 'pais', 'gente'];
/** Lo que es de una sola plantilla: la línea de corte cae justo entre los nombres de la Entrada. */
const SOLO = { marco: { talon: ['entrada'] } };
export const vaCon = (cual, lista, k) => { const s = (SOLO[lista] || {})[k]; return !s || s.includes(cual); };
/** Lo elegido que la crew todavía no abrió: `[[lista, cual], …]`. */
export const cerradas = (carta, m) => QUE_LISTAS.filter((l) => !abierto(l, carta[l], m)).map((l) => [l, carta[l]]);
/** La tarjeta como se ve HOY: lo que se apagó al bajar de tier vuelve a lo de siempre, sin tocar lo guardado. Si la silueta
 *  de siempre corta alguna pieza no pasa nada: `recta` no corta ninguna. */
export function comoSeVe(carta, m) {
  const out = Object.assign({}, carta);
  for (const [l] of cerradas(carta, m)) out[l] = BASE[l];
  return out;
}
/** Lo que se abre justo al llegar a ese tier, en palabras: `['Marco: Metal']`. */
export const abreTier = (t) => Object.entries(ABRE).flatMap(([l, g]) => Object.entries(g).filter(([, p]) => p.t === t).map(([k]) => QUE_ES[l] + ': ' + NOMBRES[l][k]));
/**
 * 👥 ¿SE VE LA TARJETA? Con `MIN_GENTE` verificados, sí. Con menos, corre una semana desde `falta` (0: todavía nadie anotó que
 * bajó, así que la semana no empezó) y después se apaga. Apagarla no borra nada: al volver a ser cinco se ve la misma.
 */
export function porGente(n, falta, ahora) {
  const faltan = Math.max(0, MIN_GENTE - num(n)), hasta = faltan && falta ? falta + PLAZO_MS : 0;
  return { gente: num(n), pide: MIN_GENTE, faltan, hasta, prendida: !hasta || ahora < hasta };
}

// ── 🧱 las plantillas: sus lugares y qué se puede cambiar en cada una ──
const P = (x, y, t, lado, mas) => Object.assign(t ? { x, y, t, lado: lado || 'centro' } : { x, y, lado: lado || 'centro' }, mas);
/** Un lugar chico donde el Líder elige qué va: su caja, su lado y con qué nace (`''`: vacío). `fijo`: no puede quedar vacío. */
const H = (x, y, w, h, lado, nace, mas) => ({ x, y, w, h, lado, nace, ...mas });
/**
 * Lo que no dice una plantilla va como en `desdePlantilla()`. En todas manda la cara, y `suyas` dice la forma de las seis.
 *   · `turnos`: piezas que se pueden cambiar de lugar entre ellas. El LUGAR conserva su tamaño, su placa y su color: el que
 *     entra se viste como el que salió, y así la tarjeta sigue siendo la misma
 *   · `pila`: renglones seguidos que pueden cambiar de orden (lo que va en el mismo renglón se mueve junto)
 *   · `bandas`: partes que se dan vuelta de izquierda a derecha
 *   · `tag`: dónde nace el TAG y con qué forma; `ancla`: el renglón que no se mueve cuando el TAG abre el suyo
 *   · `huecos`: `h0`, `h1`… en el orden de la lista; se nombran así también en `pila` y en `bandas`
 */
export const PLANTILLAS = {
  portada: { nombre: 'Portada', silueta: 'recta', fondo: 'liso', escena: 'mercado', marco: 'ninguno', textura: 'ninguna',
    piezas: { foto: P(0, 0, 'fondo'), ovr: P(0, 0, 'm', 'centro', { piel: 'bloque' }), logo: P(9, 0, 'c', 'der', { piel: 'redondo' }), rapero: P(0, 9, 'x', 'izq'), nombre: P(0, 12, 'm', 'izq', { tinta: 'acento' }), suyas: P(0, 14) },
    huecos: [H(8, 12, 4, 2, 'der', 'rol'), H(0, 3, 3, 2, 'centro', '')], turnos: [['ovr', 'logo'], ['rapero', 'nombre']], pila: [['rapero'], ['nombre', 'h0'], ['suyas']] },
  cartel: { nombre: 'Cartel', ancla: 11, tag: ['bajo', 'papel'], silueta: 'rasgada', fondo: 'liso', marco: 'ninguno', textura: 'ninguna',
    piezas: { foto: P(0, 0, 'fondo', 'centro', { piel: 'rasgada' }), ovr: P(0, 0, 'm', 'centro', { piel: 'bloque' }), logo: P(9, 0, 'c', 'der', { piel: 'blanco' }), rapero: P(0, 8, 'x', 'centro', { piel: 'cinta', giro: -2 }), nombre: P(0, 11, 'g'), suyas: P(0, 14) },
    huecos: [H(3, 13, 6, 1, 'centro', 'rol'), H(0, 3, 3, 2, 'centro', '')], turnos: [['ovr', 'logo'], ['rapero', 'nombre']], pila: [['nombre'], ['h0'], ['suyas']] },
  entrada: { nombre: 'Entrada', ancla: 11, tag: ['bajo', 'ticket'], silueta: 'entrada', fondo: 'corte', marco: 'talon', textura: 'ninguna',
    piezas: { foto: P(0, 0, 'q', 'izq', { piel: 'borde' }), ovr: P(9, 0, 'm', 'centro'), logo: P(9, 3, 'c', 'centro', { piel: 'redondo' }), rapero: P(1, 9, 'm', 'izq'), nombre: P(1, 12, 'm', 'izq', { tinta: 'acento' }), suyas: P(0, 14) },
    huecos: [H(1, 11, 6, 1, 'izq', 'rol')], turnos: [['ovr', 'logo'], ['rapero', 'nombre']], pila: [['nombre'], ['suyas']], bandas: [['foto', 'ovr', 'logo'], ['rapero', 'h0', 'nombre']] },
  retrato: { nombre: 'Retrato', tag: ['sobre', 'sesgada'], silueta: 'diagonal', fondo: 'diagonal', escena: 'plaza', marco: 'barras', textura: 'ninguna',
    piezas: { foto: P(4, 1, 'g', 'der', { piel: 'fundida' }), ovr: P(0, 1, 'm', 'izq'), logo: P(0, 6, 'c', 'izq', { piel: 'pegatina' }), rapero: P(0, 9, 'g', 'izq'), nombre: P(0, 11, 'm', 'izq', { piel: 'papel' }), suyas: P(0, 13) },
    huecos: [H(0, 4, 3, 2, 'izq', 'rango'), H(8, 11, 4, 2, 'der', 'rol')], turnos: [['ovr', 'logo'], ['rapero', 'nombre']], pila: [['rapero'], ['nombre', 'h1'], ['suyas']], bandas: [['foto', 'ovr', 'h0', 'logo']] },
  pared: { nombre: 'Pared pintada', tag: ['foto', 'cinta'], silueta: 'recta', fondo: 'rasgado', textura: 'ladrillo', marco: 'fino', letra: 'sombra',
    piezas: { nombre: P(0, 0, 'x', 'centro', { tinta: 'acento', giro: -2 }), foto: P(0, 3, 'g', 'izq', { piel: 'papel', giro: -2 }), ovr: P(8, 3, 'g', 'centro'), logo: P(8.5, 7, 'c', 'centro', { piel: 'pegatina' }), rapero: P(0, 11, 'x', 'izq'), suyas: P(0, 14) },
    turnos: [['nombre', 'rapero'], ['ovr', 'logo']], pila: [['rapero'], ['suyas']], bandas: [['foto', 'ovr', 'logo']] },
  clasica: { nombre: 'Clásica', silueta: 'recta', letra: 'gruesa',
    piezas: { ovr: P(0, 0, 'm', 'izq'), logo: P(0, 3, 'c', 'izq'), foto: P(3, 0, 'q', 'der'), rapero: P(0, 9, 'g'), suyas: P(0, 11), nombre: P(0, 14, 'g', 'centro', { piel: 'pleno' }) },
    huecos: [H(0, 6, 3, 2, 'izq', 'pais'), H(3, 13, 6, 1, 'centro', 'rol')], turnos: [['ovr', 'logo'], ['rapero', 'nombre']], pila: [['rapero'], ['suyas']], bandas: [['ovr', 'logo', 'h0', 'foto']] },
  lateral: { nombre: 'De costado', tag: ['foto', 'punta'], silueta: 'biselada', marco: 'fino', textura: 'ninguna', suyas: 'columna',
    piezas: { suyas: P(0, 2, '', 'centro', { piel: 'pleno' }), foto: P(3, 0, 'q', 'der', { piel: 'borde' }), ovr: P(3, 9, 'g', 'izq'), logo: P(8, 9, 'c', 'der'), rapero: P(3, 12, 'm', 'izq'), nombre: P(3, 14, 'm', 'izq', { tinta: 'acento' }) },
    turnos: [['ovr', 'logo'], ['rapero', 'nombre']], pila: [['ovr', 'logo'], ['rapero'], ['nombre']], bandas: [['suyas', 'foto', 'ovr', 'logo', 'rapero', 'nombre']] },
  numero: { nombre: 'El número manda', tag: ['bajo', 'bloque'], silueta: 'pico', fondo: 'liso', suyas: 'tres',
    piezas: { ovr: P(0, 0, 'x', 'centro'), nombre: P(0, 5, 'b', 'centro', { tinta: 'acento' }), foto: P(6, 0, 'a', 'der', { piel: 'borde' }), rapero: P(0, 8, 'g', 'centro', { piel: 'pleno' }), logo: P(1.5, 11, 'c', 'centro'), suyas: P(5, 11) },
    huecos: [H(0, 7, 6, 1, 'centro', 'rol')], pila: [['ovr'], ['nombre'], ['h0']], bandas: [['ovr', 'nombre', 'h0', 'foto'], ['logo', 'suyas']] },
  mural: { nombre: 'Mural', silueta: 'recta', fondo: 'disco',
    piezas: { logo: P(0, 0, 'fondo'), ovr: P(0, 0, 'm', 'izq'), foto: P(3, 0, 'q', 'der', { piel: 'escudo' }), nombre: P(0, 9, 'g', 'centro', { tinta: 'acento' }), rapero: P(0, 11, 'x'), suyas: P(0, 14) },
    huecos: [H(0, 3, 3, 3, 'izq', 'rango'), H(0, 6, 3, 2, 'izq', 'pais')], turnos: [['nombre', 'rapero']], pila: [['nombre'], ['rapero'], ['suyas']], bandas: [['ovr', 'h0', 'h1', 'foto']] },
  equipo: { nombre: 'Con los compañeros', silueta: 'rasgada', marco: 'ninguno', escena: 'lluvia', fondo: 'liso',
    piezas: { ovr: P(0, 0, 'g', 'izq'), logo: P(0, 3, 'c', 'izq', { piel: 'redondo' }), foto: P(4, 0, 'l', 'der', { piel: 'blanco' }), rapero: P(0, 9, 'x'), nombre: P(0, 12, 'g', 'centro', { tinta: 'acento' }), suyas: P(0, 14) },
    huecos: [H(0, 6, 12, 3, 'centro', 'gente', { fijo: true })], turnos: [['ovr', 'logo'], ['rapero', 'nombre']], pila: [['rapero'], ['nombre'], ['suyas']], bandas: [['ovr', 'logo', 'foto']] },
  bandera: { nombre: 'Bandera', silueta: 'recta', fondo: 'aspa', textura: 'ninguna',
    piezas: { foto: P(0, 0, 'x', 'centro', { piel: 'rasgada' }), rapero: P(0, 9, 'm', 'izq'), ovr: P(9, 9, 'm', 'centro'), logo: P(0, 11, 'c', 'izq'), nombre: P(3, 12, 'm', 'izq', { tinta: 'acento' }), suyas: P(0, 14) },
    huecos: [H(3, 11, 4, 1, 'izq', 'rol')], turnos: [['ovr', 'logo'], ['rapero', 'nombre']], bandas: [['rapero', 'ovr', 'logo', 'h0', 'nombre']] },
  // de un lado, él; del otro, su crew; y su nombre los une
  mitad: { nombre: 'Mitad y mitad', silueta: 'muesca', fondo: 'partido', marco: 'fino', letra: 'gruesa', textura: 'ninguna', suyas: 'tres',
    piezas: { foto: P(0, 0, 'a', 'izq', { piel: 'borde' }), logo: P(6.5, 1, 'm', 'centro', { piel: 'redondo' }), nombre: P(6, 6, 'b', 'centro'), rapero: P(0, 8, 'g', 'centro', { piel: 'pleno' }), ovr: P(0, 10, 'x', 'centro'), suyas: P(6, 11) },
    bandas: [['foto', 'logo', 'nombre'], ['ovr', 'suyas']] },
  // los tres que dibujó el remake el 27/12/2026: la tela de la tribuna, la etiqueta que se pega en el poste y el mural en la cortina de un local
  tribuna: { nombre: 'Tira de tribuna', tag: ['foto', 'parche'], silueta: 'tela', fondo: 'liso', marco: 'costura', textura: 'tela', letra: 'llena', suyas: 'tres',
    piezas: { nombre: P(0, 1, 'v', 'centro', { piel: 'pleno' }), foto: P(4, 0, 'l', 'centro', { piel: 'parche' }), ovr: P(4, 6, 'm', 'izq'), logo: P(8, 6, 'c', 'der', { piel: 'parche' }), rapero: P(4, 9, 'm', 'izq'), suyas: P(5, 11) },
    turnos: [['ovr', 'logo']], pila: [['foto'], ['ovr', 'logo'], ['rapero']], bandas: [['nombre', 'foto', 'ovr', 'logo', 'rapero', 'suyas']] },
  hola: { nombre: 'Hola, soy de', silueta: 'etiqueta', fondo: 'liso', marco: 'pegatina', textura: 'ninguna', letra: 'marcador',
    piezas: { hola: P(0, 0, 'm', 'centro', { piel: 'pleno' }), nombre: P(0, 1, 'x', 'centro', { piel: 'pleno' }), foto: P(0, 4, 'l', 'izq', { piel: 'borde' }), ovr: P(8, 4, 'g', 'centro'), logo: P(8.5, 7, 'c', 'centro', { piel: 'pegatina' }), rapero: P(0, 10, 'x', 'centro', { giro: -2 }), suyas: P(0, 13, '', 'centro', { piel: 'pleno' }) },
    huecos: [H(0, 15, 6, 1, 'izq', 'rol', { fijo: true, piel: 'pleno' })], turnos: [['ovr', 'logo']], bandas: [['foto', 'ovr', 'logo']] },
  persiana: { nombre: 'La persiana', ancla: 5, tag: ['foto', 'cinta'], silueta: 'recta', fondo: 'persiana', marco: 'riel', textura: 'ninguna', letra: 'llena', suyas: 'grilla',
    piezas: { logo: P(1, 0, 'm', 'centro', { piel: 'blanco' }), ovr: P(6, 0, 'x', 'centro'), nombre: P(0, 5, 'g', 'centro', { piel: 'pleno' }), suyas: P(0, 7, '', 'izq'), foto: P(4, 7, 'l', 'der', { piel: 'papel', giro: 2 }), rapero: P(0, 13, 'x', 'izq') },
    turnos: [['nombre', 'rapero']], bandas: [['logo', 'ovr'], ['suyas', 'foto']] },
};
/** Dónde nace el TAG en una plantilla y con qué forma. */
const tagDe = (m) => ({ lugar: (m.tag || [])[0] || (m.piezas.foto.t === 'fondo' ? 'sobre' : 'foto'), forma: (m.tag || [])[1] || 'pastilla' });
const VUELTA = { izq: 'der', der: 'izq', centro: 'centro' };
/** Los tamaños de una pieza que entran en un lugar, del más grande al más chico. */
const entran = (que, w, h) => Object.entries(PIEZAS[que] || {}).filter(([t, m]) => t !== 'fondo' && t !== 'v' && m[0] <= w && m[1] <= h).sort((a, b) => b[1][0] * b[1][1] - a[1][0] * a[1][1]).map(([t]) => t);
/** Lo que puede ir en un hueco: las piezas que no van siempre y entran ahí. Las cifras de la crew, si caben dos: con una sola, su rótulo no se lee. */
export const paraHueco = (h) => Object.keys(PIEZAS).filter((q) => !OBLIGATORIAS.includes(q) && q !== 'hola' && (q === 'cifras' ? h.w >= 6 && h.h >= 2 : entran(q, h.w, h.h).length > 0));
/** Cuántas cifras de la crew entran en un hueco. */
export const cifrasEn = (h) => Math.min(4, Math.floor(h.w / 3));
const molde = (carta) => PLANTILLAS[carta.molde];
const laPila = (m) => m.pila || [], losHuecos = (m) => m.huecos || [], losTurnos = (m) => m.turnos || [], lasBandas = (m) => m.bandas || [];
/** Los lugares de esta tarjeta, ya en su orden y dados vuelta: `{nombre: {x, y, w, h, lado, …}}`. */
function lugares(carta) {
  const m = molde(carta), L = {}, base = { piezas: m.piezas, suyas: { cuales: SEIS, forma: m.suyas || 'fila' } };
  for (const [q, p] of Object.entries(m.piezas)) { const t = tamano(base, q); L[q] = { ...p, w: t[0], h: t[1] }; }
  losHuecos(m).forEach((h, i) => { L['h' + i] = { ...h }; });
  // los renglones, en el orden elegido: el primero arranca donde arrancaba la pila
  const filas = laPila(m).map((qs) => { const y = Math.min(...qs.map((q) => L[q].y)); return { qs, y, h: Math.max(...qs.map((q) => L[q].y + L[q].h)) - y }; });
  let y = filas.length ? Math.min(...filas.map((f) => f.y)) : 0;
  for (const i of carta.filas) { const f = filas[i]; for (const q of f.qs) L[q].y += y - f.y; y += f.h; }
  lasBandas(m).forEach((qs, i) => { if (carta.vueltas[i]) for (const q of qs) Object.assign(L[q], { x: COLS - L[q].x - L[q].w, lado: VUELTA[L[q].lado] }); });
  return L;
}
/**
 * 🧱 DE LAS ELECCIONES A LA TARJETA: `piezas` (dónde va cada una, su tamaño y cómo va puesta), siempre calculadas desde la
 * plantilla. `carta` trae `molde`, `turnos` (quién va en cada lugar), `filas` (el orden de los renglones), `vueltas` (qué partes
 * están dadas vuelta), `huecos` (qué va en cada uno) y `ropa` (la placa y el color que eligió el Líder).
 */
export function armar(carta) {
  const m = molde(carta), suyas = { cuales: SEIS.slice(), forma: m.suyas || 'fila' }, L = lugares(carta);
  // quién va en cada lugar
  const va = Object.fromEntries(Object.keys(m.piezas).map((q) => [q, q]));
  losTurnos(m).forEach((ls, i) => ls.forEach((l, j) => { va[l] = carta.turnos[i][j]; }));
  losHuecos(m).forEach((h, i) => { if (carta.huecos[i]) va['h' + i] = carta.huecos[i]; });
  const cifras = { cuales: carta.cifras.cuales.slice(), forma: 'fila' }, piezas = {};
  for (const [l, q] of Object.entries(va)) {
    const c = L[l], p = { x: c.x, y: c.y, lado: c.lado }, w = (carta.ropa || {})[q] || {};
    if (!esBloque(q)) p.t = l === q ? c.t : entran(q, c.w, c.h)[0];
    if (l !== q) {
      const t = esBloque(q) ? [cifras.cuales.length * 3, 2] : PIEZAS[q][p.t];
      p.x += p.lado === 'izq' ? 0 : p.lado === 'der' ? c.w - t[0] : (c.w - t[0]) / 2; p.y += (c.h - t[1]) / 2;
    }
    const piel = w.piel || (tiene(pielesDe(q), c.piel) ? c.piel : ''), tinta = w.tinta || c.tinta;
    if (piel && piel !== 'suelta') p.piel = piel;
    if (tinta && tinta !== tintaDe(q)) p.tinta = tinta;
    if (c.giro) p.giro = c.giro;
    piezas[q] = p;
  }
  // se dibujan en el orden del catálogo: «Hola, soy de» va encima de la franja de la crew
  const out = Object.assign({}, carta, { suyas, cifras, piezas: Object.fromEntries(Object.keys(PIEZAS).filter((q) => piezas[q]).map((q) => [q, piezas[q]])) });
  // 🏷️ si el lugar del TAG se cerró (otra forma, otro orden), pasa al primero que esté abierto
  if (out.tag && tagCerrado(out, out.tag.lugar)) { const l = Object.keys(LUGARES_TAG).find((x) => !tagCerrado(out, x)); if (l) out.tag = { ...out.tag, lugar: l }; }
  if (ladoCerrado(out, out.estilos)) out.estilos = out.estilos === 'izq' ? 'der' : 'izq';
  return out;
}
/** 🎭 Los estilos de juego van en uno de dos lados, siempre a la altura de la Temporada (Dlx, 27/12/2026: «que también tenga la
 *  opción de mover los playstyles de lado… lados fijos»). El alto que ocupan, en píxeles: lo cuida la prueba. */
export const LADOS_ESTILOS = { der: 'A la derecha', izq: 'A la izquierda' };
export const ESTILOS_ZONA = [149, 294];
/**
 * Qué pieza cierra ese lado, o `''`: una columna angosta de cifras y el nombre de costado no se leen con los estilos encima. Si
 * el Líder da vuelta esa parte, los estilos se pasan solos al otro lado: nunca hay una columna de cada lado.
 */
export function ladoCerrado(carta, lado) {
  return ['suyas', 'nombre'].find((q) => {
    const b = caja(carta, q); if (!b || b.w > 4 || (q === 'nombre' && carta.piezas.nombre.t !== 'v')) return false;
    const r = enPixeles(b, NORMAL.concat(franja(carta))); return (lado === 'izq' ? b.x === 0 : b.x + b.w === COLS) && r.y < ESTILOS_ZONA[1] && r.y + r.h > ESTILOS_ZONA[0];
  }) || '';
}
const con = (carta, x) => armar(Object.assign({}, carta, x));

/** Las combinaciones de color para arrancar: fondo, segundo fondo, letra, acento y marco. */
export const PALETAS = {
  liga: ['101014', '2a0f22', 'f6f6f6', 'ff4d9d', 'e41373'], verde: ['0b0b0c', '0b4a40', 'f6f6f6', '4fd6ba', '29b298'], magenta: ['8f0a47', '14060d', 'ffffff', 'ffb3d3', 'f6f6f6'],
  cartel: ['f3f3f0', 'd9d8d0', '0b0b0c', 'b00d57', '0b0b0c'], oro: ['14110a', '3a2c08', 'fff6dc', 'f2b705', 'c9a227'], mar: ['07222b', '0c3d49', 'effbff', '5fc8c0', '29b298'],
  sangre: ['1c070a', '4a0f16', 'fff1f0', 'ff8a80', 'e5484d'], papel: ['f3ecdc', 'e0d3b8', '1a1712', '8a1c2f', '1a1712'], noche: ['0b0f24', '1f2a5c', 'f2f4ff', '9fb4ff', '9b5cff'],
  brasa: ['17100c', '5a2206', 'fff4ea', 'ff9a4d', 'ff7a1a'], selva: ['0c1a10', '1f4422', 'f3ffe9', '9be22d', '5f9a1c'], acero: ['15181c', '39424c', 'ffffff', 'c9d6e2', 'b8bcc4'],
  uva: ['160a26', '3b1a66', 'f8f2ff', 'd3a6ff', '9b5cff'], cielo: ['e9f4fb', 'c3dff0', '0c1c2a', '0b5a8a', '0c1c2a'],
};
/**
 * 🎨 EL COLOR DE LA CREW: de uno solo salen cuatro juegos de colores que se leen siempre (`[fondo, segundo fondo, letra, acento,
 * marco]`, como `PALETAS`). Antes se elegían los cinco sueltos, y era la manera más fácil de que quedara fea.
 */
export function deUnColor(hex) {
  const N = '050508', B = 'ffffff', L = 'f6f6f6';
  // cada fondo cuenta como se ve de verdad: solo, y con una foto o una escena asomando por debajo
  const velado = (f) => [f, mezcla(B, f, VELO_FOTO), mezcla('000000', f, VELO_FOTO), ...Object.values(ESCENAS).filter((e) => e[2]).map((e) => mezcla(e[2], f, VELOS[3])), mezcla(N, f, VELOS[3])];
  const lee = (c, min, fs) => fs.flatMap(velado).every((f) => contraste(c, f) >= min);
  // el primero que se lee, yendo de a poco del color hacia el blanco o hacia el negro
  const hasta = (de, hacia, min, fs) => { for (let k = 0; k < 1; k += 0.04) { const c = mezcla(de, hacia, k); if (lee(c, min, fs)) return c; } return hacia; };
  // y el fondo con más color en el que esa letra todavía se lee
  const fondo = (base, cuanto, letra) => { for (let k = cuanto; k > 0; k -= 0.03) { const f = mezcla(base, hex, k); if (lee(letra, CONTRASTE_TEXTO, [f])) return f; } return base; };
  const juego = (fs, texto, hacia, marco) => [fs[0], fs[1], texto, hasta(hex, hacia, CONTRASTE_ACENTO + 0.6, fs), marco || hex];
  const clara = contraste(hex, N) > contraste(hex, L), letra = clara ? N : L, llena = fondo(clara ? B : N, 1, letra);
  return { negra: juego(['0b0b0d', fondo('0b0b0d', 0.22, L)], L, B), honda: juego([fondo(N, 0.16, L), fondo(N, 0.42, L)], L, B),
    llena: [llena, mezcla(llena, clara ? B : N, 0.28), letra, mezcla(letra, llena, 0.06), letra], papel: juego([fondo(B, 0.06, '0b0b0d'), fondo(B, 0.2, '0b0b0d')], '0b0b0d', N, hasta(hex, N, 3, ['ffffff'])) };
}
export const colores = (p) => ({ a: p[0], b: p[1], texto: p[2], acento: p[3], cmarco: p[4] });
/** Una tarjeta lista para tocar, de una plantilla y una paleta (su nombre, o los cinco colores). */
export function desdePlantilla(cual, paleta) {
  const k = tiene(PLANTILLAS, cual) ? cual : 'portada', t = PLANTILLAS[k], c = Array.isArray(paleta) ? paleta : PALETAS[tiene(PALETAS, paleta) ? paleta : 'liga'];
  const carta = armar({ v: 2, molde: k, silueta: t.silueta, fondo: t.fondo || 'degradado', escena: t.escena || 'ninguna', textura: t.textura || 'puntos', marco: t.marco || 'fino', letra: t.letra || 'condensada', efecto: 'ninguno',
    ...colores(c), fuerza: 1, velo: 3, frase: '', turnos: losTurnos(t).map((x) => x.slice()), filas: laPila(t).map((_, i) => i), vueltas: lasBandas(t).map(() => 0), huecos: losHuecos(t).map((h) => h.nace), estilos: 'der', tag: tagDe(t), ropa: {}, cifras: { cuales: [], forma: 'fila' } });
  return t.escena ? conEscena(carta, t.escena) : carta;
}
/** Con esa escena detrás, y el velo más claro con el que la letra se lee: la foto se tiene que ver. */
export function conEscena(carta, escena) {
  const c = (velo) => con(carta, { escena, velo, fuerza: escena === 'ninguna' ? carta.fuerza : 1 });
  return c([1, 2, 3].find((v) => !noSeLee(c(v)).length) || 3);
}
/** Una opción de una lista puesta en la tarjeta. */
export const con1 = (carta, lista, k) => (lista === 'escena' ? conEscena(carta, k) : con(carta, lista === 'fondo' && carta.escena !== 'ninguna' ? { fondo: k, escena: 'ninguna' } : { [lista]: k }));
/** Lo que una elección cierra, dicho para quien arma la tarjeta: `''` si ahí no cierra nada. */
export function avisoDe(carta, lista) {
  const e = carta.escena !== 'ninguna';
  return lista === 'fondo' && e ? 'Con una escena puesta el fondo no se ve: si eliges uno, la escena se quita.' : lista === 'textura' && e ? 'Con una escena puesta la textura va suave.'
    : lista === 'marco' && carta.molde !== 'entrada' ? 'La línea de corte sólo se abre con la plantilla Entrada.' : '';
}
/** 💡 Los conjuntos que se sugieren: escena o fondo, textura, marco y letra que ya se probaron juntos. */
const CONJUNTOS = [
  ['De noche en la plaza', { escena: 'plaza', textura: 'ninguna', marco: 'barras', letra: 'condensada' }], ['Muro pintado', { fondo: 'rasgado', textura: 'ladrillo', marco: 'fino', letra: 'sombra' }],
  ['Luces del mercado', { escena: 'mercado', textura: 'ninguna', marco: 'ninguno', letra: 'gruesa' }], ['Afiche de batalla', { fondo: 'diagonal', textura: 'ninguna', marco: 'grueso', letra: 'llena' }],
  ['Bajo la lluvia', { escena: 'lluvia', textura: 'ninguna', marco: 'fino', letra: 'angosta' }], ['Tela de tribuna', { fondo: 'franja', textura: 'tela', marco: 'costura', letra: 'llena' }],
  ['Libreta de rimas', { escena: 'libreta', textura: 'ninguna', marco: 'ninguno', letra: 'marcador' }], ['Escudo de club', { fondo: 'disco', textura: 'puntos', marco: 'doble', letra: 'gruesa' }],
  ['Sesión de estudio', { escena: 'estudio', textura: 'ninguna', marco: 'interior', letra: 'ancha' }], ['Persiana cerrada', { fondo: 'persiana', textura: 'ninguna', marco: 'riel', letra: 'llena' }],
  ['Luna llena', { escena: 'luna', textura: 'ninguna', marco: 'punteado', letra: 'inclinada' }], ['Dos esquinas', { fondo: 'aspa', textura: 'ninguna', marco: 'grueso', letra: 'gruesa' }],
  ['Último metro', { escena: 'metro', textura: 'ninguna', marco: 'neon', letra: 'inclinada' }], ['Micrófono abierto', { escena: 'microfono', textura: 'ninguna', marco: 'remaches', letra: 'condensada' }],
  ['Brochazo', { fondo: 'brochazo', textura: 'salpicado', marco: 'ninguno', letra: 'marcador' }], ['Rayos de campeón', { fondo: 'rayos', textura: 'ninguna', marco: 'metal', letra: 'doble' }],
];
/**
 * 💡 MANERAS DE ARMARLA (Dlx, 27/12/2026: «que quizás sugiera maneras»): seis tarjetas listas desde la de ahora, con su
 * plantilla y sus colores. Cada una trae un conjunto y un cambio de lugar, y sólo usa lo que la crew ya abrió.
 * `tanda`: 0, 1, 2… para pedir otras. Siempre las mismas para la misma tarjeta.
 */
export function sugerencias(carta, m, tanda = 0) {
  const abiertos = CONJUNTOS.filter(([, x]) => Object.entries(x).every(([l, k]) => abierto(l, k, m)) && Object.entries(x).some(([l, k]) => carta[l] !== k));
  const qs = Object.keys(carta.piezas), cambios = [['Todo en su lugar', carta]];
  qs.forEach((a, i) => qs.slice(i + 1).forEach((b) => { const n = intercambiar(carta, a, b); if (n && !cambios.some((c) => JSON.stringify(c[1].piezas) === JSON.stringify(n.piezas))) cambios.push([NOMBRE_PIEZA[a] + ' ⇄ ' + NOMBRE_PIEZA[b], n]); }));
  const otro = con(carta, { estilos: carta.estilos === 'izq' ? 'der' : 'izq' });
  if (otro.estilos !== carta.estilos) cambios.push(['Los estilos, ' + LADOS_ESTILOS[otro.estilos].toLowerCase(), otro]);
  // 🏷️ y el TAG en otro lugar, con otra forma
  const fs = Object.keys(FORMAS_TAG);
  Object.keys(LUGARES_TAG).forEach((l, i) => { if (l !== carta.tag.lugar && !tagCerrado(carta, l)) cambios.push(['El TAG, ' + LUGARES_TAG[l].toLowerCase(), con(carta, { tag: { lugar: l, forma: fs[(fs.indexOf(carta.tag.forma) + 1 + i) % fs.length] } })]); });
  const out = [];
  for (let i = 0; i < abiertos.length && out.length < 6; i++) {
    const n = tanda * 6 + i, [nombre, x] = abiertos[n % abiertos.length], [que, base] = cambios[(n * 5 + tanda) % cambios.length];
    const c = x.escena ? conEscena(con(base, x), x.escena) : con(base, { ...x, escena: 'ninguna' });
    if (cartaValida(c).carta) out.push({ nombre, que, carta: c });
  }
  return out;
}
/** 🎲 Una al azar, sólo con lo que la crew ya abrió. `r`: de 0 a 1 (para las pruebas). */
export function alAzar(m, r = Math.random) {
  const de = (xs) => xs[Math.floor(r() * xs.length)];
  let c = desdePlantilla(de(Object.keys(PLANTILLAS)), de(Object.keys(PALETAS)));
  for (const l of ['silueta', 'fondo', 'escena', 'textura', 'marco', 'letra', 'efecto']) if (r() < 0.6) c = con1(c, l, de(Object.keys(LISTAS[l]).filter((k) => abierto(l, k, m) && vaCon(c.molde, l, k))));
  if (r() < 0.4) c = con(c, { estilos: 'izq' });
  c = con(c, { tag: { lugar: de(Object.keys(LUGARES_TAG).filter((l) => !tagCerrado(c, l))) || c.tag.lugar, forma: de(Object.keys(FORMAS_TAG)) } });
  for (let i = 0; i < 3; i++) { const q = de(Object.keys(c.piezas)), xs = cambiaCon(c, q); if (xs.length) c = intercambiar(c, q, de(xs)); }
  // si con esos colores no se lee, sin la escena: las paletas se leen solas
  return noSeLee(c).length ? con1(c, 'escena', 'ninguna') : c;
}

// ── 🔀 tocar la tarjeta: cada una devuelve otra, así deshacer es guardar la anterior ──
const lugarDe = (carta, que) => { const m = molde(carta); for (const [i, t] of carta.turnos.entries()) if (t.includes(que)) return losTurnos(m)[i][t.indexOf(que)]; const h = carta.huecos.indexOf(que); return h >= 0 ? 'h' + h : que; };
const trueque = (xs, i, j) => { const o = xs.slice(); [o[i], o[j]] = [o[j], o[i]]; return o; };
/** La parte que se da vuelta donde está esa pieza, o -1. */
export const bandaDe = (carta, que) => lasBandas(molde(carta)).findIndex((b) => b.includes(lugarDe(carta, que)));
/** ↔️ Da vuelta la parte de la tarjeta donde está esa pieza, o `null` si la plantilla no lo deja. */
export function darVuelta(carta, que) {
  const i = bandaDe(carta, que);
  return i < 0 ? null : con(carta, { vueltas: carta.vueltas.map((v, j) => (j === i ? 1 - v : v)) });
}
/**
 * 🔀 DOS PIEZAS CAMBIAN DE LUGAR, o `null` si en esta plantilla no van. En orden: las de un mismo turno se cambian; dos huecos,
 * si cada una entra en el del otro; dos renglones cambian de orden; y si están una a cada lado, esa parte se da vuelta.
 */
export function intercambiar(carta, a, b) {
  if (a === b || !carta.piezas[a] || !carta.piezas[b]) return null;
  const m = molde(carta), la = lugarDe(carta, a), lb = lugarDe(carta, b), i = carta.turnos.findIndex((t) => t.includes(a) && t.includes(b));
  if (i >= 0) return con(carta, { turnos: carta.turnos.map((t, j) => (j === i ? trueque(t, t.indexOf(a), t.indexOf(b)) : t)) });
  const ha = carta.huecos.indexOf(a), hb = carta.huecos.indexOf(b), hs = losHuecos(m);
  if (ha >= 0 && hb >= 0 && paraHueco(hs[ha]).includes(b) && paraHueco(hs[hb]).includes(a)) {
    const n = con(carta, { huecos: trueque(carta.huecos, ha, hb) });
    if (!problemas(n).length) return n;
  }
  // lo de un hueco que comparte renglón va con su renglón: por él no se mueve
  const fila = (l) => laPila(m).findIndex((f) => f.includes(l) && (f.length === 1 || !/^h\d$/.test(l))), fa = fila(la), fb = fila(lb);
  if (fa >= 0 && fb >= 0 && fa !== fb) return con(carta, { filas: trueque(carta.filas, carta.filas.indexOf(fa), carta.filas.indexOf(fb)) });
  const ca = caja(carta, a), cb = caja(carta, b), k = bandaDe(carta, a);
  return k >= 0 && k === bandaDe(carta, b) && (ca.x + ca.w <= cb.x || cb.x + cb.w <= ca.x) ? darVuelta(carta, a) : null;
}
/** Con cuáles puede cambiar de lugar una pieza: es lo que el editor enciende al tocarla. */
export const cambiaCon = (carta, que) => Object.keys(carta.piezas).filter((q) => intercambiar(carta, que, q));
/** Qué pieza hay en un punto de la cuadrícula (con decimales), o `''`. La foto o el logo de fondo, sólo si no hay otra. */
export function queHay(carta, x, y) {
  const q = sueltas(carta).find((k) => { const c = caja(carta, k); return x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h; });
  return q || ['foto', 'logo'].find((k) => esFondo(carta, k)) || '';
}
/** De un punto del dibujo (300 × 438) a la cuadrícula. */
export function enCuadros(px, py, aire = NORMAL) {
  const x = ((px - aire[0]) * COLS) / (ANCHO - aire[0] - aire[2]);
  // el renglón que lo contiene: con el TAG de por medio no todos miden lo mismo
  let f = 0;
  while (f < FILAS - 1 && py >= alturaDe(f + 1, aire, true)) f += 1;
  const y0 = alturaDe(f, aire, true);
  return [x, f + (py - y0) / (alturaDe(f + 1, aire, false) - y0)];
}
/** Los huecos de esta tarjeta: `{i, caja, fijo, va, puede, cifras}`, con lo que va hoy y lo que podría ir (lo ya puesto en otro no). */
export function huecosDe(carta) {
  const L = lugares(carta);
  return losHuecos(molde(carta)).map((h, i) => ({ i, caja: L['h' + i], fijo: !!h.fijo, cifras: cifrasEn(h), va: carta.huecos[i], puede: paraHueco(h).filter((q) => q === carta.huecos[i] || !carta.piezas[q]) }));
}
/** Pone una pieza en un hueco (`''`: lo vacía), o `null` si no va. Las cifras de la crew nacen con las que se eligieron, o con sus puntos. */
export function llenar(carta, i, que, cuales) {
  const h = losHuecos(molde(carta))[i];
  if (!h || (que ? !paraHueco(h).includes(que) || (carta.piezas[que] && carta.huecos[i] !== que) : h.fijo) || (que === 'frase' && !carta.frase)) return null;
  const cifras = que === 'cifras' ? { cuales: (cuales && cuales.length ? cuales : ['puntos', 'gente']).slice(0, cifrasEn(h)), forma: 'fila' } : carta.huecos[i] === 'cifras' ? { cuales: [], forma: 'fila' } : carta.cifras;
  return con(carta, { huecos: carta.huecos.map((x, j) => (j === i ? que : x)), cifras });
}
/** 🏷️ El TAG en otro lugar o con otra forma (`{lugar}`, `{forma}` o los dos), o `null` si ahí no va. */
export const ponerTag = (carta, x) => ((x.lugar && (!tiene(LUGARES_TAG, x.lugar) || tagCerrado(carta, x.lugar))) || (x.forma && !tiene(FORMAS_TAG, x.forma)) ? null : con(carta, { tag: { ...carta.tag, ...x } }));
/** Cómo va puesta una pieza: `{piel, tinta}`. `null` si en esta tarjeta no va, o si ya hay demasiadas placas. */
export function vestir(carta, que, x) {
  if (!carta.piezas[que] || (x.piel && !tiene(pielesEn(carta, que), x.piel)) || (x.tinta && SIN_TINTA.includes(que))) return null;
  const n = con(carta, { ropa: con0(carta.ropa, { [que]: con0(carta.ropa[que] || {}, x) }) });
  return sumadas(n) > PLACAS_MAX && sumadas(n) > sumadas(carta) ? null : n;
}
export { TEXTURAS, luz };
