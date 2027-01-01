// 🎁 La prueba de los premios por seguir nuestras redes (27/12/2026, bot/redes_premio.js): apagado no cambia nada, los tres escalones una sola vez,
// quien ya cobró lo de antes, la pieza que no tiene y nunca una que no se puede ganar, la mudanza y las puertas. node bot/redes_premio_prueba.mjs
import fs from 'node:fs';
import * as W from './redes_premio.js';
import * as T from './tienda.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); } else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 900) : '')); }
};
const lee = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const ANA = '700000000000000001', BEA = '700000000000000002', CIN = '700000000000000003', DAN = '700000000000000004', EVA = '700000000000000005', NUE = '700000000000000009';
ok(JSON.stringify([...W.REDES].sort()) === JSON.stringify(JSON.parse(lee('../datos/servidores.json')).servidores.DRA.redes.sort()),
  'las redes y sus links son los de datos/servidores.json (si cambian allá, cambian en REDES)');

// ── la pieza asegurada, sola
const pz = (r, t = [], x = {}) => Object.assign({ c: 'aro', r, t, n: 'Pieza' }, x);
const PIEZAS = {
  A1: pz(0), A2: pz(1), A3: pz(2), A4: pz(2), A5: pz(3), A6: pz(4), A7: pz(5),
  // las que no se pueden ganar así: ninguna puede salir nunca
  B1: pz(2, ['num']), B2: pz(3, ['prem']), B3: pz(4, ['col']), B4: pz(4, ['nav']), B5: pz(4, ['pronto']), B6: pz(3, ['inc'], { g: 'A5' }), B7: pz(2, ['gratis']),
  B8: pz(4, [], { hasta: Date.now() - 1000 }), B9: pz(3, ['rot']), S1: pz(4, [], { c: 'serv' }),
};
const cat = T.catalogoValido({ abierta: true, temp: 't1', precios: [100, 200, 300, 400, 500, 600], piezas: PIEZAS, vitrina: { ids: ['A1'] },
  navidad: { desde: 1, hasta: 2 }, colecciones: { K1: { n: 'K', piezas: ['A1', 'A2'], premio: 'B3' } } });
ok(cat.piezas && !cat.error, 'el catálogo de prueba vale', cat);
const TODAS = Object.keys(PIEZAS), salen = new Set();
for (let i = 0; i < 400; i++) for (const r of [2, 3, 4]) salen.add(T.elegirAsegurada(cat, new Set(), r, r === 4 ? 4 : 5, r, Math.random));
ok([...salen].sort().join() === 'A3,A4,A5,A6', 'nunca sale una edición, Premium, premio de colección, Navidad, incluida, gratis, vencida, fuera de la vitrina ni un servicio', [...salen]);
ok(T.elegirAsegurada(cat, new Set(['A3', 'A4']), 2, 5, 2, () => 0) === 'A5' && T.elegirAsegurada(cat, new Set(['A6']), 4, 4, 4, () => 0) === '', '«Épica o mejor»: sin Épicas por ganar, otra mejor; la Legendaria es Legendaria y no sube');
ok(T.elegirAsegurada(cat, new Set(['A6', 'A7']), 2, 5, 4, () => 0) === 'A5' && T.elegirAsegurada(cat, new Set(['A5', 'A6', 'A7']), 3, 5, 3, () => 0) === '', 'arriba no queda: baja hasta la asegurada y nunca más abajo');
const conG = { piezas: Object.assign({ C1: pz(2) }, Object.fromEntries(Array.from({ length: 20 }, (x, i) => ['P' + (i + 1), pz(2, [], i ? { g: 'P1' } : {})]))), vitrina: { ids: [] }, gratis: {}, ediciones: {} };
let c1 = 0;
for (let i = 0; i < 2000; i++) if (T.elegirAsegurada(conG, new Set(), 2, 5, 2, Math.random) === 'C1') c1++;
ok(c1 > 800 && c1 < 1200, 'las variantes de una pieza cuentan como una', c1);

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
  // la transacción de verdad: si algo revienta adentro, vuelve todo
  const transactionSync = (f) => { db.exec('BEGIN'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const o = new A.Avisos({ storage: { sql, transactionSync, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
    { KV: { get: async () => null, put: async () => {} } });
  await new Promise((r) => setTimeout(r, 5));
  const pedir = async (ruta, d) => (await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d), headers: { 'content-type': 'application/json' } }))).json();
  const ver = (quien) => pedir('redes-premio-ver', { quien, de: 'x' });
  const marcar = (quien, red) => pedir('redes-premio-accion', { quien, de: 'x', accion: 'marcar', red });
  const cobrar = (quien, n, de = 'x') => pedir('redes-premio-accion', { quien, de, accion: 'cobrar', n });
  const viejo = (quien, ...rs) => pedir('nuevo', { quien, v: true, hechos: rs.map((r) => 'red:' + r) });
  const ors = (quien) => db.prepare('SELECT origen FROM drops WHERE quien = ? ORDER BY id').all(quien).map((r) => r.origen);
  const plata = (quien) => db.prepare("SELECT COALESCE(SUM(monto), 0) AS s FROM tienda WHERE quien = ? AND id LIKE 'redes:%'").get(quien).s;
  const inv = (quien) => db.prepare('SELECT pieza, origen, pagado FROM tienda_inv WHERE quien = ? ORDER BY t, pieza').all(quien);
  const est = (v) => v.escalones.map((x) => x.estado).join();

  // apagado: la página de hoy, igual
  const n0 = await viejo(BEA, 'instagram', 'tiktok');
  ok(ors(BEA).join() === 'star:red:instagram,star:red:tiktok' && n0.redes.sort().join() === 'instagram,tiktok', 'apagado, la página de hoy sigue dando un Star Dragon por red', [n0, ors(BEA)]);
  const v0 = await ver(ANA);
  ok(v0.on === 0 && v0.redes.length === 8 && est(v0) === 'falta,falta,falta' && (await marcar(ANA, 'x')).error === 'apagado' && (await cobrar(ANA, 1)).error === 'apagado', 'de fábrica está apagado', v0);
  ok((await pedir('redes-premio-ciclo', { accion: 'prender' })).on === true, 'se prende con la clave del ciclo');

  // marcar y cobrar
  ok((await marcar(ANA, 'myspace')).error === 'no_esta' && (await cobrar(ANA, 1)).error === 'falta' && (await cobrar(ANA, 2)).error === 'no_esta', 'una red que no es nuestra, un escalón sin llegar y uno que no existe');
  await marcar(ANA, 'x');
  const v1 = await marcar(ANA, 'x');
  ok(v1.n === 1 && est(v1) === 'cobrar,falta,falta' && !ors(ANA).length, 'marcar dos veces la misma cuenta una, y marcar no paga', v1);
  ok((await cobrar(ANA, 1, '')).error === 'perfil', 'sin verificar no se cobra');
  ok((await cobrar(ANA, 1)).error === 'todavia' && !ors(ANA).length && est(await ver(ANA)) === 'cobrar,falta,falta', 'sin el catálogo no se da nada ni queda cobrado');
  // con una Legendaria de sobra, para que la de cada quien no dependa del azar
  o.guardar('tienda_cat', Object.assign({}, cat, { piezas: Object.assign({}, cat.piezas, { A8: Object.assign({}, cat.piezas.A6) }) }));
  const v2 = await cobrar(ANA, 1), d1 = v2.escalones[0].dio;
  ok(v2.escalones[0].estado === 'cobrado' && ors(ANA).join() === 'star:redes:1' && d1.drop.tipo === 'star' && d1.pieza.r >= 2 && inv(ANA).length === 1 && inv(ANA)[0].origen === 'redes' && inv(ANA)[0].pagado === 0,
    'escalón 1: el Star Dragon y una pieza Épica o mejor', [v2, inv(ANA)]);
  ok((await cobrar(ANA, 1)).error === 'ya' && ors(ANA).length === 1 && inv(ANA).length === 1, 'dos veces no');
  const ab = o.dropAbrir(ANA, d1.drop.id);
  ok(ab.ok && ab.tipo === 'star' && ab.rareza >= 2, 'el drop se abre como cualquier Star Dragon', ab);
  await marcar(ANA, 'tiktok'); await marcar(ANA, 'youtube');
  ok((await cobrar(ANA, 4)).n === 3, 'con 3 todavía no');
  await marcar(ANA, 'kick');
  const v3 = await cobrar(ANA, 4), d3 = v3.escalones[1].dio;
  ok(d3.drop.tipo === 'nido' && d3.pieza.r >= 3 && ors(ANA).includes('nido:redes:4'), 'escalón 4: el Nido y una Mítica o mejor', d3);
  for (const r of ['twitch', 'facebook', 'threads']) await marcar(ANA, r);
  const v4 = await cobrar(ANA, 7), d4 = v4.escalones[2].dio;
  ok(v4.n === 7 && d4.drop.tipo === 'cofre' && d4.puntos === undefined && plata(ANA) === (d4.en_puntos || 0) && (d4.pieza ? d4.pieza.r === 4 : d4.en_puntos === 125), 'escalón 7: el cofre y la Legendaria; cobrar no paga Puntos aparte', d4);
  const total = () => db.prepare('SELECT COALESCE(SUM(monto), 0) AS s FROM tienda WHERE quien = ?').get(ANA).s, t0 = total();
  const cof = o.dropAbrir(ANA, d4.drop.id);
  o.dropAbrir(ANA, d4.drop.id);
  const q7 = v4.escalones[2].que.find((q) => q.k === 'puntos');
  ok(total() - t0 === 5000 && q7.n === A.COFRES[3].puntos && q7.en_cofre === 1, 'al abrirlo entran 5.000 Puntos y no 10.000, y son los que dice la lista', [total() - t0, q7]);
  ok(cof.cofre === 3 && cof.puntos === 5000 && cof.nuevos.length === 1 && cof.nuevos[0].min === 4, 'el cofre es el del Campeón y trae lo suyo', cof);
  ok(new Set(inv(ANA).map((x) => x.pieza)).size === inv(ANA).length && inv(ANA).every((x) => /^A[1-8]$|^B3$/.test(x.pieza)), 'ninguna repetida ni de las que no se ganan', inv(ANA));

  // quien ya cobró lo de antes
  const b0 = await ver(BEA);
  ok(b0.n === 2 && est(b0) === 'cobrado,falta,falta' && b0.escalones[0].dio.antes === 2, 'las redes de antes cuentan, y el escalón equivalente ya está cobrado', b0);
  ok((await cobrar(BEA, 1)).error === 'ya' && !inv(BEA).length && ors(BEA).join() === 'star:red:instagram,star:red:tiktok', 'no lo cobra otra vez, y conserva sus Star Dragons', ors(BEA));
  const b2 = await viejo(BEA, 'x', 'kick');
  ok(ors(BEA).length === 2 && b2.redes.length === 4 && est(await ver(BEA)) === 'cobrado,cobrar,falta', 'prendido, la página de siempre suma redes y no paga un drop por cada una', b2);
  ok((await cobrar(BEA, 4)).escalones[1].dio.drop.tipo === 'nido', 'y con dos redes más cobra el escalón de 4 entero');

  // sin piezas que le falten
  for (const p of [...TODAS, 'A8']) db.prepare("INSERT INTO tienda_inv (quien, pieza, origen, t) VALUES (?, ?, 'compra', 1)").run(CIN, p);
  await marcar(CIN, 'x');
  const c2 = (await cobrar(CIN, 1)).escalones[0].dio;
  ok(!c2.pieza && c2.en_puntos === 75 && plata(CIN) === 75 && inv(CIN).length === TODAS.length + 1, 'a quien las tiene todas, un cuarto del precio en Puntos', c2);

  // todo o nada
  await marcar(DAN, 'x');
  const dd = o.dropDar; o.dropDar = () => { throw new Error('se cayó'); };
  try { await cobrar(DAN, 1); } catch (e) { /* el objeto contesta con un error o revienta: lo que importa es qué quedó */ }
  o.dropDar = dd;
  ok(!inv(DAN).length && est(await ver(DAN)) === 'cobrar,falta,falta' && (await cobrar(DAN, 1)).escalones[0].estado === 'cobrado', 'si algo falla a la mitad no queda nada, y se puede volver a cobrar');

  // la falla en el último paso, con la pieza y el cofre ya dados
  for (const r of ['tiktok', 'youtube', 'kick', 'twitch', 'facebook', 'threads']) await marcar(DAN, r);
  const antesD = JSON.stringify([ors(DAN), inv(DAN), plata(DAN)]), ex = sql.exec;
  let cayo = 0;
  sql.exec = (q, ...ps) => { if (/INSERT INTO redes_premio/.test(q)) { cayo += 1; throw new Error('se cayó'); } return ex(q, ...ps); };
  try { await cobrar(DAN, 7); } catch (e) { /* igual */ }
  sql.exec = ex;
  ok(cayo === 1 && JSON.stringify([ors(DAN), inv(DAN), plata(DAN)]) === antesD && est(await ver(DAN)) === 'cobrado,cobrar,cobrar', 'si falla en el último paso, vuelven la pieza y el cofre', [cayo, ors(DAN), inv(DAN), plata(DAN)]);
  // dos toques a la vez
  const dos = await Promise.all([cobrar(DAN, 7), cobrar(DAN, 7), cobrar(DAN, 7)]);
  ok(dos.filter((x) => x.ok).length === 1 && dos.filter((x) => x.error === 'ya').length === 2 && ors(DAN).filter((x) => x === 'cofre5:3:redes:7').length === 1
    && inv(DAN).length === 2 && plata(DAN) === 0, 'tres toques a la vez: cobra uno solo y los otros dos reciben «ya»', [dos, inv(DAN)]);

  // la mudanza y la salida
  const antes = [ors(ANA).length, inv(ANA).length, plata(ANA)];
  await o.mudarCuenta({ viejo: ANA, nuevo: NUE });
  const m = await ver(NUE);
  ok(m.n === 7 && est(m) === 'cobrado,cobrado,cobrado' && (await cobrar(NUE, 7)).error === 'ya' && JSON.stringify([ors(NUE).length, inv(NUE).length, plata(NUE)]) === JSON.stringify(antes) && (await ver(ANA)).n === 0,
    'si se muda de cuenta, lo cobrado lo sigue y no cobra otra vez', [m, antes]);
  await o.mudarCuenta({ viejo: BEA, nuevo: '700000000000000008' });
  ok((await cobrar('700000000000000008', 1)).error === 'ya' && (await ver('700000000000000008')).n === 4, 'y quien había cobrado lo de antes tampoco lo cobra de nuevo en la nueva');
  W.olvidar(o, NUE);
  ok(!db.prepare('SELECT 1 AS x FROM redes_premio WHERE quien = ?').all(NUE).length && !db.prepare('SELECT 1 AS x FROM redes_sigue WHERE quien = ?').all(NUE).length, 'al olvidar a alguien no quedan filas');
  await marcar(EVA, 'x');
  const ap = await pedir('redes-premio-ciclo', { accion: 'apagar' });
  await viejo(EVA, 'x', 'kick');
  ok(ap.on === false && ap.cobrados['1'] === 2 && ors(EVA).join() === 'star:red:kick', 'al apagarlo, la red que ya sumó no da además el drop de antes', [ap, ors(EVA)]);

  // ⚡ las puertas del Worker
  const lleg = [];
  const env = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => { lleg.push([String(u).split('/').pop(), JSON.parse(op.body)]); return new Response('{"ok":true}'); } }) },
    KV: { get: async (k) => (k === 'd:' + ANA ? 'ana' : null) } };
  const hit = (p, met, cuerpo, ses, ciclo) => W.ruta(new Request('https://x' + p, { method: met, body: cuerpo ? (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)) : undefined }), env, !!ciclo, async () => ses || '');
  const cods = [];
  for (const h of [['/redes-premio', 'POST', { accion: 'cobrar', n: 1 }], ['/redes-premio/ciclo', 'POST', { accion: 'prender' }], ['/redes-premio', 'PUT'], ['/redes-premio/x', 'GET'], ['/redes-premio', 'POST', '[1]', ANA]]) cods.push((await hit(...h)).status);
  ok(cods.join() === '401,403,405,404,400' && !lleg.length, 'sin sesión o sin la clave no llega nada', cods);
  await hit('/redes-premio', 'POST', { accion: 'cobrar', n: 1, quien: ANA, de: 'ana' }, BEA);
  ok(lleg[0][1].quien === BEA && lleg[0][1].de === '' && lleg[0][1].n === 1, 'quién es y si está verificado lo pone el Worker, no el pedido', lleg);
  ok((await (await hit('/redes-premio', 'GET')).json()).sin === 1 && lleg[1][0] === 'redes-premio-ver', 'sin entrar se ve la lista');
  ok(/'\/api\/redes-premio'/.test(lee('./paginas/_worker.js')) && /'redes_premio\.js'/.test(lee('./desplegar.py')) && /RDP\.ruta\(/.test(lee('./worker.js')), 'la página llega a la ruta y el desplegador sube el módulo');
  // 🪟 lo que la ventana pregunta es lo que el objeto manda: `verificado` viaja como 0 o 1, y comparado con `false` el botón
  // «Verificarme» no salía nunca (31/12/2026)
  const vent = lee('../web/src/nueva/redes_premio.jsx');
  ok(!/verificado\s*[!=]==\s*(true|false)/.test(vent) && /!d\.verificado && ir/.test(vent) && typeof (await ver(BEA)).verificado === 'number',
    'a quien no se verificó, la ventana le muestra el botón para hacerlo');
}
console.log(fallas ? '🔴 redes_premio_prueba: ' + fallas + ' mal, ' + bien + ' bien' : '✅ redes_premio_prueba: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
