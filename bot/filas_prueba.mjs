// ⚡ LA PRUEBA DE LAS FILAS DEL OBJETO (25/11/2026, Dlx: «Just do #1»): el 24/11 el objeto pasó sus 5 millones de filas
// leídas y la página falló de 3 a 7 PM ET. Lo que se cambió para que lea menos, sobre el objeto de verdad (SQLite de Node):
//   · lo que manda el ciclo (`jugo`): sólo se recalcula quien cambió (su racha, sus hitos, sus Tareas del Pase)
//   · `niveles()`: lo de cada uno queda en `niv`; se recalcula quien cambió o lo del día anterior, y da LO MISMO que `rachaDe()`
//   · (26/12/2026) las copias que tira la escritura: lo mismo que la consulta de antes, sin volver a leer la tabla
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

// ── ⚡ 26/12/2026: las copias que tira la escritura (`RUTA_TABLAS`). Cientos de escrituras al azar, y después de cada una lo
// que sale de la copia tiene que ser LO MISMO que la consulta de antes; con el objeto dormido en el medio (sin memoria) ──
{
  const exec0 = sql.exec;
  let qs = [];
  sql.exec = function (q, ...ps) { qs.push(String(q)); return exec0.call(sql, q, ...ps); };
  const de = (q, ...ps) => exec0.call(sql, q, ...ps).toArray();
  const dormir = () => { o.rutaMem = {}; o.estadoMem = new Map(); o.memos = {}; };
  const J = (x) => JSON.stringify(x);
  let semilla = 7;
  const azar = (n) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor(semilla / 65536) % n; };
  const H = 3600000, D = 24 * H, GENTE = [ANA, BEA, CAMI], SVS = ['FFA', 'DRA', 'SR'];
  const mal = {};
  const igual = (n, a, b) => { if (J(a) !== J(b) && !mal[n]) mal[n] = J(a).slice(0, 300) + '\n     antes: ' + J(b).slice(0, 300); };
  const ahora = Date.now();
  // el Pase: una temporada de cuatro semanas y una crew de los tres
  const P = { cfg: { temp: 't1', xp: { a: 10, b: 20 }, crew: [300, 1, 2, 9], umbrales: [0, 5, 50, 200], niveles: 3 }, hechas: {}, miembros: new Set(GENTE),
    sem: [3, 2, 1, 0].map((n) => ['s' + (3 - n), ahora - (n + 1) * 7 * D + 2 * D, ahora - n * 7 * D + 2 * D]) };
  o.paseDatos = () => P;
  o.sql.exec("INSERT INTO crews (id, nombre, norm, creada, t) VALUES ('c9', 'La Nueve', 'lanueve', 1, 1)");
  GENTE.forEach((q, i) => o.sql.exec("INSERT INTO crew_miembros (k, crew, rol, quien, desde) VALUES (?, 'c9', 'miembro', ?, 1)", 'k' + i, q));
  const crewAntes = (s) => { const x = {}; for (const r of de("SELECT quien, COUNT(*) AS n FROM pase_hecho WHERE temp = 't1' AND t >= ? AND t < ? AND tarea != 'crew' AND sem != 'ref' " +
    'AND quien IN (?, ?, ?) GROUP BY quien', s[1], s[2], ...GENTE)) x[r.quien] = r.n; return x; };
  const pistasAntes = () => de('SELECT sv, llave, bat, tipo, did, lados, dato, n, t FROM vivo_pista ORDER BY t DESC, llave, bat, tipo, did LIMIT 4000');
  const orden = (x) => Object.fromEntries(Object.entries(x).sort());
  let id = 0;
  const cosas = [
    () => o.sql.exec('INSERT OR IGNORE INTO avisos (id, sv, cuerpo, desde, hasta, creado, estado, enviados) VALUES (?, ?, ?, 0, 0, ?, ?, ?)', ++id + (azar(4) ? '' : ':antes'),
      azar(5) ? SVS[azar(3)] : 'ZZZ', J({ tipo: 'evento', sv: SVS[azar(3)], t: 'E' + id, ini: ahora }), ahora - azar(60) * H - azar(1000), azar(4), azar(9)),
    () => o.sql.exec('UPDATE avisos SET estado = ?, enviados = enviados + 1 WHERE id = ?', azar(4), String(1 + azar(id + 1))),
    () => o.sql.exec('DELETE FROM avisos WHERE creado < ?', ahora - 50 * H),
    () => o.sql.exec("INSERT INTO veredictos (id, canal, sv, g, autor, pub, ed, texto) VALUES (?, 'c', 'FFA', '1', ?, ?, 0, 'x') ON CONFLICT(id) DO UPDATE SET texto = 'y'",
      'v' + azar(60), ANA, ahora - azar(9) * H - azar(1000)),
    () => o.sql.exec("INSERT INTO inscritos (id, canal, nombre, sv, autor_id, autor, pub, ed, texto) VALUES (?, 'c', '', ?, ?, '', ?, 0, ?) ON CONFLICT(id) DO UPDATE SET texto = excluded.texto",
      'i' + azar(80), SVS[azar(3)], GENTE[azar(3)], ahora - azar(80) * H - azar(1000), 'aka' + azar(9)),
    () => o.sql.exec("INSERT INTO aplaudidas (id, tipo, quien, ks, motivo, t, primero) VALUES (?, 'rango', '[]', '[]', 'm', ?, 0) ON CONFLICT(id) DO UPDATE SET motivo = 'n'",
      'q' + azar(20), new Date(ahora - azar(12) * D).toISOString()),
    () => o.sql.exec('INSERT OR IGNORE INTO aplausos (id, quien, t) VALUES (?, ?, 1)', 'q' + azar(20), 'z' + azar(30)),
    () => o.sql.exec('UPDATE aplaudidas SET avisado = ?, t_avisado = ? WHERE id = ?', azar(5), ahora, 'q' + azar(20)),
    () => o.sql.exec('INSERT INTO precios (quien, cabeza, monto, t, fin) VALUES (?, ?, 5, ?, 0)', ANA, 'cab' + azar(9), ahora - azar(40) * D),
    () => o.sql.exec('UPDATE precios SET estado = ? WHERE id = ?', 'caido', 1 + azar(20)),
    () => o.sql.exec("INSERT INTO votos (enc, quien, op, t) VALUES (?, ?, ?, 1) ON CONFLICT(enc, quien) DO UPDATE SET op = excluded.op", 'enc' + azar(3), GENTE[azar(3)], 'op' + azar(3)),
    () => o.sql.exec('INSERT OR REPLACE INTO servidor (quien, temporada, sv, de, t, fijo) VALUES (?, ?, ?, ?, ?, 0)', GENTE[azar(3)], 't' + azar(3), SVS[azar(3)], 'k' + azar(3), ++id),
    () => o.sql.exec("INSERT INTO subs (endpoint, p256dh, auth, svs, alta, visto, quien) VALUES (?, 'a', 'b', ?, 1, 1, ?)", 'https://' + ['fcm.googleapis.com', 'x.mozilla.com'][azar(2)] + '/' + (++id),
      ['|FFA|', '|ZZZ|', '|FFA|ZZZ|'][azar(3)], azar(2) ? ANA : ''),
    () => o.sql.exec('DELETE FROM subs WHERE id = ?', 1 + azar(20)),
    () => o.xpVio(GENTE[azar(3)], ['vivo', 'fel', 'voto', 'sigue'][azar(4)], 'r' + azar(400), ahora - azar(70) * D),
    () => o.sql.exec('INSERT OR REPLACE INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, 1)', GENTE[azar(3)], 't' + azar(3), 'k' + azar(5)),
    () => o.pasePago(GENTE[azar(3)], P.cfg, ['act', 'ref', 's3'][azar(3)], ['a', 'b', 'crew', 'act:' + azar(50)][azar(4)], ahora - azar(12) * D),
    // las que tiran todo: olvidarme y mudar la cuenta
    () => azar(6) || o.sql.exec('DELETE FROM pase_hecho WHERE quien = ?', GENTE[azar(3)]),
    () => azar(6) || o.sql.exec('UPDATE OR IGNORE xp_log SET quien = ? WHERE quien = ?', ANA, BEA),
    () => azar(6) || o.sql.exec('DELETE FROM inscritos WHERE autor_id = ?', CAMI),
    () => azar(8) || o.sql.exec('DELETE FROM vivo_pista WHERE did = ?', 'd' + azar(4)),
    () => { // una pista en vivo, como `pistasVivoRonda()`
      const l = 'L' + azar(9);
      o.pistaSuave = true; o.pistaTocada(l);
      o.sql.exec('INSERT INTO vivo_pista (llave, bat, tipo, did, sv, lados, dato, n, t0, t) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?) ON CONFLICT(llave, bat, tipo, did) DO UPDATE SET n = n + 1, t = excluded.t',
        l, 'b' + azar(4), 'tres', 'd' + azar(4), 'FFA', '[]', '{}', ahora + (++id));
      o.pistaSuave = false;
    },
  ];
  let conClave = 0;
  for (let i = 0; i < 1500; i++) {
    // otro día: la copia de las pistas se arma de nuevo, con todas las llaves adentro
    if (!azar(40)) o.guardar('pistas_base', Object.assign(o.leer('pistas_base') || {}, { dia: 'ayer' }));
    cosas[azar(cosas.length)]();
    if (!azar(3)) dormir();
    igual('cuerposRecientes', o.cuerposRecientes(ahora), de('SELECT cuerpo FROM avisos WHERE estado != 2 AND creado > ?', ahora - 2 * D).map((r) => r.cuerpo));
    igual('anunciosVistos', o.anunciosVistos(ahora, 36, 5).map((a) => a.id), de("SELECT id, cuerpo FROM avisos WHERE creado > ? AND estado != 2 AND instr(id, ':') = 0 ORDER BY creado DESC LIMIT 5",
      ahora - 36 * H).map((r) => r.id));
    igual('veredictos de /vivo', o.veredictosUltimos(ahora), de('SELECT id, canal, sv, g, autor, pub, ed, texto FROM veredictos WHERE pub > ? ORDER BY pub DESC LIMIT 400', ahora - A.VIVO_HORAS * H));
    for (const sv of SVS) igual('inscripciones de un servidor', o.inscDe(sv, ahora - 36 * H, ahora), de('SELECT autor_id, sv, pub, texto, ev FROM inscritos WHERE sv = ? AND pub > ? ORDER BY pub', sv, ahora - 36 * H));
    igual('aplausos por avisar', o.aplAvisables(ahora).filter((f) => A.aplausoParaAvisar(f, ahora)), de('SELECT p.id, p.quien, p.ks, p.motivo, p.t, p.primero, p.avisado, p.t_avisado, ' +
      '(SELECT COUNT(*) FROM aplausos a WHERE a.id = p.id) AS n FROM aplaudidas p').filter((f) => A.aplausoParaAvisar(f, ahora)));
    igual('precios', o.precios().precios, de('SELECT id, cabeza, monto, t, fin, estado FROM precios WHERE t > ? ORDER BY id', ahora - 30 * D));
    const e = o.estado();
    igual('estado(): dispositivos', [e.suscripciones, e.pruebas.dispositivos, e.personales.vinculados, Object.values(e.servicios).reduce((a, b) => a + b, 0)],
      ["svs != '|ZZZ|'", "instr(svs, '|ZZZ|') > 0", "quien != ''", "svs != '|ZZZ|'"].map((w) => de('SELECT COUNT(*) AS n FROM subs WHERE ' + w)[0].n));
    const d24 = de("SELECT COUNT(*) AS n, COALESCE(SUM(enviados), 0) AS e FROM avisos WHERE creado > ? AND cuerpo != '{}' AND sv != 'ZZZ'", ahora - D)[0];
    igual('estado(): avisos de hoy', e.ultimas_24h, { avisos: d24.n, enviados: d24.e });
    igual('la XP de todos', orden(o.paseXPs(P.cfg)), orden(o.paseXPsArmar(P.cfg)));
    for (const s of P.sem) igual('la cuenta de la crew', orden(o.crewTareas('c9', GENTE, s, P)), orden(crewAntes(s)));
    igual('las pistas en vivo', o.pistasTodas(ahora), pistasAntes());
    const ct = o.clavesTemp();
    if (Object.keys(ct).length) conClave++;
    for (const q of GENTE) if (ct[q]) igual('la clave de cada uno', ct[q], de('SELECT k FROM jugo_temp WHERE quien = ? ORDER BY temp DESC LIMIT 1', q)[0].k);
    // el hincha del mes, contra la tabla entera
    const por = {};
    for (const r of de('SELECT quien, que, t FROM xp_log WHERE t > ?', ahora - 65 * D)) A.hinchaSuma(por, r);
    const pg = o.leer('ruta:hinchas') || (o.hinchas(), o.leer('ruta:hinchas'));
    const plano = (x) => Object.entries(x).flatMap(([m, qx]) => Object.entries(qx).flatMap(([q, c]) => Object.entries(c).map(([k, n]) => [m, q, k, n].join()))).sort();
    igual('el hincha del mes', plano(pg.v), plano(por));
  }
  for (const n of ['cuerposRecientes', 'anunciosVistos', 'veredictos de /vivo', 'inscripciones de un servidor', 'aplausos por avisar', 'precios', 'estado(): dispositivos', 'estado(): avisos de hoy',
    'la XP de todos', 'la cuenta de la crew', 'las pistas en vivo', 'la clave de cada uno', 'el hincha del mes']) ok(!mal[n], n + ': la copia da lo mismo que la consulta de antes, 1.500 veces', mal[n]);

  ok(conClave > 1000, 'la prueba miró claves de verdad', conClave);

  // 📝 una inscripción que entra o se corrige en Discord se ve en la misma vuelta (`inscripciones()`)
  const fetch0 = globalThis.fetch;
  o.guardar('canales', { inscripciones: [{ id: '55', nombre: 'inscripciones', sv: 'FFA' }] });
  o.sql.exec("INSERT INTO avisos (id, sv, cuerpo, desde, hasta, creado) VALUES ('ins1', 'FFA', ?, 0, 0, ?)", J({ tipo: 'evento', sv: 'FFA', t: 'COPA', ini: ahora + H }), ahora);
  const escribe = async (txt) => {
    globalThis.fetch = async () => ({ status: 200, json: async () => [{ id: '777', content: txt, author: { id: ANA, username: 'ana' }, timestamp: new Date(ahora).toISOString(), mentions: [] }] });
    dormir(); o.inscVistos = null;
    o.inscDe('FFA', ahora - H, ahora);
    await o.inscripciones(ahora);
    return o.inscDe('FFA', ahora - H, ahora).filter((x) => x.pub > ahora - 2000 && x.autor_id === ANA).map((x) => x.texto);
  };
  const e1 = await escribe('AKA UNO'), e2 = await escribe('AKA DOS');
  globalThis.fetch = fetch0;
  ok(e1.includes('AKA UNO') && e2.includes('AKA DOS') && !e2.includes('AKA UNO'), 'anotarse y corregir la inscripción se ven en la misma vuelta', J([e1, e2]));

  // y las rutas, con su copia: votar, felicitar o elegir servidor se ve en la próxima
  const ruta = async (r) => (await o.fetch(new Request('https://avisos' + r))).json();
  const conteo = () => { const v = {}; for (const r of de('SELECT enc, op, COUNT(*) AS n FROM votos GROUP BY enc, op')) (v[r.enc] = v[r.enc] || {})[r.op] = r.n; return v; };
  let bienR = J((await ruta('/encuestas')).votos) === J(conteo());
  o.sql.exec("INSERT INTO votos (enc, quien, op, t) VALUES ('enc1', '9999999', 'nueva', 1)");
  dormir();
  const v2 = (await ruta('/encuestas')).votos;
  bienR = bienR && v2.enc1.nueva === 1 && J(v2) === J(conteo());
  const a1 = (await ruta('/aplausos')).n.q1 || 0;
  o.sql.exec("INSERT OR IGNORE INTO aplausos (id, quien, t) VALUES ('q1', 'otro-mas', 1)");
  bienR = bienR && ((await ruta('/aplausos')).n.q1 || 0) === a1 + 1;
  o.sql.exec("INSERT OR REPLACE INTO servidor (quien, temporada, sv, de, t, fijo) VALUES (?, 't9', 'TWR', 'ana-nueva', 99999999, 0)", ANA);
  bienR = bienR && (await ruta('/servidores')).n['ana-nueva'] === 'TWR';
  ok(bienR, 'votar, felicitar y elegir servidor se ven en el pedido siguiente');

  // y ya no leen la tabla: con todo guardado y el objeto recién despierto, ninguna de las consultas grandes
  const GRANDES = /FROM (avisos|veredictos|subs|precios|votos|servidor|aplaudidas|aplausos|xp_log|pase_hecho|jugo_temp|bandeja)\b/;
  const vuelta = async () => { dormir(); for (const r of ['/encuestas', '/aplausos', '/servidores', '/precios', '/estado', '/vivo']) await ruta(r);
    o.aplAvisables(ahora); o.hinchas(); o.clavesTemp(); o.pistasTodas(ahora); o.crewTareas('c9', GENTE, P.sem[3], P); o.inscDe('FFA', ahora - H, ahora); };
  await vuelta(); qs = []; await vuelta();
  const leidas = qs.filter((q) => GRANDES.test(q));
  ok(!leidas.length, 'con la copia hecha, despertarse no vuelve a leer ninguna tabla grande', leidas.slice(0, 4).join(' | '));
  const pist = qs.filter((q) => /FROM vivo_pista/.test(q));
  ok(pist.every((q) => /WHERE llave = \?/.test(q)) && de("EXPLAIN QUERY PLAN SELECT sv FROM vivo_pista WHERE llave = 'x'").every((r) => /SEARCH/.test(r.detail)),
    'de las pistas en vivo se leen sólo las llaves tocadas, por su clave', pist.slice(0, 2).join(' | '));

  // una escritura que no escribió nada no tira ninguna copia; un `DELETE` sin `WHERE`, sí
  await vuelta(); qs = [];
  o.sql.exec('DELETE FROM veredictos WHERE pub < 1'); o.sql.exec("INSERT OR IGNORE INTO votos (enc, quien, op, t) VALUES ('enc1', '9999999', 'nueva', 1)");
  ok(!qs.some((q) => /DELETE FROM estado/.test(q)), 'la limpieza que no borró nada no tira la copia');
  o.sql.exec('DELETE FROM votos');
  ok(!Object.keys((await ruta('/encuestas')).votos).length, 'vaciar una tabla tira su copia');

  // la revisión del Pase: lo de una persona se lee una vez
  o.paseMemo = { quien: ANA, l: {} }; qs = [];
  for (const s of ['s1', 's2', 's3', 'temp', 'bien']) igual('paseYa', [...o.paseYa(ANA, 't1', s)].sort(), de('SELECT tarea FROM pase_hecho WHERE quien = ? AND temp = ? AND sem = ?', ANA, 't1', s).map((x) => x.tarea).sort());
  const x1 = o.paseXP(ANA, P.cfg), nq = qs.filter((q) => /FROM pase_hecho/.test(q)).length;
  o.pasePago(ANA, P.cfg, 's3', 'nueva', ahora);
  const conNueva = o.paseYa(ANA, 't1', 's3').has('nueva');
  o.paseMemo = null;
  ok(!mal.paseYa && nq === 1 && conNueva && x1 === o.paseXP(ANA, P.cfg), 'la revisión lee lo anotado una vez, y ve lo que ella misma anota', J([mal.paseYa, nq, conNueva]));
  // 🗑️ y el texto de las inscripciones no se queda guardado pasado su tiempo
  o.inscDe('SR', 0, ahora);
  const g = o.leer('ruta:insc:SR'); g.t = ahora - 7 * H; o.guardar('ruta:insc:SR', g);
  o.inscCopiasLimpiar(ahora);
  ok(!de("SELECT 1 FROM estado WHERE k = 'ruta:insc:SR'").length, 'la copia vencida de las inscripciones se borra sola');
  sql.exec = exec0;
}

// ── 👀 abrir la página con mucha gente adentro, y 🛡️ el techo de cada persona (27/12/2026) ──
{
  const exec0 = sql.exec, t0 = Date.now();
  let qs = [];
  sql.exec = (q, ...ps) => { qs.push(String(q)); return exec0(q, ...ps); };
  o.aquiCuenta = null;
  for (let i = 0; i < 50; i++) await o.aqui({ k: 'pestana' + String(i).padStart(5, '0'), s: 'inicio' }, t0 + i * 100);
  const cuenta = qs.filter((q) => /COUNT\(\*\).*FROM aqui WHERE t >/.test(q)).length;
  ok(cuenta === 1 && o.sql.exec("SELECT COUNT(*) AS n FROM aqui WHERE k LIKE 'pestana%'").toArray()[0].n === 50,
    'cincuenta pestañas nuevas cuentan las abiertas una vez por minuto, no cincuenta (antes: tantas filas como gente adentro, por cada una)', cuenta);
  await o.aqui({ k: 'pestanaotra1', s: 'inicio' }, t0 + 61000);
  ok(qs.filter((q) => /COUNT\(\*\).*FROM aqui WHERE t >/.test(q)).length === 2, 'y al minuto se cuentan de nuevo');
  o.aquiCuenta = { t: t0 + 61000, n: 6000 };
  await o.aqui({ k: 'pestanaotra2', s: 'inicio' }, t0 + 62000);
  ok(!o.sql.exec("SELECT 1 FROM aqui WHERE k = 'pestanaotra2'").toArray().length, 'el techo de 6.000 pestañas a la vez sigue');
  o.aquiCuenta = null;

  o.sesMem = null; qs = [];
  const M = A.SESION_FRENO.minuto, seg = (q, n, t) => { let f = 0; for (let i = 0; i < n; i++) if (o.sesionFreno(q, t)) f += 1; return f; };
  ok(seg(ANA, M, t0) === 0 && seg(ANA, 5, t0) === 5 && seg(BEA, 1, t0) === 0 && seg(ANA, 1, t0 + 60000) === 0,
    'una persona pasa hasta ' + M + ' pedidos por minuto; de ahí en más frena, a otra no la toca, y al minuto sigue');
  let f = 0;
  for (let m = 2; m < 40; m++) f += seg(ANA, 100, t0 + m * 60000);
  ok(f > 0 && seg(ANA, 1, t0 + 3600000) === 0, 'y ' + A.SESION_FRENO.hora + ' por hora, que se abren de nuevo a la hora', f);
  ok(seg(A.DUENO, 5000, t0) === 0 && !qs.length, 'el dueño no se frena, y contar no toca la base', qs.length);
  // por la puerta de verdad: el objeto contesta 429, y la ruta también (no «entra de nuevo» ni «ocupado»)
  o.sesMem = null;
  const N = await (await o.sesion('/sesion/nueva', { quien: ANA })).json();
  let ult = null;
  for (let i = 0; i <= M; i++) ult = await o.sesion('/sesion/quien', { ses: N.ses });
  const env = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, x) => { const p = String(u).replace('https://avisos', '');
    return p.startsWith('/sesion/') ? o.sesion(p, JSON.parse(x.body)) : new Response('{"ok":true}'); } }) } };
  const q = await A.quienPide(new Request('https://x/avisos/racha', { headers: { 'x-lg-ses': N.ses } }), env, {});
  let tiro = null;
  try { await A.sesionDe(env, new Request('https://x/busco', { headers: { 'x-lg-ses': N.ses } })); } catch (e) { tiro = e; }
  ok(ult.status === 429 && q.estado === 429 && q.error === 'demasiados' && !q.id && tiro instanceof A.SesionFrenada && tiro instanceof A.SesionCaida,
    'pasado el techo, la sesión contesta 429 «demasiados»', JSON.stringify([ult.status, q]));
  o.sesMem = null;
  sql.exec = exec0;
}

console.log((fallas ? '🔴 ' : '✅ ') + bien + ' de ' + (bien + fallas) + ' bien · las filas del objeto');
process.exit(fallas ? 1 : 0);
