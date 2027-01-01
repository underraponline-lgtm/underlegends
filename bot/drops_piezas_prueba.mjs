// 🎁 Que los Drops den piezas de la Tienda (31/12/2026, Dlx: 27 Drops y sólo Puntos). Sobre el objeto de verdad: nunca van cinco seguidos sin una,
// la pieza queda en el Inventario una sola vez, nunca sale una que no se puede ganar así, y con todas ya tuyas paga un cuarto de su precio.
// node bot/drops_piezas_prueba.mjs [catalogo.json]   (con el catálogo de verdad, que es privado, dice cuántas darían 27 y 100 Drops)
import fs from 'node:fs';
import * as T from './tienda.js';
import * as A from './avisos.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); } else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 900) : '')); }
};
ok(A.tocaPieza(0, 0.19, 0) && !A.tocaPieza(0, 0.2, 0) && A.tocaPieza(4, 0.999, 0), 'cada rareza con su parte: 20 de cada 100 comunes y todas las legendarias');
ok(A.tocaPieza(0, 0.99, 4) && !A.tocaPieza(0, 0.99, 3) && A.tocaPieza(2, 0.99, 0, 'star'), 'el quinto sin pieza la trae seguro, y el Star Dragon siempre');

const pz = (c, r, t = [], x = {}) => Object.assign({ c, r, t, n: 'Pieza' }, x);
const PIEZAS = { P1: pz('aro', 0), P2: pz('nom', 0), P3: pz('carta', 1), P4: pz('fp', 1), P5: pz('carta', 2), P6: pz('deco', 2), P7: pz('carta', 3), P8: pz('aro', 3), P9: pz('carta', 4), P10: pz('nom', 4), P11: pz('aro', 1),
  X1: pz('aro', 0, ['prem']), X2: pz('aro', 1, ['nav']), X3: pz('aro', 2, ['col']), X4: pz('aro', 3, ['num']), X5: pz('aro', 1, [], { n: 'País · Chile', g: 'P11' }), X6: pz('aro', 1, [], { n: 'Servidor · SNK', g: 'P11' }), X7: pz('serv', 1), X9: pz('carta', 1, [], { n: 'Campeón del Interserver' }), X8: pz('aro', 0, ['pronto']) };
const PRECIOS = [1500, 4000, 10000, 25000, 60000, 100000];
const cat = T.catalogoValido({ abierta: true, temp: 't1', precios: PRECIOS, piezas: PIEZAS, vitrina: { ids: ['P1'] }, navidad: { desde: 1, hasta: 2 }, colecciones: { K1: { n: 'K', piezas: ['P1', 'P2'], premio: 'X3' } } });
ok(cat.piezas && !cat.error, 'el catálogo de prueba vale', cat);

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const nuevo = async (c) => {
    const db = new DatabaseSync(':memory:');
    const sql = { exec(q, ...ps) {
      const t = String(q).trim();
      if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
      const st = db.prepare(t);
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
      return { toArray: () => [], rowsWritten: Number(st.run(...ps).changes) };
    } };
    const o = new A.Avisos({ storage: { sql, transactionSync: (f) => f(), setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() }, { KV: { get: async () => null, put: async () => {} } });
    await new Promise((r) => setTimeout(r, 5));
    if (c) o.guardar('tienda_cat', c);
    return { o, db };
  };
  const da = (o, db, q, n, pre = 'x:', min = 0) => { const t0 = Date.now(); for (let i = 0; i < n; i += 1) o.dropDar(q, pre + q + ':' + i, min, t0 + i); return db.prepare('SELECT id FROM drops WHERE quien = ? AND abierto = 0 ORDER BY id').all(q).map((r) => r.id); };
  const { o, db } = await nuevo(cat);
  const Q = '700000000000000001';
  const R = da(o, db, Q, 60).map((id) => o.dropAbrir(Q, id));
  const conP = R.filter((r) => r.pieza), inv = db.prepare('SELECT pieza, origen FROM tienda_inv WHERE quien = ?').all(Q).map((r) => r.pieza);
  ok(R.every((r) => r.ok) && conP.length >= 5 && conP.every((r) => r.puntos === 0 && r.pieza.r === r.rareza), 'las piezas salen de la rareza del Drop y van en lugar de los Puntos', conP.slice(0, 2));
  ok(conP.every((r) => inv.includes(r.pieza.id)) && new Set(conP.map((r) => r.pieza.id)).size === conP.length, 'cada una queda en el Inventario y nunca sale dos veces', inv);
  // (la de una colección completa, X3, llega por completarla, no por el Drop)
  ok(!conP.some((r) => /^X/.test(r.pieza.id)), 'nunca sale una de Premium, Navidad, colección, edición, de otro país o servidor, ni una sin estrenar', inv);
  // ⚠️ un título también corta la cuenta: es para tu tarjeta y ese Drop no trae pieza además (`dropAbrir()`). Sin contarlo, la prueba fallaba
  // una de cada tantas corridas (31/12/2026: de 400 personas, 46 con cinco sin pieza y ninguna sin pieza ni título). Por eso mira a cuarenta
  let peor = 0;
  for (let z = 0; z < 40; z += 1) {
    let sin = 0;
    const q = '71000000000000' + String(1000 + z);
    for (const r of z ? da(o, db, q, 40).map((id) => o.dropAbrir(q, id)) : R) { if (r.pieza || r.llena || r.titulo) sin = 0; else sin += 1; peor = Math.max(peor, sin); }
  }
  ok(peor > 0 && peor < A.DROP_PIEZA_SEGURA, 'nunca van cinco seguidos sin una pieza ni un título', peor);
  const llenas = R.filter((r) => r.llena);
  ok(llenas.length > 0 && llenas.every((r) => r.puntos + (r.sin_tope ? 1e9 : 0) >= PRECIOS[r.rareza] / 4), 'con todas las de esa rareza ya tuyas, paga un cuarto de su precio', llenas.slice(0, 2));
  const ya = o.dropAbrir(Q, R.find((r) => r.pieza).id);
  ok(ya.ya && ya.pieza && db.prepare('SELECT COUNT(*) n FROM tienda_inv WHERE quien = ?').get(Q).n === inv.length, 'pedirlo otra vez contesta lo mismo y no da otra', ya);
  const S = '700000000000000002', st = da(o, db, S, 4, 'star:', 2).map((id) => o.dropAbrir(S, id));
  const prim = st.find((r) => r.pieza);
  ok(st.every((r) => (r.pieza || r.titulo || r.llena) && r.rareza >= 2) && (!prim || prim.pieza.c === 'carta'), 'el Star Dragon trae siempre una pieza o un título, y de piezas primero un efecto de tarjeta', st.map((r) => [r.pieza, r.titulo]));
  const N = '700000000000000003', ni = da(o, db, N, 6, 'nido:').map((id) => o.dropAbrir(N, id));
  ok(ni.every((r) => r.premios.some((p) => p.pieza || p.llena || p.titulo)), 'un Nido trae por lo menos una pieza o un título', ni.map((r) => r.premios));
  ok(o.dropsDe(Q).pieza.length === 6 && o.dropsDe(S).abiertos.some((x) => x.piezas.length), 'la página recibe las partes y qué piezas salieron');
  const { o: o2, db: db2 } = await nuevo(Object.assign({}, cat, { abierta: false }));
  ok(da(o2, db2, Q, 8).map((id) => o2.dropAbrir(Q, id)).every((r) => r.ok && !r.pieza && (r.puntos > 0 || r.titulo)), 'con la Tienda cerrada, el premio de siempre');
  if (process.argv[2]) {
    const C = T.catalogoValido(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')));
    for (const n of [27, 100]) {
      const X = [], P = [];
      for (let k = 0; k < 40; k += 1) {
        const { o: q, db: b } = await nuevo(C);   // eslint-disable-line no-await-in-loop
        const L = da(q, b, Q, n).map((id) => q.dropAbrir(Q, id));
        X.push(L.filter((r) => r.pieza).length); P.push(L.reduce((a, r) => a + (r.sin_tope || r.puntos), 0));
      }
      X.sort((a, b) => a - b);
      console.log('  ⓘ ' + n + ' Drops con el catálogo de verdad: de ' + X[0] + ' a ' + X[X.length - 1] + ' piezas (' + X[X.length >> 1] + ' la del medio) y ' + Math.round(P.reduce((a, b) => a + b, 0) / P.length) + ' Puntos');
    }
  }
}
console.log((fallas ? '🔴 ' + fallas + ' fallas, ' : '✅ ') + bien + ' bien');
process.exit(fallas ? 1 : 0);
