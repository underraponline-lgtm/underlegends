// 🐉 La prueba de los drops salvajes (bot/drops_chat.js, 15/12/2026): los topes, el primero se lo lleva (y dos toques a la
// vez no dan dos), el drop cae en su cuenta, el mensaje cambia y lo que nadie toca se va. Con node:sqlite y Discord falso.
import * as DCH from './drops_chat.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 400) : '')); }
};
ok(!V.medir(DCH.aparecidoMsg(7)).problemas.length && JSON.stringify(DCH.aparecidoMsg(7)).includes('dc:7')
  && JSON.stringify(DCH.aparecidoMsg(7).allowed_mentions) === '{"parse":[]}', 'el drop: entra en Discord, con «Reclamar», y nadie suena');
ok(!V.medir(DCH.cerradoMsg('700000000000000001')).problemas.length && JSON.stringify(DCH.cerradoMsg('700000000000000001')).includes('drops=1'),
  'el cerrado: dice quién se lo llevó y lleva a la página');
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } const r = st.run(...p); return { toArray: () => [], rowsWritten: r.changes }; } };
  const dados = [];
  const o = { sql, env: { DISCORD_TOKEN: 'x' }, dropDar: (q, origen) => { dados.push([q, origen]); return true; } };
  const pedidos = [];
  globalThis.fetch = async (u, op = {}) => { pedidos.push([op.method, String(u)]); return new Response(JSON.stringify({ id: '790000000000000001' })); };
  const G = '710000000000000001', C = '710000000000000002', T = Date.UTC(2026, 11, 20, 2);
  const a = await DCH.aparecer(o, { g: G, c: C, sv: 'FFA' }, T);
  ok(a.ok && a.id && pedidos.some((p) => p[0] === 'POST' && p[1].endsWith('/channels/' + C + '/messages')), 'el chat se prendió: aparece el drop');
  ok((await DCH.aparecer(o, { g: G, c: C }, T + 60000)).no === 'hace poco', 'y otro en el mismo servidor tiene que esperar ' + DCH.ENTRE_H + ' horas');
  const [A, B] = ['700000000000000001', '700000000000000002'];
  const [r1, r2] = await Promise.all([DCH.reclamar(o, { id: a.id, quien: A }, T + 5000), DCH.reclamar(o, { id: a.id, quien: B }, T + 5001)]);
  ok(r1.ok && !r2.ok && /tarde/.test(r2.texto) && dados.length === 1 && dados[0][0] === A && dados[0][1] === 'chat:' + a.id,
    'el primero se lo lleva (a su cuenta) y el segundo llega tarde', JSON.stringify([r1, r2, dados]));
  ok(pedidos.some((p) => p[0] === 'PATCH'), 'y el mensaje cambia a «se llevó el drop»');
  ok(/Ya es tuyo/.test((await DCH.reclamar(o, { id: a.id, quien: A }, T + 9000)).texto), 'tocarlo otra vez no da otro');
  const b = await DCH.aparecer(o, { g: '710000000000000009', c: C }, T + 10000);
  ok((await DCH.vuelta(o, T + 10000 + (DCH.VENCE_MIN + 1) * 60000)) === 1
    && /tarde|Ese drop/.test((await DCH.reclamar(o, { id: b.id, quien: B }, T + 10000 + (DCH.VENCE_MIN + 2) * 60000)).texto),
  'el que nadie toca en ' + DCH.VENCE_MIN + ' minutos se va');
  for (let k = 0; k < DCH.POR_DIA; k++) sql.exec('INSERT INTO drop_chat (g, c, t) VALUES (?, ?, ?)', '710000000000000005', C, T - 10 * 3600000 - k);
  ok((await DCH.aparecer(o, { g: '710000000000000005', c: C }, T)).no === 'tope del servidor', 'como mucho ' + DCH.POR_DIA + ' por servidor por día');
}
// 🔥 cuándo se prende (grabador/drops_chat.js, 25/12/2026): 15 mensajes de 4 personas, y todos los chats que empatan
let G2 = null;
try { G2 = await import('../grabador/drops_chat.js'); } catch (e) { G2 = null; }
if (G2 && G2.chatsGenerales) {
  const ch = (id, name, extra) => Object.assign({ id, name, type: 0 }, extra);
  ok(G2.chatsGenerales([ch('1', '💬・general'), ch('2', 'general-2'), ch('3', 'chat'), ch('4', 'general-bots'), ch('9', 'STAFF', { type: 4 }), ch('5', 'general', { parentId: '9' })]).join() === '1,2',
    'todos los «general» cuentan; los de staff, bots y los peores, no');
  const ev = (n, p) => Array.from({ length: n }, (_, i) => ({ q: i % p, t: 1000 }));
  ok(G2.prendido(ev(15, 4), 2000) && !G2.prendido(ev(14, 4), 2000) && !G2.prendido(ev(30, 3), 2000), 'se prende con 15 mensajes de 4 personas');
}
console.log(fallas ? `\n  🔴 drops del chat: ${fallas} mal, ${bien} bien\n` : `\n  ✅ drops del chat: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
