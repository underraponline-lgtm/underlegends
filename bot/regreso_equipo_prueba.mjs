// 🔁 La prueba del equipo de regreso (bot/regreso_equipo.js, 14/12/2026): «Dame 5» reparte sin repetir entre el equipo, el
// tope por día, los textos (uno distinto para cada uno, con su nombre), «Le escribí» / «No quiere», «volvió» solo y el
// ranking. Los mensajes, dentro de los topes de Discord y sin que suene nadie. Con una base de verdad (node:sqlite).
import * as RQ from './regreso_equipo.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 500) : '')); }
};
const entra = (m) => { const r = V.medir(m); return r.problemas.length ? r.problemas.join(', ') : ''; };
const id = (n) => '8000000000000' + String(n).padStart(5, '0');
const [ANA, BEA] = ['700000000000000001', '700000000000000002'];
const DIR = ['858495852610715679'];

// ── lo puro ───────────────────────────────────────────────────────────────────────────────────────────────────────
const cinco = [1, 2, 3, 4, 5].map((k) => ({ q: id(k), n: 'MC ' + k, ev: k, sv: 'CYH', d: 50 + k, plantilla: 2 }));
const ts = RQ.textos(cinco, 'Ana');
ok(new Set(ts.map((x) => x.texto.replace(/MC \d/g, ''))).size === 5 && ts.every((x, k) => x.texto.includes('MC ' + (k + 1))),
  'cinco textos, todos distintos y cada uno con su nombre');
const conK = [0, 1, 2, 3, 4].map((k) => Object.assign({}, cinco[k], { plantilla: k }));
ok(new Set(RQ.textos(conK, 'Ana').map((x) => x.texto.replace(/MC \d/g, ''))).size === 5, 'también con las plantillas que da el reparto (antes se repetían de a dos)');
ok(ts.every((x) => !/—|\bvos\b|jugar/i.test(x.texto)), 'en tú, sin rayas largas y sin «jugar»', ts.map((x) => x.texto).join(' | '));
ok(!entra(RQ.tableroMsg()) && JSON.stringify(RQ.tableroMsg()).includes('rq:dame'), 'el tablero: fijo, entra en Discord, con «Dame 5»');
{
  const de = (t) => [1, 5].map((k) => RQ.textos([Object.assign({}, cinco[0], { plantilla: k })], 'Ana', t)[0].texto);
  const antes = de(Date.UTC(2027, 0, 4, 4, 59)), ya = de(Date.UTC(2027, 0, 4, 5));
  ok(antes.every((x) => /3\/1/.test(x)) && ya.every((x) => !/3\/1|termina|Llevas/.test(x) && /cerró/.test(x)),
    'el 3/1 a las 11:59 PM todavía hablan del cierre; desde las 12 AM ninguno dice que la temporada termina', JSON.stringify(ya));
}
const tm = RQ.tandaMsg({ tanda: cinco });
ok(!entra(tm) && (tm.flags & 64) && JSON.stringify(tm.allowed_mentions) === '{"parse":[]}' && JSON.stringify(tm).includes('rq:ok-' + id(1)),
  'la tanda: sólo la ve quien tocó, nadie suena, «Le escribí» por persona', entra(tm));
const txm = RQ.textosMsg(cinco, 'Ana');
ok(!entra(txm) && (txm.flags & 64) && (JSON.stringify(txm).match(/```/g) || []).length === 10, 'los textos: cinco bloques para copiar', entra(txm));
ok(RQ.puede(DIR, false) && !RQ.puede(['1'], false) && RQ.puede([], true), 'el panel es del equipo (y de la Directiva)');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } const r = st.run(...p); return { toArray: () => [], rowsWritten: r.changes }; } };
  const o = { sql };
  sql.exec('CREATE TABLE regreso_inact (quien TEXT PRIMARY KEY, ult TEXT NOT NULL, t INTEGER NOT NULL)');
  const T = Date.UTC(2026, 11, 20, 2);
  const lista = Array.from({ length: 22 }, (_, k) => [id(k), 50 + k, '2026-10-' + String(10 + (k % 18)).padStart(2, '0'), { n: 'MC ' + k, ev: 1 + (k % 4), sv: 'FFA' }]);
  for (const f of lista) sql.exec('INSERT INTO regreso_inact (quien, ult, t) VALUES (?, ?, ?)', f[0], f[2], T);
  ok(RQ.fichas(o, lista, T) === 22 && RQ.fichas(o, lista, T) === 0, 'las fichas: se escriben una vez y no se reescriben si no cambiaron');
  const a1 = RQ.dame(o, ANA, T);
  const b1 = RQ.dame(o, BEA, T);
  ok(a1.tanda.length === RQ.TANDA && b1.tanda.length === RQ.TANDA && !a1.tanda.some((x) => b1.tanda.some((y) => y.q === x.q)),
    '«Dame 3»: tres para cada una, y nunca la misma persona a dos', JSON.stringify([a1.tanda.map((x) => x.q), b1.tanda.map((x) => x.q)]));
  ok(a1.tanda[0].n.startsWith('MC ') && a1.tanda[0].sv === 'FFA', 'la tanda trae la ficha de cada uno');
  ok(RQ.dame(o, ANA, T + 1000).ya === true, 'si tiene pendientes, «Dame 5» le devuelve los suyos (no le da más)');
  ok(RQ.marcar(o, ANA, a1.tanda[0].q, 'escrito', T) && !RQ.marcar(o, ANA, b1.tanda[0].q, 'escrito', T), '«Le escribí» sólo sobre los suyos');
  RQ.marcar(o, ANA, a1.tanda[1].q, 'no', T);
  for (const x of a1.tanda.slice(2)) RQ.marcar(o, ANA, x.q, 'escrito', T);
  const a2 = RQ.dame(o, ANA, T + 2000);
  ok(a2.nueva && a2.tanda.length === RQ.TANDA && !a2.tanda.some((x) => a1.tanda.some((y) => y.q === x.q)), 'tanda nueva sin repetir a los de antes');
  for (const x of a2.tanda) RQ.marcar(o, ANA, x.q, 'escrito', T);
  // «Les escribí a todos» marca la tanda entera de un toque; tandas hasta el tope del día
  let vueltas = 0, todos = '';
  while (!RQ.dame(o, ANA, T + 3000 + vueltas).tope && vueltas < 20) { todos = JSON.stringify(RQ.accion(o, { accion: 'todos', quien: ANA, roles: DIR }, T)); vueltas++; }
  ok(/marcados/.test(todos) && RQ.pendientes(o, ANA, T + 3000).length === 0, '«Les escribí a todos»: la tanda entera de un toque');
  ok(RQ.dame(o, ANA, T + 4000).tope === true && Number(db.prepare('SELECT COUNT(*) AS n FROM rq_asig WHERE de = ?').get(ANA).n) === RQ.TOPE_DIA,
    'a los ' + RQ.TOPE_DIA + ' del día, no le da más');
  ok(RQ.dame(o, '700000000000000003', T + RQ.SUELTA_H * 3600000 + 1).tanda.some((x) => b1.tanda.some((y) => y.q === x.q)), 'lo que no se marcó en ' + RQ.SUELTA_H + ' h vuelve a la bolsa (le toca a otra)');
  // vuelve a competir uno a quien le escribieron, y otro a quien no
  sql.exec('DELETE FROM regreso_inact WHERE quien IN (?, ?)', a1.tanda[0].q, a1.tanda[1].q);
  const regalos = [];
  o.dropDar = (q, origen, min) => { regalos.push([q, origen, min]); return true; };
  ok(RQ.volvieron(o, T + 86400000) === 1, '«volvió» se marca solo: sólo a quien le escribieron (al que dijo que no, no)');
  ok(regalos.length === 1 && regalos[0][0] === a1.tanda[0].q && regalos[0][2] === RQ.REGALO_MIN, 'y recibe su Dragón Drop de regalo', JSON.stringify(regalos));
  ok(RQ.textos(cinco, 'Ana').every((x) => x.texto.includes('Dragón Drop')), 'los textos le cuentan del regalo');
  const rk = RQ.ranking(o);
  ok(rk[0] && rk[0].de === ANA && rk[0].volvieron === 1 && rk[0].escritos === RQ.TOPE_DIA - 1, 'el ranking: quién hizo volver a más', JSON.stringify(rk));
  const ac = RQ.accion(o, { accion: 'dame', quien: '799999999999999999', roles: ['1'] }, T);
  ok(/del equipo de regreso/.test(JSON.stringify(ac)), 'quien no es del equipo no puede usarlo');
}

console.log(fallas ? `\n  🔴 regreso (equipo): ${fallas} mal, ${bien} bien\n` : `\n  ✅ regreso (equipo): ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
