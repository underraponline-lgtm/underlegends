/**
 * 🔔 «AVÍSAME CUANDO ME TOQUE», POR PRIVADO Y A PEDIDO (26/12/2026).
 *
 * Dlx, 26/12/2026: *«que haya un botón que diga avísame cuando me toque… por DM, por notificaciones. Y creo que sí se puede,
 * porque básicamente el usuario ha presionado el botón»*. Y al aprobarlo: *«ese botón tendría que ser sticky para que no se vaya
 * abajo ni se pierda»*.
 *
 * CÓMO ANDA:
 *   · EL BOTÓN: un mensaje corto en el chat donde ya habla el bot en vivo (la misma regla y el mismo canal que `chatVivo()`), uno
 *     por evento. Sale cuando ya hay `MIN_ANOTADOS` anotados o cuando sale la llave, y se borra solo cuando termina.
 *   · ⬇️ SE QUEDA ABAJO (`TAPADO`, `CADA`): con `TAPADO` mensajes debajo se publica de nuevo al final, sin sonar, y se borra el
 *     viejo. Primero publica y después borra: si Discord no deja publicar, queda el que estaba (la misma forma que el panel de las
 *     salas de cypher, `bajar()` de bot/salas.js).
 *   · EL AVISO: lo manda `turnos()` de bot/avisos.js, que ya sabía a quién le toca. Dos privados por batalla como mucho: «Eres el
 *     próximo» y «¡Te toca!». A quien lo pidió le llegan AUNQUE esté en la llamada: lo pidió, y puede estar en otra pestaña.
 *   · Vale para ESE evento y nada más. Se saca con «Ya no me avises», en el mismo privado o en la respuesta del botón.
 *
 * 🔑 EL PRIVADO SALE SÓLO DE UNA FILA QUE CREÓ ESA PERSONA AL TOCAR (`rec_pedido`, clave `turno:<evento>`), y lo abre
 * bot/recordatorios.js, que es el único archivo que puede (herramientas/sin_dm.py). Acá no se escribe a nadie.
 *
 * 🔑 DE QUIÉN ES CADA NOMBRE: manda el índice de «te toca» (la Lista y los alias). A quien no está ahí —su primer evento— se lo
 * reconoce sólo si su nombre de Discord, o el de la única inscripción que mandó, es EXACTO al de la llave y ningún otro que lo
 * haya pedido lo comparte. Sirve sólo para este aviso: no toca ningún ranking.
 */
import * as V from './vista.js';
import * as REC from './recordatorios.js';

const MIN = 60 * 1000, HORA = 60 * MIN;
const SNOW = /^[0-9]{5,25}$/;
const SIN_AVISO = 1 << 12;

export const AJUSTE = 'turno_boton';
export const MIN_ANOTADOS = 3;
//: con cuántos mensajes debajo ya se perdió, y cada cuánto se mira como mucho (un pedido a Discord por canal con evento)
export const TAPADO = 5;
export const CADA = 2 * MIN;
//: antes de la llave: desde una hora antes de la hora del evento, hasta una hora y cuarto después
export const ANTES = 60 * MIN, DESPUES = 75 * MIN;
//: una llave que nadie toca en este rato terminó o se cortó (el mismo número que `LLAVE_QUIETA` de avisos.js)
const QUIETA = 40 * MIN;
//: cuánto espera un botón cuyo evento dejó de verse antes de irse (una vuelta con error no lo borra)
const GRACIA = 8 * MIN;
//: pedidos a Discord por vuelta
export const TOPE = 6;

export const TABLAS_QUIEN = ['turno_quien'];
const filas = (o, q, ...p) => o.sql.exec(q, ...p).toArray();
const una = (o, q, ...p) => filas(o, q, ...p)[0] || null;
const claveDe = (ev) => 'turno:' + ev;

export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS turno_boton (canal TEXT PRIMARY KEY, g TEXT NOT NULL, sv TEXT NOT NULL, ev TEXT NOT NULL, '
    + 'nombre TEXT NOT NULL, msg TEXT NOT NULL, t INTEGER NOT NULL, visto INTEGER NOT NULL, vivo INTEGER NOT NULL) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS turno_quien (ev TEXT NOT NULL, quien TEXT NOT NULL, claves TEXT NOT NULL, t INTEGER NOT NULL, '
    + 'PRIMARY KEY (ev, quien)) WITHOUT ROWID');
  REC.recTablas(sql);
}
export function olvidar(o, quien) {
  for (const t of TABLAS_QUIEN) o.sql.exec(`DELETE FROM ${t} WHERE quien = ?`, String(quien));
}
export function limpiar(o, ahora) {
  o.sql.exec('DELETE FROM turno_quien WHERE t < ?', ahora - 2 * 24 * HORA);
  o.sql.exec("DELETE FROM rec_pedido WHERE clave > 'turno:' AND clave < 'turno;' AND t < ?", ahora - 2 * 24 * HORA);
}
export const encendido = (o) => (o.ajustes() || {})[AJUSTE] !== false;

// ═══ los nombres ═════════════════════════════════════════════════════════════
/** «#3 | CREW | Valen» → las claves de cada parte y del nombre entero. Sin números sueltos ni pedazos de una o dos letras. */
export function clavesDe(nombres, claveTurno) {
  const out = new Set();
  for (const n of nombres || []) {
    const s = String(n || '');
    for (const p of [s].concat(s.split(/[|│┃丨·•]/))) {
      const c = claveTurno(p);
      if (c.length >= 3 && !/^\d+$/.test(c)) out.add(c);
    }
  }
  return [...out];
}
const leerJ = (t, d) => { try { return JSON.parse(t) || d; } catch (e) { return d; } };

/** El nombre de la única inscripción que mandó esa cuenta en ese evento, o ''. Quien anotó a varios es del staff: no se sabe. */
function inscripcionDe(o, ev, quien) {
  const l = (((o.anotadosPor || {}).por || {})[ev] || []).filter((y) => String(y.autor) === String(quien));
  return l.length === 1 ? String(l[0].aka || '') : '';
}

/** `idx` (el índice de «te toca») más los que lo pidieron en ese evento y no están ahí. Si dos comparten un nombre, ninguno. */
export function conPedidos(o, idx, ev, claveTurno) {
  const fs = ev ? filas(o, 'SELECT quien, claves FROM turno_quien WHERE ev = ?', ev) : [];
  if (!fs.length) return idx;
  const mas = {}, dos = new Set();
  const conocidos = new Set(Object.values(idx || {}).map(String));
  for (const f of fs) {
    // ⚠️ a quien la Lista ya conoce no se le suma otro nombre: su apodo de hoy podría ser el de otra persona
    if (conocidos.has(String(f.quien))) continue;
    const cs = new Set(leerJ(f.claves, []));
    for (const c of clavesDe([inscripcionDe(o, ev, f.quien)], claveTurno)) cs.add(c);
    for (const c of cs) {
      if ((idx || {})[c]) continue;
      if (mas[c] && mas[c] !== f.quien) dos.add(c); else mas[c] = f.quien;
    }
  }
  for (const c of dos) delete mas[c];
  return Object.keys(mas).length ? Object.assign({}, idx, mas) : idx;
}

// ═══ qué evento es cada llave ═════════════════════════════════════════════════
/** ¿Ya hay campeón? La última ronda es una sola batalla y tiene ganador. */
export function termino(L) {
  const rs = (L && L.rondas) || [];
  const b = ((rs[rs.length - 1] || {}).b || []).filter((x) => ((x && x[0]) || []).filter(Boolean).length >= 2);
  return b.length === 1 && !!b[0][1];
}
export const evDeLlave = (o, id) => ((o.leer('tb_ev') || {})[id] || [])[0] || '';

/**
 * Lo llama `chatVivo()` con las llaves ya armadas: `lista` = `[{id, g, sv, ed, pub, nombre, link, L}]`. Anota de qué evento es cada
 * una —el id de su anuncio; sin anuncio, el del botón que ya está en ese servidor; si no, el suyo— y eso NO cambia más: quien tocó
 * el botón al anotarse sigue anotado cuando sale la llave, y cuando el organizador la publica de nuevo.
 */
export function apuntar(o, lista, claveTurno, ahora = Date.now()) {
  const m = Object.assign({}, o.leer('tb_ev') || {});
  let cambio = false;
  const her = o.leer('chat_heredada') || {};
  const vivas = [];
  const orden = [...(lista || [])].sort((a, b) => (a.pub || 0) - (b.pub || 0));
  for (const x of orden) {
    if (!m[x.id]) {
      const link = (/\/(\d{5,25})\/*$/.exec(String(x.link || '')) || [])[1] || '';
      const tomados = new Set(orden.filter((y) => y.id !== x.id && m[y.id]).map((y) => m[y.id][0]));
      const p = una(o, 'SELECT ev FROM turno_boton WHERE g = ? AND vivo > ? ORDER BY vivo DESC LIMIT 1', String(x.g), ahora - 3 * HORA);
      const ev = link || (her.a === x.id && m[her.de] ? m[her.de][0] : '') || (p && !tomados.has(p.ev) ? p.ev : '') || String(x.id);
      m[x.id] = [ev, ahora];
      cambio = true;
    }
    const gente = {};
    for (const R of (x.L && x.L.rondas) || []) for (const b of R.b || []) for (const lado of (b && b[0]) || []) {
      for (const n of String(lado || '').split(/\s*[,+&]\s*/)) { const c = claveTurno(n); if (c) gente[c] = n; }
    }
    vivas.push({ ev: m[x.id][0], id: String(x.id), g: String(x.g), sv: x.sv, nombre: x.nombre, pub: x.pub || 0, gente,
      fin: termino(x.L) || ahora - (x.ed || 0) > QUIETA });
  }
  for (const k of Object.keys(m)) if (ahora - m[k][1] > 24 * HORA) { delete m[k]; cambio = true; }
  if (cambio) o.guardar('tb_ev', m);
  o.tbVivas = { t: ahora, l: vivas };
}

/** `{canal: {ev, g, sv, nombre}}` de los que tienen que tener botón ahora, y `fin`: los eventos que ya terminaron. */
async function pendientes(o, H, ahora) {
  const v = o.tbVivas && ahora - o.tbVivas.t <= 3 * MIN ? o.tbVivas.l : [];
  const fin = new Set(v.filter((x) => x.fin).map((x) => x.ev));
  for (const x of v) if (!x.fin) fin.delete(x.ev);
  const out = new Map();
  const poner = async (x, pisa) => {
    const canal = await canalVivo(o, x.sv, x.g, H, ahora);
    if (canal && (pisa || !out.has(canal))) out.set(canal, x);
  };
  // la llave más nueva manda sobre las otras del mismo chat
  for (const x of v.filter((y) => !y.fin).sort((a, b) => a.pub - b.pub)) await poner(x, true);
  const A = o.anotadosPor || {};
  for (const e of A.evs || []) {
    if (fin.has(e.id) || ahora < e.ini - ANTES || ahora > e.ini + DESPUES) continue;
    if (((A.por || {})[e.id] || []).length < MIN_ANOTADOS) continue;
    const g = (/\/channels\/(\d+)\//.exec(e.url || '') || [])[1] || '';
    if (g) await poner({ ev: String(e.id), g, sv: e.sv, nombre: e.n }, false);
  }
  return { out, fin };
}

/** El chat donde habla el bot en vivo en ese servidor, o ''. La misma regla que `chatVivo()`. */
async function canalVivo(o, sv, g, H, ahora) {
  const aj = o.ajustes() || {};
  const dash = (aj.en_vivo && typeof aj.en_vivo === 'object') ? aj.en_vivo : {};
  if (!g || dash[sv] === false) return '';
  const m = (o.cfgChat = o.cfgChat || new Map()).get(g);
  let c = m && ahora - m.t < 5 * MIN ? m.c : null;
  if (!c) {
    try { c = JSON.parse((await o.env.KV.get('cfg:' + g, { cacheTtl: 60 })) || '{}') || {}; } catch (e) { c = {}; }
    o.cfgChat.set(g, { c, t: ahora });
  }
  if (H.enSilencio({ silencio: c.silencio }, ahora)) return '';
  const canal = String(c.vivo || '') || (dash[sv] === true
    ? String((((o.leer('canales') || {}).generales || []).find((x) => x.g === g) || {}).id || '') : '');
  return SNOW.test(canal) && ahora >= (o.leer('chat_pausa:' + canal) || 0) ? canal : '';
}

// ═══ lo que se lee ═══════════════════════════════════════════════════════════
const esc = (s) => String(s || '').replace(/([\\*_~|`>\[\]#])/g, '\\$1').replace(/@/g, '@\u200b');

export function botonMsg(x) {
  const prox = /^[A-Z]{2,6}$/.test(String(x.sv || ''));
  return { flags: V.V2 | SIN_AVISO, allowed_mentions: { parse: [] }, components: [V.caja(V.COLOR.verde, [
    V.T('**¿Compites en ' + esc(String(x.nombre || 'este evento').slice(0, 80)) + '?**\nTe escribo por privado cuando seas el próximo y cuando te toque.'
      + (prox ? '\n¿Hoy no compites, o ya terminaste? Te aviso cuando anuncien el próximo.' : '')),
    V.fila(V.boton('Avísame cuando me toque', 'mtq:' + x.ev, 3, { emoji: { name: '🔔' } }),
      // 📣 Dlx, 26/12/2026: «al costado haya otro botón que diga avísame del próximo evento». Lo atiende bot/invitar_oyentes.js
      prox ? V.boton('Avísame del próximo evento', 'inv:av:' + x.sv, 2, { emoji: { name: '📣' } }) : null)])] };
}

/** El privado. `tipo`: `sigue` · `ahora`; `contra`: los otros lados; `enVoz`: ya está en la llamada. */
export function privadoMsg(d) {
  const ya = d.tipo === 'ahora';
  const L = ['### ' + (ya ? '🎤 ¡Te toca!' : '⏳ Eres el próximo'),
    '**' + esc(String(d.nombre || 'Tu evento').slice(0, 80)) + '**' + (d.sv ? ' · ' + esc(d.sv) : ''),
    (d.contra ? 'Rapeas contra **' + esc(String(d.contra).slice(0, 200)) + '**' : 'Es tu batalla') + (d.ronda ? ' (' + esc(d.ronda) + ')' : '') + '.',
    ya ? (d.enVoz ? 'Ya estás en la llamada: prepárate.' : 'Entra a la llamada: si no llegas, el organizador te puede reemplazar.')
      : (d.enVoz ? 'Va después de la batalla de ahora.' : 'Va después de la batalla de ahora. Ve entrando a la llamada.')];
  return { flags: V.V2, allowed_mentions: { parse: [] }, components: [V.caja(ya ? V.COLOR.mag : V.COLOR.amar, [V.T(L.join('\n')),
    V.fila(/^https:\/\//.test(String(d.url || '')) ? V.enlace('Ver la llave', d.url) : null, V.boton('Ya no me avises', 'mtq:no-' + d.ev))])] };
}

/** Lo que contesta el botón, sólo para quien lo tocó. */
export function respuesta(j) {
  const e = (j && j.estado) || '';
  if (e === 'quitado') return V.avisoMsg('🔕 Listo, ya no te aviso en este evento.');
  if (e === 'no_esta') return V.avisoMsg('Ese evento ya terminó. En el próximo vas a ver el botón de nuevo.');
  if (e !== 'puesto' && e !== 'ya') return V.avisoMsg('No pude anotarte el aviso: prueba de nuevo.');
  return V.avisoMsg('🔔 **' + (e === 'ya' ? 'Ya lo tenías puesto.' : 'Listo.') + '** Te escribo por privado cuando seas el próximo y cuando te toque en **'
    + esc(String(j.nombre || 'este evento').slice(0, 80)) + '**.\n'
    + (j.como ? 'Estás como **' + esc(j.como) + '**.\n'
      : 'Todavía no te veo en la lista. Si te anotaste con otro nombre, dile al organizador que ponga el de tu Discord.\n')
    + '-# Vale sólo para este evento. Si no te llega, activa los mensajes directos: toca el nombre del servidor → Privacidad → Mensajes directos.',
  [V.boton('Ya no me avises', 'mtq:no-' + j.ev)]);
}

// ═══ lo que se toca ══════════════════════════════════════════════════════════
/** `/turno-pedir`: `{ev, quien, nombres, quitar}`. Tocar dos veces NO lo saca: para eso está «Ya no me avises». */
export async function pedir(o, d, claveTurno, ahora = Date.now()) {
  const ev = String((d && d.ev) || ''), quien = String((d && d.quien) || '');
  if (!SNOW.test(ev) || !SNOW.test(quien)) return { error: 'faltan datos' };
  const puesto = REC.pidio(o, claveDe(ev), quien);
  if (d.quitar) {
    if (puesto) REC.alternar(o, claveDe(ev), quien, ahora);
    olvidarEv(o, ev, quien);
    return { estado: 'quitado', ev };
  }
  const b = una(o, 'SELECT nombre FROM turno_boton WHERE ev = ?', ev);
  if (!b) return { estado: 'no_esta', ev };
  if (!puesto) REC.alternar(o, claveDe(ev), quien, ahora);
  // si antes no se le pudo escribir (tenía los privados cerrados), tocar de nuevo lo vuelve a probar
  else REC.reabrir(o, claveDe(ev), quien);
  o.sql.exec('INSERT OR REPLACE INTO turno_quien (ev, quien, claves, t) VALUES (?, ?, ?, ?)', ev, quien,
    JSON.stringify(clavesDe((d.nombres || []).slice(0, 4).map((n) => String(n || '').slice(0, 80)), claveTurno).slice(0, 12)), ahora);
  const idx = conPedidos(o, await o.indiceNombres(ahora), ev, claveTurno);
  let como = '';
  for (const x of (o.tbVivas || {}).l || []) {
    if (x.ev === ev) for (const [c, n] of Object.entries(x.gente)) if (!como && String(idx[c] || '') === quien) como = n;
  }
  if (!como) {
    const y = (((o.anotadosPor || {}).por || {})[ev] || []).find((z) => String(idx[claveTurno(z.aka)] || '') === quien);
    como = y ? String(y.aka) : '';
  }
  return { estado: puesto ? 'ya' : 'puesto', ev, nombre: b.nombre, como };
}
function olvidarEv(o, ev, quien) { o.sql.exec('DELETE FROM turno_quien WHERE ev = ? AND quien = ?', ev, quien); }

/** ¿Pidió el aviso de esta llave, y se le puede escribir? Devuelve la clave de `rec_pedido`, o ''. */
export function pide(o, ev, did) {
  return ev && encendido(o) && REC.espera(o, claveDe(ev), did) ? claveDe(ev) : '';
}

// ═══ la vuelta del vigía ═════════════════════════════════════════════════════
const pedido = (o, H, ruta, metodo = 'GET', cuerpo) => fetch(H.DC + ruta, { method: metodo,
  headers: Object.assign({ Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': H.UA }, cuerpo ? { 'content-type': 'application/json' } : {}),
  body: cuerpo ? JSON.stringify(cuerpo) : undefined });

/** Cada minuto, después de `anotados()`. Devuelve `{puestos, bajados, sacados, pedidos}`. `H`: `{DC, UA, enSilencio, sinPermiso}`. */
export async function vuelta(o, H, ahora = Date.now()) {
  const num = { puestos: 0, bajados: 0, sacados: 0, pedidos: 0 };
  if (!o.env || !o.env.DISCORD_TOKEN) return num;
  const hay = new Map(filas(o, 'SELECT * FROM turno_boton').map((f) => [f.canal, f]));
  const si = encendido(o);
  // 🌙 en el horario de silencio no se publica nada nuevo, y lo que está se queda
  if (si && H.enSilencio(o.ajustes() || {}, ahora)) return num;
  const { out, fin } = si ? await pendientes(o, H, ahora) : { out: new Map(), fin: new Set() };
  const sacar = async (canal, msg) => {
    num.pedidos++;
    try { const r = await pedido(o, H, `/channels/${canal}/messages/${msg}`, 'DELETE'); return r.ok || r.status === 404 || r.status === 403; } catch (e) { return false; }
  };
  for (const [canal, f] of hay) {
    if (num.pedidos >= TOPE) return num;
    const x = out.get(canal);
    if (x && x.ev === f.ev) { o.sql.exec('UPDATE turno_boton SET vivo = ? WHERE canal = ?', ahora, canal); continue; }
    if (x || (si && !fin.has(f.ev) && ahora - f.vivo < GRACIA)) continue;
    if (await sacar(canal, f.msg)) { o.sql.exec('DELETE FROM turno_boton WHERE canal = ?', canal); num.sacados++; }
  }
  for (const [canal, x] of out) {
    if (num.pedidos + 3 > TOPE) break;
    const f = hay.get(canal), mismo = !!f && f.ev === x.ev;
    if (mismo) {
      if (ahora - Math.max(f.t, f.visto) < CADA - 5000) continue;
      num.pedidos++;
      let abajo = [];
      try {
        const r = await pedido(o, H, `/channels/${canal}/messages?after=${f.msg}&limit=${TAPADO}`);
        abajo = r.ok ? await r.json() : [];
      } catch (e) { abajo = []; }
      o.sql.exec('UPDATE turno_boton SET visto = ? WHERE canal = ?', ahora, canal);
      if (!Array.isArray(abajo) || abajo.length < TAPADO) continue;
    }
    num.pedidos++;
    let r = null, id = '';
    try { r = await pedido(o, H, `/channels/${canal}/messages`, 'POST', botonMsg(x)); id = r.ok ? String((await r.json()).id || '') : ''; } catch (e) { r = null; }
    if (!id) { if (r && r.status === 403 && H.sinPermiso) await H.sinPermiso(x.sv, canal, r.status, ahora); continue; }
    o.sql.exec('INSERT OR REPLACE INTO turno_boton (canal, g, sv, ev, nombre, msg, t, visto, vivo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      canal, x.g, x.sv, x.ev, String(x.nombre || ''), id, ahora, ahora, ahora);
    if (mismo) num.bajados++; else num.puestos++;
    if (f) await sacar(canal, f.msg);
  }
  return num;
}
