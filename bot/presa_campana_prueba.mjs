// 🎯 La prueba de la campana del lunes con TU PRESA (29/11/2026, `presasCampana()` de bot/avisos.js; la arma
// bot/misiones.py `campanas_presa()`): una vez por semana y por persona, a la bandeja (y de ahí al hilo 📬), sin repetir
// aunque el ciclo la mande en cada corrida del lunes, y la ruta de afuera sólo con la clave del ciclo.
import * as A from './avisos.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 300) : '')); }
};

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite: la campana de la presa no se prueba sobre el objeto');
  process.exit(0);
}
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
const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
  { KV: { get: async () => null } });
await new Promise((r) => setTimeout(r, 5));

const ANA = '111111111111111111', BEA = '222222222222222222';
const items = [[ANA, '🎯 Tu presa de la semana: Zurdo', 'Te ganó un duelo en COPA: es tu revancha. +600.'],
  [BEA, '🎯 Tu presa de la semana: Nube <@1234567890123456789>', 'Está cerca tuyo en la Temporada.'], ['no-es-id', 'x', 'y']];
ok(o.presasCampana({ sid: 'mal', items }).error, 'sin semana válida, nada');
let r = o.presasCampana({ sid: '2026-11-30', items });
const filas = sql.exec("SELECT quien, clave, tipo, titulo, url FROM bandeja WHERE clave LIKE 'presa:%' ORDER BY quien").toArray();
ok(r.puestas === 2 && r.malos === 1 && filas.length === 2 && filas.every((f) => f.tipo === 'mision' && f.clave === 'presa:2026-11-30')
  && /\/freestyle-rap\/misiones$/.test(filas[0].url), 'a cada uno su presa en la campana, tipo «mision», con el link a Misiones', JSON.stringify(r));
ok(!filas.some((f) => /<@/.test(f.titulo)), 'sin menciones en el texto');
r = o.presasCampana({ sid: '2026-11-30', items });
ok(r.ya && r.puestas === 0 && sql.exec("SELECT COUNT(*) AS n FROM bandeja WHERE clave LIKE 'presa:%'").toArray()[0].n === 2,
  'la segunda corrida del lunes no vuelve a sonar (corta en una fila)');
r = o.presasCampana({ sid: '2026-12-07', items: [items[0]] });
ok(r.puestas === 1 && sql.exec("SELECT COUNT(*) AS n FROM bandeja WHERE quien = ? AND clave LIKE 'presa:%'", ANA).toArray()[0].n === 2,
  'la semana siguiente, otra');

// la puerta de afuera: sólo con la clave del ciclo
const env = { DISCORD_TOKEN: 'x', AVISOS: { idFromName: () => 'l', get: () => ({ fetch: async () => new Response('{"ok":true}') }) } };
const pedir = (k) => A.rutaAvisos(new Request('https://w/avisos/presas-campana', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, k ? { 'x-lg-ciclo': k } : {}),
  body: '{"sid":"2026-11-30","items":[]}' }), env, '/avisos/presas-campana');
const sin = await pedir('');
ok(sin && sin.status === 404, 'sin la clave del ciclo: no existe', sin && sin.status);

console.log(fallas ? `\n  🔴 presa_campana: ${fallas} mal, ${bien} bien\n` : `\n  ✅ presa_campana: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
