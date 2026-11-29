// ✍️ La prueba de la tabla de la pluma y las impoescritas (bot/escritas.js, 29/11/2026): los puntos de la dinámica, la cola
// y el par (el que espera hace más, contra el de nivel más parecido), una escrita entera (turnos, el que no llega, la votación,
// el ganador, los puntos, el drop y la XP), el aviso a los interesados y los botones del Worker, con node:sqlite.
import * as ESC from './escritas.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 500) : '')); }
};
const entra = (m) => { const r = V.medir(m); return r.problemas.length ? r.problemas.join(', ') : ''; };
const A = '600000000000000701', B = '600000000000000702', C = '600000000000000703', X = '600000000000000704', Y = '600000000000000705';

// puras
const pd = ESC.puntosDinamica([{ autor: A, n: 9 }, { autor: B, n: 4 }, { autor: C, n: 1 }, { autor: X, n: 0 }]);
ok(pd.map((x) => x.pts).join() === '5,3,2,1' && pd[0].oro && !pd[1].oro, 'la dinámica: 🥇 5 · 🥈 3 · 🥉 2 y 1 por participar');
ok(ESC.puntosDinamica([{ autor: A, n: 0 }])[0].pts === 1, 'sin 🔥, todos suman lo de participar');
const par = ESC.elegirPar([{ quien: A, elo: 800, t: 5 }, { quien: B, elo: 200, t: 1 }, { quien: C, elo: 300, t: 9 }]);
ok(par[0].quien === B && par[1].quien === C, 'el par: el que espera hace más, contra el de nivel más parecido');
ok(ESC.elegirPar([{ quien: A, t: 1 }]) === null, 'uno solo: no hay par');
const tm = ESC.tablaMsg([{ quien: A, pts: 12, oros: 2 }, { quien: B, pts: 5, oros: 0 }], 3);
ok(!entra(tm) && JSON.stringify(tm.allowed_mentions) === '{"parse":[]}' && JSON.stringify(tm).includes('ecr:busco') && V.textoV2(tm).includes('**3** esperando'),
  'la tabla: puntos, la cola y «Busco escrita», sin sonar a nadie', entra(tm));
const E0 = { id: 1, a: A, b: B, na: 'Nube', nb: 'Zurdo', hilo: '880000000000000001' };
const t0 = ESC.turnoMsg(E0, 0), t1 = ESC.turnoMsg(E0, 1);
ok(t0.components[0].content === '<@' + A + '>' && t0.allowed_mentions.users.join() === A && t1.allowed_mentions.users.join() === B && !entra(t0),
  'los turnos alternan, y la mención va AFUERA (le suena sólo a quien le toca)');
ok(!V.textoV2(ESC.versoMsg(E0, 0, '@everyone <@1234567890123456789> barra uno\nbarra dos')).includes('@everyone') && V.textoV2(ESC.versoMsg(E0, 0, 'hola\nchau')).includes('> hola'),
  'el verso: sin @everyone ni menciones, cada barra citada');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } st.run(...p); return { toArray: () => [] }; } };
  const est = new Map();
  const drops = [], xp = [], bandeja = [];
  const o = { sql, env: { DISCORD_TOKEN: 'x' }, leer: (k) => (est.has(k) ? JSON.parse(JSON.stringify(est.get(k))) : null), guardar: (k, v) => est.set(k, JSON.parse(JSON.stringify(v))),
    paseDatos: () => ({ cfg: { temp: 't1' } }), dropDar: (q, or) => drops.push([q, or]), paseActividad: (q, t) => xp.push([q, t]), aBandeja: (...a) => bandeja.push(a) };
  ESC.tablas(sql);
  const dc = [];
  let nId = 0;
  globalThis.fetch = async (url, op = {}) => {
    const u = String(url).replace('https://discord.com/api/v10', ''), metodo = op.method || 'GET';
    dc.push({ u, metodo, cuerpo: op.body ? JSON.parse(op.body) : null });
    if (metodo === 'POST') return new Response(JSON.stringify({ id: '96000000000000' + String(++nId).padStart(4, '0') }));
    return new Response('{}');
  };
  const T0 = Date.UTC(2026, 11, 5, 20, 0);
  ok(ESC.cola(o, { quien: A, accion: 'busco' }, T0).estado === 'apagado', 'apagadas: no hay cola');
  await ESC.rutaObjeto(o, '/escritas', { accion: 'prender' }, T0);
  ok(dc.some((x) => x.metodo === 'POST' && x.u === '/channels/' + ESC.CANAL + '/messages' && JSON.stringify(x.cuerpo).includes('La tabla de la pluma'))
    && dc.some((x) => x.metodo === 'PUT' && x.u.includes('/pins/')), 'prender: publica la tabla y la fija');
  ok(ESC.cola(o, { quien: A, nombre: 'Nube', elo: 500, accion: 'busco' }, T0).estado === 'en_cola', 'A entra a la cola');
  let r = await ESC.vuelta(o, T0 + 60000);
  ok(r.armadas === 0, 'solo: no se arma nada');
  // los interesados: C escribió en la dinámica hace poco
  ESC.sumar(o, [{ quien: C, pts: 3 }], T0 - 3600000);
  r = await ESC.vuelta(o, T0 + ESC.AVISO_MS + 60000);
  ok(r.avisos === 1 && bandeja[0][0] === C && bandeja[0][2] === 'escrita' && bandeja[0][4].includes('Nube'), 'solo hace 10 min: los que escriben seguido se enteran (campana y hilo 📬)');
  r = await ESC.vuelta(o, T0 + ESC.AVISO_MS + 120000);
  ok(r.avisos === 0, 'y no se les repite el mismo día');
  ok(ESC.cola(o, { quien: B, nombre: 'Zurdo', elo: 600, accion: 'busco' }, T0 + 700000).estado === 'en_cola', 'B entra a la cola');
  const n0 = dc.length;
  r = await ESC.vuelta(o, T0 + 720000);
  const e = db.prepare('SELECT * FROM escrita ORDER BY id DESC').get();
  ok(r.armadas === 1 && e && e.fase === 'turno' && dc.slice(n0).some((x) => x.u === '/channels/' + ESC.CANAL + '/threads' && x.cuerpo.type === 11)
    && dc.slice(n0).filter((x) => x.metodo === 'PUT' && x.u.includes('/thread-members/')).length === 2 && !db.prepare('SELECT COUNT(*) AS n FROM escrita_cola').get().n,
  'dos en la cola: el bot los junta solo, abre un hilo público con los dos y saca la cola');
  ok(ESC.cola(o, { quien: A, accion: 'busco' }, T0 + 730000).estado === 'batallando', 'en plena escrita no se vuelve a la cola');
  // los turnos
  const primero = e.a, segundo = e.b;
  let t = await ESC.turno(o, { quien: segundo, id: e.id, k: 0, texto: 'no es mi turno para nada eh' }, T0 + 740000);
  ok(t.txt.includes('No es tu turno'), 'el turno es de uno solo');
  t = await ESC.turno(o, { quien: primero, id: e.id, k: 0, texto: 'corto' }, T0 + 740000);
  ok(t.txt.includes('muy corto'), 'algo muy corto no cuenta');
  t = await ESC.turno(o, { quien: primero, id: e.id, k: 0, texto: 'Llegué con la pluma afilada\nY tu verso no dice nada' }, T0 + 740000);
  ok(t.txt.includes('Listo') && db.prepare('SELECT turno FROM escrita WHERE id = ?').get(e.id).turno === 1, 'su verso se publica y pasa el turno');
  // el segundo no llega: pierde el turno
  r = await ESC.vuelta(o, T0 + 740000 + ESC.TURNO_MS + 60000);
  ok(r.turnos === 1 && db.prepare('SELECT turno FROM escrita WHERE id = ?').get(e.id).turno === 2 && dc.some((x) => JSON.stringify(x.cuerpo || '').includes('no llegó a tiempo')),
    'el que no llega a tiempo pierde su turno');
  let ahora = T0 + 740000 + ESC.TURNO_MS + 70000;
  for (const k of [2, 3]) { await ESC.turno(o, { quien: ESC.deQuien(e, k), id: e.id, k, texto: 'Ronda dos y sigo de pie\ncon barras que no se ven' }, ahora); ahora += 5000; }
  const e2 = db.prepare('SELECT * FROM escrita WHERE id = ?').get(e.id);
  ok(e2.fase === 'voto' && dc.some((x) => JSON.stringify(x.cuerpo || '').includes('ecr:v:' + e.id + ':a')), 'después de 2 rondas: la votación');
  ok(ESC.votar(o, { quien: primero, id: e.id, lado: 'a' }).txt.includes('no votan'), 'los que batallan no votan');
  for (const [q, l] of [[C, 'a'], [X, 'a'], [Y, 'b']]) ESC.votar(o, { quien: q, id: e.id, lado: l });
  ok(ESC.votar(o, { quien: Y, id: e.id, lado: 'a' }).txt.includes('Cambiaste'), 'un voto por persona (se puede cambiar)');
  r = await ESC.vuelta(o, ahora + ESC.VOTO_MS + 60000);
  const e3 = db.prepare('SELECT * FROM escrita WHERE id = ?').get(e.id);
  const pa = db.prepare('SELECT pts FROM pluma WHERE quien = ?').get(e.a).pts, pb = db.prepare('SELECT pts FROM pluma WHERE quien = ?').get(e.b).pts;
  ok(r.cerradas === 1 && e3.ganador === e.a && pa === ESC.PTS.gana && pb === ESC.PTS.pierde && drops.length === 1 && drops[0][0] === e.a
    && xp.length === 2 && dc.some((x) => x.metodo === 'PATCH' && x.u === '/channels/' + e.hilo && x.cuerpo.locked),
  'cierra: gana el de más votos (+3, un Dragón Drop), el otro +1, la XP a los dos y el hilo se cierra', JSON.stringify({ pa, pb, g: e3.ganador }));
  ok(dc.some((x) => x.metodo === 'PATCH' && x.u.startsWith('/channels/' + ESC.CANAL + '/messages/')), 'y la tabla se pone al día');
  ok(ESC.top(o)[0].quien === e.a, 'la tabla: el ganador arriba');
  ESC.olvidar(o, e.a);
  ok(!db.prepare('SELECT COUNT(*) AS n FROM pluma WHERE quien = ?').get(e.a).n, '«olvidarme» se lleva sus puntos');

  // el Worker
  const resp = [];
  globalThis.fetch = async (url, op = {}) => { resp.push({ u: String(url), cuerpo: op.body ? JSON.parse(op.body) : null }); return new Response('{}'); };
  const env = { AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: async (url, op) => {
    const ruta = '/' + String(url).split('https://avisos/')[1];
    return new Response(JSON.stringify((await ESC.rutaObjeto(o, ruta, JSON.parse(op.body || '{}'), T0 + 9e6)) || { error: 'ruta' }));
  } }) } };
  const esperas = [];
  const ctx = { waitUntil: (p) => esperas.push(p) };
  const btn = (q, cid) => ({ application_id: 'app', token: 'tok', member: { user: { id: q, username: 'u' } }, data: { custom_id: cid } });
  let w = JSON.parse(await (await ESC.componente(btn(C, 'ecr:busco'), env, ctx, { elo: async () => 300 })).text());
  await Promise.all(esperas.splice(0));
  ok(w.type === 5 && (w.data.flags & V.EFIMERO) && JSON.stringify(resp.slice(-1)[0].cuerpo).includes('Estás en la cola'), '«Busco escrita»: «pensando…» y después «estás en la cola»');
  w = JSON.parse(await (await ESC.componente(btn(C, 'ecr:t:999:0'), env, ctx)).text());
  ok(w.type === 4 && JSON.stringify(w).includes('ya pasó'), 'un turno viejo: «ese turno ya pasó»');
}

console.log(fallas ? `\n  🔴 escritas: ${fallas} mal, ${bien} bien\n` : `\n  ✅ escritas: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
