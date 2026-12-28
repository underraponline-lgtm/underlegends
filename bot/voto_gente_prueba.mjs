// 🗳️ La prueba de la votación de la gente y de las rimas pegadas (28/12/2026), sobre SQLite de Node. node bot/voto_gente_prueba.mjs
import { DatabaseSync } from 'node:sqlite';
import * as VG from './voto_gente.js';
import * as RV from './voto_rimas.js';

let mal = 0, bien = 0;
const ok = (c, t, x) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t + (x !== undefined ? '\n     ' + JSON.stringify(x).slice(0, 500) : '')); } };
const db = new DatabaseSync(':memory:'), T = Date.UTC(2026, 11, 28, 20), D = 864e5, E = {};
const sql = { exec: (q, ...p) => { const s = db.prepare(q); const f = /^\s*(SELECT|WITH)/i.test(q) ? s.all(...p) : (s.run(...p), []); return { toArray: () => f.map((x) => ({ ...x })) }; } };
const o = { sql, env: { DISCORD_TOKEN: 's', CARTAS: { get: async () => null, put: async () => {}, delete: async () => { throw new Error('no se borra nada de R2'); } } },
  ajustes: () => E, leer: (k) => (k === 'roles_dir' ? { dir: [{ id: '222222222222222222', n: 'Norte', k: 'norte' }] } : null), guardar: () => {}, claveDe: () => '', nombrePor: (q) => 'P' + q.slice(0, 1) };
sql.exec('CREATE TABLE votos (enc TEXT, quien TEXT, op TEXT, t INTEGER, PRIMARY KEY (enc, quien))');

const S = { id: 'vg:abc123', t: '  Mejor   batalla <b>', op: ['Norte contra Vidrio', 'Tinta contra Papel'], cierra: T + 3 * D };
const v = VG.valida(S, T);
ok(v && v.t === 'Mejor batalla b' && v.op.length === 2, 'se limpia y vale', v);
ok(VG.valida(null) === null && [{ ...S, id: 'x' }, { ...S, op: ['A'] }, { ...S, op: ['A', 'A'] }, { ...S, cierra: T + 40 * D }, { ...S, t: 'a' }, 7].every((x) => VG.valida(x, T) === undefined), 'lo que no sirve no entra');
ok(VG.noVale(o, S.id, S.op[0], T) === 'no_existe', 'sin votación no se vota');
E[VG.AJ] = v;
ok(VG.noVale(o, S.id, S.op[0], T) === '' && VG.noVale(o, S.id, 'otra', T) === 'opcion' && VG.noVale(o, S.id, S.op[0], T + 4 * D) === 'cerrada', 'abierta, con una de sus opciones y a tiempo');
for (const [q, op] of [['111111111', 0], ['333333333', 1], ['444444444', 1]]) sql.exec('INSERT INTO votos VALUES (?, ?, ?, ?)', S.id, q, S.op[op], T);
VG.escribe(o, S.id, '111111111', 'Se definió en la <última>', T); VG.escribe(o, S.id, '333333333', 'x', T); VG.escribe(o, S.id, '333333333', '', T);
const p = VG.panel(o, T);
ok(p.votos[0][0] === 'Tinta contra Papel' && p.votos[0][1] === 2 && p.textos.length === 1 && p.textos[0][1] === 'Se definió en la última', 'las barras, de más a menos, y lo que escribieron', p);
VG.olvidar(o, '111111111');
ok(!VG.panel(o, T).textos.length, 'quien se borra se lleva lo que escribió');

const R = RV.leerRimas('1. Norte: «la rima, con coma», minuto 4:12\nPapel - sin dos puntos\n\nTinta: otra rima min 12:05\nFilo: tercera');
ok(R.rimas.length === 3 && R.rimas[0].quien === 'Norte' && R.rimas[0].letra === 'la rima, con coma' && R.rimas[0].min === '4:12' && R.rimas[1].min === '12:05' && !R.rimas[2].min && R.sobra.length === 1, 'leer la lista pegada', R);
RV.tablas(sql);
const ver = await RV.pegar(o, { texto: 'Norte: uno\nTinta: dos' }, T);
ok(ver.ok && ver.rimas.length === 2 && !ver.v && !sql.exec('SELECT v FROM rv').toArray().length, 'ver cómo se leen no guarda nada', ver);
ok((await RV.pegar(o, { texto: 'Norte: uno', guardar: true, dias: 3 }, T)).error === 'pocas_rimas', 'con una sola no se vota');
const g = await RV.pegar(o, { texto: 'Norte: uno\nTinta: dos, minuto 1:02', guardar: true, dias: 3, nombre: 'Rimas de enero' }, T);
ok(g.ok && g.v === 'lista-1', 'se abre', g);
const x = await RV.ver(o, { v: 'lista-1', quien: '111111111111111111' }, T), y = await RV.ver(o, { v: 'lista-1', quien: '222222222222222222' }, T);
ok(x.ok && x.rimas.length === 2 && x.rimas.every((r) => r.a === null) && x.nombre === 'Rimas de enero', 'se ve, sin audio', x);
ok(y.rimas.length === 1 && y.tuyas === 1, 'la tuya no te sale', y);
ok((await RV.abrir(o, { v: 'lista-1', dias: 5 }, T)).cierra === T + 5 * D, 'cambiar cuándo cierra no busca nada en R2');
const u = await RV.usar(o, { v: 'lista-1', orden: ['lista-1:1'] }, T);
ok(u.error, 'una lista pegada no es de un video', u);
await RV.olvidar(o, '222222222222222222');
ok((await RV.ver(o, { v: 'lista-1', quien: '111111111111111111' }, T)).rimas.length === 1, 'quien se borra se lleva sus rimas, sin tocar R2');
console.log(mal ? `🔴 ${mal} mal, ${bien} bien` : `✅ la votación de la gente: ${bien} bien`);
process.exit(mal ? 1 : 0);
