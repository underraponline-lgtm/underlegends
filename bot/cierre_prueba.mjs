// 🏁 La prueba de las tarjetas del cierre (bot/cierre.js), con gente inventada y sin red:  node bot/cierre_prueba.mjs
// Lo puro siempre; el camino entero, sobre el objeto de verdad, cuando hay `node:sqlite`.
import * as CI from './cierre.js';

let mal = 0, bien = 0;
const ok = (c, t, x) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t + (x === undefined ? '' : ' ' + JSON.stringify(x))); } };
const F = (n, k = 'ana') => k + '/cierre-' + n + '-abcdef012345.webp';
const Q = { ana: [['staff', F('a1'), 'Equipo de la Liga'], ['campeon', F('a2'), 'Campeona de la Temporada']], beto: [['nominado-rapero', F('b1', 'beto'), 'Nominado a rapero de la temporada']] };

const x = CI.limpia(Q);
ok(x.personas === 2 && x.tarjetas === 3 && x.q.ana[0][0] === 'campeon', 'la lista buena, con lo que ganó adelante', x);
ok(['1', null, [], { 'A b': Q.ana }, { ana: [] }, { ana: [['otra', F('a'), 'x']] }, { ana: [['staff', 'https://x.com/a.webp', 'x']] }, { ana: [['staff', 'ana/cierre-staff-corto.webp', 'x']] }, { ana: [['staff', F('a', 'beto'), 'x']] },
  { ana: [['staff', F('a'), '<b>x</b>']] }, { ana: [['staff', F('a'), '']] }, { ana: [['staff', F('a'), 'x'], ['staff', F('b'), 'y']] }].every((q) => CI.limpia(q).error),
'una lista mala no entra: tipo que no existe, dirección de afuera, archivo que se adivina o de otra persona, texto raro o repetida');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el camino entero no se prueba');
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
  const kv = {}, env = { DISCORD_TOKEN: 'x'.repeat(30), KV: { get: async (k) => kv[k] || null, put: async () => {} } };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() }, env);
  await new Promise((r) => setTimeout(r, 5));
  const pedir = async (ruta, d) => { const r = await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d || {}), headers: { 'content-type': 'application/json' } })); return r.json(); };
  const ANA = '100000077';
  o.claveDe = (q) => (q === ANA ? 'ana' : q === '100000078' ? 'caro' : '');
  const ci = async (k) => (await pedir('perfil-extra', { k })).ci, ciclo = (d) => pedir('cierre-ciclo', d);

  ok((await ciclo({ accion: 'estado' })).on === false && (await ciclo({ accion: 'prender' })).error, 'nace apagada, y vacía no se puede prender');
  const p = await ciclo({ accion: 'poner', q: Q });
  ok(p.ok && p.on === false && p.personas === 2 && p.tarjetas === 3, 'cargar la lista no la prende', p);
  ok((await ci('ana')) === undefined && (await pedir('cierre-elige', { quien: ANA, carta: 'staff' })).error, 'apagada: el perfil no dice nada y no se elige');
  const du = await pedir('dueno-cierre');
  ok(du.on === false && du.q.ana.length === 2 && du.q.beto[0][2].startsWith('Nominado'), 'y el dueño las ve todas igual', du);

  await ciclo({ accion: 'prender' });
  ok((await ci('ana')).c.map((y) => y[0]).join() === 'campeon,staff' && (await ci('ana')).p === '' && (await ci('nadie')) === undefined, 'prendida: cada perfil trae las suyas, y quien no tiene, nada');
  const e = await pedir('cierre-elige', { quien: ANA, carta: 'staff' });
  ok(e.ok && (await ci('ana')).c[0][0] === 'staff' && (await ci('ana')).p === 'staff', 'elige cuál sale primera y se ve al momento', e);
  ok((await pedir('cierre-elige', { quien: ANA, carta: 'nominado-rapero' })).error && (await pedir('cierre-elige', { quien: '100000078', carta: 'staff' })).error && (await pedir('cierre-elige', { quien: 'x', carta: 'staff' })).error,
    'una que no ganó, o alguien que no tiene ninguna, no');
  ok((await pedir('cierre-elige', { quien: ANA, carta: 'normal' })).ci.p === 'normal' && (await pedir('cierre-elige', { quien: ANA, carta: '' })).ci.p === '' && (await ci('ana')).c[0][0] === 'campeon', 'las de siempre primero, y volver a automático');
  ok(typeof db.prepare('SELECT COUNT(*) AS n FROM cierre_elige').get().n === 'number' && !JSON.stringify(db.prepare('SELECT * FROM cierre_elige').all()).includes(ANA), 'lo que eligió se guarda por perfil, nunca por cuenta');

  ok((await ciclo({ accion: 'poner', q: {} })).error && (await ciclo({ accion: 'poner', q: { ana: [['staff', 'mal', 'x']] } })).error && (await pedir('dueno-cierre')).q.beto, 'una lista vacía o rota no borra la que había');
  await pedir('cierre-elige', { quien: ANA, carta: 'staff' });
  CI.olvidar(o, 'ana');
  ok((await ci('ana')) === undefined && !(await pedir('dueno-cierre')).q.ana && !db.prepare("SELECT * FROM cierre_elige WHERE k = 'ana'").all().length, 'quien borra sus datos sale de la lista');
  await ciclo({ accion: 'apagar' });
  ok((await ci('beto')) === undefined && (await ciclo({ accion: 'estado' })).personas === 1, 'y apagarla la esconde sin perder nada');

  // la puerta: ni sin cuenta ni con otra cuenta
  const env2 = { ...env, AVISOS: { idFromName: () => 1, get: () => ({ fetch: (u, op) => o.fetch(new Request(u, op)) }) } };
  const W = (ruta, d, cab) => A.rutaAvisos(new Request('https://x' + ruta, { method: 'POST', body: JSON.stringify(d || {}), headers: { 'content-type': 'application/json', ...cab } }), env2, ruta);
  const r1 = (await W('/avisos/cierre-ciclo', { accion: 'prender' }, { 'x-lg-ciclo': 'no' })).status, r2 = (await W('/avisos/dueno/cierre')).status, r3 = (await W('/avisos/cierre-elige', { carta: 'staff' })).status;
  const r4 = await W('/avisos/cierre-ciclo', { accion: 'estado' }, { 'x-lg-ciclo': await A.claveCiclo(env.DISCORD_TOKEN) });
  ok(r1 === 404 && r2 === 401 && r3 === 401 && r4.status === 200 && (await r4.json()).personas === 1, 'sin la clave del ciclo o sin entrar, no; con ella, sí', [r1, r2, r3, r4.status]);
}
console.log((mal ? '❌' : '✅') + ' tarjetas del cierre: ' + bien + ' bien, ' + mal + ' mal');
process.exit(mal ? 1 : 0);
