/**
 * 📅 LOS EVENTOS PROGRAMADOS QUE CREA CADA SERVIDOR (26/12/2026, Dlx: «dale hazlo», a que el bot los lea para que el aviso
 * salga sin que el organizador haga nada más).
 *
 * De dónde sale: Cypherhood hizo su NAVIDAD FREESTYLE RAP BATTLE el 26/12 sin publicar un anuncio. Creó el evento programado
 * de Discord a las 7:32 PM, abrió inscripciones 13 minutos después y empezó 8:30 PM. Como el bot sólo leía canales, a sus
 * anotados no les llegó el aviso de 15 minutos y el evento no salió en la página.
 *
 * 🔑 QUÉ HACE CON CADA UNO (`vuelta()`):
 *   · es el mismo de un anuncio SIN HORA → le pone la hora (`HR.ponerHora()`), como si la hubiera contestado el organizador;
 *   · es el mismo de un anuncio con hora → nada: ya está;
 *   · no hay anuncio → el evento programado ES el anuncio (`o.anunciar()`, lo mismo que hace uno de un canal), desde
 *     `AVISA` antes de empezar. Antes de eso ya está en el calendario (`paraCiclo()`, que lee `bot/agenda.py`);
 *   · es un duelo («KYSS 🆚 SIETEPO», Snake Rap) → sólo el calendario: no hay a qué anotarse.
 *
 * ⚠️ ANTE LA DUDA, NO SUENA. Si ese servidor tiene otro anuncio para esas horas y no se sabe si es el mismo, no se avisa:
 * dos avisos del mismo evento es peor que uno que ya salió. Y lo que no parece una competencia (`esCompe()`) no se anuncia.
 * ⚠️ NO SE LEEN LOS NUESTROS: `eventosDiscord()` crea eventos programados con cada anuncio (`ev_discord`).
 * ⚡ Dos pedidos a Discord por minuto como mucho: el servidor que lo necesita ya, y el que hace más que no se mira.
 *
 * Se apaga por servidor con `leer_programados` = `{"SV": false}` (Dashboard → Servidores).
 */
import * as HR from './hora.js';

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const SNOW = /^[0-9]{5,25}$/;

export const AJUSTE = 'leer_programados';
//: cada cuánto se mira un servidor, y el que tiene un anuncio sin hora o un evento por empezar
export const CADA = 10 * MIN, URGENTE = 3 * MIN;
//: desde cuánto antes de empezar suena, y lo que se espera por si publican el anuncio enseguida
export const AVISA = 3 * HORA, ESPERA = 10 * MIN;
//: con menos de esto para empezar no se espera más
const YA = 40 * MIN;
//: a esta distancia, con una palabra del nombre en común, son el mismo evento (`MISMO_H` de bot/agenda.py)
export const MISMO = 3 * HORA;
//: y a ésta, sin nada en común, podría serlo: no se avisa
const DUDA = 90 * MIN;

const filas = (o, q, ...p) => o.sql.exec(q, ...p).toArray();
const una = (o, q, ...p) => filas(o, q, ...p)[0] || null;

// estado: 0 en espera · 1 anunciado por sí solo · 2 lo borraron · 3 ya pasó · 4 es el de un anuncio (`av`)
export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS programado (id TEXT PRIMARY KEY, sv TEXT NOT NULL, g TEXT NOT NULL, nombre TEXT NOT NULL, ' +
    "ini INTEGER NOT NULL, autor TEXT NOT NULL DEFAULT '', autor_n TEXT NOT NULL DEFAULT '', compe INTEGER NOT NULL, duelo INTEGER NOT NULL, " +
    "creado INTEGER NOT NULL, visto INTEGER NOT NULL, faltas INTEGER NOT NULL DEFAULT 0, estado INTEGER NOT NULL DEFAULT 0, " +
    "av TEXT NOT NULL DEFAULT '') WITHOUT ROWID");
}
export function limpiar(o, ahora) { o.sql.exec('DELETE FROM programado WHERE ini < ?', ahora - 30 * DIA); }
/** 🗑️ El evento es del servidor y se queda; quién lo creó, no */
export function olvidar(o, quien) { o.sql.exec("UPDATE programado SET autor = '', autor_n = '' WHERE autor = ?", String(quien)); }

export const prendido = (o, sv) => ((o.ajustes() || {})[AJUSTE] || {})[sv] !== false;

// ═══ el nombre ═══════════════════════════════════════════════════════════════
const llano = (s) => String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase();
const ES = /BATALL|BATTLE|FREESTYL|\bRAP|\bCOPA\b|TORNEO|\bLIGA\b|LEAGUE|COMPE|\b\d\s?V\s?S?\s?\d\b|JORNADA|CAMPEONATO|CHAMPION|CLASIFICATORI|INSCRIPCI|\bDUELO|FMS/;
//: un torneo de esto no es de la Liga, diga lo que diga
const OTRO = /PELICULA|\bPELI|MOVIE|KARAOKE|MINECRAFT|ROBLOX|AMONG US|FORTNITE|VALORANT|FREE FIRE|CLASH|\bFIFA\b|FUTBOL|AJEDREZ/;
const NO_ES = /SORTEO|REUNION|ENTREVISTA|PODCAST|CUMPLE|\bCYPHER\b|\bTALLER|\bCLASES?\b|ESCUCHA|LANZAMIENTO|ESTRENO/;
const VS = /🆚|\bVS\b/;
export const esDuelo = (nombre) => VS.test(llano(nombre)) && !/\b\d\s?V\s?S?\s?\d\b/.test(llano(nombre));
export function esCompe(nombre, desc) {
  const n = llano(nombre);
  if (OTRO.test(n)) return false;
  // el cypher suelto no se inscribe; una batalla que además lo dice, sí
  if (NO_ES.test(n) && !/BATALL|BATTLE|TORNEO|COMPE/.test(n)) return false;
  return VS.test(n) || ES.test(n) || /BATALL|TORNEO|COMPE|INSCRIPCI|\bCUPOS\b|MODALIDAD/.test(llano(desc));
}
const GENERICAS = new Set(['VOLUMEN', 'FECHA', 'EDICION', 'COPA', 'TORNEO', 'EVENTO', 'BATALLA', 'BATALLAS', 'BATTLE', 'LIGA', 'FREE',
  'FREESTYLE', 'GRAN', 'FINAL', 'COMPETENCIA', 'COMPE']);
const palabras = (s) => new Set((llano(s).match(/[A-Z0-9]+/g) || []).filter((w) => w.length >= 4 && !GENERICAS.has(w) && !/^\d+$/.test(w)));
const numeros = (s) => (llano(s).replace(/\b\d\s?V\s?S?\s?\d\b/g, ' ').match(/\d+/g) || []).map(Number);
const pelado = (s) => llano(s).replace(/[^\p{L}\p{N}]/gu, '');
/** ¿Dicen el mismo evento? «VOL 11» no es «VOL 12» */
export function mismo(a, b) {
  if (pelado(a) && pelado(a) === pelado(b)) return true;
  const na = numeros(a), nb = numeros(b);
  if (na.length && nb.length && !na.some((x) => nb.includes(x))) return false;
  const pb = palabras(b);
  return [...palabras(a)].some((w) => pb.has(w));
}

const msDe = (id) => Number((BigInt(id) >> 22n) + 1420070400000n);
/**
 * El id con que se anuncia. Es el del evento, salvo que se haya creado más de un día antes o se repita: las inscripciones
 * cuentan desde la hora que dice el id (`msDeId()` en `anotados()`), y las de otros eventos entrarían en éste.
 */
export function idAviso(id, ini, repite) {
  if (!repite && msDe(id) >= ini - DIA) return String(id);
  return String((BigInt(ini - DIA) - 1420070400000n << 22n) | (BigInt(id) & 0x3fffffn));
}
export const enlace = (g, id) => `https://discord.com/events/${g}/${id}`;

// ═══ con los anuncios ════════════════════════════════════════════════════════
const cancelado = (o, id) => !!una(o, "SELECT 1 AS x FROM cancelados WHERE id = ? UNION SELECT 1 FROM estados WHERE evento = ? AND tipo = 'cancelado'", id, id);
function anunciosDe(o, sv) {
  return o.avisosTodos().filter((r) => r.sv === sv && r.estado !== 2 && !r.id.includes(':')).map((r) => {
    let c = {};
    try { c = JSON.parse(r.cuerpo) || {}; } catch (e) { c = {}; }
    return { id: r.id, creado: r.creado, t: c.t || '', ini: c.ini == null ? null : c.ini, tipo: c.tipo, dc: !!c.dc, hc: c.hc || 0 };
  }).filter((a) => a.tipo === 'evento');
}
const autorDe = (o, a) => String((una(o, 'SELECT autor FROM anuncio_autor WHERE id = ? UNION SELECT autor FROM hora_ped WHERE ev = ?', a.id, a.id) || {}).autor || '');
/** `{a}` el anuncio de este evento · `{duda: true}` hay otro que podría serlo · `{}` ninguno */
export function emparejar(o, f, l, ahora) {
  let duda = false;
  for (const a of l) {
    if (a.dc) continue;
    const suyo = () => !!f.autor && autorDe(o, a) === f.autor;
    if (a.ini == null) {
      if (cancelado(o, a.id)) continue;
      if (ahora - a.creado < DIA && (mismo(f.nombre, a.t) || (suyo() && f.ini - a.creado < DIA))) return { a };
      if (ahora - a.creado < 2 * HORA) duda = true;
    } else if (Math.abs(a.ini - f.ini) <= MISMO) {
      if (mismo(f.nombre, a.t) || suyo()) return { a };
      if (Math.abs(a.ini - f.ini) <= DUDA && !cancelado(o, a.id)) duda = true;
    }
  }
  return duda ? { duda: true } : {};
}

/** La fila que `HR.ponerHora()` necesita: donde no se le pregunta la hora a nadie, no hay */
const pedido = (o, ev, f, url, ahora) => o.sql.exec("INSERT OR IGNORE INTO hora_ped (ev, sv, g, canal, autor, nombre, url, pub, estado, por, t) VALUES (?, ?, ?, '', ?, ?, ?, ?, 3, 'dc', ?)",
  ev, f.sv, f.g, f.autor, f.nombre.slice(0, 100), url, ahora, ahora);
function ponerHora(o, ev, f, url, H, ahora) {
  const h = una(o, 'SELECT estado, por, ini FROM hora_ped WHERE ev = ?', ev);
  // lo que contestó el organizador vale más que el evento
  if (h && h.estado === 2 && (h.por !== 'dc' || Math.abs(h.ini - f.ini) < MIN)) return false;
  if (!h) pedido(o, ev, f, url, ahora);
  return !!HR.ponerHora(o, ev, f.ini, { quien: '', por: 'dc' }, H, ahora).ok;
}

/** Lo llama `anotar()`: publicaron el anuncio DESPUÉS de que el evento programado ya se avisó. El id de aquel aviso, o '' */
export function yaSalio(o, sv, nombre, ini, m, H, ahora) {
  const au = String((m.author && m.author.id) || '');
  const f = filas(o, 'SELECT * FROM programado WHERE sv = ? AND estado = 1 AND ini > ?', sv, ahora - MISMO)
    .find((x) => (ini == null || Math.abs(x.ini - ini) <= MISMO) && (mismo(x.nombre, nombre) || (x.autor && x.autor === au)));
  if (!f) return '';
  // desde acá manda el anuncio: el enlace lleva a él, y borrar el evento programado ya no cancela nada
  o.sql.exec('UPDATE programado SET estado = 4 WHERE id = ?', f.id);
  if (ini != null && Math.abs(ini - f.ini) >= MIN) HR.ponerHora(o, f.av, ini, { quien: '', por: 'anuncio' }, H, ahora);
  return f.av;
}
/** ¿Ese servidor ya hizo su propio evento programado para este anuncio? Entonces no se crea otro (`eventosDiscord()`) */
export const yaTiene = (o, sv, nombre, ini) => filas(o, 'SELECT nombre, ini FROM programado WHERE sv = ? AND estado IN (0, 1, 4)', sv)
  .some((x) => Math.abs(x.ini - ini) <= MISMO && mismo(x.nombre, nombre));
/** Para `cancelaciones()`: el evento de ese enlace ya no está en el servidor */
export function borrado(o, url) {
  const p = /\/events\/\d+\/(\d+)/.exec(String(url || ''));
  return !!p && !!una(o, 'SELECT 1 AS x FROM programado WHERE id = ? AND estado = 2', p[1]);
}

// ═══ lo que trae Discord ═════════════════════════════════════════════════════
export function procesar(o, s, lista, H, ahora) {
  const nuestros = new Set(filas(o, "SELECT ev FROM ev_discord WHERE g = ? AND ev != ''", String(s.g)).map((x) => x.ev));
  const yo = String((o.leer('canales') || {}).yo || '');
  const vivos = (lista || []).filter((e) => e && SNOW.test(String(e.id || '')) && e.status !== 3 && e.status !== 4
    && String(e.creator_id || '') !== yo && !nuestros.has(String(e.id)));
  const ids = new Set(vivos.map((e) => String(e.id)));
  const previas = filas(o, 'SELECT * FROM programado WHERE sv = ? AND estado IN (0, 1, 4)', s.sv);
  for (const e of vivos) {
    const id = String(e.id), ini = Math.round(Date.parse(e.scheduled_start_time) / 1000) * 1000;
    // «KYSS 🆚 SIETEPO»: el lector de títulos saca los adornos de las puntas y el del medio se lee
    const nombre = H.titulo(String(e.name || '').replace(/\s*🆚\uFE0F?\s*/gu, ' vs ')).slice(0, 80);
    if (!Number.isFinite(ini) || !nombre) continue;
    const f = una(o, 'SELECT * FROM programado WHERE id = ?', id);
    if (!f) {
      const autor = SNOW.test(String(e.creator_id || '')) && !o.esBaja(String(e.creator_id)) ? String(e.creator_id) : '';
      const u = (autor && e.creator) || {};
      // 🔁 lo borraron y lo crearon otra vez: es el mismo, con su aviso
      const x = previas.find((p) => !ids.has(p.id) && p.ini > ahora - HORA && pelado(p.nombre) === pelado(nombre));
      const av = (x && x.av) || idAviso(id, ini, !!e.recurrence_rule);
      o.sql.exec('INSERT INTO programado (id, sv, g, nombre, ini, autor, autor_n, compe, duelo, creado, visto, estado, av) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, s.sv, String(s.g), nombre, ini, autor, String(u.global_name || u.username || '').slice(0, 60), esCompe(nombre, e.description) ? 1 : 0,
        esDuelo(nombre) ? 1 : 0, msDe(id), ahora, x ? x.estado : ini < ahora - 30 * MIN ? 3 : 0, av);
      if (!x) continue;
      o.sql.exec('DELETE FROM programado WHERE id = ?', x.id);
      if (x.estado === 1) {
        for (const k of [av, av + ':antes']) {
          const r = una(o, 'SELECT cuerpo FROM avisos WHERE id = ?', k);
          if (r) o.sql.exec('UPDATE avisos SET cuerpo = ? WHERE id = ?', JSON.stringify(Object.assign(JSON.parse(r.cuerpo), { url: enlace(s.g, id) })), k);
        }
      }
      if (x.estado !== 0 && Math.abs(x.ini - ini) >= MIN) ponerHora(o, av, { sv: s.sv, g: String(s.g), autor, nombre, ini }, enlace(s.g, id), H, ahora);
      continue;
    }
    if (f.faltas) o.sql.exec('UPDATE programado SET faltas = 0 WHERE id = ?', id);
    if (Math.abs(f.ini - ini) >= MIN) {
      // 🔁 el que se repite: pasó una fecha y Discord ya muestra la siguiente. Es otro evento
      if (f.ini < ahora && ini - f.ini > 12 * HORA) {
        o.sql.exec("UPDATE programado SET ini = ?, nombre = ?, visto = ?, estado = 0, av = ? WHERE id = ?", ini, nombre, ahora, idAviso(id, ini, true), id);
        continue;
      }
      o.sql.exec('UPDATE programado SET ini = ? WHERE id = ?', ini, id);
      if (f.estado === 1 || f.estado === 4) ponerHora(o, f.av, Object.assign({}, f, { ini }), enlace(s.g, id), H, ahora);
    }
    if (f.nombre !== nombre && f.estado === 0) {
      o.sql.exec('UPDATE programado SET nombre = ?, compe = ?, duelo = ? WHERE id = ?', nombre, esCompe(nombre, e.description) ? 1 : 0, esDuelo(nombre) ? 1 : 0, id);
    }
  }
  // 🗑️ el que ya no está. Dos veces seguidas: una respuesta a medias de Discord no cancela un evento
  for (const f of previas) {
    if (ids.has(f.id) || !una(o, 'SELECT 1 AS x FROM programado WHERE id = ?', f.id)) continue;
    if (f.ini <= ahora) { if (f.estado === 0) o.sql.exec('UPDATE programado SET estado = 3 WHERE id = ?', f.id); continue; }
    o.sql.exec('UPDATE programado SET faltas = faltas + 1, estado = CASE WHEN faltas >= 1 THEN 2 ELSE estado END WHERE id = ?', f.id);
  }
}

/** Cada evento en espera: a su anuncio, a sonar o a seguir esperando. Devuelve cuántos se anunciaron */
export function repartir(o, svs, H, ahora) {
  let n = 0;
  for (const f of filas(o, 'SELECT * FROM programado WHERE estado = 0 ORDER BY ini')) {
    const s = svs.get(f.sv);
    if (!s) continue;
    if (f.ini < ahora - H.GRACIA) { o.sql.exec('UPDATE programado SET estado = 3 WHERE id = ?', f.id); continue; }
    const r = emparejar(o, f, anunciosDe(o, f.sv), ahora);
    if (r.a) {
      if (r.a.ini == null) ponerHora(o, r.a.id, f, enlace(f.g, f.id), H, ahora);
      o.sql.exec('UPDATE programado SET estado = 4, av = ? WHERE id = ?', r.a.id, f.id);
      continue;
    }
    if (r.duda || !f.compe || f.duelo || f.ini - ahora > AVISA || (ahora - f.visto < ESPERA && f.ini - ahora > YA)) continue;
    anunciar(o, f, s, H, ahora);
    n++;
  }
  return n;
}
function anunciar(o, f, s, H, ahora) {
  const url = enlace(f.g, f.id);
  // 🔴 LA FILA, ANTES: un reinicio a la mitad no avisa dos veces
  o.sql.exec('UPDATE programado SET estado = 1 WHERE id = ?', f.id);
  o.sql.exec('INSERT OR REPLACE INTO claves (clave, id, t) VALUES (?, ?, ?)', H.clavesEvento(f.nombre, f.ini).guardar, f.av, ahora);
  pedido(o, f.av, f, url, ahora);
  // `hc`: la hora no sale de un mensaje, así que se puede corregir (`HR.ponerHora()`). `dc`: salió de un evento programado
  const cuerpo = { v: 1, tipo: 'evento', id: f.av, t: f.nombre, sv: f.sv, svn: s.svn || f.sv, ini: f.ini, mod: '', cup: '', pre: '', url, hc: ahora, dc: 1 };
  o.anunciar({ id: f.av, author: { id: f.autor, global_name: f.autor_n }, timestamp: new Date(ahora).toISOString(), content: '' },
    { id: '', sv: f.sv, svn: s.svn || f.sv, g: f.g }, { nombre: f.nombre, organizador: '' }, f.ini, cuerpo, ahora);
}

// ═══ la vuelta del vigía ═════════════════════════════════════════════════════
/** A quién se le pregunta en este minuto: el que lo necesita ya, y el que hace más que no se mira */
export function aMirar(o, gs, ult, ahora) {
  const urge = new Set(filas(o, 'SELECT DISTINCT sv FROM programado WHERE estado IN (0, 1, 4) AND ini > ? AND ini < ?', ahora - 10 * MIN, ahora + 2 * HORA).map((x) => x.sv));
  for (const s of gs) if (!urge.has(s.sv) && anunciosDe(o, s.sv).some((a) => a.ini == null && ahora - a.creado < 2 * HORA)) urge.add(s.sv);
  const hace = (s) => ahora - (ult[s.g] || 0);
  const orden = [...gs].sort((a, b) => hace(b) - hace(a));
  const u = orden.find((s) => urge.has(s.sv) && hace(s) >= URGENTE);
  const r = orden.find((s) => s !== u && hace(s) >= CADA);
  return [u, r].filter(Boolean);
}
export async function vuelta(o, H, ahora = Date.now()) {
  const gs = ((o.leer('canales') || {}).guilds || []).filter((s) => s && s.g && prendido(o, s.sv));
  if (!gs.length) return 0;
  const st = o.leer('programados') || {}, ult = st.ult || {}, err = st.err || {};
  const van = aMirar(o, gs, ult, ahora);
  for (const s of van) {
    let r = null, j = null;
    try {
      r = await fetch(`${H.DC}/guilds/${s.g}/scheduled-events`, { headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': H.UA } });
      j = r.status === 200 ? await r.json() : null;
    } catch (e) { r = null; }
    ult[s.g] = ahora;
    if (Array.isArray(j)) { delete err[s.sv]; procesar(o, s, j, H, ahora); } else err[s.sv] = (r && r.status) || 0;
  }
  const n = repartir(o, new Map(gs.map((s) => [s.sv, s])), H, ahora);
  if (van.length) o.guardar('programados', { t: ahora, ult, err, sonaron: n ? { t: ahora, n } : st.sonaron });
  return n;
}

/** Para el ciclo (`bot/agenda.py`): lo que no tiene un anuncio en un canal. Sin quién lo creó: el repo es público */
export const paraCiclo = (o, ahora = Date.now()) => filas(o, 'SELECT av AS id, id AS ev, sv, g, nombre, ini, duelo, creado AS t FROM programado ' +
  'WHERE compe = 1 AND estado IN (0, 1, 3) AND ini > ? ORDER BY ini', ahora - 30 * DIA);
/** Las cuentas, sin nadie con nombre */
export function cuentas(o) {
  const st = o.leer('programados') || {}, por = {};
  for (const x of filas(o, 'SELECT estado, COUNT(*) AS n FROM programado GROUP BY estado')) por[x.estado] = x.n;
  return { t: st.t || 0, servidores: Object.keys(st.ult || {}).length, err: st.err || {}, sonaron: st.sonaron || null, por };
}
