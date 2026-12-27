/**
 * Las pruebas de ⚔️ «tu cruce ahora mismo» (bot/mi_cruce.js).
 *
 *     node bot/mi_cruce_prueba.mjs
 *
 * El objeto entero con su SQLite de verdad (`node:sqlite`): una llave en vivo se va completando y cada uno pregunta por la suya.
 */
import * as A from './avisos.js';
import * as MC from './mi_cruce.js';
// el lector de llaves de la página: en el Worker viaja al lado; acá, en su carpeta
import './paginas/llave_vivo.js';

let buenas = 0, malas = 0;
const ok = (c, t, x = '') => { if (c) buenas++; else malas++; console.log(`  ${c ? '✓' : '✗'} ${t}${c ? '' : '  ' + JSON.stringify(x)}`); };
const [ANA, BEA, CIO, DAN, ECO, NADIE] = [1, 2, 3, 4, 5, 9].map((n) => '10000000000000000' + n);
const G = '900000000000000001', LL = '1500000000000000900';

const did = (n) => ({ ana: ANA, bea: BEA, cio: CIO, dan: DAN, eco: ECO })[n.toLowerCase()] || '';
const eq = MC.deLlave({ rondas: [{ r: 'Final', b: [[['Ana, Bea', 'Cio + Dan'], '']] }] }, null, did);
ok(eq.get(ANA).contra.map((x) => x[1]).join() === [CIO, DAN].join() && eq.get(DAN).contra.length === 2, 'por equipos: los rivales son los dos del otro lado, no tu compañera', [...eq]);
const fin = MC.deLlave({ rondas: [{ r: 'Final', b: [[['Ana', 'Bea'], 'Ana']] }] }, null, did);
ok(fin.size === 0, 'ganada la final no queda nada pendiente');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const db = new DatabaseSync(':memory:');
  let leidas = 0;
  const sql = { exec(t0, ...ps) {
    const t = String(t0).trim();
    if (/FROM vivo WHERE ed/.test(t)) leidas++;
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const x = st.run(...ps);
    return { toArray: () => [], rowsWritten: Number(x.changes) };
  } };
  // «Fulano» no está en la Lista; Bea está, pero su perfil no
  const KV = { 'turnos:nombres': JSON.stringify({ n: { ana: ANA, bea: BEA, cio: CIO, dan: DAN, eco: ECO }, o: { [ANA]: 'Ana 🇦🇷', [CIO]: 'Cío' } }),
    ['d:' + ANA]: 'ana', ['d:' + CIO]: 'cio', ['d:' + DAN]: 'dan' };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() },
    { KV: { get: async (k) => KV[k] || null }, DISCORD_TOKEN: 'x' });
  await new Promise((z) => setTimeout(z, 5));
  const pone = (rondas, ed = Date.now()) => {
    o._cruces = null;
    sql.exec('DELETE FROM vivo');
    sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', LL, '3', 'FFA', G, NADIE, ed - 60000, ed, ['**HADES**', ''].concat(rondas).join('\n'), ed);
  };
  const pide = async (q, x = {}) => (await o.fetch(new Request('https://avisos/racha', { method: 'POST', body: JSON.stringify(Object.assign({ quien: q, solo: 'cruce' }, x)) }))).json();

  ok((await pide(ANA)).cruce === null, 'sin llaves en vivo, nada');
  pone(['**Cuartos**', 'Ana vs Cio', 'Bea vs Dan', 'Eco vs Fulano']);
  let a = (await pide(ANA)).cruce;
  ok(a && a.estado === 'esperas' && a.ll === LL && a.sv === 'FFA' && /HADES/.test(a.ev) && a.ronda === 'Cuartos' && JSON.stringify(a.contra) === '[{"n":"Cío","k":"cio"}]',
    'recién publicada: ya dice contra quién, y todavía no que te toca', a);
  ok(JSON.stringify((await pide(ECO)).cruce.contra) === '[{"n":"Fulano","k":""}]' && (await pide(NADIE)).cruce === null, 'un rival sin perfil sale con su nombre, y quien no compite no tiene cruce');

  pone(['**Cuartos**', 'Ana vs Cio = Ana', 'Bea vs Dan', 'Eco vs Fulano']);
  const [an, be, ci, da, ec] = await Promise.all([ANA, BEA, CIO, DAN, ECO].map(async (q) => (await pide(q)).cruce));
  ok(be.estado === 'te_toca' && da.estado === 'te_toca' && ec.estado === 'sigues', 'la de ahora es «te toca» para los dos, y la otra «sigues»', [be, da, ec]);
  ok(an.estado === 'pasaste' && !an.contra.length && ci === null, 'quien ganó pasó y espera; a quien perdió no le queda nada', [an, ci]);
  ok(be.contra[0].k === 'dan' && da.contra[0].n === 'Bea' && da.contra[0].k === '', 'cada uno ve a su rival', [be, da]);

  const antes = leidas;
  await Promise.all(Array.from({ length: 40 }, (_x, i) => pide([ANA, BEA, NADIE][i % 3])));
  ok(leidas === antes, 'cuarenta preguntas seguidas no vuelven a leer las llaves', leidas - antes);

  pone(['**Cuartos**', 'Ana vs Cio = Ana', 'Bea vs Dan = Bea', '**Final**', 'Ana vs Bea']);
  a = (await pide(ANA)).cruce;
  ok(a.ronda === 'Final' && a.estado === 'te_toca' && a.contra[0].n === 'Bea', 'manda la última ronda en la que estás', a);
  pone(['**Cuartos**', 'Ana vs Cio = Ana', 'Bea vs Dan = Bea', '**Final**', 'Ana vs Bea = Bea']);
  ok((await pide(BEA)).cruce === null, 'con la final ganada el evento terminó');
  pone(['**Cuartos**', 'Ana vs Cio', 'Bea vs Dan'], Date.now() - 50 * 60000);
  ok((await pide(ANA)).cruce === null, 'una llave quieta hace más de 40 minutos no está en vivo');

  // y viaja con la racha, sin llevársela si falla
  pone(['**Cuartos**', 'Ana vs Cio', 'Bea vs Dan']);
  const r = await pide(ANA, { solo: undefined });
  ok(r.cruce && r.cruce.estado === 'esperas' && 'nivel' in r, 'viaja también en el pedido de siempre', Object.keys(r));
  o._cruces = null; const g0 = o.indiceNombres; o.indiceNombres = async () => { throw new Error('KV'); };
  const r2 = await pide(ANA, { solo: undefined }); o.indiceNombres = g0;
  ok(!r2.cruce && 'nivel' in r2, 'si esto falla, la racha sale igual', Object.keys(r2));
}
console.log(`\n${malas ? '🔴' : '✅'} mi_cruce_prueba: ${malas ? malas + ' mal, ' : ''}${buenas} bien`);
process.exit(malas ? 1 : 0);
