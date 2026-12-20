// ⚡ LA PRUEBA DE LAS FILAS DEL OBJETO (25/11/2026, Dlx: «Just do #1»): el 24/11 el objeto pasó sus 5 millones de filas
// leídas y la página falló de 3 a 7 PM ET. Lo que se cambió para que lea menos, sobre el objeto de verdad (SQLite de Node):
//   · lo que manda el ciclo (`jugo`): sólo se recalcula quien cambió (su racha, sus hitos, sus Tareas del Pase)
//   · `niveles()`: lo de cada uno queda en `niv`; se recalcula quien cambió o lo del día anterior, y da LO MISMO que `rachaDe()`
//   · las felicitaciones de un perfil (`aplPorK()`): un mapa de todos, que cuenta lo mismo que la consulta de antes
// node bot/filas_prueba.mjs
import * as A from './avisos.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + extra : '')); }
};

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): las filas del objeto no se prueban');
  process.exit(0);
}
const db = new DatabaseSync(':memory:');
let lecturas = 0;
const sql = {
  exec(q, ...ps) {
    const t = String(q).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { lecturas += 1; const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const r = st.run(...ps);
    return { toArray: () => [], rowsWritten: Number(r.changes) };
  },
};
let paquete = null;
const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
  { KV: { get: async (k) => (k === 'precios:resolucion' && paquete ? JSON.stringify(paquete) : null), put: async () => {} } });
await new Promise((r) => setTimeout(r, 5));

const ANA = '111111111111111111', BEA = '222222222222222222', CAMI = '333333333333333333';
const hoy = A.diaET ? A.diaET() : new Date().toISOString().slice(0, 10);
const dia = (n) => new Date(Date.parse(hoy + 'T12:00:00Z') - n * 86400000).toISOString().slice(0, 10);
const RCFG = { temp: 't1' };
let v = 0;
const mandar = async (jugo) => { v += 1; paquete = { v: 'p' + v, r: {}, jugo, rcfg: RCFG }; await o.resolverPrecios(Date.now()); };

// espías: cuántas veces se recalcula a alguien
let revisados = 0, calculados = 0;
const pr = o.paseRevisar.bind(o), nr = o.nivelRacha.bind(o);
o.paseRevisar = (q) => { revisados += 1; return pr(q); };
o.nivelRacha = (q) => { calculados += 1; return nr(q); };

// ── 1. lo del ciclo: la primera vez entran todos ──
const J1 = { [ANA]: ['ana', 3, [dia(2), dia(1), dia(0)]], [BEA]: ['bea', 1, [dia(5)]], [CAMI]: ['cami', 2, [dia(1)]] };
await mandar(J1);
ok(revisados === 3, 'la primera vez se revisa a los tres', revisados);

// ── 2. el mismo paquete con otra huella (cambió otra cosa del paquete): nadie se recalcula ──
revisados = 0;
await mandar(J1);
ok(revisados === 0, 'si a nadie le cambió nada, no se recalcula a nadie (antes: a los ~800 en cada cambio del paquete)', revisados);

// ── 3. a Bea le llega un día nuevo y a Cami un evento más: sólo ellas ──
revisados = 0;
await mandar({ [ANA]: J1[ANA], [BEA]: ['bea', 1, [dia(5), dia(0)]], [CAMI]: ['cami', 3, [dia(1)]] });
ok(revisados === 2, 'sólo se recalcula a quien le cambió algo (un día nuevo, un evento más)', revisados);

// ── 4. niveles(): da lo mismo que rachaDe(), y la segunda vez no recalcula ──
const N1 = o.niveles().n;
const igual = [[ANA, 'ana'], [BEA, 'bea'], [CAMI, 'cami']].every(([q, k]) => {
  const x = o.rachaDe(q);
  return N1[k] && N1[k][0] === x.nivel.n && N1[k][1] === x.racha.actual;
});
ok(igual, 'niveles() da el mismo nivel y la misma racha que rachaDe()', JSON.stringify(N1));
calculados = 0;
const N2 = o.niveles().n;
ok(calculados === 0 && JSON.stringify(N2) === JSON.stringify(N1), 'la segunda vez sale de lo guardado, sin recalcular', calculados);

// ── 5. un día nuevo de Ana (entra a la página): sólo ella se recalcula ──
o.sql.exec('DELETE FROM activo WHERE quien = ? AND dia = ?', ANA, dia(0));
o.diaActivo(ANA, dia(0));
calculados = 0;
const N3 = o.niveles().n;
ok(calculados === 1 && N3.ana[1] === o.rachaDe(ANA).racha.actual, 'un día nuevo de alguien lo recalcula a él solo', calculados);

// ── 6. quien ya no viene en la temporada sale de la tabla, como con el DELETE de antes ──
await mandar({ [ANA]: J1[ANA], [BEA]: ['bea', 1, [dia(5), dia(0)]] });
ok(!o.sql.exec('SELECT 1 AS x FROM jugo_temp WHERE quien = ?', CAMI).toArray().length && !('cami' in o.niveles().n),
  'quien ya no viene en lo del ciclo sale de la temporada');

// ── 7. las felicitaciones: el mapa cuenta lo mismo que la consulta de antes ──
const ins = (q, ...p) => o.sql.exec(q, ...p);
ins("INSERT INTO aplaudidas (id, tipo, quien, ks, motivo, t, primero) VALUES ('p1', 'campeon', '[]', '[\"ana\",\"bea\"]', '', 1, 0)");
ins("INSERT INTO aplaudidas (id, tipo, quien, ks, motivo, t, primero) VALUES ('p2', 'rango', '[]', '[\"ana\"]', '', 1, 0)");
ins("INSERT INTO aplaudidas (id, tipo, quien, ks, motivo, t, primero) VALUES ('p3', 'rango', '[]', '[\"cami\"]', '', 1, 0)");
for (const [id, q] of [['p1', 'x1'], ['p1', 'x2'], ['p1', 'x3'], ['p2', 'x1'], ['p3', 'x9']]) ins('INSERT INTO aplausos (id, quien, t) VALUES (?, ?, 1)', id, q);
ins("INSERT INTO aplausos_rec (id, ks, n) VALUES ('p1', '[\"ana\",\"bea\"]', 5)");
ins("INSERT INTO aplausos_rec (id, ks, n) VALUES ('p9', '[\"bea\"]', 2)");
const viejo = (k) => {
  const like = '%"' + k + '"%';
  const r = o.sql.exec('SELECT SUM(n) AS n FROM (SELECT r.id, MAX(r.n, COALESCE(l.c, 0)) AS n FROM aplausos_rec r ' +
    'LEFT JOIN (SELECT id, COUNT(*) AS c FROM aplausos GROUP BY id) l ON l.id = r.id WHERE r.ks LIKE ? ' +
    'UNION ALL SELECT p.id, COUNT(*) AS n FROM aplausos a JOIN aplaudidas p ON p.id = a.id WHERE p.ks LIKE ? ' +
    'AND p.id NOT IN (SELECT id FROM aplausos_rec) GROUP BY p.id)', like, like).toArray()[0];
  return (r && r.n) || 0;
};
const M = o.aplPorK();
ok(['ana', 'bea', 'cami', 'nadie'].every((k) => (M[k] || 0) === viejo(k)), 'las felicitaciones de cada perfil: las mismas que la consulta de antes',
  JSON.stringify({ mapa: M, antes: { ana: viejo('ana'), bea: viejo('bea'), cami: viejo('cami') } }));

// ── ⚡ 20/12/2026: las cinco que más leían el 19/12 (4,4 de 5 millones) ──
{
  const ahora = Date.now();
  const exec0 = sql.exec;
  let qs = [];
  sql.exec = function (q, ...ps) { qs.push(String(q)); return exec0.call(sql, q, ...ps); };
  // 1. la cola personal: terminada, no se vuelve a preguntar; cuando cambia, sale lo nuevo y lo viejo no se repite
  let cola = [1, 2, 3].map((n) => ({ id: 'a' + n, quien: ANA, titulo: 'T' + n, cuerpo: 'c', url: '', t: new Date(ahora - 1000).toISOString() }));
  const get0 = o.env.KV.get;
  o.env.KV.get = async (k) => (k === 'avisos:personal' || /personal/.test(k) ? JSON.stringify(cola) : get0(k));
  const enBandeja = () => exec0.call(sql, "SELECT COUNT(*) AS n FROM bandeja WHERE clave LIKE 'yo:a%'").toArray()[0].n;
  await o.personales(ahora);
  ok(enBandeja() === 3, 'la cola personal sale entera la primera vez', enBandeja());
  qs = []; if (o.hechosMem) o.hechosMem.clear();
  await o.personales(ahora + 60000);
  ok(!qs.some((q) => /FROM hechos/.test(q)), 'la misma cola, ya mandada: ni una pregunta a `hechos`', qs.length);
  cola = cola.concat([{ id: 'a4', quien: BEA, titulo: 'T4', cuerpo: 'c', url: '', t: new Date(ahora).toISOString() }]);
  await o.personales(ahora + 120000);
  ok(enBandeja() === 4, 'cuando el ciclo agrega uno, sale ése y los otros no se repiten', enBandeja());
  ok(A.firmaTxt('ab') !== A.firmaTxt('ba') && A.firmaTxt('ab') === A.firmaTxt('ab'), 'la firma distingue dos colas');
  o.env.KV.get = get0;
  // 2. borrar lo que pagó un precio por su clave saca lo mismo que por `ref`, y no toca el 12 cuando es el 1
  for (const [id, ref] of [['caza:1:' + ANA, 1], ['caza:1:' + BEA, 1], ['caza:12:' + ANA, 12], ['rdia:x:' + ANA, 0]]) {
    exec0.call(sql, 'INSERT OR REPLACE INTO tienda (id, ref, quien, monto, t) VALUES (?, ?, ?, 5, ?)', id, ref, ANA, ahora);
  }
  const porRef = exec0.call(sql, 'SELECT id FROM tienda WHERE ref = 1 ORDER BY id').toArray().map((x) => x.id).join();
  const porId = exec0.call(sql, 'SELECT id FROM tienda WHERE id >= ? AND id < ? ORDER BY id', 'caza:1:', 'caza:1;').toArray().map((x) => x.id).join();
  ok(porRef && porRef === porId, 'los pagos de un precio, por su clave: los mismos que por `ref`', porRef + ' | ' + porId);
  // 3. lo que cuenta el Pase, leído una vez por revisión, da lo mismo que pregunta por pregunta
  const P = { cfg: { temp: 't1' }, sem: [], hechas: {}, miembros: new Set([ANA]) };
  for (let i = 0; i < 40; i++) {
    exec0.call(sql, 'INSERT OR IGNORE INTO pase_log (quien, temp, que, ref, t) VALUES (?, ?, ?, ?, ?)', ANA, 't1', i % 2 ? 'fel' : 'vivo', 'r' + i, ahora - i * 43200000);
    exec0.call(sql, 'INSERT OR IGNORE INTO votos (enc, quien, op, t) VALUES (?, ?, ?, ?)', 'e' + i, ANA, 'x', ahora - i * 43200000);
    exec0.call(sql, 'INSERT OR IGNORE INTO activo (quien, dia) VALUES (?, ?)', ANA, dia(i));
  }
  const rangos = [];
  for (let s = 0; s < 4; s++) rangos.push([ahora - (s + 1) * 7 * 86400000, ahora - s * 7 * 86400000]);
  rangos.push([ahora - 86400000, ahora], [ahora - 60 * 86400000, 8640000000000000 / 2]);
  const contar = () => JSON.stringify(['activo', 'fel', 'vivo', 'voto', 'precio', 'sigue', 'apuesta'].map((m) => rangos.map(([a, b]) => o.paseCuenta(ANA, m, a, b, P))));
  qs = []; const suelto = contar(), n1 = qs.length;
  o.paseMemo = { quien: ANA, l: {} };
  qs = []; const junto = contar(), n2 = qs.length;
  const ajeno = o.paseCuenta(BEA, 'fel', rangos[0][0], rangos[0][1], P);
  o.paseMemo = null;
  ok(suelto === junto && /[1-9]/.test(suelto), 'el Pase cuenta lo mismo leyendo una sola vez', suelto + ' | ' + junto);
  ok(n2 === 7 && n1 > 30, 'y pregunta 7 veces en vez de ' + n1, n2);
  ok(ajeno === 0, 'lo leído de una persona no se le cuenta a otra', ajeno);
  // 4. los números de control: se cuentan una vez y después salen de lo guardado
  o.estadoAplausos(); o.estadoSeguidos();
  qs = []; const ea = o.estadoAplausos(), es = o.estadoSeguidos();
  ok(!qs.some((q) => /COUNT\(DISTINCT/.test(q)) && Number.isInteger(ea.filas) && Number.isInteger(es.filas), 'aplausos y seguidores: de lo guardado', JSON.stringify([ea, es]));
  sql.exec = exec0;
}

console.log((fallas ? '🔴 ' : '✅ ') + bien + ' de ' + (bien + fallas) + ' bien · las filas del objeto');
process.exit(fallas ? 1 : 0);
