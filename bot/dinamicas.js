// 🎯 LA DINÁMICA DEL DÍA EN DRA (28/11/2026). Dlx: «mira dinámicas y retos, y the writing challenge… la idea es que haya
// una dinámica así cada día, que no choque con las dinámicas; ojo, dinámicas, no eventos». Y más tarde: «cambia el canal
// de contenido rap a dinámicas y retos, eso que te dije, y muévelo a comunidad» (🎯˚┊dinamicas-y-retos).
//
// LO DECIDIDO (Dlx, 28/11/2026, en el chat):
//   · UNA POR DÍA, con la rotación aprobada: lun Lápiz y Flow (era «Pluma y Versos») · mar Rima con… · mié Completa la barra · jue Tema del día
//     · vie Punchline · sáb Contéstale · dom Doble sentido. La base es «Pluma y Versos» de The Cosmic Rap (una imagen con
//     palabras, la rima debajo).
//   · GANA EL PÚBLICO: 🔥 a las rimas (las tuyas no cuentan, ni las de los bots).
//   · EL PREMIO VARÍA («muchas cosas diversas»): hoy, un Dragón Drop al que gana (`dropDar()`, origen `dinamica:<día>`:
//     no se paga dos veces). Lo demás —XP, Puntos de Tienda, títulos— espera a que Dlx diga cuánto.
//
// CÓMO ANDA (`vuelta()`, cada 5 minutos con la Tienda del canal: `vigilar()` de avisos.js):
//   1. A las `ABRE` (12:00 PM ET) publica la de hoy en el canal (su franja, la consigna y «✍️ Escribir mi rima») y le abre
//      un HILO: las rimas van ahí, una por mensaje.
//   2. Al otro día a las `CIERRA` (11:00 AM ET, antes de la siguiente) cuenta los 🔥 de cada rima del hilo, dice quién
//      ganó (la mención AFUERA de la caja: [[mención fuera del embed]]), le da su premio y cierra el hilo.
//   ⚠️ No DM. ⚠️ La consigna no nombra a nadie (es una barra genérica). ⚠️ Nunca de madrugada: el vigía duerme de 3 a 11.
//   ⚠️ APAGADO HASTA QUE DLX DIGA: `on` del estado. `python bot/dinamicas_discord.py --vista` la muestra sin publicar.
import * as V from './vista.js';
import * as BV from './buzon_vista.js';
import * as IMG from './buzon_img.js';
import * as D from './deco.js';
// ✍️ la tabla de la pluma (29/11/2026): la dinámica suma puntos de la temporada (bot/escritas.js)
import * as ESC from './escritas.js';
// 🎨 el banner de cada una, distinto para cada día (14/12/2026; lo escribe bot/banners_dra.py --publicar)
import { BANNERS } from './banners_dra.js';

//: 🎯˚┊dinamicas-y-retos de DRA (el que era contenido-rap)
export const CANAL = '1366968782416904202';
export const GUILD = '841017460341604382';
export const ESTADO = 'dinamica_dc';
//: 🔔 el rol de ping de las dinámicas en DRA (Dlx, 06/12/2026: «que se anuncie con su ping (si no hay ping crea uno)»).
//: Lo creó el bot ese día (`🎯 Dinámicas`). Lo mencionan la dinámica del día y los juegos de ULAYA al arrancar, y cada uno
//: se lo pone o se lo saca con el botón «Avísame» (`pr:din`, en bot/worker.js)
export const ROL_PING = '1579303994860511352';
//: el botón para ponérselo o sacárselo
export const botonPing = () => V.boton('Avísame de las dinámicas', 'pr:din', 2, { emoji: { name: '🔔' } });
/** Lo de afuera de la caja que suena: la mención del rol. Para `V.mensaje({ arriba, menciones })` */
export const ping = () => ({ arriba: ['<@&' + ROL_PING + '>'], menciones: { roles: [ROL_PING], parse: [] } });
//: a qué hora (ET) abre la de hoy y a qué hora del día siguiente cierra
export const ABRE = 12;
//: 📅 EL DÍA QUE ABRE TODO DRA (Dlx, 14/12/2026: «todo se abre el día 21 de diciembre»). Antes de esa fecha ni la dinámica
//: del día ni los juegos de ULAYA (`bot/juegos_ulaya.js` la lee de acá) arrancan solos; lo que estaba abierto cierra igual
export const APERTURA = '2026-12-21';
//: lo que se mira de verdad (las pruebas lo mueven: `DIN.ABRIR.desde = ''`)
export const ABRIR = { desde: APERTURA };
export const CIERRA = 11;
//: una rima de verdad: al menos esto de letras (un «🔥» suelto o «jaja» no participan)
export const MIN_LETRAS = 12;
//: cuántas rimas se miran de cerca al contar (las de más 🔥 a la vista); cada una es un pedido a Discord
export const MIRAR = 12;
const G = D.DRA;
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const SNOW = /^\d{15,22}$/;
const FUEGO = '🔥';

// ── ✏️ LAS SIETE, Y SUS CONSIGNAS ──────────────────────────────────────────────────────────────────────────────────────
const PALABRAS = ['micrófono', 'espejo', 'tormenta', 'reloj', 'cadena', 'luna', 'calle', 'fuego', 'corona', 'sombra', 'billete',
  'tinta', 'ajedrez', 'veneno', 'puente', 'lobo', 'cristal', 'semilla', 'trono', 'eco', 'brújula', 'cicatriz', 'diamante',
  'laberinto', 'volcán', 'medalla', 'radio', 'escenario', 'plaza', 'barrio', 'ritmo', 'silencio', 'tiza', 'pólvora', 'cuaderno',
  'antena', 'humo', 'ancla', 'telón', 'llave'];
const RIMAS = ['ilusión', 'imposible', 'tarima', 'leyenda', 'invierno', 'mentira', 'destino', 'victoria', 'escalera', 'veneno',
  'horizonte', 'pantalla', 'corazón', 'peligro', 'universo', 'secreto', 'madrugada', 'relámpago', 'espiral', 'campeón'];
const BARRAS = ['Llegué a la tarima con la mente encendida…', 'No me hables de flow si nunca pisaste la calle…',
  'Cada verso que escribo es una carta al futuro…', 'Me dijeron que no, y lo tomé como punto de partida…',
  'El beat empieza a sonar y el miedo se va callando…', 'Tengo una libreta llena de noches sin dormir…',
  'Si me caigo me levanto con más ganas de rimar…', 'Vengo del barrio donde el silencio también rapea…',
  'No compito por la gloria, compito por la historia…', 'Mi pluma pesa más que cualquier medalla…',
  'Cuando el público grita, el corazón se acelera…', 'Este micro no se presta, se gana verso a verso…'];
const TEMAS = ['la primera vez que rapeaste', 'tu barrio', 'una derrota que te enseñó', 'el tiempo', 'la noche', 'tu familia',
  'el miedo al escenario', 'lo que nadie ve de ti', 'un sueño que no sueltas', 'la ciudad de madrugada', 'la amistad',
  'el dinero', 'el silencio', 'tu país', 'el futuro de la Liga', 'una canción que te cambió', 'el respeto', 'la paciencia',
  'el fuego', 'el agua'];
const PUNCH = ['un reloj', 'un espejo', 'el ajedrez', 'una llave', 'el fútbol', 'una vela', 'el GPS', 'un semáforo', 'una brújula',
  'el café', 'la gravedad', 'un examen', 'la lotería', 'un paraguas', 'el wifi', 'una cámara', 'el eco', 'una receta',
  'un ascensor', 'la batería del celular'];
const CONTESTA = ['Tu flow es tan viejo que todavía rima con casete.', 'Vienes de visita, yo nací en esta tarima.',
  'Tus barras son de cartón: con la primera lluvia se deshacen.', 'Hablas de corona y no sabes ni sostener el micro.',
  'Te quedan grandes los zapatos de esta competencia.', 'Tu público es tu mamá y hasta ella te vota en contra.',
  'Rimas como quien llena un formulario.', 'Te escuché en el cypher y pensé que era el beat el que se trababa.',
  'Mucho nombre, poco verso.', 'Te falta calle y te sobra internet.'];
const DOBLE = ['banco', 'cola', 'gato', 'carta', 'llama', 'vela', 'nota', 'planta', 'pila', 'muñeca', 'cuarto', 'sierra',
  'bota', 'capital', 'corte', 'radio', 'onda', 'tipo', 'sobre', 'marco'];

/** Las siete, por día de la semana en ET (0 domingo … 6 sábado): `{k, t, emoji, que, consigna(rnd)}` */
export const DIAS = [
  { k: 'doble', t: 'Doble sentido', emoji: '🎭', que: 'Una barra donde la palabra tenga DOS sentidos a la vez.',
    consigna: (r) => 'La palabra: **' + r(DOBLE) + '**' },
  // ✏️ «Lápiz y Flow» se llamó «Pluma y Versos» hasta el 14/12/2026 (Dlx: «que esta dinámica tenga un nombre mejor»; el nombre
  // lo eligió él). La `k` queda: está en el estado, los banners y los drops ya dados
  { k: 'pluma', t: 'Lápiz y Flow', emoji: '✏️', que: 'Una rima que use las cuatro palabras, en el orden que quieras.',
    consigna: (r) => 'Las palabras: **' + r(PALABRAS, 4).join('** · **') + '**' },
  { k: 'rima', t: 'Rima con…', emoji: '🎯', que: 'Una barra que termine rimando con la palabra del día.',
    consigna: (r) => 'Rima con: **' + r(RIMAS) + '**' },
  { k: 'completa', t: 'Completa la barra', emoji: '🧩', que: 'Sigue la barra con la tuya: dos o cuatro líneas.',
    consigna: (r) => 'La barra: *«' + r(BARRAS) + '»*' },
  { k: 'tema', t: 'Tema del día', emoji: '💭', que: 'Cuatro barras sobre el tema.',
    consigna: (r) => 'El tema: **' + r(TEMAS) + '**' },
  { k: 'punch', t: 'Punchline', emoji: '🥊', que: 'Una punchline que use la palabra del día como remate.',
    consigna: (r) => 'Tu punchline con: **' + r(PUNCH) + '**' },
  { k: 'contesta', t: 'Contéstale', emoji: '🗣️', que: 'Te tiraron esta barra: contéstala como en una batalla (sin nombres de nadie).',
    consigna: (r) => 'La barra: *«' + r(CONTESTA) + '»*' },
];

// ── 🔢 lo chico ──────────────────────────────────────────────────────────────────────────────────────────────────────
const PARTES = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric',
  month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date(t)).map((p) => [p.type, p.value]));
/** `{dia: 'YYYY-MM-DD', hora, semana: 0..6}` en hora del este. Pura. */
export function enET(t) {
  const p = PARTES(t);
  return { dia: p.year + '-' + p.month + '-' + p.day, hora: Number(p.hour) % 24, semana: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) };
}
/** FNV-1a: la semilla del día. Pura. */
function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h;
}
/** Un azar repetible por día: `r(lista)` uno, `r(lista, n)` n distintos. Pura. */
export function azar(dia) {
  let x = hash('dinamica:' + dia) || 1;
  const sig = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x; };
  return (lista, n) => {
    if (!n) return lista[sig() % lista.length];
    const resto = lista.slice(), out = [];
    while (out.length < n && resto.length) out.push(resto.splice(sig() % resto.length, 1)[0]);
    return out;
  };
}
/** La dinámica de un día: `{dia, k, t, emoji, que, consigna}`. Pura. */
export function deHoy(t) {
  const { dia, semana } = enET(t);
  const d = DIAS[semana];
  return { dia, k: d.k, t: d.t, emoji: d.emoji, que: d.que, consigna: d.consigna(azar(dia)) };
}

// ── 🖼️ los mensajes ──────────────────────────────────────────────────────────────────────────────────────────────────
/** 🎨 El banner de una dinámica: las semanas pares el primero, las impares su segunda versión (`<k>-2`). Pura. */
export function bannerDinamica(x) {
  const sem = Math.floor(Date.parse(String(x.dia) + 'T12:00:00Z') / (7 * 86400000));
  return (sem % 2 && BANNERS[x.k + '-2']) || BANNERS[x.k] || '';
}
/** La de hoy. `hilo`: el del día (con él, el botón lleva ahí). `cierra`: cuándo (unix s). Pura. */
export function dinamicaMsg(x, hilo = '', cierra = 0, img = IMG, sonar = false) {
  // 🎨 el propio de cada una (Dlx, 14/12: «muy especiales y diferentes entre uno y el otro»); la franja vieja, de respaldo
  const ban = (img === IMG && bannerDinamica(x)) || BV.franja('din-' + x.k, img) || BV.franja('avisos', img);
  const dentro = [
    ban ? V.galeria({ media: { url: ban }, description: 'La dinámica del día: ' + x.t }) : null,
    V.T(D.titulo('Dinámica del día', { g: G, emoji: '🎯' }) + '\n## ' + x.emoji + ' ' + x.t + '\n' + x.que),
    V.T('> ' + x.consigna),
    V.T(D.linea(G) + '\n' + D.punto(D.fuerte('Cómo se compite') + ': escribe tu rima ' + (SNOW.test(String(hilo || '')) ? 'en el hilo de abajo'
      : 'acá en el chat, abajo de este mensaje') + ', un mensaje por rima.', { g: G })
      + '\n' + D.punto(D.fuerte('Cómo se gana') + ': el público vota con ' + FUEGO + ' (las tuyas no cuentan). La de más ' + FUEGO
      + ' se lleva un ' + D.fuerte('Dragón Drop') + '.', { g: G })
      + (cierra ? '\n-# Cierra <t:' + cierra + ':R> (11:00 AM ET). Mañana, otra.' : '')),
  ];
  // 💬 SIN HILO desde el 14/12/2026 (Dlx: «nada de hilos, la idea es que escriban en el chat en dinámicas y retos»): `hilo`
  // queda sólo para la que se abrió antes con uno
  const filas = [[...(SNOW.test(String(hilo || '')) ? [V.enlace('Escribir mi rima', 'https://discord.com/channels/' + GUILD + '/' + hilo, '✍️')] : []), botonPing()]];
  // 🔔 suena sólo al publicarla (`sonar`): la edición que le pone el hilo no vuelve a mencionar
  return V.mensaje(Object.assign({ color: V.COLOR.mag, dentro, filas, sinVincular: true }, sonar ? ping() : {}));
}
/** El resultado: quién ganó (mencionado AFUERA de la caja) y el podio. `podio`: `[{autor, n}]`. Pura. */
export function resultadoMsg(x, podio, hilo = '', msg = '') {
  const top = (podio || []).filter((p) => SNOW.test(String(p.autor)));
  if (!top.length) {
    return V.mensaje({ color: V.COLOR.amar, sinVincular: true,
      dentro: [V.T('### ' + x.emoji + ' ' + x.t + ' · terminó\nEsta vez nadie mandó su rima. Hoy hay otra: ¡anímate!')] });
  }
  const g = top[0];
  const lineas = top.slice(0, 3).map((p, i) => ['🥇', '🥈', '🥉'][i] + ' <@' + p.autor + '> · ' + p.n + ' ' + FUEGO);
  return V.mensaje({ color: V.COLOR.amar, sinVincular: true, arriba: ['<@' + g.autor + '> 🏆 ganaste la dinámica del día'],
    menciones: { parse: [], users: [g.autor] },
    dentro: [V.T('### 🏆 ' + x.emoji + ' ' + x.t + ' · ganó <@' + g.autor + '>\n' + lineas.join('\n')
      + '\n🐉 Se lleva un ' + D.fuerte('Dragón Drop') + ': ya está en su Inventario.'
      + '\n✍️ Tabla de la pluma: 🥇 +5 · 🥈 +3 · 🥉 +2, y +1 a cada uno que participó.')],
    filas: SNOW.test(String(hilo || '')) ? [[V.enlace('Ver las rimas', 'https://discord.com/channels/' + GUILD + '/' + hilo, '🔥')]]
      : SNOW.test(String(msg || '')) ? [[V.enlace('Ver las rimas', 'https://discord.com/channels/' + GUILD + '/' + CANAL + '/' + msg, '🔥')]] : [] });
}
/**
 * Las rimas que cuentan y sus 🔥, de los mensajes del hilo (`[{id, author, content, reactions}]`) y los votantes de cada
 * una (`votos[id] = [ids]`, sin bots). Una por persona: la de más 🔥. Ordenadas de más a menos (empate: la primera). Pura.
 */
export function contar(mensajes, votos = {}) {
  const por = new Map();
  for (const m of (mensajes || []).slice().reverse()) {
    if (!m || !m.author || m.author.bot || String(m.content || '').trim().length < MIN_LETRAS) continue;
    const autor = String(m.author.id);
    const vs = votos[m.id];
    const n = Array.isArray(vs) ? vs.filter((u) => String(u) !== autor).length
      : Math.max(0, Number(((m.reactions || []).find((r) => r.emoji && r.emoji.name === FUEGO) || {}).count) || 0);
    const ya = por.get(autor);
    if (!ya || n > ya.n) por.set(autor, { autor, msg: String(m.id), n, t: ya ? ya.t : String(m.id) });
  }
  return [...por.values()].sort((a, b) => b.n - a.n || (BigInt(a.t) < BigInt(b.t) ? -1 : 1));
}

// ── 🔁 el objeto ──────────────────────────────────────────────────────────────────────────────────────────────────────
const vacio = () => ({ on: false, canal: CANAL, actual: null, ult: null });
export const estadoDe = (o) => Object.assign(vacio(), o.leer(ESTADO) || {});
const pedirDc = (o, ruta, metodo = 'GET', cuerpo) => fetch('https://discord.com/api/v10' + ruta, { method: metodo,
  headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' },
  body: cuerpo ? JSON.stringify(cuerpo) : undefined });
/** Las 11:00 AM ET del día siguiente a `dia` (unix s), para «cierra en…». Pura. */
export function cierreDe(t) {
  for (let h = 1; h <= 36; h++) {
    const x = t + h * 3600000, e = enET(x);
    if (e.dia !== enET(t).dia && e.hora === CIERRA) return Math.floor((x - (new Date(x).getUTCMinutes() * 60000)) / 1000);
  }
  return 0;
}

/** Publica la de hoy y le abre su hilo. Anota todo en `st.actual` */
async function abrir(o, st, ahora, img) {
  const x = deHoy(ahora);
  const cierra = cierreDe(ahora);
  const r = await pedirDc(o, `/channels/${st.canal}/messages`, 'POST', dinamicaMsg(x, '', cierra, img, true));
  const j = r && r.ok ? await r.json().catch(() => ({})) : {};
  if (!j.id) return { ok: false, error: 'publicar ' + (r ? r.status : 'red') };
  // 💬 sin hilo: las rimas son los mensajes del canal que vienen después de éste (ver `rimasDelCanal()`)
  st.actual = { dia: x.dia, k: x.k, msg: String(j.id), hilo: '', t: ahora, cerrada: false };
  return { ok: true, abierta: x.dia };
}

/** 💬 Los mensajes del canal que vinieron DESPUÉS de la dinámica (`desde`), hasta `PAGINAS` páginas de 100: ahí están las
 *  rimas desde que no hay hilo. Los de los bots y los cortos los descarta `contar()` */
export const PAGINAS = 5;
async function rimasDelCanal(o, canal, desde) {
  const todos = [];
  let tras = String(desde);
  for (let i = 0; i < PAGINAS; i++) {
    const r = await pedirDc(o, `/channels/${canal}/messages?after=${tras}&limit=100`);
    const ms = r && r.ok ? await r.json().catch(() => []) : [];
    if (!Array.isArray(ms) || !ms.length) break;
    todos.push(...ms);
    // Discord los da del más nuevo al más viejo: el siguiente pedido sigue desde el más nuevo
    tras = ms.reduce((m, x) => (BigInt(x.id) > BigInt(m) ? x.id : m), tras);
    if (ms.length < 100) break;
  }
  // `contar()` los quiere del más nuevo al más viejo, como vienen de un hilo
  return todos.sort((x, y) => (BigInt(y.id) > BigInt(x.id) ? 1 : -1));
}

/** Cuenta, publica quién ganó, le paga y cierra el hilo (si tenía) */
async function cerrar(o, st, ahora) {
  const a = st.actual;
  const x = deHoy(a.t);
  let podio = [];
  // las de antes del 14/12 tenían hilo; las nuevas viven en el canal, después del mensaje de la dinámica
  const donde = a.hilo || (SNOW.test(String(a.msg || '')) ? st.canal : '');
  if (donde) {
    const ms = a.hilo ? await (async () => { const r = await pedirDc(o, `/channels/${a.hilo}/messages?limit=100`);
      return r && r.ok ? await r.json().catch(() => []) : []; })() : await rimasDelCanal(o, st.canal, a.msg);
    const pre = contar(ms);
    const votos = {};
    for (const p of pre.slice(0, MIRAR)) {
      const rv = await pedirDc(o, `/channels/${donde}/messages/${p.msg}/reactions/${encodeURIComponent(FUEGO)}?limit=100`);
      const us = rv && rv.ok ? await rv.json().catch(() => []) : null;
      if (Array.isArray(us)) votos[p.msg] = us.filter((u) => !u.bot).map((u) => String(u.id));
    }
    // las que se miraron de cerca cuentan sin los 🔥 propios ni de bots; el resto, con el número que trae el mensaje
    podio = contar(ms, votos);
  }
  const g = podio[0];
  // ✍️ los puntos de la tabla de la pluma: 🥇 5 · 🥈 3 · 🥉 2 y 1 por participar, y la tabla al día
  try { ESC.sumar(o, ESC.puntosDinamica(podio), ahora); await ESC.editarTabla(o); } catch (e) { /* el resto igual */ }
  let pago = '';
  if (g && g.n > 0) {
    try { o.dropDar(g.autor, 'dinamica:' + a.dia, 0, ahora); pago = 'drop'; } catch (e) { pago = 'fallo'; }
  }
  await pedirDc(o, `/channels/${st.canal}/messages`, 'POST', resultadoMsg(x, g && g.n > 0 ? podio : [], a.hilo, a.msg));
  if (a.hilo) await pedirDc(o, `/channels/${a.hilo}`, 'PATCH', { locked: true, archived: true });
  // sólo números e ids: ni una rima en el estado
  st.ult = { dia: a.dia, k: a.k, rimas: podio.length, ganador: g && g.n > 0 ? g.autor : '', fuegos: g ? g.n : 0, pago };
  a.cerrada = true;
  return { ok: true, cerrada: a.dia, rimas: podio.length, pago };
}

/** 🔁 La vuelta (cada 5 minutos). Apagada, nada. Cierra la de ayer a las 11 AM ET; abre la de hoy a las 12 PM ET */
export async function vuelta(o, ahora = Date.now(), img = IMG, forzar = false) {
  const st = estadoDe(o);
  if (!st.on) return { ok: true, apagada: true };
  if (!o.env || !o.env.DISCORD_TOKEN || !SNOW.test(st.canal)) return { ok: false, error: 'sin token o sin canal' };
  const e = enET(ahora);
  const out = { ok: true };
  if (st.actual && !st.actual.cerrada && st.actual.dia !== e.dia && (e.hora >= CIERRA || forzar)) {
    out.cierre = await cerrar(o, st, ahora);
    o.guardar(ESTADO, st);
  }
  if ((!st.actual || st.actual.dia !== e.dia) && (e.hora >= ABRE || forzar) && (!st.actual || st.actual.cerrada)
      && (e.dia >= ABRIR.desde || forzar)) {
    out.abre = await abrir(o, st, ahora, img);
    o.guardar(ESTADO, st);
  }
  return out;
}

/**
 * `/avisos/dinamica-dc` (con la clave del ciclo: `python bot/dinamicas_discord.py`). `accion`: estado · vista (la de hoy
 * sin publicar) · prender · apagar · ahora (abre la de hoy ya, aunque no sean las 12, o cierra la de ayer).
 */
export async function ruta(o, d, ahora = Date.now(), img = IMG) {
  const st = estadoDe(o);
  const a = String((d && d.accion) || 'estado');
  const resumen = () => ({ ok: true, on: st.on, canal: st.canal, actual: st.actual, ult: st.ult });
  if (a === 'estado') return resumen();
  if (a === 'vista') {
    const x = deHoy(ahora);
    const m = dinamicaMsg(x, '1'.repeat(19), cierreDe(ahora), img);
    return { ok: true, hoy: x, m, medida: V.medir(m), semana: DIAS.map((_, i) => {
      const t = ahora + ((i - enET(ahora).semana + 7) % 7) * 86400000;
      const y = deHoy(t);
      return { dia: y.dia, t: y.t, consigna: y.consigna };
    }) };
  }
  if (a === 'apagar') { st.on = false; o.guardar(ESTADO, st); return resumen(); }
  if (a === 'prender' || a === 'ahora') {
    if (a === 'prender') { st.on = true; o.guardar(ESTADO, st); }
    if (!st.on) return { ok: false, error: 'apagada: primero --prender', estado: 409 };
    const r = await vuelta(o, ahora, img, a === 'ahora');
    return Object.assign(resumen(), estadoDe(o), { vuelta: r });
  }
  return { ok: false, error: 'accion', estado: 400 };
}
