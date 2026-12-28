// 🏠 La prueba de lo que faltaba en «Tu panel» (bot/panel_extras.js, 28/12/2026), sin Cloudflare y sin red.
//     node bot/panel_extras_prueba.mjs
import { DatabaseSync } from 'node:sqlite';
import * as PX from './panel_extras.js';
import { socioPuede } from './avisos.js';
import { fichaMsg } from './postulaciones.js';

let fallas = 0, bien = 0;
const ok = (c, t, x) => { if (c) bien += 1; else { fallas += 1; console.log('  🔴 ' + t + (x !== undefined ? '\n     ' + JSON.stringify(x) : '')); } };
const db = new DatabaseSync(':memory:');
const sql = { exec: (q, ...a) => { const s = db.prepare(q); const f = /^\s*select/i.test(q) ? s.all(...a) : (s.run(...a), []); return { toArray: () => f }; } };
db.exec('CREATE TABLE estados (id TEXT PRIMARY KEY, sv TEXT, tipo TEXT, nueva INTEGER, mas INTEGER, texto TEXT, pub INTEGER, evento TEXT, t INTEGER)');
const ROL = { 11111: 'admin', 22222: 'moderador', 33333: 'asistente' }, T = Date.UTC(2026, 11, 28, 20);
const o = { sql, cuentaCambio: () => true, guildDe: () => '900000', socioAnotar: () => 0, nombreEquipo: () => 'X', sociosDe: (q) => ({ lista: ROL[q] ? [{ sv: 'FFA', rol: ROL[q] }] : [] }),
  anunciosVistos: () => [{ id: '777', sv: 'FFA', n: 'Noche' }, { id: '888', sv: 'SR', n: 'Otro' }],
  ponerEstado: (id, sv, e, tx, pub, ev, t) => sql.exec('INSERT OR REPLACE INTO estados VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', id, sv, e.tipo, e.nueva, e.mas, tx, pub, ev.id, t) };
PX.tablas(sql);
const ac = (quien, x) => PX.accion(o, Object.assign({ quien, sv: 'FFA' }, x), socioPuede, T);
ok(ac('99999', {}).error === 'no' && ac('11111', { sv: 'SR' }).error === 'no', 'sólo quien lleva el servidor');
ok(ac('11111', {}).abre === true, 'de fábrica, abiertas');
ok(ac('22222', { abre: false }).error === 'no_rol' && ac('11111', { abre: false }).abre === false, 'las cierra el dueño o un admin');
ok(ac('11111', { preg: ' Dinos  2 ideas ' }).preg === 'Dinos 2 ideas' && ac('11111', {}).abre === false, 'la pregunta no toca lo demás');
ok(ac('11111', { preg: 'mira https://x.co' }).error === 'pregunta' && ac('11111', { preg: 'x'.repeat(91) }).error === 'pregunta', 'sin enlaces y corta');
ok(PX.deServidores(o).s['900000'].preg === 'Dinos 2 ideas', 'Postulaciones lo lee por servidor');
ok(ac('33333', { evento: '777', que: 'a' }).error === 'no_rol' && ac('22222', { evento: '888', que: 'a' }).error === 'no_existe', 'ni el asistente ni el evento de otro');
ok(ac('22222', { evento: '777', que: 'a' }).cambios['777'] === 'a', 'se atrasa');
ok(!ac('22222', { evento: '777', que: 'x' }).cambios['777'], 'y se deshace');
ok(ac('22222', { evento: '777', que: 'c' }).cambios['777'] === 'c' && ac('22222', { evento: '777', que: 'x' }).cambios['777'] === 'c' && ac('22222', { evento: '777', que: 'a' }).error === 'cancelado', 'lo cancelado queda');
const F = JSON.stringify(fichaMsg({ id: 1, quien: '1', puesto: 'org', r: { exp: 'a', disp: 'b', porq: 'c', extra: 'd', sv: { 900000: ['¿Ideas?', 'Dos'], 5: ['Ajena', 'No'] } } }, { g: '900000' }));
ok(/¿Ideas\?/.test(F) && !/Ajena/.test(F), 'cada servidor ve sólo su pregunta');
console.log(fallas ? '🔴 ' + fallas + ' fallas' : '✅ panel: ' + bien + ' comprobaciones');
process.exit(fallas ? 1 : 0);
