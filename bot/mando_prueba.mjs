// 🎛️ La prueba de bot/mando.js (28/12/2026): callar todo, el resumen con IA, grabar ahora, la copia y los ajustes. Sin red.
//     node bot/mando_prueba.mjs
import * as M from './mando.js';

let fallas = 0, bien = 0;
const ok = (c, t, x) => { if (c) bien += 1; else { fallas += 1; console.log('  🔴 ' + t + (x !== undefined ? '\n     ' + JSON.stringify(x) : '')); } };
const D = 'https://discord.com/api/v10', LOGS = '111111111111111111';

// ── 🤐 callar
ok(M.escribe(D + '/channels/5/messages', 'POST', LOGS, new Set()) && M.escribe(D + '/channels/5/threads', 'POST', LOGS, new Set()), 'un mensaje y un hilo nuevos se atajan');
ok(!M.escribe(D + '/channels/5/messages', 'GET', LOGS, new Set()) && !M.escribe(D + '/channels/5/messages/9', 'PATCH', LOGS, new Set()), 'leer y editar siguen');
ok(!M.escribe(D + '/channels/' + LOGS + '/messages', 'POST', LOGS, new Set()) && !M.escribe(D + '/channels/7/messages', 'POST', LOGS, new Set(['7'])), 'los Logs y los privados pasan');
ok(!M.escribe(D + '/webhooks/1/x', 'POST', LOGS, new Set()) && !M.escribe(D + '/interactions/1/x/callback', 'POST', LOGS, new Set()), 'lo que alguien le pide con un comando sigue');
const van = [], f = M.atajar(async (u) => { van.push(String(u)); return new Response('{"id":"77"}'); });
M.ponerCallado(true);
ok((await f(D + '/channels/5/messages', { method: 'POST' })).status === 503 && !van.length, 'callado, no sale a internet');
await f(D + '/users/@me/channels', { method: 'POST' });
ok((await f(D + '/channels/77/messages', { method: 'POST' })).status === 200, 'el privado que se acaba de abrir pasa');
M.ponerCallado(false);
ok((await f(D + '/channels/5/messages', { method: 'POST' })).status === 200, 'sin callar, sale');

// ── ajustes
ok(M.ajusteValido(M.CALLADO, true) === true && M.ajusteValido(M.CALLADO, 'si') === undefined && M.ajusteValido(M.SUELDO, null) === null, 'los interruptores');
ok(JSON.stringify(M.ajusteValido(M.NO_GRABA, ['FFA', 'DRA', 'FFA'])) === '["DRA","FFA"]' && M.ajusteValido(M.NO_GRABA, []) === null && M.ajusteValido(M.NO_GRABA, ['x y']) === undefined, 'los servidores que no se graban');

// ── 🧠 el resumen
const t = Date.parse('2026-12-29T02:05:00Z');   // 28/12, 9:05 PM ET
const S = { semanas: [{ dias: [['2026-12-20', 1, 9, ['A', 'B', 'C'], 0, 0, 5]] }, { dias: [['2026-12-27', 2, 20, ['A', 'B', 'D', 'E'], 0, 0, 14], ['2026-12-28', 1, 11, ['A', 'F'], 0, 0, 7]] }] };
const h = M.hechos(S, { vivos: 1, visitas: 40, bot: 12, solas: 3 }, t);
ok(h.hoy[0] === '2 raperos compitieron en 1 evento' && h.hoy.includes('7 batallas') && h.hoy.includes('1 compitió por primera vez') && h.nom === 'domingo', 'los números de hoy', h);
ok(h.ayer.some((x) => /semana anterior compitieron 3/.test(x)) && h.ayer.includes('2 compitieron por primera vez'), 'y los de ayer', h.ayer);
ok(!/\b[A-F]\b/.test(M.mensajes(h)[1].content.replace('HOY', '').replace('AYER', '')), 'ni un nombre de rapero va a la IA');
const J = (a, b) => JSON.stringify({ hoy: { t: 'Un día tranquilo con cara nueva', p: a }, ayer: { t: 'El domingo creció la gente', p: b } });
const L = M.leer('```json\n' + J('Compitieron 2 raperos y hubo 7 batallas.', 'Fueron 4 raperos contra 3 de la semana anterior.') + '\n```', h);
ok(L && L.hoy && L.ayer, 'lo que contesta bien se usa', L);
const X = M.leer(J('Compitieron 99 raperos, un récord.', 'Fueron 4 raperos contra 3 de la semana anterior.'), h);
ok(X && !X.hoy && X.ayer, 'un número que no estaba en los datos lo tira');
ok(M.leer('no sé', h) === null && M.leer(J('Los jugadores fueron 2 hoy en total.', 'corto'), h) === null, 'y lo que no sirve');
ok(M.turno(t) === '2026-12-28-21' && M.turno(Date.parse('2026-12-28T13:30:00Z')) === '', 'antes de las 9 AM no toca');

// ── el objeto de mentira: grabar, copia y el resumen entero
const g = {}, aj = {}, marcas = ['m1', 'm2'];
const o = { leer: (k) => g[k], guardar: (k, v) => { g[k] = v; }, ajustes: () => aj, panelDueno: () => ({ dias: [{ visitas: 40, bot: 12 }], decidir: { solas: [1, 2, 3] } }),
  sql: { exec: () => ({ toArray: () => [{ sv: 'FFA' }] }) }, state: { storage: { getCurrentBookmark: async () => marcas.shift() } }, env: {} };
ok(M.grabar(o, { op: 'grabar', sv: 'ffa', por: '1' }, t).grabar.pedido.sv === 'FFA' && M.grabar(o, { op: 'grabar', sv: '../x' }, t).error === 'sv', 'grabar ahora');
aj[M.NO_GRABA] = ['DRA'];
ok(JSON.stringify(M.ajusteValido(M.REDES_NO, ['kick', 'kick'])) === '["kick"]' && M.ajusteValido(M.REDES_NO, ['x']) === undefined && M.ajusteValido(M.REDES_NO, []) === null, 'las redes del directo');
const G = M.paraGrabador(o, { xs: [['FFA', t], ['malo malo', 1]] }, t);
ok(G.ya.sv === 'FFA' && G.no[0] === 'DRA' && G.callado === false && M.estadoGrabar(o, t).grabando.length === 1, 'lo que lee el grabador', G);
ok(M.paraGrabador(o, {}, t + M.GRABAR_VALE + 1).ya === null, 'el pedido vence solo');
ok((await M.copiar(o, t)).copias.length === 1 && (await M.copiar(o, t + 20000, true)).copias.length === 1 && (await M.copiar(o, t + 90000, true)).copias.length === 2, 'la copia, sin repetirla en el mismo minuto');
const red = globalThis.fetch;
globalThis.fetch = async () => new Response(JSON.stringify(S));
ok((await M.resumir(o, t)).error === 'no_pudo' && g.resumen_ia.error && g.resumen_ia.turno === '2026-12-28-21', 'sin IA queda el error, y ese turno no se repite cada minuto');
o.env.AI = { run: async () => ({ response: J('Compitieron 2 raperos y hubo 7 batallas.', 'Fueron 4 raperos contra 3 de la semana anterior.') }) };
ok((await M.resumir(o, t + 1000, true)).error === 'espera' && (await M.resumir(o, t + 200000, true)).ok && !g.resumen_ia.error, 'a pedido, con su espera');
globalThis.fetch = red;
const P = M.panel(o, t + 200000);
ok(P.resumen.hoy.t && P.copia && !JSON.stringify(P).includes('m1'), 'el panel no muestra la marca de la copia');

// 📏 la clase de un pedido rechazado se guarda en un estado que se ve desde afuera: ni ids ni claves
ok(M.clasePedido(D + '/channels/123/messages?limit=10') === 'discord channels/#/messages' && M.clasePedido('https://fcm.googleapis.com/fcm/send/clave') === 'fcm.googleapis.com', 'dice qué clase de pedido fue');
ok(['/webhooks/9/clave', '/interactions/9/clave/callback', '/webhooks/9/AbC_d-' + 'x'.repeat(60) + '/messages/@original'].every((x) => !/clave|AbC|9/.test(M.clasePedido(D + x))), 'y no deja ver ninguna clave');

console.log(fallas ? '🔴 ' + fallas + ' fallas' : '🎛️ mando: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
