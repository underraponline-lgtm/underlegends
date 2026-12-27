// ✒️ La prueba de un tag para cada quien (27/12/2026, bot/tag_propio.js): apagado de fábrica, sólo Premium, uno incluido al mes y el segundo cobrado,
// nadie ve los dibujos antes de la revisión, elegir uno, el color, el de antes guardado, la devolución y las puertas. node bot/tag_propio_prueba.mjs
import * as W from './tag_propio.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); } else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 700) : '')); }
};
const ANA = '700000000000000001', BEA = '700000000000000002';
ok(W.mesDe(Date.parse('2027-01-01T03:00:00Z')) === '2026-12' && W.mesDe(Date.parse('2027-01-01T06:00:00Z')) === '2027-01', 'el mes cambia a medianoche del este');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const A = await import('./avisos.js');
  const db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...ps) {
    const t = String(q).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    return { toArray: () => [], rowsWritten: Number(st.run(...ps).changes) };
  } };
  const r2 = new Map();
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
    { KV: { get: async () => null, put: async () => {} }, CARTAS: { put: async (k, b) => { r2.set(k, b.length); }, delete: async (ks) => { [].concat(ks).forEach((k) => r2.delete(k)); } } });
  await new Promise((r) => setTimeout(r, 5));
  const prem = new Set([ANA]);
  o.pasePremium = (q) => (prem.has(q) ? [0, null] : null);
  const plata = () => db.prepare("SELECT COALESCE(SUM(monto), 0) AS s FROM tienda WHERE id LIKE 'tag%'").get().s;
  const pedir = async (ruta, d) => (await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d), headers: { 'content-type': 'application/json' } }))).json();
  const a = (accion, x, quien = ANA) => pedir('tag-propio-accion', Object.assign({ quien, accion, de: quien === ANA ? 'ana' : 'bea', aka: 'Ana', inicial: 5000, desde: 0 }, x));
  const c = (accion, x) => pedir('tag-propio-ciclo', Object.assign({ accion, base: 'https://r2.x' }, x));
  const webp = Buffer.concat([Buffer.from('RIFF0000WEBP'), Buffer.alloc(60)]).toString('base64');
  const cuatro = [1, 2, 3, 4].map((n) => ({ e: 'e' + n, b64: webp }));

  const v0 = await pedir('tag-propio-ver', { quien: ANA, aka: 'Ana' });
  ok((await a('pedir', { texto: 'rapeo oscuro' })).error === 'apagado' && v0.on === 0 && !Object.keys((await pedir('tag-propio-publicos', {})).tags).length, 'de fábrica está apagado', v0);
  await c('prender');
  ok((await a('pedir', { texto: 'hola' }, BEA)).error === 'premium' && (await a('pedir', { texto: 'x' })).error === 'texto' && (await a('pedir', { texto: 'hola', de: '' })).error === 'perfil', 'sólo con Premium, contando algo y con perfil');
  const v1 = await a('pedir', { texto: 'rapeo oscuro y soy de Rosario' });
  ok(v1.ok && v1.pedido.estado === 'dibujando' && v1.gratis === 0 && v1.precio === 4000 && plata() === 0, 'el primero del mes va incluido', v1);
  ok((await a('pedir', { texto: 'otro' })).error === 'ya', 'uno a la vez');
  const q1 = await c('cola');
  ok(q1.cola.length === 1 && q1.cola[0].aka === 'Ana' && !JSON.stringify(q1).includes(ANA), 'la cola trae el nombre y lo que contó, sin la cuenta', q1);
  const id = q1.cola[0].id;
  ok((await c('opciones', { id, ops: [{ e: 'x', b64: Buffer.from('<svg onload=1>'.repeat(9)).toString('base64') }] })).error === 'imagen' && !r2.size, 'lo que no es un WebP no entra');
  await c('opciones', { id, ops: cuatro });
  const v2 = await pedir('tag-propio-ver', { quien: ANA });
  ok(r2.size === 4 && v2.pedido.estado === 'dibujando' && !v2.pedido.ops.length && (await a('elegir', { id, n: 1 })).error === 'todavia', 'antes de la revisión no ve nada ni elige', v2);
  await c('revisar', { id, si: [2, 4] });
  const v3 = await pedir('tag-propio-ver', { quien: ANA });
  const cam = db.prepare("SELECT titulo, cuerpo FROM bandeja WHERE quien = ? AND clave = ?").all(ANA, 'tag:' + id);
  ok(v3.pedido.estado === 'elige' && v3.pedido.ops.map((x) => x.n).join() === '1,2' && r2.size === 2 && cam.length === 1 && /2/.test(cam[0].cuerpo), 'quedan los que se leen bien, y le llega el aviso', [v3, cam]);
  ok((await a('elegir', { id, n: 1 }, BEA)).error === 'no_esta' && (await a('elegir', { id, n: 9 })).error === 'no_esta', 'el de otra persona no se toca');
  const v4 = await a('elegir', { id, n: 2, color: '#FFCC00' });
  ok(v4.mio && v4.mio.color === '#ffcc00' && v4.mio.puesto === 1 && !v4.pedido && r2.size === 1, 'el que elige queda puesto y los otros se borran', v4);
  const p1 = await pedir('tag-propio-publicos', {});
  ok(p1.tags.ana && p1.tags.ana[0] === v4.mio.u && p1.tags.ana[1] === '#ffcc00' && !/Rosario|7000000/.test(JSON.stringify(p1)), 'lo público: la dirección y el color, nada de lo que contó', p1);
  ok((await a('color', { id, color: 'red' })).error === 'color' && (await a('color', { id, color: '#00ff00' })).mio.color === '#00ff00' && (await pedir('tag-propio-publicos', {})).tags.ana[1] === '#00ff00', 'cambiar el color se ve al momento');

  ok((await a('pedir', { texto: 'otro distinto', precio: 4000, inicial: 3000 })).error === 'saldo' && (await a('pedir', { texto: 'otro distinto', precio: 4000, inicial: undefined })).error === 'todavia', 'el segundo del mes cuesta: sin puntos o sin billetera no se pide');
  const viejo = await a('pedir', { texto: 'otro distinto' });
  ok(viejo.error === 'precio' && viejo.precio === 4000 && plata() === 0, 'a quien su pantalla le decía «gratis» no se le cobra: se le dice el precio', viejo);
  const v5 = await a('pedir', { texto: 'otro distinto', precio: 4000 });
  ok(v5.ok && plata() === -4000, 'y con puntos se cobra', [v5, plata()]);
  const id2 = (await c('cola')).cola[0].id;
  const n1 = await c('no', { id: id2, nota: 'El nombre no salía bien.' });
  ok(n1.devuelto === 4000 && plata() === 0 && (await pedir('tag-propio-ver', { quien: ANA })).pedido === null, 'si no se pudo, vuelve lo pagado', n1);
  await a('pedir', { texto: 'el tercero', precio: (await pedir('tag-propio-ver', { quien: ANA })).precio });
  const id3 = (await c('cola')).cola[0].id;
  await c('opciones', { id: id3, ops: cuatro }); await c('revisar', { id: id3, si: [1] });
  const v6 = await a('elegir', { id: id3, n: 1 });
  prem.delete(ANA);
  const v7 = await a('poner', { id });
  ok(v6.guardados.length === 2 && v6.mio.id === id3 && v7.mio.id === id && v7.premium === 0 && (await a('pedir', { texto: 'uno más' })).error === 'premium', 'el de antes queda guardado y se puede volver a poner, también sin Premium', v7);
  ok((await a('quitar', {})).mio === null && !(await pedir('tag-propio-publicos', {})).tags.ana, 'y quitárselo');
  await W.olvidar(o, ANA);
  ok(!db.prepare('SELECT 1 AS x FROM tag_propio').all().length && !r2.size, 'al olvidar a alguien no quedan ni sus filas ni sus dibujos');

  // ⚡ las puertas del Worker
  const lleg = [];
  const env = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => { lleg.push([String(u).split('/').pop(), JSON.parse(op.body)]); return new Response('{"ok":true}'); } }) },
    KV: { get: async (k) => (k === 'd:' + ANA ? 'ana' : k === 'precios' ? '{"inicial":5000,"desde":"2026-11-01"}' : null) } };
  const hit = async (p, met, cuerpo, ses, ciclo) => (await W.ruta(new Request('https://x' + p, { method: met, body: cuerpo ? JSON.stringify(cuerpo) : undefined }), env, !!ciclo, async () => ses || '',
    { persona: async () => ({ aka: 'Ana' }), base: 'https://r2.x' })).status;
  ok([await hit('/tag-propio', 'GET'), await hit('/tag-propio/ciclo', 'POST', {}), await hit('/tag-propio', 'PUT'), await hit('/tag-propio/x', 'GET')].join() === '401,403,405,404' && !lleg.length, 'sin sesión o sin la clave no llega nada');
  await hit('/tag-propio', 'POST', { accion: 'pedir', texto: 'hola', quien: BEA, de: 'bea', inicial: 999999, aka: 'Otra' }, ANA);
  ok(lleg[0][1].quien === ANA && lleg[0][1].de === 'ana' && lleg[0][1].inicial === 5000 && lleg[0][1].aka === 'Ana', 'quién es, su perfil y su billetera los pone el Worker, no el pedido', lleg);
  const fs = await import('node:fs');
  const w = fs.readFileSync(new URL('./paginas/_worker.js', import.meta.url), 'utf8'), dep = fs.readFileSync(new URL('./desplegar.py', import.meta.url), 'utf8');
  ok(/'\/api\/tag-propio'/.test(w) && /'tag_propio\.js'/.test(dep), 'la página llega a la ruta y el desplegador sube el módulo');
}
console.log(fallas ? '🔴 tag_propio_prueba: ' + fallas + ' mal, ' + bien + ' bien' : '✅ tag_propio_prueba: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
