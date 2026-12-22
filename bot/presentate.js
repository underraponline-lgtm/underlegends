// 🙋 «PRESÉNTATE» EN DRA (28/11/2026). Dlx: en •「🙋」preséntate la gente escribe quién es y nadie le contesta.
//
// Lo decidido (Dlx, 28/11/2026):
//   · UN PANEL FIJADO con una plantilla corta para copiar (`PLANTILLA`). 🔽 Más sencilla desde la tarde del 28/11/2026 (Dlx:
//     «creo que debería ser algo sencillo presentarte»): AKA · País · ¿Qué buscas? (competir, aprender, cypher, comunidad),
//     y «Algo más de ti» si quiere (su estilo, desde cuándo rapea, un referente). Lo publica herramientas/presentate_panel.py,
//     que lee la plantilla DE ACÁ (entre `PLANTILLA:inicio` y `PLANTILLA:fin`): no hay otra copia. La misma sale en el
//     formulario de «Presentarme» (la segunda manera, más abajo).
//   · 📬 EL CANAL SÓLO MUESTRA PRESENTACIONES (28/11/2026, Dlx: «que este mensaje no aparezca en preséntate. La cosa es que la
//     gente vea las presentaciones de los demás»). Lo personal —su tarjeta (la misma imagen de `/card`; sin carta,
//     «verifícate y te sale tu tarjeta»), su drop y los próximos pasos según «¿Qué buscas?» (`pasos()`: competir → los
//     eventos de hoy y «Para los nuevos» si jugó 2 o menos; aprender o cypher → el cypher de voz de boombap y «Para
//     los nuevos»; comunidad → #conversacion y las crews)— va SÓLO a esa persona: escribiendo en el chat, el bot reacciona
//     (`REACCION`) y lo suyo va a su buzón (`aSuBuzon()`: la campana de la página y su hilo privado); con el formulario, en
//     el efímero de «¡Listo!» (`listoMsg()`). «hola soy nuevo» recibe sólo una reacción: el panel fijado ya lo explica.
//   · A LOS RECIBIDORES, «🙋 Se presentó @x» con «Lo recibo yo» en •「🚪」recibidor (el `rcb:` del recibidor: la fila de
//     `rcb_pregunta` la pone `pedir()` con la etiqueta `presento`, que no frena sus respuestas), con las mismas horas y de a
//     tandas como la bienvenida. Eso lo arma y lo junta el grabador (grabador/presentate.js).
//   · EL PREMIO: UN Dragón Drop, UNA VEZ POR CUENTA EN LA VIDA, sólo para verificados (Miembro de DRA). Sin verificar, la
//     respuesta sale igual, dice «verifícate para cobrar tu premio» y el premio queda PENDIENTE: «🎁 Cobrar mi drop»
//     (`prs:cobrar:<id>:<verificar>`) lo vuelve a mirar, y la vuelta de cada hora del vigía (`revisar()`) lo paga solo en
//     cuanto el ciclo lo trae como Miembro. El drop sale de `dropDar()` con el origen `presentate:<id>`, y «🎁 Abrir mi
//     drop» es el `dd:drop:x:<id>` de siempre (el de `/drops`: lo abre efímero).
//   · SÓLO LAS PRESENTACIONES DE VERDAD (`calidad()`): 2 de los 3 datos de la plantilla, o 15 palabras o más (con 10
//     distintas). «hola soy nuevo» no cuenta: se le contesta amable con la plantilla (una vez por día como mucho).
//   · NUNCA DOS VECES: la fila de `presentate` es la marca (no el origen del drop, que lleva el ID: con `mudarCuenta()` la
//     cuenta nueva tendría otro). `mudar()` la pasa a la cuenta nueva; «olvidarme» la borra (`olvidar()`).
//
// ⚠️ NUNCA SE GUARDA EL TEXTO. El objeto guarda IDs, si fue de verdad, si cobró y las horas. El texto pasa por el Worker
// una vez (para medirlo y sacar el AKA y el país del aviso de los recibidores) y se va.
// ⚠️ NUNCA POR DM. ⚠️ Texto público en español de «tú», sin rayas largas.
import * as V from './vista.js';
import { SALA } from './salas.js';
// 🎀 la decoración de DRA (bot/deco.js): el título, el punto blanco, la línea
import * as D from './deco.js';

export const GUILD_DRA = '841017460341604382';
//: ◢◤🏴◥◣ Miembro: el verificado de DRA (= `verificados.ROL_MIEMBRO` y `ROL_MIEMBRO` de bot/verificar_dc.js)
export const ROL_MIEMBRO = '1101257512273055745';
export const PAGINA = 'https://underlegends.pages.dev';
export const URL_DROPS = PAGINA + '/freestyle-rap/?drops=1';
export const URL_CREWS = PAGINA + '/freestyle-rap/ranking/crews';
//: el origen del drop (`dropDar()` no repite un origen: es la segunda traba, la primera es la fila de `presentate`)
export const ORIGEN = (id) => 'presentate:' + id;

// ═══ ✏️ LOS NÚMEROS ════════════════════════════════════════════════════════════════════════════════════════════════
export const CAMPOS_MIN = 2;            // una presentación de verdad: 2 de los 3 datos de la plantilla (`CUENTAN`)…
export const PALABRAS_MIN = 15;         // …o 15 palabras…
export const DISTINTAS_MIN = 10;        // …de las que al menos 10 distintas («jaja jaja jaja…» no es una presentación)
//: los datos que cuentan: los tres de la plantilla. Lo de «Algo más de ti» (el estilo, desde cuándo, un referente) se
//: reconoce y se agradece, pero no suma: es opcional
export const CUENTAN = ['aka', 'pais', 'busca'];
export const MAX_TEXTO = 2000;          // lo que acepta la ruta (Discord deja 2.000 sin Nitro)
export const PLANTILLA_MS = 24 * 3600 * 1000;   // la plantilla, una vez por día por persona
export const OTRA_MS = 24 * 3600 * 1000;        // si se presenta otra vez: una respuesta por día
export const HORA_MAX = 30;             // y entre todos, 30 respuestas por hora como mucho (una oleada no es 300 respuestas)
export const PENDIENTES_VUELTA = 200;   // los pendientes que mira cada vuelta del vigía
export const NUEVOS_EV = 2;             // «Para los nuevos» es para quien jugó 2 eventos o menos
const SNOW = /^\d{15,22}$/;
const HORA = 3600 * 1000;
const DIA = 24 * HORA;

// ═══ ✏️ LA PLANTILLA. herramientas/presentate_panel.py la lee de acá: JSON puro entre las dos marcas ═════════════════
// PLANTILLA:inicio
export const PLANTILLA = {
  "campos": [
    ["aka", "AKA:"],
    ["pais", "País:"],
    ["busca", "¿Qué buscas? (competir, aprender, cypher, comunidad)"],
    ["mas", "Algo más de ti (opcional):"]
  ],
  "titulo": "Preséntate",
  "intro": "Preséntate en 10 segundos: toca «Presentarme» o escribe estas 3 cosas en este canal. Tu tarjeta y tus próximos pasos te llegan sólo a ti.",
  "premio": "Te ganas un Dragón Drop: uno por cuenta, para los verificados. Si todavía no te verificaste, lo cobras igual después de verificarte.",
  "pie": "Con 2 de las 3 primeras ya cuenta.",
  "boton": ["Presentarme", "🙋"],
  "modal_titulo": "Preséntate en DRA 🙋",
  "modal": [
    ["aka", "AKA", "Tu nombre de batalla", "Por ejemplo: El Tigre", 1, 32, true],
    ["pais", "País", "De dónde eres", "Por ejemplo: México", 1, 40, true],
    ["busca", "¿Qué buscas?", "Elige una o varias", "Elige lo que buscas", 0, 0, true],
    ["mas", "Algo más de ti", "Opcional: tu estilo, desde cuándo rapeas, un referente…", "Por ejemplo: rapeo hace 2 años, técnico, me inspira Aczino", 2, 300, false]
  ],
  "opciones": [
    ["competir", "Competir", "Batallas y eventos de la Liga", "🎤"],
    ["aprender", "Aprender", "Mejorar y practicar", "🌱"],
    ["cypher", "Cypher", "Rapear en los cyphers de voz", "🎙️"],
    ["comunidad", "Comunidad", "Conocer gente y una crew", "💬"]
  ]
};
// PLANTILLA:fin
/** La plantilla como se copia: un bloque de código (en el teléfono se copia entero con un toque) */
export const plantillaTexto = () => '```\n' + PLANTILLA.campos.map((c) => c[1]).join('\n') + '\n```';

// ═══ 🔎 EL DETECTOR: ¿es una presentación de verdad? ══════════════════════════════════════════════════════════════
/** Sin tildes ni mayúsculas (la ñ queda como n: «años» y «anos» son lo mismo) */
export const sinTilde = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const CUSTOM = /<a?:[A-Za-z0-9_~]{2,32}:\d{15,22}>/g;
const MENCION = /<(@[!&]?|#)\d{15,22}>/g;
const URL_RE = /https?:\/\/\S+/g;
const BANDERA = /[\u{1F1E6}-\u{1F1FF}]{2}/u;
const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu;
/** El texto sin lo que no son palabras: emojis (propios y unicode), menciones, links y el markdown */
export function limpiar(texto) {
  return String(texto || '').replace(CUSTOM, ' ').replace(MENCION, ' ').replace(URL_RE, ' ').replace(EMOJI, ' ')
    .replace(/[*_~`|>]/g, ' ').replace(/[ \t]+/g, ' ');
}

//: cada campo: cómo empieza su renglón («AKA: …», «Pais - …», «¿desde kuando rapeas? …»), con faltas y sin tildes
const CLAVES = {
  aka: /^(?:mi\s+|tu\s+)?(?:a\.?\s?k\.?\s?a\.?|alias|apodo|nombre(?:\s+artistico)?|nick|name)\b/,
  pais: /^(?:mi\s+|tu\s+)?(?:pais(?:\s+de\s+origen)?|paiz|pa[ie]s|nacionalidad|de\s+donde\s+(?:eres|soy)|desde\s+donde|country)\b/,
  desde: /^(?:¿\s*)?(?:desde\s+(?:cuando|kuando|cuamdo|q\s+ano|que\s+ano)|hace\s+cuanto|cuanto\s+tiempo|tiempo(?:\s+rapeando|\s+improvisando)?|experiencia|rapeo\s+desde|empece)\b/,
  estilo: /^(?:mi\s+|tu\s+)?(?:estilo|stilo|estylo|estylo|style|estilos)\b/,
  referente: /^(?:un\s+|mi\s+|mis\s+|tu\s+)?(?:referentes?|refentes?|referencias?|idolos?|inspiracion(?:es)?|influencias?|rapero\s+favorito|freestyler\s+favorito|favoritos?)\b/,
  busca: /^(?:¿\s*)?(?:(?:que|q|k|ke)\s+(?:buscas|busco|bucas|vienes\s+a\s+buscar)|busco|buscando|objetivo|vengo\s+a|a\s+que\s+vienes)\b/,
  // «Algo más de ti (opcional):» de la plantilla: se lee (para que su texto no se confunda con otro campo), no cuenta
  mas: /^algo\s+mas(?:\s+de\s+ti)?\b/,
};
//: lo que dice cada campo sin renglón propio («me llamo Fulano», «soy de Chile», «rapeo hace 2 años»…)
const PAISES = 'argentina|chile|colombia|mexico|peru|uruguay|paraguay|bolivia|ecuador|venezuela|espana|guatemala|honduras|'
  + 'el salvador|salvador|nicaragua|costa rica|panama|cuba|dominicana|republica dominicana|puerto rico|estados unidos|usa|brasil';
const NUM = '(?:\\d{1,2}|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|medio|par\\s+de|varios|varias|pocos|pocas)';
const LIBRE = {
  aka: /\b(?:me\s+llamo|me\s+dicen|mi\s+(?:aka|a\.k\.a|nombre|apodo|alias)\s+es|conocido\s+como|conocida\s+como|aka)\s+[a-z0-9]{2,}/,
  pais: new RegExp('\\b(?:soy\\s+de|vengo\\s+de|vivo\\s+en|desde)\\s+(?:' + PAISES + ')\\b|\\b(?:' + PAISES + ')\\b'),
  desde: new RegExp('\\b(?:hace|desde\\s+hace|llevo|tengo)\\s+' + NUM + '\\s+(?:anos?|meses?|semanas?|dias?)\\b|\\bdesde\\s+(?:el\\s+)?(?:19|20)\\d\\d\\b'
    + '|\\b(?:rapeo|improviso|rapeando|improvisando|freestyleando)\\s+(?:desde|hace)\\b'),
  estilo: /\bmi\s+estilo\b|\b(?:soy|me\s+considero)\s+(?:un\s+|una\s+)?(?:tecnic[oa]|punchliner[oa]|metric[oa]|ingenios[oa]|agresiv[oa]|flower[oa]|conceptual|lirico|lirica)\b|\b(?:punchlines?|metricas?|flow|tecnica|ingenio|storytelling|agresividad)\b/,
  referente: /\b(?:mi\s+referente|mis\s+referentes|me\s+inspira|me\s+inspiran|mi\s+inspiracion|admiro\s+a|mi\s+idolo|mis\s+idolos|mi\s+rapero\s+favorito|fan\s+de)\b/,
  busca: /\b(?:busco|vengo\s+a|quiero|me\s+gustaria|mi\s+objetivo)\b.{0,60}\b(?:compet\w*|batall\w*|torne\w*|aprend\w*|mejor\w*|practic\w*|entren\w*|c[iy]ph?er\w*|sifer|comunidad|amig\w*|conocer)\b/,
};
//: lo que busca, por categoría (sobre lo que dice «¿Qué buscas acá?», o sobre lo que dijo después de «busco», «quiero»…)
export const BUSCA = {
  competir: /compet|compit|batall|bataya|torne|\btirar\b|\btiro\b|ranking|\bliga\b|evento|ganar|campeon|rankear|\bcompe\b/,
  aprender: /aprend|mejorar|practic|entrena|entreno|clases|crecer|perfeccion|progres|\bpulir\b/,
  cypher: /c[iy]ph?er|sifer|saifer|cifer|cyfer|freestylear|improvisar\s+con/,
  comunidad: /comunidad|amig|conocer|\bgente\b|pasarla|pasar\s+el\s+rato|hablar|charlar|convivir|familia|\bcrews?\b|\bcompas\b|\bpanas\b|parceros|socializar/,
};
const PLACEHOLDER = /competir.*aprender.*cypher.*comunidad/;
//: «hola soy nuevo» y parecidos: un intento de presentarse (se le contesta con la plantilla)
const INTENTO = /\b(?:hola|ola|holi|holaa+|buenas|buenos\s+dias|saludos|wenas|hey|que\s+tal|soy|me\s+presento|presento|presentacion|nuev[oa]s?|nuevit[oa]|recien|aka|me\s+llamo|llegue|acabo\s+de\s+(?:entrar|llegar))\b/;
const ETIQUETA_SOLA = /^[\s:¿?¡!.\-=–>→]*$/;
//: «AKA: Fulano País: Chile» en un solo renglón: cada clave seguida de «:», «-» o «=» abre su renglón (en el texto sin
//: tildes, y la misma regla en el original, para sacar el AKA y el país como los escribió)
const SALTO = /\s(?=(?:aka|a\.k\.a|pais|paiz|estilo|referentes?|desde\s+cuando|que\s+buscas|q\s+buscas)\s*[:\-=])/g;
const SALTO_ORIGINAL = /\s(?=(?:aka|a\.k\.a|pa[ií]s|paiz|estilo|referentes?|desde\s+cu[aá]ndo|qu[eé]\s+buscas|q\s+buscas)\s*[:\-=])/gi;
const AKA_SUELTO = /\b(?:me\s+llamo|me\s+dicen|mi\s+(?:aka|nombre|apodo|alias)\s+es|conocid[oa]\s+como)\s+([^\s,.;:!?¡¿]{2,})/i;

//: lo que la plantilla trae pegado después de la clave, que no es una respuesta («¿Desde cuándo rapeas?», «¿Qué buscas
//: acá? (competir, aprender, cypher, comunidad)»): se saca antes de mirar si quedó algo
const RESTO = {
  desde: /^[\s¿?]*(?:rapeas|rapeo|improvisas|haces\s+free|tiras|rapeando)\b/,
  busca: /^[\s¿?]*(?:aca|aqui|en\s+dra)\b/,
  mas: /^[\s(]*opcional[\s)]*/,
};
//: las etiquetas de la plantilla (la de hoy y la primera, por si alguien pega la vieja), sin tildes: no son palabras suyas
const DE_LA_PLANTILLA = /\b(?:a\.?k\.?a|pais|(?:que|q)\s+buscas(?:\s+aca)?|algo\s+mas\s+de\s+ti|opcional|desde\s+cuando\s+rapeas|tu\s+estilo|un\s+referente)\b/g;
const ENTRE_PARENTESIS = /\(\s*competir\s*,?\s*aprender\s*,?\s*cypher\s*,?\s*(?:y\s+|o\s+)?comunidad\s*\)/;

/** El valor que sigue a la clave `k` de un renglón (sin separadores ni lo de la plantilla), o '' si no hay nada que valga */
function valorDe(resto, k = '') {
  let v = String(resto || '');
  if (RESTO[k]) v = v.replace(RESTO[k], '');
  v = v.replace(ENTRE_PARENTESIS, ' ').replace(/^[\s:¿?¡!.\-=–>→)(]+/, '').replace(/\s+$/, '');
  if (ETIQUETA_SOLA.test(v) || PLACEHOLDER.test(v)) return '';
  // lo que queda tiene que tener al menos 2 letras o un número (un «-» o un «?» solos no son una respuesta)
  return /[a-z0-9].*[a-z0-9]|\d/.test(v) ? v : '';
}

/**
 * ¿Es una presentación de verdad? `{real, campos: [..], palabras, distintas, intento, busca: [..], aka, pais}`. Pura.
 *   · `campos`: los de la plantilla que tienen algo (un renglón «AKA: Fulano», o dicho suelto: «me llamo Fulano»)
 *   · `real`: `CAMPOS_MIN` de los de `CUENTAN` (AKA, país, qué buscas), o `PALABRAS_MIN` palabras (con `DISTINTAS_MIN` distintas)
 *   · `intento`: no llega, pero parece que quiso presentarse («hola soy nuevo»): se le manda la plantilla
 *   · `busca`: `competir` · `aprender` · `cypher` · `comunidad` (lo que dijo en «¿Qué buscas acá?»)
 *   · `aka` y `pais`: lo que puso, cortado y sin markdown, para el aviso de los recibidores (nunca se guarda)
 */
export function calidad(texto) {
  const crudo = String(texto || '').slice(0, MAX_TEXTO);
  const t = sinTilde(limpiar(crudo));
  // «AKA: Fulano País: Chile» en un solo renglón: cada clave seguida de «:» o «-» abre su renglón
  const conSaltos = t.replace(SALTO, '\n');
  const renglones = conSaltos.split(/\n+/).map((l) => l.replace(/^[\s\-•·*>\d.)]+/, '').trim()).filter(Boolean);
  const campos = new Set();
  const valores = {};
  for (const l of renglones) {
    for (const [k, re] of Object.entries(CLAVES)) {
      const m = re.exec(l);
      if (!m) continue;
      const v = valorDe(l.slice(m[0].length), k);
      if (v) { campos.add(k); if (!valores[k]) valores[k] = v; }
      break;
    }
  }
  const plano = renglones.join(' \n ');
  for (const [k, re] of Object.entries(LIBRE)) if (!campos.has(k) && re.test(plano)) campos.add(k);
  if (!campos.has('pais') && BANDERA.test(crudo)) campos.add('pais');
  // ⚠️ las palabras de la PLANTILLA no cuentan: pegada sin llenar son 13 palabras (16 la vieja), y con el corte en 15 una
  // plantilla vacía casi contaba como presentación
  const tokens = t.replace(ENTRE_PARENTESIS, ' ').replace(DE_LA_PLANTILLA, ' ').match(/[a-z0-9]*[a-z][a-z0-9]*/g) || [];
  const palabras = tokens.length;
  const distintas = new Set(tokens).size;
  const cuentan = CUENTAN.filter((k) => campos.has(k)).length;
  const real = cuentan >= CAMPOS_MIN || (palabras >= PALABRAS_MIN && distintas >= DISTINTAS_MIN);
  // lo que busca: el renglón de «¿Qué buscas acá?», o lo que viene después de «busco / quiero / vengo a…»
  let sobre = valores.busca || '';
  if (!sobre) {
    const m = /\b(?:busco|buscando|vengo\s+a|quiero|me\s+gustaria|mi\s+objetivo|estoy\s+aca\s+para|estoy\s+aqui\s+para)\b([^\n]{0,120})/.exec(plano);
    sobre = m ? m[1] : '';
  }
  const busca = Object.entries(BUSCA).filter(([, re]) => re.test(sobre)).map(([k]) => k);
  // el AKA y el país del original (con sus tildes y mayúsculas), del renglón que los trae
  const original = (k) => {
    const re = CLAVES[k];
    for (const l0 of limpiar(crudo).replace(SALTO_ORIGINAL, '\n').split(/\n+/)) {
      const l = l0.replace(/^[\s\-•·*>\d.)]+/, '').trim();
      const m = re.exec(sinTilde(l));
      // ⚠️ se corta el original por el largo de lo encontrado en la versión sin tildes: con letras precompuestas (lo que
      // manda Discord) miden lo mismo
      if (m && valorDe(sinTilde(l).slice(m[0].length), k)) return l.slice(m[0].length).replace(/^[\s:¿?¡!.\-=–>→]+/, '');
    }
    return '';
  };
  const corto = (s, n) => { let x = String(s || '').replace(/\s+/g, ' ').trim(); if (x.length > n) x = x.slice(0, n - 1).trimEnd() + '…'; return x; };
  // dicho suelto: «me llamo Fulano» (una palabra), y el país por su nombre o su bandera
  let aka = original('aka');
  if (!aka) { const m = AKA_SUELTO.exec(limpiar(crudo)); aka = m ? m[1] : ''; }
  let pais = original('pais');
  if (!pais) { const m = new RegExp('\\b(' + PAISES + ')\\b').exec(t); pais = m ? m[1].replace(/\b\w/g, (x) => x.toUpperCase()) : ''; }
  if (!pais) { const m = BANDERA.exec(crudo); pais = m ? m[0] : ''; }
  return {
    real, campos: [...campos], palabras, distintas, busca,
    intento: !real && palabras <= 40 && INTENTO.test(t),
    aka: corto(aka, 32), pais: corto(pais, 24),
  };
}

// ═══ ✉️ LOS MENSAJES ═══════════════════════════════════════════════════════════════════════════════════════════════
const canalUrl = (g, c) => 'https://discord.com/channels/' + g + '/' + c;
const esId = (x) => SNOW.test(String(x || ''));
const canal = (id, nombre) => (esId(id) ? '<#' + id + '>' : '#' + nombre);
export const botonSaludo = (nuevo, c) => V.boton('Saludar', 'rsal:' + nuevo + ':' + c, 1, { emoji: { name: '👋' } });
export const botonAbrir = (quien) => V.boton('Abrir mi drop', 'dd:drop:x:' + quien, 3, { emoji: { name: '🎁' } });
export const botonCobrar = (quien, verificar = '') => V.boton('Cobrar mi drop', 'prs:cobrar:' + quien + (esId(verificar) ? ':' + verificar : ''), 1,
  { emoji: { name: '🎁' } });
const botonVerificar = (g, verificar) => (esId(verificar) ? V.enlace('Verificarme', canalUrl(g, verificar), '✅') : V.enlace('Verificarme', V.URL_VINCULAR, '🔗'));

/**
 * Los próximos pasos según lo que busca: `[{linea, botones}]`, en el orden de `busca`. Sin nada que diga, los de
 * competir y los de comunidad (lo que sirve a casi todos). `links`: los canales de DRA (los busca el grabador por nombre).
 * `ev`: los eventos que jugó en la temporada (con `NUEVOS_EV` o menos, «Para los nuevos»). Pura.
 */
export function pasos(busca, links = {}, ev = 0, g = GUILD_DRA) {
  const L = links || {};
  const nuevo = Number(ev) <= NUEVOS_EV;
  const quiere = (busca && busca.length) ? busca : ['competir', 'comunidad'];
  const out = [];
  const enl = (txt, id, emo) => (esId(id) ? V.enlace(txt, canalUrl(g, id), emo) : null);
  const ya = new Set();
  for (const k of quiere) {
    const grupo = k === 'cypher' ? 'aprender' : k;
    if (ya.has(grupo)) continue;
    ya.add(grupo);
    if (grupo === 'competir') {
      out.push({ linea: '🎤 ' + D.fuerte('Para competir') + ': los eventos de hoy de toda la Liga están en ' + canal(L.eventos, 'eventos-hoy') + '.'
        + (nuevo ? ' ¿Es tu primera vez? Anótate en ' + canal(L.nuevos, 'evento-nuevos') + ', sólo para los que empiezan.' : ''),
      botones: [enl('Eventos de hoy', L.eventos, '📅'), nuevo ? enl('Para los nuevos', L.nuevos, '🐣') : null] });
    } else if (grupo === 'aprender') {
      out.push({ linea: '🌱 ' + D.fuerte(k === 'cypher' ? 'Para rapear en cypher' : 'Para aprender') + ': entra al cypher de voz '
        + canal(L.primeros || SALA, 'cypher boombap') + ' y súmate a quien esté. En ' + canal(L.nuevos, 'evento-nuevos')
        + ' también se arman cyphers con gente que recién empieza.',
      botones: [enl('Cypher boombap', L.primeros || SALA, '📻'), enl('Para los nuevos', L.nuevos, '🐣')] });
    } else if (grupo === 'comunidad') {
      out.push({ linea: '💬 ' + D.fuerte('Para conocer gente') + ': charla en ' + canal(L.conversacion, 'conversacion')
        + ' y busca una crew en ' + canal(L.crews, 'crews') + '.',
      botones: [enl('Conversación', L.conversacion, '💬'), esId(L.crews) ? enl('Las crews', L.crews, '🛡️') : V.enlace('Las crews', URL_CREWS, '🛡️')] });
    }
  }
  return out;
}

/**
 * 🙋 LO PERSONAL, SÓLO PARA QUIEN SE PRESENTÓ (28/11/2026, Dlx: «que este mensaje no aparezca en preséntate»). Desde el
 * formulario, todo en el efímero de «¡Listo!»: su carta (la de `/card`), si tiene; si no, «verifícate y te sale tu
 * tarjeta»; su drop (abrirlo, o «verifícate para cobrarlo»); los próximos pasos según lo que busca; y los botones. Sin
 * menciones (es efímero: no hay a quién avisar). `o`: `{quien, canal, msg, carta, verificado, pago: 'nuevo' | 'ya' |
 * 'pendiente', busca, links, ev, g}`. Pura.
 */
export function listoMsg(o) {
  const x = o || {};
  const g = x.g || GUILD_DRA, L = x.links || {}, quien = String(x.quien || '');
  const dentro = [];
  if (x.carta && x.carta.media && x.carta.media.url) dentro.push(V.galeria(x.carta));
  const ls = [D.saludo('¡Listo!') + ' Ya te presentaste en ' + canal(x.canal, 'presentate') + ': ahí la ven todos.'];
  ls.push(x.carta ? '🃏 Ésta es tu tarjeta: la muestras cuando quieras con `/card`.'
    : '🃏 Verifícate en ' + canal(L.verificar, 'verificate-aqui') + ' y te sale tu tarjeta de ' + D.fuerte('Servidor') + '.');
  if (x.pago === 'nuevo') ls.push('🎁 Te ganaste un ' + D.fuerte('Dragón Drop') + ' por presentarte: ábrelo con el botón de abajo.');
  else if (x.pago === 'pendiente') ls.push('🎁 Verifícate para cobrar tu premio, un ' + D.fuerte('Dragón Drop') + ': cuando estés, toca «Cobrar mi drop».');
  dentro.push(V.T(D.titulo('Bienvenido a DRA', { g, emoji: D.e('hurra', g), nivel: 3 }) + '\n' + D.puntos(ls, { g })));
  const ps = pasos(x.busca, L, x.ev, g);
  const lp = lineaParecidos(x.parecidos, x.busca);
  if (lp) dentro.push(V.T(lp));
  if (ps.length) dentro.push(V.T(D.linea(g) + '\n' + D.fuerte('Tus próximos pasos') + '\n' + D.puntos(ps.map((p) => p.linea), { g })));
  const accion = [esId(x.canal) && esId(x.msg) ? V.enlace('Ver mi presentación', canalUrl(g, x.canal) + '/' + x.msg, '↗️') : null,
    x.pago === 'nuevo' ? botonAbrir(quien) : x.pago === 'pendiente' ? botonCobrar(quien, L.verificar) : null,
    !x.verificado ? botonVerificar(g, L.verificar) : null];
  const vistos = new Set();
  const enlaces = ps.flatMap((p) => p.botones).filter((b) => b && !vistos.has(b.url) && vistos.add(b.url)).slice(0, 5);
  return V.mensaje({ color: V.COLOR.mag, efimero: true, dentro, filas: [accion, enlaces], sinVincular: true, menciones: { parse: [] } });
}

/** Lo que contesta «🎁 Cobrar mi drop» (efímero) según el objeto. Pura. */
export function cobrarMsg(j, quien, verificar = '', g = GUILD_DRA) {
  const e = String((j && (j.estado || j.error)) || '');
  if (e === 'cobrado') return V.avisoMsg('🎁 ¡Listo! Tu ' + D.fuerte('Dragón Drop') + ' ya es tuyo: ábrelo acá o en la página.',
    [botonAbrir(quien), V.enlace('Mis drops', URL_DROPS, '🐉')]);
  if (e === 'ya') return V.avisoMsg('Ya cobraste tu drop por presentarte: es uno por cuenta. Si no lo abriste, está en tus drops.',
    [botonAbrir(quien), V.enlace('Mis drops', URL_DROPS, '🐉')]);
  if (e === 'verificate') return V.avisoMsg('Primero verifícate' + (esId(verificar) ? ' en <#' + verificar + '>' : '') + ': eliges tu país y '
    + 'tu AKA. Después vuelve a tocar «Cobrar mi drop» y es tuyo.', [botonVerificar(g, verificar)]);
  if (e === 'sin_presentacion') return V.avisoMsg('Primero preséntate en este canal con la plantilla, y el drop sale solo.');
  return V.avisoMsg('No pude: prueba de nuevo en un minuto.');
}

/** El mismo mensaje con «Cobrar mi drop» cambiado por «Abrir mi drop» (después de cobrarlo). Sin que suene nadie. */
export function conAbrir(message, quien) {
  const comps = JSON.parse(JSON.stringify((message && message.components) || []));
  const cambia = (cs) => cs.map((c) => {
    if (c && c.type === 2 && /^prs:cobrar:/.test(String(c.custom_id || ''))) return botonAbrir(quien);
    if (c && Array.isArray(c.components)) return Object.assign({}, c, { components: cambia(c.components) });
    return c;
  });
  return { flags: V.V2, components: cambia(comps), allowed_mentions: { parse: [] } };
}

// ═══ 📝 LA SEGUNDA MANERA: EL FORMULARIO (28/11/2026, Dlx: «q hayan esas 2 maneras») ════════════════════════════════
// «🙋 Presentarme» en el panel fijado (`prs:modal`) abre un formulario de Discord (tipo 9) con las preguntas de
// `PLANTILLA.modal`; al mandarlo (`prs:m`) el Worker SOLO —sin el grabador, así anda también con `PRESENTATE=0`— publica
// la presentación en el canal (sus datos y «👋 Saludar»), le dice lo suyo en un efímero (`listoMsg()`), avisa a los
// recibidores y pasa por el mismo `pedir()` del objeto: un drop por cuenta, pendiente sin verificar, mudar y olvidar igual.
// Escribir la plantilla en el canal sigue andando exactamente igual.
// ⚠️ LAS CINCO PREGUNTAS VAN EN EL COMPONENTE «LABEL» (tipo 18), el de Discord desde 2025: es el único que deja poner un
// menú (lo que buscas, varias opciones) adentro de un formulario. `MODAL_LABEL = false` vuelve a las filas de texto de
// siempre (tipo 1 + tipo 4, como bot/verificar_dc.js) y «¿Qué buscas acá?» pasa a ser texto: `leerModal()` lee las dos.
export const MODAL_LABEL = true;
export const ID_BOTON = 'prs:modal';
export const ID_MODAL = 'prs:m';
//: cuánto se espera al objeto y al padrón antes de abrir el formulario igual (Discord corta a los 3 s; el objeto puede dormir)
export const ESPERA_MS = 1500;
//: de qué hora a qué hora (ET) se avisa a los recibidores: la copia de `HORAS` de grabador/bienvenida.js (la prueba las compara)
export const HORAS = [10, 24];
export const botonPresentarme = () => V.boton(PLANTILLA.boton[0], ID_BOTON, 1, { emoji: { name: PLANTILLA.boton[1] } });

/**
 * El formulario (la respuesta tipo 9 a «Presentarme»). `pre`: `{aka, pais}` del padrón, para que no tenga que escribirlos.
 * Topes de Discord: 5 componentes, título y etiquetas hasta 45, descripción y placeholder hasta 100. Pura.
 */
export function modalMsg(pre = {}, label = MODAL_LABEL) {
  const comps = PLANTILLA.modal.map(([id, et, desc, ph, estilo, max, req]) => {
    if (id === 'busca') {
      if (!label) {
        return { type: 1, components: [{ type: 4, custom_id: 'busca', style: 1, label: et, required: !!req, max_length: 80,
          placeholder: 'competir, aprender, cypher o comunidad' }] };
      }
      return Object.assign({ type: 18, label: et }, desc ? { description: desc } : {}, { component: { type: 3, custom_id: 'busca',
        placeholder: ph, min_values: req ? 1 : 0, max_values: PLANTILLA.opciones.length, required: !!req,
        options: PLANTILLA.opciones.map(([v, l, d, e]) => ({ label: l, value: v, description: d, emoji: { name: e } })) } });
    }
    const ti = { type: 4, custom_id: id, style: estilo, min_length: req ? 2 : 0, max_length: max, required: !!req, placeholder: ph };
    const v = String((pre || {})[id] || '').trim().slice(0, max);
    if (v.length >= 2) ti.value = v;
    if (!label) return { type: 1, components: [Object.assign({ label: et }, ti)] };
    return Object.assign({ type: 18, label: et }, desc ? { description: desc } : {}, { component: ti });
  });
  return { type: 9, data: { custom_id: ID_MODAL, title: PLANTILLA.modal_titulo, components: comps } };
}

/** Lo que vino en el formulario: `{aka, pais, desde, estilo, busca}` (`busca`, la lista del menú o el texto). Lee las filas
 *  de siempre (tipo 1) y el Label (tipo 18). Pura. */
export function leerModal(i) {
  const out = {};
  const uno = (c) => {
    if (!c || !c.custom_id) return;
    out[c.custom_id] = Array.isArray(c.values) ? c.values.map(String) : String(c.value == null ? '' : c.value);
  };
  for (const f of (i && i.data && i.data.components) || []) {
    if (f && f.component) uno(f.component);
    for (const c of (f && f.components) || []) uno(c);
  }
  return out;
}

/** Lo que escribió, para mostrarlo: sin menciones ni markdown que rompa el mensaje, en un renglón, cortado. Pura. */
export const seguro = (s, n = 60) => {
  let x = String(s == null ? '' : s).replace(/<(@[!&]?|#)\d{15,22}>/g, '').replace(/@(everyone|here)/gi, '@​$1')
    .replace(/\s+/g, ' ').trim();
  if (x.length > n) x = x.slice(0, n - 1).trimEnd() + '…';
  return x.replace(/([\\*_~|`>#])/g, '\\$1');
};

/**
 * ¿Cuenta? Desde el formulario, siempre que tenga los tres: su AKA, su país y qué busca (lo de «Algo más de ti» es
 * opcional). `{real, campos, busca, aka, pais, valores}`. Pura.
 */
export function deModal(f) {
  const x = f || {};
  const lleno = (v) => /[a-z0-9].*[a-z0-9]|\d/.test(sinTilde(limpiar(v)).trim());
  const busca = [...new Set(Array.isArray(x.busca) ? x.busca.filter((b) => BUSCA[b])
    : Object.entries(BUSCA).filter(([, re]) => re.test(sinTilde(x.busca))).map(([k]) => k))];
  const campos = ['aka', 'pais'].filter((k) => lleno(x[k])).concat(busca.length ? ['busca'] : [], lleno(x.mas) ? ['mas'] : []);
  const valores = { aka: seguro(x.aka, 32), pais: seguro(x.pais, 40), mas: seguro(x.mas, 300) };
  return { real: CUENTAN.every((k) => campos.includes(k)), campos, busca, aka: String(x.aka || '').trim().slice(0, 32),
    pais: String(x.pais || '').trim().slice(0, 24), valores };
}

/**
 * 🙋 La presentación que publica el bot en el canal (desde el formulario): sus datos y «👋 Saludar», que saluda en `saludo`
 * (#conversacion: el canal de presentaciones sólo muestra presentaciones). No suena nadie: la mención va adentro del
 * recuadro, y adentro de un recuadro una mención no avisa (Dlx). Lo suyo (su carta, el drop, los pasos) va en el efímero
 * de «¡Listo!» (`listoMsg()`). Pura.
 */
// 🪪 COMO SI LA PUBLICARA ELLA (29/11/2026, Dlx: «que la gente aparezca como su perfil, como su webhook, en vez de que
// ULAYA publique eso; y al costado de Saludar pon "Preséntate tú", y tu foto en el embed»). La presentación sale por un
// webhook del canal con su nombre y su foto (`publicarComo()`); adentro, su foto al costado de sus datos; y abajo
// «Saludar» y «Preséntate tú» (el mismo formulario del panel). Si el webhook falla, sale como antes (la publica ULAYA).
//: el nombre del webhook del canal (uno solo: el bot lo crea la primera vez y lo guarda en KV, `prs:webhook:<canal>`)
export const WEBHOOK_NOMBRE = 'Preséntate · DRA';
/** El nombre con que sale: su apodo en DRA, su nombre de Discord o su usuario (sin «discord»/«clyde», que Discord no deja). Pura. */
export function nombreDe(i) {
  const m = (i && i.member) || {}, u = m.user || (i && i.user) || {};
  const n = String(m.nick || u.global_name || u.username || 'Rapero').replace(/discord|clyde/gi, '').replace(/\s+/g, ' ').trim();
  return (n || 'Rapero').slice(0, 80);
}
/** Su foto: la de DRA si tiene una propia en el servidor, la de su cuenta, o la de Discord por defecto. Pura. */
export function fotoDe(i, g = GUILD_DRA) {
  const m = (i && i.member) || {}, u = m.user || (i && i.user) || {};
  const id = String(u.id || '');
  if (m.avatar && esId(id)) return 'https://cdn.discordapp.com/guilds/' + g + '/users/' + id + '/avatars/' + m.avatar + '.png?size=256';
  if (u.avatar && esId(id)) return 'https://cdn.discordapp.com/avatars/' + id + '/' + u.avatar + '.png?size=256';
  let n = 0;
  try { n = esId(id) ? Number((BigInt(id) >> 22n) % 6n) : 0; } catch (e) { n = 0; }
  return 'https://cdn.discordapp.com/embed/avatars/' + n + '.png';
}

//: lo que busca, dicho como lo diría la persona («Vengo a competir, aprender y conocer gente»)
const BUSCA_DICHO = { competir: 'competir', aprender: 'aprender', cypher: 'hacer cyphers', comunidad: 'conocer gente' };
const unir = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);
/** Los botones de abajo: «👋 Saludar» (si hay a dónde) y «🙋 Preséntate tú» */
const filaPresentacion = (quien, saludo) => V.fila(esId(saludo) ? botonSaludo(quien, saludo) : null,
  // 🙋 «Preséntate tú»: el mismo formulario del panel fijado, para el que lee y todavía no se presentó
  V.boton('Preséntate tú', ID_BOTON, 2, { emoji: { name: '🙋' } }));

/**
 * 🗣️ SIN RECUADRO, COMO LA ESCRIBIÓ ELLA (29/11/2026, Dlx: «dale», a «sin embed»): por el webhook sale con su nombre y su
 * foto, así que un recuadro la hacía ver como una ficha de bot. Texto suelto en primera persona («¡Hola! Soy Nube, de
 * México. Vengo a competir y aprender.»), la mención abajo y en chico (no suena: el nombre del webhook no se puede tocar
 * para abrir su perfil, la mención sí) y los dos botones. Su foto no va adentro: ya está al lado de su nombre. Pura.
 */
export function presentacionPropia({ quien, f, saludo = '' }) {
  const v = (f && f.valores) || {};
  const busca = ((f && f.busca) || []).map((b) => BUSCA_DICHO[b]).filter(Boolean);
  // «Soy @Nube (Nube)»: la mención (abre su perfil, no suena) y entre paréntesis su AKA (Dlx, 29/11/2026)
  const ls = ['¡Hola! Soy <@' + quien + '>' + (v.aka ? ' (**' + v.aka + '**)' : '') + (v.pais ? ', de ' + v.pais : '') + '.'];
  if (busca.length) ls.push('Vengo a ' + unir(busca) + '.');
  if (v.mas) ls.push('> ' + String(v.mas).replace(/\s*\n+\s*/g, ' '));
  ls.push('-# Se presentó con «' + PLANTILLA.boton[0] + '» del mensaje fijado.');
  return { flags: V.V2, components: [V.T(ls.join('\n')), filaPresentacion(quien, saludo)].filter((c) => c && (c.type !== 1 || c.components.length)),
    allowed_mentions: { parse: [] } };
}

/** La de respaldo, si el webhook no anda: la publica ULAYA, así que va en su recuadro, con la foto adentro. Pura. */
export function presentacionMsg({ quien, f, saludo = '', g = GUILD_DRA, foto = '' }) {
  const v = (f && f.valores) || {};
  const nombre = { competir: 'competir', aprender: 'aprender', cypher: 'cypher', comunidad: 'comunidad' };
  const ls = [v.aka ? D.fuerte('AKA') + ': ' + v.aka : '', v.pais ? D.fuerte('País') + ': ' + v.pais : '',
    (f && f.busca && f.busca.length) ? D.fuerte('Busca') + ': ' + f.busca.map((b) => nombre[b]).join(', ') : '',
    v.mas ? D.fuerte('Algo más') + ': ' + v.mas : ''];
  const cuerpo = D.titulo('Presentación de <@' + quien + '>', { g, emoji: '🙋', nivel: 3 }) + '\n' + D.puntos(ls, { g });
  return V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] }, dentro: [
    // 🖼️ su foto al costado de sus datos (una sección con miniatura); sin foto, el texto solo
    /^https:\/\//.test(String(foto || '')) ? V.seccion(cuerpo, V.mini(foto)) : V.T(cuerpo),
    V.T('-# Se presentó con «' + PLANTILLA.boton[0] + '» del mensaje fijado.'),
  ], filas: [filaPresentacion(quien, saludo)] });
}

/** Lo que ve sólo quien mandó el formulario y no pudo (ya se presentó, le faltó algo). Puras. */
export function yaMsg(e, g = GUILD_DRA) {
  const x = e || {};
  return V.avisoMsg('🙋 Ya te presentaste' + (esId(x.canal) ? ' en <#' + x.canal + '>' : '') + ': la presentación es una por cuenta.',
    esId(x.canal) && esId(x.msg) ? [V.enlace('Ver mi presentación', canalUrl(g, x.canal) + '/' + x.msg, '↗️')] : []);
}
export function faltanMsg(f) {
  const falta = { aka: 'tu AKA', pais: 'tu país', busca: 'qué buscas' };
  const no = CUENTAN.filter((k) => !((f && f.campos) || []).includes(k)).map((k) => falta[k]);
  return V.avisoMsg('Para que cuente, llena tu AKA, tu país y qué buscas' + (no.length ? ' (te faltó ' + no.join(' y ') + ')' : '')
    + '. Toca de nuevo para volver a intentarlo.', [botonPresentarme()]);
}
export const TXT_HORA = 'Hay muchas presentaciones en esta hora: prueba de nuevo en un rato.';
export const TXT_FALLO = 'No pude publicar tu presentación: prueba de nuevo en un minuto.';

/** La hora en el este (0 a 23) y si es de día para los recibidores (`HORAS`) */
export const horaET = (t) => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' })
  .format(new Date(t))) % 24;
export const deDia = (t, h = HORAS) => { const x = horaET(t); return x >= h[0] && x < h[1]; };

// ⚠️ LAS DOS COPIAS DEL GRABADOR (`resolver()` y `avisoMsg()` de grabador/presentate.js), porque el formulario no pasa
// por él y el grabador se despliega sin bot/. bot/presentate_prueba.mjs revienta si contestan distinto.
/** El nombre de un canal como se compara: NFKD, minúsculas, sólo letras y números (= `norma()` de grabador/recibidor.js) */
export const norma = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** Los canales de DRA que importan, por nombre (la copia de `resolver()` de grabador/presentate.js). Pura. */
export function resolverCanales(canales) {
  const r = { escucha: '', aviso: '', verificar: '', eventos: '', nuevos: '', primeros: '', conversacion: '', crews: '' };
  let eventos = '';
  for (const c of canales || []) {
    if (!c) continue;
    const n = norma(c.name);
    if (c.type === 2 || c.type === 13) { if (!r.primeros && n.endsWith('primerospasos')) r.primeros = String(c.id); continue; }
    if (c.type === 15) { if (!r.crews && n.endsWith('crews')) r.crews = String(c.id); continue; }
    if (c.type !== 0 && c.type !== 5) continue;
    if (!r.escucha && n.endsWith('presentate')) r.escucha = String(c.id);
    // 🔔 los avisos del bot van al canal privado del equipo (14/12/2026, Dlx: el recibidor es público y para que el staff
    // salude, «no que el bot spamee mensajes ahí»); el recibidor queda sólo si todavía no existe «avisos-nuevos»
    if (n.includes('avisosnuevos')) r.aviso = String(c.id);
    else if (!r.aviso && n.includes('recibidor')) r.aviso = String(c.id);
    if (!r.verificar && n.endsWith('verificateaqui')) r.verificar = String(c.id);
    if (!r.nuevos && (n.endsWith('eventonuevos') || n.endsWith('eventosnuevos'))) r.nuevos = String(c.id);
    if (!r.conversacion && n.endsWith('conversacion')) r.conversacion = String(c.id);
    if (!r.crews && n.endsWith('crews')) r.crews = String(c.id);
    if (!r.eventos && n.endsWith('eventoshoy')) r.eventos = String(c.id);
    if (!eventos && n.endsWith('eventos')) eventos = String(c.id);
  }
  if (!r.eventos) r.eventos = eventos;
  return r;
}
const limpioAviso = (s, n = 32) => String(s || '').replace(/[<>@#]/g, '').replace(/\s+/g, ' ').trim().slice(0, n)
  .replace(/([\\*_~|`])/g, '\\$1');
/** 🙋 El aviso de los recibidores (la copia de `avisoMsg()` de grabador/presentate.js; desde el formulario va de a uno). Pura. */
export function avisoRecibidores(es, g = GUILD_DRA) {
  const xs = (es || []).filter((e) => e && esId(e.nuevo) && esId(e.msg) && esId(e.canal));
  if (!xs.length) return null;
  const titulo = xs.length === 1 ? '### 🙋 Se presentó <@' + xs[0].nuevo + '>' : '### 🙋 Se presentaron ' + xs.length + ' personas';
  const linea = (e) => ['<@' + e.nuevo + '>', e.aka ? 'AKA **' + limpioAviso(e.aka) + '**' : '', e.pais ? limpioAviso(e.pais, 24) : '',
    (e.busca || []).length ? 'busca ' + e.busca.filter((b) => BUSCA[b]).join(', ') : ''].filter(Boolean).join(' · ');
  const dentro = [V.T(titulo), V.T(D.puntos(xs.map(linea), { g })),
    V.T('-# El bot ya ' + (xs.length === 1 ? 'le' : 'les') + ' contestó en <#' + xs[0].canal + '>. ' + (xs.length === 1 ? 'Recíbelo' : 'Recíbelos')
      + ' tú también 🙌')];
  const filas = xs.slice(0, 4).map((e, i) => ({ type: 1, components: [
    { type: 2, style: 3, label: xs.length === 1 ? 'Lo recibo yo' : 'Recibo a ' + (limpioAviso(e.aka, 20).replace(/\\/g, '') || 'la ' + (i + 1) + '.ª'),
      custom_id: 'rcb:' + e.msg, emoji: { name: '✋' } },
    { type: 2, style: 1, label: 'Saludar', custom_id: 'rsal:' + e.nuevo + ':' + (esId(e.saludo) ? e.saludo : e.canal), emoji: { name: '👋' } },
    { type: 2, style: 5, label: 'Ir al mensaje', url: canalUrl(g, e.canal) + '/' + e.msg, emoji: { name: '↗️' } },
  ] }));
  return { flags: V.V2, components: [{ type: 17, accent_color: 0x29B298, components: dentro }, ...filas], allowed_mentions: { parse: [] } };
}

// ═══ el objeto (`o` es el Durable Object: `o.sql`, `o.leer`, `o.guardar`, `o.dropDar`, `o.paseDatos`, `o.aBandeja`) ══
export function presentateTablas(sql) {
  // 🔒 sin el texto: quién, si fue de verdad (`real`; 0 = sólo se le mandó la plantilla), qué mensaje y dónde (el
  // primero de verdad), si cobró (`pago`) y cuándo, y la última respuesta (`t_resp`, para los frenos)
  sql.exec('CREATE TABLE IF NOT EXISTS presentate (quien TEXT PRIMARY KEY, real INTEGER NOT NULL DEFAULT 0, msg TEXT NOT NULL DEFAULT \'\', ' +
    "canal TEXT NOT NULL DEFAULT '', t INTEGER, pago INTEGER NOT NULL DEFAULT 0, t_pago INTEGER, t_resp INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID");
  sql.exec('CREATE INDEX IF NOT EXISTS presentate_pend ON presentate (real, pago)');
  // 👥 (28/11/2026) lo que busca, en categorías (`,competir,cypher,`): para «N personas buscan lo mismo que tú». Es la
  // opción que eligió (una de cuatro palabras), no lo que escribió: el texto sigue sin guardarse
  try { sql.exec("ALTER TABLE presentate ADD COLUMN busca TEXT NOT NULL DEFAULT ''"); } catch (e) { /* ya estaba */ }
}
const fila = (o, q, ...p) => o.sql.exec(q, ...p).toArray()[0] || null;

/** ¿Verificado? El rol de Miembro (firmado por Discord en el clic, o visto por el grabador), la lista del ciclo, o el dueño */
export function verificado(o, quien, rol = false, dueno = '') {
  if (rol === true || (dueno && quien === dueno)) return true;
  try { const P = o.paseDatos(); return !!(P && P.miembros && P.miembros.has(String(quien))); } catch (e) { return false; }
}
/** Los eventos de la temporada en curso (`jugo_temp`, con la temporada que escribió el ciclo), como el recibidor */
function eventosDe(o, quien) {
  let temp = 'prueba';
  try { const r = o.leer('racha_cfg'); if (r && r.temp) temp = String(r.temp); } catch (e) { /* la de arranque */ }
  try { const f = fila(o, 'SELECT eventos FROM jugo_temp WHERE quien = ? AND temp = ?', quien, temp); return f ? Number(f.eventos) || 0 : 0; } catch (e) { return 0; }
}
/** El tope de la hora entre todos: `true` si todavía hay lugar (y lo cuenta) */
function hayLugar(o, ahora) {
  const h = Math.floor(ahora / HORA);
  const c = o.leer('prs_hora') || {};
  const n = c.h === h ? Number(c.n) || 0 : 0;
  if (n >= HORA_MAX) return false;
  o.guardar('prs_hora', { h, n: n + 1 });
  return true;
}
// ═══ 👥 «N PERSONAS BUSCAN LO MISMO QUE TÚ» (28/11/2026) ════════════════════════════════════════════════════════════
// Dlx: «que después de presentarte la IA te presente a personas similares con gustos similares… quizás eso sea demasiado…
// que al final te diga un número aleatorio que X personas comparten tus gustos». El número NO es aleatorio: es cuántos de
// los que se presentaron eligieron algo de lo mismo en «¿Qué buscas?» (inventarlo sería mentirle a quien recién llega). Con
// menos de `PARECIDOS_MIN` no se dice nada: «1 persona» no invita a nada (como el umbral de 3 de los puestos).
export const PARECIDOS_MIN = 3;
/** `,competir,cypher,` (sólo las cuatro de `BUSCA`, en su orden). Pura. */
export const buscaFila = (busca) => {
  const xs = Object.keys(BUSCA).filter((k) => (Array.isArray(busca) ? busca.map(String) : []).includes(k));
  return xs.length ? ',' + xs.join(',') + ',' : '';
};
/** Cuántos OTROS se presentaron buscando algo de lo mismo. 0 sin nada que comparar */
export function parecidos(o, quien, busca) {
  const xs = buscaFila(busca).split(',').filter(Boolean);
  if (!xs.length) return 0;
  try {
    const f = fila(o, 'SELECT COUNT(*) AS n FROM presentate WHERE real = 1 AND quien <> ? AND (' + xs.map(() => 'busca LIKE ?').join(' OR ') + ')',
      quien, ...xs.map((x) => '%,' + x + ',%'));
    return f ? Number(f.n) || 0 : 0;
  } catch (e) { return 0; }
}
/** La línea: «👥 12 personas de DRA buscan lo mismo que tú (competir y cypher).» o '' con pocas. Pura. */
export function lineaParecidos(n, busca) {
  const xs = buscaFila(busca).split(',').filter(Boolean);
  if (!xs.length || !(Number(n) >= PARECIDOS_MIN)) return '';
  const que = xs.length === 1 ? xs[0] : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1];
  return '👥 ' + D.fuerte(n + ' personas') + ' de DRA buscan lo mismo que tú (' + que + '). Salúdalas en preséntate.';
}

/** Le da el drop, una vez: la fila dice si ya cobró; `dropDar()` no repite el origen. `true` si lo dio ahora */
function pagar(o, quien, ahora) {
  const f = fila(o, 'SELECT pago FROM presentate WHERE quien = ? AND real = 1', quien);
  if (!f || Number(f.pago) === 1) return false;
  const r = o.sql.exec('UPDATE presentate SET pago = 1, t_pago = ? WHERE quien = ? AND real = 1 AND pago = 0', ahora, quien);
  if (r && r.rowsWritten === 0) return false;
  try { o.dropDar(quien, ORIGEN(quien), 0, ahora); } catch (e) { /* la fila ya dice que cobró: no se reintenta para no dar dos */ }
  return true;
}

/**
 * 📨 Una presentación (`/presentate-pedir`, sólo del Worker): `{quien, msg, canal, real, intento, miembro}`. Devuelve
 * `{estado, ...}`:
 *   · `nada`: no se contesta (no es nada, ya se presentó y esto es charla, o el tope de la hora)
 *   · `espera`: ya se le contestó hace poco (la plantilla o una presentación repetida, una vez por día)
 *   · `plantilla`: «hola soy nuevo»: se le manda la plantilla
 *   · `nuevo`: su primera presentación de verdad (con `pago: 'nuevo' | 'pendiente'`): respuesta y aviso a los recibidores
 *   · `otra`: ya se había presentado (con `pago: 'ya' | 'pendiente'`): respuesta, sin aviso
 * Siempre con `verificado` y `ev` (sus eventos de la temporada).
 */
export function pedir(o, d, ahora = Date.now(), dueno = '') {
  const quien = String((d && d.quien) || ''), msg = String((d && d.msg) || ''), c = String((d && d.canal) || '');
  if (!esId(quien) || !esId(msg) || !esId(c)) return { error: 'faltan datos' };
  const f = fila(o, 'SELECT real, pago, t_resp FROM presentate WHERE quien = ?', quien);
  const ver = verificado(o, quien, d.miembro === true, dueno);
  const base = { verificado: ver, ev: eventosDe(o, quien) };
  if (!d.real) {
    if (f && Number(f.real) === 1) return { estado: 'nada', por: 'ya_presento' };
    if (!d.intento) return { estado: 'nada', por: 'nada' };
    if (f && ahora - Number(f.t_resp) < PLANTILLA_MS) return { estado: 'espera', por: 'plantilla' };
    if (!hayLugar(o, ahora)) return { estado: 'nada', por: 'hora' };
    o.sql.exec('INSERT INTO presentate (quien, real, t_resp) VALUES (?, 0, ?) ON CONFLICT(quien) DO UPDATE SET t_resp = excluded.t_resp',
      quien, ahora);
    return Object.assign({ estado: 'plantilla' }, base);
  }
  if (f && Number(f.real) === 1) {
    if (ahora - Number(f.t_resp) < OTRA_MS) return { estado: 'espera', por: 'otra' };
    if (!d.modal && !hayLugar(o, ahora)) return { estado: 'nada', por: 'hora' };
    o.sql.exec('UPDATE presentate SET t_resp = ? WHERE quien = ?', ahora, quien);
    if (buscaFila(d.busca)) o.sql.exec('UPDATE presentate SET busca = ? WHERE quien = ?', buscaFila(d.busca), quien);
    let pago = Number(f.pago) === 1 ? 'ya' : 'pendiente';
    if (pago === 'pendiente' && ver && pagar(o, quien, ahora)) pago = 'nuevo';
    const par = parecidos(o, quien, d.busca);
    if (!d.modal && pago === 'nuevo') aSuBuzon(o, quien, pago, d.busca, base.ev, ahora, par);
    return Object.assign({ estado: 'otra', pago, parecidos: par }, base);
  }
  // 📝 desde el formulario el lugar ya se contó en `estado()` (con `reservar`), antes de publicar la presentación
  if (!d.modal && !hayLugar(o, ahora)) return { estado: 'nada', por: 'hora' };
  o.sql.exec('INSERT INTO presentate (quien, real, msg, canal, t, pago, t_resp) VALUES (?, 1, ?, ?, ?, 0, ?) ON CONFLICT(quien) DO UPDATE SET ' +
    'real = 1, msg = excluded.msg, canal = excluded.canal, t = excluded.t, pago = 0, t_resp = excluded.t_resp', quien, msg, c, ahora, ahora);
  if (buscaFila(d.busca)) o.sql.exec('UPDATE presentate SET busca = ? WHERE quien = ?', buscaFila(d.busca), quien);
  // ✋ para «Lo recibo yo» del aviso de los recibidores: la fila del recibidor (`rcb:<msg>`), con la etiqueta `presento`,
  // que sus frenos no cuentan (como la de `entro`). Si la tabla no está, el aviso va igual y el botón dice «vieja»
  try {
    o.sql.exec("INSERT OR REPLACE INTO rcb_pregunta (msg, nuevo, canal, etiqueta, t) VALUES (?, ?, ?, 'presento', ?)", msg, quien, c, ahora);
  } catch (e) { /* sin el recibidor */ }
  const pago = ver && pagar(o, quien, ahora) ? 'nuevo' : 'pendiente';
  const par = parecidos(o, quien, d.busca);
  if (!d.modal) aSuBuzon(o, quien, pago, d.busca, base.ev, ahora, par);
  return Object.assign({ estado: 'nuevo', pago, parecidos: par }, base);
}

// ═══ 📬 LO PERSONAL VA A SU BUZÓN, NO AL CANAL (28/11/2026, Dlx: «que este mensaje no aparezca en preséntate. La cosa es que
// la gente vea las presentaciones de los demás»). Presentándose por el chat, el canal sólo recibe una reacción (`REACCION`)
// y lo suyo —su carta, su drop, sus próximos pasos— va a la campana: la `bandeja` del objeto, la misma que leen la página y
// el hilo privado de bot/buzon.js (tipo `presento`, con su carta de imagen y «Abrir mi drop»). Una fila por persona
// (`presentate`): cobrar después la pisa, y la campana la vuelve a marcar como nueva.
export const REACCION = { real: '👋', plantilla: '📌' };
export const BANDEJA_TIPO = 'presento';
export const BANDEJA_CLAVE = 'presentate';
//: los próximos pasos en una línea (la campana muestra poco): lo primero que busca, y a dónde lleva el aviso en la página
const PASO_CORTO = {
  competir: ['Para competir: mira los eventos de hoy de toda la Liga.', PAGINA + '/freestyle-rap/eventos'],
  aprender: ['Para aprender: súmate a un cypher de voz de DRA, con beats las 24 horas.', PAGINA + '/freestyle-rap/guia'],
  cypher: ['Para rapear en cypher: entra a un cypher de voz de DRA, con beats las 24 horas.', PAGINA + '/freestyle-rap/guia'],
  comunidad: ['Para conocer gente: charla en #conversacion y busca una crew.', URL_CREWS],
};
/** Lo que dice su aviso: `{titulo, cuerpo, url}` (pagó, o pendiente hasta verificarse). Pura. */
export function avisoBuzon(pago, busca = [], ev = 0, par = 0) {
  const a = avisoBuzonBase(pago, busca, ev);
  // (la campana muestra texto plano: sin el subrayado de `D.fuerte`)
  const l = lineaParecidos(par, busca).replace(/\*\*|__/g, '');
  return l ? Object.assign(a, { cuerpo: a.cuerpo + '\n' + l }) : a;
}
function avisoBuzonBase(pago, busca = [], ev = 0) {
  const k = (busca || []).find((b) => PASO_CORTO[b]) || 'competir';
  const [paso, url] = PASO_CORTO[k];
  const nuevo = k === 'competir' && Number(ev) <= NUEVOS_EV ? ' ¿Primera vez? Anótate en el Evento de Nuevos.' : '';
  if (pago === 'pendiente') {
    return { titulo: '🙋 Te presentaste en DRA', cuerpo: 'Verifícate para cobrar tu Dragón Drop por presentarte: es uno por cuenta.\n'
      + paso + nuevo, url: V.URL_VINCULAR };
  }
  return { titulo: '🙋 Te presentaste en DRA', cuerpo: '¡Gracias! Tu Dragón Drop por presentarte ya es tuyo: ábrelo con el botón.\n'
    + paso + nuevo, url };
}
function aSuBuzon(o, quien, pago, busca, ev, ahora, par = 0) {
  if (pago !== 'nuevo' && pago !== 'pendiente') return;
  const a = avisoBuzon(pago, Array.isArray(busca) ? busca.map(String).filter((b) => BUSCA[b]) : [], ev, par);
  try { o.aBandeja(quien, BANDEJA_CLAVE, BANDEJA_TIPO, a.titulo, a.cuerpo, a.url, '', ahora); } catch (e) { /* sin la bandeja: la reacción ya salió */ }
}

/**
 * 🎁 «Cobrar mi drop» (`/presentate-cobrar`, sólo del Worker): `{quien, rol}` (`rol`: tiene el Miembro, firmado por
 * Discord en el clic). `{estado: 'cobrado' | 'ya' | 'verificate'}` o `{error: 'sin_presentacion' | 'faltan datos'}`.
 */
export function cobrar(o, d, ahora = Date.now(), dueno = '') {
  const quien = String((d && d.quien) || '');
  if (!esId(quien)) return { error: 'faltan datos' };
  const f = fila(o, 'SELECT real, pago FROM presentate WHERE quien = ?', quien);
  if (!f || Number(f.real) !== 1) return { error: 'sin_presentacion' };
  if (Number(f.pago) === 1) return { estado: 'ya' };
  if (!verificado(o, quien, d.rol === true, dueno)) return { estado: 'verificate' };
  return pagar(o, quien, ahora) ? { estado: 'cobrado' } : { estado: 'ya' };
}

/**
 * 📝 ¿Ya se presentó? (`/presentate-estado`, sólo del Worker: el formulario lo pregunta antes de abrirse y antes de
 * publicar): `{real, msg, canal, pago, lugar}`. Con `reservar` y sin presentación, cuenta su lugar en el tope de la hora
 * (`lugar: false` si no hay): así `pedir({modal: true})` ya no lo vuelve a contar, y la presentación no se publica sin respuesta.
 */
export function estado(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || '');
  if (!esId(quien)) return { error: 'faltan datos' };
  const f = fila(o, 'SELECT real, msg, canal, pago FROM presentate WHERE quien = ?', quien);
  const real = !!(f && Number(f.real) === 1);
  let lugar;
  if (d.reservar && !real) lugar = hayLugar(o, ahora);
  else { const c = o.leer('prs_hora') || {}; lugar = (c.h === Math.floor(ahora / HORA) ? Number(c.n) || 0 : 0) < HORA_MAX; }
  return { real, msg: f ? String(f.msg || '') : '', canal: f ? String(f.canal || '') : '', pago: f ? Number(f.pago) : 0, lugar };
}

/**
 * ⏰ Cada hora, desde el vigía: los pendientes (con el índice, hasta `PENDIENTES_VUELTA`) que el ciclo ya trae como
 * Miembros cobran solos, con un aviso a su campana. Y lo viejo se va: las filas de «sólo la plantilla» de más de 30 días.
 * Devuelve cuántos cobraron.
 */
export function revisar(o, ahora = Date.now(), dueno = '') {
  o.sql.exec('DELETE FROM presentate WHERE real = 0 AND t_resp < ?', ahora - 30 * DIA);
  const pend = o.sql.exec('SELECT quien FROM presentate WHERE real = 1 AND pago = 0 LIMIT ?', PENDIENTES_VUELTA).toArray();
  if (!pend.length) return 0;
  let n = 0;
  for (const r of pend) {
    if (!verificado(o, r.quien, false, dueno) || !pagar(o, r.quien, ahora)) continue;
    n++;
    try {
      // la misma fila que el «verifícate para cobrar» de su presentación: la pisa, y la campana la vuelve a marcar nueva
      o.aBandeja(r.quien, BANDEJA_CLAVE, BANDEJA_TIPO, '🎁 Tu drop por presentarte', 'Ya te verificaste: tu Dragón Drop por presentarte es tuyo. Ábrelo con el botón.',
        URL_DROPS, '', ahora);
    } catch (e) { /* el drop ya es suyo */ }
  }
  return n;
}

/** 🗑️ «Olvidarme»: su fila se va (Dlx: «olvidarme» borra el registro) */
export function olvidar(o, quien) {
  quien = String(quien || '');
  if (!esId(quien)) return;
  o.sql.exec('DELETE FROM presentate WHERE quien = ?', quien);
}

/**
 * 🔀 Para `mudarCuenta()`: su presentación pasa a la cuenta nueva. Si las dos tienen fila, queda una sola con lo mejor de
 * las dos (si cualquiera se presentó o cobró, la nueva también): la nueva nunca cobra un segundo drop.
 */
export function mudar(o, viejo, nuevo) {
  viejo = String(viejo || ''); nuevo = String(nuevo || '');
  if (!esId(viejo) || !esId(nuevo) || viejo === nuevo) return;
  const v = fila(o, 'SELECT * FROM presentate WHERE quien = ?', viejo);
  if (!v) return;
  const n = fila(o, 'SELECT * FROM presentate WHERE quien = ?', nuevo);
  if (!n) { o.sql.exec('UPDATE presentate SET quien = ? WHERE quien = ?', nuevo, viejo); return; }
  const de = Number(v.real) === 1 && (Number(n.real) !== 1 || Number(v.t || 0) < Number(n.t || Infinity)) ? v : n;
  o.sql.exec('UPDATE presentate SET real = ?, msg = ?, canal = ?, t = ?, pago = ?, t_pago = ?, t_resp = ? WHERE quien = ?',
    Math.max(Number(v.real), Number(n.real)), de.msg || '', de.canal || '', de.t == null ? null : Number(de.t),
    Math.max(Number(v.pago), Number(n.pago)), v.t_pago || n.t_pago || null, Math.max(Number(v.t_resp), Number(n.t_resp)), nuevo);
  o.sql.exec('DELETE FROM presentate WHERE quien = ?', viejo);
}

// ═══ el Worker ═════════════════════════════════════════════════════════════════════════════════════════════════════
const alObjeto = (env, ruta, cuerpo) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}),
}).then((r) => r.json()).catch(() => ({ error: 'red' }));
const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json; charset=utf-8' } });

/**
 * 📨 `/presentate` (sólo con la clave del ciclo: la del grabador, grabador/presentate.js). `{g, canal, autor, msg, texto,
 * miembro, links}`. `{ok, reaccion?, aviso?}`: `reaccion` es el emoji que el grabador le pone a su mensaje (nada más va
 * al canal: lo suyo ya quedó en su buzón, `aSuBuzon()` en el objeto) y `aviso` `{nuevo, msg, canal, aka, pais, busca,
 * saludo}` para el de los recibidores (lo junta y lo arma el grabador). Sin nada que hacer, `{ok: true, nada: true, motivo}`.
 * ⚠️ El texto no se guarda ni se escribe en el log.
 */
export async function ruta(req, env) {
  let d = null;
  try { d = await req.json(); } catch (e) { d = null; }
  const texto = String((d && d.texto) || '');
  if (!d || String(d.g || '') !== GUILD_DRA || !esId(d.canal) || !esId(d.autor) || !esId(d.msg) || !texto.trim()
    || texto.length > MAX_TEXTO) return json({ ok: false, error: 'datos' }, 400);
  const c = calidad(texto);
  if (!c.real && !c.intento) return json({ ok: true, nada: true, motivo: 'no_es' });
  const quien = String(d.autor), links = d.links && typeof d.links === 'object' ? d.links : {};
  const r = await alObjeto(env, 'presentate-pedir', { quien, msg: String(d.msg), canal: String(d.canal), real: c.real, intento: c.intento,
    miembro: d.miembro === true, busca: c.busca });
  if (!r || r.error) return json({ ok: false, error: 'objeto' }, 502);
  // 📬 el canal sólo muestra presentaciones: una reacción, y lo suyo a su buzón (`aSuBuzon()`, en el objeto)
  if (r.estado === 'plantilla') return json({ ok: true, estado: 'plantilla', reaccion: REACCION.plantilla });
  if (r.estado !== 'nuevo' && r.estado !== 'otra') return json({ ok: true, nada: true, motivo: r.estado + (r.por ? '_' + r.por : '') });
  return json({ ok: true, estado: r.estado, pago: r.pago, reaccion: REACCION.real,
    aviso: r.estado === 'nuevo' ? { nuevo: quien, msg: String(d.msg), canal: String(d.canal), aka: c.aka, pais: c.pais, busca: c.busca,
      saludo: esId(links.conversacion) ? String(links.conversacion) : '' } : null });
}

const API = 'https://discord.com/api/v10';
const luego = (ctx, p) => { if (ctx && ctx.waitUntil) ctx.waitUntil(p); else p.catch(() => {}); };
const responder = (tipo, data) => new Response(JSON.stringify(data === undefined ? { type: tipo } : { type: tipo, data }),
  { headers: { 'content-type': 'application/json' } });

/**
 * 🎁 `prs:cobrar:<quien>[:<verificar>]`, «Cobrar mi drop» de la respuesta. Sólo quien se presentó (los demás, un aviso que
 * ve sólo él). «Ya va» (tipo 6: el objeto puede estar dormido y Discord corta a los 3 s); después, lo que dijo el objeto
 * sólo a él, y si cobró, el botón de la respuesta pasa a «Abrir mi drop». El Miembro lo dice el clic (firmado por Discord).
 */
export function boton(i, env, ctx, dueno = '') {
  const id = (i.member && i.member.user && i.member.user.id) || (i.user && i.user.id) || '';
  const [, accion, de, verificar] = String((i.data && i.data.custom_id) || '').split(':');
  if (accion !== 'cobrar' || !esId(de) || !esId(id)) return responder(4, V.avisoMsg('Ese botón ya no anda.'));
  if (id !== de) return responder(4, V.avisoMsg('Ese premio es de quien se presentó. ¿Tú también? Preséntate acá con la plantilla 🙌'));
  const rol = !!(i.guild_id === GUILD_DRA && i.member && Array.isArray(i.member.roles) && i.member.roles.includes(ROL_MIEMBRO));
  const aparte = (data) => fetch(`${API}/webhooks/${i.application_id}/${i.token}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => {});
  const editar = (data) => fetch(`${API}/webhooks/${i.application_id}/${i.token}/messages/@original`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => {});
  luego(ctx, (async () => {
    const j = await alObjeto(env, 'presentate-cobrar', { quien: id, rol });
    if (j && (j.estado === 'cobrado' || j.estado === 'ya') && i.message) await editar(conAbrir(i.message, id));
    await aparte(cobrarMsg(j, id, verificar, i.guild_id || GUILD_DRA));
  })());
  return responder(6);
}

// ═══ 📝 el formulario, en el Worker ═══════════════════════════════════════════════════════════════════════════════
const idDe = (i) => String((i.member && i.member.user && i.member.user.id) || (i.user && i.user.id) || '');
const esMiembro = (i) => !!(i.guild_id === GUILD_DRA && i.member && Array.isArray(i.member.roles) && i.member.roles.includes(ROL_MIEMBRO));
/** Un pedido a Discord con el token del bot: el JSON de la respuesta, o null */
/** El webhook del canal (`{id, token}`): el guardado en KV, uno nuestro que ya esté, o uno nuevo. null si no se puede */
async function webhookDe(env, canal, appId) {
  const k = 'prs:webhook:' + canal;
  try { const w = JSON.parse((env.KV && (await env.KV.get(k))) || 'null'); if (w && w.id && w.token) return w; } catch (e) { /* se busca */ }
  const hs = await discord(env, 'GET', '/channels/' + canal + '/webhooks');
  let w = Array.isArray(hs) ? hs.find((h) => h && h.token && h.name === WEBHOOK_NOMBRE && (!appId || String(h.application_id || '') === String(appId))) : null;
  if (!w) w = await discord(env, 'POST', '/channels/' + canal + '/webhooks', { name: WEBHOOK_NOMBRE });
  if (!w || !w.id || !w.token) return null;
  const x = { id: String(w.id), token: String(w.token) };
  try { if (env.KV) await env.KV.put(k, JSON.stringify(x)); } catch (e) { /* la próxima lo busca de nuevo */ }
  return x;
}
/**
 * 🪪 Publica `cuerpo` en `canal` con el nombre y la foto de quien se presenta (`como`: `{nombre, foto}`), por el webhook
 * del canal. Un webhook creado por el bot es «de la aplicación», así que puede llevar botones (`with_components`). Si lo
 * borraron (404) se olvida y se crea otro una vez. null si no se pudo (y entonces sale como antes).
 */
export async function publicarComo(env, canal, cuerpo, como, appId = '') {
  for (let vez = 0; vez < 2; vez++) {
    const w = await webhookDe(env, canal, appId);
    if (!w) return null;
    try {
      const r = await fetch(API + '/webhooks/' + w.id + '/' + w.token + '?wait=true&with_components=true', { method: 'POST',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({}, cuerpo, { username: como.nombre, avatar_url: como.foto })) });
      if (r.ok) return await r.json().catch(() => null);
      if (r.status === 404 || r.status === 401) { try { if (env.KV) await env.KV.delete('prs:webhook:' + canal); } catch (e) { /* igual */ } continue; }
      return null;
    } catch (e) { return null; }
  }
  return null;
}

async function discord(env, metodo, ruta, cuerpo) {
  try {
    const r = await fetch(API + ruta, { method: metodo, headers: { 'content-type': 'application/json', Authorization: 'Bot ' + env.DISCORD_TOKEN },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
    return r.ok ? await r.json().catch(() => ({})) : null;
  } catch (e) { return null; }
}
//: los canales de DRA, por isolate y 10 minutos (el formulario es raro: una lectura de la lista cada tanto)
let CANALES = { t: 0, c: null };
async function canalesDRA(env, ahora = Date.now()) {
  if (CANALES.c && ahora - CANALES.t < 10 * 60 * 1000) return CANALES.c;
  const l = await discord(env, 'GET', '/guilds/' + GUILD_DRA + '/channels');
  if (!Array.isArray(l)) return CANALES.c || resolverCanales([]);
  CANALES = { t: ahora, c: resolverCanales(l) };
  return CANALES.c;
}
export const olvidarCanales = () => { CANALES = { t: 0, c: null }; };

/**
 * 🙋 `prs:modal`, «Presentarme» del panel: el formulario (tipo 9), con el AKA y el país del padrón si llegan a tiempo
 * (`H.persona(id)` → `{aka, pais}`). Si el objeto contesta a tiempo que ya se presentó, «ya te presentaste» en vez del
 * formulario; si no contesta en `ESPERA_MS`, el formulario sale igual (el envío vuelve a mirar todo).
 */
export async function botonModal(i, env, ctx, H = {}) {
  const id = idDe(i);
  if (i.guild_id !== GUILD_DRA || !esId(id)) return responder(4, V.avisoMsg('Esto es de DRA: preséntate en su canal.'));
  const pedido = Promise.all([alObjeto(env, 'presentate-estado', { quien: id }),
    H && typeof H.persona === 'function' ? H.persona(id).catch(() => null) : null]).catch(() => null);
  luego(ctx, pedido);
  const r = await Promise.race([pedido, new Promise((ok) => setTimeout(() => ok(null), ESPERA_MS))]);
  if (r && r[0] && r[0].real) return responder(4, yaMsg(r[0]));
  return new Response(JSON.stringify(modalMsg((r && r[1]) || {})), { headers: { 'content-type': 'application/json' } });
}

/**
 * 📝 El formulario mandado (`prs:m`, tipo 5). Sin los datos que pide, se dice ya (sin red). Si no, «publicando…» y en el
 * fondo `publicarModal()`, que edita ese mensaje con lo que pasó (sólo lo ve quien se presentó).
 */
export function enviarModal(i, env, ctx, H = {}, ahora = Date.now()) {
  const id = idDe(i);
  if (i.guild_id !== GUILD_DRA || !esId(id) || !esId(i.channel_id)) return responder(4, V.avisoMsg('Esto es de DRA: preséntate en su canal.'));
  const f = deModal(leerModal(i));
  if (!f.real) return responder(4, faltanMsg(f));
  const editar = (data) => fetch(`${API}/webhooks/${i.application_id}/${i.token}/messages/@original`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => {});
  luego(ctx, (async () => {
    let data;
    try { data = await publicarModal(i, env, H, f, id, ahora); } catch (e) { data = V.avisoMsg(TXT_FALLO); }
    await editar(data);
  })());
  return responder(4, V.momentoMsg(null, true, null, '⏳ Publicando tu presentación…'));
}

/**
 * Lo que hace el formulario, en orden: ¿ya se presentó? (y su lugar en la hora) → la presentación en el canal (sus datos y
 * «Saludar») → `pedir()` en el objeto con ESE mensaje (el drop, una vez por cuenta) → el aviso a los recibidores (de día,
 * directo: esto no pasa por el grabador). Devuelve el efímero de quien se presentó, con TODO lo suyo (`listoMsg()`).
 */
export async function publicarModal(i, env, H, f, quien, ahora = Date.now()) {
  const e = await alObjeto(env, 'presentate-estado', { quien, reservar: true });
  if (!e || e.error) return V.avisoMsg(TXT_FALLO);
  if (e.real) return yaMsg(e);
  if (!e.lugar) return V.avisoMsg(TXT_HORA);
  const C = await canalesDRA(env, ahora);
  const c = String(i.channel_id);
  let carta = null;
  try { carta = H && typeof H.carta === 'function' ? await H.carta(quien) : null; } catch (x) { carta = null; }
  const saludo = esId(C.conversacion) ? C.conversacion : c;
  // 🪪 con su nombre y su foto, por el webhook del canal; si no se puede, la publica ULAYA como antes
  const foto = fotoDe(i);
  const post = (await publicarComo(env, c, presentacionPropia({ quien, f, saludo }), { nombre: nombreDe(i), foto }, i.application_id))
    || await discord(env, 'POST', '/channels/' + c + '/messages', presentacionMsg({ quien, f, saludo, foto }));
  if (!post || !esId(post.id)) return V.avisoMsg(TXT_FALLO);
  const r = await alObjeto(env, 'presentate-pedir', { quien, msg: String(post.id), canal: c, real: true, miembro: esMiembro(i), modal: true,
    busca: f.busca });
  if (!r || r.error) return V.avisoMsg(TXT_FALLO);
  if (r.estado !== 'nuevo' && r.estado !== 'otra') return yaMsg({ canal: c, msg: post.id });
  const links = { verificar: C.verificar, eventos: C.eventos, nuevos: C.nuevos, primeros: C.primeros, conversacion: C.conversacion, crews: C.crews };
  if (r.estado === 'nuevo' && esId(C.aviso) && deDia(ahora)) {
    await discord(env, 'POST', '/channels/' + C.aviso + '/messages',
      avisoRecibidores([{ nuevo: quien, msg: String(post.id), canal: c, aka: f.aka, pais: f.pais, busca: f.busca, saludo }]));
  }
  // 📬 en el canal queda SÓLO la presentación: lo suyo, en el efímero
  return listoMsg({ quien, canal: c, msg: String(post.id), carta, verificado: !!r.verificado, pago: r.pago, busca: f.busca, links, ev: r.ev,
    parecidos: r.parecidos });
}
