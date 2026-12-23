// 🛡️ EL SELF-CHECK DEL GUARDIÁN (guardia.js), sin red y con un Discord de mentira:
//     node grabador/guardia_prueba.js
import * as G from './guardia.js';

let bien = 0, mal = 0;
const ok = (c, que) => { if (c) bien++; else { mal++; console.log('🔴', que); } };
const [MM, WV, NE, BE] = [...G.CASA.keys()], casa = (q) => G.CASA.get(q);
const JK = '411916947773587456', JK1 = '412347257233604609', KA = '424137718961012737';
const UNO = '1516309931358290013', ARENA = '1501083045346807978', LIBRE = '777';
ok(G.CASA.size === 4 && new Set(G.CASA.values()).size === 4 && G.MUSICA.size === 15, 'cuatro bots con casa, quince de música');
ok(!G.MUSICA.has('1550026808404217926') && !G.MUSICA.has('272937604339466240') && !G.MUSICA.has('486698344429781028'), 'ULAYA, Craig y Giarc quedan afuera');

let T = 1766450000000;
const id = (t) => String((BigInt(t) - 1420070400000n) << 22n);
function mundo() {
  const vs = new Map(), hechos = [], cola = [];
  const g = { id: '841017460341604382', voiceStates: { cache: vs }, channels: { cache: new Map([...G.CASA.values(), UNO, LIBRE].map((c) => [c, { id: c, parentId: G.CYPHERS }])) } };
  g.channels.cache.set(ARENA, { id: ARENA, parentId: 'salon' });
  let oir = null; const w = { g, hechos, registro: [], falla: false, lecturas: 0 };
  const client = { guilds: { cache: new Map([[g.id, g]]) }, on: (e, f) => { oir = f; },
    rest: { get: async () => { w.lecturas++; if (w.falla) throw new Error('500'); return { users: [{ id: 'ULAYA', bot: true }, { id: 'dlx' }], audit_log_entries: w.registro }; } } };
  w.va = (q, canal, bot = G.MUSICA.has(q)) => {
    const antes = { id: q, guild: g, channelId: (vs.get(q) || {}).channelId || null };
    if (canal) vs.set(q, { id: q, channelId: canal, member: { user: { bot } }, setChannel: async (c, por) => { hechos.push([q, c]); w.por = por; w.va(q, c, bot); } }); else vs.delete(q);
    oir(antes, { id: q, guild: g, channelId: canal });
  };
  w.staff = (q, canal, o = {}) => { w.registro.unshift({ id: id(T), user_id: o.quien || 'dlx', options: Object.assign({ channel_id: canal, count: String(o.n || 1) }, o.n > 1 ? {} : { member_id: q }) }); w.va(q, canal); };
  w.corre = async (n = 6) => { for (let i = 0; i < n && cola.length; i++) { T += G.ESPERA_MS; cola.splice(0).forEach((f) => f()); for (let k = 0; k < 20; k++) await null; await new Promise((r) => setImmediate(r)); } };
  new G.Guardia({ client, ahora: () => T, esperar: (f) => cola.push(f) }).arrancar('x');
  for (const [q, c] of G.CASA) w.va(q, c);
  return w;
}
const es = (w, ...e) => JSON.stringify(w.hechos) === JSON.stringify(e);
let w;

w = mundo(); await w.corre(); ok(es(w) && w.lecturas === 0, 'cada uno en su sala: nada, y ni se lee el registro');
w = mundo(); await w.corre(); w.va('ana', UNO, false); w.va(MM, UNO); await w.corre(); ok(es(w, [MM, casa(MM)]), 'lo llamaron con un comando: vuelve ' + JSON.stringify(w.hechos));
w = mundo(); await w.corre(); w.va('ana', UNO, false); w.staff(MM, UNO); await w.corre(); ok(es(w), 'lo movió el staff y hay gente: se queda');
w.va('beto', casa(MM), false); await w.corre(); ok(es(w), 'y que entre gente a otra sala no lo cambia');
w.va('ana', null); await w.corre(); ok(es(w, [MM, casa(MM)]), 'cuando esa sala queda vacía, vuelve');
w = mundo(); await w.corre(); w.va('ana', UNO, false); w.staff(MM, UNO, { n: 3 }); await w.corre(); ok(es(w), 'movieron a varios juntos (Discord no dice a quién): se respeta');
w = mundo(); await w.corre(); w.va('ana', UNO, false); w.staff(MM, UNO, { quien: 'ULAYA' }); await w.corre(); ok(es(w, [MM, casa(MM)]), 'si lo movió otro bot, vuelve');
w = mundo(); await w.corre(); w.va('ana', UNO, false); w.registro.unshift({ id: id(T), user_id: 'dlx', options: { channel_id: UNO, count: '1', member_id: 'ana' } }); w.va(MM, UNO); await w.corre(); ok(es(w, [MM, casa(MM)]), 'movieron a otra persona a esa sala: no cuenta por el bot');
w = mundo(); await w.corre(); w.falla = true; w.va('ana', UNO, false); w.va(MM, UNO); await w.corre(); ok(es(w), 'si el registro no contesta, no se toca nada');
w = mundo(); await w.corre(); w.va(MM, null); await w.corre(); ok(es(w), 'se desconectó: no hay nada que mover');

w = mundo(); await w.corre(); w.va('ana', LIBRE, false); w.va(JK, LIBRE); await w.corre(); ok(es(w), 'uno solo en la sala libre: bien');
w.va(KA, LIBRE); await w.corre(); ok(es(w, [JK, null]) && /otro|Ya hay/.test(w.por), 'llega el respaldo: sale el que estaba ' + JSON.stringify(w.hechos));
w.va(JK, UNO); await w.corre(); ok(w.hechos.length === 1, 'y el primero puede ir a otra sala');
w = mundo(); await w.corre(); w.va(JK, casa(BE)); await w.corre(); ok(es(w, [JK, null]), 'otro bot en la sala de mix: sale la visita');
w = mundo(); await w.corre(); w.va(BE, null); w.va(JK, casa(BE)); await w.corre(); ok(es(w), 'la sala sin su bot: la visita se queda');
w.va(BE, casa(BE)); await w.corre(); ok(es(w, [JK, null]), 'y cuando el suyo vuelve, sale la visita aunque haya llegado antes');
w = mundo(); await w.corre(); w.va(JK, LIBRE); await w.corre(); w.staff(KA, LIBRE); await w.corre(); ok(es(w, [JK, null]), 'el staff puso el segundo: se queda el del staff ' + JSON.stringify(w.hechos));
w = mundo(); await w.corre(); w.va(KA, LIBRE); await w.corre(); w.va(KA, null); w.staff(KA, LIBRE); w.va(JK, LIBRE); await w.corre(); ok(es(w, [JK, null]), 'el staff puso el primero: el que llega después no lo saca ' + JSON.stringify(w.hechos));
w = mundo(); await w.corre(); w.va(JK, ARENA); w.va(KA, ARENA); await w.corre(); ok(es(w), 'en la arena de los eventos no se mete');
w = mundo(); await w.corre(); w.va(JK, UNO); w.va(JK1, LIBRE); await w.corre(); ok(es(w), 'dos copias de Jockie en dos salas: bien');
w = mundo(); await w.corre(); w.va(WV, casa(MM)); await w.corre(); ok(es(w, [WV, casa(WV)]), 'un bot fijo en la sala de otro: a su casa, no afuera');
w = mundo(); await w.corre(); w.va('ana', LIBRE, false); w.va(JK, casa(NE)); w.va(NE, LIBRE); await w.corre(); ok(es(w, [NE, casa(NE)], [JK, null]), 'el dueño vuelve y la visita sale ' + JSON.stringify(w.hechos));

w = mundo(); await w.corre(); for (let i = 0; i < 6; i++) { w.va('ana', UNO, false); w.va(MM, UNO); await w.corre(); } ok(w.hechos.length === G.TOPE, 'insiste seis veces: como mucho ' + G.TOPE + ', y fueron ' + w.hechos.length);
T += 11 * 60000; w.va('ana', null); w.va('ana', UNO, false); await w.corre(); w.va('ana', null); await w.corre(); ok(w.hechos.length === G.TOPE + 1, 'pasados los minutos, vuelve a contar');

console.log(mal ? `  🔴 guardia: ${mal} mal, ${bien} bien` : `  ✅ guardia: ${bien} bien`);
process.exit(mal ? 1 : 0);
