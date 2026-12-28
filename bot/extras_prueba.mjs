// 🛒 La prueba de los temas, las historias pagadas y «avísame» (bot/extras.js, 28/12/2026), sin Cloudflare y sin red.
//     node bot/extras_prueba.mjs
import { DatabaseSync } from 'node:sqlite';
import * as EX from './extras.js';
import * as GU from './gustos.js';
import { TEMAS } from '../web/src/nueva/temas.js';

let fallas = 0, bien = 0;
const ok = (c, t, x) => { if (c) bien += 1; else { fallas += 1; console.log('  🔴 ' + t + (x !== undefined ? '\n     ' + JSON.stringify(x) : '')); } };
const db = new DatabaseSync(':memory:');
const sql = { exec: (q, ...a) => { const s = db.prepare(q); const f = /^\s*select/i.test(q) ? s.all(...a) : (s.run(...a), []); return { toArray: () => f }; } };
const camp = [];
const o = { sql, cuentaCambio: () => true, aBandeja: (...a) => camp.push(a), alCelular: async () => 0,
  saldo: (quien, desde, inicial) => inicial + sql.exec('SELECT COALESCE(SUM(monto), 0) AS n FROM tienda WHERE quien = ? AND t >= ?', quien, desde).toArray()[0].n };
db.exec('CREATE TABLE tienda (id TEXT PRIMARY KEY, ref INTEGER, quien TEXT, monto INTEGER, t INTEGER)');
EX.tablas(sql);
GU.tablas(sql);
const Y = '100000000000000001', T = Date.UTC(2026, 11, 28, 18), DIA = 864e5, ac = (x, t = T) => EX.accion(o, Object.assign({ quien: Y, de: 'yo', inicial: 9000, desde: 0 }, x), t);
ok(JSON.stringify(EX.TEMAS.slice().sort()) === JSON.stringify(Object.keys(TEMAS).sort()), 'el servidor y la página tienen los mismos temas');
let r = ac({ tema: 'DRA' });
ok(r.ok && r.saldo === 5000 && r.temas[0].id === 'DRA' && r.temas[0].dev, 'comprar cobra 4.000 una vez', r);
ok(ac({ tema: 'DRA' }).saldo === 5000, 'pedirlo de nuevo no cobra');
ok(ac({ tema: 'otro' }).error && ac({ historia: 'x' }).error && ac({ quiere: 'x y' }).error && ac({}).error, 'lo que no existe no entra');
r = ac({ devolver: 'DRA' }, T + 1000);
ok(r.saldo === 9000 && !r.temas.length, 'devolverlo en 24 horas devuelve los puntos', r);
ok(ac({ devolver: 'DRA' }).error === 'no_esta', 'no se devuelve dos veces');
ac({ tema: 'FFA' }, T + 2000);
ok(ac({ devolver: 'FFA' }, T + DIA + 3000).error === 'tarde', 'después de 24 horas no');
r = ac({ historia: 'rival' }, T + 3000);
ok(r.saldo === 1000 && r.historia.q === 'rival' && EX.historias(o, T + 4000).h[0].k === 'yo', 'salir en las historias', r);
ok(ac({ historia: 'carta' }, T + 5000).error === 'ya' && ac({ tema: 'SR' }, T + 5000).error === 'saldo', 'ni dos a la vez ni sin puntos');
ok(!EX.historias(o, T + DIA + 9000).h.length, 'a las 24 horas se va sola');
ok(ac({ historia: 'carta', de: '' }, T + 2 * DIA).error === 'perfil' && ac({ tema: 'SR', inicial: undefined }).error === 'todavia', 'sin perfil o sin temporada no cobra');
ac({ quiere: 'gorra' });
ok(ac({ quiere: 'gorra' }).quiere[0] === 'gorra' && EX.cuantosQuieren(o).gorra === 1, 'avísame queda una vez');
r = await EX.avisar(o, 'gorra', 'Ya salió la gorra', '', '/tienda', T);
ok(r.avisados === 1 && r.quedan === 0 && camp.length === 1, 'se avisa y se borra de la lista', r);
// 🤝 la dupla
const B = '100000000000000002', C = '100000000000000003', du = (quien, de, x, t = T) => EX.accion(o, Object.assign({ quien, de, n: de }, x), t);
db.prepare('INSERT INTO gustos (quien, j, k, dupla, t) VALUES (?, ?, ?, ?, ?)').run(B, '{}', 'beto', T, T);
ok(du(Y, 'yo', { dupla: 'pide', k: 'nadie' }).error === 'no_esta', 'sólo a quien está en la lista');
ok(du(Y, 'yo', { dupla: 'pide', k: 'beto' }).dupla.pedi[0] === 'beto' && EX.ver(o, { quien: B }, T).dupla.piden[0] === 'yo', 'pedirlo le llega');
ok(du(C, 'ceci', { dupla: 'si', k: 'yo' }).error === 'no_esta', 'nadie acepta por otro');
ok(du(B, 'beto', { dupla: 'si', k: 'yo' }).dupla.con === 'yo' && EX.ver(o, { quien: Y }, T).dupla.con === 'beto' && !GU.duplas(o, T).duplas.length, 'aceptar los junta y salen de la lista');
ok(du(Y, 'yo', { dupla: 'pide', k: 'x' }).error === 'ya_dupla', 'una a la vez');
ok(!du(Y, 'yo', { dupla: 'suelta' }).dupla.con && !EX.ver(o, { quien: B }, T).dupla.con, 'soltarla la suelta para los dos');
EX.olvidar(o, Y);
ok(EX.TABLAS_QUIEN.every((t) => !sql.exec('SELECT * FROM ' + t).toArray().length), 'al irte no queda nada');
console.log(fallas ? '🔴 ' + fallas + ' fallas' : '✅ extras: ' + bien + ' comprobaciones');
process.exit(fallas ? 1 : 0);
