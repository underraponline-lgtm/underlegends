// 👍⭐ La prueba del me gusta de los comentarios y de nominar una publicación (27/12/2026, bot/muro_votos.js): uno por persona, nunca lo tuyo,
// tres ⭐ por mes, de afuera se ve cuántos y nunca quién, el aviso no se repite, «olvidarme» y la puerta. node bot/muro_votos_prueba.mjs
import * as M from './muro_votos.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); } else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 700) : '')); }
};
const ANA = '700000000000000001', BEA = '700000000000000002', CIRO = '700000000000000003';
ok(M.mesET(Date.parse('2027-01-01T03:00:00Z')) === '2026-12' && M.mesET(Date.parse('2027-01-01T06:00:00Z')) === '2027-01', 'el mes es el de la hora del este');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const A = await import('./avisos.js');
  const db = new DatabaseSync(':memory:');
  let escritas = 0, kv = 0;
  const sql = { exec(q, ...ps) {
    const t = String(q).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const r = st.run(...ps); escritas += Number(r.changes);
    return { toArray: () => [], rowsWritten: Number(r.changes) };
  } };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
    { KV: { get: async () => null, put: async () => { kv += 1; } } });
  await new Promise((r) => setTimeout(r, 5));
  const pedir = async (ruta, d) => { const r = await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d), headers: { 'content-type': 'application/json' } })); return r.json(); };
  const v = (quien, op, x) => pedir('muro-voto', Object.assign({ quien, op }, x));
  const pub = (n) => String(n).padStart(12, 'a');
  const com = (quien, tx) => { o.sql.exec("INSERT INTO comentario (pub, quien, k, n, tx, t) VALUES (?, ?, 'ana', 'Ana', ?, ?)", pub(1), quien, tx, Date.now()); return Number(db.prepare('SELECT MAX(id) AS i FROM comentario').get().i); };
  const ver = async (r) => (await (await o.fetch(new Request('https://avisos/' + r))).json());
  const c = com(ANA, 'qué batalla');
  ok(!('g' in await ver('comentarios')) && !('es' in await ver('aplausos')), 'sin votos no viaja nada nuevo');
  const r1 = await v(BEA, 'gusta', { c });
  ok(r1.n === 1 && (await v(BEA, 'gusta', { c })).n === 1 && (await v(CIRO, 'gusta', { c })).n === 2, 'uno por persona', r1);
  ok((await v(ANA, 'gusta', { c })).error === 'tuyo' && (await v(BEA, 'gusta', { c: 999 })).error === 'no_existe', 'ni el tuyo ni uno que no existe');
  const band = () => db.prepare("SELECT titulo, visto FROM bandeja WHERE quien = ? AND clave = ?").all(ANA, 'cmg:' + c);
  ok(band().length === 1 && /A alguien/.test(band()[0].titulo) && !JSON.stringify(band()).includes(BEA), 'a la campana de quien comentó, sin decir quién', band());
  const g = await ver('comentarios');
  ok(g.g[c] === 2 && !JSON.stringify(g).includes(BEA), 'de afuera: cuántos, nunca quién', g);
  ok((await v(CIRO, 'gusta', { c, si: false })).n === 1 && (await v(BEA, 'ver')).gusta.join() === String(c) && !(await v(CIRO, 'ver')).gusta.length, 'se puede sacar, y cada uno ve lo suyo');

  for (const n of [1, 2, 3]) await v(BEA, 'estrella', { pub: pub(n) });
  const s4 = await v(BEA, 'estrella', { pub: pub(4) });
  ok(s4.error === 'sin_estrellas' && (await v(BEA, 'estrella', { pub: pub(1) })).ok && (await v(BEA, 'ver')).quedan === 0, 'tres ⭐ por mes; repetir una no gasta otra', s4);
  ok((await v(BEA, 'estrella', { pub: pub(3), si: false })).quedan === 1 && (await v(BEA, 'estrella', { pub: pub(4) })).n === 1, 'sacar una la devuelve');
  await v(CIRO, 'estrella', { pub: pub(1) });
  const es = await ver('aplausos');
  ok(es.es[pub(1)] === 2 && !JSON.stringify(es).includes(CIRO), 'y se cuentan por publicación, en el mismo pedido de las 👏', es);
  ok(M.votar(o, { quien: BEA, op: 'estrella', pub: pub(5) }, Date.now() + 32 * 86400000).ok, 'el mes que viene hay tres nuevas');
  ok((await v(BEA, 'borrar')).error && (await v('x', 'ver')).error && (await v(BEA, 'estrella', { pub: '../x' })).error, 'lo que no vale, no');
  M.olvidar(o, BEA);
  ok(!(await v(BEA, 'ver')).gusta.length && !(await v(BEA, 'ver')).estrella.length && (await v(CIRO, 'ver')).estrella.length === 1, '«olvidarme» se lleva lo suyo y nada más');
  await v(CIRO, 'gusta', { c }); o.sql.exec('UPDATE comentario SET borrado = 1 WHERE id = ?', c); M.limpiar(o, 30);
  ok(!(await v(CIRO, 'ver')).gusta.length && (await v(CIRO, 'ver')).estrella.length === 1, 'de noche se van los 👍 de un comentario borrado');

  // 🌐 la puerta del Worker
  const llego = [];
  const muro = { items: [{ id: pub(1), tipo: 'campeon', ks: ['ana'], quien: ['Ana'], t: '2026-12-20T00:00:00Z' }] };
  let mia = 'bea', quien = '300000000000000001';
  const env = { DISCORD_TOKEN: 'x'.repeat(30), KV: { get: async (k) => (k === 'web:muro' ? JSON.stringify(muro) : /^d:/.test(k) ? mia : null) },
    AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
      if (String(u).endsWith('/sesion/quien')) return new Response(JSON.stringify({ quien }));
      if (String(u).endsWith('/muro-voto')) llego.push(JSON.parse(op.body));
      return new Response('{"ok":true}');
    } }) } };
  const puerta = async (cuerpo, h) => { const y = await A.rutaAvisos(new Request('https://x/avisos/muro-voto', { method: 'POST', body: JSON.stringify(cuerpo), headers: h || {} }), env, '/avisos/muro-voto'); return [y.status, JSON.parse(await y.text())]; };
  const ses = { 'x-lg-ses': 'b'.repeat(40) };
  const e1 = [(await puerta({ op: 'ver' }))[0], (await puerta({ op: 'gusta', c: 'x' }, ses))[0], (await puerta({ op: 'estrella', id: pub(9) }, ses))[0]];
  ok(e1.join() === '401,400,404' && !llego.length, 'sin sesión, mal escrito o una publicación que no existe: no llega', e1);
  mia = 'ana';
  ok((await puerta({ op: 'estrella', id: pub(1) }, ses))[0] === 403 && !llego.length, 'la tuya no la nominas');
  mia = 'bea';
  const e2 = await puerta({ op: 'estrella', id: pub(1), quien: ANA }, ses);
  ok(e2[0] === 200 && llego[0].quien === quien && llego[0].pub === pub(1), 'y la de otro sí, a tu nombre aunque pidas ser otro', [e2, llego]);
  const fs = await import('node:fs');
  const w = fs.readFileSync(new URL('./paginas/_worker.js', import.meta.url), 'utf8'), dep = fs.readFileSync(new URL('./desplegar.py', import.meta.url), 'utf8');
  ok(/'\/api\/avisos\/muro-voto': 'POST'/.test(w) && /'muro_votos\.js'/.test(dep), 'la página llega a la ruta y el desplegador sube el módulo');
}
console.log(fallas ? '🔴 muro_votos_prueba: ' + fallas + ' mal, ' + bien + ' bien' : '✅ muro_votos_prueba: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
