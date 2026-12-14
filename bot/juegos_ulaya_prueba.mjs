// 🎮 La prueba de los juegos que hostea ULAYA (bot/juegos_ulaya.js, 29/11/2026): la agenda, el puntaje, los mensajes dentro de
// los topes con la mención AFUERA de la caja, y los dos juegos enteros con un Discord de mentira y una base de verdad
// (node:sqlite): el quiz (una pregunta por minuto, una respuesta por persona, la correcta al cerrar) y «Adivina» (una pista
// por minuto, el primero que acierta, la ronda se cierra), y al final la tabla, el Drop + los Puntos al que gana y la XP.
import * as JU from './juegos_ulaya.js';
import * as V from './vista.js';
import * as DIN from './dinamicas.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 600) : '')); }
};
const entra = (m) => { const r = V.medir(m); return r.problemas.length ? r.problemas.join(', ') : ''; };
const MIN = 60000;
// martes 1/12/2026 9:00 PM ET = 2/12 02:00 UTC
const MAR = Date.UTC(2026, 11, 2, 2, 0, 5);

ok(JU.deHoy(MAR) && JU.deHoy(MAR).k === 'kahoot' && Math.abs(JU.deHoy(MAR).inicio - Date.UTC(2026, 11, 2, 2, 0)) < 1000, 'el martes a las 9 PM ET: el Kahoot');
ok(JU.deHoy(MAR + MIN * 60 * 24).k === 'adivina' && JU.deHoy(MAR - MIN * 60 * 24) === null, 'el miércoles Adivina; el lunes nada');
ok(JU.puntosQuiz(0) === 1000 && JU.puntosQuiz(12000) === 880 && JU.puntosQuiz(90000) === 500, 'el quiz: 1.000 menos 10 por segundo, nunca menos de 500');
ok(JU.norma('Mákmah 🇻🇪') === 'makmah' && JU.norma('  el TIGRE ') === 'eltigre', 'escribir el AKA: sin tildes, mayúsculas, espacios ni banderas');

const BANCO = {
  kahoot: Array.from({ length: 10 }, (_, i) => ({ p: 'Pregunta ' + i, ops: ['a' + i, 'b' + i, 'c' + i, 'd' + i], ok: i % 4 })),
  recuerdas: [],
  adivina: Array.from({ length: 6 }, (_, i) => ({ n: 'Persona ' + i, alias: ['Persona ' + i, 'P' + i], pistas: ['p1', 'p2', 'p3', 'p4'] })),
};
const J = JU.AGENDA[0];
let m = JU.preguntaMsg(J, 'kahoot:2026-12-01', 0, BANCO.kahoot[1], MAR + MIN);
ok(!entra(m) && V.piezas(m, 2).length === 4 && V.piezas(m, 2)[0].custom_id === 'jul:r:kahoot:2026-12-01:0:0', 'una pregunta: cuatro botones con su ronda, su número y su opción', entra(m));
m = JU.preguntaMsg(J, 'kahoot:2026-12-01', 0, BANCO.kahoot[1], 0, { ok: 2, total: 5 });
ok(!V.piezas(m, 2).length && V.textoV2(m).includes('✅ **b1**') && V.textoV2(m).includes('2 acertaron de 5'), 'cerrada: sin botones, la correcta marcada y cuántos acertaron');
m = JU.finalMsg(J, [{ quien: '400000000000000001', pts: 2800 }, { quien: '400000000000000002', pts: 900 }]);
ok(m.components[0].type === 10 && m.components[0].content.includes('<@400000000000000001>') && m.allowed_mentions.users.join() === '400000000000000001' && !entra(m),
  'la tabla: el que gana mencionado AFUERA de la caja, y sólo le suena a él');
ok(V.textoV2(JU.finalMsg(J, [])).includes('nadie sumó'), 'sin nadie: lo dice, sin mencionar a nadie');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite: los juegos enteros no se prueban');
else {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE tienda (id TEXT PRIMARY KEY, ref INTEGER, quien TEXT, monto INTEGER, t INTEGER)');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*(SELECT)/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; }
    const r = q.trim().includes(';') && !p.length ? (db.exec(q), { changes: 0 }) : st.run(...p); return { toArray: () => [], rowsWritten: Number(r.changes || 0) }; } };
  const est = new Map([[JU.BANCO, BANCO], [JU.ESTADO, { on: true, canal: JU.CANAL }]]);
  const drops = [], xp = [];
  const o = { env: { DISCORD_TOKEN: 'x' }, sql, leer: (k) => (est.has(k) ? JSON.parse(JSON.stringify(est.get(k))) : null),
    guardar: (k, v) => est.set(k, JSON.parse(JSON.stringify(v))), dropDar: (q, origen) => { drops.push([q, origen]); },
    paseActividad: (q, t) => { xp.push([q, t]); return true; } };
  const pedidos = [];
  let nid = 600000000000000000n;
  globalThis.fetch = async (u, op = {}) => {
    pedidos.push((op.method || 'GET') + ' ' + String(u).replace('https://discord.com/api/v10', ''));
    return new Response(JSON.stringify(op.method === 'POST' ? { id: String(++nid) } : {}));
  };
  const A = '400000000000000001', B = '400000000000000002';
  // 📅 antes de la apertura de DRA (21/12/2026) no arranca nada solo
  let r = await JU.vuelta(o, MAR);
  ok(!r.arranco && !pedidos.length && DIN.ABRIR.desde === '2026-12-21', 'antes de la apertura de DRA (21/12): no arranca', JSON.stringify(r));
  DIN.ABRIR.desde = '';
  r = await JU.vuelta(o, MAR - 2 * MIN);
  ok(!r.arranco && !pedidos.length, 'antes de las 9 PM ET: espera');
  r = await JU.vuelta(o, MAR);
  ok(r.arranco === 'kahoot:2026-12-01' && pedidos.length === 1, 'a las 9 PM ET arranca: el mensaje de qué es y el premio', JSON.stringify(r));
  r = await JU.vuelta(o, MAR + MIN);
  const a = est.get(JU.ESTADO).actual;
  ok(a.n === 0 && pedidos.length === 2, 'al minuto, la primera pregunta');
  const q0 = BANCO.kahoot[a.lista[0]];
  ok(JU.responder(o, { quien: A, ronda: a.id, n: 0, op: q0.ok }, MAR + MIN + 3000).ok, 'A contesta bien a los 3 s');
  ok(!JU.responder(o, { quien: A, ronda: a.id, n: 0, op: (q0.ok + 1) % 4 }, MAR + MIN + 5000).ok, 'y no puede cambiar: cuenta la primera');
  ok(JU.responder(o, { quien: B, ronda: a.id, n: 0, op: (q0.ok + 1) % 4 }, MAR + MIN + 20000).ok, 'B contesta mal');
  ok(!JU.responder(o, { quien: B, ronda: a.id, n: 3, op: 0 }, MAR + MIN + 20000).ok, 'una pregunta que no es la abierta: no');
  for (let i = 2; i <= JU.PREGUNTAS + 1; i++) {
    const b = est.get(JU.ESTADO).actual;
    if (b && b.n >= 0) { const q = BANCO.kahoot[b.lista[b.n]]; JU.responder(o, { quien: B, ronda: b.id, n: b.n, op: q.ok }, MAR + i * MIN - 50000); }
    r = await JU.vuelta(o, MAR + i * MIN);
  }
  const st = est.get(JU.ESTADO);
  ok(r.termino && !st.actual && st.ult.id === 'kahoot:2026-12-01', 'después de las ' + JU.PREGUNTAS + ' preguntas termina', JSON.stringify(r));
  ok(st.ult.ganador === B && drops.length === 1 && drops[0][0] === B && db.prepare('SELECT monto FROM tienda WHERE quien = ?').get(B).monto === JU.PDT,
    'gana B (acertó 7): su Dragón Drop y sus ' + JU.PDT + ' Puntos de Tienda', JSON.stringify(st.ult));
  ok(xp.length === 2 && xp.every((x) => x[1] === 'act:kahoot:2026-12-01'), 'los dos que jugaron, su XP del Pase (una vez por ronda)');
  ok(pedidos.filter((p) => p.startsWith('PATCH')).length === JU.PREGUNTAS, 'cada pregunta se cerró (editada con la correcta)');
  r = await JU.vuelta(o, MAR + 12 * MIN);
  ok(!r.arranco, 'y no arranca otra vez el mismo día');

  // 🕵️ Adivina, el miércoles
  const MIE = MAR + 24 * 60 * MIN;
  pedidos.length = 0;
  r = await JU.vuelta(o, MIE);
  ok(r.arranco === 'adivina:2026-12-02', 'el miércoles a las 9 PM ET: Adivina');
  await JU.vuelta(o, MIE + MIN);
  let ad = est.get(JU.ESTADO).actual;
  const x0 = BANCO.adivina[ad.lista[0]];
  ok(ad.msg && ad.pistas === 1, 'al minuto, la ronda 1 con la primera pista');
  ok(!JU.adivinar(o, { quien: A, ronda: ad.id, r: 0, texto: 'Nadie' }, MIE + MIN + 9000).ok, 'A se equivoca: «No es»');
  await JU.vuelta(o, MIE + 2 * MIN);
  ok(est.get(JU.ESTADO).actual.pistas === 2, 'otro minuto: la segunda pista');
  ok(JU.adivinar(o, { quien: B, ronda: ad.id, r: 0, texto: x0.alias[1].toLowerCase() }, MIE + 2 * MIN + 9000).ok, 'B acierta con su otro nombre, en minúsculas');
  ok(!JU.adivinar(o, { quien: A, ronda: ad.id, r: 0, texto: x0.n }, MIE + 2 * MIN + 12000).ok, 'después del primero que acierta, nadie más');
  await JU.vuelta(o, MIE + 3 * MIN);
  ad = est.get(JU.ESTADO).actual;
  ok(ad.r === 1 && ad.pistas === 1, 'la ronda acertada se cierra y sale la siguiente');
  for (let i = 4; i < 4 + 6 * JU.RONDAS && est.get(JU.ESTADO).actual; i++) r = await JU.vuelta(o, MIE + i * MIN);
  const st2 = est.get(JU.ESTADO);
  ok(!st2.actual && st2.ult.k === 'adivina' && st2.ult.ganador === B && drops.length === 2, 'termina; gana B (3 puntos: acertó con dos pistas) y su premio', JSON.stringify(st2.ult));
  ok(xp.filter((x) => x[1] === 'act:adivina:2026-12-02').length === 2, 'los que jugaron (también el que no acertó), su XP');
}

console.log(fallas ? `\n  🔴 juegos_ulaya: ${fallas} mal, ${bien} bien\n` : `\n  ✅ juegos_ulaya: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
