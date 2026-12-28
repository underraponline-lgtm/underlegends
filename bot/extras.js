// 🛒 LO DEMÁS DE LA TIENDA (28/12/2026): los temas de la página, salir en las historias y «avísame cuando salga».
//   · un tema cuesta 4.000 una vez y se puede devolver en 24 horas; el de la Liga y el del servidor que representas son gratis
//   · salir en las historias cuesta 4.000: tu círculo va de primero en el Lobby de todos, 24 horas. No se devuelve
//   · «avísame» guarda quién lo pidió; el aviso va a la campana y al celular cuando se manda (`/extras/ciclo {avisa}`), una vez
//   · la dupla: se lo pides a quien está en la lista (`gustos.dupla`), y si acepta quedan juntos 30 días y salen de la lista
import { bloqueo } from './gustos.js';

export const TABLAS_QUIEN = ['tema', 'historia_pago', 'quiere'];
export const PRECIO_TEMA = 4000;
export const PRECIO_HISTORIA = 4000;
const DIA = 86400000, HISTORIAS_MAX = 12;
export const TEMAS = ['DRA', 'FFA', 'SR', 'DDF', 'FRZ', 'URBF', 'ACAD', 'CH', 'UFLUC', 'LKR', 'FDS', 'WOF', 'DDS', 'FVS', 'CEU', 'SGR', 'DW', 'CHZ', 'FFS', 'FMS', 'FRE', 'plaza', 'callejon', 'estudio', 'libreta', 'lluvia'];
export const HISTORIAS = ['carta', 'tema', 'rival'];
const QUIERE = /^(gorra|mes|gala|liga:[A-Za-z0-9_-]{1,60})$/, ID = /^[0-9]{5,25}$/;

export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS tema (quien TEXT NOT NULL, id TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (quien, id)) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS historia_pago (quien TEXT PRIMARY KEY, k TEXT NOT NULL, q TEXT NOT NULL, t INTEGER NOT NULL)');
  // 🤝 `est`: '' pedida, 'si' son dupla. `a` la pidió
  sql.exec("CREATE TABLE IF NOT EXISTS dupla (a TEXT NOT NULL, b TEXT NOT NULL, ak TEXT NOT NULL, bk TEXT NOT NULL, est TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL, PRIMARY KEY (a, b)) WITHOUT ROWID");
  sql.exec('CREATE TABLE IF NOT EXISTS quiere (quien TEXT NOT NULL, que TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (que, quien)) WITHOUT ROWID');
}
const filas = (o, q, ...a) => o.sql.exec(q, ...a).toArray();
const paga = (o, id, quien, n, t) => o.sql.exec('INSERT OR IGNORE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)', id, quien, n, t);

const DUPLA = 30 * DIA, SITIO = 'https://underlegends.pages.dev/freestyle-rap/rival';
const miDupla = (o, quien, ahora) => {
  const L = filas(o, 'SELECT a, ak, bk, est FROM dupla WHERE (a = ? OR b = ?) AND t > ?', quien, quien, ahora - DUPLA);
  const con = L.find((x) => x.est === 'si');
  return { con: con ? (con.a === quien ? con.bk : con.ak) : '', pedi: con ? [] : L.filter((x) => x.a === quien).map((x) => x.bk), piden: con ? [] : L.filter((x) => x.a !== quien).map((x) => x.ak) };
};
function dupla(o, quien, d, ahora) {
  const k = String(d.k || ''), mio = String(d.de || ''), M = miDupla(o, quien, ahora);
  if (!mio) return { error: 'perfil' };
  if (d.dupla === 'suelta') { o.sql.exec("DELETE FROM dupla WHERE (a = ? OR b = ?) AND est = 'si'", quien, quien); return null; }
  if (d.dupla === 'quita') { o.sql.exec("DELETE FROM dupla WHERE a = ? AND bk = ? AND est = ''", quien, k); return null; }
  if (d.dupla === 'no') { o.sql.exec("DELETE FROM dupla WHERE b = ? AND ak = ? AND est = ''", quien, k); return null; }
  if (M.con) return { error: 'ya_dupla' };
  if (d.dupla === 'si') {
    const f = filas(o, "SELECT a FROM dupla WHERE b = ? AND ak = ? AND est = '' AND t > ?", quien, k, ahora - DUPLA)[0];
    if (!f || miDupla(o, f.a, ahora).con) return { error: 'no_esta' };
    o.sql.exec("UPDATE dupla SET est = 'si', t = ? WHERE a = ? AND b = ?", ahora, f.a, quien);
    for (const x of [quien, f.a]) { o.sql.exec("DELETE FROM dupla WHERE (a = ? OR b = ?) AND est = ''", x, x); o.sql.exec('UPDATE gustos SET dupla = 0 WHERE quien = ?', x); }
    o.aBandeja(f.a, 'dup:' + quien, 'aviso', '🤝 Ya tienes dupla', String(d.n || mio).slice(0, 60) + ' aceptó. Ya pueden anotarse juntos.', SITIO, mio, ahora);
    return null;
  }
  if (d.dupla !== 'pide' || k === mio) return { error: 'faltan datos' };
  const f = filas(o, 'SELECT quien FROM gustos WHERE k = ? AND dupla > ?', k, ahora - DUPLA)[0];
  if (!f || f.quien === quien) return { error: 'no_esta' };
  // si esa persona ya te lo pidió, es un sí
  if (M.piden.includes(k)) return dupla(o, quien, Object.assign({}, d, { dupla: 'si' }), ahora);
  if (M.pedi.includes(k)) return null;
  if (bloqueo(o, f.quien, mio) || bloqueo(o, quien, k)) return { error: 'no_recibe' };
  if (!o.cuentaCambio(quien, 'dupla', 10)) return { error: 'espera' };
  o.sql.exec("INSERT OR REPLACE INTO dupla (a, b, ak, bk, est, t) VALUES (?, ?, ?, ?, '', ?)", quien, f.quien, mio, k, ahora);
  o.aBandeja(f.quien, 'dup:' + quien, 'aviso', '🤝 Te piden ir en dupla', String(d.n || mio).slice(0, 60) + ' quiere ir contigo a los eventos por parejas. Dile que sí o que no.', SITIO, mio, ahora);
  return null;
}

export function ver(o, d, ahora = Date.now()) {
  const quien = String(d.quien), h = filas(o, 'SELECT q, t FROM historia_pago WHERE quien = ? AND t > ?', quien, ahora - DIA)[0];
  return { ok: true, saldo: Number.isInteger(d.inicial) ? o.saldo(quien, Number(d.desde) || 0, d.inicial) : null,
    temas: filas(o, 'SELECT id, t FROM tema WHERE quien = ? ORDER BY t', quien).map((x) => ({ id: x.id, dev: x.t > ahora - DIA })),
    historia: h ? { q: h.q, hasta: h.t + DIA } : null, quiere: filas(o, 'SELECT que FROM quiere WHERE quien = ?', quien).map((x) => x.que), dupla: miDupla(o, quien, ahora) };
}
/** `{tema}` lo compra · `{devolver}` · `{historia: 'carta'|'tema'|'rival'}` · `{quiere, si}` */
export function accion(o, d, ahora = Date.now()) {
  const quien = String(d.quien || '');
  if (!ID.test(quien)) return { error: 'faltan datos' };
  const alcanza = (n) => {
    if (!Number.isInteger(d.inicial)) return { error: 'todavia' };
    const s = o.saldo(quien, Number(d.desde) || 0, d.inicial);
    return s < n ? { error: 'saldo', saldo: s, precio: n } : null;
  };
  if (d.dupla !== undefined) {
    const no = dupla(o, quien, d, ahora);
    if (no) return no;
  } else if (d.tema !== undefined) {
    if (!TEMAS.includes(d.tema)) return { error: 'faltan datos' };
    if (filas(o, 'SELECT 1 AS x FROM tema WHERE quien = ? AND id = ?', quien, d.tema)[0]) return ver(o, d, ahora);
    const no = alcanza(PRECIO_TEMA);
    if (no) return no;
    o.sql.exec('INSERT INTO tema (quien, id, t) VALUES (?, ?, ?)', quien, d.tema, ahora);
    paga(o, 'tema:' + quien + ':' + d.tema + ':' + ahora, quien, -PRECIO_TEMA, ahora);
  } else if (d.devolver !== undefined) {
    const f = filas(o, 'SELECT t FROM tema WHERE quien = ? AND id = ?', quien, String(d.devolver))[0];
    if (!f) return { error: 'no_esta' };
    if (f.t <= ahora - DIA) return { error: 'tarde' };
    if (!o.cuentaCambio(quien, 'tema-dev', 3)) return { error: 'espera' };
    o.sql.exec('DELETE FROM tema WHERE quien = ? AND id = ?', quien, String(d.devolver));
    paga(o, 'tema-dev:' + quien + ':' + d.devolver + ':' + f.t, quien, PRECIO_TEMA, ahora);
  } else if (d.historia !== undefined) {
    if (!HISTORIAS.includes(d.historia)) return { error: 'faltan datos' };
    if (!d.de) return { error: 'perfil' };
    if (filas(o, 'SELECT 1 AS x FROM historia_pago WHERE quien = ? AND t > ?', quien, ahora - DIA)[0]) return { error: 'ya' };
    if (filas(o, 'SELECT COUNT(*) AS n FROM historia_pago WHERE t > ?', ahora - DIA)[0].n >= HISTORIAS_MAX) return { error: 'lleno' };
    const no = alcanza(PRECIO_HISTORIA);
    if (no) return no;
    o.sql.exec('INSERT OR REPLACE INTO historia_pago (quien, k, q, t) VALUES (?, ?, ?, ?)', quien, String(d.de), d.historia, ahora);
    paga(o, 'hist:' + quien + ':' + ahora, quien, -PRECIO_HISTORIA, ahora);
  } else if (d.quiere !== undefined) {
    if (!QUIERE.test(String(d.quiere))) return { error: 'faltan datos' };
    if (d.si === false) o.sql.exec('DELETE FROM quiere WHERE que = ? AND quien = ?', d.quiere, quien);
    else if (!o.cuentaCambio(quien, 'quiere', 30)) return { error: 'espera' };
    else o.sql.exec('INSERT OR IGNORE INTO quiere (quien, que, t) VALUES (?, ?, ?)', quien, d.quiere, ahora);
  } else return { error: 'faltan datos' };
  return ver(o, d, ahora);
}
/** Quién pagó por salir hoy, los últimos primero: público, sólo la clave del perfil, qué muestra y hasta cuándo */
export const historias = (o, ahora = Date.now()) => ({ h: filas(o, 'SELECT k, q, t FROM historia_pago WHERE t > ? ORDER BY t DESC LIMIT ?', ahora - DIA, HISTORIAS_MAX).map((x) => ({ k: x.k, q: x.q, t: x.t })) });

/** A todos los que pidieron `que`: a la campana y al celular, y se los saca de la lista. 60 por llamada; `quedan` dice si falta */
export async function avisar(o, que, titulo, cuerpo, url, ahora = Date.now()) {
  if (!QUIERE.test(String(que)) || !titulo) return { error: 'faltan datos' };
  const L = filas(o, 'SELECT quien FROM quiere WHERE que = ? LIMIT 60', que);
  for (const { quien } of L) {
    o.sql.exec('DELETE FROM quiere WHERE que = ? AND quien = ?', que, quien);
    o.aBandeja(quien, 'qr:' + que, 'aviso', String(titulo).slice(0, 120), String(cuerpo || '').slice(0, 240), String(url || ''), '', ahora);
    await o.alCelular([quien], 'seguidos', 'qr' + String(que).replace(/\W/g, ''), String(titulo).slice(0, 120), String(cuerpo || '').slice(0, 240), String(url || ''), ahora);
  }
  return { ok: true, avisados: L.length, quedan: filas(o, 'SELECT COUNT(*) AS n FROM quiere WHERE que = ?', que)[0].n };
}
export const cuantosQuieren = (o) => Object.fromEntries(filas(o, 'SELECT que, COUNT(*) AS n FROM quiere GROUP BY que').map((x) => [x.que, x.n]));
export const olvidar = (o, quien) => { o.sql.exec('DELETE FROM dupla WHERE a = ? OR b = ?', quien, quien); TABLAS_QUIEN.forEach((t) => o.sql.exec('DELETE FROM ' + t + ' WHERE quien = ?', quien)); };
export async function rutaObjeto(o, ruta, d) {
  if (ruta === '/extras-ver') return ver(o, d);
  if (ruta === '/extras-accion') return accion(o, d);
  if (ruta === '/extras-historias') return historias(o);
  if (ruta === '/extras-ciclo') return d.avisa ? avisar(o, d.avisa, d.titulo, d.cuerpo, d.url) : { ok: true, quieren: cuantosQuieren(o) };
  return null;
}

// ═══ ⚡ EN EL WORKER ═══
const json = (x, s = 200, cache = 'no-store') => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });
const alObjeto = (env, ruta, x) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, { method: 'POST',
  headers: { 'content-type': 'application/json' }, body: JSON.stringify(x || {}) }).then((r) => r.json()).catch(() => ({ error: 'red' }));
const CODIGO = { red: 502, espera: 429, perfil: 403, saldo: 409, ya: 409, lleno: 409, tarde: 409, todavia: 409, no_esta: 404, no_recibe: 403, ya_dupla: 409 };

/** `GET /extras` (lo tuyo) · `POST /extras` · `GET /extras/historias` (público) · `POST /extras/ciclo` (con la clave del ciclo) */
export async function ruta(req, env, esCiclo, sesionDe) {
  const p = new URL(req.url).pathname;
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  if (p === '/extras/historias') { const r = await alObjeto(env, 'extras-historias'); return r.error ? json(r, 502) : json(r, 200, 'public, max-age=60'); }
  if (p === '/extras/ciclo') return esCiclo && req.method === 'POST' ? json(await alObjeto(env, 'extras-ciclo', await req.json().catch(() => ({})))) : new Response('', { status: 403 });
  if (p !== '/extras' || (req.method !== 'GET' && req.method !== 'POST')) return json({ error: 'ruta' }, 404);
  const quien = await sesionDe(env, req);
  if (!quien) return json({ error: 'entrar' }, 401);
  let c = {};
  if (req.method === 'POST') {
    const crudo = await req.text();
    try { c = crudo.length > 512 ? null : JSON.parse(crudo || '{}'); } catch (e) { c = null; }
    if (!c || typeof c !== 'object' || Array.isArray(c)) return json({ error: 'faltan datos' }, 400);
  }
  const d = { quien, tema: c.tema, devolver: c.devolver, historia: c.historia, quiere: c.quiere, si: c.si, dupla: c.dupla, k: c.k };
  // la billetera: con cuánto arrancó la temporada, como las crews y la Tienda
  try { const cfg = JSON.parse((await env.KV.get('precios', { cacheTtl: 60 })) || 'null'); if (cfg && Number.isInteger(cfg.inicial)) { d.inicial = cfg.inicial; d.desde = Date.parse(cfg.desde || '') || 0; } } catch (e) { /* sin saldo */ }
  if (d.historia !== undefined || d.dupla !== undefined) {
    try { d.de = (await env.KV.get('d:' + quien)) || ''; } catch (e) { d.de = ''; }
    if (d.dupla !== undefined && d.de) { try { const f = JSON.parse((await env.KV.get('p:' + d.de)) || '{}'); d.n = f.n || f.nombre || d.de; } catch (e) { d.n = d.de; } }
  }
  const r = await alObjeto(env, req.method === 'GET' ? 'extras-ver' : 'extras-accion', d);
  return json(r, r.error ? CODIGO[r.error] || 400 : 200);
}
