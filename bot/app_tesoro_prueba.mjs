// 🐉 La prueba del Tesoro del Dragón por la app y la campana (`appTesoro()`, 29/11/2026) y de lo que cuenta el objeto para
// las insignias del día 7 de la bienvenida y de los hitos de la racha (`insigniasCiclo()`), sobre el objeto de verdad
// (SQLite de Node), y las dos puertas del Worker. node bot/app_tesoro_prueba.mjs
import * as A from './avisos.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 500) : '')); }
};

// ── lo puro ──
ok(A.tipoDrop(A.APP_TESORO) === 'cofre' && A.cofreDe(A.APP_TESORO) === 4 && A.COFRES[4].n === 'Tesoro del Dragón' && !A.esMerito(A.APP_TESORO),
  'el premio es el Tesoro del Dragón (el cofre 4), y no es «por ganar»: se abre sin pedir ser Miembro de DRA');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
} else {
  const db = new DatabaseSync(':memory:');
  const sql = {
    exec(q, ...ps) {
      const t = String(q).trim();
      if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
      const st = db.prepare(t);
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
      const r = st.run(...ps);
      return { toArray: () => [], rowsWritten: Number(r.changes) };
    },
  };
  const ANA = '111111111111111111', BEA = '222222222222222222', CAMI = '333333333333333333', DANI = '444444444444444444';
  let lecturas = 0;
  const KV = { get: async (k) => { lecturas += 1; return ({ ['d:' + ANA]: 'ana', ['d:' + CAMI]: 'cami', ['d:' + DANI]: 'dani' })[k] ?? null; } };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() }, { KV });
  await new Promise((r) => setTimeout(r, 5));
  const sub = (ep, quien, prueba = 0, enviados = 0, fallos = 0) => sql.exec('INSERT INTO subs (endpoint, p256dh, auth, svs, alta, visto, enviados, ' +
    'fallos, prueba, quien) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', ep, 'p', 'a', '', 1, 1, enviados, fallos, prueba, quien);
  const EP = (n) => 'https://fcm.googleapis.com/fcm/send/' + n;
  sub(EP('ana'), ANA, 1700000000000);
  sub(EP('suelto'), '', 1700000000000);
  sub(EP('bea'), BEA, 1700000000000);
  sub(EP('sinprueba'), CAMI);
  sub(EP('muerta'), CAMI, 1700000000000, 0, 5);
  sub(EP('enviados'), DANI, 0, 3);
  const T = Date.UTC(2026, 10, 29, 18);
  const pedir = (quien, ep, como = 'app') => o.appTesoro({ quien, endpoint: ep, como }, T);
  const drops = (q) => sql.exec('SELECT origen, min FROM drops WHERE quien = ? ORDER BY id', q).toArray();

  ok((await pedir('x', EP('ana'))).error === 'faltan datos' && (await pedir(ANA, '')).error === 'faltan datos', 'sin cuenta o sin dispositivo, nada');
  ok((await pedir(ANA, EP('ana'), '')).error === 'instala' && (await pedir(ANA, EP('ana'), 'navegador')).error === 'instala',
    'sin la app instalada, todavía no');
  ok((await pedir(ANA, EP('otro'))).error === 'campana', 'sin la campana anotada en ese dispositivo, todavía no');
  ok((await pedir(ANA, EP('suelto'))).error === 'vincula' && (await pedir(ANA, EP('bea'))).error === 'vincula',
    'la campana tiene que estar vinculada a TU cuenta: la de otro, o una suelta, no cuenta');
  ok((await pedir(CAMI, EP('sinprueba'))).error === 'prueba' && (await pedir(CAMI, EP('muerta'))).error === 'prueba',
    'una campana que nunca recibió un aviso (o que ya no recibe) no cuenta: un endpoint inventado no cobra');
  lecturas = 0;
  ok((await pedir(BEA, EP('bea'))).error === 'verificate' && lecturas === 1 && !drops(BEA).length,
    'sin verificarse, nada (y la lectura de KV es lo último: sólo la paga quien ya cumple lo demás)');
  const r1 = await pedir(ANA, EP('ana'));
  const b1 = sql.exec("SELECT tipo, titulo, url FROM bandeja WHERE quien = ? AND clave = 'app-tesoro'", ANA).toArray()[0];
  ok(r1.ok && r1.dio && JSON.stringify(drops(ANA)) === JSON.stringify([{ origen: A.APP_TESORO, min: 0 }]) && b1 && /Tesoro del Dragón/.test(b1.titulo)
    && /\/tienda$/.test(b1.url), 'con las dos (la app y la campana) y verificada: el Tesoro, y el aviso en la campana', JSON.stringify([r1, drops(ANA), b1]));
  lecturas = 0;
  const r2 = await pedir(ANA, EP('ana'));
  const r3 = await pedir(ANA, EP('ana'), 'instalo');
  ok(r2.ok && r2.ya && r3.ok && r3.ya && drops(ANA).length === 1 && lecturas === 0, 'una vez por cuenta: pedirlo de nuevo no da otro (ni lee KV)');
  // el mismo dispositivo, vinculado después a otra cuenta verificada: no da un segundo Tesoro
  sql.exec('UPDATE subs SET quien = ? WHERE endpoint = ?', CAMI, EP('ana'));
  ok((await pedir(CAMI, EP('ana'))).error === 'dispositivo' && !drops(CAMI).length, 'y uno por dispositivo: cambiar de cuenta no cobra dos veces');
  const r4 = await pedir(DANI, EP('enviados'), 'instalo');
  ok(r4.ok && r4.dio && drops(DANI).length === 1, 'una campana que ya recibió avisos de verdad vale igual, y la recién instalada desde el navegador también');
  // ⚡ concurrencia: dos pedidos a la vez de la misma cuenta (el `await` de KV en el medio) dan uno solo
  sub(EP('dos1'), '555555555555555555', 1);
  sub(EP('dos2'), '555555555555555555', 1);
  KV.get = async (k) => { await new Promise((r) => setTimeout(r, 5)); return k === 'd:555555555555555555' ? 'eli' : null; };
  const [p1, p2] = await Promise.all([pedir('555555555555555555', EP('dos1')), pedir('555555555555555555', EP('dos2'))]);
  ok([p1, p2].filter((x) => x.dio).length === 1 && [p1, p2].filter((x) => x.ya).length === 1 && drops('555555555555555555').length === 1,
    'dos pedidos a la vez: uno da, el otro dice que ya', JSON.stringify([p1, p2]));
  // olvidar se lleva el Tesoro y su fila
  await o.olvidar({ quien: DANI });
  ok(!drops(DANI).length && !sql.exec('SELECT 1 AS x FROM app_tesoro WHERE quien = ?', DANI).toArray().length, 'olvidar se lleva el Tesoro y su fila');

  // ── 🎖️ lo que cuenta el objeto para las insignias ──
  const pdt = (id, q, t) => sql.exec('INSERT OR IGNORE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, 100, ?)', id, q, t);
  for (let i = 1; i <= 7; i++) pdt('bien:' + ANA + ':' + i, ANA, 1000 + i);
  for (let i = 1; i <= 3; i++) pdt('bien:' + BEA + ':' + i, BEA, 2000 + i);
  pdt('rhito:' + ANA + ':2026-10-01:14', ANA, 5000);
  pdt('rhito:' + ANA + ':2026-11-01:14', ANA, 9000);
  pdt('rhito:' + ANA + ':2026-10-01:30', ANA, 6000);
  pdt('rhito:' + BEA + ':2026-10-01:7', BEA, 7000);
  pdt('rdia:2026-10-01:' + CAMI, CAMI, 1);
  pdt('bienx:' + CAMI + ':7', CAMI, 1);
  const ic = o.insigniasCiclo();
  const hitos = ic.hitos.map((h) => h.join(':')).sort();
  ok(ic.ok && JSON.stringify(ic.bien) === JSON.stringify([[ANA, 1007]]) && hitos.join() === [ANA + ':14:5000', ANA + ':30:6000'].join()
    && ic.dias === 7 && ic.de.join() === '14,30',
  'el día 7 (sólo quien lo cobró) y cada hito una vez, con la primera vez; lo que no es un hito ni de la bienvenida no entra', JSON.stringify(ic));
  const plan = db.prepare("EXPLAIN QUERY PLAN SELECT id, quien, t FROM tienda WHERE id >= 'bien:' AND id < 'bien;'").all().map((x) => x.detail).join(' ');
  ok(/USING (INDEX|PRIMARY KEY)|sqlite_autoindex/i.test(plan), 'y en frío es barato: un rango sobre la clave, no la tabla entera', plan);

  // ── las dos puertas del Worker ──
  const llego = [];
  const tok = 'x'.repeat(30);
  const env = { DISCORD_TOKEN: tok, AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
    const s = String(u);
    if (s.endsWith('/sesion/quien')) return new Response(JSON.stringify({ quien: ANA }));
    if (s.endsWith('/uso')) return new Response('{"ok":true}');
    llego.push([s, op && op.body]);
    return new Response('{"ok":true}');
  } }) } };
  const puerta = (ruta, metodo, cuerpo, h) => A.rutaAvisos(new Request('https://x' + ruta, { method: metodo, body: cuerpo, headers: h || {} }), env, ruta);
  const ses = { 'x-lg-ses': 'b'.repeat(40) };
  const sin = await puerta('/avisos/app-tesoro', 'POST', JSON.stringify({ endpoint: EP('ana'), como: 'app' }));
  const mal = await puerta('/avisos/app-tesoro', 'POST', JSON.stringify({ endpoint: 'javascript:1', como: 'app' }), ses);
  const con = await puerta('/avisos/app-tesoro', 'POST', JSON.stringify({ endpoint: EP('ana'), como: 'raro', quien: BEA }), ses);
  ok(sin.status === 401 && mal.status === 400 && con.status === 200 && llego.length === 1 && llego[0][0] === 'https://avisos/app-tesoro'
    && llego[0][1] === JSON.stringify({ quien: ANA, endpoint: EP('ana'), como: '' }),
  'el Tesoro por la puerta: sin sesión no; quién lo dice la sesión (no el cuerpo), y un «como» raro no pasa', JSON.stringify(llego));
  llego.length = 0;
  const k = await A.claveCiclo(tok);
  const n1 = await puerta('/avisos/insignias-ciclo', 'GET');
  const n2 = await puerta('/avisos/insignias-ciclo', 'GET', undefined, { 'x-lg-ciclo': k });
  ok(n1.status === 404 && n2.status === 200 && llego.length === 1 && llego[0][0] === 'https://avisos/insignias-ciclo',
    'lo de las insignias trae Discord IDs: sólo con la clave del ciclo', JSON.stringify(llego));
}

console.log('\n  ' + (fallas ? '🔴 ' + fallas + ' mal' : 'todo bien') + ' (' + bien + ' bien)');
process.exit(fallas ? 1 : 0);
