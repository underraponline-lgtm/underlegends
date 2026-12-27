// ✒️ UN TAG PARA CADA QUIEN (27/12/2026): tu AKA dibujado, distinto al de todos. Lo decidió Dlx el 24 y el 25/12: «que la IA genere
// diferentes estilos de tag y que cada uno tenga uno diferente»; sólo Premium; uno nuevo al mes va incluido y pedir otro antes cuesta
// 4.000 Puntos de Tienda; no se muestra antes de que salga; el color lo pone cada quien; va en las ligas, el versus y las historias, NO en la tarjeta.
//
// CÓMO ANDA UN PEDIDO (`estado`):
//   pide    la persona contó cómo rapea y algo suyo. Lo toma `bot/tags_propios.py`, que lista la cola y sube los dibujos.
//   revisa  los dibujos están subidos y nadie los ve todavía: se leen letra por letra (la mitad de los de IA sale mal escrita).
//   elige   los que pasaron, tapados en su página. Se queda con uno.
//   listo   el que eligió es suyo y está puesto. Los de antes quedan guardados y puede volver a ponerse cualquiera.
//   no      no se pudo: vuelve lo que pagó y el del mes no se gasta.
// 🔑 Un tag elegido es de esa persona aunque se le venza el Premium: lo Premium es pedirlos. Quitárselo sería borrarle su firma.
// ⚠️ APAGADO DE FÁBRICA. Las direcciones de los dibujos llevan una parte al azar: los que no eligió nadie los puede adivinar.
// 🔒 Quién eres lo dice la sesión. Lo que escribió para pedirlo no sale nunca en lo público.
import { premiumObjeto } from './grabados.js';
import { esPrueba } from './premium_regalos.js';

export const ESTADO = 'tag_propio';                 // `{on}`
export const PRECIO = 4000;
export const CARPETA = 'tags-propios/';
export const TOPE_IMG = 160 * 1024;
export const COLOR = /^#[0-9a-f]{6}$/;
const QUIEN = /^[0-9]{15,22}$/;
const todos = (o, q, ...p) => o.sql.exec(q, ...p).toArray();
const una = (o, q, ...p) => todos(o, q, ...p)[0] || null;
const lee = (s) => { try { return JSON.parse(s || '[]'); } catch (e) { return []; } };
const prendido = (o) => !!((o.leer(ESTADO) || {}).on);
/** El mes, en hora del este: `2026-12` */
export const mesDe = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).slice(0, 7);

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS tag_propio (id INTEGER PRIMARY KEY AUTOINCREMENT, quien TEXT NOT NULL, k TEXT NOT NULL DEFAULT '', aka TEXT NOT NULL, "
    + "texto TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL, mes TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'pide', ops TEXT NOT NULL DEFAULT '[]', "
    + "n INTEGER NOT NULL DEFAULT 0, color TEXT NOT NULL DEFAULT '#ffffff', puesto INTEGER NOT NULL DEFAULT 0, pago INTEGER NOT NULL DEFAULT 0, nota TEXT NOT NULL DEFAULT '')");
  sql.exec('CREATE INDEX IF NOT EXISTS tag_propio_q ON tag_propio (quien, estado)');
}
export const TABLAS_QUIEN = ['tag_propio'];
const clavesR2 = (f) => lee(f.ops).map((x) => x.k).filter((k) => String(k || '').startsWith(CARPETA));
async function borraR2(o, ks) { try { if (ks.length && o.env && o.env.CARTAS) await o.env.CARTAS.delete(ks); } catch (e) { /* queda huérfano */ } }
/** «Olvidarme»: sus pedidos y sus dibujos */
export async function olvidar(o, quien) {
  const fs = todos(o, 'SELECT ops FROM tag_propio WHERE quien = ?', String(quien));
  o.sql.exec('DELETE FROM tag_propio WHERE quien = ?', String(quien));
  await borraR2(o, fs.flatMap(clavesR2));
}

/** El Premium de verdad. La prueba gratis no cuenta: dibujar y revisar un tag es trabajo, y Dlx dijo que no se regala. */
function premium(o, quien, ahora) {
  try {
    if (!premiumObjeto(o, quien, ahora)) return false;
    const P = o.paseDatos ? o.paseDatos() : null, temp = P && P.cfg && P.cfg.temp ? String(P.cfg.temp) : '';
    return !esPrueba(o, quien, temp, o.pasePremium(quien, temp));
  } catch (e) { return false; }
}
/** ¿Ya usó el que va incluido este mes? */
const usoElDelMes = (o, quien, ahora) => !!una(o, "SELECT 1 AS x FROM tag_propio WHERE quien = ? AND mes = ? AND pago = 0 AND estado != 'no'", quien, mesDe(ahora));
const abierto = (o, quien) => una(o, "SELECT * FROM tag_propio WHERE quien = ? AND estado IN ('pide', 'revisa', 'elige') ORDER BY id DESC LIMIT 1", quien);
const dibujo = (f) => { const x = lee(f.ops).find((y) => y.n === f.n); return x ? x.u : ''; };

/** Lo de una persona: `{on, premium, precio, gratis, aka, mio, guardados, pedido}`. `pedido.ops` sólo cuando le toca elegir. */
export function ver(o, d, ahora = Date.now()) {
  const quien = String(d.quien || '');
  if (!QUIEN.test(quien)) return { error: 'faltan datos' };
  const prem = premium(o, quien, ahora), p = abierto(o, quien), gratis = prem && !usoElDelMes(o, quien, ahora);
  const mios = todos(o, "SELECT id, ops, n, color, puesto, t FROM tag_propio WHERE quien = ? AND estado = 'listo' ORDER BY id DESC LIMIT 40", quien)
    .map((f) => ({ id: f.id, u: dibujo(f), color: f.color, puesto: f.puesto ? 1 : 0, t: f.t })).filter((x) => x.u);
  return { ok: true, on: prendido(o) ? 1 : 0, premium: prem ? 1 : 0, precio: gratis ? 0 : PRECIO, gratis: gratis ? 1 : 0, aka: String(d.aka || ''),
    mio: mios.find((x) => x.puesto) || null, guardados: mios,
    pedido: p ? { id: p.id, estado: p.estado === 'elige' ? 'elige' : 'dibujando', t: p.t, ops: p.estado === 'elige' ? lee(p.ops).map((x) => ({ n: x.n, u: x.u })) : [] } : null };
}

const poner = (o, quien, id) => { o.sql.exec('UPDATE tag_propio SET puesto = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE quien = ?', id, quien); o._tagsPropios = null; };

/** `{accion: 'pedir', texto} | {'elegir', id, n, color?} | {'color', id, color} | {'poner', id} | {'quitar'}` */
export async function accion(o, d, ahora = Date.now()) {
  const quien = String(d.quien || ''), a = String(d.accion || '');
  if (!QUIEN.test(quien)) return { error: 'faltan datos' };
  if (!prendido(o)) return { error: 'apagado' };
  const vuelta = () => ver(o, d, ahora);
  if (a === 'pedir') {
    if (!d.aka || !d.de) return { error: 'perfil' };
    if (!premium(o, quien, ahora)) return { error: 'premium' };
    if (abierto(o, quien)) return { error: 'ya' };
    const texto = String(d.texto || '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 240);
    if (texto.length < 3) return { error: 'texto' };
    const precio = usoElDelMes(o, quien, ahora) ? PRECIO : 0;
    // 💰 se cobra lo que la persona vio: con una pantalla vieja que decía «gratis» se le dice el precio y decide
    if (Number(d.precio || 0) !== precio) return { error: 'precio', precio };
    if (precio) {
      if (!Number.isInteger(d.inicial)) return { error: 'todavia' };
      const s = o.saldo(quien, Number(d.desde) || 0, d.inicial);
      if (s < precio) return { error: 'saldo', saldo: s, precio };
    }
    o.sql.exec('INSERT INTO tag_propio (quien, k, aka, texto, t, mes, pago) VALUES (?, ?, ?, ?, ?, ?, ?)', quien, String(d.de), String(d.aka).slice(0, 40), texto, ahora, mesDe(ahora), precio);
    if (precio) {
      const id = una(o, 'SELECT last_insert_rowid() AS id').id;
      o.sql.exec('INSERT OR REPLACE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)', 'tag:' + id, quien, -precio, ahora);
    }
    return vuelta();
  }
  if (a === 'quitar') { o.sql.exec('UPDATE tag_propio SET puesto = 0 WHERE quien = ?', quien); o._tagsPropios = null; return vuelta(); }
  const f = una(o, 'SELECT * FROM tag_propio WHERE id = ? AND quien = ?', Number(d.id) || 0, quien);
  if (!f) return { error: 'no_esta' };
  const color = COLOR.test(String(d.color || '').toLowerCase()) ? String(d.color).toLowerCase() : '';
  if (a === 'elegir') {
    if (f.estado !== 'elige') return { error: f.estado === 'listo' ? 'ya' : 'todavia' };
    const x = lee(f.ops).find((y) => y.n === Number(d.n));
    if (!x) return { error: 'no_esta' };
    // los que no eligió se borran: no le salen a nadie más y no quedan dando vueltas
    const otros = lee(f.ops).filter((y) => y.n !== x.n).map((y) => y.k);
    o.sql.exec("UPDATE tag_propio SET estado = 'listo', n = ?, ops = ?, color = ? WHERE id = ?", x.n, JSON.stringify([x]), color || f.color, f.id);
    poner(o, quien, f.id);
    await borraR2(o, otros.filter((k) => String(k || '').startsWith(CARPETA)));
    return vuelta();
  }
  if (f.estado !== 'listo') return { error: 'todavia' };
  if (a === 'color') {
    if (!color) return { error: 'color' };
    o.sql.exec('UPDATE tag_propio SET color = ? WHERE id = ?', color, f.id); o._tagsPropios = null;
    return vuelta();
  }
  if (a === 'poner') { poner(o, quien, f.id); return vuelta(); }
  return { error: 'faltan datos' };
}

/** Los puestos, para toda la página: `{tags: {clave: [dirección, color]}}`. Sigue a la persona si cambió de nombre. Se guarda 5 minutos. */
export function publicos(o, ahora = Date.now()) {
  if (o._tagsPropios && ahora - o._tagsPropios.t < 300000) return o._tagsPropios.r;
  const tags = {};
  if (prendido(o)) {
    for (const f of todos(o, "SELECT quien, k, ops, n, color FROM tag_propio WHERE puesto = 1 AND estado = 'listo'")) {
      const u = dibujo(f), k = (o.claveDe && o.claveDe(f.quien)) || f.k;
      if (u && k) tags[k] = [u, f.color];
    }
  }
  const r = { ok: true, tags };
  o._tagsPropios = { t: ahora, r };
  return r;
}

/** Con la clave del ciclo (bot/tags_propios.py): `prender` · `apagar` · `estado` · `cola` · `opciones {id, ops: [{e, b64}]}` · `revisar {id, si: [n]}` · `no {id, nota}` */
export async function ciclo(o, d, ahora = Date.now()) {
  const a = String(d.accion || 'estado');
  if (a === 'prender' || a === 'apagar') { o.guardar(ESTADO, Object.assign({}, o.leer(ESTADO) || {}, { on: a === 'prender' })); o._tagsPropios = null; }
  if (a === 'prender' || a === 'apagar' || a === 'estado') {
    return { ok: true, on: prendido(o), por_estado: Object.fromEntries(todos(o, 'SELECT estado, COUNT(*) AS n FROM tag_propio GROUP BY estado').map((x) => [x.estado, x.n])) };
  }
  if (a === 'cola') {
    // sin la cuenta de quién: para dibujar alcanza con el nombre y lo que contó
    return { ok: true, cola: todos(o, "SELECT id, aka, texto, t, estado, ops FROM tag_propio WHERE estado IN ('pide', 'revisa') ORDER BY id LIMIT 40").map((f) => ({ id: f.id, aka: f.aka,
      texto: f.texto, t: f.t, estado: f.estado, ops: lee(f.ops).map((x) => ({ n: x.n, e: x.e, u: x.u })) })) };
  }
  const f = una(o, 'SELECT * FROM tag_propio WHERE id = ?', Number(d.id) || 0);
  if (!f || !['pide', 'revisa', 'elige'].includes(f.estado)) return { error: 'no_esta' };
  if (a === 'opciones') {
    const ops = [];
    for (const x of (Array.isArray(d.ops) ? d.ops : []).slice(0, 8)) {
      let b = null;
      try { b = Uint8Array.from(atob(String(x.b64 || '')), (c) => c.charCodeAt(0)); } catch (e) { b = null; }
      // WebP y nada más: «RIFF….WEBP»
      if (!b || b.length > TOPE_IMG || b.length < 40 || String.fromCharCode(b[0], b[1], b[2], b[3], b[8], b[9], b[10], b[11]) !== 'RIFFWEBP') return { error: 'imagen' };
      const k = CARPETA + f.id + '-' + crypto.randomUUID().slice(0, 13) + '.webp';
      try { await o.env.CARTAS.put(k, b, { httpMetadata: { contentType: 'image/webp', cacheControl: 'public, max-age=31536000' } }); } catch (e) { return { error: 'r2' }; }
      ops.push({ n: ops.length + 1, e: String(x.e || '').slice(0, 24), k, u: String(d.base || '').replace(/\/$/, '') + '/' + k });
    }
    if (!ops.length) return { error: 'faltan datos' };
    // 🗑️ si mientras subían la persona pidió que la olviden, o el pedido se cerró, los dibujos no quedan sueltos
    const sigue = una(o, 'SELECT estado FROM tag_propio WHERE id = ?', f.id);
    if (!sigue || sigue.estado !== f.estado) { await borraR2(o, ops.map((x) => x.k)); return { error: 'no_esta' }; }
    await borraR2(o, clavesR2(f));
    o.sql.exec("UPDATE tag_propio SET ops = ?, estado = 'revisa' WHERE id = ?", JSON.stringify(ops), f.id);
    return { ok: true, id: f.id, ops: ops.map((x) => ({ n: x.n, e: x.e, u: x.u })) };
  }
  const avisa = (tit, cuerpo) => { try { o.aBandeja(f.quien, 'tag:' + f.id, 'pedido', tit, cuerpo, 'https://underlegends.pages.dev/cuenta', '', ahora); } catch (e) { /* sin campana */ } };
  if (a === 'revisar') {
    if (f.estado !== 'revisa') return { error: 'todavia' };
    const si = new Set((Array.isArray(d.si) ? d.si : []).map(Number)), todas = lee(f.ops), ops = todas.filter((x) => si.has(x.n)).map((x, i) => Object.assign({}, x, { n: i + 1 }));
    if (!ops.length) return { error: 'faltan datos' };
    await borraR2(o, todas.filter((x) => !si.has(x.n)).map((x) => x.k));
    o.sql.exec("UPDATE tag_propio SET ops = ?, estado = 'elige' WHERE id = ?", JSON.stringify(ops), f.id);
    avisa('✒️ Tu tag ya está listo', ops.length === 1 ? 'Ábrelo para ver cómo quedó.' : 'Salieron ' + ops.length + '. Destápalos y quédate con uno.');
    return { ok: true, id: f.id, n: ops.length };
  }
  if (a === 'no') {
    o.sql.exec("UPDATE tag_propio SET estado = 'no', nota = ?, ops = '[]' WHERE id = ?", String(d.nota || '').slice(0, 200), f.id);
    if (f.pago) o.sql.exec('INSERT OR REPLACE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)', 'tag-dev:' + f.id, f.quien, f.pago, ahora);
    await borraR2(o, clavesR2(f));
    avisa('✒️ No pudimos hacer tu tag', (d.nota ? String(d.nota).slice(0, 160) + ' ' : '') + (f.pago ? 'Te devolvimos tus Puntos de Tienda.' : 'Puedes pedirlo otra vez.'));
    return { ok: true, id: f.id, devuelto: f.pago };
  }
  return { error: 'faltan datos' };
}

export async function rutaObjeto(o, ruta, d) {
  if (ruta === '/tag-propio-ver') return ver(o, d);
  if (ruta === '/tag-propio-accion') return accion(o, d);
  if (ruta === '/tag-propio-publicos') return publicos(o);
  if (ruta === '/tag-propio-ciclo') return ciclo(o, d);
  return null;
}

// ═══ ⚡ EN EL WORKER ═══
const json = (x, s = 200, cache = 'no-store') => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });
const alObjeto = (env, ruta, x) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, { method: 'POST',
  headers: { 'content-type': 'application/json' }, body: JSON.stringify(x || {}) }).then((r) => r.json()).catch(() => ({ error: 'red' }));
const CODIGO = { apagado: 409, ya: 409, todavia: 409, premium: 403, perfil: 403, saldo: 409, precio: 409, no_esta: 404, red: 502 };

/** `GET /tag-propio` (lo tuyo) · `POST /tag-propio {accion, …}` · `GET /tag-propio/todos` (público) · `POST /tag-propio/ciclo`. `H.persona(id)` → `{aka}` */
export async function ruta(req, env, esCiclo, sesionDe, H = {}) {
  const p = new URL(req.url).pathname;
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  if (p === '/tag-propio/todos') {
    if (req.method !== 'GET') return json({ error: 'método' }, 405);
    // con 200 el borde guardaba el tropiezo cinco minutos: esa ciudad se quedaba sin tags
    const r = await alObjeto(env, 'tag-propio-publicos');
    return r.error ? json(r, 502) : json(r, 200, 'public, max-age=60');
  }
  if (p === '/tag-propio/ciclo') {
    if (!esCiclo) return new Response('', { status: 403 });
    if (req.method !== 'POST') return json({ error: 'método' }, 405);
    return json(await alObjeto(env, 'tag-propio-ciclo', Object.assign(await req.json().catch(() => ({})), { base: String(env.CARTAS_URL || H.base || '') })));
  }
  if (p !== '/tag-propio') return json({ error: 'ruta' }, 404);
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'método' }, 405);
  const quien = await sesionDe(env, req);
  if (!quien) return json({ error: 'entrar' }, 401);
  let c = {};
  if (req.method === 'POST') {
    const crudo = await req.text();
    try { c = crudo.length > 2048 ? null : JSON.parse(crudo || '{}'); } catch (e) { c = null; }
    if (!c || typeof c !== 'object' || Array.isArray(c)) return json({ error: 'faltan datos' }, 400);
  }
  const d = { quien, accion: c.accion, texto: c.texto, id: c.id, n: c.n, color: c.color, precio: c.precio };
  try { d.de = (await env.KV.get('d:' + quien)) || ''; } catch (e) { d.de = ''; }
  try { d.aka = String(((await H.persona(quien)) || {}).aka || ''); } catch (e) { d.aka = ''; }
  if (req.method === 'GET') { const v = await alObjeto(env, 'tag-propio-ver', d); return json(v, v.error === 'red' ? 502 : 200); }
  // la billetera: con cuánto arrancó la temporada, como las crews y la Tienda
  if (d.accion === 'pedir') {
    try { const cfg = JSON.parse((await env.KV.get('precios', { cacheTtl: 60 })) || 'null'); if (cfg && Number.isInteger(cfg.inicial)) { d.inicial = cfg.inicial; d.desde = Date.parse(cfg.desde || '') || 0; } } catch (e) { /* sin precios: `todavia` si cuesta */ }
  }
  const r = await alObjeto(env, 'tag-propio-accion', d);
  return json(r, r.error ? CODIGO[r.error] || 400 : 200);
}
