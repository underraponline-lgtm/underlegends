// 🧪 «Crews para ti» y «Ligas para ti»: ¿recomiendan por todos tus servidores y con su porqué? (web/src/parati.js)
//     node herramientas/probar_parati.mjs
import assert from 'node:assert/strict';
import { comparten, ligasPara, razonesCrew, razonesLiga, svsDe } from '../web/src/parati.js';

const AHORA = Date.parse('2026-12-26T20:00:00Z');
const e = { 1: ['A', 'FFA', '2026-12-20T01:00:00Z'], 2: ['B', 'WOF', '2026-12-21T01:00:00Z'], 3: ['C', 'FFA', '2026-12-22T01:00:00Z'], 4: ['D', 'SR', '2026-10-01T01:00:00Z'] };
const p = { yo: { ev: [[1], [2], [3], [4]] }, ana: { ev: [[1], [2]] }, beto: { ev: [[3]] }, viejo: { ev: [[4]] }, nada: {} };
const P = { p, e };
const id = (s) => s;

assert.deepEqual([...svsDe(P, 'yo', AHORA)], [['FFA', 2], ['WOF', 1]], 'el servidor de octubre no cuenta');
assert.deepEqual([...svsDe(P, 'viejo', AHORA)], [['SR', 1]], 'sin nada reciente, la temporada');
assert.equal(svsDe(null, 'yo', AHORA).size, 0, 'sin perfiles no se inventa');
assert.equal(svsDe(P, 'nadie', AHORA).size, 0);

const c = comparten(P, ['yo', 'ana', 'beto', 'viejo', 'nada'], 'yo', svsDe(P, 'yo', AHORA), AHORA);
assert.deepEqual(c, { gente: 2, donde: [['FFA', 2], ['WOF', 1]] }, 'ana coincide en dos servidores y cuenta una vez; yo no me cuento');
assert.deepEqual(comparten(P, ['ana'], undefined, null, AHORA), { gente: 0, donde: [] }, 'sin cuenta');

const x = { invitado: false, conozco: [], donde: c.donde, deMiSv: 0, deMiPais: 1 };
assert.deepEqual(razonesCrew(x, id), ['2 compiten en FFA, como tú', '1 es de tu país']);
assert.deepEqual(razonesCrew({ ...x, invitado: true, conozco: ['ana'] }, id), ['Te invitaron', '1 que sigues está adentro'], 'dos razones como máximo');
assert.deepEqual(razonesCrew({ ...x, donde: [], deMiPais: 0 }, id), [], 'sin razón no hay pieza');

const cc = { ana: 'cl', beto: 'pe', viejo: 'pe', q: 'pe', r: 'pe' };
const L = (i, sv, estado, ks) => ({ L: { id: i, sv }, estado, ks });
const pide = (ls, yo = { k: 'yo', cc: 'cl' }) => ligasPara({ ls, yo, P, sigo: new Set(['ana']), rivales: new Set(['beto']), cc: (k) => cc[k] || '', ahora: AHORA });
const r = pide([L('fin', 'FFA', 'fin', []), L('quieta', 'FFA', 'quieta', []), L('otro', 'SR', 'juego', []), L('mia', 'FFA', 'juego', ['yo']),
  L('peru', 'FFA', 'juego', ['beto', 'viejo', 'q', 'r']), L('wof', 'WOF', 'juego', ['beto']), L('buena', 'FFA', 'decide', ['ana', 'beto'])]);
assert.deepEqual(r.map((y) => y.L.id), ['buena', 'wof'], 'ni las que terminaron, ni donde no compito, ni la mía, ni la de otra región');
assert.deepEqual(razonesLiga(r[0], id), ['Compites en FFA', '1 que sigues está aquí']);
assert.deepEqual(razonesLiga(r[1], id), ['Compites en WOF', 'ya te cruzaste con 1']);
assert.equal(pide([L('peru', 'FFA', 'juego', ['q', 'r', 'viejo', 'beto'])], { k: 'yo', cc: '' }).length, 1, 'sin tu país no se descarta por región');
assert.deepEqual(pide([L('a', 'FFA', 'juego', ['ana', 'beto']), L('b', 'FFA', 'juego', ['ana']), L('c', 'WOF', 'juego', [])]).map((y) => y.L.id), ['a', 'c', 'b'], 'una de cada servidor antes de repetir');
console.log('ok · parati: 14 casos');
