// ⚙️ LO QUE CADA QUIEN ELIGE DE SU CUENTA (28/12/2026): quién te reta y quién te comenta, a quién bloqueaste, si buscas dupla,
// qué te suena en el celular y a qué hora no, tus dispositivos abiertos y una copia de lo que guardamos de ti.
//   · 🔒 a quien bloqueas no se le avisa: al retarte o comentarte ve lo mismo que con quien no recibe retos. La lista es tuya
//   · 🔔 callar algo apaga el toque del celular, no la bandeja: lo que pasó sigue en «Avisos»
//   · 🤝 la lista de duplas es pública (sale tu nombre) y se cae sola a los 30 días sin volver a prenderla
export const TABLAS_QUIEN = ['gustos', 'bloqueo'];
export const BLOQUEOS = 100;
export const DUPLA_DIAS = 30;
const DIA = 86400000;
export const TIPOS = ['turno', 'result', 'reto', 'social', 'seguidos', 'liga', 'drops'];
const OPC = { retan: ['t', 's', 'n'], comentan: ['t', 's', 'n'], hora: ['tar', 'noc', 'mad', 'dep'], callar: ['n', 'noche', 'toca'], antes: [15, 30, 60] };
const SINO = ['dupla', 'entran'].concat(TIPOS.map((t) => 'av_' + t));
export const BASE = { retan: 't', comentan: 't', hora: 'dep', callar: 'n', antes: 15, dupla: false, entran: true, av_turno: true, av_result: true, av_reto: true, av_social: true, av_seguidos: true, av_liga: true, av_drops: true };
const ID = /^[0-9]{5,25}$/;
// la misma forma que `claveValida()` de avisos.js
export const claveBuena = (k) => typeof k === 'string' && k.length >= 1 && k.length <= 60 && /^[\p{L}\p{N}][\p{L}\p{N}-]*$/u.test(k);

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS gustos (quien TEXT PRIMARY KEY, j TEXT NOT NULL DEFAULT '{}', k TEXT NOT NULL DEFAULT '', dupla INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL)");
  sql.exec('CREATE TABLE IF NOT EXISTS bloqueo (quien TEXT NOT NULL, k TEXT NOT NULL, n TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (quien, k)) WITHOUT ROWID');
}
const fila = (o, quien) => o.sql.exec('SELECT j FROM gustos WHERE quien = ?', String(quien)).toArray()[0];
export function deQuien(o, quien) {
  let j = {};
  try { const f = fila(o, quien); j = f ? JSON.parse(f.j) || {} : {}; } catch (e) { j = {}; }
  return Object.assign({}, BASE, j);
}

/** ¿`k` (quien quiere retar o comentar) puede con `quien`? `campo`: `retan` o `comentan` */
export function puede(o, quien, k, campo) {
  try {
    if (!quien) return true;
    if (o.sql.exec('SELECT 1 AS x FROM bloqueo WHERE quien = ? AND k = ?', String(quien), String(k)).toArray()[0]) return false;
    const v = deQuien(o, quien)[campo];
    if (v === 'n') return false;
    return v !== 's' || !!o.sql.exec('SELECT 1 AS x FROM sigue WHERE quien = ? AND a = ? LIMIT 1', String(quien), String(k)).toArray()[0];
  } catch (e) { return true; }                       // una falla nuestra no le cierra la puerta a nadie
}

export const bloqueo = (o, quien, k) => { try { return !!o.sql.exec('SELECT 1 AS x FROM bloqueo WHERE quien = ? AND k = ?', String(quien), String(k)).toArray()[0]; } catch (e) { return false; } };

/** La hora (0 a 23) donde vive: `tz` lo manda su navegador al elegir «De noche» */
export function horaEn(tz, ahora) {
  try { return Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: tz || 'America/New_York' }).format(ahora)); } catch (e) { return 12; }
}
/** ¿Este aviso no suena en su celular ahora? */
export function callado(o, quien, tipo, ahora = Date.now()) {
  try {
    const g = deQuien(o, quien);
    if (TIPOS.includes(tipo) && !g['av_' + tipo]) return true;
    if (g.callar === 'toca') return tipo !== 'turno';
    if (g.callar === 'noche' && tipo !== 'turno') { const h = horaEn(g.tz, ahora); return h >= 23 || h < 8; }
    return false;
  } catch (e) { return false; }
}
/** Quiénes pidieron el aviso del evento con más de 15 minutos: `{id: minutos}`. Casi siempre vacío: no se mira nada más */
export function conTiempo(o) {
  const r = {};
  try { for (const f of o.sql.exec("SELECT quien, j FROM gustos WHERE instr(j, '\"antes\"') > 0").toArray()) { const n = Number((JSON.parse(f.j) || {}).antes); if (n === 30 || n === 60) r[f.quien] = n; } } catch (e) { return {}; }
  return r;
}
/** Sus celulares, o ninguno si pidió no oír esto */
export const subsDe = (o, quien, tipo, ahora) => (callado(o, quien, tipo, ahora) ? [] : o.sql.exec('SELECT id, endpoint, p256dh, auth FROM subs WHERE quien = ?', quien).toArray());

const hashDe = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Lo tuyo: tus elecciones, tus bloqueados y tus sesiones abiertas (sin decir cuál es cuál más que «esta») */
export async function ver(o, d, ahora = Date.now()) {
  const quien = String(d.quien), g = deQuien(o, quien), h = d.ses ? await hashDe(String(d.ses)) : '';
  delete g.tz;
  return { ok: true, g, bloq: o.sql.exec('SELECT k, n FROM bloqueo WHERE quien = ? ORDER BY t DESC', quien).toArray(),
    ses: o.sql.exec('SELECT h, t, vence FROM sesiones WHERE quien = ? AND vence > ? ORDER BY vence DESC', quien, ahora).toArray().map((s) => ({ t: s.t, esta: s.h === h })) };
}
export async function accion(o, d, ahora = Date.now()) {
  const quien = String(d.quien || '');
  if (!ID.test(quien)) return { error: 'faltan datos' };
  if (d.c !== undefined) {
    const c = String(d.c), si = OPC[c] ? OPC[c].includes(d.v) : SINO.includes(c) && typeof d.v === 'boolean';
    if (!si) return { error: 'faltan datos' };
    if (c === 'dupla' && d.v && !claveBuena(d.de)) return { error: 'perfil' };
    if (!o.cuentaCambio(quien, 'gustos', 80)) return { error: 'espera' };
    const g = deQuien(o, quien);
    g[c] = d.v;
    if (typeof d.tz === 'string' && /^[A-Za-z_+\-/0-9]{3,40}$/.test(d.tz)) g.tz = d.tz;
    for (const x of Object.keys(g)) if (g[x] === BASE[x]) delete g[x];
    const dup = c === 'dupla' ? (d.v ? ahora : 0) : null;
    o.sql.exec('INSERT INTO gustos (quien, j, k, dupla, t) VALUES (?, ?, ?, ?, ?) ON CONFLICT(quien) DO UPDATE SET j = excluded.j, k = excluded.k, ' +
      (dup === null ? '' : 'dupla = excluded.dupla, ') + 't = excluded.t', quien, JSON.stringify(g), String(d.de || ''), dup || 0, ahora);
  } else if (d.bloquea !== undefined || d.suelta !== undefined) {
    const k = d.bloquea !== undefined ? d.bloquea : d.suelta;
    if (!claveBuena(k)) return { error: 'faltan datos' };
    if (d.suelta !== undefined) o.sql.exec('DELETE FROM bloqueo WHERE quien = ? AND k = ?', quien, k);
    else {
      if (k === d.de) return { error: 'tu' };
      if (o.sql.exec('SELECT COUNT(*) AS n FROM bloqueo WHERE quien = ?', quien).toArray()[0].n >= BLOQUEOS) return { error: 'muchos' };
      if (!o.cuentaCambio(quien, 'bloqueo', 30)) return { error: 'espera' };
      o.sql.exec('INSERT OR IGNORE INTO bloqueo (quien, k, n, t) VALUES (?, ?, ?, ?)', quien, k, String(d.n || k).slice(0, 60), ahora);
    }
  } else if (d.cierra === true) {
    // sin saber cuál es ésta no se cierra ninguna: se quedaría afuera quien lo pidió
    const h = d.ses ? await hashDe(String(d.ses)) : '';
    if (!h || !o.sql.exec('SELECT 1 AS x FROM sesiones WHERE h = ? AND quien = ?', h, quien).toArray()[0]) return { error: 'sesion' };
    o.sql.exec('DELETE FROM sesiones WHERE quien = ? AND h != ?', quien, h);
  } else return { error: 'faltan datos' };
  return ver(o, d, ahora);
}

/** Quiénes buscan pareja: `[{k, h}]`, los últimos primero. Público: por eso sólo la clave del perfil y a qué hora suele rapear */
export function duplas(o, ahora = Date.now()) {
  return { duplas: o.sql.exec("SELECT k, j FROM gustos WHERE dupla > ? AND k != '' ORDER BY dupla DESC LIMIT 60", ahora - DUPLA_DIAS * DIA).toArray()
    .map((f) => { let h = 'dep'; try { h = (JSON.parse(f.j) || {}).hora || 'dep'; } catch (e) { /* sin hora */ } return { k: f.k, h }; }) };
}

/** Tu copia: cada fila guardada con tu cuenta. Van los nombres de las columnas tal cual; las llaves que abren tu sesión o tu
 *  celular no salen (`OCULTO`), y lo que otra persona escribió de ti (reportes, notas del equipo) tampoco */
const OCULTO = /^(h|endpoint|p256dh|auth|token|ses|secreto|ip|por|mod|staff|quien2)$/i, AJENO = /report|filtro|sospech|silenci|nota|mod_|alerta/i;
export function copia(o, d, listas, ahora = Date.now()) {
  const quien = String(d.quien || ''), tablasTuyas = {};
  if (!ID.test(quien)) return { error: 'faltan datos' };
  if (!o.cuentaCambio(quien, 'copia', 3)) return { error: 'espera' };
  for (const t of new Set(listas.concat(['sesiones', 'subs', 'bandeja', 'sigue', 'comentario', 'aplausos']))) {
    if (!/^[a-z_0-9]+$/.test(t) || AJENO.test(t)) continue;
    try {
      const xs = o.sql.exec(`SELECT * FROM ${t} WHERE quien = ? LIMIT 2000`, quien).toArray();
      if (xs.length) tablasTuyas[t] = xs.map((x) => Object.fromEntries(Object.entries(x).filter(([c, v]) => !OCULTO.test(c) && !(v instanceof ArrayBuffer))));
    } catch (e) { /* la tabla no existe todavía */ }
  }
  return { ok: true, de: 'Under Legends', fecha: new Date(ahora).toISOString(), cuenta: quien, datos: tablasTuyas };
}

/** Alguien entró a tu cuenta desde otro lado: a la bandeja, si ya tenías otra sesión abierta */
export function entro(o, quien, ahora = Date.now()) {
  try {
    if (!deQuien(o, quien).entran) return false;
    if (o.sql.exec('SELECT COUNT(*) AS n FROM sesiones WHERE quien = ? AND vence > ?', quien, ahora).toArray()[0].n < 2) return false;
    o.aBandeja(quien, 'ses:' + Math.floor(ahora / 60000), 'cuenta', 'Entraron a tu cuenta en otro dispositivo', 'Si fuiste tú, no hagas nada. Si no, ciérralo desde Ajustes, Seguridad.',
      'https://underlegends.pages.dev/freestyle-rap/ajustes/seguridad', '', ahora);
    return true;
  } catch (e) { return false; }
}

export function olvidar(o, quien) {
  o.sql.exec('DELETE FROM gustos WHERE quien = ?', quien);
  o.sql.exec('DELETE FROM bloqueo WHERE quien = ?', quien);
}
export async function rutaObjeto(o, ruta, d, listas) {
  if (ruta === '/gustos-ver') return ver(o, d);
  if (ruta === '/gustos-accion') return accion(o, d);
  if (ruta === '/gustos-duplas') return duplas(o);
  if (ruta === '/gustos-copia') return copia(o, d, listas());
  return null;
}

// ═══ ⚡ EN EL WORKER ═══
const json = (x, s = 200, cache = 'no-store', mas = {}) => new Response(JSON.stringify(x), { status: s, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': cache }, mas) });
const alObjeto = (env, ruta, x) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, { method: 'POST',
  headers: { 'content-type': 'application/json' }, body: JSON.stringify(x || {}) }).then((r) => r.json()).catch(() => ({ error: 'red' }));
const CODIGO = { espera: 429, muchos: 409, tu: 409, perfil: 409, sesion: 409, red: 502, 'faltan datos': 400 };

/** `GET /gustos` (lo tuyo) · `POST /gustos` (`{c, v}`, `{bloquea}`, `{suelta}`, `{cierra}`) · `GET /gustos/duplas` (público) · `GET /gustos/copia` */
export async function ruta(req, env, sesionDe, sesDe) {
  const p = new URL(req.url).pathname;
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  if (p === '/gustos/duplas') {
    const r = await alObjeto(env, 'gustos-duplas');
    return r.error ? json(r, 502) : json(r, 200, 'public, max-age=60');
  }
  const quien = await sesionDe(env, req);
  if (!quien) return json({ error: 'entrar' }, 401);
  const ses = sesDe(req);
  if (p === '/gustos/copia') {
    const r = await alObjeto(env, 'gustos-copia', { quien });
    return r.error ? json(r, CODIGO[r.error] || 502) : json(r, 200, 'no-store', { 'content-disposition': 'attachment; filename="mis-datos-under-legends.json"' });
  }
  if (p !== '/gustos') return json({ error: 'ruta' }, 404);
  if (req.method === 'GET') { const r = await alObjeto(env, 'gustos-ver', { quien, ses }); return json(r, r.error ? 502 : 200); }
  if (req.method !== 'POST') return json({ error: 'método' }, 405);
  const crudo = await req.text();
  let c = null;
  try { c = crudo.length > 1024 ? null : JSON.parse(crudo || '{}'); } catch (e) { c = null; }
  if (!c || typeof c !== 'object' || Array.isArray(c)) return json({ error: 'faltan datos' }, 400);
  const d = { quien, ses, c: c.c, v: c.v, tz: c.tz, bloquea: c.bloquea, suelta: c.suelta, cierra: c.cierra, n: c.n };
  try { d.de = (await env.KV.get('d:' + quien)) || ''; } catch (e) { d.de = ''; }
  const r = await alObjeto(env, 'gustos-accion', d);
  return json(r, r.error ? CODIGO[r.error] || 400 : 200);
}
