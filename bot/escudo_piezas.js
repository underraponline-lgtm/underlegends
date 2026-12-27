// 🛡️ LAS PIEZAS DEL LOGO DE UNA CREW, EN UN SOLO LUGAR (26/12/2026, Dlx: «que remaquemos eso del diseño de los logotipos
// para que haya más funciones… que haya una variedad para elegir»). Hasta ese día el catálogo estaba copiado en
// web/src/escudo.jsx, bot/crews.js y comun/logo_crew.py. De acá lo leen los cuatro: la página lo importa, el objeto lo
// importa, y Python (comun/logo_crew.py y bot/foros_dra.py) lo lee del archivo. ⚠️ Cada pieza va en su renglón,
// `clave: 'trazado',`, con comillas simples: así la encuentra Python.
//
// EL CÓDIGO: `esc:forma.simb.a.b[.division.borde.c][.SIGLA][~extras]`.
//   · lo de antes del `~` es lo de siempre: un escudo viejo se lee y se dibuja IGUAL, por el mismo camino
//   · los extras son `clave-valor` separados por coma, siempre en el orden de `EXTRAS` y sin los que valen lo de siempre:
//     así el mismo escudo tiene un solo código
// Los colores ya no son sólo los 16: vale cualquiera, si el símbolo se distingue del fondo (`colorChoca()`).
//
// 🏆 LOS ADORNOS SE GANAN (`ABRE_ADORNO`): con el mejor tier al que llegó la crew o con sus SEMANAS UNIDAS —las que abrió
// el cofre, o sea las que compitió la mitad o más—. No se pierden al bajar: un logo no se rompe un lunes. Las piezas
// (formas, símbolos, texturas, colores) son de todas desde el primer día.

export const COLORES = ['e41373', '29b298', 'f2b705', '2f6fdb', 'e5484d', '9b5cff', '0e0e10', 'f6f6f6', 'ff7a1a', '5fc8c0',
  'c9a227', 'b8bcc4', '7a1f3d', '1b2a4a', '9be22d', 'ff8fc7'];

// ⚠️ las del remake (24/12, su maqueta de Comunidad, que Dlx ya vio) llevan los mismos nombres y dibujos que allá: sus códigos valen acá
export const FORMAS = {
  escudo: 'M50 4 L92 16 L92 52 C92 76 72 90 50 98 C28 90 8 76 8 52 L8 16 Z',
  circulo: 'M50 4 A46 46 0 1 1 49.9 4 Z',
  hexagono: 'M50 3 L92 27 L92 73 L50 97 L8 73 L8 27 Z',
  rombo: 'M50 2 L98 50 L50 98 L2 50 Z',
  estandarte: 'M12 4 H88 V96 L50 78 L12 96 Z',
  octagono: 'M32 4 H68 L96 32 V68 L68 96 H32 L4 68 V32 Z',
  redondo: 'M8 6 H92 V46 C92 72 74 88 50 97 C26 88 8 72 8 46 Z',
  biselado: 'M20 4 H80 L96 20 V80 L80 96 H20 L4 80 V20 Z',
  pentagono: 'M50 3 L97 38 L79 95 H21 L3 38 Z',
  casete: 'M12 16 H88 C92 16 95 19 95 23 V77 C95 81 92 84 88 84 H12 C8 84 5 81 5 77 V23 C5 19 8 16 12 16 Z',
  cuadro: 'M6 6 H94 V94 H6 Z',
  placa: 'M18 5 H82 Q95 5 95 18 V82 Q95 95 82 95 H18 Q5 95 5 82 V18 Q5 5 18 5 Z',
  punta: 'M8 7 H92 V60 L50 97 L8 60 Z',
  plectro: 'M50 97 C38 92 6 46 6 27 C6 9 27 4 50 4 C73 4 94 9 94 27 C94 46 62 92 50 97 Z',
  castillo: 'M8 4 H27 V14 H41 V4 H59 V14 H73 V4 H92 V56 C92 78 72 90 50 98 C28 90 8 78 8 56 Z',
  picos: 'M50 14 L70 4 L95 10 C94 52 84 80 50 98 C16 80 6 52 5 10 L30 4 Z',
  tapa: 'M50.0 2.0 L57.3 8.6 L66.4 4.9 L71.0 13.6 L80.9 13.2 L82.2 23.0 L91.6 26.0 L89.5 35.6 L97.3 41.7 L92.0 50.0 L97.3 58.3 L89.5 64.4 L91.6 74.0 L82.2 77.0 L80.9 86.8 L71.0 86.4 L66.4 95.1 L57.3 91.4 L50.0 98.0 L42.7 91.4 L33.6 95.1 L29.0 86.4 L19.1 86.8 L17.8 77.0 L8.4 74.0 L10.5 64.4 L2.7 58.3 L8.0 50.0 L2.7 41.7 L10.5 35.6 L8.4 26.0 L17.8 23.0 L19.1 13.2 L29.0 13.6 L33.6 4.9 L42.7 8.6 Z',
  estrella: 'M50.0 1.0 L64.2 15.8 L84.6 15.4 L84.2 35.8 L99.0 50.0 L84.2 64.2 L84.6 84.6 L64.2 84.2 L50.0 99.0 L35.8 84.2 L15.4 84.6 L15.8 64.2 L1.0 50.0 L15.8 35.8 L15.4 15.4 L35.8 15.8 Z',
  corazon: 'M50 95 C22 74 4 56 4 33 C4 14 17 6 29 6 C40 6 47 12 50 21 C53 12 60 6 71 6 C83 6 96 14 96 33 C96 56 78 74 50 95 Z',
  globo: 'M16 5 H84 Q96 5 96 17 V67 Q96 79 84 79 H46 L25 96 V79 H16 Q4 79 4 67 V17 Q4 5 16 5 Z',
  entrada: 'M4 13 H96 V37 A13 13 0 0 0 96 63 V87 H4 V63 A13 13 0 0 0 4 37 Z',
};
export const NOMBRE_FORMA = {
  escudo: 'Escudo', circulo: 'Círculo', hexagono: 'Hexágono', rombo: 'Rombo', estandarte: 'Estandarte',
  octagono: 'Octágono', redondo: 'Escudo redondo', biselado: 'Biselado', pentagono: 'Pentágono', casete: 'Casete',
  cuadro: 'Cuadro', placa: 'Placa', punta: 'Punta', plectro: 'Púa', castillo: 'Castillo', picos: 'Picos',
  tapa: 'Chapa', estrella: 'Estrella', corazon: 'Corazón', globo: 'Globo', entrada: 'Entrada' };

// `sigla` no es un dibujo: es el texto de la crew
export const SIMBOLOS = {
  corona: 'M24 64 L28 36 L40 50 L50 30 L60 50 L72 36 L76 64 Z M26 70 H74 V76 H26 Z',
  micro: 'M42 24 a8 8 0 0 1 16 0 V50 a8 8 0 0 1 -16 0 Z M34 46 a16 16 0 0 0 32 0 M50 62 V74 M40 76 H60',
  llama: 'M50 22 C60 36 68 42 66 56 C64 68 56 76 50 76 C42 76 34 68 34 58 C34 48 42 46 44 36 C48 44 50 44 50 22 Z',
  rayo: 'M56 20 L36 54 H50 L44 80 L66 44 H52 Z',
  estrella: 'M50 20 L58 42 L82 42 L62 56 L70 80 L50 66 L30 80 L38 56 L18 42 L42 42 Z',
  calavera: 'M30 48 a20 20 0 1 1 40 0 V60 H62 V70 H38 V60 H30 Z M40 46 a5 5 0 1 0 0.1 0 M60 46 a5 5 0 1 0 0.1 0',
  diamante: 'M32 34 H68 L80 48 L50 80 L20 48 Z',
  ojo: 'M18 50 C30 32 70 32 82 50 C70 68 30 68 18 50 Z M50 41 a9 9 0 1 0 0.1 0',
  puno: 'M32 46 V36 a5 5 0 0 1 10 0 V44 M42 44 V32 a5 5 0 0 1 10 0 V44 M52 44 V34 a5 5 0 0 1 10 0 V46 M62 46 V40 a5 5 0 0 1 10 0 V58 C72 70 64 78 52 78 H44 C36 78 30 70 30 60 V50 Z',
  alas: 'M50 64 C40 52 26 50 16 36 C30 38 38 40 50 50 C62 40 70 38 84 36 C74 50 60 52 50 64 Z',
  espadas: 'M26 26 L74 74 M74 26 L26 74 M22 66 L34 78 M66 78 L78 66',
  auriculares: 'M28 62 V50 a22 22 0 0 1 44 0 V62 M24 58 h8 v18 h-8 Z M68 58 h8 v18 h-8 Z',
  vinilo: 'M50 22 a28 28 0 1 1 -0.1 0 Z M50 44 a6 6 0 1 0 0.1 0 Z',
  ancla: 'M50 30 V78 M38 38 H62 M26 58 C28 72 40 78 50 78 C60 78 72 72 74 58 M50 20 a5 5 0 1 0 0.1 0',
  luna: 'M58 20 A30 30 0 1 0 80 64 A24 24 0 1 1 58 20 Z',
  sol: 'M50 38 a12 12 0 1 0 0.1 0 M50 20 V28 M50 72 V80 M20 50 H28 M72 50 H80 M29 29 L35 35 M65 65 L71 71 M71 29 L65 35 M35 65 L29 71',
  trofeo: 'M34 24 H66 V40 C66 52 58 58 50 58 C42 58 34 52 34 40 Z M46 58 H54 V70 H62 V76 H38 V70 H46 Z',
  dado: 'M26 26 H74 V74 H26 Z M38 33 a5 5 0 1 0 0.1 0 Z M62 57 a5 5 0 1 0 0.1 0 Z M50 45 a5 5 0 1 0 0.1 0 Z',
  laurel: 'M40 80 C20 70 16 46 28 24 M60 80 C80 70 84 46 72 24 M27 66 l-12 -6 M21 50 l-11 -9 M23 35 l-7 -12 M73 66 l12 -6 M79 50 l11 -9 M77 35 l7 -12',
  spray: 'M40 36 H60 V78 H40 Z M44 28 H56 V36 H44 Z M64 22 h4 M66 30 h6 M64 38 h4',
  sigla: '',
  casete: 'M20 32 H80 V70 H20 Z M37 43 a7 7 0 1 0 .1 0 Z M63 43 a7 7 0 1 0 .1 0 Z M37 70 L41 62 H59 L63 70 Z',
  parlante: 'M33 18 H67 V82 H33 Z M50 25 a6 6 0 1 0 .1 0 Z M50 46 a13 13 0 1 0 .1 0 Z',
  nota: 'M42 26 L72 20 V62 a9 8 0 1 1 -6 -7.5 V34 L48 38 V70 a9 8 0 1 1 -6 -7.5 Z',
  candado: 'M30 46 H70 V78 H30 Z M38 46 V36 a12 12 0 0 1 24 0 V46 H55 V37 a5 5 0 0 0 -10 0 V46 Z',
  fantasma: 'M28 78 V46 a22 22 0 0 1 44 0 V78 L64 70 L57 78 L50 70 L43 78 L36 70 Z M42 42 a4.5 4.5 0 1 0 0.1 0 Z M58 42 a4.5 4.5 0 1 0 0.1 0 Z',
  barrio: 'M20 78 V48 H34 V34 H50 V22 H64 V42 H80 V78 Z M39 42 h6 v6 h-6 Z M39 56 h6 v6 h-6 Z M54 31 h6 v6 h-6 Z M54 48 h6 v6 h-6 Z M69 52 h6 v6 h-6 Z M24 57 h6 v6 h-6 Z',
  montana: 'M12 74 L40 28 L52 50 L60 38 L88 74 Z',
  corazon: 'M50 78 C20 58 18 42 24 32 C32 20 46 26 50 38 C54 26 68 20 76 32 C82 42 80 58 50 78 Z',
  flecha: 'M50 18 L78 48 H62 V80 H38 V48 H22 Z',
  bomba: 'M46 36 a22 22 0 1 0 0.1 0 Z M42 26 H52 V38 H42 Z M52 26 C58 14 70 16 74 22 L70 25 C66 20 60 22 56 29 Z',
  gota: 'M50 18 C62 38 72 48 72 60 a22 20 0 0 1 -44 0 C28 48 38 38 50 18 Z',
  gorra: 'M24 58 C24 38 38 28 52 28 C66 28 74 40 74 54 L89 60 V67 H24 Z',
  serpiente: 'M70 26 C52 18 32 26 36 40 C40 53 66 46 66 60 C66 76 42 80 28 70 M70 26 L79 21 M70 26 L79 31',
  garras: 'M30 24 C38 42 38 58 32 78 M50 20 C58 40 58 60 52 82 M70 24 C76 42 76 58 70 78',
  infinito: 'M50 50 C40 34 20 36 20 50 C20 64 40 66 50 50 C60 34 80 36 80 50 C80 64 60 66 50 50 Z',
  megafono: 'M22 42 H38 L74 24 V74 L38 58 H22 Z M32 61 H43 L48 78 H37 Z',
  onda: 'M20 46 V54 M30 38 V62 M40 26 V74 M50 36 V64 M60 20 V80 M70 36 V64 M80 45 V55',
  lapiz: 'M26 78 L30 62 L64 28 L76 40 L42 74 Z M68 24 L72 20 L84 32 L80 36 Z',
  lobo: 'M24 22 L41 36 H59 L76 22 L78 52 L63 66 L50 82 L37 66 L22 52 Z M35 47 L46 53 L39 57 Z M65 47 L54 53 L61 57 Z',
  cadena: 'M45 43 L35 53 a10 10 0 0 0 14 14 L56 60 M55 57 L65 47 a10 10 0 0 0 -14 -14 L44 40',
  torre: 'M30 24 H39 V32 H45 V24 H55 V32 H61 V24 H70 V40 H63 V64 H71 V77 H29 V64 H37 V40 H30 Z',
};
// los de trazo (sin relleno); el resto, macizos. Y los que tienen agujeros (`evenodd`): ⚠️ sin el ojo ni la calavera, que
// son de antes y se siguen viendo igual
const TRAZO = new Set(['micro', 'espadas', 'auriculares', 'ancla', 'sol', 'laurel', 'onda', 'serpiente', 'cadena', 'garras', 'infinito']);
const HUECOS = new Set(['vinilo', 'dado', 'casete', 'parlante', 'fantasma', 'barrio', 'lobo']);
export const esTrazo = (s) => TRAZO.has(s);
export const conHuecos = (s) => HUECOS.has(s);
export const NOMBRE_SIMBOLO = {
  corona: 'Corona', micro: 'Micrófono', llama: 'Llama', rayo: 'Rayo', estrella: 'Estrella', calavera: 'Calavera',
  diamante: 'Diamante', ojo: 'Ojo', puno: 'Puño', alas: 'Alas', espadas: 'Espadas', auriculares: 'Auriculares',
  vinilo: 'Vinilo', ancla: 'Ancla', luna: 'Luna', sol: 'Sol', trofeo: 'Trofeo', dado: 'Dado', laurel: 'Laurel',
  spray: 'Spray', sigla: 'Tu sigla', casete: 'Casete', parlante: 'Parlante', nota: 'Nota', candado: 'Candado',
  fantasma: 'Fantasma', barrio: 'Barrio', montana: 'Montaña', corazon: 'Corazón', flecha: 'Flecha', bomba: 'Bomba',
  gota: 'Gota', gorra: 'Gorra', serpiente: 'Serpiente', garras: 'Garras', infinito: 'Infinito', megafono: 'Megáfono',
  onda: 'Onda de voz', lapiz: 'Lápiz', lobo: 'Lobo', cadena: 'Cadena', torre: 'Torre' };

// la división del campo: lo que se pinta con el tercer color, recortado por la forma
export const DIVISIONES = {
  liso: '',
  partido: 'M0 0 H50 V100 H0 Z',
  cortado: 'M0 0 H100 V50 H0 Z',
  banda: 'M0 0 H30 L100 70 V100 H70 L0 30 Z',
  franja: 'M36 0 H64 V100 H36 Z',
  chevron: 'M0 70 L50 40 L100 70 V100 L50 70 L0 100 Z',
  cuartelado: 'M0 0 H50 V50 H0 Z M50 50 H100 V100 H50 Z',
  diagonal: 'M0 0 H100 L0 100 Z',
  cruz: 'M39 0 H61 V39 H100 V61 H61 V100 H39 V61 H0 V39 H39 Z',
  tercio: 'M0 66 H100 V100 H0 Z',
  ajedrez: 'M0 0 H25 V25 H0 Z M50 0 H75 V25 H50 Z M25 25 H50 V50 H25 Z M75 25 H100 V50 H75 Z M0 50 H25 V75 H0 Z M50 50 H75 V75 H50 Z M25 75 H50 V100 H25 Z M75 75 H100 V100 H75 Z',
  punta: 'M0 100 L50 42 L100 100 Z',
  rayas: 'M0 0 H14 V100 H0 Z M29 0 H43 V100 H29 Z M57 0 H71 V100 H57 Z M86 0 H100 V100 H86 Z',
  aspa: 'M0 0 H20 L50 34 L80 0 H100 V20 L66 50 L100 80 V100 H80 L50 66 L20 100 H0 V80 L34 50 L0 20 Z',
  techo: 'M0 0 H100 V28 H0 Z',
  sol: 'M50 50 L140 50 L133 84 Z M50 50 L114 114 L84 133 Z M50 50 L50 140 L16 133 Z M50 50 L-14 114 L-33 84 Z M50 50 L-40 50 L-33 16 Z M50 50 L-14 -14 L16 -33 Z M50 50 L50 -40 L84 -33 Z M50 50 L114 -14 L133 16 Z',
};
export const NOMBRE_DIVISION = {
  liso: 'Liso', partido: 'Partido', cortado: 'Cortado', banda: 'Banda', franja: 'Franja', chevron: 'Chevrón',
  cuartelado: 'Cuartelado', diagonal: 'Diagonal', cruz: 'Cruz', tercio: 'Base', ajedrez: 'Ajedrez', punta: 'Montaña',
  rayas: 'Rayas', aspa: 'Aspa', techo: 'Franja arriba', sol: 'Rayos' };

// la textura del campo: el azulejo (ancho y alto) y su dibujo, que se repite. También la usa la tarjeta (crew_carta.js)
export const TEXTURA_TAM = {
  puntos: '10 10',
  rayas: '9 9',
  malla: '10 10',
  ladrillo: '20 12',
  escamas: '14 14',
  zigzag: '12 10',
  salpicado: '34 34',
  cadena: '12 20',
};
export const TEXTURAS = {
  puntos: 'M3 5 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0 Z',
  rayas: 'M0 9 L9 0 V3 L3 9 Z M0 0 H3 L0 3 Z',
  malla: 'M0 0 H10 V1.5 H0 Z M0 0 V10 H1.5 V0 Z',
  ladrillo: 'M0 0 H20 V1.5 H0 Z M0 6 H20 V7.5 H0 Z M9 0 H10.5 V6 H9 Z M0 6 H1.5 V12 H0 Z',
  escamas: 'M0 0 A7 7 0 0 0 14 0 H12 A5 5 0 0 1 2 0 Z M-7 7 A7 7 0 0 0 7 7 H5 A5 5 0 0 1 -5 7 Z M7 7 A7 7 0 0 0 21 7 H19 A5 5 0 0 1 9 7 Z',
  zigzag: 'M0 6 L6 0 L12 6 V8.5 L6 2.5 L0 8.5 Z',
  salpicado: 'M6 8 a3 3 0 1 0 0.1 0 Z M22 4 a1.6 1.6 0 1 0 0.1 0 Z M16 18 a4 4 0 1 0 0.1 0 Z M28 22 a2 2 0 1 0 0.1 0 Z M7 26 a1.8 1.8 0 1 0 0.1 0 Z M27 11 a1.1 1.1 0 1 0 0.1 0 Z',
  cadena: 'M6 1 a4 5 0 1 0 0.1 0 Z M6 3 a2 3 0 1 0 0.1 0 Z M5 11 H7 V20 H5 Z',
};
export const NOMBRE_TEXTURA = { puntos: 'Puntos', rayas: 'Rayas', malla: 'Malla', ladrillo: 'Ladrillo', escamas: 'Escamas de dragón',
  zigzag: 'Zigzag', salpicado: 'Salpicado', cadena: 'Cadena' };

// lo que va por fuera del escudo: con adorno, el escudo se achica para dejarle lugar. `cinta` lleva la sigla y no es un trazado
export const ADORNOS = {
  estrellas: 'M50 1 L53 8 L60 9 L55 14 L56 21 L50 17 L44 21 L45 14 L40 9 L47 8 Z M25 6 L27 12 L34 12 L29 16 L30 22 L25 19 L20 22 L21 16 L16 12 L23 12 Z M75 6 L77 12 L84 12 L79 16 L80 22 L75 19 L70 22 L71 16 L66 12 L73 12 Z',
  laureles: 'M36 97 C10 90 1 62 9 34 L12 35 C6 62 14 86 37 94 Z M4 40 C-1 34 1 28 5 25 C9 30 9 36 4 40 Z M3 54 C-3 49 -2 42 1 39 C7 43 7 50 3 54 Z M7 68 C0 65 -1 58 1 54 C8 57 10 63 7 68 Z M15 81 C7 80 4 73 5 69 C12 70 16 75 15 81 Z M64 97 C90 90 99 62 91 34 L88 35 C94 62 86 86 63 94 Z M96 40 C101 34 99 28 95 25 C91 30 91 36 96 40 Z M97 54 C103 49 102 42 99 39 C93 43 93 50 97 54 Z M93 68 C100 65 101 58 99 54 C92 57 90 63 93 68 Z M85 81 C93 80 96 73 95 69 C88 70 84 75 85 81 Z',
  alas: 'M30 78 C12 76 2 60 2 36 C2 26 4 18 8 12 C10 22 16 28 28 32 Z M30 60 C22 60 14 56 9 49 L14 60 C18 66 24 69 30 70 Z M70 78 C88 76 98 60 98 36 C98 26 96 18 92 12 C90 22 84 28 72 32 Z M70 60 C78 60 86 56 91 49 L86 60 C82 66 76 69 70 70 Z',
  corona: 'M28 25 L22 5 L37 15 L50 2 L63 15 L78 5 L72 25 Z',
  llamas: 'M20 34 C12 22 20 14 22 4 C30 10 32 14 32 19 C36 14 35 8 42 2 C48 10 48 14 47 18 C51 13 51 8 55 3 C61 10 63 14 62 19 C67 15 68 10 71 5 C80 14 88 22 80 34 Z',
  espadas: 'M2 6 L10 4 L94 88 L99 93 L94 98 L89 93 Z M98 6 L90 4 L6 88 L1 93 L6 98 L11 93 Z',
};
export const NOMBRE_ADORNO = { cinta: 'Cinta con la sigla', estrellas: 'Estrellas', laureles: 'Laureles', alas: 'Alas', corona: 'Corona',
  llamas: 'Llamas', espadas: 'Espadas cruzadas' };
// los que van por detrás del escudo; los demás, por delante
const DETRAS = new Set(['alas', 'llamas', 'espadas']);
// dónde queda el escudo para hacerle lugar a cada uno: el corrimiento y cuánto se achica
const LUGAR_AD = {
  cinta: '10 2) scale(0.8',
  estrellas: '12 22) scale(0.76',
  laureles: '14 8) scale(0.72',
  alas: '17 14) scale(0.66',
  corona: '12 22) scale(0.76',
  llamas: '12 22) scale(0.76',
  espadas: '13 11) scale(0.74',
};
/** Con qué se abre cada adorno: `t`, el mejor tier (0 Bronce … 6 Leyenda); `u`, las semanas unidas. Sin nada, de todas. */
export const ABRE_ADORNO = { cinta: {}, estrellas: { t: 1 }, laureles: { t: 2 }, espadas: { u: 2 }, alas: { t: 3 }, llamas: { u: 4 }, corona: { t: 4 } };

export const BORDES = ['fino', 'grueso', 'doble', 'punteado', 'ninguno'];
export const NOMBRE_BORDE = { fino: 'Fino', grueso: 'Grueso', doble: 'Doble', punteado: 'Punteado', ninguno: 'Sin borde' };
const BORDES_ANTES = ['fino', 'grueso', 'doble'];
/** Dónde puede ir el segundo símbolo: el centro (x, y) de su dibujo, que se achica a un tercio. */
export const LUGARES = { arriba: [50, 20], abajo: [50, 80], izquierda: [23, 40], derecha: [77, 40] };
export const NOMBRE_LUGAR = { arriba: 'Arriba', abajo: 'Abajo', izquierda: 'Izquierda', derecha: 'Derecha' };

const HEX = /^[0-9a-f]{6}$/;
const tiene = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const entero = (min, max, paso) => (v) => {
  if (!/^-?\d{1,3}$/.test(v)) return undefined;
  const n = Number(v);
  return n >= min && n <= max && n % paso === 0 && String(n) === v ? n : undefined;
};
const una = (xs) => (v) => (xs.includes(v) ? v : undefined);
const color = (v) => (HEX.test(v) ? v : undefined);
/** Los extras, en el orden del código: la clave corta, el nombre del campo, lo de siempre (no se escribe) y cómo se lee. */
export const EXTRAS = [
  ['t', 'tex', '', una(Object.keys(TEXTURAS))], ['f', 'texf', 2, entero(1, 3, 1)],
  ['z', 'tam', 100, entero(60, 130, 5)], ['g', 'giro', 0, entero(-45, 45, 5)], ['v', 'sube', 0, entero(-15, 15, 5)], ['m', 'espejo', 0, entero(1, 1, 1)],
  ['n', 'contorno', 0, entero(1, 1, 1)],
  ['s', 'simb2', '', una(Object.keys(SIMBOLOS).filter((x) => x !== 'sigla'))], ['l', 'lugar2', 'abajo', una(Object.keys(LUGARES))], ['k', 'c2', '', color],
  ['r', 'cborde', '030304', color], ['o', 'adorno', '', una(Object.keys(NOMBRE_ADORNO))], ['q', 'cadorno', '', color],
];
const BASE_RE = /^esc:([a-z]+)\.([a-z]+)\.([0-9a-f]{6})\.([0-9a-f]{6})(?:\.([a-z]+)\.([a-z]+)\.([0-9a-f]{6}))?(?:\.([\p{Lu}\p{Lo}\p{N}]{2,4}))?$/u;

/** La luz de un color, de 0 a 1 (WCAG), y el contraste entre dos, de 1 a 21. */
export function luz(hex) {
  const n = parseInt(hex, 16);
  const c = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * c(n >> 16) + 0.7152 * c((n >> 8) & 255) + 0.0722 * c(n & 255);
}
export function contraste(a, b) {
  const x = luz(a), y = luz(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** ¿El símbolo se pierde sobre el fondo? Entre los 16 de la Liga alcanza con que no sean el mismo (así era y así siguen
 *  valiendo todos los escudos de hoy); con un color libre, tiene que haber diferencia de verdad. */
export function colorChoca(a, b) {
  if (a === b) return true;
  return !(COLORES.includes(a) && COLORES.includes(b)) && contraste(a, b) < 1.6;
}

/** `{forma, simb, a, b, div, borde, c, sigla, …extras}` de un `esc:…`, o `null` si trae algo que no está en el catálogo.
 *  El código corto da `div: 'liso'`, `borde: 'fino'` y `c` igual al símbolo; los extras, sólo si vienen. */
export function leerPiezas(cod) {
  const s = String(cod || '').normalize('NFC');
  const corte = s.indexOf('~');
  const m = BASE_RE.exec(corte < 0 ? s : s.slice(0, corte));
  if (!m || !tiene(FORMAS, m[1]) || !tiene(SIMBOLOS, m[2])) return null;
  const e = { forma: m[1], simb: m[2], a: m[3], b: m[4], div: 'liso', borde: 'fino', c: m[4], sigla: m[8] || '' };
  if (m[5] !== undefined) {
    if (!tiene(DIVISIONES, m[5]) || !BORDES.includes(m[6])) return null;
    Object.assign(e, { div: m[5], borde: m[6], c: m[7] });
  }
  if (corte < 0) return e;
  // en orden y sin repetir: si el código no es el que saldría de `escribirPiezas()`, no vale
  let i = 0;
  for (const par of s.slice(corte + 1).split(',')) {
    const x = /^([a-z])-(-?[a-z0-9]+)$/.exec(par);
    if (!x) return null;
    while (i < EXTRAS.length && EXTRAS[i][0] !== x[1]) i += 1;
    if (i >= EXTRAS.length) return null;
    const v = EXTRAS[i][3](x[2]);
    if (v === undefined || v === EXTRAS[i][2]) return null;
    e[EXTRAS[i][1]] = v;
    i += 1;
  }
  return e;
}
const extrasDe = (e) => EXTRAS.filter(([, campo, def]) => e[campo] !== undefined && e[campo] !== null && e[campo] !== '' && e[campo] !== def
  // lo que depende de otra pieza no se guarda sin ella
  && !(campo === 'texf' && !e.tex) && !((campo === 'lugar2' || campo === 'c2') && !e.simb2) && !(campo === 'cadorno' && !e.adorno));
/** El código para guardar. Sin la sigla: la pone el objeto (`conSigla()` de bot/crews.js). Liso y fino sin extras, el corto. */
export function escribirPiezas(e) {
  const ex = extrasDe(e).map(([k, campo]) => k + '-' + e[campo]).join(',');
  const corto = 'esc:' + e.forma + '.' + e.simb + '.' + e.a + '.' + e.b;
  const div = e.div || 'liso', borde = e.borde || 'fino';
  return (div === 'liso' && borde === 'fino' ? corto : corto + '.' + div + '.' + borde + '.' + (e.c || e.b)) + (ex ? '~' + ex : '');
}
/** ¿Vale para guardar? Además de leerse: que el símbolo se vea, y la sigla sólo donde se muestra. */
export function piezasOk(cod) {
  const e = typeof cod === 'string' && cod.length <= 200 ? leerPiezas(cod) : null;
  return !!e && !colorChoca(e.a, e.b) && (!e.sigla || llevaSigla(e));
}
/** ¿La sigla de la crew se ve en este escudo? (como símbolo o en la cinta) */
export const llevaSigla = (e) => !!e && (e.simb === 'sigla' || e.adorno === 'cinta');
/** Cambia (o saca) la sigla que va adentro del código. */
export function ponerSigla(cod, sigla) {
  const s = String(cod || '').normalize('NFC');
  const e = leerPiezas(s);
  if (!llevaSigla(e)) return cod;
  const corte = s.indexOf('~');
  let base = corte < 0 ? s : s.slice(0, corte);
  if (e.sigla) base = base.slice(0, base.length - e.sigla.length - 1);
  return base + (sigla ? '.' + sigla : '') + (corte < 0 ? '' : s.slice(corte));
}
/** ¿Lo abrió la crew? `m`: `{tm, u}`, su mejor tier y sus semanas unidas. */
export const abre = (pide, m) => (Number((m && m.tm) || 0) >= (pide.t || 0)) && (Number((m && m.u) || 0) >= (pide.u || 0));
/** El adorno que le falta ganarse a este escudo, o `''`. */
export function adornoCerrado(cod, m) {
  const e = leerPiezas(cod);
  return e && e.adorno && !abre(ABRE_ADORNO[e.adorno], m) ? e.adorno : '';
}

/** 🔌 Las piezas que ya estaban antes de la tanda del 26/12/2026. Mientras la tarjeta de crew está apagada (`CARTA_ON` de bot/crews.js) son las
 *  únicas que se ofrecen y se aceptan: lo nuevo de crews sale todo junto (Dlx, 27/12/2026). Al prenderla, valen todas. */
export const DE_ANTES = { forma: ['escudo', 'circulo', 'hexagono', 'rombo', 'estandarte', 'octagono', 'redondo', 'biselado'],
  simb: ['corona', 'micro', 'llama', 'rayo', 'estrella', 'calavera', 'diamante', 'ojo', 'puno', 'alas', 'espadas', 'auriculares', 'vinilo', 'ancla', 'luna', 'sol',
    'trofeo', 'dado', 'laurel', 'spray', 'sigla'], div: ['liso', 'partido', 'cortado', 'banda', 'franja', 'chevron', 'cuartelado'], borde: BORDES_ANTES };
/** Las claves que se pueden elegir hoy, por campo: `piezasHoy(false).simb`. */
export const piezasHoy = (abierto) => (abierto ? { forma: Object.keys(FORMAS), simb: Object.keys(SIMBOLOS), div: Object.keys(DIVISIONES), borde: BORDES } : DE_ANTES);
/** ¿Este escudo está hecho sólo con las de antes? */
export function esDeAntes(cod) {
  const e = leerPiezas(cod);
  return !!e && !esNuevo(e) && [e.a, e.b, e.c || e.b].every((c) => COLORES.includes(c))
    && Object.keys(DE_ANTES).every((k) => DE_ANTES[k].includes(e[k] || (k === 'div' ? 'liso' : 'fino')));
}

/** ¿Se dibuja por el camino nuevo? Un escudo sin extras y con un borde de antes sigue por el de siempre, sin cambiar nada. */
export const esNuevo = (e) => !BORDES_ANTES.includes(e.borde || 'fino') || extrasDe(e).length > 0;

const escXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const trazoDe = (simb, col, ancho) => '<path d="' + SIMBOLOS[simb] + '" fill="' + (TRAZO.has(simb) ? 'none' : '#' + col) + '"' + (HUECOS.has(simb) ? ' fill-rule="evenodd"' : '') +
  ' stroke="#' + col + '" stroke-width="' + ((TRAZO.has(simb) ? 6 : 2) + (ancho || 0)) + '" stroke-linejoin="round" stroke-linecap="round"/>';
const textoDe = (txt, y, tam, col, orilla) => '<text x="50" y="' + y + '" dy="0.35em" text-anchor="middle" font-size="' + tam + '" font-weight="900" fill="#' + col + '" stroke="#030304" stroke-width="' + orilla +
  '" paint-order="stroke" style="font-family:Archivo,sans-serif;letter-spacing:-0.02em">' + escXml(txt) + '</text>';

/**
 * EL ESCUDO CON EXTRAS, en SVG: lo de adentro de un `viewBox` de 100 × 100. `uid`: para que dos en la misma página no
 * compartan el recorte. ⚠️ `_nuevo()` de comun/logo_crew.py escribe EXACTAMENTE lo mismo: los ata
 * `bot/escudo_casos.json` (`node bot/escudo_prueba.mjs` y `python comun/logo_crew.py`). Sin decimales: las dos lenguas los
 * escriben distinto.
 */
export function dibujoNuevo(e, sigla, uid) {
  const forma = FORMAS[e.forma], div = DIVISIONES[e.div || 'liso'], borde = e.borde || 'fino';
  const c = e.c || e.b, orilla = e.cborde || '030304', txt = String(e.sigla || sigla || '?').slice(0, 4);
  const id = uid || 'k';
  const p = ['<defs><clipPath id="' + id + '"><path d="' + forma + '"/></clipPath>'];
  if (e.tex) {
    const [w, h] = TEXTURA_TAM[e.tex].split(' ');
    p.push('<pattern id="' + id + 't" width="' + w + '" height="' + h + '" patternUnits="userSpaceOnUse"><path d="' + TEXTURAS[e.tex] + '" fill="#' + (luz(e.a) > 0.4 ? '030304' : 'f6f6f6') + '" fill-rule="evenodd"/></pattern>');
  }
  p.push('</defs>');
  const ad = e.adorno || '';
  const adorno = ad && ad !== 'cinta' ? '<path d="' + ADORNOS[ad] + '" fill="#' + (e.cadorno || c) + '" stroke="#030304" stroke-width="2" stroke-linejoin="round"/>' : '';
  if (DETRAS.has(ad)) p.push(adorno);
  // con adorno, el escudo deja lugar: a las cuatro quintas partes, y un poco más abajo si va algo arriba
  if (ad) p.push('<g transform="translate(' + LUGAR_AD[ad] + ')">');
  p.push('<path d="' + forma + '" fill="#' + e.a + '"/>');
  if (div) p.push('<path d="' + div + '" fill="#' + c + '" clip-path="url(#' + id + ')"/>');
  if (e.tex) p.push('<rect width="100" height="100" fill="url(#' + id + 't)" fill-opacity="0.' + [0, 12, 22, 36][e.texf || 2] + '" clip-path="url(#' + id + ')"/>');
  if (borde !== 'ninguno') {
    p.push('<path d="' + forma + '" fill="none" stroke="#' + orilla + '" stroke-width="' + (borde === 'grueso' ? 8 : 4) + '" stroke-linejoin="round"/>');
    if (borde === 'doble' || borde === 'punteado') {
      p.push('<path d="' + forma + '" fill="none" stroke="#' + c + '" stroke-width="3" stroke-linejoin="round"' + (borde === 'punteado' ? ' stroke-dasharray="1 7" stroke-linecap="round"' : '') +
        ' transform="translate(50 50) scale(0.84) translate(-50 -50)"/>');
    }
  }
  const tam = e.tam || 100, ee = tam < 100 ? '0.' + String(tam).padStart(2, '0') : '1.' + String(tam - 100).padStart(2, '0');
  p.push('<g transform="translate(50 ' + (50 - (e.sube || 0)) + ') rotate(' + (e.giro || 0) + ') scale(' + (e.espejo && e.simb !== 'sigla' ? '-' : '') + ee + ' ' + ee + ') translate(-50 -50)">');
  if (e.simb === 'sigla') p.push(textoDe(txt, 50, txt.length <= 2 ? 36 : txt.length === 3 ? 29 : 23, e.b, e.contorno ? 6 : 2));
  else p.push((e.contorno ? trazoDe(e.simb, '030304', 7) : '') + trazoDe(e.simb, e.b, 0));
  p.push('</g>');
  if (e.simb2) {
    const [x, y] = LUGARES[e.lugar2 || 'abajo'];
    p.push('<g transform="translate(' + x + ' ' + y + ') scale(0.32) translate(-50 -50)">' + trazoDe(e.simb2, '030304', 9) + trazoDe(e.simb2, e.c2 || e.b, 0) + '</g>');
  }
  if (ad) p.push('</g>');
  if (ad === 'cinta') {
    const cc = e.cadorno || c;
    p.push('<path d="M2 74 H14 V92 H2 L7 83 Z M98 74 H86 V92 H98 L93 83 Z" fill="#' + cc + '" stroke="#030304" stroke-width="2" stroke-linejoin="round"/><path d="M10 70 H90 V89 H10 Z" fill="#' + cc + '" stroke="#030304" stroke-width="2" stroke-linejoin="round"/>');
    p.push(textoDe(txt, 80, 16, luz(cc) > 0.4 ? '030304' : 'f6f6f6', 0));
  } else if (adorno && !DETRAS.has(ad)) p.push(adorno);
  return p.join('');
}
