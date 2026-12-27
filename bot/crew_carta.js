// 🃏 LA TARJETA DE CREW, DISEÑADA POR SU LÍDER (26/12/2026). Dlx: «que tengan completamente personalización sobre la
// tarjeta suya… que puedan modificar dónde van las estadísticas, en qué lado van las cosas, qué colores, qué texturas… y
// poco a poco vamos a añadir efectos… la única manera para que se haga eso es a través de los méritos, o de los rangos y
// de cómo trabaja una crew unida». Acá está la FUNCIÓN: qué se puede poner, dónde, qué se gana y cómo se valida. El
// dibujo está en web/src/crewcarta.jsx.
//
// 🧩 27/12/2026, Dlx: «que dan más opciones, más variedad… que combinen con la estética de los clubs… que los líderes puedan
// seleccionar y mover las cosas, o intercambiar lugares». Las escenas, la letra condensada, las placas de papel y de cinta y
// el logo en círculo son el idioma de la página de Crews del remake; `soltar()`, `empujar()` e `intercambiar()`, el mover.
//
// 🧑 ES LA TARJETA DE CADA RAPERO, NO LA DE LA CREW (27/12/2026, Dlx: «que aparezca el perfil del usuario, así como las demás
// tarjetas, y aparezca información de la crew, pero sea la cara del usuario y así demuestra que es participante»). El Líder
// diseña UN modelo y a cada miembro le sale con su foto, su nombre y sus cifras. Lo guardado no nombra a nadie: quién es lo
// dice quien la dibuja. Los compañeros (`gente`) son una pieza que se puede poner o no.
//
// CÓMO ES: la tarjeta es una cuadrícula de 12 columnas por 16 filas y cada pieza —la foto, el nombre, el logo, las cifras…—
// va donde el Líder la ponga, en el tamaño que elija. Tres reglas de forma, y nada más: ninguna pieza encima de otra, ninguna
// cortada por la silueta y ninguna tapando la cara. La foto, el OVR y el nombre del rapero, y el logo y el nombre de la crew,
// van siempre: sin ellos no se sabe de quién es ni de qué crew.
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
export const CIFRAS_MAX = 6;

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
  sigla: { c: [3, 1], m: [4, 2], g: [8, 4] },
  frase: { c: [6, 2], m: [8, 2], g: [12, 2] },
  gente: { c: [6, 2], m: [12, 2], l: [12, 3], g: [12, 4] },
  tier: { c: [3, 2], m: [4, 2], g: [6, 2] },
  puesto: { c: [3, 2], m: [4, 3], g: [6, 4] },
  figura: { c: [6, 2], m: [6, 3], g: [12, 3] },
  lider: { c: [6, 2], m: [6, 3], g: [12, 3] },
  banderas: { c: [4, 1], m: [6, 1], g: [12, 2] },
  racha: { c: [4, 1], m: [6, 1], g: [12, 2] },
  fundada: { c: [4, 1], m: [6, 1] },
  cifras: null, // su tamaño sale de cuántas son y de su forma: `tamano()`
};
export const NOMBRE_PIEZA = { foto: 'Su foto', ovr: 'Su OVR', rapero: 'Su nombre', suyas: 'Sus cifras', rol: 'Su rol', rango: 'Su rango', pais: 'Su país', desde: 'Desde cuándo está',
  logo: 'El logo', nombre: 'La crew', hola: '«Hola, soy de»', sigla: 'La sigla', frase: 'La frase', gente: 'Los compañeros', tier: 'El tier', puesto: 'El puesto', cifras: 'Las cifras',
  figura: 'La figura', lider: 'El Líder', banderas: 'Los países', racha: 'Las semanas unidas', fundada: 'La fundación' };
/** Las piezas que cambian con cada rapero: las demás salen iguales para toda la crew. */
export const DEL_RAPERO = ['foto', 'ovr', 'rapero', 'suyas', 'rol', 'rango', 'pais', 'desde'];
export const OBLIGATORIAS = ['foto', 'ovr', 'rapero', 'suyas', 'logo', 'nombre'];
/** 🔢 LAS SEIS DE LA TEMPORADA, con sus mismas siglas y en su orden (27/12/2026, Dlx: «al menos necesitamos eso»): van siempre. El
 *  Líder elige dónde y en qué forma, y puede sumar hasta dos más de `SUYAS`. */
export const SEIS = ['puntos', 'eventos', 'podios', 'misiones', 'racha', 'mw'];
export const SUYAS_MAX = 8;
export const ROL_CARTA = { lider: 'Líder', colider: 'Colíder', veterano: 'Veterano', miembro: 'Miembro' };
export const LADOS = ['izq', 'centro', 'der'];
/** Cómo va puesta cada pieza: la letra suelta o sobre una placa. El logo tiene las suyas. La letra de una placa la pone
 *  `sobre()`, así se lee siempre. */
export const PIELES = { suelta: 'Suelta', papel: 'Papel', bloque: 'Bloque', cinta: 'Cinta', linea: 'Subrayada', caja: 'Caja', pleno: 'De lado a lado' };
export const PIELES_LOGO = { suelta: 'Suelto', redondo: 'Círculo negro', blanco: 'Círculo blanco', pegatina: 'Pegatina', bloque: 'Sobre un bloque', parche: 'Parche cosido' };
export const PIELES_FOTO = { suelta: 'Entera', borde: 'Hasta el borde', fundida: 'Se deshace en puntos', redondo: 'Círculo negro', blanco: 'Círculo blanco', escudo: 'Con la forma del logo', papel: 'Foto pegada', rasgada: 'Papel roto', bloque: 'Sobre un bloque', parche: 'Parche cosido' };
export const pielesDe = (que) => (que === 'logo' ? PIELES_LOGO : que === 'foto' ? PIELES_FOTO : que === 'pais' ? { suelta: 'Suelta' } : que === 'tier' ? { suelta: 'Suelta' } : PIELES);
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
/** Las del rapero (`cifrasSuyas()`), en su propia pieza. */
export const SUYAS = {
  puntos: ['PTS', 'Sus puntos de la temporada'], eventos: ['EVT', 'En cuántos eventos compitió en la temporada'], podios: ['POD', 'Sus podios de la temporada'],
  misiones: ['MIS', 'Las misiones que cumplió en la temporada'], racha: ['RCH', 'Su racha de eventos: la de hoy y la más larga'], mw: ['MW', 'En el Most Wanted: a cuántos cazó y cuántas veces lo cazaron'],
  semana: ['Semana', 'Sus puntos de esta semana'],
  oros: ['Ganados', 'Los eventos que ganó'], duelos: ['Duelos', 'Los duelos que ganó'], porduelos: ['De duelos', 'Cuántos de sus duelos ganó, en porcentaje'],
  letra: ['Rango', 'Su letra del Competitivo'], lugar: ['En la crew', 'Su lugar en la crew, por puntos'], aporte: ['Aporte', 'Qué parte de los puntos de la crew hizo'], dias: ['Días', 'Hace cuántos días está en la crew'],
};
/** Las dos piezas de cifras y de qué catálogo sale cada una. */
export const BLOQUES = { cifras: CIFRAS, suyas: SUYAS };
/** El rótulo de una cifra: si la tarjeta lleva las dos piezas, lo que se repite («Puntos») dice cuál es de la crew. */
export const rotulo = (carta, que, k) => (que === 'cifras' && (carta.piezas || {}).suyas && (tiene(SUYAS, k) || k === 'puesto') ? BLOQUES[que][k][0] + ' crew' : BLOQUES[que][k][0]);
export const FORMAS_CIFRAS = ['fila', 'columna', 'grilla', 'tres', 'doble'];
/** Cuántas entran en un renglón: en las del rapero, las seis (sus siglas son cortas). */
export const EN_FILA = { cifras: 4, suyas: 6 };
const MAXIMO = { cifras: CIFRAS_MAX, suyas: SUYAS_MAX };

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
  if (!n) return null;
  return f === 'fila' ? [n <= 3 ? n * 3 : 12, 2] : f === 'columna' ? [3, n * 2] : f === 'doble' ? [12, Math.ceil(n / 3) * 2] : f === 'tres' ? [que === 'suyas' ? 6 : 9, Math.ceil(n / 3) * 2] : [que === 'suyas' ? 4 : 6, Math.ceil(n / 2) * 2];
}
/** La caja de una pieza en la cuadrícula: `{x, y, w, h}`. */
export function caja(carta, que) {
  const p = (carta.piezas || {})[que], t = tamano(carta, que);
  return p && t ? { x: p.x, y: p.y, w: t[0], h: t[1] } : null;
}
/** Y en píxeles de la tarjeta (300 × 438). La cuadrícula deja `AIRE` a los costados: es donde vive el marco. */
export const AIRE = 10;
export function enPixeles(c) {
  const cw = (ANCHO - AIRE * 2) / COLS, ch = (ALTO - AIRE * 2) / FILAS;
  return { x: AIRE + c.x * cw, y: AIRE + c.y * ch, w: c.w * cw, h: c.h * ch };
}
const esFondo = (carta, que) => ((carta.piezas || {})[que] || {}).t === 'fondo';
/** La foto que llega al borde (o se deshace antes) la corta la forma de la tarjeta, y así tiene que ser. */
const alBorde = (carta, que) => que === 'foto' && ['borde', 'fundida'].includes(((carta.piezas || {}).foto || {}).piel);
function adentro(poli, x, y) {
  let si = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const p = poli[i], q = poli[j];
    if ((p[1] > y) !== (q[1] > y) && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) si = !si;
  }
  return si;
}
/** ¿La silueta corta esta caja? Se mira el contorno de lo que se ve, con el aire que cada pieza deja a los lados. */
const CORTES = {};
export function seCorta(silueta, c) {
  // arrastrando se pregunta miles de veces por las mismas pocas cajas: cada una se mide una sola vez
  const de = CORTES[silueta] || (CORTES[silueta] = new Map()), k = ((c.x * 32 + c.y) * 32 + c.w) * 32 + c.h;
  if (!de.has(k)) de.set(k, corta(silueta, c));
  return de.get(k);
}
function corta(silueta, c) {
  const poli = SILUETAS[silueta], r = enPixeles(c), a = 2;
  const x0 = r.x + a, x1 = r.x + r.w - a, y0 = r.y + a, y1 = r.y + r.h - a;
  for (let i = 0; i <= 12; i++) {
    const x = x0 + ((x1 - x0) * i) / 12, y = y0 + ((y1 - y0) * i) / 12;
    if (!adentro(poli, x, y0) || !adentro(poli, x, y1) || !adentro(poli, x0, y) || !adentro(poli, x1, y)) return true;
  }
  return false;
}
/** Lo que está mal puesto: `[['choca', 'logo', 'nombre'], ['corta', 'sigla'], ['afuera', 'cifras'], ['tapa', 'rol']]`, o `[]`. */
export function problemas(carta) {
  const xs = Object.keys(carta.piezas || {}).filter((q) => !esFondo(carta, q)).map((q) => [q, caja(carta, q)]).filter((x) => x[1]);
  // de fondo va una sola: la foto o el logo
  const out = esFondo(carta, 'foto') && esFondo(carta, 'logo') ? [['choca', 'foto', 'logo']] : [];
  xs.forEach(([q, c], i) => {
    if (c.x < 0 || c.y < 0 || c.x + c.w > COLS || c.y + c.h > FILAS) { out.push(['afuera', q]); return; }
    if (!alBorde(carta, q) && seCorta(carta.silueta, c)) out.push(['corta', q]);
    if (esFondo(carta, 'foto') && encima(c, CARA)) out.push(['tapa', q]);
    for (const [q2, d] of xs.slice(i + 1)) if (c.x < d.x + d.w && d.x < c.x + c.w && c.y < d.y + d.h && d.y < c.y + c.h) out.push(['choca', q, q2]);
  });
  return out;
}
/** El lugar libre más cercano a `(x, y)` donde la pieza entra sin chocar ni cortarse, o `null` si no hay. */
export function lugarLibre(carta, que, x, y) {
  let mejor = null, dist = Infinity;
  const t = tamano(carta, que);
  if (!t) return null;
  // se miran sólo ésta y las demás, una vez cada una: con `problemas()` entero, soltar una pieza tardaba demasiado
  const otras = sueltas(carta).filter((q) => q !== que).map((q) => caja(carta, q)).concat(esFondo(carta, 'foto') ? [CARA] : []);
  const borde = alBorde(carta, que);
  for (let f = 0; f + t[1] <= FILAS; f++) {
    for (let c = 0; c + t[0] <= COLS; c++) {
      const d = (c - x) * (c - x) + (f - y) * (f - y), k = { x: c, y: f, w: t[0], h: t[1] };
      if (d >= dist || otras.some((o) => encima(k, o)) || (!borde && seCorta(carta.silueta, k))) continue;
      mejor = [c, f]; dist = d;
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
  for (const q of Object.keys(BLOQUES)) {
    const cs = d[q] && Array.isArray(d[q].cuales) ? d[q].cuales : [], forma = (d[q] && d[q].forma) || 'fila';
    if (cs.length > MAXIMO[q] || new Set(cs).size !== cs.length || !cs.every((x) => tiene(BLOQUES[q], x)) || !FORMAS_CIFRAS.includes(forma)) return { error: 'carta', cual: q };
    if (q === 'suyas' && !SEIS.every((x) => cs.includes(x))) return { error: 'falta_pieza', cual: q };
    if (forma === 'fila' && cs.length > EN_FILA[q]) return { error: 'cifras_fila', cual: q };
    out[q] = { cuales: cs.slice(), forma };
  }
  const ps = d.piezas;
  if (!ps || typeof ps !== 'object' || Array.isArray(ps)) return { error: 'carta', cual: 'piezas' };
  out.piezas = {};
  for (const q of Object.keys(PIEZAS)) {
    const p = tiene(ps, q) ? ps[q] : null;
    if (!p) { if (OBLIGATORIAS.includes(q)) return { error: 'falta_pieza', cual: q }; continue; }
    if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || !LADOS.includes(p.lado) || (!esBloque(q) && !tiene(PIEZAS[q], p.t))) return { error: 'carta', cual: q };
    if ((p.piel !== undefined && !tiene(pielesDe(q), p.piel)) || (p.tinta !== undefined && !tiene(TINTAS, p.tinta)) || (p.giro !== undefined && !GIROS.includes(p.giro))) return { error: 'carta', cual: q };
    // una pieza sin nada adentro no ocupa lugar
    if ((esBloque(q) && !out[q].cuales.length) || (q === 'frase' && !out.frase)) continue;
    out.piezas[q] = esBloque(q) ? { x: p.x, y: p.y, lado: p.lado } : { x: p.x, y: p.y, t: p.t, lado: p.lado };
    // lo que está como siempre no se guarda: la misma tarjeta se escribe de una sola manera
    if (p.piel && p.piel !== 'suelta') out.piezas[q].piel = p.piel;
    if (p.tinta && p.tinta !== tintaDe(q)) out.piezas[q].tinta = p.tinta;
    if (p.giro) out.piezas[q].giro = p.giro;
  }
  for (const q of ['foto', 'logo']) if (esFondo(out, q)) Object.assign(out.piezas[q], { x: 0, y: 0 });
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

// ── para arrancar: nadie diseña bien desde una hoja en blanco ──
const P = (x, y, t, lado, mas) => Object.assign(t ? { x, y, t, lado: lado || 'centro' } : { x, y, lado: lado || 'centro' }, mas);
const F = (forma, ...cuales) => ({ cuales, forma });
const copiaBloque = (b) => ({ cuales: b ? b.cuales.slice() : [], forma: b ? b.forma : 'fila' });
/** Lo que no dice una plantilla va como en `desdePlantilla()`. En todas manda la cara; las seis del rapero van siempre, y `suyas` dice su forma. */
export const PLANTILLAS = {
  portada: { nombre: 'Portada', silueta: 'recta', fondo: 'liso', escena: 'mercado', marco: 'ninguno', textura: 'ninguna',
    piezas: { foto: P(0, 0, 'fondo'), ovr: P(0, 0, 'm', 'centro', { piel: 'bloque' }), logo: P(9, 0, 'c', 'der', { piel: 'redondo' }), rapero: P(0, 9, 'x', 'izq'), nombre: P(0, 12, 'm', 'izq', { tinta: 'acento' }), rol: P(8, 12, 'c', 'der'), suyas: P(0, 14) } },
  cartel: { nombre: 'Cartel', silueta: 'rasgada', fondo: 'liso', marco: 'ninguno', textura: 'ninguna',
    piezas: { foto: P(0, 0, 'fondo', 'centro', { piel: 'rasgada' }), ovr: P(0, 0, 'm', 'centro', { piel: 'bloque' }), logo: P(9, 0, 'c', 'der', { piel: 'blanco' }), rapero: P(0, 8, 'x', 'centro', { piel: 'cinta', giro: -2 }), nombre: P(0, 11, 'g'), rol: P(3, 13, 'm'), suyas: P(0, 14) } },
  entrada: { nombre: 'Entrada', silueta: 'entrada', fondo: 'corte', marco: 'talon', textura: 'ninguna',
    piezas: { foto: P(0, 0, 'q', 'izq', { piel: 'borde' }), ovr: P(9, 0, 'm', 'centro'), logo: P(9, 3, 'c', 'centro', { piel: 'redondo' }), rapero: P(1, 9, 'm', 'izq'), nombre: P(1, 12, 'm', 'izq', { tinta: 'acento' }), rol: P(1, 11, 'm', 'izq'), suyas: P(0, 14) } },
  retrato: { nombre: 'Retrato', silueta: 'diagonal', fondo: 'diagonal', escena: 'plaza', marco: 'barras', textura: 'ninguna',
    piezas: { foto: P(4, 1, 'g', 'der', { piel: 'fundida' }), ovr: P(0, 1, 'm', 'izq'), rango: P(0, 4, 'c', 'izq'), logo: P(0, 6, 'c', 'izq', { piel: 'pegatina' }), rapero: P(0, 9, 'g', 'izq'), nombre: P(0, 11, 'm', 'izq', { piel: 'papel' }), rol: P(8, 12, 'c', 'der'), suyas: P(0, 13) } },
  pared: { nombre: 'Pared pintada', silueta: 'recta', fondo: 'rasgado', textura: 'ladrillo', marco: 'fino', letra: 'sombra',
    piezas: { nombre: P(0, 0, 'x', 'centro', { tinta: 'acento', giro: -2 }), foto: P(0, 3, 'g', 'izq', { piel: 'papel', giro: -2 }), ovr: P(8, 3, 'g', 'centro'), logo: P(8, 7, 'c', 'der', { piel: 'pegatina' }), rapero: P(0, 11, 'x', 'izq'), suyas: P(0, 14) } },
  clasica: { nombre: 'Clásica', silueta: 'recta', letra: 'gruesa',
    piezas: { ovr: P(0, 0, 'm', 'izq'), logo: P(0, 3, 'c', 'izq'), pais: P(0, 6, 'm', 'izq'), foto: P(3, 0, 'q', 'der'), rapero: P(0, 9, 'g'), suyas: P(0, 11), rol: P(3, 13, 'm'), nombre: P(0, 14, 'g', 'centro', { piel: 'pleno' }) } },
  lateral: { nombre: 'De costado', silueta: 'biselada', marco: 'fino', textura: 'ninguna', suyas: 'columna',
    piezas: { suyas: P(0, 2, '', 'centro', { piel: 'pleno' }), foto: P(3, 0, 'q', 'der', { piel: 'borde' }), ovr: P(3, 9, 'g', 'izq'), logo: P(8, 9, 'c', 'der'), rapero: P(3, 12, 'm', 'izq'), nombre: P(3, 14, 'm', 'izq', { tinta: 'acento' }) } },
  numero: { nombre: 'El número manda', silueta: 'pico', fondo: 'liso', suyas: 'tres',
    piezas: { ovr: P(0, 0, 'x', 'centro'), nombre: P(0, 5, 'b', 'centro', { tinta: 'acento' }), rol: P(0, 7, 'm', 'centro'), foto: P(6, 0, 'a', 'der', { piel: 'borde' }), rapero: P(0, 8, 'g', 'centro', { piel: 'pleno' }), logo: P(1, 11, 'c', 'centro'), suyas: P(5, 11) } },
  mural: { nombre: 'Mural', silueta: 'recta', fondo: 'disco',
    piezas: { logo: P(0, 0, 'fondo'), ovr: P(0, 0, 'm', 'izq'), rango: P(0, 3, 'm', 'izq'), pais: P(0, 6, 'm', 'izq'), foto: P(3, 0, 'q', 'der', { piel: 'escudo' }), nombre: P(0, 9, 'g', 'centro', { tinta: 'acento' }), rapero: P(0, 11, 'x'), suyas: P(0, 14) } },
  equipo: { nombre: 'Con los compañeros', silueta: 'rasgada', marco: 'ninguno', escena: 'lluvia', fondo: 'liso',
    piezas: { ovr: P(0, 0, 'g', 'izq'), logo: P(0, 3, 'c', 'izq', { piel: 'redondo' }), foto: P(4, 0, 'l', 'der', { piel: 'blanco' }), gente: P(0, 6, 'l', 'centro'), rapero: P(0, 9, 'x'), nombre: P(0, 12, 'g', 'centro', { tinta: 'acento' }), suyas: P(0, 14) } },
  bandera: { nombre: 'Bandera', silueta: 'recta', fondo: 'aspa', textura: 'ninguna',
    piezas: { foto: P(0, 0, 'x', 'centro', { piel: 'rasgada' }), rapero: P(0, 9, 'm', 'izq'), ovr: P(9, 9, 'm', 'centro'), logo: P(0, 11, 'c', 'izq'), rol: P(3, 11, 'c', 'izq'), nombre: P(3, 12, 'm', 'izq', { tinta: 'acento' }), suyas: P(0, 14) } },
  // de un lado, él; del otro, su crew; y su nombre los une
  mitad: { nombre: 'Mitad y mitad', silueta: 'muesca', fondo: 'partido', marco: 'fino', letra: 'gruesa', textura: 'ninguna', suyas: 'tres',
    piezas: { foto: P(0, 0, 'a', 'izq', { piel: 'borde' }), logo: P(7, 1, 'm', 'centro', { piel: 'redondo' }), nombre: P(6, 6, 'b', 'centro'), rapero: P(0, 8, 'g', 'centro', { piel: 'pleno' }), ovr: P(0, 10, 'x', 'centro'), suyas: P(6, 11) } },
  // los tres que dibujó el remake el 27/12/2026: la tela de la tribuna, la etiqueta que se pega en el poste y el mural en la cortina de un local
  tribuna: { nombre: 'Tira de tribuna', silueta: 'tela', fondo: 'liso', marco: 'costura', textura: 'tela', letra: 'llena', suyas: 'tres',
    piezas: { nombre: P(0, 1, 'v', 'centro', { piel: 'pleno' }), foto: P(4, 0, 'l', 'centro', { piel: 'parche' }), ovr: P(4, 6, 'm', 'izq'), logo: P(8, 6, 'c', 'der', { piel: 'parche' }), rapero: P(4, 9, 'm', 'izq'), suyas: P(5, 11) } },
  hola: { nombre: 'Hola, soy de', silueta: 'etiqueta', fondo: 'liso', marco: 'pegatina', textura: 'ninguna', letra: 'marcador',
    piezas: { hola: P(0, 0, 'm', 'centro', { piel: 'pleno' }), nombre: P(0, 1, 'x', 'centro', { piel: 'pleno' }), foto: P(0, 4, 'l', 'izq', { piel: 'borde' }), ovr: P(8, 4, 'g', 'centro'), logo: P(8, 7, 'c', 'centro', { piel: 'pegatina' }), rapero: P(0, 10, 'x', 'centro', { giro: -2 }), suyas: P(0, 13, '', 'centro', { piel: 'pleno' }), rol: P(0, 15, 'm', 'izq', { piel: 'pleno' }) } },
  persiana: { nombre: 'La persiana', silueta: 'recta', fondo: 'persiana', marco: 'riel', textura: 'ninguna', letra: 'llena', suyas: 'grilla',
    piezas: { logo: P(1, 0, 'm', 'centro', { piel: 'blanco' }), ovr: P(6, 0, 'x', 'centro'), nombre: P(0, 5, 'g', 'centro', { piel: 'pleno' }), suyas: P(0, 7, '', 'izq'), foto: P(4, 7, 'l', 'der', { piel: 'papel', giro: 2 }), rapero: P(0, 13, 'x', 'izq') } },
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
    a: c[0], b: c[1], texto: c[2], acento: c[3], cmarco: c[4], fuerza: 1, velo: 3, frase: '', cifras: copiaBloque(t.cifras), suyas: { cuales: SEIS.slice(), forma: t.suyas || 'fila' }, piezas: JSON.parse(JSON.stringify(t.piezas)) };
  return t.escena ? conEscena(carta, t.escena) : carta;
}
/** Con esa escena detrás, y el velo más claro con el que la letra se lee: la foto se tiene que ver. */
export function conEscena(carta, escena) {
  const c = (velo) => con(carta, { escena, velo });
  return c([1, 2, 3].find((v) => !noSeLee(c(v)).length) || 3);
}
/**
 * 📐 Cambiar la forma puede dejar piezas cortadas: ésta las vuelve a acomodar, tocando lo menos posible. Primero sólo las
 * que quedaron mal, después corriendo todo un poco y al final con el logo, los nombres o la foto un tamaño más chicos. `null` si no hay forma.
 */
export function acomodar(carta) {
  if (!problemas(carta).length) return carta;
  // si las seis en un renglón ya no entran (una forma que se angosta abajo), van de a tres o de a dos
  const s = carta.suyas, otras = s && carta.piezas.suyas ? (s.forma === 'doble' ? ['fila', 'tres', 'grilla'] : ['tres', 'grilla']).filter((f) => f !== s.forma && (f !== 'fila' || s.cuales.length <= EN_FILA.suyas)).map((f) => con(carta, { suyas: con(s, { forma: f }) })) : [];
  // y si ni así, que una pieza se vaya más lejos: es otra tarjeta, pero entera
  for (const salto of [3, FILAS]) for (const c of [carta, ...otras]) { const r = acomodarAsi(c, salto); if (r) return r; }
  // el nombre de la crew de costado pide catorce filas seguidas: si la forma no las tiene, va acostado, con la foto más chica si hace falta
  if ((carta.piezas.nombre || {}).t === 'v') {
    for (const f of ['l', 'm']) for (const t of ['m', 'c']) {
      const ps = con(carta.piezas, { nombre: con(carta.piezas.nombre, { t, x: 2, y: 13 }) });
      if (!esFondo(carta, 'foto') && f === 'm') ps.foto = con(ps.foto, { t: 'm' });
      const r = acomodar(con(carta, { piezas: ps }));
      if (r) return r;
    }
  }
  return null;
}
function acomodarAsi(carta, salto) {
  if (!problemas(carta).length) return carta;
  const corre = (c, n) => con(c, { piezas: Object.fromEntries(Object.entries(c.piezas).map(([q, p]) => [q, esFondo(c, q) ? p : con(p, { y: p.y + n })])) });
  // un tamaño menos, y lo de abajo sube a llenar el hueco
  const menos = (c, q) => {
    const ts = Object.keys(PIEZAS[q]), i = c.piezas[q] ? ts.indexOf(c.piezas[q].t) : 0;
    if (i < 1 || esFondo(c, q) || c.piezas[q].t === 'v') return c;
    const a = caja(c, q), n = vestir(c, q, { t: ts[i - 1] }), b = caja(n, q), p = n.piezas[q], x = p.lado === 'izq' ? a.x : p.lado === 'der' ? a.x + a.w - b.w : Math.round(a.x + (a.w - b.w) / 2);
    const solo = sueltas(c).every((k) => { const d = caja(c, k); return k === q || d.y + d.h <= a.y || d.y >= a.y + a.h; });
    return con(n, { piezas: Object.fromEntries(Object.entries(n.piezas).map(([k, v]) => [k, k === q ? con(v, { x }) : solo && v.y >= a.y + a.h ? con(v, { y: v.y - a.h + b.h }) : v])) });
  };
  const bases = [[], ['logo'], ['rapero'], ['nombre'], ['ovr'], ['rapero', 'nombre'], ['ovr', 'rapero'], ['foto'], ['foto', 'rapero', 'nombre'], ['nombre', 'nombre', 'rapero'], ['foto', 'nombre', 'nombre', 'rapero'], ['gente', 'rapero', 'nombre'], ['gente', 'foto', 'rapero', 'nombre'], ['foto', 'ovr', 'logo', 'nombre', 'nombre', 'rapero']].map((qs) => qs.reduce(menos, carta)).filter((c, i) => !i || c !== carta).flatMap((c) => [0, -1, 1, -2, 2].map((n) => corre(c, n)));
  for (const chicas of [false, true]) {
    for (const b of bases) {
      let c = b;
      for (let i = 0; c && i < 8; i++) {
        const q = [...new Set(problemas(c).flatMap((p) => p.slice(1)))].filter((k) => c.piezas[k] && !esFondo(c, k)).pop();
        if (!q) break;
        const p = c.piezas[q], ts = esBloque(q) ? [] : Object.keys(PIEZAS[q]), l = lugarLibre(c, q, p.x, p.y), t = p.t === 'v' ? '' : ts[ts.indexOf(p.t) - 1];
        // sin salto grande: una pieza que se va a la otra punta ya es otra tarjeta
        if (l && Math.abs(l[1] - p.y) <= salto) c = mover(c, q, l[0], l[1]);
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
  const de0 = de(Object.keys(PLANTILLAS)), c = desdePlantilla(de0, de(Object.keys(PALETAS)));
  for (const l of ['fondo', 'escena', 'textura', 'marco', 'letra', 'efecto']) c[l] = de(Object.keys(LISTAS[l]).filter((k) => abierto(l, k, m)));
  c.fuerza = de([1, 2, 3]);
  for (const q of Object.keys(c.piezas)) c.piezas[q].piel = r() < 0.6 ? 'suelta' : de(Object.keys(pielesDe(q)));
  // sin su borde, la foto puede quedar cortada por la forma: se corre, o se queda como venía
  const recta = acomodar(c);
  if (recta) c.piezas = recta.piezas; else c.piezas.foto.piel = PLANTILLAS[de0].piezas.foto.piel;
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
/** Lo mismo, desde el editor: si con esa piel la foto ya no llega al borde y la forma la corta, se acomoda; `null` si no entra. */
export const vestirBien = (carta, que, x) => acomodar(vestir(carta, que, x));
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
  const p = esBloque(que) ? con(antes, {}) : con(antes, { t: t || Object.keys(PIEZAS[que])[0] });
  const c = con(carta, { piezas: con(carta.piezas, { [que]: p }) });
  // al irse de fondo puede tapar lo que había: se acomoda lo demás, o no entra
  if (esFondo(c, que)) return acomodar(con(c, { piezas: con(c.piezas, { [que]: con(p, { x: 0, y: 0 }) }) }));
  const l = lugarLibre(c, que, antes.x, antes.y);
  return l ? mover(c, que, l[0], l[1]) : null;
}
/** Cambia qué cifras van (`que`: las de la crew o `suyas`) y cómo; les busca lugar si dejaron de entrar. `null` si no entran. */
export function ponerCifras(carta, cuales, forma, que = 'cifras') {
  // las seis de la Temporada no se sacan: lo que se elige es lo que va de más
  const xs = (que === 'suyas' ? SEIS.concat(cuales.filter((k) => !SEIS.includes(k))) : cuales).slice(0, MAXIMO[que]);
  const c = con(carta, { [que]: { cuales: xs, forma } });
  if (!xs.length) return sacar(c, que);
  if (forma === 'fila' && xs.length > EN_FILA[que]) return null;
  return poner(c, que);
}

// ── 🔀 elegir, mover e intercambiar ──
const encima = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const sueltas = (carta) => Object.keys(carta.piezas || {}).filter((q) => !esFondo(carta, q) && caja(carta, q));
const enLugar = (carta, x) => con(carta, { piezas: con(carta.piezas, Object.fromEntries(Object.entries(x).map(([q, p]) => [q, con(carta.piezas[q], p)]))) });
/** Qué pieza hay en un punto de la cuadrícula (con decimales), o `''`. La foto o el logo de fondo, sólo si no hay otra. */
export function queHay(carta, x, y) {
  const q = sueltas(carta).find((k) => { const c = caja(carta, k); return x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h; });
  return q || ['foto', 'logo'].find((k) => esFondo(carta, k)) || '';
}
/** De un punto del dibujo (300 × 438) a la cuadrícula. */
export const enCuadros = (px, py) => [((px - AIRE) * COLS) / (ANCHO - AIRE * 2), ((py - AIRE) * FILAS) / (ALTO - AIRE * 2)];
/**
 * 🔀 DOS PIEZAS CAMBIAN DE LUGAR, o `null` si no hay forma. Casi nunca miden lo mismo, así que no alcanza con cambiar las
 * esquinas: si una está arriba de la otra (o al lado), la de abajo sube a donde empezaba la primera, la primera termina
 * donde terminaba la otra y lo que hay en el medio se corre lo justo. Si así no entran, una va un tamaño más chica.
 */
export function intercambiar(carta, a, b) {
  if (a === b || !caja(carta, a) || !caja(carta, b) || esFondo(carta, a) || esFondo(carta, b)) return null;
  const menos = (q) => { const p = carta.piezas[q].t, ts = esBloque(q) ? [] : Object.keys(PIEZAS[q]).filter((k) => k !== 'fondo' && k !== 'v'), i = ts.indexOf(p); return i > 0 ? ts[i - 1] : ''; };
  const chica = (c, q) => { const t = menos(q); return t ? enLugar(c, { [q]: { t } }) : null; };
  const tallas = [carta, chica(carta, a), chica(carta, b), chica(carta, a) && chica(chica(carta, a), b)].filter(Boolean);
  const pruebas = tallas.flatMap((c) => cambios(c, carta, a, b).map((x) => enLugar(c, x)));
  const quieta = (n) => [a, b].every((q) => n.piezas[q].x === carta.piezas[q].x && n.piezas[q].y === carta.piezas[q].y);
  const bien = pruebas.find((n) => !problemas(n).length && !quieta(n));
  if (bien) return bien;
  // y si ninguna entra justo, la que se arregla corriendo un poco las demás, mientras las dos sigan cambiadas
  const lejos = (n, q, de) => { const k = caja(n, q), d = caja(carta, de); return Math.abs(k.x + k.w / 2 - d.x - d.w / 2) + Math.abs(k.y + k.h / 2 - d.y - d.h / 2); };
  for (const n of pruebas.filter((x) => problemas(x).length <= 2)) {
    let m = n;
    for (let i = 0; m && i < 3 && problemas(m).length; i++) {
      // se corre la que no se pidió mover, y sólo a un lugar cercano
      const mal = [...new Set(problemas(m).flatMap((p) => p.slice(1)))], q = mal.find((k) => k !== a && k !== b && !esFondo(m, k)) || mal.find((k) => !esFondo(m, k));
      const l = q && lugarLibre(m, q, m.piezas[q].x, m.piezas[q].y);
      m = l && Math.abs(l[0] - m.piezas[q].x) + Math.abs(l[1] - m.piezas[q].y) <= 5 ? mover(m, q, l[0], l[1]) : null;
    }
    if (m && !problemas(m).length && lejos(m, a, b) < lejos(m, a, a) && lejos(m, b, a) < lejos(m, b, b)) return m;
  }
  // con la tarjeta llena, que se acomoden (o se achiquen un tamaño) las que haga falta, mientras las dos sigan cambiadas
  for (const n of pruebas.slice(0, 4)) {
    const m = acomodar(n);
    if (m && !quieta(m) && Object.keys(m.piezas).length === Object.keys(carta.piezas).length && lejos(m, a, b) < lejos(m, a, a) && lejos(m, b, a) < lejos(m, b, b)) return m;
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
  // si comparte lugar con otras, cambian los dos grupos enteros: la foto pasa a la izquierda y el logo y la bandera, juntos, a
  // la derecha. Se corta la tarjeta en franjas, después en columnas, y así hasta que las dos quedan en grupos distintos
  const grupos = (qs, p, s) => qs.map((q) => ({ q, k: caja(c, q) })).sort((m, n) => m.k[p] - n.k[p]).reduce((gs, { q, k }) => { const g = gs[gs.length - 1]; if (g && k[p] < g.fin) { g.qs.push(q); g.fin = Math.max(g.fin, k[p] + k[s]); } else gs.push({ qs: [q], ini: k[p], fin: k[p] + k[s] }); return gs; }, []);
  for (let qs = sueltas(c), seguir = true; seguir;) {
    seguir = false;
    for (const [p, s] of [['y', 'h'], ['x', 'w']]) {
      const gs = grupos(qs, p, s), [g1, g2] = gs.filter((g) => g.qs.includes(a) || g.qs.includes(b));
      if (g2) {
        const x = {}, corre = g2.fin - g2.ini - (g1.fin - g1.ini);
        for (const q of qs) { const v = caja(c, q)[p]; x[q] = { [p]: g1.qs.includes(q) ? v + g2.fin - g1.fin : g2.qs.includes(q) ? v - g2.ini + g1.ini : v >= g1.fin && v < g2.ini ? v + corre : v }; }
        out.push(x); seguir = false; break;
      }
      if (g1.qs.length < qs.length) { qs = g1.qs; seguir = true; break; }
    }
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
  if (esBloque(que) || !carta.piezas[que] || carta.piezas[que].t === 'v') return null;
  const ts = Object.keys(PIEZAS[que]), t = ts[ts.indexOf(carta.piezas[que].t) + cuanto];
  return t ? poner(carta, que, t) : null;
}
export { TEXTURAS, luz };
