/**
 * ⏰ «¿A QUÉ HORA EMPIEZA?» (26/12/2026, Dlx: «Si dale», al punto 2 de las cuatro mejoras).
 *
 * Medido en `datos/anuncios.json` desde el 25/11: 72 de 94 anuncios salieron sin una hora que se pueda leer. Sin hora no hay
 * calendario, cuenta atrás, evento de Discord ni aviso de 15 minutos. Ahora ULAYA se la pide a quien publicó el anuncio.
 *
 * · DÓNDE: en SU hilo del buzón, el mismo de «¿Lo leí bien?». Si no tiene uno abierto, se le abre (privado, en el canal del
 *   anuncio). Nunca en el canal, nunca por mensaje directo.
 * · UNA pregunta por anuncio. La fila se marca ANTES de mandar, y el `nonce` cubre el reintento. Si no contesta, nada más.
 * · QUIÉN contesta: quien publicó, el staff de ESE servidor (sólo desde ese servidor) y Dlx.
 * · NO HAY UNA SEGUNDA HORA. La respuesta se escribe donde `anotar()` escribe la hora leída del anuncio (`ponerHora()`): el
 *   `ini` del cuerpo de `avisos`, `claves`, `anuncio_autor`, `ev_discord`, `posts` y el recordatorio `:antes`. Todo lo demás
 *   (la página, el canal de inscripciones, el aviso de 15 minutos) ya lee de ahí. El ciclo la recibe en `/agenda-ciclo`
 *   (`horas`) y `bot/anuncios.py` se la pone al anuncio que sigue sin hora.
 * · `hc` en el cuerpo = cuándo se contestó. Lo usa `bot/anotado.js`: el anuncio no la dice, así que editarlo no la borra.
 *
 * ⚡ Con nada abierto, cada minuto cuesta UNA fila (la copia `hora_ped` de `delMinuto()`, que tira la escritura).
 * Lo de avisos.js que hace falta llega en `H`: importarlo desde acá daría un ciclo.
 */
import * as V from './vista.js';
import * as BZ from './buzon.js';

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const SNOW = /^[0-9]{5,25}$/;

export const AJUSTE = 'pedir_hora';
//: dónde está prendido si nadie tocó el Dashboard. DDF anda igual: se prende con `{"DDF": true}`
export const DE_FABRICA = new Set(['FFA']);
//: lo que se espera antes de preguntar: muchos corrigen el anuncio enseguida
export const ESPERA = 2 * MIN;
//: con un anuncio más viejo que esto ya no se pregunta, y una pregunta abierta se deja de mirar
export const VIEJO = 2 * HORA;
//: alguien rapeando en ese servidor con un anuncio de más de esto: es el evento, que ya empezó
export const RAPEAN = 10 * MIN;
//: cuánto se mira el hilo por si la escribe ahí
const MIRA_HILO = HORA;
//: preguntas que salen por minuto (cada una puede ser hasta tres pedidos a Discord)
const TOPE = 2;
const INTENTOS = 3;
//: hasta cuándo se cree una hora escrita
const TOPE_FUTURO = 14 * DIA;
const COPIA_S = 6 * 3600;
//: lo que falta poner al día en Discord
export const F_PREGUNTA = 1, F_TARJETA = 2, F_EVENTO = 4;

const filas = (o, q, ...p) => o.sql.exec(q, ...p).toArray();
const una = (o, q, ...p) => filas(o, q, ...p)[0] || null;
const seg = (ms) => Math.floor(ms / 1000);
const esc = (s) => String(s || '').replace(/([\\*_~|`>\[\]])/g, '\\$1').replace(/@/g, '@\u200b');

export function tablas(sql) {
  // estado: 0 por preguntar · 1 preguntado · 2 contestado · 3 no se pregunta · 4 sin respuesta.
  // `rep`: el mensaje que reemplazó al anuncio, si lo borraron y lo publicaron igual
  sql.exec('CREATE TABLE IF NOT EXISTS hora_ped (ev TEXT PRIMARY KEY, sv TEXT NOT NULL, g TEXT NOT NULL, canal TEXT NOT NULL, ' +
    "autor TEXT NOT NULL, nombre TEXT NOT NULL, url TEXT NOT NULL, pub INTEGER NOT NULL, hilo TEXT NOT NULL DEFAULT '', " +
    "msg TEXT NOT NULL DEFAULT '', estado INTEGER NOT NULL DEFAULT 0, por TEXT NOT NULL DEFAULT '', ini INTEGER NOT NULL DEFAULT 0, " +
    "quien TEXT NOT NULL DEFAULT '', falta INTEGER NOT NULL DEFAULT 0, intentos INTEGER NOT NULL DEFAULT 0, " +
    "rep TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL) WITHOUT ROWID");
}
export const TABLAS_QUIEN = ['hora_ped'];
/** 🗑️ La hora es del evento y se queda; quién la dijo y dónde se le preguntó, no */
export function olvidar(o, quien) {
  o.sql.exec("UPDATE hora_ped SET autor = '', hilo = '', msg = '', falta = 0, estado = CASE WHEN estado < 2 THEN 3 ELSE estado END " +
    'WHERE autor = ?', String(quien));
  o.sql.exec("UPDATE hora_ped SET quien = '' WHERE quien = ?", String(quien));
}
export function limpiar(o, ahora) { o.sql.exec('DELETE FROM hora_ped WHERE pub < ?', ahora - 30 * DIA); }

export function prendido(o, sv) {
  const v = ((o.ajustes() || {})[AJUSTE] || {})[sv];
  return typeof v === 'boolean' ? v : DE_FABRICA.has(sv);
}

/** Lo que está abierto o falta poner al día. ⚠️ Es la misma copia para todos: no se modifica */
export const abiertas = (o) => o.delMinuto('hora_ped', COPIA_S,
  () => filas(o, 'SELECT * FROM hora_ped WHERE estado < 2 OR falta > 0 ORDER BY pub'));

/** Para el ciclo: `[{ev, ini, rep}]` de los últimos 30 días */
export const horasCiclo = (o) => filas(o, 'SELECT ev, ini, rep FROM hora_ped WHERE estado = 2 AND ini > 0');

// ═══ el anuncio ══════════════════════════════════════════════════════════════
/** Desde `anotar()`, con un evento aceptado sin hora. `m` el mensaje, `c` el canal, `e` el cuerpo */
export function encolar(o, m, c, e, ahora) {
  const au = m.author || {}, autor = String(au.id || '');
  if (!c.g || !SNOW.test(autor) || au.bot || m.webhook_id || !prendido(o, c.sv) || o.esBaja(autor)) return false;
  o.sql.exec('INSERT OR IGNORE INTO hora_ped (ev, sv, g, canal, autor, nombre, url, pub, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    String(m.id), c.sv, String(c.g), String(c.id), autor, String(e.t || '').slice(0, 100), e.url || '',
    Date.parse(String(m.timestamp).slice(0, 19) + 'Z') || ahora, ahora);
  return true;
}

/** El anuncio borrado y vuelto a publicar igual (`cancelaciones()`): el ciclo lo conoce por el mensaje nuevo */
export function mudarAnuncio(o, ev, nuevo) {
  o.sql.exec('UPDATE hora_ped SET rep = ? WHERE ev = ?', String(nuevo), String(ev));
}

/**
 * El organizador la puso solo: editó el anuncio, o la escribió en el canal. Con cada mensaje que el vigía ya leyó, y sólo
 * si hay una pregunta sin contestar (`l`, de `abiertas()`).
 */
//: tiene que decir que habla del arranque: «8 PM» suelto puede ser cualquier cosa
const ARRANCA = /arranc|empez|empiez|comenz|comienz|inici|\bhora\b|\ba las?\b|\ben\s+(?:\d{1,3}|media)\b/i;
const NO_ARRANCA = /inscrip|cierr|cupo|ma[ñn]ana no|premi/i;
export function mirar(o, l, m, H, ahora = Date.now()) {
  // con dos anuncios suyos sin hora, lo que escribe es del último
  for (const f of [...l].reverse()) {
    if (f.estado > 1) continue;
    if (String(m.id) === f.ev) {
      if (!m.edited_timestamp) continue;
      const ini = H.horaDeAnuncio(m, m.edited_timestamp);
      if (ini != null && ini > ahora - 5 * MIN) return ponerHora(o, f.ev, ini, { quien: f.autor, por: 'anuncio' }, H, ahora);
      continue;
    }
    const t = String(m.content || '');
    if (String(m.author && m.author.id) !== f.autor || String(m.channel_id || f.canal) !== f.canal || t.length > 160
      || !(Date.parse(m.timestamp) > f.pub) || !ARRANCA.test(t) || NO_ARRANCA.test(t) || t.split('\n').length > 3) continue;
    const ini = H.momentoMs(t, m.timestamp, '');
    if (ini != null && ini > ahora - 5 * MIN) return ponerHora(o, f.ev, ini, { quien: f.autor, por: 'mensaje' }, H, ahora);
  }
  return null;
}

/** El mismo evento anunciado otra vez, ahora con hora: `anotar()` lo descarta por repetido, pero la hora vale */
export function repetido(o, ev, m, ini, H, ahora) {
  const f = una(o, 'SELECT autor, estado FROM hora_ped WHERE ev = ?', String(ev));
  if (!f || f.estado > 1 || ini == null || String(m.author && m.author.id) !== f.autor) return null;
  return ponerHora(o, String(ev), ini, { quien: f.autor, por: 'anuncio' }, H, ahora);
}

// ═══ lo que escribe ══════════════════════════════════════════════════════════
const bandera = (cc) => (/^[a-z]{2}$/i.test(cc || '') ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1F1E6 + c.charCodeAt(0) - 65)) : '');
/**
 * «8 PM Colombia», «20:00» (con el país de quien escribe, `cc`), «mañana 9 PM Perú», «en 40», «40 minutos».
 * `{ini}`, o `{error}`: `no` (no hay hora) · `pais` (falta de dónde) · `dia` (ya pasó, o falta mucho: que diga el día).
 */
export function leerHora(texto, cc, H, ahora = Date.now()) {
  const t = String(texto || '').trim().slice(0, 120), iso = (ms) => new Date(ms).toISOString();
  if (!t) return { error: 'no' };
  const suelto = /^(?:en\s+)?(\d{1,3})\s*(?:m|min|mins|minutos?)\.?$/i.exec(t) || /^(?:en\s+)?(\d{1,2}|una?)\s*horas?\.?$/i.exec(t);
  if (suelto) {
    const n = /^un/i.test(suelto[1]) ? 1 : Number(suelto[1]), min = /hora/i.test(t) ? n * 60 : n;
    return min > 0 && min <= 12 * 60 ? { ini: ahora + min * MIN } : { error: 'no' };
  }
  const deManana = t.replace(/\b(?:de|por|en) la ma[ñn]ana\b/gi, ' AM ').replace(/\bAM\s+AM\b/gi, 'AM')
    .replace(/\b(?:de|por|en) la (?:noche|tarde)\b/gi, ' PM ').replace(/\b(\d{1,2}(?::\d{2})?)\s*([ap])\.?\s*m\.?\s+[AP]M\b/gi, '$1 $2m');
  const man = /\bma[ñn]ana\b/i.test(deManana), limpio = deManana.replace(/\bma[ñn]ana\b|\bhoy\b/gi, ' ').replace(/\s+/g, ' ').trim();
  // ¿hay una hora? Con una bandera de prueba y el día puesto, el lector de siempre la encuentra si está
  const leer = (x, base) => H.momentoMs(x, iso(base), '');
  if (leer(limpio, ahora) == null && leer(limpio + ' ' + bandera('co') + ' lunes', ahora) == null) return { error: 'no' };
  let con = limpio;
  if (!H.pais(limpio) && !/^en\b|<t:/i.test(limpio) && leer(limpio, ahora) == null) {
    if (!cc || !H.zona(cc)) return { error: 'pais' };
    con = limpio + ' ' + bandera(cc);
  }
  let ini = null;
  if (man) {
    const zona = H.zona(H.pais(con)), dia = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: zona }).format(new Date(ms));
    if (!zona) return { error: 'pais' };
    // contada desde ahora, y desde más tarde si no entra en las 18 horas del lector: vale la que cae mañana allá
    for (const h of [0, 6, 12]) {
      const r = leer(con, ahora + h * HORA);
      if (r == null) continue;
      ini = dia(r) === dia(ahora) ? r + DIA : dia(r) === dia(ahora + DIA) ? r : null;
      if (ini != null) break;
    }
  } else ini = leer(con, ahora);
  if (ini == null || ini < ahora - 5 * MIN || ini > ahora + TOPE_FUTURO) return { error: 'dia' };
  return { ini };
}
export const ERRORES = {
  no: 'No entendí la hora. Prueba así: **8 PM Colombia**, **20:00 Argentina** o **en 40 minutos**.',
  pais: '¿De qué país es esa hora? Escríbela con el país, por ejemplo **8 PM Colombia**.',
  dia: 'Esa hora ya pasó o falta mucho. Agrega el día: **mañana 8 PM Colombia** o **viernes 8 PM Colombia**.',
  cancelado: 'Ese evento se canceló.',
  empezo: 'Ese evento ya empezó: no hace falta la hora.',
  viejo: 'Ese anuncio ya es viejo.',
  red: 'No pude guardarla. Prueba de nuevo en un rato.',
};

// ═══ dónde queda ═════════════════════════════════════════════════════════════
/**
 * 🔴 LA HORA, EN LOS MISMOS LUGARES DONDE `anotar()` DEJA LA DEL ANUNCIO. Vale también para corregirla. Sólo escribe en la
 * base; lo que ya salió en Discord (la pregunta, la tarjeta de eventos-hoy, el evento) queda en `falta` y lo edita `vuelta()`.
 * `d`: `{quien, por}` con `por` = boton · anuncio · mensaje · hilo · dc (el evento programado que creó ese servidor).
 */
export function ponerHora(o, ev, ini, d, H, ahora = Date.now()) {
  ini = Math.round(ini / 1000) * 1000;
  const f = una(o, 'SELECT * FROM hora_ped WHERE ev = ?', String(ev));
  const a = una(o, 'SELECT cuerpo, estado FROM avisos WHERE id = ?', String(ev));
  if (!f || !a) return { error: 'viejo' };
  if (una(o, "SELECT 1 AS x FROM cancelados WHERE id = ? UNION SELECT 1 FROM estados WHERE evento = ? AND tipo = 'cancelado'", ev, ev)) return { error: 'cancelado' };
  let c = null;
  try { c = JSON.parse(a.cuerpo); } catch (e) { c = null; }
  if (!c) return { error: 'viejo' };
  // si la hora la decía el anuncio, no es de esta pregunta
  if (c.ini != null && !c.hc) return { error: 'viejo' };
  const nuevo = Object.assign({}, c, { ini, hc: ahora });
  let falta = d.por === 'boton' || !f.msg ? 0 : F_PREGUNTA;
  o.state.storage.transactionSync(() => {
    o.sql.exec('UPDATE avisos SET cuerpo = ?, hasta = ? WHERE id = ?', JSON.stringify(nuevo), ini + H.GRACIA, ev);
    o.sql.exec('INSERT OR REPLACE INTO claves (clave, id, t) VALUES (?, ?, ?)', H.clavesEvento(c.t, ini).guardar, ev, ahora);
    if (f.autor) o.sql.exec('INSERT OR REPLACE INTO anuncio_autor (id, g, ini, autor, t) VALUES (?, ?, ?, ?, ?)', ev, f.g, ini, f.autor, ahora);
    // 📢 «se atrasa» dicho antes de contestar: la hora nueva es ésta
    o.sql.exec("UPDATE estados SET nueva = ?, mas = 0 WHERE evento = ? AND tipo = 'atrasado'", ini, ev);
    // 📅 el evento de Discord: el que falta crear, con esta hora; el creado, a mover; el que no se creó por tarde, de nuevo
    // (si la hora salió del evento que ellos crearon, ya hay uno)
    if (d.por !== 'dc' && (o.ajustes().eventos_discord || {})[f.sv] === true) {
      const e = una(o, 'SELECT estado FROM ev_discord WHERE id = ?', ev);
      if (!e) {
        o.sql.exec('INSERT OR IGNORE INTO ev_discord (id, sv, g, nombre, url, ini, fin, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          ev, f.sv, f.g, String(c.t || '').slice(0, 100), c.url || '', ini, ini + H.EV_DC_DURA, ahora);
      } else if (e.estado === 0 || e.estado === 8) {
        o.sql.exec('UPDATE ev_discord SET estado = 0, ini = ?, fin = ? WHERE id = ?', ini, ini + H.EV_DC_DURA, ev);
      } else if (e.estado === 1) falta |= F_EVENTO;
    }
    // 📣 la tarjeta de eventos-hoy: la que no salió sale con hora; la que salió se edita
    const p = una(o, 'SELECT cuerpo, hecho, msg, fase FROM posts WHERE id = ?', ev);
    if (p) {
      let pc = null;
      try { pc = JSON.parse(p.cuerpo); } catch (e) { pc = null; }
      if (pc && (p.fase === '' || p.fase === 'empezo')) {
        o.sql.exec("UPDATE posts SET cuerpo = ?, fase = '' WHERE id = ?", JSON.stringify(Object.assign(pc, { ini })), ev);
        if (p.hecho === 1 && SNOW.test(p.msg || '')) falta |= F_TARJETA;
      }
    }
    // 🔔 el recordatorio de media hora antes. El que ya salió, salió
    o.sql.exec('DELETE FROM avisos WHERE id = ? AND estado = 0', ev + ':antes');
    if (a.estado !== 2 && ini - ahora > H.RECORDAR_SI_FALTA) {
      o.sql.exec('INSERT OR IGNORE INTO avisos (id, sv, cuerpo, desde, hasta, creado) VALUES (?, ?, ?, ?, ?, ?)', ev + ':antes', f.sv,
        JSON.stringify(Object.assign({}, nuevo, { tipo: 'antes' })), ini - H.ANTES, ini + H.GRACIA, ahora);
    }
    o.sql.exec('UPDATE hora_ped SET estado = 2, ini = ?, quien = ?, por = ?, falta = ?, t = ? WHERE ev = ?', ini, String(d.quien || ''),
      d.por || '', falta, ahora, ev);
  });
  o.horaPuesta = true;
  return { ok: true, ini, f: Object.assign({}, f, { ini, quien: String(d.quien || ''), por: d.por || '' }) };
}

/** `/hora-poner` (sólo el Worker, ya con el permiso comprobado): `{ev, quien, min}` o `{ev, quien, texto}` */
export async function responder(o, d, H, ahora = Date.now()) {
  const ev = String((d && d.ev) || ''), quien = String((d && d.quien) || '');
  if (!SNOW.test(ev) || !SNOW.test(quien)) return { error: 'viejo' };
  const f = una(o, 'SELECT * FROM hora_ped WHERE ev = ?', ev);
  if (!f || ahora - f.pub > 2 * DIA) return { error: 'viejo' };
  const s = situacion(o, f, ahora);
  if (s === 'cancelado' || s === 'empezo') return { error: s };
  let ini = 0;
  if (d.texto !== undefined) {
    const r = leerHora(d.texto, await paisDe(o, quien, ahora), H, ahora);
    if (r.error) return r;
    ini = r.ini;
  } else {
    if (![0, 15, 30, 60].includes(d.min)) return { error: 'no' };
    ini = ahora + d.min * MIN;
  }
  const r = ponerHora(o, ev, ini, { quien, por: 'boton' }, H, ahora);
  if (r.error) return r;
  await o.despertar(ahora);
  return { ok: true, ini: r.ini, msg: contestada(r.f) };
}
async function paisDe(o, quien, ahora) {
  try { const k = await o.perfilDe(quien, ahora); return String((JSON.parse((k && o.persona('p:' + k)) || '{}') || {}).cc || ''); } catch (e) { return ''; }
}

// ═══ lo que se ve ════════════════════════════════════════════════════════════
export const OPCIONES = [['0', 'Ya mismo'], ['15', 'En 15 minutos'], ['30', 'En 30 minutos'], ['60', 'En 1 hora'], ['otra', 'Otra hora']];
const menu = (f, texto) => ({ type: 1, components: [{ type: 3, custom_id: `hr:h:${f.ev}:${f.autor || 0}:${f.g}`, placeholder: texto,
  min_values: 1, max_values: 1, options: OPCIONES.map(([value, label]) => ({ label, value })) }] });
const ver = (f) => V.fila(/^https:/.test(f.url) ? V.enlace('Ver el anuncio', f.url) : null);
const armar = (f, color, lineas, extra, suena) => ({ flags: V.V2, allowed_mentions: suena ? { users: [f.autor] } : { parse: [] },
  components: [f.autor ? V.T('<@' + f.autor + '>') : null, V.caja(color, [V.T(lineas.join('\n'))]), ...extra].filter(Boolean) });

/** La pregunta. La mención va AFUERA del recuadro: adentro no suena */
export const pregunta = (f) => armar(f, V.COLOR.mag, ['### ⏰ ¿A qué hora empieza?', `**${esc(f.nombre || 'Tu evento')}** · ${esc(f.sv)}`,
  'Tu anuncio no dice la hora. Elígela y sale en el calendario y en la cuenta atrás: cada persona la ve en su hora.'],
[menu(f, 'Elige la hora'), ver(f)], true);

/** La misma, contestada: con la hora como la ve cada uno, y el menú por si cambia */
export function contestada(f) {
  const s = seg(f.ini), solo = f.por === 'anuncio' || f.por === 'mensaje' || f.por === 'hilo' || f.por === 'dc';
  const l = [`### ✅ Empieza a las <t:${s}:t> · <t:${s}:R>`, `**${esc(f.nombre || 'Tu evento')}** · ${esc(f.sv)}`];
  if (solo) l.push(f.por === 'anuncio' ? 'La leí en tu anuncio.' : f.por === 'dc' ? 'La leí en el evento que crearon en Discord.' : 'La leí en tu mensaje.');
  else if (f.quien && f.quien !== f.autor) l.push('La puso <@' + f.quien + '>.');
  l.push('-# ¿Cambió? Elígela de nuevo.');
  return armar(f, V.COLOR.verde, l, [menu(f, 'Cambiar la hora'), ver(f)]);
}
const cancelada = (f) => armar(f, V.COLOR.rojo, ['### ❌ Se canceló', `**${esc(f.nombre || 'Tu evento')}** · ${esc(f.sv)}`, 'Ya no hace falta la hora.'], [ver(f)]);

/** «Otra hora» */
export const formulario = (f) => ({ custom_id: `hr:o:${f.ev}:${f.autor || 0}:${f.g}`, title: '¿A qué hora empieza?', components: [{ type: 1,
  components: [{ type: 4, custom_id: 'hora', style: 1, required: true, min_length: 1, max_length: 60, label: 'La hora y el país',
    placeholder: 'Ej.: 8 PM Colombia, o mañana 20:00 Argentina' }] }] });

// ═══ la vuelta del vigía ═════════════════════════════════════════════════════
/** `cancelado` · `empezo` · `rapean` · `con_hora` · `sin_anuncio` · `viejo` · `` (se puede preguntar) */
export function situacion(o, f, ahora = Date.now()) {
  if (una(o, "SELECT 1 AS x FROM cancelados WHERE id = ? UNION SELECT 1 FROM estados WHERE evento = ? AND tipo = 'cancelado'", f.ev, f.ev)) return 'cancelado';
  // una llave de ese servidor publicada después del anuncio
  if (una(o, 'SELECT 1 AS x FROM vivo WHERE sv = ? AND pub > ? LIMIT 1', f.sv, f.pub)) return 'empezo';
  const a = o.avisosTodos().find((r) => r.id === f.ev);
  if (!a || a.estado === 2) return 'sin_anuncio';
  let c = {};
  try { c = JSON.parse(a.cuerpo) || {}; } catch (e) { c = {}; }
  if (c.ini != null) return 'con_hora';
  if (ahora - f.pub > VIEJO) return 'viejo';
  // 🎤 alguien rapea ahí ahora mismo (`voz_vivo`, de la grabación). Recién anunciado puede ser el evento de antes: se espera
  const g = ((o.leer('voz_vivo') || {}).g || {})[f.g];
  if (g && g.ha && ahora - (Number(g.th) || 0) <= 150 * 1000 && Object.values(g.ha).some((s) => Number(s) > 0)) {
    return ahora - f.pub >= RAPEAN ? 'empezo' : 'rapean';
  }
  return '';
}
const cerrar = (o, f, estado, por, falta = 0) => o.sql.exec('UPDATE hora_ped SET estado = ?, por = ?, falta = ? WHERE ev = ?', estado, por, falta, f.ev);

export async function vuelta(o, H, ahora = Date.now()) {
  const l = abiertas(o);
  if (!l.length) return null;
  const num = { preguntas: 0, leidas: 0, ediciones: 0 };
  const dc = async (metodo, ruta, cuerpo) => {
    try {
      const r = await fetch(H.DC + ruta, { method: metodo, headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': H.UA,
        'content-type': 'application/json' }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
      let j = null;
      if (r.ok && r.status !== 204) { try { j = await r.json(); } catch (e) { j = null; } }
      return { ok: r.ok, st: r.status, j };
    } catch (e) { return { ok: false, st: 0, j: null }; }
  };
  const luego = (r) => !r.st || r.st === 429 || r.st >= 500;
  for (const f of l) {
    if (f.falta) { await alDia(o, f, H, dc, num); continue; }
    if (f.estado === 0) {
      if (!prendido(o, f.sv)) { cerrar(o, f, 3, 'apagado'); continue; }
      if (ahora - f.pub < ESPERA || num.preguntas >= TOPE || o.pausada()) { if (ahora - f.pub > VIEJO) cerrar(o, f, 3, 'viejo'); continue; }
      const s = situacion(o, f, ahora);
      if (s === 'rapean') continue;
      if (s) { cerrar(o, f, 3, s); continue; }
      num.preguntas++;
      await preguntar(o, f, dc, luego, ahora);
      continue;
    }
    // preguntado y sin contestar: cada 5 minutos se ve si sigue haciendo falta, y cada 2 si la escribió en el hilo
    const n = Math.floor(ahora / MIN);
    if (n % 5 === 0) {
      const s = situacion(o, f, ahora);
      if (s === 'cancelado') { cerrar(o, f, 4, s, F_PREGUNTA); continue; }
      if (s && s !== 'rapean') { cerrar(o, f, 4, s); continue; }
    }
    if (n % 2 || !f.hilo || !f.msg || ahora - f.t > MIRA_HILO) continue;
    const r = await dc('GET', `/channels/${f.hilo}/messages?after=${f.msg}&limit=10`);
    num.leidas++;
    const suyos = (Array.isArray(r.j) ? r.j : []).filter((m) => m.author && m.author.id === f.autor && String(m.content || '').length <= 60);
    for (const m of suyos) {
      // «en 30» se cuenta desde que lo escribió
      const h = leerHora(m.content, await paisDe(o, f.autor, ahora), H, Date.parse(m.timestamp) || ahora);
      if (!h.ini || h.ini < ahora - 5 * MIN) continue;
      if (ponerHora(o, f.ev, h.ini, { quien: f.autor, por: 'hilo' }, H, ahora).ok) await o.despertar(ahora);
      break;
    }
  }
  if (num.preguntas || num.ediciones) o.guardar('hora_ped_n', Object.assign({ t: ahora }, num));
  return num;
}

async function preguntar(o, f, dc, luego, ahora) {
  // 📬 quien no quiere hilos del buzón, no quiere éste
  if (una(o, 'SELECT 1 AS x FROM buzon_no WHERE quien = ?', f.autor)) return cerrar(o, f, 3, 'no_quiere');
  // 🔴 LA FILA, ANTES DE MANDAR: un reinicio a la mitad no pregunta dos veces
  o.sql.exec('UPDATE hora_ped SET estado = 1, intentos = intentos + 1, t = ? WHERE ev = ?', ahora, f.ev);
  const despues = () => (f.intentos + 1 >= INTENTOS ? cerrar(o, f, 3, 'red') : o.sql.exec('UPDATE hora_ped SET estado = 0 WHERE ev = ?', f.ev));
  const cuerpo = Object.assign(pregunta(f), { nonce: 'hr' + f.ev.slice(-20), enforce_nonce: true });
  const abrir = async () => {
    const h = await dc('POST', `/channels/${f.canal}/threads`, { name: BZ.nombreHilo(ahora), type: 12, invitable: false, auto_archive_duration: 1440 });
    if (!h.ok || !h.j || !SNOW.test(String(h.j.id || ''))) return { st: h.st, id: '' };
    const id = String(h.j.id), x = await dc('PUT', `/channels/${id}/thread-members/${f.autor}`);
    // sin la persona adentro no hay a quién preguntarle
    if (!x.ok) return { st: x.st, id: '' };
    BZ.registrar(o, { quien: f.autor, hilo: id, sv: f.sv }, ahora);
    return { st: 200, id };
  };
  let hilo = BZ.suHilo(o, { quien: f.autor }, ahora).hilo || '';
  let r = hilo ? await dc('POST', `/channels/${hilo}/messages`, cuerpo) : null;
  if (r && !r.ok && luego(r)) return despues();
  if (!r || !r.ok) {
    const h = await abrir();
    if (!h.id) return luego(h) ? despues() : cerrar(o, f, 3, 'permiso ' + h.st);
    hilo = h.id;
    r = await dc('POST', `/channels/${hilo}/messages`, cuerpo);
    if (!r.ok) return luego(r) ? despues() : cerrar(o, f, 3, 'permiso ' + r.st);
  }
  o.sql.exec('UPDATE hora_ped SET hilo = ?, msg = ?, t = ? WHERE ev = ?', hilo, String((r.j && r.j.id) || ''), ahora, f.ev);
  return undefined;
}

/** Lo que ya salió en Discord con la hora vieja: se EDITA (una edición no suena). Con un 429 o sin red, el minuto que viene */
async function alDia(o, f, H, dc, num) {
  let falta = f.falta;
  const listo = (bit, r) => { num.ediciones++; if (r.st && r.st !== 429 && r.st < 500) falta &= ~bit; };
  if (falta & F_PREGUNTA) {
    if (!f.hilo || !f.msg) falta &= ~F_PREGUNTA;
    else listo(F_PREGUNTA, await dc('PATCH', `/channels/${f.hilo}/messages/${f.msg}`, f.estado === 2 ? contestada(f) : cancelada(f)));
  }
  if (falta & F_TARJETA) {
    const p = una(o, 'SELECT cuerpo, msg, fase FROM posts WHERE id = ?', f.ev);
    let pc = null;
    try { pc = p && JSON.parse(p.cuerpo); } catch (e) { pc = null; }
    // si mientras tanto avanzó de fase o se canceló, esa edición ya dice lo de ahora
    if (!pc || p.fase !== '') falta &= ~F_TARJETA;
    else listo(F_TARJETA, await dc('PATCH', `/channels/${H.CANAL_RED}/messages/${p.msg}`, H.mensajeRed(pc)));
  }
  if (falta & F_EVENTO) {
    const e = una(o, 'SELECT g, ev FROM ev_discord WHERE id = ? AND estado = 1', f.ev);
    if (!e || f.ini < Date.now() + MIN) falta &= ~F_EVENTO;
    else {
      const r = await dc('PATCH', `/guilds/${e.g}/scheduled-events/${e.ev}`, { scheduled_start_time: new Date(f.ini).toISOString(),
        scheduled_end_time: new Date(f.ini + H.EV_DC_DURA).toISOString() });
      if (r.ok) o.sql.exec('UPDATE ev_discord SET ini = ?, fin = ? WHERE id = ?', f.ini, f.ini + H.EV_DC_DURA, f.ev);
      listo(F_EVENTO, r);
    }
  }
  // ⚠️ sólo si nadie la volvió a cambiar mientras se esperaba a Discord
  o.sql.exec('UPDATE hora_ped SET falta = ? WHERE ev = ? AND ini = ?', falta, f.ev, f.ini);
}

// ═══ el Worker ═══════════════════════════════════════════════════════════════
const json = (x) => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } });
/**
 * `hr:h:<ev>:<autor>:<g>` (el menú) y `hr:o:…` (el formulario). `W`: lo de worker.js (`idDe`, `esStaff`, `alObjeto`, `aviso`,
 * `leerModal`, `DUENO`). ⚠️ El staff vale sólo desde el servidor del anuncio: el hilo del buzón puede estar en otro.
 */
export async function interaccion(i, env, W) {
  const [, que, ev, autor, g] = String((i.data && i.data.custom_id) || '').split(':');
  const yo = W.idDe(i);
  if (!SNOW.test(ev || '') || !SNOW.test(g || '')) return W.aviso('Ese menú ya no anda.');
  if (!(yo === autor || yo === W.DUENO || (String(i.guild_id || '') === g && await W.esStaff(i, env)))) {
    return W.aviso('La hora la pone quien publicó el anuncio o el staff de ese servidor.');
  }
  const v = String(((i.data && i.data.values) || [])[0] || '');
  if (que === 'h' && v === 'otra') return json({ type: 9, data: formulario({ ev, autor, g }) });
  const r = await W.alObjeto(env, 'hora-poner', Object.assign({ ev, quien: yo }, que === 'o' ? { texto: String(W.leerModal(i).hora || '') } : { min: Number(v) }));
  if (!r || !r.ok) return W.aviso(ERRORES[r && r.error] || ERRORES.red);
  return json({ type: 7, data: r.msg });
}
