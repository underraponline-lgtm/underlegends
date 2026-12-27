// 🎫 LOS TICKETS DE SOPORTE DE DRA, DEL BOT NUESTRO (29/11/2026). Dlx, con el sistema de YAGPDB de referencia («algo así»):
// un panel con un menú de tipos, un formulario, un hilo privado por ticket, un registro para el staff con «Atender» y
// «Eliminar», y en el hilo «Cerrar», «Transcripción» y «Reabrir».
//
// LO DECIDIDO, Y POR QUÉ ASÍ:
//   · EL PANEL (🎟️˚┊ticket-soporte): la franja, el texto y un menú con SEIS tipos (los cuatro de antes, más «La página o el
//     bot» y «Apelar una sanción», que el foro de reportes ya tenía como hilo). `panelMsg()`.
//   · EL FORMULARIO DE CADA TIPO pregunta lo que el staff necesita para no tener que preguntarlo de nuevo: a quién reportas
//     (se elige del servidor, no se escribe), qué pasó, las pruebas, qué evento… `modalMsg()`.
//   · UN HILO PRIVADO POR TICKET (tipo 12, sin invitar) en el canal del panel, con la persona adentro. El staff entra con
//     «✋ Atender» desde el registro (hilo TICKETS de reportes), que dice quién lo atiende.
//   · A LO SUMO UNO ABIERTO POR TIPO Y DOS EN TOTAL por persona: el segundo del mismo tipo lleva al que ya está.
//   · CERRAR guarda la transcripción en TRANSCRIPCIONES (un .txt, con las horas en hora del este), archiva y bloquea el
//     hilo, y le pide a la persona que califique la atención (⭐ 1 a 5, en el registro). «🔓 Reabrir» lo vuelve a abrir.
//   · LA TRANSCRIPCIÓN, A QUIEN LA PIDE, COMO ARCHIVO EFÍMERO: nunca por DM (bot/buzon.js: el bot no manda DMs).
//   · ELIMINAR es del staff, con confirmación, y guarda la transcripción antes de borrar el hilo.
//   · 🤖 LAS DUDAS Y LO DE LA PÁGINA LAS MIRA PRIMERO ULAYA (27/12/2026), con «🙋 Llamar al equipo». Ver bot/tickets_ulaya.js
// La prueba: bot/tickets_prueba.mjs.
import * as V from './vista.js';
import * as DR from './dragon.js';
import * as TU from './tickets_ulaya.js';

export const GUILD_DRA = '841017460341604382';
export const CANAL = '1498326838576156904';              // 🎟️˚┊ticket-soporte
export const LOG = '1516391377787818114';                // reportes → TICKETS (el registro del staff)
export const TRANSCRIPCIONES = '1516391764523483206';    // reportes → TRANSCRIPCIONES
export const ROL_STAFF = '1222421810495098900';          // ⚙️ Staff de DRA
export const DLX = '739338101603696681';
export const ESTADO = 'tickets_dc';                      // `{panel: {canal, msg}}`
//: 💬 los canales que nombran los textos (Dlx, 29/11/2026: «asegúrate de que otros textos mencionen los canales también»)
export const CANAL_QUEJAS = '1501082427605516338';       // 〘🚨〙quejas, en 🏛️ SALÓN
export const CANAL_DUDAS = '1575818681055846420';        // 💡˚┊dudas
export const CANAL_GUIA = '1506094465691947038';         // •「🧭」tutorial-guia
export const MAX_ABIERTOS = 2;
//: 🛡️ CONTRA EL ABUSO (Dlx, 29/11/2026: «mete cooldown o algo para evitar abuso en general»): entre un ticket y otro de la
//: misma persona, cuántos por día, cuántos por hora entre todos (un raid llenaría el canal de hilos) y cada cuánto se
//: puede pedir la transcripción de un mismo ticket (lee el hilo entero y sube un archivo)
export const ENTRE_MS = 10 * 60 * 1000;
export const DIA_MAX = 4;
export const HORA_MAX_TODOS = 20;
export const TR_ENTRE_MS = 10 * 60 * 1000;
export const R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev';

//: los tipos: nombre, emoji, de qué se trata y las preguntas del formulario `[id, etiqueta, ejemplo, estilo, max, obligatoria]`
//: (`usuario`: un menú de personas del servidor, no un texto)
export const TIPOS = {
  rep: { n: 'Reportar a alguien', e: '🚨', d: 'Un usuario o alguien del staff, por su conducta', q: [
    ['contra', '¿A quién reportas?', 'Elígelo del servidor', 'usuario', 0, true],
    ['que', '¿Qué pasó?', 'Cuéntalo con el mayor detalle que puedas: dónde, cuándo, qué dijo o hizo', 2, 1000, true],
    ['pruebas', 'Pruebas (opcional)', 'Links a capturas o a los mensajes', 2, 400, false]] },
  col: { n: 'Colaboraciones y propuestas', e: '🤝', d: 'Propuestas, alianzas o colaborar con la Liga', q: [
    ['que', '¿Qué propones?', 'Tu idea o lo que quieres hacer con nosotros', 2, 1000, true],
    ['quien', '¿De dónde vienes? (opcional)', 'Tu servidor, marca o comunidad, con su link', 1, 200, false]] },
  duda: { n: 'Dudas e inquietudes', e: '❓', d: 'Preguntas sobre el servidor o la Liga', q: [
    ['que', '¿Cuál es tu duda?', 'Pregunta lo que quieras: lo vemos con calma', 2, 1000, true]] },
  // 📢 las quejas de eventos tienen su propio canal (〘🚨〙quejas, en 🏛️ SALÓN: «es más complejo»): el menú la deja y manda
  // ahí (`canal`); el formulario queda por si alguna vez vuelve
  ev: { n: 'Quejas de eventos', e: '📢', d: 'Un problema en un evento o una competencia', canal: CANAL_QUEJAS, q: [
    ['evento', '¿Qué evento?', 'Su nombre, el servidor y el día', 1, 150, true],
    ['que', '¿Qué pasó?', 'Qué salió mal: un resultado, un jurado, una llave…', 2, 1000, true],
    ['pruebas', 'Pruebas (opcional)', 'Links a capturas, al video o a los mensajes', 2, 400, false]] },
  web: { n: 'La página o el bot', e: '🤖', d: 'Algo que falla o se ve raro en la página o el bot', q: [
    ['que', '¿Qué falló o qué viste raro?', 'Qué hiciste, qué esperabas y qué pasó', 2, 1000, true],
    ['donde', '¿Dónde? (opcional)', 'El link de la página o el comando del bot', 1, 200, false]] },
  ape: { n: 'Apelar una sanción', e: '⚖️', d: 'Pedir que revisemos una sanción tuya', q: [
    ['sancion', '¿Qué sanción y cuándo?', 'Por ejemplo: un aislamiento el 20/11', 1, 150, true],
    ['que', '¿Por qué pides revisarla?', 'Tu versión de lo que pasó', 2, 1000, true]] },
};

const SNOW = /^\d{15,22}$/;
export const esId = (x) => SNOW.test(String(x || ''));
const esTipo = (k) => Object.prototype.hasOwnProperty.call(TIPOS, k);
/** Lo que escribió, para mostrarlo: sin menciones, sin @everyone ni markdown que rompa el mensaje, cortado. Pura. */
export const seguro = (s, n = 1000) => {
  let x = String(s == null ? '' : s).replace(/<(@[!&]?|#)\d{15,22}>/g, '').replace(/@(everyone|here)/gi, '@​$1')
    .replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (x.length > n) x = x.slice(0, n - 1).trimEnd() + '…';
  return x.replace(/([\\*_~|`>#])/g, '\\$1');
};
/** ¿Es del staff? El rol Staff, Dlx, o quien gestiona hilos, el servidor o administra. Pura. */
export function esStaff(i) {
  const m = (i && i.member) || {};
  const id = String((m.user && m.user.id) || '');
  let p = 0n;
  try { p = BigInt(m.permissions || '0'); } catch (e) { p = 0n; }
  return id === DLX || (m.roles || []).map(String).includes(ROL_STAFF) || !!(p & 0x8n) || !!(p & 0x20n) || !!(p & 0x400000000n);
}
/** La hora del este, para la transcripción: «29/11 2:50 PM». Pura. */
export const horaET = (ms) => new Intl.DateTimeFormat('es', { timeZone: 'America/New_York', day: '2-digit', month: '2-digit',
  hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(ms)).replace(',', '').replace(/\s?a\.\s?m\./i, ' AM').replace(/\s?p\.\s?m\./i, ' PM');

// ═══ 🖼️ EL PANEL ═══════════════════════════════════════════════════════════════════════════════════════════════════
export const MENU = 'tk:p';
//: 🐉 las filas del panel (22/12/2026): `[tipo, título, una línea, el botón, estilo]`. Cada una abre su formulario (`tk:p:<tipo>`)
export const FILAS = [
  ['rep', 'Un reporte', 'Alguien te molestó o se pasó de la raya, sea **usuario o staff**.', '🚨', 'Reportar', 4],
  ['duda', 'Una duda', 'Lo que no entiendas del **servidor** o de la **Liga**.', '💬', 'Preguntar', 3],
  ['ev', 'Un evento', 'Una **llave** o un **voto** que salió mal. Va en <#' + CANAL_QUEJAS + '>.', '📢', 'Ir a quejas', 2],
  ['web', 'Página o bot', 'Algo **falla** o se ve raro: dinos qué viste.', '🛠️', 'Avisar', 3],
  ['col', 'Colaborar', 'Trae tu **idea**, tu servidor o tu marca y lo hablamos.', '💡', 'Proponer', 3],
  ['ape', 'Una sanción', 'Cuéntanos **tu versión** y la revisamos.', '✋', 'Apelar', 3],
];
/** El panel, con el dragón: la portada, una fila por tipo con su botón y los topes al pie. Pura. */
export function panelMsg() {
  return DR.panel(DR.COL.soporte, [DR.im('p_soporte', 'Te damos una mano'),
    DR.titulo('soporte', '¿En qué te ayudamos?'), V.T('Toca lo tuyo y cuéntanos. Se abre un **hilo privado**: sólo lo ven tú y el staff.'),
    ...FILAS.map(([k, n, d, e, b, st]) => DR.fila(k, n, d, TIPOS[k].canal
      ? V.enlace(b, 'https://discord.com/channels/' + GUILD_DRA + '/' + TIPOS[k].canal, e) : DR.bot(e, b, MENU + ':' + k, st))),
    DR.im('c_soporte'),
    V.T('-# ¿Algo rápido? Pregunta en <#' + CANAL_DUDAS + '> o mira <#' + CANAL_GUIA + '>. Un ticket cada 10 minutos, hasta ' + DIA_MAX + ' por día.')]);
}

// ═══ 📝 EL FORMULARIO ══════════════════════════════════════════════════════════════════════════════════════════════
export const ID_MODAL = 'tk:m:';
/** El formulario de un tipo (tipo 9). Pura. */
export function modalMsg(tipo) {
  const t = TIPOS[tipo];
  return { type: 9, data: { custom_id: ID_MODAL + tipo, title: (t.e + ' ' + t.n).slice(0, 45), components: t.q.map(([id, et, ph, estilo, max, req]) => (
    estilo === 'usuario'
      ? { type: 18, label: et, description: ph, component: { type: 5, custom_id: id, min_values: req ? 1 : 0, max_values: 1, required: !!req } }
      : { type: 18, label: et, component: { type: 4, custom_id: id, style: estilo, required: !!req, min_length: req ? 3 : 0, max_length: max, placeholder: ph } })) } };
}
/** Lo que vino en el formulario `{id: valor}` (los menús de personas, su primer id). Pura. */
export function leerModal(i) {
  const out = {};
  const uno = (c) => {
    if (!c || !c.custom_id) return;
    out[c.custom_id] = Array.isArray(c.values) ? String(c.values[0] || '') : String(c.value == null ? '' : c.value);
  };
  for (const f of (i && i.data && i.data.components) || []) {
    if (f && f.component) uno(f.component);
    for (const c of (f && f.components) || []) uno(c);
  }
  return out;
}
/** ¿Está completo? `{ok, r, falta, contra}`. Pura. */
export function deModal(tipo, f) {
  const t = TIPOS[tipo];
  const r = {}, falta = [];
  for (const [id, , , estilo, max, req] of t.q) {
    const v = String((f || {})[id] || '').trim();
    if (estilo === 'usuario') { if (esId(v)) r[id] = v; else if (req) falta.push(id); continue; }
    r[id] = v.slice(0, max);
    if (req && !/[a-z0-9áéíóúñ].*[a-z0-9áéíóúñ]/i.test(v)) falta.push(id);
  }
  return { ok: !falta.length, r, falta, contra: r.contra || '' };
}

// ═══ 🧵 EL HILO Y EL REGISTRO ══════════════════════════════════════════════════════════════════════════════════════
/** Lo que contó, en renglones con su pregunta. Pura. */
function detalle(tipo, r) {
  return TIPOS[tipo].q.filter(([id]) => r[id]).map(([id, et, , estilo]) => '**' + et.replace(/ \(opcional\)$/, '') + '**\n'
    + (estilo === 'usuario' ? '<@' + r[id] + '>' : seguro(r[id]))).join('\n\n');
}
/** El nombre del hilo: «🎫・rep · Nube». Pura. */
export const nombreHilo = (tipo, nombre) => ('🎫・' + tipo + ' · ' + String(nombre || 'ticket').replace(/[^\p{L}\p{N} ._-]/gu, '').trim()).slice(0, 90);
/** El primer mensaje del hilo: la mención AFUERA (le suena a él), lo que contó y los botones. Pura. */
export function bienvenidaMsg(tk) {
  const t = TIPOS[tk.tipo];
  return { flags: V.V2, allowed_mentions: { users: [String(tk.quien)] }, components: [
    V.T('<@' + tk.quien + '>'),
    V.caja(V.COLOR.mag, [V.T('### ' + t.e + ' ' + t.n + '\nGracias por escribirnos. ' + (TU.SOLA.includes(tk.tipo)
      ? '**ULAYA** lo mira ahora mismo. Si no te sirve, con un botón viene una persona del equipo.'
      : 'Alguien del staff lo va a ver lo antes posible: te va a sonar cuando escriba aquí.')
      + ' Si quieres sumar algo (capturas, links), escríbelo en este hilo.'),
    V.sep(), V.T(detalle(tk.tipo, tk.r || {})),
    V.T('-# 🔒 **Cerrar** cuando esté resuelto · 📑 **Transcripción** te da todo el hilo en un archivo · Sé respetuoso: es un espacio para resolverlo.')]),
    V.fila(V.boton('Cerrar', 'tk:c:' + tk.hilo, 1, { emoji: { name: '🔒' } }), V.boton('Transcripción', 'tk:tr:' + tk.hilo, 2, { emoji: { name: '📑' } }),
      V.boton('Eliminar', 'tk:d:' + tk.hilo, 4, { emoji: { name: '⛔' } })),
  ] };
}
const ESTADOS = { a: ['🟡', 'Sin atender'], u: ['🤖', 'Le contestó ULAYA'], e: ['🙋', 'Espera a una persona'], t: ['🔵', 'Atendido'], c: ['🔒', 'Cerrado'], x: ['⛔', 'Eliminado'] };
/** La tarjeta del registro (hilo TICKETS de reportes): quién, qué, cómo va, quién lo atiende y la nota. Pura. */
export function registroMsg(tk) {
  const t = TIPOS[tk.tipo] || { n: tk.tipo, e: '🎫' };
  const est = tk.estado === 'a' && (tk.staff || []).length ? 't' : tk.estado === 'a' && tk.eq ? 'e' : tk.estado === 'a' && tk.ia ? 'u' : tk.estado;
  const [ic, txt] = ESTADOS[est] || ESTADOS.a;
  const staff = (tk.staff || []).map((s) => '<@' + s + '>').join(', ');
  const ls = ['### ' + t.e + ' ' + t.n, '👤 <@' + tk.quien + '>' + (tk.contra ? ' · reporta a <@' + tk.contra + '>' : '') + ' · <t:' + Math.floor(tk.t / 1000) + ':R>',
    ic + ' **' + txt + '**' + (staff ? ' · lo atiende ' + staff : '') + (tk.estado === 'c' && esId(tk.por) ? ' · lo cerró <@' + tk.por + '>' : '')
      + (tk.nota ? ' · ' + '⭐'.repeat(tk.nota) : '')];
  const abierto = tk.estado === 'a';
  return { flags: V.V2, allowed_mentions: { parse: [] }, components: [
    V.caja(tk.estado === 'x' ? V.COLOR.rojo : tk.estado === 'c' ? V.COLOR.verde : est === 't' ? V.COLOR.amar : V.COLOR.mag,
      [V.T(ls.join('\n')), V.sep(), V.T(detalle(tk.tipo, tk.r || {}))]),
  ].concat(tk.estado === 'x' ? [] : [V.fila(
    abierto ? V.boton('Atender', 'tk:at:' + tk.hilo, 3, { emoji: { name: '✋' } }) : null,
    V.enlace('Ir al ticket', 'https://discord.com/channels/' + GUILD_DRA + '/' + tk.hilo, '🔗'),
    V.boton('Eliminar', 'tk:d:' + tk.hilo, 4, { emoji: { name: '⛔' } }))]) };
}
/** El mensaje de cerrado, en el hilo: quién, la calificación (sólo la persona) y «Reabrir». Pura. */
export function cerradoMsg(tk, por) {
  const estrellas = [1, 2, 3, 4, 5].map((n) => V.boton(String(n), 'tk:n:' + tk.hilo + ':' + n, 2, { emoji: { name: '⭐' } }));
  // ⭐ LA MENCIÓN, AFUERA DE LA CAJA (Dlx, 26/12/2026: «cuando se cierra el ticket que lo mencione para que nos ponga una estrella»):
  // adentro no suena. Si lo cerró la misma persona, ya está mirando: se nombra y no se le suena
  const suena = esId(tk.quien) && String(tk.quien) !== String(por);
  return { flags: V.V2, allowed_mentions: suena ? { users: [String(tk.quien)] } : { parse: [] }, components: [
    V.T('⭐ <@' + tk.quien + '>, ¿nos pones una estrella?'),
    V.caja(V.COLOR.verde, [V.T('### 🔒 Ticket cerrado\nLo cerró <@' + por + '>. La transcripción quedó guardada.\n'
      + '**¿Cómo te atendimos?** Califícalo de 1 a 5: nos ayuda a mejorar.')]),
    V.fila(...estrellas),
    V.fila(V.boton('Reabrir', 'tk:o:' + tk.hilo, 3, { emoji: { name: '🔓' } })),
  ] };
}
/**
 * 📑 La transcripción de un hilo: `mensajes` como los da Discord (los más nuevos primero) → texto plano, con las horas en
 * hora del este, quién escribió, lo que dijo (o lo que decía el mensaje del bot) y los adjuntos. Pura.
 * `guardados` (Map: link → nombre con que quedó, o '' si no se pudo): el link de Discord muere con el hilo, así que la copia del
 * staff dice qué archivo es y no a dónde iba. Sin él, el link de siempre (a quien la pide con el ticket todavía abierto).
 */
export function transcripcion(tk, mensajes, ahora = Date.now(), guardados = null) {
  const t = TIPOS[tk.tipo] || { n: tk.tipo };
  const ls = ['Ticket de soporte de DRA · ' + t.n, 'Hilo ' + tk.hilo + ' · abierto por ' + (tk.nombre || tk.quien) + ' (' + tk.quien + ')',
    'Transcripción del ' + horaET(ahora) + ' (hora del este)', '═'.repeat(40), ''];
  for (const m of [...(mensajes || [])].reverse()) {
    const quien = (m.author && (m.author.global_name || m.author.username)) || '¿?';
    let txt = String(m.content || '');
    if (!txt && m.components && m.components.length) txt = V.textoV2({ components: m.components });
    const adj = (m.attachments || []).map((a) => (!guardados || !guardados.has(a.url) ? '[adjunto] ' + a.url
      : guardados.get(a.url) ? '[adjunto] ' + guardados.get(a.url) + ' (guardado con esta transcripción)'
        : '[adjunto] ' + (a.filename || 'archivo') + ' (no se pudo guardar)'));
    ls.push('[' + horaET(Date.parse(m.timestamp)) + '] ' + quien + ': ' + txt.replace(/\n/g, '\n    ') + (adj.length ? '\n    ' + adj.join('\n    ') : ''));
  }
  return ls.join('\n') + '\n';
}

// ═══ 🗄️ EN EL OBJETO ═══════════════════════════════════════════════════════════════════════════════════════════════
export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS tickets (hilo TEXT PRIMARY KEY, quien TEXT NOT NULL, tipo TEXT NOT NULL, r TEXT, contra TEXT, '
    + "nombre TEXT, t INTEGER NOT NULL, estado TEXT NOT NULL DEFAULT 'a', staff TEXT, log TEXT, por TEXT, nota INTEGER, tc INTEGER)");
  sql.exec('CREATE INDEX IF NOT EXISTS tickets_quien ON tickets (quien, estado)');
  // 🛡️ cuándo se pidió la última transcripción de cada ticket
  try { sql.exec('ALTER TABLE tickets ADD COLUMN trt INTEGER'); } catch (e) { /* ya estaba */ }
  // 🤖 cuántas veces le contestó ULAYA, y cuándo se llamó al equipo (27/12/2026)
  for (const c of ['ia', 'eq']) { try { sql.exec('ALTER TABLE tickets ADD COLUMN ' + c + ' INTEGER'); } catch (e) { /* ya estaba */ } }
}
const fila1 = (sql, q, ...a) => sql.exec(q, ...a).toArray()[0] || null;
function uno(o, hilo) {
  const x = fila1(o.sql, 'SELECT * FROM tickets WHERE hilo = ?', String(hilo || ''));
  if (!x) return null;
  let r = {}, staff = [];
  try { r = JSON.parse(x.r || '{}'); } catch (e) { r = {}; }
  try { staff = JSON.parse(x.staff || '[]'); } catch (e) { staff = []; }
  return Object.assign({}, x, { r, staff });
}
/**
 * `/ticket-puede`: `{quien, tipo, reabrir?}` → `{ok}`, o por qué no: `{ya: hilo}` (uno abierto de ese tipo), `{muchos: n}`,
 * y con 🛡️ los topes (no al reabrir uno suyo): `{espera: ms}` (10 min entre uno y otro), `{dia: n}` y `{lleno: true}`
 * (20 por hora entre todos).
 */
export function puede(o, d, ahora = Date.now()) {
  const quien = String(d.quien || '');
  const xs = o.sql.exec("SELECT hilo, tipo FROM tickets WHERE quien = ? AND estado = 'a'", quien).toArray();
  const ya = xs.find((x) => x.tipo === d.tipo);
  if (ya) return { ya: ya.hilo };
  if (xs.length >= MAX_ABIERTOS) return { muchos: xs.length, hilos: xs.map((x) => x.hilo) };
  if (d.reabrir) return { ok: true };
  const ult = fila1(o.sql, 'SELECT MAX(t) AS t FROM tickets WHERE quien = ?', quien);
  if (ult && ult.t && ahora - ult.t < ENTRE_MS) return { espera: ENTRE_MS - (ahora - ult.t) };
  const dia = fila1(o.sql, 'SELECT COUNT(*) AS n FROM tickets WHERE quien = ? AND t > ?', quien, ahora - 24 * 3600 * 1000);
  if (dia && dia.n >= DIA_MAX) return { dia: dia.n };
  const hora = fila1(o.sql, 'SELECT COUNT(*) AS n FROM tickets WHERE t > ?', ahora - 3600 * 1000);
  if (hora && hora.n >= HORA_MAX_TODOS) return { lleno: true };
  return { ok: true };
}
/** `/ticket-tr`: `{hilo}` → `{ok}` y anota la hora, o `{espera: ms}` si se pidió hace menos de 10 minutos */
export function pedirTr(o, d, ahora = Date.now()) {
  const x = fila1(o.sql, 'SELECT trt FROM tickets WHERE hilo = ?', String(d.hilo || ''));
  if (!x) return { error: 'no está' };
  if (x.trt && ahora - x.trt < TR_ENTRE_MS) return { espera: TR_ENTRE_MS - (ahora - x.trt) };
  o.sql.exec('UPDATE tickets SET trt = ? WHERE hilo = ?', ahora, String(d.hilo));
  return { ok: true };
}
/** El «no» de `puede()` en palabras, o '' si puede. Pura. */
export function porQueNo(p) {
  if (!p || p.ok) return '';
  if (p.muchos) return 'Ya tienes ' + p.muchos + ' tickets abiertos: cierra uno para abrir otro.';
  if (p.espera) return '⏳ Acabas de abrir un ticket: espera ' + Math.ceil(p.espera / 60000) + ' min para abrir otro.';
  if (p.dia) return 'Ya abriste ' + p.dia + ' tickets hoy: vuelve mañana, o escribe en los que tienes.';
  if (p.lleno) return 'Hay muchos tickets en esta hora: prueba en un rato. Si es urgente, escribe en <#' + CANAL_DUDAS + '>.';
  return 'No pude revisarlo: prueba de nuevo en un minuto.';
}
/** `/ticket-nuevo`: `{hilo, quien, tipo, r, contra, nombre}` */
export function nuevo(o, d, ahora = Date.now()) {
  if (!esId(d.hilo) || !esId(d.quien) || !esTipo(d.tipo)) return { error: 'faltan datos' };
  o.sql.exec("INSERT OR REPLACE INTO tickets (hilo, quien, tipo, r, contra, nombre, t, estado, staff) VALUES (?, ?, ?, ?, ?, ?, ?, 'a', '[]')",
    String(d.hilo), String(d.quien), d.tipo, JSON.stringify(d.r || {}).slice(0, 4000), esId(d.contra) ? String(d.contra) : '',
    String(d.nombre || '').slice(0, 80), ahora);
  return { ok: true, tk: uno(o, d.hilo) };
}
/** `/ticket-log`: `{hilo, log}` dónde quedó su tarjeta del registro */
export function log(o, d) {
  o.sql.exec('UPDATE tickets SET log = ? WHERE hilo = ?', String(d.log || ''), String(d.hilo || ''));
  return { ok: true };
}
/** `/ticket-atender`: `{hilo, staff}` → `{ok, tk, ya}` */
export function atender(o, d) {
  const tk = uno(o, d.hilo);
  if (!tk) return { error: 'no está' };
  const ya = tk.staff.includes(String(d.staff));
  if (!ya) o.sql.exec('UPDATE tickets SET staff = ? WHERE hilo = ?', JSON.stringify(tk.staff.concat([String(d.staff)]).slice(-6)), tk.hilo);
  return { ok: true, ya, tk: uno(o, d.hilo) };
}
/** `/ticket-llamar`: `{hilo}` → `{ok, tk}`, o `{ya: true}` si ya hay alguien o se llamó hace menos de una hora */
export function llamar(o, d, ahora = Date.now()) {
  const tk = uno(o, d.hilo);
  if (!tk || tk.estado !== 'a') return { error: 'no está' };
  if (tk.staff.length || (tk.eq && ahora - tk.eq < TU.LLAMAR_ENTRE_MS)) return { ya: true, tk };
  o.sql.exec('UPDATE tickets SET eq = ? WHERE hilo = ?', ahora, tk.hilo);
  return { ok: true, tk: uno(o, tk.hilo) };
}
/** `/ticket-ia`: `{hilo, quien}` → `{ok, tk}` si a ULAYA le toca contestar (y lo cuenta), o `{no}` */
export function tocaIA(o, d) {
  const tk = uno(o, d.hilo);
  if (!tk || tk.estado !== 'a' || String(tk.quien) !== String(d.quien || '') || !TU.SOLA.includes(tk.tipo)) return { no: 'no es' };
  if (tk.staff.length || tk.eq) return { no: 'hay alguien' };
  if ((tk.ia || 0) >= TU.MAX_IA) return { no: 'tope', tk };
  o.sql.exec('UPDATE tickets SET ia = COALESCE(ia, 0) + 1 WHERE hilo = ?', tk.hilo);
  return { ok: true, tk: uno(o, tk.hilo) };
}
/** `/ticket-estado`: `{hilo, estado: 'a'|'c'|'x', por}` → `{ok, tk}` */
export function estado(o, d, ahora = Date.now()) {
  if (!['a', 'c', 'x'].includes(d.estado)) return { error: 'faltan datos' };
  const tk = uno(o, d.hilo);
  if (!tk) return { error: 'no está' };
  o.sql.exec('UPDATE tickets SET estado = ?, por = ?, tc = ? WHERE hilo = ?', d.estado, String(d.por || ''), d.estado === 'a' ? null : ahora, tk.hilo);
  return { ok: true, tk: uno(o, d.hilo) };
}
/** `/ticket-nota`: `{hilo, quien, n}` → sólo quien lo abrió, una vez cerrado */
export function calificar(o, d) {
  const tk = uno(o, d.hilo);
  const n = Number(d.n);
  if (!tk || String(tk.quien) !== String(d.quien || '')) return { error: 'no es tuyo' };
  if (!(n >= 1 && n <= 5)) return { error: 'faltan datos' };
  o.sql.exec('UPDATE tickets SET nota = ? WHERE hilo = ?', n, tk.hilo);
  return { ok: true, tk: uno(o, d.hilo) };
}
export function limpiar(o, ahora = Date.now()) {
  o.sql.exec("DELETE FROM tickets WHERE estado IN ('c', 'x') AND tc < ?", ahora - 180 * 24 * 3600 * 1000);
}
// ═══ 🔁 LA VUELTA DE CADA HORA (desde el objeto) ═════════════════════════════════════════════════════════════════════
// Dlx, 29/11/2026, a «cierre por inactividad y las calificaciones a la vista»: «haz todo».
//   · UN TICKET SIN MENSAJES EN `INACTIVO_MS` (3 días) SE CIERRA SOLO: con su transcripción, como si lo cerrara alguien, y
//     con «Reabrir» (si la persona vuelve, lo abre de nuevo). Se mira la hora del último mensaje del hilo (`last_message_id`).
//   · LOS LUNES, EL RESUMEN DE LA SEMANA en el registro del staff (TICKETS): cuántos por tipo, cuántos se cerraron, los que
//     siguen sin atender y el promedio de las calificaciones.
export const INACTIVO_MS = 3 * 24 * 3600 * 1000;
const EPOCA = 1420070400000n;
const fechaId = (id) => { try { return Number((BigInt(id) >> 22n) + EPOCA); } catch (e) { return 0; } };
const lunesET = (ms) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(new Date(ms)) === 'Mon';
const horaDe = (ms) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', hour12: false }).format(new Date(ms))) % 24;
const diaDe = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ms));
/** El cierre por inactividad, en el hilo: por qué y «Reabrir». Pura. */
export function cerradoSoloMsg(tk) {
  return { flags: V.V2, allowed_mentions: { parse: [] }, components: [
    V.caja(V.COLOR.verde, [V.T('### 🔒 Se cerró solo\nPasaron 3 días sin mensajes. La transcripción quedó guardada. '
      + 'Si todavía necesitas ayuda, toca **Reabrir** y seguimos acá.')]),
    V.fila(V.boton('Reabrir', 'tk:o:' + tk.hilo, 3, { emoji: { name: '🔓' } })),
  ] };
}
/** El resumen de los lunes para el staff. `xs`: los tickets de la semana; `sinAtender`: los abiertos sin nadie. Pura. */
export function semanaMsg(xs, sinAtender) {
  const porTipo = {};
  for (const x of xs) porTipo[x.tipo] = (porTipo[x.tipo] || 0) + 1;
  const notas = xs.map((x) => x.nota).filter((n) => n >= 1);
  const prom = notas.length ? (notas.reduce((a, n) => a + n, 0) / notas.length).toFixed(1).replace('.', ',') : '';
  const ls = ['### 🎫 Los tickets de la semana',
    xs.length ? Object.entries(porTipo).map(([k, n]) => ((TIPOS[k] || {}).e || '🎫') + ' ' + ((TIPOS[k] || {}).n || k) + ': **' + n + '**').join('\n') : 'Nadie abrió un ticket esta semana.',
    '', '🔒 Cerrados: **' + xs.filter((x) => x.estado === 'c').length + '** · 🟡 abiertos: **' + xs.filter((x) => x.estado === 'a').length + '**',
    '⭐ Calificación: ' + (prom ? '**' + prom + '** de 5 (' + notas.length + (notas.length === 1 ? ' voto)' : ' votos)') : 'nadie calificó todavía'),
    ...(xs.some((x) => x.ia) ? ['🤖 Los resolvió ULAYA sin llamar a nadie: **' + xs.filter((x) => x.estado === 'c' && x.ia && !x.eq && (!x.staff || x.staff === '[]')).length + '**'] : []),
    sinAtender.length ? '⚠️ **Sin atender hace más de un día:** ' + sinAtender.map((x) => '<#' + x.hilo + '>').join(' ') : '✅ Ninguno sin atender hace más de un día.'];
  return { flags: V.V2, allowed_mentions: { parse: [] }, components: [V.caja(V.COLOR.mag, [V.T(ls.join('\n'))])] };
}
/** Cada hora: los tickets inactivos se cierran solos; los lunes (desde las 12 PM ET), el resumen. */
export async function vuelta(o, ahora = Date.now()) {
  const env = o.env || {};
  if (!env.DISCORD_TOKEN) return { cerrados: 0 };
  let cerrados = 0;
  const abiertos = o.sql.exec("SELECT hilo FROM tickets WHERE estado = 'a' ORDER BY t LIMIT 30").toArray();
  for (const { hilo } of abiertos) {
    const c = await discord(env, 'GET', '/channels/' + hilo);
    if (!c) continue;
    const ult = Math.max(fechaId(c.last_message_id || hilo), fechaId(hilo));
    if (ahora - ult < INACTIVO_MS) continue;
    const r = estado(o, { hilo, estado: 'c', por: '' }, ahora);
    if (!r.ok) continue;
    await guardarTranscripcion(env, r.tk, '', 'cerrado solo por inactividad');
    await discord(env, 'POST', '/channels/' + hilo + '/messages', cerradoSoloMsg(r.tk));
    await editarLog(env, r.tk);
    await discord(env, 'PATCH', '/channels/' + hilo, { archived: true, locked: true });
    cerrados++;
  }
  let resumen = false;
  const est = o.leer(ESTADO) || {};
  if (lunesET(ahora) && horaDe(ahora) >= 12 && est.lunes !== diaDe(ahora)) {
    o.guardar(ESTADO, Object.assign({}, est, { lunes: diaDe(ahora) }));
    const xs = o.sql.exec('SELECT hilo, tipo, estado, nota, staff, t, ia, eq FROM tickets WHERE t > ?', ahora - 7 * 24 * 3600 * 1000).toArray();
    const sin = o.sql.exec("SELECT hilo, staff, t FROM tickets WHERE estado = 'a' AND t < ?", ahora - 24 * 3600 * 1000).toArray()
      .filter((x) => { try { return !JSON.parse(x.staff || '[]').length; } catch (e) { return true; } });
    resumen = !!(await discord(env, 'POST', '/channels/' + LOG + '/messages', semanaMsg(xs, sin)));
  }
  return { cerrados, resumen };
}
export function olvidar(o, quien) { o.sql.exec('DELETE FROM tickets WHERE quien = ?', String(quien)); }
export function mudar(o, viejo, nuevo_) { o.sql.exec('UPDATE tickets SET quien = ? WHERE quien = ?', String(nuevo_), String(viejo)); }
export function rutaObjeto(o, ruta, d, ahora = Date.now()) {
  if (ruta === '/ticket-puede') return puede(o, d, ahora);
  if (ruta === '/ticket-tr') return pedirTr(o, d, ahora);
  if (ruta === '/ticket-nuevo') return nuevo(o, d, ahora);
  if (ruta === '/ticket-log') return log(o, d);
  if (ruta === '/ticket-atender') return atender(o, d);
  if (ruta === '/ticket-llamar') return llamar(o, d, ahora);
  if (ruta === '/ticket-ia') return tocaIA(o, d);
  if (ruta === '/ticket-estado') return estado(o, d, ahora);
  if (ruta === '/ticket-nota') return calificar(o, d);
  if (ruta === '/ticket-ver') { const tk = uno(o, d.hilo); return tk ? { ok: true, tk } : { error: 'no está' }; }
  if (ruta === '/ticket-panel') {
    if (d.guardar) o.guardar(ESTADO, Object.assign({}, o.leer(ESTADO) || {}, d.guardar));
    return { ok: true, estado: o.leer(ESTADO) || {} };
  }
  return null;
}

// ═══ ⚡ EN EL WORKER ═══════════════════════════════════════════════════════════════════════════════════════════════
const API = 'https://discord.com/api/v10';
const alObjeto = (env, ruta, cuerpo) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}),
}).then((r) => r.json()).catch(() => ({ error: 'red' }));
const responder = (tipo, data) => new Response(JSON.stringify(data === undefined ? { type: tipo } : { type: tipo, data }),
  { headers: { 'content-type': 'application/json' } });
const luego = (ctx, p) => { if (ctx && ctx.waitUntil) ctx.waitUntil(p); else p.catch(() => {}); };
const idDe = (i) => String((i.member && i.member.user && i.member.user.id) || (i.user && i.user.id) || '');
const nombreDe = (i) => {
  const m = (i && i.member) || {}, u = m.user || (i && i.user) || {};
  return String(m.nick || u.global_name || u.username || '').slice(0, 80);
};
async function discord(env, metodo, ruta, cuerpo) {
  try {
    const r = await fetch(API + ruta, { method: metodo, headers: { 'content-type': 'application/json', Authorization: 'Bot ' + env.DISCORD_TOKEN },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
    if (r.status === 204) return {};
    return r.ok ? await r.json().catch(() => ({})) : null;
  } catch (e) { return null; }
}
// 🖼️ LOS ADJUNTOS SE GUARDAN CON LA TRANSCRIPCIÓN (Dlx, 26/12/2026: «no guarda las imágenes enviadas… el ticket se borró, y si le
// doy al link me lleva a nada»). El link de Discord es del mensaje: al borrar el hilo se muere. Se bajan antes de cerrar o eliminar y
// se suben al lado del .txt. Con topes, para no pasar los del Worker: lo que no entra queda dicho en el texto
export const ADJ_MAX = 18, ADJ_POR_MENSAJE = 9, ADJ_PESO = 9 * 1024 * 1024;
/** Qué adjuntos se guardan: los de la gente (no los del bot), del más viejo al más nuevo, con su nombre `01-foto.png`. Pura. */
export function adjuntosDe(mensajes) {
  const xs = [...(mensajes || [])].reverse().filter((m) => !(m.author && m.author.bot)).flatMap((m) => m.attachments || []);
  return xs.map((a, k) => ({ url: String(a.url || ''), tipo: String(a.content_type || 'application/octet-stream'), peso: Number(a.size) || 0,
    nombre: String(k + 1).padStart(2, '0') + '-' + (String(a.filename || 'archivo').replace(/[^\w.\-]+/g, '_').slice(-60) || 'archivo'),
    va: k < ADJ_MAX && (Number(a.size) || 0) <= ADJ_PESO }));
}
/** En cuántos mensajes van: hasta `ADJ_POR_MENSAJE` archivos y `ADJ_PESO` bytes en cada uno. Pura. */
export function enTandas(xs) {
  const out = [];
  let peso = 0;
  for (const x of xs) {
    const n = x.datos.byteLength;
    if (!out.length || out[out.length - 1].length >= ADJ_POR_MENSAJE || peso + n > ADJ_PESO) { out.push([]); peso = 0; }
    out[out.length - 1].push(x); peso += n;
  }
  return out;
}
async function bajarAdjuntos(ms) {
  const todos = adjuntosDe(ms), hechos = new Map(todos.map((a) => [a.url, '']));
  const bajados = await Promise.all(todos.filter((a) => a.va && a.url.startsWith('https://')).map(async (a) => {
    try {
      const r = await fetch(a.url, { signal: AbortSignal.timeout(15000) });
      return r.ok ? { ...a, datos: await r.arrayBuffer() } : null;
    } catch (e) { return null; }
  }));
  return { tandas: enTandas(bajados.filter(Boolean)), hechos };
}
async function conAdjuntos(url, payload, xs, bot) {
  const fd = new FormData();
  fd.append('payload_json', JSON.stringify(Object.assign({}, payload, { attachments: xs.map((x, id) => ({ id, filename: x.nombre })) })));
  xs.forEach((x, k) => fd.append('files[' + k + ']', new Blob([x.datos], { type: x.tipo }), x.nombre));
  try {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bot ' + bot }, body: fd });
    return r.ok;
  } catch (e) { return false; }
}
/** Un mensaje con un archivo (multipart): al canal (con el bot) o a un webhook de la interacción (sin token del bot) */
async function conArchivo(url, payload, nombre, texto, bot = '', metodo = 'POST') {
  const fd = new FormData();
  fd.append('payload_json', JSON.stringify(Object.assign({}, payload, { attachments: [{ id: 0, filename: nombre }] })));
  fd.append('files[0]', new Blob([texto], { type: 'text/plain; charset=utf-8' }), nombre);
  try {
    const r = await fetch(url, { method: metodo, headers: bot ? { Authorization: 'Bot ' + bot } : {}, body: fd });
    return r.ok ? await r.json().catch(() => ({})) : null;
  } catch (e) { return null; }
}
/** Los mensajes del hilo (hasta 500), los más nuevos primero */
async function mensajesDe(env, hilo) {
  const out = [];
  let antes = '';
  for (let k = 0; k < 5; k++) {
    const xs = await discord(env, 'GET', '/channels/' + hilo + '/messages?limit=100' + (antes ? '&before=' + antes : ''));
    if (!Array.isArray(xs) || !xs.length) break;
    out.push(...xs);
    antes = xs[xs.length - 1].id;
    if (xs.length < 100) break;
  }
  return out;
}
/** Guarda la transcripción en TRANSCRIPCIONES (un .txt). Devuelve el texto (o '' si no se pudo leer el hilo). */
async function guardarTranscripcion(env, tk, por, motivo) {
  const ms = await mensajesDe(env, tk.hilo);
  const t = TIPOS[tk.tipo] || { n: tk.tipo, e: '🎫' };
  // primero las imágenes: así el texto dice sólo lo que de verdad quedó guardado
  const { tandas, hechos } = await bajarAdjuntos(ms);
  for (const [k, xs] of tandas.entries()) {
    const entro = await conAdjuntos(API + '/channels/' + TRANSCRIPCIONES + '/messages', { allowed_mentions: { parse: [] },
      content: '🖼️ Lo que mandaron en el ticket de <@' + tk.quien + '>' + (tandas.length > 1 ? ' (' + (k + 1) + ' de ' + tandas.length + ')' : '')
        + '. La transcripción va abajo.' }, xs, env.DISCORD_TOKEN);
    if (entro) for (const x of xs) hechos.set(x.url, x.nombre);
  }
  const txt = transcripcion(tk, ms, Date.now(), hechos);
  await conArchivo(API + '/channels/' + TRANSCRIPCIONES + '/messages', { allowed_mentions: { parse: [] },
    content: '📑 ' + t.e + ' **' + t.n + '** de <@' + tk.quien + '> · ' + motivo + (esId(por) ? ' por <@' + por + '>' : '') + ' · ' + ms.length + ' mensajes' },
  'ticket-' + tk.tipo + '-' + tk.hilo + '.txt', txt, env.DISCORD_TOKEN);
  return transcripcion(tk, ms);   // la de quien la pide, con sus links: su hilo sigue ahí
}
const editarLog = (env, tk) => (esId(tk.log) ? discord(env, 'PATCH', '/channels/' + LOG + '/messages/' + tk.log, registroMsg(tk)) : Promise.resolve(null));

/** 🙋 Llama al equipo una sola vez: le suena al Staff en su registro y la tarjeta lo dice. `true` si llamó recién */
async function llamarEquipo(env, hilo) {
  const r = await alObjeto(env, 'ticket-llamar', { hilo });
  if (!r || !r.ok) return false;
  await discord(env, 'POST', '/channels/' + LOG + '/messages', TU.avisoStaffMsg(r.tk, ROL_STAFF, GUILD_DRA));
  await editarLog(env, r.tk);
  return true;
}
/** 🤖 ULAYA mira el ticket: contesta con su botón, o llama al equipo si no sabe. Si no es de los suyos, nada */
export async function mirarUlaya(env, hilo, quien, texto) {
  const t = await alObjeto(env, 'ticket-ia', { hilo, quien });
  if (!t || !t.ok) {
    if (t && t.no === 'tope' && await llamarEquipo(env, hilo)) await discord(env, 'POST', '/channels/' + hilo + '/messages', TU.noSeMsg());
    return { no: (t && t.no) || 'red' };
  }
  await discord(env, 'POST', '/channels/' + hilo + '/typing');
  let r = null;
  try {
    r = await TU.contestar(env, texto, await TU.caso(env, quien), (q) => alObjeto(env, 'recibidor-ctx', { q, fijo: '' }));
  } catch (e) { r = null; }
  if (r) {
    await discord(env, 'POST', '/channels/' + hilo + '/messages', TU.respuestaMsg(hilo, r));
    await editarLog(env, t.tk);
    return { ok: true, de: r.de };
  }
  await llamarEquipo(env, hilo);
  await discord(env, 'POST', '/channels/' + hilo + '/messages', TU.noSeMsg());
  return { ok: true, de: 'equipo' };
}

/** Los botones y el menú: `tk:p` (tipo), `tk:at|av|eq|c|o|tr|d|dx|n:<hilo>[:<n>]` */
export async function componente(i, env, ctx) {
  const cid = String((i.data && i.data.custom_id) || '');
  const [, que, hilo, n] = cid.split(':');
  const yo = idDe(i);
  if (String(i.guild_id) !== GUILD_DRA) return responder(4, V.avisoMsg('Los tickets son de DRA.'));
  // el botón de cada fila (`tk:p:rep`), o el menú de antes si alguien todavía lo tiene abierto
  if (que === 'p') {
    const tipo = String(hilo || ((i.data && i.data.values) || [])[0] || '');
    if (!esTipo(tipo)) return responder(4, V.avisoMsg('Elige de qué se trata en el panel.'));
    // 📢 las quejas de eventos: a su canal, sin ticket
    if (TIPOS[tipo].canal) {
      return responder(4, V.avisoMsg(TIPOS[tipo].e + ' Las **' + TIPOS[tipo].n.toLowerCase() + '** tienen su propio canal: <#' + TIPOS[tipo].canal
        + '>, en la categoría del Salón. Ahí las ve el staff de los eventos, con lo que hace falta para revisarlas.',
      [V.enlace('Ir al canal de quejas', 'https://discord.com/channels/' + GUILD_DRA + '/' + TIPOS[tipo].canal, '🚨')]));
    }
    const p = await alObjeto(env, 'ticket-puede', { quien: yo, tipo });
    if (p && p.ya) return responder(4, V.avisoMsg('Ya tienes un ticket abierto de eso: escribe ahí.', [V.enlace('Ir a mi ticket', 'https://discord.com/channels/' + GUILD_DRA + '/' + p.ya, '🔗')]));
    if (p && !p.ok) return responder(4, V.avisoMsg(porQueNo(p)));
    return responder(9, modalMsg(tipo).data);
  }
  if (!esId(hilo)) return responder(4, V.avisoMsg('Ese botón ya no está.'));
  const v = await alObjeto(env, 'ticket-ver', { hilo });
  const tk = v && v.tk;
  if (!tk) return responder(4, V.avisoMsg('No encontré ese ticket.'));
  const dueno = String(tk.quien) === yo, staff = esStaff(i);
  // 🙋 «Llamar al equipo»: quien lo abrió. Si ya hay alguien o se llamó hace poco, se dice y no suena de nuevo
  if (que === 'eq') {
    if (!dueno && !staff) return responder(4, V.avisoMsg('Sólo quien abrió el ticket llama al equipo.'));
    if (tk.estado !== 'a') return responder(4, V.avisoMsg('Este ticket está cerrado: tócale **Reabrir** y seguimos.'));
    if (tk.staff.length || (tk.eq && Date.now() - tk.eq < TU.LLAMAR_ENTRE_MS)) {
      return responder(4, V.avisoMsg(tk.staff.length ? '✋ Ya te atiende una persona del equipo: escríbele aquí mismo.' : '🙋 Ya los llamé. Te va a sonar cuando alguien escriba aquí.'));
    }
    luego(ctx, llamarEquipo(env, hilo));
    return responder(4, TU.llamadoMsg());
  }
  // `av`: el mismo «Atender», desde el aviso que le suena al staff (se edita ese mensaje, no la tarjeta del registro)
  if (que === 'at' || que === 'av') {
    if (!staff) return responder(4, V.avisoMsg('Sólo el staff atiende tickets.'));
    const r = await alObjeto(env, 'ticket-atender', { hilo, staff: yo });
    luego(ctx, (async () => {
      await discord(env, 'PUT', '/channels/' + hilo + '/thread-members/' + yo);
      if (!r.ya) await discord(env, 'POST', '/channels/' + hilo + '/messages', { flags: V.V2, allowed_mentions: { users: [String(tk.quien)] },
        components: [V.T('✋ <@' + yo + '> atiende tu ticket, <@' + tk.quien + '>.')] });
      if (que === 'av') await editarLog(env, r.tk);
    })());
    if (que === 'av') {
      return responder(7, { flags: V.V2, allowed_mentions: { parse: [] }, components: [
        V.T('✋ <@' + yo + '> atiende a <@' + tk.quien + '> en <#' + hilo + '>.')] });
    }
    return responder(7, registroMsg(r.tk));
  }
  if (que === 'c') {
    if (!dueno && !staff) return responder(4, V.avisoMsg('Sólo quien lo abrió o el staff lo cierra.'));
    if (tk.estado !== 'a') return responder(4, V.avisoMsg('Ya está cerrado.'));
    const r = await alObjeto(env, 'ticket-estado', { hilo, estado: 'c', por: yo });
    luego(ctx, (async () => {
      await guardarTranscripcion(env, r.tk, yo, 'cerrado');
      await discord(env, 'POST', '/channels/' + hilo + '/messages', cerradoMsg(r.tk, yo));
      await editarLog(env, r.tk);
      await discord(env, 'PATCH', '/channels/' + hilo, { archived: true, locked: true });
    })());
    return responder(4, V.avisoMsg('🔒 Lo cerramos: la transcripción quedó guardada.'));
  }
  if (que === 'o') {
    if (!dueno && !staff) return responder(4, V.avisoMsg('Sólo quien lo abrió o el staff lo reabre.'));
    if (tk.estado !== 'c') return responder(4, V.avisoMsg(tk.estado === 'a' ? 'Ya está abierto.' : 'Ese ticket ya no está.'));
    const p = dueno ? await alObjeto(env, 'ticket-puede', { quien: yo, tipo: '-', reabrir: true }) : { ok: true };
    if (p && p.muchos) return responder(4, V.avisoMsg('Ya tienes ' + p.muchos + ' tickets abiertos: cierra uno para reabrir éste.'));
    await discord(env, 'PATCH', '/channels/' + hilo, { archived: false, locked: false });
    const r = await alObjeto(env, 'ticket-estado', { hilo, estado: 'a', por: yo });
    luego(ctx, (async () => {
      await discord(env, 'POST', '/channels/' + hilo + '/messages', { flags: V.V2, allowed_mentions: { parse: [] },
        components: [V.T('🔓 <@' + yo + '> reabrió el ticket.')] });
      await editarLog(env, r.tk);
    })());
    return responder(4, V.avisoMsg('🔓 Reabierto.'));
  }
  if (que === 'n') {
    if (!dueno) return responder(4, V.avisoMsg('Sólo quien abrió el ticket lo califica.'));
    const r = await alObjeto(env, 'ticket-nota', { hilo, quien: yo, n: Number(n) });
    if (!r || r.error) return responder(4, V.avisoMsg('No pude guardarlo.'));
    luego(ctx, editarLog(env, r.tk));
    return responder(4, V.avisoMsg('¡Gracias! ' + '⭐'.repeat(Number(n)) + ' Lo tomamos en cuenta.'));
  }
  if (que === 'tr') {
    if (!dueno && !staff) return responder(4, V.avisoMsg('Sólo quien lo abrió o el staff piden la transcripción.'));
    const pt = await alObjeto(env, 'ticket-tr', { hilo });
    if (pt && pt.espera) return responder(4, V.avisoMsg('⏳ La transcripción de este ticket se pidió hace poco: prueba en ' + Math.ceil(pt.espera / 60000) + ' min.'));
    // tarda: «pensando…» sólo para él, y el archivo llega como respuesta (efímera, NUNCA por DM)
    luego(ctx, (async () => {
      const txt = await guardarTranscripcion(env, tk, yo, 'pedida');
      // el «pensando…» se reemplaza por el archivo (PATCH del original: un mensaje y no dos)
      await conArchivo(API + '/webhooks/' + i.application_id + '/' + i.token + '/messages/@original', { content: '📑 La transcripción de tu ticket. También quedó guardada para el staff.' },
        'ticket-' + tk.tipo + '.txt', txt, '', 'PATCH');
    })());
    return responder(5, { flags: V.EFIMERO });
  }
  if (que === 'd') {
    if (!staff) return responder(4, V.avisoMsg('Sólo el staff elimina tickets.'));
    return responder(4, V.avisoMsg('⛔ ¿Eliminar este ticket? Se guarda la transcripción y se borra el hilo. No se puede deshacer.',
      [V.boton('Sí, eliminarlo', 'tk:dx:' + hilo, 4, { emoji: { name: '⛔' } })]));
  }
  if (que === 'dx') {
    if (!staff) return responder(4, V.avisoMsg('Sólo el staff elimina tickets.'));
    const r = await alObjeto(env, 'ticket-estado', { hilo, estado: 'x', por: yo });
    luego(ctx, (async () => {
      await guardarTranscripcion(env, r.tk, yo, 'eliminado');
      await editarLog(env, r.tk);
      await discord(env, 'DELETE', '/channels/' + hilo);
    })());
    return responder(7, V.avisoMsg('⛔ Eliminado. La transcripción quedó en TRANSCRIPCIONES.'));
  }
  return responder(4, V.avisoMsg('Ese botón ya no está.'));
}

/** 📝 El formulario mandado (`tk:m:<tipo>`): el hilo, el registro y la respuesta con el link. */
export function enviarModal(i, env, ctx, ahora = Date.now()) {
  const tipo = String((i.data && i.data.custom_id) || '').slice(ID_MODAL.length);
  const yo = idDe(i);
  if (String(i.guild_id) !== GUILD_DRA || !esId(yo) || !esTipo(tipo)) return responder(4, V.avisoMsg('Los tickets son de DRA.'));
  const f = deModal(tipo, leerModal(i));
  if (!f.ok) return responder(4, V.avisoMsg('Te faltó completar el formulario. Vuelve a elegir el tipo en el menú.'));
  const editar = (data) => fetch(`${API}/webhooks/${i.application_id}/${i.token}/messages/@original`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => {});
  luego(ctx, (async () => {
    let data;
    const queda = {};
    try { data = await abrir(env, yo, nombreDe(i), tipo, f, ahora, queda); } catch (e) { data = null; }
    await editar(data || V.avisoMsg('No pude abrir tu ticket: prueba de nuevo en un minuto.'));
    // 🤖 y recién ahí ULAYA: quien lo abrió ya tiene su link, y no espera a la IA para verlo
    if (queda.hilo && TU.SOLA.includes(tipo)) await mirarUlaya(env, queda.hilo, yo, [f.r.que, f.r.donde].filter(Boolean).join('. '));
  })());
  return responder(4, V.momentoMsg(null, true, null, '⏳ Abriendo tu ticket…'));
}
/** Lo que hace el formulario: ¿puede? → el hilo privado con la persona → su fila → el registro del staff. */
export async function abrir(env, yo, nombre, tipo, f, ahora = Date.now(), queda = {}) {
  const p = await alObjeto(env, 'ticket-puede', { quien: yo, tipo });
  if (p && p.ya) return V.avisoMsg('Ya tienes un ticket abierto de eso: escribe ahí.', [V.enlace('Ir a mi ticket', 'https://discord.com/channels/' + GUILD_DRA + '/' + p.ya, '🔗')]);
  if (p && !p.ok) return V.avisoMsg(porQueNo(p));
  const h = await discord(env, 'POST', '/channels/' + CANAL + '/threads', { name: nombreHilo(tipo, nombre), type: 12, invitable: false, auto_archive_duration: 10080 });
  if (!h || !esId(h.id)) return null;
  await discord(env, 'PUT', '/channels/' + h.id + '/thread-members/' + yo);
  const n = await alObjeto(env, 'ticket-nuevo', { hilo: h.id, quien: yo, tipo, r: f.r, contra: f.contra, nombre });
  if (!n || !n.tk) return null;
  queda.hilo = h.id;
  await discord(env, 'POST', '/channels/' + h.id + '/messages', bienvenidaMsg(n.tk));
  const lg = await discord(env, 'POST', '/channels/' + LOG + '/messages', registroMsg(n.tk));
  if (lg && esId(lg.id)) await alObjeto(env, 'ticket-log', { hilo: h.id, log: lg.id });
  const t = TIPOS[tipo];
  return V.mensaje({ color: V.COLOR.verde, efimero: true, dentro: [V.T('### ' + t.e + ' ¡Ticket abierto!\nTu hilo privado está listo: <#' + h.id
    + '>. ' + (TU.SOLA.includes(tipo) ? 'ULAYA te contesta ahí en un momento.' : 'El staff lo va a ver ahí y te va a sonar cuando escriba.'))], filas: [[V.enlace('Ir a mi ticket', 'https://discord.com/channels/' + GUILD_DRA + '/' + h.id, '🔗')]] });
}

/** 🔁 `/tickets` (clave del ciclo: `bot/tickets.py`, y el grabador). `{accion: 'panel' | 'estado' | 'mensaje' | 'probar'}` */
export async function ruta(req, env) {
  let d = {};
  try { d = await req.json(); } catch (e) { d = {}; }
  const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json; charset=utf-8' } });
  // 💬 lo que quien abrió el ticket sigue escribiendo en su hilo (grabador/tickets_hilo.js): ULAYA otra vez, mientras no haya nadie
  if (d.accion === 'mensaje') {
    if (!esId(d.hilo) || !esId(d.quien) || TU.esCortesia(d.texto)) return json({ no: 'nada' });
    return json(await mirarUlaya(env, String(d.hilo), String(d.quien), String(d.texto || '').slice(0, 1000)));
  }
  // 🔎 qué contestaría, sin escribir en ningún lado
  if (d.accion === 'probar') {
    if (!esId(d.quien)) return json({ error: 'quién' }, 400);
    const c = await TU.caso(env, String(d.quien));
    return json({ caso: c, r: await TU.contestar(env, String(d.texto || ''), c, (q) => alObjeto(env, 'recibidor-ctx', { q, fijo: '' })) });
  }
  const est = ((await alObjeto(env, 'ticket-panel', {})) || {}).estado || {};
  if (d.accion === 'estado') return json({ ok: true, estado: est });
  if (d.accion === 'panel') {
    const cuerpo = panelMsg();
    let m = null;
    if (est.panel && esId(est.panel.msg)) m = await discord(env, 'PATCH', '/channels/' + CANAL + '/messages/' + est.panel.msg, cuerpo);
    if (!m) m = await discord(env, 'POST', '/channels/' + CANAL + '/messages', cuerpo);
    if (!m || !esId(m.id)) return json({ error: 'no pude publicar el panel' }, 502);
    await alObjeto(env, 'ticket-panel', { guardar: { panel: { canal: CANAL, msg: m.id } } });
    return json({ ok: true, msg: m.id, nuevo: !(est.panel && est.panel.msg === m.id) });
  }
  return json({ error: 'acción desconocida' }, 400);
}
