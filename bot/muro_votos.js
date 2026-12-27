// 👍⭐ PUBLICACIONES, SEGUNDA TANDA (27/12/2026; aprobada el 20/11 con el rediseño 7.24). Dos votos de la gente:
//   · 👍 «me gusta» en un comentario: uno por persona, nunca en el tuyo, y se puede sacar.
//   · ⭐ nominar una publicación a los MES AWARDS («Publicación del mes»): `ESTRELLAS_MES` por persona y por mes, nunca una tuya.
//     Hay pocas, así que cada una vale 3 👏 al elegir la del mes (`ESTRELLA_VALE` de bot/mes_otros.py).
// ⚠️ Lo de adentro. Los botones los trae la página nueva: mientras tanto nadie llama a la ruta.
// 🔒 De afuera se ve CUÁNTOS, nunca quién. «Olvidarme» los borra y mudar de cuenta los lleva (`TABLAS_QUIEN`).
export const ESTRELLAS_MES = 3;
export const GUSTAS_DIA = 60;
//: 🔔 con cuántos 👍 se le cuenta a quien comentó (a la campana, sin push): el primero y pocos más
export const AVISA = [1, 5, 10, 25];
export const OPS = ['ver', 'gusta', 'estrella'];
const QUIEN = /^[0-9]{5,25}$/, PUB = /^[0-9a-f]{12}$/;
const HUB = 'https://underlegends.pages.dev';
const todos = (o, q, ...p) => o.sql.exec(q, ...p).toArray();
const cuantos = (o, q, ...p) => Number(todos(o, q, ...p)[0].n);
/** El mes de hoy en hora del este, `AAAA-MM`. Pura. */
export const mesET = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit' }).format(new Date(t)).slice(0, 7);

export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS cm_gusta (c INTEGER NOT NULL, quien TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (c, quien)) WITHOUT ROWID');
  sql.exec('CREATE INDEX IF NOT EXISTS cm_gusta_q ON cm_gusta (quien)');
  sql.exec('CREATE TABLE IF NOT EXISTS pub_estrella (pub TEXT NOT NULL, quien TEXT NOT NULL, mes TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (pub, quien)) WITHOUT ROWID');
  sql.exec('CREATE INDEX IF NOT EXISTS pub_estrella_q ON pub_estrella (quien, mes)');
}
export const TABLAS_QUIEN = ['cm_gusta', 'pub_estrella'];
export function olvidar(o, quien) { for (const t of TABLAS_QUIEN) o.sql.exec('DELETE FROM ' + t + ' WHERE quien = ?', String(quien)); }
/** 🧹 cada noche: los 👍 de comentarios que ya no se muestran, y las ⭐ de hace más de seis meses. */
export function limpiar(o, dias, ahora = Date.now()) {
  o.sql.exec('DELETE FROM cm_gusta WHERE c NOT IN (SELECT id FROM comentario WHERE t > ? AND borrado = 0)', ahora - dias * 86400000);
  o.sql.exec('DELETE FROM pub_estrella WHERE t < ?', ahora - 190 * 86400000);
}

/** 👍 `{comentario: cuántos}`, para `/comentarios`. Sin ninguno, `undefined` (no viaja). */
export function gustas(o) {
  const g = {};
  for (const r of todos(o, 'SELECT c, COUNT(*) AS n FROM cm_gusta GROUP BY c')) g[r.c] = Number(r.n);
  return Object.keys(g).length ? g : undefined;
}
/** ⭐ `{publicación: cuántas}`, para `/aplausos` (la página y `bot/mes_otros.py`). */
export function estrellas(o) {
  const n = {};
  for (const r of todos(o, 'SELECT pub, COUNT(*) AS n FROM pub_estrella GROUP BY pub')) n[r.pub] = Number(r.n);
  return Object.keys(n).length ? n : undefined;
}

/** Lo tuyo: qué comentarios te gustan, qué publicaciones nominaste y cuántas ⭐ te quedan este mes. */
export function mio(o, quien, ahora = Date.now()) {
  const m = mesET(ahora);
  return { ok: true, gusta: todos(o, 'SELECT c FROM cm_gusta WHERE quien = ? ORDER BY t DESC LIMIT 300', quien).map((x) => x.c),
    estrella: todos(o, 'SELECT pub FROM pub_estrella WHERE quien = ? ORDER BY t DESC LIMIT 60', quien).map((x) => x.pub),
    quedan: Math.max(0, ESTRELLAS_MES - cuantos(o, 'SELECT COUNT(*) AS n FROM pub_estrella WHERE quien = ? AND mes = ?', quien, m)) };
}

/** `/muro-voto` del objeto: `{quien, op, c, pub, si}`. La publicación (`pub`) ya la buscó y la revisó el Worker. */
export function votar(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || ''), op = String((d && d.op) || ''), si = !(d && d.si === false);
  if (!QUIEN.test(quien) || !OPS.includes(op)) return { error: 'faltan datos' };
  if (op === 'ver') return mio(o, quien, ahora);
  if (op === 'gusta') {
    const c = Number(d.c);
    const f = Number.isInteger(c) ? todos(o, 'SELECT quien, pub, tx FROM comentario WHERE id = ? AND borrado = 0', c)[0] : null;
    if (!f) return { error: 'no_existe' };
    if (f.quien === quien) return { error: 'tuyo' };
    let nuevo = false;
    if (si) {
      if (!o.cuentaCambio(quien, 'cm_gusta', GUSTAS_DIA)) return { error: 'espera' };
      nuevo = o.sql.exec('INSERT OR IGNORE INTO cm_gusta (c, quien, t) VALUES (?, ?, ?)', c, quien, ahora).rowsWritten > 0;
    } else o.sql.exec('DELETE FROM cm_gusta WHERE c = ? AND quien = ?', c, quien);
    const n = cuantos(o, 'SELECT COUNT(*) AS n FROM cm_gusta WHERE c = ?', c);
    // 🔔 sin decir quién. El mismo aviso se pisa, y sólo cuando es uno NUEVO: poner y sacar no vuelve a sonar en cada toque
    if (nuevo && AVISA.includes(n)) {
      o.aBandeja(f.quien, 'cmg:' + c, 'comentario', n === 1 ? '👍 A alguien le gustó tu comentario' : '👍 A ' + n + ' personas les gustó tu comentario',
        '«' + String(f.tx).slice(0, 120) + '»', HUB + '/freestyle-rap/publicaciones/' + f.pub, '', ahora);
    }
    return { ok: true, c, n, si: si ? 1 : 0 };
  }
  const p = String(d.pub || ''), mes = mesET(ahora);
  if (!PUB.test(p)) return { error: 'faltan datos' };
  if (si) {
    const ya = todos(o, 'SELECT 1 AS x FROM pub_estrella WHERE pub = ? AND quien = ?', p, quien).length;
    if (!ya && cuantos(o, 'SELECT COUNT(*) AS n FROM pub_estrella WHERE quien = ? AND mes = ?', quien, mes) >= ESTRELLAS_MES) return { error: 'sin_estrellas', quedan: 0 };
    o.sql.exec('INSERT OR IGNORE INTO pub_estrella (pub, quien, mes, t) VALUES (?, ?, ?, ?)', p, quien, mes, ahora);
  } else o.sql.exec('DELETE FROM pub_estrella WHERE pub = ? AND quien = ?', p, quien);
  return { ok: true, pub: p, n: cuantos(o, 'SELECT COUNT(*) AS n FROM pub_estrella WHERE pub = ?', p), si: si ? 1 : 0, quedan: mio(o, quien, ahora).quedan };
}

const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/**
 * 🌐 `POST /avisos/muro-voto`: con tu sesión. Para la ⭐, la publicación se busca en el muro que dejó el ciclo y pasa por la misma
 * revisión que felicitar (`validar`: que exista, que se pueda, cuenta de 30 días y que no sea tuya).
 */
export async function ruta(req, env, quienPide, validar) {
  const crudo = await req.text();
  let d = null;
  try { d = crudo.length > 1024 ? null : JSON.parse(crudo || '{}'); } catch (e) { d = null; }
  if (!d || typeof d !== 'object' || !OPS.includes(d.op) || (d.op === 'gusta' && !/^[0-9]{1,12}$/.test(String(d.c || '')))
    || (d.op === 'estrella' && !PUB.test(String(d.id || '')))) return json({ error: 'faltan datos' }, 400);
  const q = await quienPide(req, env, {});
  if (!q.id) return json({ error: q.error }, q.estado);
  // sacar una ⭐ no pide nada: la publicación pudo salir del muro
  if (d.op === 'estrella' && d.si !== false) {
    let items = [];
    try { items = (JSON.parse((await env.KV.get('web:muro', { cacheTtl: 60 })) || '{}').items) || []; } catch (e) { items = []; }
    const mios = [];
    for (const p of ['d:', 'dn:']) { try { const k = await env.KV.get(p + q.id); if (k) mios.push(k); } catch (e) { /* la publicación igual dice de quién es */ } }
    const v = validar(items, { id: d.id }, q.id, mios, Date.now());
    if (v.error) return json(v, v.estado);
  }
  return env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/muro-voto', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ quien: q.id, op: d.op, c: Number(d.c) || 0, pub: String(d.id || ''), si: d.si !== false }) });
}
