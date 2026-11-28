// 🙋 «PRESÉNTATE» EN DRA (28/11/2026). Dlx: en •「🙋」preséntate la gente escribe quién es y nadie le contesta.
//
// Lo decidido (Dlx, 28/11/2026):
//   · UN PANEL FIJADO con una plantilla corta para copiar (`PLANTILLA`): AKA · País · ¿Desde cuándo rapeas? · Tu estilo ·
//     Un referente · ¿Qué buscas acá? (competir, aprender, cypher, comunidad). Lo publica herramientas/presentate_panel.py,
//     que lee la plantilla DE ACÁ (entre `PLANTILLA:inicio` y `PLANTILLA:fin`): no hay otra copia.
//   · CUANDO ALGUIEN SE PRESENTA, EL BOT LE CONTESTA (respondiendo a su mensaje, sólo le suena a él): su tarjeta si tiene
//     (la misma imagen de `/card`), si no «verifícate y te sale tu tarjeta»; «👋 Saludar» (el `rsal:` del recibidor); y los
//     próximos pasos según lo que escribió en «¿Qué buscas acá?» (`busca()`): competir → los eventos de hoy y «Para los
//     nuevos» si jugó 2 o menos; aprender o cypher → el cypher de voz «primeros pasos» y «Para los nuevos»; comunidad →
//     #conversacion y las crews.
//   · A LOS RECIBIDORES, «🙋 Se presentó @x» con «Lo recibo yo» en •「🚪」recibidor (el `rcb:` del recibidor: la fila de
//     `rcb_pregunta` la pone `pedir()` con la etiqueta `presento`, que no frena sus respuestas), con las mismas horas y de a
//     tandas como la bienvenida. Eso lo arma y lo junta el grabador (grabador/presentate.js).
//   · EL PREMIO: UN Dragón Drop, UNA VEZ POR CUENTA EN LA VIDA, sólo para verificados (Miembro de DRA). Sin verificar, la
//     respuesta sale igual, dice «verifícate para cobrar tu premio» y el premio queda PENDIENTE: «🎁 Cobrar mi drop»
//     (`prs:cobrar:<id>:<verificar>`) lo vuelve a mirar, y la vuelta de cada hora del vigía (`revisar()`) lo paga solo en
//     cuanto el ciclo lo trae como Miembro. El drop sale de `dropDar()` con el origen `presentate:<id>`, y «🎁 Abrir mi
//     drop» es el `dd:drop:x:<id>` de siempre (el de `/drops`: lo abre efímero).
//   · SÓLO LAS PRESENTACIONES DE VERDAD (`calidad()`): 3 campos de la plantilla o más, o 25 palabras o más. «hola soy nuevo»
//     no cuenta: se le contesta amable con la plantilla (una vez por día como mucho).
//   · NUNCA DOS VECES: la fila de `presentate` es la marca (no el origen del drop, que lleva el ID: con `mudarCuenta()` la
//     cuenta nueva tendría otro). `mudar()` la pasa a la cuenta nueva; «olvidarme» la borra (`olvidar()`).
//
// ⚠️ NUNCA SE GUARDA EL TEXTO. El objeto guarda IDs, si fue de verdad, si cobró y las horas. El texto pasa por el Worker
// una vez (para medirlo y sacar el AKA y el país del aviso de los recibidores) y se va.
// ⚠️ NUNCA POR DM. ⚠️ Texto público en español de «tú», sin rayas largas.
import * as V from './vista.js';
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
export const CAMPOS_MIN = 3;            // una presentación de verdad: 3 campos de la plantilla…
export const PALABRAS_MIN = 25;         // …o 25 palabras…
export const DISTINTAS_MIN = 12;        // …de las que al menos 12 distintas («jaja jaja jaja…» no es una presentación)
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
    ["desde", "¿Desde cuándo rapeas?"],
    ["estilo", "Tu estilo:"],
    ["referente", "Un referente:"],
    ["busca", "¿Qué buscas acá? (competir, aprender, cypher, comunidad)"]
  ],
  "titulo": "Preséntate",
  "intro": "Cuéntanos quién eres: copia la plantilla, llénala y mándala en este canal. El bot te contesta con tu tarjeta y tus próximos pasos, y los Recibidores te dan la bienvenida.",
  "premio": "Con tu presentación te ganas un Dragón Drop: uno por cuenta, para los verificados. Si todavía no te verificaste, lo cobras igual después de verificarte.",
  "pie": "Con al menos 3 datos de la plantilla ya cuenta."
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
};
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
 *   · `real`: `CAMPOS_MIN` campos o más, o `PALABRAS_MIN` palabras (con `DISTINTAS_MIN` distintas)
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
  const tokens = t.match(/[a-z0-9]*[a-z][a-z0-9]*/g) || [];
  const palabras = tokens.length;
  const distintas = new Set(tokens).size;
  const real = campos.size >= CAMPOS_MIN || (palabras >= PALABRAS_MIN && distintas >= DISTINTAS_MIN);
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
        + canal(L.primeros, 'cypher primeros pasos') + ' y súmate a quien esté. En ' + canal(L.nuevos, 'evento-nuevos')
        + ' también se arman cyphers con gente que recién empieza.',
      botones: [enl('Cypher primeros pasos', L.primeros, '🌱'), enl('Para los nuevos', L.nuevos, '🐣')] });
    } else if (grupo === 'comunidad') {
      out.push({ linea: '💬 ' + D.fuerte('Para conocer gente') + ': charla en ' + canal(L.conversacion, 'conversacion')
        + ' y busca una crew en ' + canal(L.crews, 'crews') + '.',
      botones: [enl('Conversación', L.conversacion, '💬'), esId(L.crews) ? enl('Las crews', L.crews, '🛡️') : V.enlace('Las crews', URL_CREWS, '🛡️')] });
    }
  }
  return out;
}

/**
 * La respuesta a una presentación de verdad (pública, contestando al mensaje). `o`: `{quien, canal, carta, verificado,
 * pago: 'nuevo' | 'ya' | 'pendiente', otra, busca, links, ev, g}`. `carta`: el item de galería de `/card` (`{media:
 * {url}, description}`) o null. Pura.
 */
export function respuestaMsg(o) {
  const x = o || {};
  const g = x.g || GUILD_DRA, L = x.links || {}, quien = String(x.quien || '');
  const dentro = [];
  if (x.carta && x.carta.media && x.carta.media.url) dentro.push(V.galeria(x.carta));
  const saludo = x.otra ? '¡Hola de nuevo, <@' + quien + '>!' : '¡Bienvenido a DRA, <@' + quien + '>!';
  const ls = [D.saludo(saludo) + ' Gracias por presentarte, qué bueno tenerte acá.'];
  ls.push(x.carta ? '🃏 Ésta es tu tarjeta: la muestras cuando quieras con `/card`.'
    : '🃏 Verifícate en ' + canal(L.verificar, 'verificate-aqui') + ' y te sale tu tarjeta de ' + D.fuerte('Servidor') + '.');
  if (x.pago === 'nuevo') ls.push('🎁 Te ganaste un ' + D.fuerte('Dragón Drop') + ' por presentarte: ábrelo con el botón de abajo.');
  else if (x.pago === 'pendiente') ls.push('🎁 Verifícate para cobrar tu premio, un ' + D.fuerte('Dragón Drop') + ': cuando estés, toca «Cobrar mi drop».');
  dentro.push(V.T(D.titulo('Bienvenido a DRA',{ g, emoji: D.e('hurra', g), nivel: 3 }) + '\n' + D.puntos(ls, { g })));
  const ps = pasos(x.busca, L, x.ev, g);
  if (ps.length) dentro.push(V.T(D.linea(g) + '\n' + D.fuerte('Tus próximos pasos') + '\n' + D.puntos(ps.map((p) => p.linea), { g })));
  if (x.otra && x.pago === 'ya') dentro.push(V.T('-# El drop por presentarte es uno por cuenta, y el tuyo ya lo cobraste.'));
  const accion = [esId(x.canal) ? botonSaludo(quien, x.canal) : null,
    x.pago === 'nuevo' ? botonAbrir(quien) : x.pago === 'pendiente' ? botonCobrar(quien, L.verificar) : null,
    !x.verificado ? botonVerificar(g, L.verificar) : null];
  const vistos = new Set();
  const enlaces = ps.flatMap((p) => p.botones).filter((b) => b && !vistos.has(b.url) && vistos.add(b.url)).slice(0, 5);
  return V.mensaje({ color: V.COLOR.mag, efimero: false, dentro, filas: [accion, enlaces], sinVincular: true,
    menciones: { parse: [], users: [quien] } });
}

/** «hola soy nuevo»: la plantilla, amable (pública, contestando al mensaje). Pura. */
export function plantillaMsg(quien, links = {}, g = GUILD_DRA) {
  const L = links || {};
  return V.mensaje({ color: V.COLOR.verde, efimero: false, sinVincular: true, menciones: { parse: [], users: [String(quien)] },
    dentro: [V.T(D.titulo('Preséntate', { g, emoji: D.e('usuario', g), nivel: 3 }) + '\n'
      + D.punto(D.saludo('¡Hola, <@' + quien + '>!') + ' Qué bueno que llegaste. Para que la gente te conozca, cuéntanos un poco '
        + 'más: copia esto, llénalo y mándalo acá.', { g })),
    V.T(plantillaTexto()),
    V.T('-# 🎁 ' + PLANTILLA.pie + ' Te ganas un Dragón Drop, uno por cuenta (verificado).')],
    filas: [[botonVerificar(g, L.verificar)]] });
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

// ═══ el objeto (`o` es el Durable Object: `o.sql`, `o.leer`, `o.guardar`, `o.dropDar`, `o.paseDatos`, `o.aBandeja`) ══
export function presentateTablas(sql) {
  // 🔒 sin el texto: quién, si fue de verdad (`real`; 0 = sólo se le mandó la plantilla), qué mensaje y dónde (el
  // primero de verdad), si cobró (`pago`) y cuándo, y la última respuesta (`t_resp`, para los frenos)
  sql.exec('CREATE TABLE IF NOT EXISTS presentate (quien TEXT PRIMARY KEY, real INTEGER NOT NULL DEFAULT 0, msg TEXT NOT NULL DEFAULT \'\', ' +
    "canal TEXT NOT NULL DEFAULT '', t INTEGER, pago INTEGER NOT NULL DEFAULT 0, t_pago INTEGER, t_resp INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID");
  sql.exec('CREATE INDEX IF NOT EXISTS presentate_pend ON presentate (real, pago)');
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
    if (!hayLugar(o, ahora)) return { estado: 'nada', por: 'hora' };
    o.sql.exec('UPDATE presentate SET t_resp = ? WHERE quien = ?', ahora, quien);
    let pago = Number(f.pago) === 1 ? 'ya' : 'pendiente';
    if (pago === 'pendiente' && ver && pagar(o, quien, ahora)) pago = 'nuevo';
    return Object.assign({ estado: 'otra', pago }, base);
  }
  if (!hayLugar(o, ahora)) return { estado: 'nada', por: 'hora' };
  o.sql.exec('INSERT INTO presentate (quien, real, msg, canal, t, pago, t_resp) VALUES (?, 1, ?, ?, ?, 0, ?) ON CONFLICT(quien) DO UPDATE SET ' +
    'real = 1, msg = excluded.msg, canal = excluded.canal, t = excluded.t, pago = 0, t_resp = excluded.t_resp', quien, msg, c, ahora, ahora);
  // ✋ para «Lo recibo yo» del aviso de los recibidores: la fila del recibidor (`rcb:<msg>`), con la etiqueta `presento`,
  // que sus frenos no cuentan (como la de `entro`). Si la tabla no está, el aviso va igual y el botón dice «vieja»
  try {
    o.sql.exec("INSERT OR REPLACE INTO rcb_pregunta (msg, nuevo, canal, etiqueta, t) VALUES (?, ?, ?, 'presento', ?)", msg, quien, c, ahora);
  } catch (e) { /* sin el recibidor */ }
  const pago = ver && pagar(o, quien, ahora) ? 'nuevo' : 'pendiente';
  return Object.assign({ estado: 'nuevo', pago }, base);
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
      o.aBandeja(r.quien, 'presentate', 'drop', '🎁 Tu drop por presentarte', 'Ya te verificaste: tu Dragón Drop te espera en tus drops.',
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
 * miembro, links}`. `{ok, responder?, aviso?}`: `responder` es la respuesta (el grabador la publica contestando al
 * mensaje) y `aviso` `{nuevo, msg, canal, aka, pais, busca}` para el de los recibidores (lo junta y lo arma el grabador).
 * Sin nada que contestar, `{ok: true, nada: true, motivo}`. `H.carta(id)`: el item de galería de su `/card`, o null.
 * ⚠️ El texto no se guarda ni se escribe en el log.
 */
export async function ruta(req, env, H = {}) {
  let d = null;
  try { d = await req.json(); } catch (e) { d = null; }
  const texto = String((d && d.texto) || '');
  if (!d || String(d.g || '') !== GUILD_DRA || !esId(d.canal) || !esId(d.autor) || !esId(d.msg) || !texto.trim()
    || texto.length > MAX_TEXTO) return json({ ok: false, error: 'datos' }, 400);
  const c = calidad(texto);
  if (!c.real && !c.intento) return json({ ok: true, nada: true, motivo: 'no_es' });
  const quien = String(d.autor), links = d.links && typeof d.links === 'object' ? d.links : {};
  const r = await alObjeto(env, 'presentate-pedir', { quien, msg: String(d.msg), canal: String(d.canal), real: c.real, intento: c.intento,
    miembro: d.miembro === true });
  if (!r || r.error) return json({ ok: false, error: 'objeto' }, 502);
  if (r.estado === 'plantilla') return json({ ok: true, estado: 'plantilla', responder: plantillaMsg(quien, links) });
  if (r.estado !== 'nuevo' && r.estado !== 'otra') return json({ ok: true, nada: true, motivo: r.estado + (r.por ? '_' + r.por : '') });
  let carta = null;
  try { carta = H && typeof H.carta === 'function' ? await H.carta(quien) : null; } catch (e) { carta = null; }
  const responder = respuestaMsg({ quien, canal: String(d.canal), carta, verificado: !!r.verificado, pago: r.pago, otra: r.estado === 'otra',
    busca: c.busca, links, ev: r.ev });
  return json({ ok: true, estado: r.estado, pago: r.pago, responder,
    aviso: r.estado === 'nuevo' ? { nuevo: quien, msg: String(d.msg), canal: String(d.canal), aka: c.aka, pais: c.pais, busca: c.busca } : null });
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
