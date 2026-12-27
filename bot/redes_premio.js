// 🎁 LOS PREMIOS POR SEGUIR NUESTRAS REDES, POR ESCALONES (27/12/2026). Lo pidió Dlx: por seguir 1 red, un Star Dragon y una pieza
// Épica o mejor asegurada; por 4, un Nido y una pieza Mítica o mejor; por 7, un Cofre del Campeón, 5.000 Puntos de Tienda y una pieza Legendaria.
//
// ⚠️ APAGADO DE FÁBRICA. Hasta prenderlo, cada red sigue dando su Star Dragon (`star:red:<red>`, `nuevoDe()` de bot/avisos.js) y nada cambia.
// Prendido, marcar una red ya no da un drop suelto: suma para los escalones, y cada escalón se cobra con su botón.
//
// 🔑 A QUIEN YA COBRÓ LO DE ANTES no se le quita nada ni se le paga dos veces: las redes por las que ya le dimos un Star Dragon cuentan como
// seguidas, y los escalones hasta esa cantidad salen cobrados (`equivale()`). Con 2 cobradas antes, el de 1 está cobrado; siguiendo 2 más, cobra el de 4.
//
// ⚠️ Ninguna red deja saber si alguien te sigue de verdad: se le cree al toque, igual que antes. No hay más freno que ser verificado para
// cobrar y que cada escalón sea uno por cuenta (`redes_premio`, que se muda con la cuenta).
// 🎲 La pieza la elige el objeto con las mismas chances del drop que la acompaña, y es siempre una que no tiene (`darAsegurada()` de bot/tienda.js).
// Si ya las tiene todas, un cuarto del precio en Puntos de Tienda.
import { darAsegurada } from './tienda.js';

export const ESTADO = 'redes_premio';               // `{on}`
//: las redes de la Liga, las mismas que `lobby.redes` (las de DRA en datos/servidores.json; la prueba avisa si dejan de coincidir)
export const REDES = [
  ['instagram', 'https://www.instagram.com/underlegendsrap/'],
  ['youtube', 'https://www.youtube.com/@underlegendsrap'],
  ['x', 'https://twitter.com/UnderLegendsRap'],
  ['tiktok', 'https://www.tiktok.com/@underlegendsrap_'],
  ['twitch', 'https://www.twitch.tv/underlegendsoficial'],
  ['kick', 'https://kick.com/underlegends'],
  ['facebook', 'https://www.facebook.com/underlegendsrap'],
  ['threads', 'https://www.threads.com/@underlegendsrap'],
];
export const IDS = REDES.map((r) => r[0]);
//: cada escalón: cuántas redes, qué drop trae (`cofre: 3` es el del Campeón en `COFRES`), cuántos Puntos aparte y desde qué rareza la pieza
//: (2 Épica, 3 Mítica, 4 Legendaria: la `r` del catálogo) y hasta cuál. ⚠️ El cofre 3 trae además 5.000 Puntos SUYOS al abrirlo: éstos son otros
export const ESCALONES = [{ n: 1, star: 1, r: 2, max: 5 }, { n: 4, nido: 1, r: 3, max: 5 }, { n: 7, cofre: 3, puntos: 5000, r: 4, max: 4 }];
export const RAREZA = { 2: 'Épica', 3: 'Mítica', 4: 'Legendaria' };
const QUIEN = /^[0-9]{5,25}$/;
const todos = (o, q, ...p) => o.sql.exec(q, ...p).toArray();
const una = (o, q, ...p) => todos(o, q, ...p)[0] || null;
const prendido = (o) => !!((o.leer(ESTADO) || {}).on);

export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS redes_sigue (quien TEXT NOT NULL, red TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (quien, red)) WITHOUT ROWID');
  sql.exec("CREATE TABLE IF NOT EXISTS redes_premio (quien TEXT NOT NULL, n INTEGER NOT NULL, t INTEGER NOT NULL, dio TEXT NOT NULL DEFAULT '{}', PRIMARY KEY (quien, n)) WITHOUT ROWID");
}
export const TABLAS_QUIEN = ['redes_sigue', 'redes_premio'];
export function olvidar(o, quien) { for (const t of TABLAS_QUIEN) o.sql.exec(`DELETE FROM ${t} WHERE quien = ?`, String(quien)); }

/**
 * Lo que no va en `TABLAS_QUIEN`: los drops de seguir redes, los de antes y los de los escalones, a la cuenta nueva. Sin esto, en la nueva
 * podría cobrar otra vez, y un Nido sin abrir se quedaría en la vieja
 */
export function mudar(o, viejo, nuevo) {
  o.sql.exec("UPDATE OR IGNORE drops SET quien = ? WHERE quien = ? AND (origen LIKE 'star:red:%' OR origen LIKE 'star:redes:%' OR origen LIKE 'nido:redes:%' OR origen LIKE 'cofre5:%:redes:%')", nuevo, viejo);
}
/** Las redes por las que ya cobró un Star Dragon, con el premio de antes */
const deAntes = (o, quien) => todos(o, "SELECT origen FROM drops WHERE quien = ? AND origen LIKE 'star:red:%'", quien).map((r) => r.origen.slice('star:red:'.length));
/** ¿Lo que cobró antes equivale a este escalón? `n` redes ya pagadas de a una. Pura. */
export const equivale = (E, n) => n >= E.n;
/** Las que sigue, las de antes y las de ahora, sin repetir */
export function seguidas(o, quien) {
  const s = new Set([...deAntes(o, quien), ...todos(o, 'SELECT red FROM redes_sigue WHERE quien = ?', quien).map((r) => r.red)]);
  return IDS.filter((id) => s.has(id));
}
/**
 * Lo que llega por la página de siempre (`nuevoDe()`): `true` si esta red la llevan los escalones y no toca un drop suelto. Prendido, se anota.
 * Apagado, sólo si ya estaba anotada acá: así apagarlo no paga otra vez la misma red.
 */
export function tomaRed(o, quien, red, ahora = Date.now()) {
  if (prendido(o)) { o.sql.exec('INSERT OR IGNORE INTO redes_sigue (quien, red, t) VALUES (?, ?, ?)', quien, red, ahora); return true; }
  return !!una(o, 'SELECT 1 AS x FROM redes_sigue WHERE quien = ? AND red = ?', quien, red);
}

/** Qué trae un escalón, en datos y en palabras. Pura. */
export function queTrae(E) {
  const q = [];
  if (E.star) q.push({ k: 'star', tx: 'Un Star Dragon' });
  if (E.nido) q.push({ k: 'nido', tx: 'Un Nido' });
  if (E.cofre !== undefined) q.push({ k: 'cofre', cofre: E.cofre, tx: 'Un Cofre del Campeón' });
  if (E.puntos) q.push({ k: 'puntos', n: E.puntos, tx: E.puntos.toLocaleString('es-AR') + ' Puntos de Tienda' });
  q.push({ k: 'pieza', r: E.r, tx: 'Una pieza ' + RAREZA[E.r] + (E.max > E.r ? ' o mejor' : '') + ' que no tienes' });
  return q;
}

/** Lo de una persona (sin `quien`, lo que ve quien no entró): `{on, verificado, redes, n, escalones}` */
export function ver(o, d) {
  const quien = String(d.quien || ''), hay = QUIEN.test(quien);
  const s = new Set(hay ? seguidas(o, quien) : []), antes = hay ? deAntes(o, quien).length : 0;
  const ya = new Map(hay ? todos(o, 'SELECT n, dio FROM redes_premio WHERE quien = ?', quien).map((f) => [f.n, f.dio]) : []);
  return { ok: true, on: prendido(o) ? 1 : 0, verificado: d.de ? 1 : 0, redes: REDES.map(([id, url]) => ({ id, url, seguida: s.has(id) ? 1 : 0 })), n: s.size,
    escalones: ESCALONES.map((E) => {
      let dio = null;
      if (ya.has(E.n)) { try { dio = JSON.parse(ya.get(E.n)); } catch (e) { dio = {}; } } else if (equivale(E, antes)) dio = { antes };
      return { n: E.n, que: queTrae(E), estado: dio ? 'cobrado' : s.size >= E.n ? 'cobrar' : 'falta', dio };
    }) };
}

/** `{accion: 'marcar', red} | {accion: 'cobrar', n}`. `H`: `{azar, rarezaDrop, rarezaNido, STAR_MIN, NIDO_MIN}`, de bot/avisos.js */
export function accion(o, d, H, ahora = Date.now()) {
  const quien = String(d.quien || ''), a = String(d.accion || '');
  if (!QUIEN.test(quien)) return { error: 'faltan datos' };
  if (!prendido(o)) return { error: 'apagado' };
  if (a === 'marcar') {
    if (!IDS.includes(String(d.red || ''))) return { error: 'no_esta' };
    tomaRed(o, quien, String(d.red), ahora);
    return ver(o, d);
  }
  if (a !== 'cobrar') return { error: 'faltan datos' };
  const E = ESCALONES.find((x) => x.n === Number(d.n));
  if (!E) return { error: 'no_esta' };
  if (!d.de) return { error: 'perfil' };
  if (una(o, 'SELECT 1 AS x FROM redes_premio WHERE quien = ? AND n = ?', quien, E.n) || equivale(E, deAntes(o, quien).length)) return { error: 'ya' };
  const lleva = seguidas(o, quien).length;
  if (lleva < E.n) return { error: 'falta', n: lleva, de: E.n };
  // las chances de la pieza, las del drop que la acompaña; la Legendaria es ésa y punto
  const r = E.star ? H.rarezaDrop(H.azar(), E.r) : E.nido ? H.rarezaNido(H.azar(), E.r) : E.r;
  let mal = '';
  // 🔒 todo o nada: si algo falla, no queda ni cobrado ni pagado a medias
  o.state.storage.transactionSync(() => {
    const p = darAsegurada(o, quien, { min: E.r, max: E.max, r, azar: H.azar, origen: 'redes' }, ahora);
    if (p.error) { mal = p.error; return; }
    const dio = {};
    const drop = (tipo, origen, min) => {
      o.dropDar(quien, origen, min, ahora);
      const f = una(o, 'SELECT id FROM drops WHERE quien = ? AND origen = ?', quien, origen);
      if (f) dio.drop = { id: f.id, tipo };
    };
    if (E.star) drop('star', 'star:redes:' + E.n, H.STAR_MIN);
    if (E.nido) drop('nido', 'nido:redes:' + E.n, H.NIDO_MIN);
    if (E.cofre !== undefined) drop('cofre', 'cofre5:' + E.cofre + ':redes:' + E.n, 0);
    // el ID va adentro, entre dos puntos: `mudarCuenta()` lo cambia
    const pdt = (id, monto) => o.sql.exec('INSERT OR IGNORE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)', id, quien, monto, ahora);
    if (E.puntos) { pdt('redes:' + quien + ':' + E.n, E.puntos); dio.puntos = E.puntos; }
    if (p.pieza) dio.pieza = p.pieza;
    else { pdt('redes:' + quien + ':' + E.n + ':pieza', p.puntos); dio.en_puntos = p.puntos; }
    if (p.colecciones && p.colecciones.length) dio.colecciones = p.colecciones;
    o.sql.exec('INSERT INTO redes_premio (quien, n, t, dio) VALUES (?, ?, ?, ?)', quien, E.n, ahora, JSON.stringify(dio));
  });
  return mal ? { error: mal } : ver(o, d);
}

/** Con la clave del ciclo: `{accion: 'prender' | 'apagar' | 'estado'}` */
export function ciclo(o, d) {
  const a = String(d.accion || 'estado');
  if (!['prender', 'apagar', 'estado'].includes(a)) return { error: 'faltan datos' };
  if (a !== 'estado') o.guardar(ESTADO, { on: a === 'prender' });
  return { ok: true, on: prendido(o), cobrados: Object.fromEntries(todos(o, 'SELECT n, COUNT(*) AS c FROM redes_premio GROUP BY n').map((x) => [x.n, x.c])) };
}

export function rutaObjeto(o, ruta, d, H) {
  if (ruta === '/redes-premio-ver') return ver(o, d);
  if (ruta === '/redes-premio-accion') return accion(o, d, H);
  if (ruta === '/redes-premio-ciclo') return ciclo(o, d);
  return null;
}

// ═══ ⚡ EN EL WORKER ═══
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const alObjeto = (env, ruta, x) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, { method: 'POST',
  headers: { 'content-type': 'application/json' }, body: JSON.stringify(x || {}) }).then((r) => r.json()).catch(() => ({ error: 'red' }));
const CODIGO = { apagado: 409, ya: 409, falta: 409, todavia: 503, perfil: 403, no_esta: 404, red: 502 };

/** `GET /redes-premio` (lo tuyo, o la lista si no entraste) · `POST /redes-premio {accion, …}` · `POST /redes-premio/ciclo` */
export async function ruta(req, env, esCiclo, sesionDe) {
  const p = new URL(req.url).pathname;
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  const post = req.method === 'POST';
  if (p === '/redes-premio/ciclo') {
    if (!esCiclo) return new Response('', { status: 403 });
    if (!post) return json({ error: 'método' }, 405);
    return json(await alObjeto(env, 'redes-premio-ciclo', await req.json().catch(() => ({}))));
  }
  if (p !== '/redes-premio') return json({ error: 'ruta' }, 404);
  if (!post && req.method !== 'GET') return json({ error: 'método' }, 405);
  const quien = await sesionDe(env, req);
  if (post && !quien) return json({ error: 'entrar' }, 401);
  let c = {};
  if (post) {
    const crudo = await req.text();
    try { c = crudo.length > 512 ? null : JSON.parse(crudo || '{}'); } catch (e) { c = null; }
    if (!c || typeof c !== 'object' || Array.isArray(c)) return json({ error: 'faltan datos' }, 400);
  }
  // quién es y si está verificado lo dice el Worker, nunca el pedido
  const d = { quien: quien || '', accion: c.accion, red: c.red, n: c.n, de: '' };
  if (quien) { try { d.de = (await env.KV.get('d:' + quien)) || ''; } catch (e) { d.de = ''; } }
  const r = await alObjeto(env, post ? 'redes-premio-accion' : 'redes-premio-ver', d);
  if (!quien && r.ok) r.sin = 1;
  return json(r, r.error ? CODIGO[r.error] || 400 : 200);
}
