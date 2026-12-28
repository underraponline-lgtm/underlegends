// 🕖 La prueba de «Queden a una hora» (bot/acordar.js, 28/12/2026), sin Cloudflare y sin red.
//     node bot/acordar_prueba.mjs
import { DatabaseSync } from 'node:sqlite';
import * as AC from './acordar.js';

let fallas = 0, bien = 0;
const ok = (c, t, x) => { if (c) bien += 1; else { fallas += 1; console.log('  🔴 ' + t + (x !== undefined ? '\n     ' + JSON.stringify(x) : '')); } };
const db = new DatabaseSync(':memory:');
const sql = { exec: (q, ...a) => { const s = db.prepare(q); const f = /^\s*select/i.test(q) ? s.all(...a) : (s.run(...a), []); return { toArray: () => f }; } };
const Q = { ana: ['1'], beto: ['2'], caro: ['3'], sola: [] }, bandeja = [];
const o = { sql, cuentaCambio: () => true, quienesDeClave: (k) => Q[k] || [], aBandeja: (q, id, tipo, t) => bandeja.push([q, id, t]), alCelular: async () => 0 };
db.exec('CREATE TABLE IF NOT EXISTS bloqueos (quien TEXT, k TEXT, t INTEGER)');
try { (await import('./gustos.js')).tablas(sql); } catch (e) { /* ya está la de arriba */ }
AC.tablas(sql);
const T = Date.UTC(2026, 11, 28, 18), H = 3600e3, cie = new Date(T + 40 * H).toISOString();
const C = { ligas: { jornada: 2, cierres: ['2026-12-20T16:00:00Z', cie], e: { j: [{ n: 2, p: [['ana', 'caro', '', 'pend']] }] },
  g: [{ id: 'oro-1', j: [{ n: 1, p: [['ana', 'zeta', '', 'pend']] }, { n: 2, p: [['beto', 'ana', '', 'pend'], ['x', '', '', 'pend'], ['sola', 'y', 'y', 'ev']] }] }] } };
const M = (k) => AC.crucesDe(C, k, T), ac = (k, x, t = T) => AC.accion(o, Object.assign({ quien: (Q[k] || ['9'])[0], k, n: k, M: M(k) }, x), t);
ok(M('ana').length === 2 && M('ana')[0].l === 'elite' && M('beto').length === 1, 'los cruces de esta jornada');
ok(!M('x').length && !M('sola').length && !M('zeta').length, 'ni el descanso, ni lo jugado, ni otra jornada');
ok(!AC.crucesDe(C, 'ana', T + 41 * H).length, 'cerrada la jornada, nada');
const id = M('beto')[0].id, id2 = M('caro')[0].id;
ok(ac('beto', { id: 'otro', hs: [T + H] }).error === 'no_esta', 'sólo tu cruce');
ok(ac('beto', { id, hs: [T] }).error === 'hora' && ac('beto', { id, hs: [T + 41 * H] }).error === 'hora' && ac('beto', { id, hs: [1, 2, 3, 4] }).error === 'hora' && ac('beto', { id, hs: [T + H + 7] }).error === 'hora', 'ni pasada, ni después del cierre, ni cuatro, ni rara');
ok(ac('beto', { id, hs: [T + 2 * H, T + H, T + H] }).m[0].hs.length === 2 && bandeja.length === 1 && bandeja[0][0] === '1', 'propone y le suena al otro');
const v = ac('ana', {}).m.find((m) => m.id === id);
ok(v.de === 'el' && v.r === 'beto' && !v.ok, 'el otro las ve', v);
ok(ac('beto', { id, si: T + H }).error === 'cambio' && ac('ana', { id, si: T + 3 * H }).error === 'cambio', 'no se acepta lo propio ni lo que no se propuso');
ok(ac('ana', { id, si: T + H }).m.find((m) => m.id === id).ok === T + H && bandeja[1][0] === '2', 'acepta y le suena a quien propuso');
ok(ac('ana', { id, si: T + 2 * H }).error === 'cambio', 'una sola');
ok(ac('ana', { id: id2, hs: [T + H] }).error === 'ocupada', 'no dos batallas a la misma hora');
ok(ac('caro', { id: id2, hs: [T + H, T + 5 * H] }).ok && ac('ana', { id: id2, si: T + H }).error === 'ocupada', 'ni aceptándola');
ok(await AC.vuelta(o, T + 10 * 60e3) === 0 && await AC.vuelta(o, T + 31 * 60e3) === 1 && await AC.vuelta(o, T + 36 * 60e3) === 0, 'media hora antes, una vez');
ok(bandeja.filter((b) => b[1].startsWith('acr:')).length === 2, 'a los dos');
ok(ac('beto', { id, hs: [T + 6 * H] }).m[0].ok === 0, 'cambiar la hora la vuelve a abrir');
AC.olvidar(o, 'beto');
ok(!ac('ana', {}).m.find((m) => m.id === id).de, 'quien se va no deja nada');
await AC.vuelta(o, T + 42 * H);
ok(!sql.exec('SELECT 1 AS x FROM acuerdo').toArray().length, 'lo cerrado se borra');
console.log(fallas ? '🔴 ' + fallas + ' fallas' : '✅ acordar: ' + bien + ' comprobaciones');
process.exit(fallas ? 1 : 0);
