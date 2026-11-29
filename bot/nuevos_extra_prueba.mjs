// 🐣 La prueba de lo que se sumó al Evento de Nuevos el 29/11/2026 (bot/nuevos.js): la rueda de los que conducen (quién
// entra, a quién le toca, la mención afuera del recuadro) y el «¿cómo te fue?» (una vez por llave, sólo quien jugó, el
// aviso a los recibidores con «mal»), con una base de verdad (node:sqlite) y un Discord de mentira.
import * as NU from './nuevos.js';
import * as V from './vista.js';
import * as BV from './buzon_vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 500) : '')); }
};
const entra = (m) => { const r = V.medir(m); return r.problemas.length ? r.problemas.join(', ') : ''; };
const A = '600000000000000501', B = '600000000000000502', C = '600000000000000503';
const HOST = '1504250934195388526';

ok(NU.accionValida('fb-512-3') && NU.accionValida('host') && NU.accionValida('conduzco-comp') && !NU.accionValida('fb-512-9') && !NU.accionValida('fb-x-1'),
  'los botones nuevos son acciones válidas (y uno raro no)');
const lista = [{ quien: B, nombre: 'Nube' }, { quien: C, nombre: 'Zurdo' }];
let m = NU.staffMsg(lista, 8, 'comp', 'nuevos', { quien: A, nombre: 'Host Uno' });
ok(!entra(m) && m.components[0].type === 10 && m.components[0].content.includes('<@' + A + '>') && m.allowed_mentions.users.join() === A
  && JSON.stringify(m).includes('evn:conduzco-comp') && JSON.stringify(m).includes('evn:host'),
'el aviso al staff con host: su mención AFUERA (sólo le suena a él), «Lo conduzco yo» y «Quiero conducir»', entra(m));
m = NU.staffMsg(lista, 8, 'comp', 'nuevos', null);
ok(JSON.stringify(m.allowed_mentions) === '{"parse":[]}' && V.textoV2(m).includes('Quiero conducir'), 'sin nadie en la rueda: lo dice, sin sonar a nadie');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } st.run(...p); return { toArray: () => [] }; } };
  db.exec('CREATE TABLE bandeja (quien TEXT, clave TEXT, visto INTEGER)');
  const est = new Map([['nuevos_panel', { canal: '700000000000000001', staff: '700000000000000002' }]]);
  const bandeja = [];
  const o = { sql, env: { DISCORD_TOKEN: 'x' }, leer: (k) => est.get(k) || null, guardar: (k, v) => est.set(k, v), aBandeja: (...a) => bandeja.push(a) };
  NU.nuevosTablas(sql);
  const posts = [];
  globalThis.fetch = async (url, op = {}) => { posts.push({ u: String(url), cuerpo: op.body ? JSON.parse(op.body) : null }); return new Response('{"id":"1"}'); };
  const T0 = Date.UTC(2026, 10, 30, 18);

  // la rueda
  ok(NU.host(o, { quien: A, nombre: 'Uno', roles: [] }, T0).estado === 'sin_rol', 'sin Host, Recibidor, Organizador ni Staff: no entra a la rueda');
  ok(NU.host(o, { quien: A, nombre: 'Uno', roles: [HOST] }, T0).estado === 'host_dentro' && NU.host(o, { quien: B, nombre: 'Dos', roles: [HOST] }, T0 + 1).n === 2,
    'con el rol: entran a la rueda');
  const h1 = NU.siguienteHost(o, T0 + 10), h2 = NU.siguienteHost(o, T0 + 20), h3 = NU.siguienteHost(o, T0 + 30);
  ok(h1.quien === A && h2.quien === B && h3.quien === A, 'rota: le toca al que hace más que no conduce');
  ok(NU.host(o, { quien: B, nombre: 'Dos', roles: [HOST], accion: 'conduzco-comp' }, T0 + 40).estado === 'conduce' && NU.siguienteHost(o, T0 + 50).quien === A,
    '«Lo conduzco yo» cuenta como su turno');
  ok(NU.host(o, { quien: A, nombre: 'Uno', roles: [HOST] }, T0 + 60).estado === 'host_fuera', 'tocarlo otra vez: sale de la rueda');

  // ¿cómo te fue?
  ok(NU.pedirOpinion(o, [{ q: C, ll: '512' }, { q: C, ll: '512' }, { q: 'x', ll: '1' }], T0) === 1 && bandeja.length === 1 && bandeja[0][1] === 'nuevo-fb:512' && bandeja[0][2] === 'nuevofb',
    'quien jugó: UNA pregunta a su campana por llave (repetida o rara, no)');
  ok(NU.pedirOpinion(o, [{ q: C, ll: '512' }], T0 + 1000) === 0 && bandeja.length === 1, 'la vuelta siguiente del ciclo no la repite');
  const acc = BV.accionDe({ tipo: 'nuevofb', clave: 'nuevo-fb:512', titulo: '🐣 ¿Cómo te fue?' });
  ok(Array.isArray(acc) && acc.map((b) => b.custom_id).join() === 'evn:fb-512-3,evn:fb-512-2,evn:fb-512-1', 'en su hilo 📬: Bien · Más o menos · Mal');
  ok((await NU.opinion(o, { quien: A, ll: '512', n: 3 }, T0)).estado === 'no_jugo', 'quien no jugó esa llave no opina');
  let r = await NU.opinion(o, { quien: C, ll: '512', n: 1 }, T0);
  ok(r.estado === 'fb' && posts.some((x) => x.u.includes('/channels/700000000000000002/messages') && JSON.stringify(x.cuerpo).includes('Le fue mal'))
    && JSON.stringify(posts.slice(-1)[0].cuerpo.allowed_mentions) === '{"parse":[]}', '«mal»: a los recibidores, para que le escriban (sin que suene)');
  const n0 = posts.length;
  r = await NU.opinion(o, { quien: C, ll: '512', n: 1 }, T0 + 5);
  ok(posts.length === n0, 'cambiar de opinión no vuelve a avisar');
  ok(NU.opinionTxt({ estado: 'fb', n: 3, canal: '700000000000000001' }).includes('<#' + NU.CANAL_EVENTOS_HOY + '>') && NU.opinionTxt({ estado: 'fb', n: 1, canal: '7' }).includes('recibidor'),
    'lo que contesta: los próximos (con los canales), y con «mal» que le van a escribir');
  NU.olvidar(o, C);
  ok(!sql.exec('SELECT 1 FROM nuevos_fb WHERE quien = ?', C).toArray().length, '«olvidarme» se lleva su opinión');
}

console.log(fallas ? `\n  🔴 nuevos (extra): ${fallas} mal, ${bien} bien\n` : `\n  ✅ nuevos (extra): ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
