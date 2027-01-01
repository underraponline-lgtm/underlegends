// 🙋 ANOTARSE A UN EVENTO DESDE LA PÁGINA (27/12/2026). Dlx, 25/12: sí a que el bot ponga tu AKA y tu bandera en el canal de
// inscripciones y, cuando te toque, te llegue una notificación. Y el 26/12: si no estás en ese servidor, «Entra y queda anotado» con
// el mismo toque, «en todos» los socios (no sólo Tier 1).
//
// CÓMO ANDA. El bot escribe en el canal de inscripciones de ESE evento lo mismo que escribirías tú: «Konan 🇦🇷 @tu cuenta».
//   · 🔑 LA MENCIÓN ES LA IDENTIDAD, y viaja adentro del mensaje: quien arma la llave sabe a quién buscar, y los lectores (el vigía,
//     `bot/anuncios.py` y el check de las inscripciones) saben que el anotado eres tú y no el bot (`autorDe()`). No suena.
//   · Desde ahí es una inscripción como cualquiera: la lista, los suplentes, el aviso de 15 minutos antes y «¡Te toca!» ya andan.
//   · Bajarse borra ese mensaje. Sólo el del bot: la inscripción que escribiste tú la borras tú en Discord.
// CON QUÉ NOMBRE: el de la Lista, si estás. Si no, el que escribes la primera vez, con tu país; después se recuerda.
// ⚠️ APAGADO DE FÁBRICA (`ESTADO`): lo prende el ciclo con su clave el día que salga la página nueva. `no` son los servidores que no
//    lo quieren. DRA se anota en el mismo anuncio y no tiene canal aparte: contesta `sin_canal` y la página lleva al anuncio.
// 🔒 Quién eres lo dice la sesión, nunca el pedido. Nunca un DM.
import { silenciado } from './mods_accion.js';

export const ESTADO = 'anotarse_web';                      // `{on, no: [SV]}`
export const APP = '1550026808404217926';
export const DIA_MAX = 6;
//: hasta cuándo se puede después de la hora del evento: a esa hora todavía están armando la llave
export const TARDE_MS = 10 * 60000;
//: 🕐 y un anuncio que no dice la hora («inicia al llenarse»), hasta tres horas después de publicado: lo mismo que la página lo muestra
//: como próximo (`sinHora` de `hacerEstado()`, web/src/nueva/paginas/eventos_util.jsx). Antes contestaba «ese evento ya no está»
export const SIN_HORA_MS = 3 * 3600000;
const QUIEN = /^[0-9]{15,22}$/, EV = /^[0-9]{15,22}$/;
const DC = 'https://discord.com/api/v10', UA = 'DiscordBot (https://underlegends.pages.dev, 1)', DIA_MS = 86400000;
const todos = (o, q, ...p) => o.sql.exec(q, ...p).toArray();
const una = (o, q, ...p) => todos(o, q, ...p)[0] || null;
export const estadoDe = (o) => Object.assign({ on: false, no: [] }, o.leer(ESTADO) || {});

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS anot_web (ev TEXT NOT NULL, quien TEXT NOT NULL, sv TEXT NOT NULL, canal TEXT NOT NULL DEFAULT '', msg TEXT NOT NULL DEFAULT '', "
    + 'aka TEXT NOT NULL, cc TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (ev, quien)) WITHOUT ROWID');
  sql.exec('CREATE INDEX IF NOT EXISTS anot_web_q ON anot_web (quien, t)');
  // `veces`: cuántas te anotaste a ese evento · `baja`: cuándo te bajaste. La fila se queda, así anotarse y bajarse sin parar también se cuenta
  for (const c of ['veces INTEGER NOT NULL DEFAULT 1', 'baja INTEGER NOT NULL DEFAULT 0']) { try { sql.exec('ALTER TABLE anot_web ADD COLUMN ' + c); } catch (e) { /* ya estaba */ } }
}
export const TABLAS_QUIEN = ['anot_web'];
/** 🗑️ Los mensajes que puso el bot llevan su nombre y su cuenta: se borran de Discord ANTES que las filas (hasta 20, los últimos) */
export async function olvidar(o, quien) {
  const fs = todos(o, "SELECT canal, msg FROM anot_web WHERE quien = ? AND msg != '' ORDER BY t DESC LIMIT 20", String(quien));
  await Promise.all(fs.map((f) => pedirDc(o, '/channels/' + f.canal + '/messages/' + f.msg, 'DELETE').catch(() => null)));
  o.sql.exec('DELETE FROM anot_web WHERE quien = ?', String(quien));
}
export function limpiar(o, ahora = Date.now()) { o.sql.exec('DELETE FROM anot_web WHERE t < ?', ahora - 120 * DIA_MS); }

/** 🔑 De quién es una inscripción: de quien la escribió o, si la puso nuestro bot desde la página, de la cuenta que menciona. Otro bot, ''. */
export function autorDe(m) {
  const a = (m && m.author) || {};
  if (!a.bot) return String(a.id || '');
  if (String(a.id) !== APP) return '';
  const x = /<@(\d{15,22})>\s*$/.exec(String((m && m.content) || ''));
  return x ? x[1] : '';
}

/** `{aka, cc}` de una inscripción que puso el bot, tal cual: ahí el nombre no se adivina (uno con « y » no son dos). Si no es de ésas, null. Pura. */
export function leida(texto) {
  const m = /^(.{1,40}) ([\u{1F1E6}-\u{1F1FF}])([\u{1F1E6}-\u{1F1FF}]) <@\d{15,22}>\s*$/u.exec(String(texto || ''));
  return m ? { aka: m[1], cc: String.fromCharCode(m[2].codePointAt(0) - 0x1F1E6 + 97, m[3].codePointAt(0) - 0x1F1E6 + 97), b: true } : null;
}
/** De qué evento es un mensaje del bot, para el vigía. Si la fila quedó sin su mensaje (se cortó justo), se completa. */
export function eventoDe(o, m, canal) {
  const quien = autorDe(m);
  if (!quien || !(m.author && m.author.bot)) return '';
  const f = una(o, "SELECT ev, msg FROM anot_web WHERE quien = ? AND canal = ? AND baja = 0 AND msg IN (?, '') ORDER BY msg DESC, t DESC LIMIT 1", quien, String(canal), String(m.id));
  if (f && !f.msg) o.sql.exec('UPDATE anot_web SET msg = ? WHERE ev = ? AND quien = ?', String(m.id), f.ev, quien);
  return f ? f.ev : '';
}

export const bandera = (cc) => (/^[a-z]{2}$/.test(String(cc || '')) ? [...String(cc).toUpperCase()].map((l) => String.fromCodePoint(127397 + l.charCodeAt(0))).join('') : '');
export const textoDe = (aka, cc, quien) => aka + ' ' + bandera(cc) + ' <@' + quien + '>';

/** El nombre que escribe alguien que no está en la Lista: `{aka}` o `{error}`. Un nombre, no una frase, un link ni una mención. Pura. */
export function nombreLimpio(t) {
  const s = String(t || '').replace(/[\u{1F1E6}-\u{1F1FF}\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200B}-\u{200F}\u{202A}-\u{202E}\u{115F}\u{1160}\u{3164}\u{FFA0}\u{2800}\u{2060}-\u{206F}\u{00AD}]/gu, '').replace(/\s+/g, ' ').trim();
  // uno solo: «Ana y Bea» o «Ana - Bea» son dos lugares
  if (/[<>@#`*_~|\\/:+&,?¿]|https?|www\.|discord\.gg|\s(y|-)\s/i.test(s)) return { error: 'nombre' };
  const n = s.replace(/[^\p{L}\p{N}]/gu, '');
  return n.length < 2 || s.length > 24 || s.split(' ').length > 3 || /^(yo|suplente|primer[oa]?)$/i.test(n) ? { error: 'nombre' } : { aka: s };
}

/**
 * El canal donde se anota ese evento, o ''. La misma regla que «Inscríbete ya» (`invitacionPara()` de bot/avisos.js): el de la misma
 * categoría que el anuncio; si no, el primero del servidor. Nunca el del propio anuncio. `ops`: `[[canal, categoría, código]]`. Pura.
 *
 * 🔴 `vivos`: los canales de inscripciones que el vigía encuentra hoy (`canales.inscripciones`: `{id, sv, p}`). `ops` se llena a mano
 * (`bot/invitaciones.py`) y le faltaban siete servidores con canal propio, y guardaba uno borrado de FDS: en 15 de 33 eventos de dos
 * semanas el botón no anotaba a nadie (31/12/2026). Uno de `ops` que ya no está no se usa, y el que falta sale de `vivos`. Si hay
 * varios y `ops` no dice cuál, no se adivina: contesta '' y la página lleva al anuncio.
 */
export function canalDe(url, ops, lista, vivos) {
  const cid = (/\/channels\/\d+\/(\d+)/.exec(String(url || '')) || [])[1] || '';
  const p = String(((lista || []).find((x) => String(x.id) === cid) || {}).p || '');
  const xs = (ops || []).filter((x) => x && EV.test(String(x[0])) && String(x[0]) !== cid);
  const vs = (vivos || []).filter((x) => x && EV.test(String(x.id)) && String(x.id) !== cid);
  if (!vs.length) { const o = xs.find((x) => p && String(x[1]) === p) || xs[0]; return o ? String(o[0]) : ''; }
  const cerca = p ? vs.filter((x) => String(x.p || '') === p) : [], de = cerca.length ? cerca : vs;
  const o = xs.find((x) => de.some((v) => String(v.id) === String(x[0])));
  return o ? String(o[0]) : de.length === 1 ? String(de[0].id) : '';
}

/** Lo que dice un mensaje de las inscripciones: `true` cerradas, `false` abiertas, null si no habla de eso. Una pregunta no dice nada. Pura. */
export function diceCierre(texto) {
  const t = String(texto || '');
  if (/[?¿]/.test(t) || !/inscrip/i.test(t)) return null;
  return /cerrad|se cierran|cerramos/i.test(t) ? true : /abiert|se abren|abrimos/i.test(t) ? false : null;
}
/** ¿Están cerradas? Lo último que dijo ahí, después del anuncio, alguien que manda (`manda`: el que anunció y el staff). Pura. */
export function cerradas(filas, manda = () => true) {
  let c = false;
  for (const x of filas || []) { const d = diceCierre(x && x.texto); if (d !== null && manda(String(x.autor_id || ''))) c = d; }
  return c;
}
// administrar, gestionar el servidor, los roles, los mensajes, los canales o los eventos, y echar o silenciar
const MANDO = 0x8n | 0x20n | 0x10000000n | 0x2000n | 0x10n | 0x200000000n | 0x2n | 0x4n | 0x10000000000n;
/** Quiénes de `ids` son del staff de ese servidor: por sus permisos o por el nombre de su rol. Si Discord no contesta, cuentan: mejor no escribir en un canal cerrado. */
async function delStaff(o, g, ids) {
  const si = new Set();
  let roles = null;
  try { const r = await pedirDc(o, '/guilds/' + g + '/roles'); roles = r.ok ? await r.json() : null; } catch (e) { roles = null; }
  if (!Array.isArray(roles)) return new Set(ids);
  const mandan = new Set(roles.filter((r) => { let p = 0n; try { p = BigInt(r.permissions || '0'); } catch (e) { p = 0n; } return String(r.id) !== g && ((p & MANDO) || /organiz|staff|host|admin|moder|encargad/i.test(String(r.name || '').normalize('NFKD'))); }).map((r) => String(r.id)));
  await Promise.all(ids.slice(0, 5).map(async (id) => {
    let m = null, s = 0;
    try { const r = await pedirDc(o, '/guilds/' + g + '/members/' + id); s = r.status; m = r.ok ? await r.json() : null; } catch (e) { m = null; }
    if (m ? (m.roles || []).some((x) => mandan.has(String(x))) : s !== 404) si.add(id);
  }));
  return si;
}

const evento = (o, id) => {
  const r = EV.test(String(id || '')) ? una(o, 'SELECT id, estado, cuerpo FROM avisos WHERE id = ?', String(id)) : null;
  let c = null;
  try { c = r && Number(r.estado) !== 2 ? JSON.parse(r.cuerpo) : null; } catch (e) { c = null; }
  if (!c || c.tipo !== 'evento' || !c.sv || una(o, 'SELECT 1 AS x FROM cancelados WHERE id = ?', String(id))) return null;
  const ini = c.ini == null ? null : Number(c.ini), pub = Number(BigInt(String(id)) >> 22n) + 1420070400000;
  // `fin`: hasta cuándo se puede
  return { id: String(id), sv: String(c.sv), ini, fin: ini == null ? pub + SIN_HORA_MS : ini + TARDE_MS, url: String(c.url || ''), n: String(c.t || ''), g: (/\/channels\/(\d+)\//.exec(String(c.url || '')) || [])[1] || '' };
};
const pedirDc = (o, ruta, metodo = 'GET', cuerpo) => fetch(DC + ruta, { method: metodo, body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' } });

/** Lo que tienes puesto desde la página y el nombre que usaste la última vez. */
export function mias(o, quien, ahora = Date.now()) {
  const st = estadoDe(o), u = una(o, 'SELECT aka, cc FROM anot_web WHERE quien = ? ORDER BY t DESC LIMIT 1', quien);
  return { ok: true, on: st.on ? 1 : 0, ev: todos(o, "SELECT ev FROM anot_web WHERE quien = ? AND t > ? AND msg != '' AND baja = 0", quien, ahora - 3 * DIA_MS).map((x) => x.ev), aka: u ? u.aka : '', cc: u ? u.cc : '' };
}

/** 🙋 `{quien, ev, aka, cc, lista}`: `lista` es que el nombre viene de la Lista (lo dice el Worker). */
export async function anotar(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || ''), st = estadoDe(o);
  if (!st.on) return { error: 'apagado' };
  if (!QUIEN.test(quien)) return { error: 'faltan datos' };
  const e = evento(o, d.ev);
  if (!e) return { error: 'no_existe' };
  if (st.no.includes(e.sv)) return { error: 'sin_canal', url: e.url };
  if (ahora > e.fin) return { error: 'empezo', url: e.url };
  if (o.esBaja && o.esBaja(quien)) return { error: 'baja' };
  const callado = silenciado(o, quien, ahora);
  if (callado) return { error: 'silenciado', hasta: callado };
  const lim = d.lista ? { aka: String(d.aka || '').trim().slice(0, 32) } : nombreLimpio(d.aka), cc = String(d.cc || '').toLowerCase();
  if (lim.error || !lim.aka) return { error: 'nombre' };
  if (!bandera(cc)) return { error: 'pais' };
  const meta = JSON.parse((await o.env.KV.get('meta')) || '{}') || {};
  const C = o.leer('canales') || {}, canal = canalDe(e.url, (meta.inscribir || {})[e.sv], C.lista, (C.inscripciones || []).filter((x) => x && x.sv === e.sv));
  if (!canal || !e.g) return { error: 'sin_canal', url: e.url };
  const pub = Number(BigInt(e.id) >> 22n) + 1420070400000;
  const dichas = todos(o, "SELECT texto, autor_id FROM inscritos WHERE canal = ? AND pub >= ? AND texto LIKE '%nscrip%' ORDER BY pub", canal, pub).filter((x) => diceCierre(x.texto) !== null);
  if (dichas.some((x) => diceCierre(x.texto))) {
    // 🔒 sólo cierra (o reabre) quien anunció el evento o alguien del staff: lo que escriba cualquiera no vale
    const an = una(o, 'SELECT autor FROM anuncio_autor WHERE id = ?', e.id), otros = [...new Set(dichas.map((x) => String(x.autor_id)))].filter((x) => x && !(an && x === String(an.autor)));
    const mandan = otros.length ? await delStaff(o, e.g, otros) : new Set();
    if (an) mandan.add(String(an.autor));
    if (cerradas(dichas, (x) => mandan.has(x))) return { error: 'cerradas', url: e.url };
  }
  // ya estás: lo pusiste desde la página, o lo escribiste tú en Discord después de este anuncio
  const antes = una(o, 'SELECT msg, t, baja, veces FROM anot_web WHERE ev = ? AND quien = ?', e.id, quien);
  // (una fila sin mensaje de hace más de un minuto es un intento que se cortó: no cuenta)
  if (antes && !antes.baja && (antes.msg || ahora - antes.t < 60000)) return { ok: true, ya: 1, web: antes.msg ? 1 : 0, url: e.url };
  if (escrita(o, e, quien, lim.aka, pub, ahora)) return { ok: true, ya: 1, web: 0, url: e.url };
  if (Number(una(o, 'SELECT SUM(veces) AS n FROM anot_web WHERE quien = ? AND t > ?', quien, ahora - DIA_MS).n) >= DIA_MAX) return { error: 'tope' };
  // la fila va ANTES del mensaje: dos toques seguidos no ponen dos. Si Discord no lo deja, se saca
  o.sql.exec('INSERT INTO anot_web (ev, quien, sv, canal, aka, cc, t) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(ev, quien) DO UPDATE SET '
    + "canal = excluded.canal, aka = excluded.aka, cc = excluded.cc, t = excluded.t, msg = '', baja = 0, veces = veces + 1", e.id, quien, e.sv, canal, lim.aka, cc, ahora);
  // si no sale, no gasta uno de los del día
  const deshacer = () => (antes ? o.sql.exec("UPDATE anot_web SET baja = ?, veces = veces - 1 WHERE ev = ? AND quien = ? AND msg = ''", ahora, e.id, quien)
    : o.sql.exec("DELETE FROM anot_web WHERE ev = ? AND quien = ? AND msg = ''", e.id, quien));
  const tx = textoDe(lim.aka, cc, quien);
  let r = null, m = null;
  try {
    const dentro = await pedirDc(o, '/guilds/' + e.g + '/members/' + quien);
    const soy = dentro.ok ? await dentro.json() : null, mudo = soy ? Date.parse(soy.communication_disabled_until || '') : NaN;
    if (dentro.status === 404) r = { status: 0, por: 'afuera' };
    // 🔇 silenciado EN ESE servidor: allá no podría escribir, por acá tampoco
    else if (mudo > ahora) { deshacer(); return { error: 'silenciado', hasta: mudo, url: e.url }; }
    else r = await pedirDc(o, '/channels/' + canal + '/messages', 'POST', { content: tx, allowed_mentions: { parse: [] }, nonce: quien.slice(-10) + e.id.slice(-12) + ((antes ? antes.veces : 0) % 100), enforce_nonce: true });
    m = r.ok ? await r.json() : null;
  } catch (x) { r = null; }
  if (!m || !m.id) {
    deshacer();
    return { error: r && r.por ? r.por : r && r.status === 403 ? 'sin_permiso' : 'discord', url: e.url };
  }
  o.sql.exec('UPDATE anot_web SET msg = ? WHERE ev = ? AND quien = ?', String(m.id), e.id, quien);
  // y a la lista ya, sin esperar a que el vigía relea el canal
  try {
    // la hora, la de Discord y en segundos: con ésa la busca el vigía para saber si te bajaste
    const p = Date.parse(String(m.timestamp || '').slice(0, 19) + 'Z') || Math.floor(ahora / 1000) * 1000;
    o.sql.exec("INSERT OR REPLACE INTO inscritos (id, canal, nombre, sv, autor_id, autor, pub, ed, texto, ev) VALUES (?, ?, '', ?, ?, 'web', ?, ?, ?, ?)", String(m.id), canal, e.sv, quien, p, p, tx, e.id);
    if (o.rutaOlvidar) o.rutaOlvidar('insc:' + e.sv);
  } catch (x) { /* la próxima vuelta la lee del canal */ }
  return { ok: true, ev: e.id, n: e.n, ini: e.ini, url: e.url };
}

/** ¿Ya lo escribiste tú en Discord, para ESE evento? Hablar en el canal no es anotarse, y quien anotó a otros todavía puede anotarse. */
function escrita(o, e, quien, aka, pub, ahora) {
  if (!o.anotadosEn) return false;
  const l = o.anotadosEn({ id: e.id, sv: e.sv, ini: e.ini == null ? e.fin : e.ini, pub, ids: [e.id] }, ahora).filter((y) => y.autor === quien);
  const n = String(aka || '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return l.length === 1 || l.some((y) => y.n === n);
}

/** 🚪 Bajarse: borra el mensaje que puso el bot por ti. El que escribiste tú, no. */
export async function bajar(o, d) {
  const quien = String((d && d.quien) || ''), ev = String((d && d.ev) || '');
  const f = QUIEN.test(quien) ? una(o, "SELECT canal, msg, sv FROM anot_web WHERE ev = ? AND quien = ? AND msg != '' AND baja = 0", ev, quien) : null;
  if (!f) return { error: 'no_esta' };
  let r = null;
  try { r = await pedirDc(o, '/channels/' + f.canal + '/messages/' + f.msg, 'DELETE'); } catch (e) { r = null; }
  if (!r || !(r.ok || r.status === 404)) return { error: 'discord' };
  o.sql.exec("UPDATE anot_web SET baja = ?, msg = '' WHERE ev = ? AND quien = ?", Date.now(), ev, quien);
  try { o.sql.exec('DELETE FROM inscritos WHERE id = ?', f.msg); if (o.rutaOlvidar) o.rutaOlvidar('insc:' + f.sv); } catch (e) { /* vence sola */ }
  return { ok: true, ev };
}

/** 📊 En qué terminó un intento, para contarlo: «anotarse:quedó en la lista», «anotarse:no, sin_canal». De quién, nunca. Pura. */
export function cuenta(ruta, r) {
  if (ruta !== '/anotarse-anotar' || !r) return '';
  return 'anotarse:' + (r.error ? 'no, ' + String(r.error).replace(/_/g, ' ').slice(0, 30) : r.ya ? 'ya estaba' : 'quedó en la lista');
}
export async function rutaObjeto(o, ruta, d) {
  if (ruta === '/anotarse-anotar') return anotar(o, d);
  if (ruta === '/anotarse-bajar') return bajar(o, d);
  if (ruta === '/anotarse-ver') return mias(o, String(d.quien || ''));
  if (ruta === '/anotarse-guild') { const e = evento(o, d.ev); return { g: e && estadoDe(o).on && !estadoDe(o).no.includes(e.sv) ? e.g : '' }; }
  if (ruta === '/anotarse-ciclo') {
    const st = estadoDe(o);
    if (d.accion === 'prender' || d.accion === 'apagar') o.guardar(ESTADO, Object.assign(st, { on: d.accion === 'prender' }));
    if (d.accion === 'no') o.guardar(ESTADO, Object.assign(st, { no: (Array.isArray(d.no) ? d.no : []).map((x) => String(x).toUpperCase()).filter((x) => /^[A-Z0-9]{2,6}$/.test(x)).slice(0, 40) }));
    return Object.assign({ ok: true, puestas: Number(una(o, "SELECT COUNT(*) AS n FROM anot_web WHERE msg != ''").n) }, estadoDe(o));
  }
  return null;
}

// ═══ ⚡ EN EL WORKER ═══
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const alObjeto = (env, ruta, x) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, { method: 'POST',
  headers: { 'content-type': 'application/json' }, body: JSON.stringify(x || {}) }).then((r) => r.json()).catch(() => ({ error: 'red' }));

/**
 * 🤝 Sumar a alguien a un servidor con el permiso `guilds.join` que dio recién (el permiso no se guarda). `'ok' | 'ya' | 'lleno' |
 * 'no_deja' | 'sin_permiso' | 'permiso' | 'espera' | 'error'`: ver `cuentaUnirse()` de bot/worker.js, que usa ésta.
 */
export async function entrar(env, guild, quien, token, razon) {
  let r = null;
  try {
    r = await fetch(`${DC}/guilds/${guild}/members/${quien}`, { method: 'PUT', body: JSON.stringify({ access_token: token }),
      headers: { Authorization: 'Bot ' + env.DISCORD_TOKEN, 'X-Audit-Log-Reason': encodeURIComponent(razon), 'content-type': 'application/json' } });
  } catch (e) { r = null; }
  if (!r) return 'error';
  // 201: entró · 204: ya estaba
  if (r.status === 201 || r.status === 204) return r.status === 201 ? 'ok' : 'ya';
  let c = 0;
  try { c = Number((await r.json()).code) || 0; } catch (e) { c = 0; }
  // 30001: tu cuenta está en el máximo de servidores · 40007: ese servidor no te deja entrar (te echaron) · 50013: al bot le falta «Crear
  // invitación» ahí · 401: el permiso se venció · 403 (p. ej. 50001, el bot no está ahí): ESE servidor, no el permiso · 429: esperar
  return c === 30001 ? 'lleno' : c === 40007 ? 'no_deja' : c === 50013 ? 'sin_permiso' : r.status === 429 ? 'espera'
    : r.status === 401 ? 'permiso' : r.status === 403 ? 'sin_permiso' : 'error';
}

/**
 * `GET /anotarse` (lo tuyo) · `POST /anotarse/anotar` `{ev, aka?, cc?, token?}` · `POST /anotarse/bajar` `{ev}`, los tres con la sesión, y
 * `POST /anotarse/ciclo` con la clave del ciclo. `token`: el permiso de entrar al servidor, sólo si no estás. `H`: `persona(id)` →
 * `{aka, cc}` de la Lista, y `deToken(t)` → el Discord ID de ese permiso (tiene que ser el de la sesión) y
 * `frenado(id)` → los segundos que faltan, el mismo freno de «Unirme a todos».
 */
export async function ruta(req, env, esCiclo, sesionDe, H = {}) {
  const p = new URL(req.url).pathname;
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  if (p === '/anotarse/ciclo') {
    if (req.method !== 'POST') return json({ error: 'método' }, 405);
    return esCiclo ? json(await alObjeto(env, 'anotarse-ciclo', await req.json().catch(() => ({})))) : new Response('', { status: 403 });
  }
  if (p !== '/anotarse' && p !== '/anotarse/anotar' && p !== '/anotarse/bajar') return json({ error: 'ruta' }, 404);
  if (req.method !== (p === '/anotarse' ? 'GET' : 'POST')) return json({ error: 'método' }, 405);
  const quien = await sesionDe(env, req);
  // sin sesión también se dice si está prendido: quien no entró tiene que saber que puede anotarse acá
  // (un tropiezo del objeto contesta 502: con 200 el borde lo guardaba como «apagado»)
  if (!quien && p === '/anotarse') { const v = await alObjeto(env, 'anotarse-ver', { quien: '' }); return v.error ? json(v, 502) : json({ ok: true, on: v.on ? 1 : 0, ev: [], entrar: 1 }); }
  if (!quien) return json({ error: 'entrar' }, 401);
  if (p === '/anotarse') return json(await alObjeto(env, 'anotarse-ver', { quien }));
  const crudo = await req.text();
  let d = null;
  try { d = crudo.length > 2048 ? null : JSON.parse(crudo || '{}'); } catch (e) { d = null; }
  if (!d || typeof d !== 'object' || !EV.test(String(d.ev || ''))) return json({ error: 'faltan datos' }, 400);
  if (p === '/anotarse/bajar') return json(await alObjeto(env, 'anotarse-bajar', { quien, ev: String(d.ev) }));
  let per = {};
  try { per = (await H.persona(quien)) || {}; } catch (e) { per = {}; }
  const lista = !!(per.aka && per.cc);
  const x = { quien, ev: String(d.ev), aka: lista ? per.aka : per.aka || String(d.aka || ''), cc: lista ? per.cc : per.cc || String(d.cc || ''), lista: !!per.aka };
  if (d.token) {
    if (!/^[A-Za-z0-9._-]{10,300}$/.test(String(d.token))) return json({ error: 'permiso' }, 400);
    const s = H.frenado ? H.frenado(quien) : 0;
    if (s) return json({ error: 'espera', s }, 429);
    // 🔑 el permiso tiene que ser de la misma cuenta que está entrando: no se suma a otro
    if (!H.deToken || (await H.deToken(String(d.token))) !== quien) return json({ error: 'permiso' }, 403);
    const { g } = await alObjeto(env, 'anotarse-guild', { ev: x.ev });
    if (!g) return json({ error: 'no_existe' }, 404);
    const r = await entrar(env, g, quien, String(d.token), 'Se anotó a un evento desde underlegends.pages.dev, con su permiso');
    if (r !== 'ok' && r !== 'ya') return json({ error: r === 'error' ? 'discord' : r });
  }
  return json(await alObjeto(env, 'anotarse-anotar', x));
}
