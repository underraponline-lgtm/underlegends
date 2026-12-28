/**
 * ⏰ «TU EVENTO EMPIEZA EN 15 MINUTOS», A QUIEN SE ANOTÓ (22/12/2026, Dlx: «sí, hay que hacer eso ya»).
 *
 * El recordatorio que ya había va POR SERVIDOR: suena media hora antes a quien prendió la campana de ese servidor, se
 * haya anotado o no. Éste va POR INSCRIPCIÓN: sólo a la persona que está en la lista de ese evento.
 *
 * 🟢 PRENDIDO DE FÁBRICA desde el 26/12/2026 (Dlx: «Si dale»). Se apaga con `aviso_anotado` en `false` (Dashboard → Ajustes → Avisos): ahí
 * esto no lee ni escribe nada.
 *
 * 🔑 POR DÓNDE LLEGA, y nunca un mensaje privado (`herramientas/sin_dm.py`):
 *   · la campana de la página (`bandeja`), siempre;
 *   · el aviso al celular, si tiene alguno prendido y vinculado a su cuenta (`subs.quien`);
 *   · su hilo del buzón, si tiene uno abierto (`BZ.suHilo()`) y no apagó los hilos. No se abre uno para esto: los abre el
 *     ciclo, uno por día, y a 15 minutos del evento no llegaría.
 *
 * 🔑 A QUIÉN (`deQuien()`), que es lo delicado: el staff anota a otros. Va a la persona ANOTADA, y sólo si se sabe quién es:
 *   · quien escribió, si el nombre anotado es el suyo;
 *   · si no, la cuenta de ese nombre en la Lista, y sólo cuando se sabe que quien escribió es otra persona;
 *   · si no se sabe, nadie. Nunca se le avisa al del staff por los que anotó.
 *
 * 🔑 UNA VEZ POR PERSONA Y POR EVENTO: una fila en `anotado` que se escribe ANTES de mandar, así un reinicio a la mitad no
 * lo repite. Si después cambia la hora o se cancela, esa misma fila dice qué mensaje EDITAR (Discord no notifica una
 * edición) y el celular recibe la corrección con el mismo `tag`, que reemplaza al aviso.
 *
 * 🔑 LA HORA (`horaDe()`): la del anuncio, corregida por lo que el organizador avisó (`estados`) o por el anuncio editado
 * (`anotado_hora`). Sin hora segura —«cuando se llenen», «se atrasa un rato», en pausa— no sale.
 */
import { autorDe } from './anotarse.js';
import * as V from './vista.js';
import * as BZ from './buzon.js';
import * as MA from './mods_accion.js';
import * as GU from './gustos.js';

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const SNOW = /^[0-9]{5,25}$/;

export const AJUSTE = 'aviso_anotado';
export const ANTES = 15 * MIN;
//: hasta cuándo sirve si el vigía se atrasó: con menos de esto ya no es un recordatorio
export const YA_TARDE = 3 * MIN;
//: quien se anotó hace menos de esto (contado desde que sale el aviso) acaba de ver la hora: avisarle es ruido
export const MARGEN = 10 * MIN;
//: un cambio de hora más chico que esto no se corrige
export const CAMBIO = 5 * MIN;
//: pedidos a la red por minuto, entre celulares e hilos. Los que no entran salen el minuto siguiente: la ventana es de 12
export const TOPE = 12;
export const TIPO = 'anotado';

const filas = (o, q, ...p) => o.sql.exec(q, ...p).toArray();
const una = (o, q, ...p) => filas(o, q, ...p)[0] || null;

export function tablas(sql) {
  // a quién se le avisó de qué evento, con la hora que se le dijo (`ini`; 0 = «sin hora») y dónde quedó el mensaje
  sql.exec('CREATE TABLE IF NOT EXISTS anotado (ev TEXT NOT NULL, quien TEXT NOT NULL, ini INTEGER NOT NULL, t INTEGER NOT NULL, ' +
    "hilo TEXT NOT NULL DEFAULT '', msg TEXT NOT NULL DEFAULT '', push INTEGER NOT NULL DEFAULT 0, est TEXT NOT NULL DEFAULT 'ok', " +
    "datos TEXT NOT NULL DEFAULT '', PRIMARY KEY (ev, quien)) WITHOUT ROWID");
  sql.exec('CREATE INDEX IF NOT EXISTS anotado_t ON anotado (t)');
  // la hora de un anuncio que se editó después de publicarse (0 = ya no se sabe). La usa sólo este aviso
  sql.exec('CREATE TABLE IF NOT EXISTS anotado_hora (ev TEXT PRIMARY KEY, ini INTEGER NOT NULL, ed INTEGER NOT NULL) WITHOUT ROWID');
  // 🔕 quien no lo quiere (Ajustes → Avisos)
  sql.exec('CREATE TABLE IF NOT EXISTS anotado_no (quien TEXT PRIMARY KEY, t INTEGER NOT NULL) WITHOUT ROWID');
}
//: para «mudar la cuenta»: las tablas con `quien`
export const TABLAS_QUIEN = ['anotado', 'anotado_no'];
export function olvidar(o, quien) {
  for (const t of TABLAS_QUIEN) o.sql.exec(`DELETE FROM ${t} WHERE quien = ?`, String(quien));
}
export function limpiar(o, ahora) {
  o.sql.exec('DELETE FROM anotado WHERE t < ?', ahora - 3 * 24 * HORA);
  o.sql.exec('DELETE FROM anotado_hora WHERE ed < ?', ahora - 3 * 24 * HORA);
}

export const encendido = (o) => (o.ajustes() || {})[AJUSTE] !== false;
const noQuiere = (o, quien) => !!una(o, 'SELECT 1 AS x FROM anotado_no WHERE quien = ?', quien);

/** El interruptor de cada uno (Ajustes → Avisos): `valor` true · false · null = sólo mirar */
export function pagina(o, quien, valor, ahora = Date.now()) {
  quien = String(quien || '');
  if (!SNOW.test(quien)) return { error: 'faltan datos' };
  if (valor === true) o.sql.exec('DELETE FROM anotado_no WHERE quien = ?', quien);
  if (valor === false) o.sql.exec('INSERT OR IGNORE INTO anotado_no (quien, t) VALUES (?, ?)', quien, ahora);
  return { ok: true, anotado: { si: !noQuiere(o, quien), encendido: encendido(o) } };
}

// ═══ la hora ═════════════════════════════════════════════════════════════════
/**
 * ¿Cambió la hora de un anuncio editado? `{cambio, ini}`: `cambio` false si dice lo mismo; `ini` 0 si ya no se sabe.
 * ⚠️ «EN 30» se cuenta desde que se escribió, y editado no se sabe si es desde la publicación o desde la edición: si las
 * dos cuentas no dan lo mismo, la hora no es segura.
 * `leer(m, base)` da la hora de ese mensaje contada desde `base` (ISO), o null.
 */
export function horaEditada(m, original, leer, hc = 0) {
  const ed = m && m.edited_timestamp;
  if (!ed) return { cambio: false, ini: original || 0 };
  // ⏰ la hora la contestó el organizador (`hc`, bot/hora.js): el anuncio no la dice, así que editarlo por otra cosa no la
  // borra. Sólo la cambia una hora escrita ahí después de contestar
  if (hc) {
    const n = Date.parse(ed) > hc ? leer(m, ed) : null;
    return n == null || Math.abs(n - original) < MIN ? { cambio: false, ini: original } : { cambio: true, ini: n };
  }
  const a = leer(m, m.timestamp), b = leer(m, ed);
  if (a != null && original && Math.abs(a - original) < MIN) return { cambio: false, ini: original };
  if (a == null || b == null || Math.abs(a - b) > MIN) return { cambio: true, ini: 0 };
  return { cambio: true, ini: a };
}
/** Lo llama `cancelaciones()` con el anuncio que ya trajo de Discord: ni un pedido de más */
export function mirarAnuncio(o, ev, original, m, leer, hc = 0) {
  if (!encendido(o)) return;
  const h = horaEditada(m, original, leer, hc), hay = una(o, 'SELECT ini FROM anotado_hora WHERE ev = ?', ev);
  if (h.cambio ? !!hay && hay.ini === h.ini : !hay) return;
  if (!h.cambio) o.sql.exec('DELETE FROM anotado_hora WHERE ev = ?', ev);
  else o.sql.exec('INSERT OR REPLACE INTO anotado_hora (ev, ini, ed) VALUES (?, ?, ?)', ev, h.ini, Date.parse(m.edited_timestamp) || Date.now());
}
/** `{ini, est, de}`: la hora que vale hoy (0 = no se sabe), `ok` · `cancelado` · `pausado`, y de dónde sale: `estado` (lo
 *  avisó el organizador aparte: también le llega a todo el servidor), `edicion` o `anuncio` */
export function horaDe(o, ev, original) {
  if (una(o, 'SELECT 1 AS x FROM cancelados WHERE id = ?', ev)) return { ini: 0, est: 'cancelado', de: 'estado' };
  const es = filas(o, 'SELECT tipo, nueva, mas, pub FROM estados WHERE evento = ? ORDER BY pub DESC', ev);
  if (es.some((x) => x.tipo === 'cancelado')) return { ini: 0, est: 'cancelado', de: 'estado' };
  const ed = una(o, 'SELECT ini, ed FROM anotado_hora WHERE ev = ?', ev);
  const u = es.find((x) => x.tipo === 'atrasado' || x.tipo === 'pausado');
  // lo último que se dijo es lo que vale: el mensaje aparte o la edición del anuncio
  if (ed && (!u || ed.ed > u.pub)) return { ini: ed.ini, est: 'ok', de: 'edicion' };
  if (!u) return { ini: original || 0, est: 'ok', de: 'anuncio' };
  const ini = u.nueva || (u.tipo === 'atrasado' && u.mas && original ? original + u.mas : 0);
  return { ini, est: u.tipo === 'pausado' ? 'pausado' : 'ok', de: 'estado' };
}

// ═══ quién se bajó ═══════════════════════════════════════════════════════════
//: «me bajo», «ya no voy», «sácame»: el mensaje entero dice eso. «No puedo entrar al canal» no es bajarse
const BAJA = new RegExp('^[^\\p{L}]*(?:(?:perd[oó]n|gente|banda|bro|al final|mejor|yo|ya|no)[\\s,]+){0,3}(?:me (?:bajo|salgo|retiro|quito|doy de baja)|' +
  'b[aá]j[ae]n?me|qu[ií]t[ae]n?me|s[aá](?:ca|que)n?me|no (?:puedo|voy a poder|voy|podr[eé]|participo|compito)(?: (?:ir|estar|participar|competir|llegar))?)' +
  '(?: (?:hoy|al final|del? evento|de la compe|de la lista|gente|bro|perd[oó]n|por favor|porfa|gracias))*[^\\p{L}]*$', 'iu');
export const dijoBaja = (t) => { const s = String(t || '').trim().replace(/[\s,.;:!]+/g, ' '); return s.length <= 90 && BAJA.test(s); };

/**
 * Lo que hay AHORA en los canales de inscripciones de un servidor, con lo que `inscripciones()` ya pidió: `inscritos` se
 * queda con los mensajes borrados, y sin esto a quien borró el suyo le llegaba igual. `ids` = «autor|hora»; `desde` = desde
 * cuándo se sabe (el más viejo de los 50). Vale sólo si se leyeron TODOS los canales de ese servidor.
 */
export function apuntarLeidas(L, sv, msgs, canales, ahora) {
  const x = L[sv] || (L[sv] = { t: ahora, canales, ok: 0, desde: 0, ids: new Set() });
  if (!Array.isArray(msgs)) return;
  x.ok++;
  const pub = (m) => Date.parse(String(m.timestamp || '').slice(0, 19) + 'Z');
  // la que puso nuestro bot por alguien que se anotó desde la página es de esa persona (bot/anotarse.js)
  for (const m of msgs) x.ids.add((autorDe(m) || (m.author && m.author.id) || '') + '|' + pub(m));
  if (msgs.length >= 50) x.desde = Math.max(x.desde, Math.min(...msgs.map(pub)));
}
/** De la lista de un evento, los que se bajaron: `Set` de «autor|msg». `insc`: los mensajes de ese servidor */
export function bajaron(l, L, insc, ahora) {
  const fuera = new Set(), k = (y) => y.autor + '|' + y.msg;
  if (L && L.ok >= L.canales && ahora - L.t < 3 * MIN) {
    const no = l.filter((y) => SNOW.test(String(y.autor || '')) && Number(y.msg) > L.desde && Number(y.msg) <= L.t && !L.ids.has(k(y)));
    // 🧹 si faltan todos, o muchos de golpe, limpiaron el canal (FFA lo vacía entre evento y evento): nadie se bajó
    if (no.length < l.length && (no.length < 3 || no.length * 3 <= l.length)) no.forEach((y) => fuera.add(k(y)));
  }
  const dijo = {};
  for (const m of insc || []) if (dijoBaja(m.texto)) dijo[m.autor_id] = Math.max(dijo[m.autor_id] || 0, Number(m.pub));
  // quien anotó a varios y dice «me bajo» habla de sí, no de los demás: ahí no se sabe a quién sacar
  const varios = {};
  for (const y of l) (varios[y.autor] = varios[y.autor] || new Set()).add(y.msg);
  for (const y of l) if (dijo[y.autor] >= Number(y.msg) && (varios[y.autor].size === 1 || dijo[y.autor] === Number(y.msg))) fuera.add(k(y));
  return fuera;
}

// ═══ quién es ════════════════════════════════════════════════════════════════
/** «🇦🇷», «AR» o «ar» → «ar» */
export const pais = (x) => {
  const s = String(x || '').trim();
  const c = [...s].map((y) => y.codePointAt(0));
  if (c.length === 2 && c.every((n) => n >= 0x1F1E6 && n <= 0x1F1FF)) return c.map((n) => String.fromCharCode(n - 0x1F1E6 + 97)).join('');
  return /^[a-z]{2}$/i.test(s) ? s.toLowerCase() : '';
};
const pelada = (k) => String(k || '').toLowerCase().replace(/-[a-z0-9]{1,3}$/, '').replace(/[^\p{L}\p{N}]/gu, '');

/**
 * De qué cuenta es una inscripción: `{id, por: 'autor'|'otro'}` o `null` si no se sabe.
 * `y`: una de `anotadosDe()`; `d`: `{k` el perfil de quien escribió, `mensajes` cuántos mandó en este evento, `cuenta` la
 * del nombre anotado en la Lista, `cc` el país de esa cuenta`}`; `parecido`: `claveDeNombre()`.
 */
export function deQuien(y, d, parecido) {
  const autor = SNOW.test(String(y.autor || '')) ? String(y.autor) : '';
  const otra = d.cuenta && d.cuenta !== autor ? String(d.cuenta) : '';
  if (autor && (d.cuenta === autor || (d.k && pelada(d.k) === y.n))) return { id: autor, por: 'autor' };
  // «parecido» («park» y parkjisung) alcanza sólo si mandó un mensaje y ese nombre no es de otra cuenta
  if (autor && d.k && !otra && d.mensajes === 1 && parecido(y.n, d.k)) return { id: autor, por: 'autor' };
  // de otro: sólo si se sabe que quien escribió no es esa persona —tiene su propio perfil, o anotó a varios—
  if (!otra || !(d.k || d.mensajes > 1)) return null;
  // el mismo nombre con otra bandera es un homónimo
  if (y.cc && d.cc && pais(y.cc) !== pais(d.cc)) return null;
  return { id: otra, por: 'otro' };
}

// ═══ lo que dice ═════════════════════════════════════════════════════════════
const esc = (s) => String(s || '').replace(/([\\*_~|`>\[\]])/g, '\\$1').replace(/@/g, '@\u200b');
const seg = (ms) => Math.floor(ms / 1000);
const horaET = (ms) => new Date(ms).toLocaleTimeString('es-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ');

/** La campana de la página: `{titulo, cuerpo}`. `est`: ok · hora · sin · pausado · cancelado */
export function campana(e, est, ini) {
  const n = String(e.t || 'tu evento').slice(0, 70), sv = e.svn || e.sv || '';
  if (est === 'cancelado') return { titulo: '❌ Se canceló ' + n, cuerpo: sv + ' · te habías anotado' };
  if (est === 'pausado') return { titulo: '⏸ En pausa: ' + n, cuerpo: sv + (ini ? ' · sigue a las ' + horaET(ini) + ' (hora del este)' : ' · el organizador avisó que sigue otro día') };
  if (est === 'sin') return { titulo: '⏰ Cambió la hora de ' + n, cuerpo: sv + ' · todavía sin hora nueva: mira el anuncio' };
  if (est === 'hora') return { titulo: '⏰ Cambió la hora de ' + n, cuerpo: sv + ' · ahora a las ' + horaET(ini) + ' (hora del este)' };
  return { titulo: '⏰ Ya casi empieza ' + n, cuerpo: sv + ' · a las ' + horaET(ini) + ' (hora del este) · estás en la lista' };
}

/** El mensaje de su hilo. La mención va AFUERA del recuadro: adentro no suena. `<t:…>` lo dibuja Discord en SU hora. */
export function mensaje(quien, e, est, ini, x = {}) {
  const n = esc(String(e.t || 'Tu evento').slice(0, 80)), sv = esc(e.svn || e.sv || '');
  const L = [];
  if (est === 'cancelado') L.push('### ❌ Se canceló: ' + n, '**' + sv + '** canceló el evento.');
  else if (est === 'pausado') L.push('### ⏸ En pausa: ' + n, '**' + sv + '** · ' + (ini ? `sigue <t:${seg(ini)}:F>` : 'sigue otro día'));
  else if (est === 'sin') L.push('### ⏰ Cambió la hora: ' + n, '**' + sv + '** · todavía sin hora nueva: mira el anuncio');
  else {
    L.push((est === 'hora' ? '### ⏰ Cambió la hora: ' : '### ⏰ Ya casi empieza: ') + n);
    L.push('**' + sv + `** · <t:${seg(ini)}:t> · **<t:${seg(ini)}:R>**`);
  }
  if (est === 'ok' || est === 'hora') {
    if (x.aka) L.push((x.por === 'otro' ? 'Te anotaron como **' : 'Te anotaste como **') + esc(String(x.aka).slice(0, 40)) + '**');
    const mas = [e.mod, e.cup ? 'cupos: ' + e.cup : '', e.pre ? 'premio: ' + e.pre : ''].filter(Boolean).map((y) => esc(y)).join(' · ');
    if (mas) L.push('-# ' + mas);
  }
  const https = /^https:\/\//.test(String(e.url || ''));
  return { flags: V.V2, allowed_mentions: { users: [String(quien)] },
    components: [V.T('<@' + quien + '>'),
      V.caja(est === 'cancelado' ? V.COLOR.rojo : est === 'ok' ? V.COLOR.verde : V.COLOR.amar, [V.T(L.join('\n'))]),
      V.fila(https ? V.enlace('Ir al evento', e.url) : null, V.enlace('Mis avisos', BZ.URL_AJUSTES))] };
}

/** Lo que va al celular (lo arma `sw.js`): los mismos tipos de siempre, con `mio` */
export function empuje(e, est, ini) {
  const b = { v: 1, id: e.id, t: e.t, sv: e.sv, svn: e.svn, url: e.url, mio: 1 };
  if (est === 'cancelado') return Object.assign(b, { tipo: 'cancelado', ini: e.ini, por: 'mensaje' });
  if (est === 'pausado') return Object.assign(b, { tipo: 'estado', est: 'pausado', ini: e.ini, nueva: ini || 0 });
  if (est === 'sin' || est === 'hora') return Object.assign(b, { tipo: 'estado', est: 'atrasado', ini: e.ini, nueva: ini || 0 });
  return Object.assign(b, { tipo: 'antes', ini, mod: e.mod, cup: e.cup, pre: e.pre });
}

// ═══ la vuelta del vigía ═════════════════════════════════════════════════════
const cuerpoDe = (o, ev) => {
  const f = una(o, 'SELECT cuerpo, estado, cursor FROM avisos WHERE id = ?', ev);
  try { return f ? Object.assign(JSON.parse(f.cuerpo) || {}, { _cursor: f.cursor || 0 }) : null; } catch (e) { return null; }
};

/**
 * Cada minuto, después de `anotados()`. `H`: lo de bot/avisos.js que hace falta (`empujar`, `claveTurno`, `claveDeNombre`,
 * `muerta`, `DC`, `UA`). `g`: `{evs, por}` de `anotados()`, o null si no hay eventos cerca.
 */
export async function vuelta(o, g, H, ahora = Date.now()) {
  if (!encendido(o)) return null;
  const num = { avisos: 0, celular: 0, hilo: 0, correcciones: 0, sin_saber: 0, pedidos: 0 };
  // con la campana en pausa (Dashboard) no sale nada, tampoco una corrección: esperan
  if (o.pausada()) return num;
  await corregir(o, H, ahora, num);
  // ⏰ quien eligió 30 minutos o 1 hora en Ajustes (bot/gustos.js) lo recibe antes; los demás, a los 15 de siempre
  const conT = GU.conTiempo(o), masT = Math.max(0, ...Object.values(conT)) * MIN;
  for (const e0 of (g && g.evs) || []) {
    if (num.pedidos >= TOPE) break;
    const h = horaDe(o, e0.id, e0.ini);
    if (h.est !== 'ok' || !h.ini || ahora < h.ini - Math.max(ANTES, masT) || ahora > h.ini - YA_TARDE) continue;
    const pronto = ahora < h.ini - ANTES;
    // ⏸ el aviso de ESTE evento, en pausa desde Mods
    if (MA.avisoPausado(o, e0.id)) continue;
    const l0 = (g.por || {})[e0.id] || [];
    // 🚪 quien se bajó no está, y su lugar lo toma el que sigue
    const fuera = bajaron(l0, (o.inscLeidas || {})[e0.sv], (g.insc || []).filter((m) => m.sv === e0.sv), ahora);
    const l = l0.filter((y) => !fuera.has(y.autor + '|' + y.msg));
    const e = cuerpoDe(o, e0.id);
    if (!e) continue;
    const cup = /^\s*\d+\s*$/.test(String(e0.cup || '')) ? Number(e0.cup) : 0;
    // los suplentes no: todavía no tienen lugar. Si entran antes de que empiece, les llega en la vuelta siguiente
    // ⏰ con la hora contestada por el organizador (`hc`), quien se anotó antes no vio ninguna: a ése sí
    const lista = (cup ? l.slice(0, cup) : l).filter((y) => Number(y.msg) <= Math.max((pronto ? ahora : h.ini - ANTES) - MARGEN, e.hc || 0));
    if (!lista.length) continue;
    const mensajes = {};
    for (const y of l) (mensajes[y.autor] = mensajes[y.autor] || new Set()).add(y.msg);
    const idx = await o.indiceNombres(ahora);
    const ya = new Set(filas(o, 'SELECT quien FROM anotado WHERE ev = ?', e0.id).map((r) => r.quien));
    for (const y of lista) {
      const cuenta = String(idx[H.claveTurno(y.aka)] || '');
      const k = SNOW.test(y.autor) ? await o.perfilDe(y.autor, ahora) : '';
      let cc = '';
      if (cuenta && cuenta !== y.autor && y.cc) {
        const kc = await o.perfilDe(cuenta, ahora);
        try { cc = (JSON.parse((kc && o.persona('p:' + kc)) || '{}') || {}).cc || ''; } catch (x) { cc = ''; }
      }
      const q = deQuien(y, { k, mensajes: (mensajes[y.autor] || new Set()).size, cuenta, cc }, H.claveDeNombre);
      if (!q) { num.sin_saber++; continue; }
      if (ya.has(q.id) || noQuiere(o, q.id)) continue;
      if (pronto && !(conT[q.id] && ahora >= h.ini - conT[q.id] * MIN)) continue;
      const subs = GU.subsDe(o, q.id, 'turno', ahora);
      const hilo = una(o, 'SELECT 1 AS x FROM buzon_no WHERE quien = ?', q.id) ? '' : BZ.suHilo(o, { quien: q.id }, ahora).hilo || '';
      // ⚠️ la persona entera o nada: si no entra en el tope de este minuto, sale en el siguiente
      if (num.pedidos && num.pedidos + subs.length + (hilo ? 1 : 0) > TOPE) return cerrar(o, num, ahora);
      ya.add(q.id);
      const datos = JSON.stringify({ aka: y.aka, por: q.por });
      // 🔴 LA FILA, ANTES DE MANDAR: un reinicio a la mitad no lo repite
      o.sql.exec('INSERT OR IGNORE INTO anotado (ev, quien, ini, t, datos) VALUES (?, ?, ?, ?, ?)', e0.id, q.id, h.ini, ahora, datos);
      const r = await mandar(o, H, { quien: q.id, subs, hilo, e, est: 'ok', ini: h.ini, x: { aka: y.aka, por: q.por } }, ahora);
      num.pedidos += r.pedidos;
      // la red falló y no llegó a ninguno de los dos: se suelta y se prueba el minuto que viene
      if (r.red && !r.celular && !r.msg) {
        o.sql.exec('DELETE FROM anotado WHERE ev = ? AND quien = ?', e0.id, q.id);
        continue;
      }
      const c = campana(e, 'ok', h.ini);
      o.aBandeja(q.id, 'an:' + e0.id, TIPO, c.titulo, c.cuerpo, e.url || '', '', ahora);
      o.sql.exec('UPDATE anotado SET push = ?, hilo = ?, msg = ? WHERE ev = ? AND quien = ?', r.celular, r.msg ? hilo : '', r.msg, e0.id, q.id);
      num.avisos++; num.celular += r.celular ? 1 : 0; num.hilo += r.msg ? 1 : 0;
      if (num.pedidos >= TOPE) return cerrar(o, num, ahora);
    }
  }
  return cerrar(o, num, ahora);
}

/** Los números, sólo si pasó algo: el último y los de cada día (15), para mirar cuántos salen de verdad */
function cerrar(o, num, ahora) {
  if (num.avisos || num.correcciones) {
    const p = o.leer('anotado') || {}, dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ahora));
    const d = Object.assign({}, p.dias || {}), x = d[dia] || {};
    for (const k of ['avisos', 'celular', 'hilo', 'correcciones']) x[k] = (x[k] || 0) + num[k];
    d[dia] = x;
    o.guardar('anotado', { t: ahora, ultimo: num, dias: Object.fromEntries(Object.entries(d).sort().slice(-15)) });
  }
  return num;
}

/** El celular y el hilo de una persona. Con `msg`, edita ese mensaje en vez de mandar otro */
async function mandar(o, H, p, ahora) {
  const r = { celular: 0, msg: '', red: false, pedidos: 0 };
  if (p.subs.length) {
    r.pedidos += p.subs.length;
    const fin = p.ini ? p.ini - ahora : HORA;
    const es = await Promise.all(p.subs.map((s) => H.empujar(s, JSON.stringify(empuje(p.e, p.est, p.ini)),
      // el mismo `topic` que el aviso del evento: con el teléfono apagado le llega sólo el último
      { ttl: Math.max(60, Math.min(Math.floor(fin / 1000), 3600)), topic: 'ev' + String(p.e.id).replace(/\D/g, '').slice(-20) }, o.env, new Map())));
    es.forEach((s, i) => {
      if (s >= 200 && s < 300) r.celular++;
      else if (H.muerta(s)) o.sql.exec('DELETE FROM subs WHERE id = ?', p.subs[i].id);
      else if (s === 0 || s === 429 || s >= 500) r.red = true;
    });
  }
  if (p.hilo) {
    r.pedidos++;
    try {
      const f = await fetch(`${H.DC}/channels/${p.hilo}/messages` + (p.msg ? '/' + p.msg : ''), { method: p.msg ? 'PATCH' : 'POST',
        headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': H.UA, 'content-type': 'application/json' },
        // `nonce`: si la respuesta se perdió y se prueba de nuevo, Discord devuelve el mismo mensaje en vez de otro
        body: JSON.stringify(Object.assign(mensaje(p.quien, p.e, p.est, p.ini, p.x),
          p.msg ? {} : { nonce: (String(p.e.id).slice(-12) + String(p.quien).slice(-12)), enforce_nonce: true })) });
      if (f.ok) r.msg = String((await f.json()).id || p.msg || '');
      else if (f.status === 429 || f.status >= 500) r.red = true;
    } catch (e) { r.red = true; }
  }
  return r;
}

/** 🔁 Lo ya avisado que cambió: la hora se corrige y lo cancelado se dice, en el mismo mensaje. Nunca un segundo aviso */
async function corregir(o, H, ahora, num) {
  const hechos = filas(o, "SELECT * FROM anotado WHERE t > ? AND est != 'cancelado' ORDER BY ev", ahora - 12 * HORA);
  const visto = {};
  for (const f of hechos) {
    if (num.pedidos >= TOPE) return;
    const v = visto[f.ev] || (visto[f.ev] = (() => {
      const e = cuerpoDe(o, f.ev);
      return { e, h: e ? horaDe(o, f.ev, e.ini) : null };
    })());
    if (!v.e || !v.h) continue;
    // ya empezó (con la hora que se le dijo): no hay nada que corregir
    if (f.ini && ahora > f.ini + 30 * MIN) continue;
    const est = v.h.est !== 'ok' ? v.h.est : !v.h.ini ? 'sin' : 'hora';
    const igual = est === 'hora' ? Math.abs(v.h.ini - f.ini) < CAMBIO && (f.est === 'ok' || f.est === 'hora') : est === f.est && f.ini === (v.h.ini || 0);
    if (igual) continue;
    let x = {};
    try { x = JSON.parse(f.datos) || {}; } catch (e) { x = {}; }
    // al celular, salvo el que ya recibe la corrección general de ese servidor (`cx:`/`es:`, ver `lote()`): serían dos.
    // La del anuncio editado y la que el organizador cambió en su pregunta no las manda nadie más
    const general = v.h.de === 'estado';
    const subs = f.push ? filas(o, 'SELECT id, endpoint, p256dh, auth, svs FROM subs WHERE quien = ?', f.quien)
      .filter((s) => !(general && s.id <= v.e._cursor && (!s.svs || s.svs.includes('|' + v.e.sv + '|')))) : [];
    o.sql.exec('UPDATE anotado SET ini = ?, est = ? WHERE ev = ? AND quien = ?', v.h.ini || 0, est, f.ev, f.quien);
    const r = await mandar(o, H, { quien: f.quien, subs, hilo: f.msg ? f.hilo : '', msg: f.msg, e: v.e, est, ini: v.h.ini, x }, ahora);
    num.pedidos += r.pedidos;
    if (r.red && !r.celular && !r.msg) {
      o.sql.exec('UPDATE anotado SET ini = ?, est = ? WHERE ev = ? AND quien = ?', f.ini, f.est, f.ev, f.quien);
      continue;
    }
    const c = campana(v.e, est, v.h.ini);
    o.aBandeja(f.quien, 'an:' + f.ev, TIPO, c.titulo, c.cuerpo, v.e.url || '', '', ahora);
    num.correcciones++;
  }
}
