// ✅ EL CHECK DE LAS INSCRIPCIONES (25/12/2026). Dlx: «Si una persona está en la liga verificada y se inscribe a un evento
// en los canales correspondientes, quiero que reacciones a su mensaje de inscripción con un emoji GIF de un check. Si se
// inscribió correctamente pero no está verificada… que reacciones con un emoji simple».
//
//   verificado(s)      → el sello celeste de la Liga, con el centro negro, que gira y brilla (`ul_verificado`, animado)
//   … y con Pase Premium → el mismo, con borde de oro y corona (`ul_premium`, animado)
//   no verificado / no se sabe quién es → el mismo sello, gris y quieto (`ul_anotado`)
//
// 🔴 NO ES EL ✅ DEL ORGANIZADOR, Y NO SE TIENE QUE PARECER. Medido el 25/12/2026 en los canales de inscripciones de los
// socios: en 10 de los 14 servidores con inscripciones a la vista, un organizador (o el bot de FFA) ya pone ✅ o un «check»
// propio para decir «tienes cupo». Por eso el nuestro es un SELLO con forma de insignia, con otros colores, y nunca el ✅
// de Discord: dice «la Liga te leyó», no «estás adentro».
//
// ⏱️ POR QUÉ VIVE ACÁ. ULAYA es el mismo bot que está en todos los socios, siempre conectada, y ya recibe los mensajes con
// su texto (GuildMessages + MessageContent, por el recibidor): reacciona en segundos, también de 3 a 11 AM ET, cuando el
// ciclo duerme. No se pide ningún intent nuevo.
//
// 👤 DE QUIÉN SE MIRA: DE LA PERSONA ANOTADA, no de quien escribe (el staff y los amigos anotan a otros). Ver `personas()`:
//   · una mención → esa cuenta        · «yo» → quien escribe
//   · un nombre de la Lista que es de quien escribe → quien escribe
//   · un nombre de la Lista que es de OTRO, y la bandera no lo contradice → ese otro
//   · un nombre que no está en la Lista: de quien escribe si es su usuario o su apodo, o si ya se anotó con él antes; si
//     no, NO SE SABE, y va el sello quieto. Nunca se adivina
//   · en equipos, el animado sólo si TODOS están verificados
//   · 👑 el de la corona: todos verificados y AL MENOS UNO de los anotados con Premium. Tampoco se mira a quien escribe: el staff
//     (que tiene Premium) anota a otros, y al revés, el Premium no pierde su sello si lo anotó su compañero. Quién lo tiene lo
//     contesta el Worker (`/avisos/premium-ciclo`, con la clave del ciclo). Si no contesta, o falta el emoji `premium` en el
//     interruptor, va el de verificado
// 🎟️ LA MARCA EXTRA (Dlx, 26/12/2026: «me gusta todo»): al lado del sello, UNA sola y con otra forma, para no confundir. Son opcionales:
//     sin su emoji en el interruptor (`nuevo`, `regresa`, `suplente`) no existen. Gana la primera que toque, en este orden:
//   · suplente (boleto amarillo): lo escribió («suplente», «reserva») o el staff ya avisó que los cupos se llenaron. Se saca sola cuando
//     alguien le pone el ✅ del cupo
//   · nuevo (estrella violeta): esa cuenta nunca se anotó NI compitió. Si no se sabe de quién es el nombre, sólo si ni el nombre ni quien
//     escribe aparecieron nunca
//   · regresa (flecha naranja): `REGRESA` o más sin anotarse NI competir. 🔴 Las dos cosas: mirando sólo inscripciones, 10 de los 24
//     «regresos» de diciembre eran de gente que había competido hacía días sin anotarse (`datos/ultima_vez.json`, bot/ultima_vez.py)
//   La roja («se anota y no va») está dibujada y NO está conectada: necesita dos ausencias probadas de la misma persona y hoy no hay ninguna
// «Verificado» es el Miembro de DRA y nada más: `datos/verificados.json` y, si no está ahí, se le pregunta a Discord por
// esa cuenta en DRA (el archivo se hace cada media hora y de madrugada no se hace).
//
// 🔘 EL INTERRUPTOR: `datos/check_insc.json` (se commitea y vale en 5 a 10 minutos, sin reiniciar). APAGADO por defecto, y
// sólo en los servidores de su lista. `CHECK_INSC=0` en Railway lo saca del todo.
//
// 🧷 IDEMPOTENTE SIN GUARDAR NADA: la memoria es Discord. Poner dos veces la misma reacción no hace nada, y al arrancar se
// releen los últimos mensajes de cada canal prendido SÓLO para recordar los que ya llevan nuestro sello quieto (para
// pasarlos al animado si se verifican): a los que no lo llevan no se les pone nada. Sólo mensajes nuevos.
// 🛑 TOPES: `POR_MINUTO`, `POR_HORA` y `POR_PERSONA` en todo el bot, y con 3 errores de permisos en un canal, ese canal
// queda en pausa una hora (cada 403 cuenta contra la IP de Railway).
// ⚠️ EN EL LOG, SÓLO NÚMEROS: nunca el texto ni el nombre de nadie.

const RAW = 'https://raw.githubusercontent.com/underraponline-lgtm/underlegends/main/datos/';
const API = 'https://discord.com/api/v10';
export const GUILD_DRA = '841017460341604382';
const MIN = 60000, HORA = 60 * MIN;
export const AJUSTES_CADA = 5 * MIN;
export const DATOS_CADA = 30 * MIN;
export const REVISAR_CADA = 5 * MIN;        // los del sello quieto: ¿ya se verificó?
export const PREMIUM_CADA = 10 * MIN;       // cuánto vale lo que contestó el Worker de una cuenta
export const REVISAR_TOPE = 40;             // cuentas que se le preguntan a Discord por vuelta
export const VIGENTE = 48 * HORA;           // una inscripción más vieja que esto ya es de un evento que pasó
export const EDITA_HASTA = 6 * HORA;        // una inscripción corregida después de esto ya no se mira
export const POR_MINUTO = 20;
export const POR_HORA = 200;
export const POR_PERSONA = 6;               // por hora: el que anota a todo un equipo entra; el que spamea, no
export const CERRADAS = 6 * HORA;           // cuánto vale un «inscripciones cerradas» en ese canal
export const REGRESA = 45 * 24 * HORA;      // sin anotarse ni competir: el que regresa
export const SUPLENTES_TOPE = 10;           // boletos amarillos que se miran por vuelta, por si ya tienen su ✅
const PENDIENTES_MAX = 1000;
// ver el canal, reaccionar, leer el historial. Los emojis de la aplicación no piden «Usar emojis externos»
export const PERMISOS = [1n << 10n, 1n << 6n, 1n << 16n];

// ── el texto ────────────────────────────────────────────────────────────────
const BANDERA = /[\u{1F1E6}-\u{1F1FF}]{2}/gu;
const EMOJI_P = /<a?:(\w+):\d+>/g;
const MENCION = /<@!?(\d{15,22})>/g;
/** Como `norm()` de sheet/decidir.py: NFKD, sólo letras y números, en minúscula y sin banderas */
export const norm = (s) => String(s || '').replace(BANDERA, '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** Las banderas de un texto, en minúscula: `['ar']` */
export const banderas = (s) => (String(s || '').match(BANDERA) || []).map((b) => [...b].map((c) => String.fromCharCode(c.codePointAt(0) - 0x1F1E6 + 97)).join(''));

// los canales: los mismos patrones que `anuncios.PATRON_INSC` y `anuncios.STAFF`
const INSC = /inscrip|registro|anotad|convocat/i;
const STAFF = /staff|moderat|admin|organiz/i;
export const esCanal = (nombre, categoria = '') => {
  const n = String(nombre || '').normalize('NFKD');
  return INSC.test(n) && !STAFF.test(n) && !STAFF.test(String(categoria || '').normalize('NFKD'));
};

// una bandera también está en la charla («vamos 🇦🇷», «suerte 🇨🇱»): con una de estas palabras no es alguien anotándose
const CHARLA = new Set(('vamos vamo viva arriba aguante dale suerte gracias hola buenas jaja jajaja xd falta faltan quien quienes que cuando donde como '
  + 'porque cupo cupos lleno llenos abierto abiertas cerrado cerradas inscripcion inscripciones inscribanse inscritos anotense entren entra '
  + 'llave llaves ronda final semifinal campeon gana gano perdio evento compe hoy manana minutos hora horas pm am regla reglas reserva '
  + 'sacame saca sacar bajame baja bajen borra me no ya si solo todos alguien necesito busco dupla duplas equipo equipos ola fecha last ok gg').split(' '));
const PREFIJO = /^(?:\W*\d{1,2}\s*[.)\-:]\s*|\s*(?:suplente|reserva|aka|me anoto|anotame|me inscribo|inscribeme)\b\s*[:\-]?\s*)+/i;
const AKA_CON_EXCLAMA = /^([\p{L}\p{N}_.-]{3,20})!\s*((?:[\u{1F1E6}-\u{1F1FF}]{2}\s*)+)$/u;
const PARA_OTRO = /pidi[oó]|amig|\bpor (?:el|ella)\b|de parte/i;
const SEPARA = /\s*(?:\+|&|,|\/|\n)\s*|\s+(?:y|e|x|vs)\s+/i;   // con espacio alrededor: «O.E.P» es uno solo
const ENTRE_BANDERAS = /(?:[\u{1F1E6}-\u{1F1FF}]{2}\s*)+(?=[^\s\u{1F1E6}-\u{1F1FF}])/u;

/** ¿Se anota como suplente? */
export const pideSuplente = (t) => /(?:^|[\s(\-])(?:suplente|suplencia|reserva)\b/i.test(String(t || ''));
/** ¿El staff avisa que los cupos se llenaron, pero se puede seguir anotando de suplente? */
export const cuposLlenos = (t) => /cupos? (?:ya )?(?:est[aá]n )?(?:llenos?|completos?|agotados?)/i.test(String(t || '')) && !/inscrip\w* cerrad|cerrad\w* inscrip|cerramos/i.test(String(t || ''));

/** ¿Es un aviso de que las inscripciones se abren o se cierran? `'abiertas' | 'cerradas' | ''` (como `marca_inscripcion()`) */
export function marca(texto) {
  const t = String(texto || '');
  if (!/inscrip|cupos?/i.test(t)) return '';
  if (/cerrad\w*|se cierran|cerramos|cupos? llenos?/i.test(t)) return 'cerradas';
  return /abiert\w*|se abren|abrimos/i.test(t) ? 'abiertas' : '';
}

/**
 * Lo que se anota en un mensaje: `[{n, cc, id}]` (nombre normalizado, sus banderas, la cuenta si es una mención), o `null`
 * si no es una inscripción. Ante la duda, `null`: sin bandera sólo vale si TODOS los nombres son de la Lista.
 * `conoce(n)`: ¿ese nombre está en la Lista? `respuesta`: el mensaje le contesta a otro (ahí hace falta la bandera).
 */
export function leer(texto, conoce = () => false, respuesta = false) {
  let t = String(texto || '').trim();
  // «SEYOO! 🇨🇴» (Cypherhood, 26/12/2026): un AKA solo que termina en «!», con su bandera. En mayúsculas o de la Lista: «grande! 🇦🇷» no
  const e = t.match(AKA_CON_EXCLAMA);
  if (e && (conoce(norm(e[1])) || (/\p{Lu}/u.test(e[1]) && e[1] === e[1].toUpperCase()))) t = e[1] + ' ' + e[2];
  if (!t || t.length > 90 || /[?¿!¡]|@everyone|@here|<@&|<#|https?:|^[#>]/.test(t) || marca(t)) return null;
  const paraOtro = (t.match(/\([^)]*\)?/g) || []).some((x) => PARA_OTRO.test(x));
  t = t.replace(/\([^)]*\)?/g, ' ').replace(EMOJI_P, ' ').trim();
  const conBandera = banderas(t).length > 0;
  const partes = t.split(SEPARA).flatMap((p) => {
    // «27 🇺🇸 Piyi 🇲🇽» son dos; en «🇺🇸 Piyi» la bandera va adelante y es uno solo
    const r = p.trim().replace(/^((?:[\u{1F1E6}-\u{1F1FF}]{2}\s*)+)(.*[^\s].*)$/u, '$2 $1');
    const xs = [];
    let resto = r, m;
    while ((m = ENTRE_BANDERAS.exec(resto))) { xs.push(resto.slice(0, m.index) + m[0]); resto = resto.slice(m.index + m[0].length); }
    return xs.concat(resto);
  }).map((x) => x.trim()).filter(Boolean);
  const out = [];
  for (const p of partes) {
    const ids = [...p.matchAll(MENCION)].map((m) => m[1]);
    const limpio = p.replace(MENCION, ' ').replace(PREFIJO, '').replace(BANDERA, ' ').trim();
    const n = norm(limpio);
    if (ids.length === 1) { out.push({ n, cc: banderas(p), id: ids[0] }); continue; }
    if (ids.length) return null;
    if (!n) { if (partes.length > 1) continue; return null; }     // un emoji o una bandera sueltos al lado de un nombre
    const pal = limpio.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    if (n.length < (conBandera ? 1 : 2) || n.length > 28 || pal.length > 4) return null;
    if ((!conBandera || !conoce(n)) && n !== 'yo' && pal.some((x) => CHARLA.has(x))) return null;
    out.push({ n, cc: banderas(p), id: '' });
  }
  // más de cuatro es la lista del organizador, no alguien anotándose
  if (!out.length || out.length > 4) return null;
  // sin bandera, una mención sola o un «yo» no es anotarse: es hablarle a alguien
  if (!conBandera && out.every((x) => x.id || x.n === 'yo')) return null;
  if (!conBandera && (respuesta || !out.every((x) => x.id || x.n === 'yo' || conoce(x.n)))) return null;
  if (paraOtro) for (const x of out) x.otro = true;
  return out;
}

// ── quién es quién ───────────────────────────────────────────────────────────
const PAISES = (() => {
  const m = new Map();
  const d = new Intl.DisplayNames(['es'], { type: 'region' });
  for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) {
    const c = String.fromCharCode(a, b);
    let n = ''; try { n = d.of(c); } catch (e) { n = ''; }
    if (n && n !== c && !m.has(norm(n))) m.set(norm(n), c.toLowerCase());
  }
  return m;
})();

/** Los índices de la Lista (`datos/padron.json`), sus otros nombres (`datos/akas.json`), y lo que cada cuenta ya usó (`datos/inscritos_hist.json`) */
export function indices(padron, akas, hist, verificados, vistos = null, ultima = null) {
  const porNombre = new Map();   // nombre normalizado -> [{id, cc, r}]
  const deCuenta = new Map();    // cuenta -> Set(nombres normalizados)
  const filaDe = new Map();
  const sumar = (n, f) => {
    if (!n || n.length < 2) return;
    if (!porNombre.has(n)) porNombre.set(n, []);
    if (!porNombre.get(n).includes(f)) porNombre.get(n).push(f);
    if (f.id) { if (!deCuenta.has(f.id)) deCuenta.set(f.id, new Set()); deCuenta.get(f.id).add(n); }
  };
  for (const p of padron || []) {
    const f = { id: /^\d{15,22}$/.test(String(p.discord_id || '')) ? String(p.discord_id) : '', cc: PAISES.get(norm(p.pais)) || '', r: norm(p.raw) };
    if (!filaDe.has(f.r)) filaDe.set(f.r, f);
    sumar(f.r, f);
  }
  for (const [otro, real] of Object.entries((akas && akas.alias) || {})) { const f = filaDe.get(norm(real)); if (f) sumar(norm(otro), f); }
  // con qué nombres se anotó cada cuenta, y qué cuentas usaron cada nombre
  const uso = new Map(), usaron = new Map();
  // la última vez que se supo de cada cuenta: que se anotó (la hora sale del id del mensaje) o que compitió
  const ult = new Map();
  const visto = (id, t) => { if (id && t > (ult.get(id) || 0)) ult.set(id, t); };
  for (const [id, dia] of Object.entries((ultima && ultima.cuentas) || {})) visto(id, Date.parse(dia + 'T12:00:00Z') || 0);
  for (const [msg, , did, n] of (hist && hist.filas) || []) {
    if (did && ID.test(String(msg))) visto(did, Number(BigInt(msg) >> 22n) + 1420070400000);
    if (!did || !n) continue;
    if (!uso.has(did)) uso.set(did, new Map());
    uso.get(did).set(n, (uso.get(did).get(n) || 0) + 1);
    if (!usaron.has(n)) usaron.set(n, new Set());
    usaron.get(n).add(did);
  }
  // sin alguno de los dos archivos no se sabe quién es nuevo ni quién regresa: no se marca a nadie
  const sabe = !!(vistos && vistos.vistos && ultima && ultima.cuentas);
  return { ult, sabe, vistos: new Set(Object.keys((vistos && vistos.vistos) || {})), porNombre, deCuenta, uso, usaron, ver: new Set(((verificados && verificados.ids) || []).map(String)) };
}

const sinNumeros = (n) => n.replace(/\d+$/, '') || n;
/** ¿Dos nombres son el mismo, escrito parecido? Igual, uno el principio del otro desde 4 letras, o uno dentro del otro desde 5 */
export function parecidos(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const x = sinNumeros(a), y = sinNumeros(b), [c, l] = x.length <= y.length ? [x, y] : [y, x];
  if (x === y || (c.length >= 4 && l.startsWith(c)) || (c.length >= 5 && l.includes(c))) return true;
  // una letra de más, de menos, cambiada, o dos al revés («Arterzy»)
  if (c.length < 5 || l.length - c.length > 1) return false;
  let i = 0; while (i < c.length && c[i] === l[i]) i++;
  let j = 0; while (j < c.length - i && c[c.length - 1 - j] === l[l.length - 1 - j]) j++;
  if (l.length - i - j <= 1) return true;
  return c.length === l.length && l.length - i - j === 2 && c[i] === l[i + 1] && c[i + 1] === l[i];
}

//: 🙋 nuestro bot, que escribe «Konan 🇦🇷 @cuenta» por quien se anota desde la página. La misma regla que `autorDe()` de bot/anotarse.js
export const BOT_UL = '1550026808404217926';
export const deLaPagina = (m) => (m && m.author && m.author.bot && String(m.author.id) === BOT_UL ? (/<@(\d{15,22})>\s*$/.exec(String(m.content || '')) || [])[1] || '' : '');

/** De quién es cada nombre anotado: la cuenta, o `''` si no se sabe. `autor`: `{id, nombres: [usuario, visible, apodo]}` */
export function personas(anotados, autor, ix) {
  const mios = ix.deCuenta.get(autor.id) || new Set();
  return anotados.map((x) => {
    if (x.id) return x.id;
    if (x.n === 'yo') return autor.id;
    if (mios.has(x.n)) return autor.id;
    let filas = ix.porNombre.get(x.n) || [];
    // la bandera separa homónimos: la de otro país no es esa persona
    if (x.cc.length) filas = filas.filter((f) => !f.cc || x.cc.includes(f.cc));
    const cuentas = new Set(filas.map((f) => f.id));
    if (cuentas.size > 1) return '';
    if (cuentas.size === 1 && !cuentas.has('')) return [...cuentas][0];
    // no es de la Lista, está sin cuenta, o es un homónimo de otro país
    if (x.otro) return '';
    const suyos = (autor.nombres || []).map(norm).concat([...mios]);
    if (suyos.some((s) => parecidos(x.n, s))) return autor.id;
    const veces = (ix.uso.get(autor.id) || new Map()).get(x.n) || 0;
    if (veces >= 1 && (ix.usaron.get(x.n) || new Set()).size === 1) return autor.id;
    return '';
  });
}

/** `'nuevo' | 'regresa' | ''` de los anotados (`leer()`) y sus cuentas (`personas()`). Ante la duda, nada. Pura */
export function historia(anotados, cuentas, autor, ix, ahora) {
  if (!ix.sabe) return '';
  const nuevo = (x, id) => {
    if (id) return !ix.ult.has(id) && !ix.uso.has(id) && ![x.n, ...(ix.deCuenta.get(id) || [])].some((n) => n && ix.vistos.has(n));
    // no se sabe de quién es: tiene que ser la primera vez del nombre y la de quien escribe
    return !!x.n && !x.otro && x.n !== 'yo' && !ix.porNombre.has(x.n) && !ix.usaron.has(x.n) && !ix.vistos.has(x.n) && !ix.vistos.has(sinNumeros(x.n))
      && !ix.ult.has(autor.id) && !ix.uso.has(autor.id) && !ix.deCuenta.has(autor.id);
  };
  if (anotados.some((x, i) => nuevo(x, cuentas[i]))) return 'nuevo';
  return cuentas.some((id) => id && ix.ult.has(id) && ahora - ix.ult.get(id) >= REGRESA) ? 'regresa' : '';
}

// ── lo que contesta ULAYA ────────────────────────────────────────────────────
// «@ULAYA ¿por qué mi check no se mueve?», en cualquier servidor prendido (mencion.js). En DRA además lo contesta el recibidor
// sin mención (bot/recibidor.js, etiqueta `check`). ⚠️ `TXT_CHECK` es el texto de allá, COPIADO: bot/recibidor_prueba.mjs los compara
export const TXT_CHECK = '¡Hola! El check que brilla es el sello de los **verificados**. Si el tuyo salió quieto, todavía no estás '
  + 'verificado o te anotaste con un nombre que no conozco.\nVerificarte es un toque: entra a la página con tu Discord y '
  + 'elige tu país. En unos minutos el tuyo también brilla, sin anotarte de nuevo.\nEl de la corona es de quien tiene el Pase Premium.\nOjo: el sello no es tu cupo. Ese te lo '
  + 'confirma el organizador, y ahí no me meto 😅';
export const TXT_CHECK_VERIFICADO = '¡Tú ya estás verificado! ✨ Tu check brilla solo cuando te anotas con tu AKA de la Liga. Si te salió '
  + 'quieto, te anotaste con un nombre que no conozco, o a alguien de tu equipo le falta verificarse.\nEl de la corona es de quien tiene el Pase Premium.\nOjo: el sello no es tu cupo. Ese te '
  + 'lo confirma el organizador, y ahí no me meto 😅';
/** La frase del de la corona. Está en los dos textos, y se saca mientras el interruptor no tenga ese emoji */
export const TXT_PREMIUM = 'El de la corona es de quien tiene el Pase Premium.\n';
/** Las marcas que estén prendidas, con su dibujo: va debajo de la respuesta de arriba */
export const TXT_MARCAS = { nuevo: 'primera vez en la Liga', regresa: 'vuelve después de un tiempo', suplente: 'está de suplente' };
export const URL_VERIFICAR = 'https://underlegends.pages.dev/cuenta/verificar';
/** ¿Le preguntan a ULAYA por el check? (el texto ya la menciona a ella) */
export const preguntaCheck = (t) => /\bche[ck]+s?\b|\bsello\b|\bul_(?:verificado|anotado|premium|nuevo|regresa|suplente)\b|[✅☑✔]/iu.test(String(t || ''));

// ── el interruptor ───────────────────────────────────────────────────────────
const ID = /^\d{15,22}$/;
const EMOJI_ID = /^\w{2,32}:\d{15,22}$/;
/** `datos/check_insc.json`, leído con desconfianza: sólo `true` prende, y sin los dos emojis cargados queda apagado */
export function ajustes(d) {
  const x = d && typeof d === 'object' ? d : {};
  const e = x.emojis && typeof x.emojis === 'object' ? x.emojis : {};
  const si = EMOJI_ID.test(String(e.verificado || '')) ? String(e.verificado) : '';
  const no = EMOJI_ID.test(String(e.anotado || '')) ? String(e.anotado) : '';
  const premium = EMOJI_ID.test(String(e.premium || '')) ? String(e.premium) : '';     // opcional
  const marcas = {};                                                                     // opcionales, cada una por su lado
  for (const k of Object.keys(TXT_MARCAS)) if (EMOJI_ID.test(String(e[k] || ''))) marcas[k] = String(e[k]);
  const servidores = new Map(Object.entries(x.servidores && typeof x.servidores === 'object' ? x.servidores : {}).filter(([g]) => ID.test(g)));
  return { prendida: x.prendida === true && !!si && !!no && servidores.size > 0, servidores, si, no, premium, marcas,
    canales: new Set((Array.isArray(x.canales) ? x.canales : []).map(String).filter((c) => ID.test(c))) };
}

/** Un tope por ventana: `pasa(clave)` lo cuenta y dice si entra */
export class Tope {
  constructor(max, ms) { Object.assign(this, { max, ms, m: new Map() }); }

  pasa(k, ahora) {
    const v = (this.m.get(k) || []).filter((t) => ahora - t < this.ms);
    const si = v.length < this.max;
    if (si) v.push(ahora);
    this.m.set(k, v);
    if (this.m.size > 3000) this.m.delete(this.m.keys().next().value);
    return si;
  }
}

// ── la pieza ─────────────────────────────────────────────────────────────────
export class CheckInscripciones {
  constructor({ client, token, anotar, pedir, ahora, vigia, clave }) {
    Object.assign(this, { client, token, vigia: vigia || '', clave: clave || '', anotar: anotar || (() => {}), pedir: pedir || ((u, o) => fetch(u, o)), ahora: ahora || Date.now });
    this.aj = ajustes(null);
    this.ix = null; this.rol = '';
    this.pend = new Map();       // mensaje -> {c, a (los anotados), autor, t}
    this.roles = new Map();      // cuenta -> {si, t}: lo que contestó Discord
    this.prem = new Map();       // cuenta -> {si, t}: lo que contestó el Worker
    this.premEspera = 0;         // si no contestó, hasta cuándo no se le vuelve a preguntar
    this.cierre = new Map();     // canal -> cuándo se cerraron sus inscripciones
    this.lleno = new Map();      // canal -> cuándo se llenaron los cupos (de ahí en más, suplentes)
    this.sup = new Map();        // mensaje -> {c, t}: los del boleto amarillo, hasta que tengan su ✅
    this.ya = new Set();         // cuentas que ya llevaron su marca de nuevo o de regreso desde que arrancó
    this.malos = new Map();      // canal -> {n, hasta}
    this.minuto = new Tope(POR_MINUTO, MIN); this.hora = new Tope(POR_HORA, HORA); this.persona = new Tope(POR_PERSONA, HORA);
    this.vistos = new Set();     // servidores ya releídos desde que arrancó
    this.n = { animado: 0, premium: 0, simple: 0, paso: 0, tope: 0, nuevo: 0, regresa: 0, suplente: 0 };
    this.cola = Promise.resolve(); this.revisando = false;
  }

  arrancar() {
    const tic = () => this.tic().catch((e) => this.falla(e));
    tic();
    setInterval(tic, AJUSTES_CADA).unref?.();
  }

  falla(e) { this.anotar('⚠️ check de inscripciones:', String((e && e.message) || e).slice(0, 120)); }

  async bajar(archivo) {
    const r = await this.pedir(RAW + archivo, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(archivo + ' contestó ' + r.status);
    return r.json();
  }

  /** Cada 5 minutos: el interruptor, los datos si ya están viejos, los canales que faltan releer y los que esperan */
  async tic() {
    const antes = this.aj.prendida;
    this.aj = ajustes(await this.bajar('check_insc.json'));
    if (antes !== this.aj.prendida) this.anotar(`✅ check de inscripciones: ${this.aj.prendida ? 'prendido en ' + this.aj.servidores.size + ' servidor(es)' : 'apagado'}`);
    if (!this.aj.prendida) { this.pend.clear(); this.vistos.clear(); return; }
    if (!this.ix || this.ahora() - this.ixT >= DATOS_CADA) await this.datos();
    for (const g of this.aj.servidores.keys()) {
      if (this.vistos.has(g)) continue;
      this.vistos.add(g);
      await this.releer(g);
    }
    await this.revisar();
    await this.suplentes();
    const n = this.n;
    if (n.animado + n.simple + n.paso + n.tope) {
      this.anotar(`✅ check de inscripciones: ${n.animado} animados (${n.premium} con corona) · ${n.simple} simples · ${n.paso} pasaron a animado · ${n.nuevo} nuevos · ${n.regresa} que regresan · ${n.suplente} suplentes · ${n.tope} frenados por el tope · ${this.pend.size} esperan`);
      this.n = { animado: 0, premium: 0, simple: 0, paso: 0, tope: 0, nuevo: 0, regresa: 0, suplente: 0 };
    }
  }

  async datos() {
    const [padron, akas, hist, ver] = [await this.bajar('padron.json'), await this.bajar('akas.json'), await this.bajar('inscritos_hist.json'), await this.bajar('verificados.json')];
    // los de las marcas no son imprescindibles: si faltan, el sello sigue igual
    const quiere = this.aj.marcas.nuevo || this.aj.marcas.regresa, opc = (f) => (quiere ? this.bajar(f).catch(() => null) : null);
    this.ix = indices(padron, akas, hist, ver, await opc('vistos.json'), await opc('ultima_vez.json'));
    this.rol = String((ver && ver.rol) || '');
    this.ixT = this.ahora();
  }

  api(metodo, ruta) {
    return this.pedir(API + ruta, { method: metodo, headers: { Authorization: 'Bot ' + this.token }, signal: AbortSignal.timeout(10000) });
  }

  /** ¿Es Miembro de DRA? El archivo dice que sí → sí; si no, Discord. `null`: no se pudo preguntar */
  async verificado(id) {
    if (this.ix.ver.has(id)) return true;
    const g = this.roles.get(id), ahora = this.ahora();
    if (g && ahora - g.t < (g.si ? 6 * HORA : REVISAR_CADA - 30000)) return g.si;
    if (!this.rol) return null;
    const r = await this.api('GET', `/guilds/${GUILD_DRA}/members/${id}`);
    if (!r.ok && r.status !== 404) return null;
    const si = r.ok && ((await r.json()).roles || []).map(String).includes(this.rol);
    this.roles.set(id, { si, t: ahora });
    if (this.roles.size > 3000) this.roles.delete(this.roles.keys().next().value);
    return si;
  }

  async todosVerificados(a, autor) {
    for (const id of personas(a, autor, this.ix)) if (!id || (await this.verificado(id)) !== true) return false;
    return true;
  }

  /** ¿Alguno tiene el Pase Premium? Se le pregunta al Worker, y ante cualquier problema es que no: nunca frena el sello */
  async algunPremium(ids) {
    if (!this.aj.premium || !this.vigia || !this.clave) return false;
    const ahora = this.ahora(), vale = (q) => { const g = this.prem.get(q); return g && ahora - g.t < PREMIUM_CADA ? g : null; };
    const faltan = [...new Set(ids)].filter((q) => !vale(q));
    if (faltan.length && ahora >= this.premEspera) {
      try {
        const r = await this.pedir(this.vigia + '/avisos/premium-ciclo', { method: 'POST', signal: AbortSignal.timeout(4000),
          headers: { 'content-type': 'application/json', 'x-lg-ciclo': this.clave }, body: JSON.stringify({ ids: faltan }) });
        const d = r.ok ? await r.json() : null;
        if (!d || !Array.isArray(d.premium)) throw new Error('contestó ' + r.status);
        for (const q of faltan) this.prem.set(q, { si: d.premium.map(String).includes(q), t: ahora });
        while (this.prem.size > 3000) this.prem.delete(this.prem.keys().next().value);
      } catch (e) {
        this.premEspera = ahora + 2 * MIN;
        this.falla('no se pudo saber quién tiene Premium: ' + String((e && e.message) || e).slice(0, 60));
      }
    }
    return ids.some((q) => (vale(q) || {}).si === true);
  }

  /** El que brilla de estos anotados, que ya están todos verificados: el de la corona o el de siempre */
  async elQueBrilla(a, autor) { return (await this.algunPremium(personas(a, autor, this.ix))) ? this.aj.premium : this.aj.si; }

  esDeInscripciones(canal) {
    return !!canal && (this.aj.canales.has(String(canal.id)) || esCanal(canal.name, canal.parent && canal.parent.name));
  }

  /** Un mensaje nuevo del Gateway. Nunca tira. Devuelve lo que puso: `'premium' | 'animado' | 'simple' | ''` */
  recibir(m) {
    const t = this.cola.then(() => this.mirar(m)).catch((e) => { this.falla(e); return ''; });
    this.cola = t;
    return t;
  }

  /**
   * ✏️ Un mensaje que se editó. Muchos se anotan mal y lo corrigen ahí mismo («EPIK» → «ERIKDANIEL🇦🇷», Cypherhood, 26/12/2026), y el
   * sello sólo miraba lo recién escrito. Sólo si cambió el texto, es de hace poco y no lleva ya un sello nuestro ni una ❌ del staff.
   */
  editado(antes, m) {
    if (!m || !m.author || m.author.bot || (antes && !antes.partial && antes.content === m.content)) return Promise.resolve('');
    if (!(this.ahora() - Number(m.createdTimestamp || 0) < EDITA_HASTA) || this.pend.has(String(m.id))) return Promise.resolve('');
    const rs = m.reactions && m.reactions.cache ? [...m.reactions.cache.values()] : [];
    if (rs.some((r) => r.me || (r.emoji && r.emoji.name === '❌'))) return Promise.resolve('');
    return this.recibir(m);
  }

  async mirar(m) {
    if (!this.aj.prendida || !this.ix || !m || !m.guild || !this.aj.servidores.has(String(m.guild.id))) return '';
    if (!m.author || m.webhookId || !this.esDeInscripciones(m.channel)) return '';
    const c = String(m.channel.id), ahora = this.ahora();
    // cierra o abre un bot o el staff (quien gestiona mensajes): uno cualquiera escribiendo «cerradas» no apaga el canal
    const k = marca(m.content);
    const manda = m.author.bot || (m.member && m.member.permissions && m.member.permissions.has && m.member.permissions.has(1n << 13n));
    if (manda && k === 'abiertas') { this.cierre.delete(c); this.lleno.delete(c); }
    else if (manda && this.aj.marcas.suplente && cuposLlenos(m.content) && !/[?¿]/.test(m.content)) this.lleno.set(c, ahora);
    else if (manda && k === 'cerradas' && !/[?¿]/.test(m.content)) this.cierre.set(c, ahora);
    // 🙋 la que puso nuestro bot por alguien que se anotó desde la página: el check es para esa persona (bot/anotarse.js)
    const web = deLaPagina(m);
    if (k || (m.author.bot && !web) || ![0, 19].includes(m.type)) return '';
    if (ahora - (this.cierre.get(c) || -Infinity) < CERRADAS) return '';
    const a = leer(m.content, (n) => this.ix.porNombre.has(n), m.type === 19);
    if (!a) return '';
    if (this.enPausa(c, ahora)) return '';
    const yo = m.guild.members && m.guild.members.me;
    const perm = yo && m.channel.permissionsFor ? m.channel.permissionsFor(yo) : null;
    if (!perm || !perm.has(PERMISOS)) return '';
    if (!this.persona.pasa(web || String(m.author.id), ahora) || !this.minuto.pasa('', ahora) || !this.hora.pasa('', ahora)) { this.n.tope++; return ''; }
    const autor = web ? { id: web, nombres: [] } : { id: String(m.author.id), nombres: [m.author.username, m.author.globalName, m.member && m.member.nickname].filter(Boolean) };
    const si = await this.todosVerificados(a, autor);
    const emoji = si ? await this.elQueBrilla(a, autor) : this.aj.no;
    if (!(await this.poner(c, String(m.id), emoji))) return '';
    await this.marcar(m, c, a, autor, ahora);
    if (si) { this.n.animado++; if (emoji === this.aj.si) return 'animado'; this.n.premium++; return 'premium'; }
    this.n.simple++;
    this.esperar(String(m.id), { c, a, autor, t: ahora });
    return 'simple';
  }

  /** La marca extra, una sola y después del sello. Nunca frena nada */
  async marcar(m, c, a, autor, ahora) {
    const M = this.aj.marcas, ids = personas(a, autor, this.ix), quien = ids.map((id, i) => id || autor.id + ':' + a[i].n).sort().join('+');
    let k = M.suplente && (pideSuplente(m.content) || ahora - (this.lleno.get(c) || -Infinity) < CERRADAS) ? 'suplente' : '';
    if (!k) { k = historia(a, ids, autor, this.ix, ahora); if (this.ya.has(quien)) k = ''; }
    if (!k || !M[k] || !(await this.poner(c, String(m.id), M[k]))) return;
    this.n[k]++;
    if (k === 'suplente') { this.sup.set(String(m.id), { c, t: ahora }); if (this.sup.size > 300) this.sup.delete(this.sup.keys().next().value); } else {
      this.ya.add(quien); if (this.ya.size > 3000) this.ya.delete(this.ya.values().next().value);
    }
  }

  /** Los del boleto amarillo: si alguien ya les puso el ✅ del cupo, el boleto se va. Los más nuevos primero, pocos por vuelta */
  async suplentes() {
    const ahora = this.ahora(), idS = String(this.aj.marcas.suplente || '').split(':')[1];
    let n = 0;
    for (const [id, x] of [...this.sup].sort((p, q) => q[1].t - p[1].t)) {
      if (ahora - x.t > CERRADAS || !idS) { this.sup.delete(id); continue; }
      if (n++ >= SUPLENTES_TOPE) break;
      const r = await this.api('GET', `/channels/${x.c}/messages/${id}`);
      if (r.status === 404) { this.sup.delete(id); continue; }
      if (!r.ok) continue;
      const rs = (await r.json()).reactions || [];
      if (!rs.some((q) => q.emoji && (q.count || 1) > (q.me ? 1 : 0) && (/^[✅☑✔]/u.test(q.emoji.name || '') || (q.emoji.id && !/^ul_/.test(q.emoji.name || '') && /check|verif|tick/i.test(q.emoji.name || ''))))) continue;
      await this.reaccion('DELETE', x.c, id, this.aj.marcas.suplente);
      this.sup.delete(id);
    }
  }

  esperar(id, x) {
    this.pend.set(id, x);
    if (this.pend.size > PENDIENTES_MAX) this.pend.delete(this.pend.keys().next().value);
  }

  enPausa(c, ahora) { return ((this.malos.get(c) || {}).hasta || 0) > ahora; }

  async reaccion(metodo, c, msg, emoji) {
    const ruta = `/channels/${c}/messages/${msg}/reactions/${encodeURIComponent(emoji)}/@me`;
    let r = await this.api(metodo, ruta);
    if (r.status === 429) {
      const d = await r.json().catch(() => ({}));
      await new Promise((ok) => { setTimeout(ok, Math.min(10, Number(d.retry_after) || 1) * 1000 + 100); });
      r = await this.api(metodo, ruta);
    }
    return r;
  }

  async poner(c, msg, emoji) {
    const r = await this.reaccion('PUT', c, msg, emoji);
    if (r.ok) { this.malos.delete(c); return true; }
    if (r.status === 404 && (await r.json().catch(() => ({}))).code === 10008) return false;   // lo borraron
    const x = this.malos.get(c) || { n: 0, hasta: 0 };
    x.n++;
    if (x.n >= 3) { x.n = 0; x.hasta = this.ahora() + HORA; }
    this.malos.set(c, x);
    this.anotar(`⚠️ check de inscripciones: Discord no dejó reaccionar (${r.status})${x.hasta > this.ahora() ? ' · ese canal, en pausa una hora' : ''}`);
    return false;
  }

  /** La respuesta a «@ULAYA ¿y mi check?», según quién pregunta. `null` si no es eso o si acá está apagado */
  async contestar(m) {
    if (!this.aj.prendida || !this.ix || !m.guild || !this.aj.servidores.has(String(m.guild.id)) || !preguntaCheck(m.content)) return null;
    const si = (await this.verificado(String(m.author.id)).catch(() => null)) === true;
    const t = si ? TXT_CHECK_VERIFICADO : TXT_CHECK;
    const c = [{ type: 10, content: this.aj.premium ? t : t.replace(TXT_PREMIUM, '') }];
    const otras = Object.entries(this.aj.marcas).map(([k, e]) => `<${k === 'suplente' ? '' : 'a'}:${e}> ${TXT_MARCAS[k]}`);
    if (otras.length) c.push({ type: 10, content: '-# Y las otras marcas: ' + otras.join(' · ') });
    if (!si) c.push({ type: 1, components: [{ type: 2, style: 5, label: 'Verificarme', url: URL_VERIFICAR, emoji: { name: '🔗' } }] });
    return { flags: 32768, components: [{ type: 17, accent_color: 0xE41373, components: c }] };
  }

  /** Los del sello quieto: si ya están todos verificados, el animado y afuera el quieto */
  async revisar() {
    if (this.revisando) return;
    this.revisando = true;
    try {
      const ahora = this.ahora();
      let n = 0;
      for (const [id, x] of [...this.pend].sort((p, q) => q[1].t - p[1].t)) {
        if (ahora - x.t > VIGENTE) { this.pend.delete(id); continue; }
        if (n >= REVISAR_TOPE) break;
        if (this.enPausa(x.c, ahora)) continue;
        const ids = personas(x.a, x.autor, this.ix);
        if (ids.some((q) => !q)) continue;              // todavía no se sabe quién es
        n++;
        if (!(await this.todosVerificados(x.a, x.autor))) continue;
        this.pend.delete(id);
        if (!(await this.poner(x.c, id, await this.elQueBrilla(x.a, x.autor)))) continue;
        await this.reaccion('DELETE', x.c, id, this.aj.no);
        this.n.paso++;
      }
    } finally { this.revisando = false; }
  }

  /** Al arrancar: los que YA llevan nuestro sello quieto vuelven a la espera. A los que no lo llevan no se les pone nada */
  async releer(gid) {
    const g = this.client.guilds.cache.get(gid);
    if (!g) return;
    const idNo = this.aj.no.split(':')[1], idSi = this.aj.si.split(':')[1], idPr = this.aj.premium.split(':')[1], ahora = this.ahora();
    for (const canal of g.channels.cache.values()) {
      if (!this.esDeInscripciones(canal) || (canal.type !== undefined && ![0, 5].includes(canal.type))) continue;
      const perm = canal.permissionsFor && g.members.me ? canal.permissionsFor(g.members.me) : null;
      if (!perm || !perm.has(PERMISOS)) continue;
      const r = await this.api('GET', `/channels/${canal.id}/messages?limit=100`);
      if (!r.ok) continue;
      const ms = await r.json();
      for (const m of ms) {
        const t = Date.parse(m.timestamp), mio = (id) => (m.reactions || []).some((x) => x.me && x.emoji && x.emoji.id === id);
        if (ahora - t > VIGENTE || !mio(idNo) || mio(idSi) || (idPr && mio(idPr))) continue;
        const a = leer(m.content, (n) => this.ix.porNombre.has(n), m.type === 19);
        if (a) this.esperar(m.id, { c: String(canal.id), a, autor: { id: m.author.id, nombres: [m.author.username, m.author.global_name].filter(Boolean) }, t });
      }
    }
  }
}
