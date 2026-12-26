// 🏠 La prueba de las dos tarjetas del Lobby (bot/lobby_eventos.js, 26/12/2026), sin Cloudflare y con un Discord de mentira:
// quién ve cuál (nuevo, sin cuenta, 45 días, activo), que sin host no salga ninguna, que pasada la fecha se vaya sola, y el
// anotarse —doble toque, otro que se hace pasar, sin estar en DRA— en la misma lista que los botones de Discord.
//
//     node bot/lobby_eventos_prueba.mjs
import * as LE from './lobby_eventos.js';
import * as NU from './nuevos.js';
import * as AH from './ahora.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 500) : '')); }
};
const NUEVO = '600000000000000701', DOS = '600000000000000702', INACTIVO = '600000000000000703', ACTIVO = '600000000000000704';
const FUERA = '600000000000000705', DLX = '600000000000000799';
const T0 = Date.UTC(2026, 11, 26, 18);            // 26/12, 1 PM ET
const T4 = Date.UTC(2027, 0, 5, 1), T11 = Date.UTC(2027, 0, 12, 1);   // lunes 4 y lunes 11 de enero, 8 PM ET

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) { console.log('  ⓘ sin node:sqlite'); process.exit(process.env.CI ? 1 : 0); }

const posts = [];
let discord = 200;
globalThis.fetch = async (url, op = {}) => {
  const u = String(url);
  posts.push({ u, m: op.method || 'GET', cuerpo: op.body ? JSON.parse(op.body) : null });
  const g = /\/guilds\/(\d+)\/members\/(\d+)$/.exec(u);
  if (g) {
    if (discord !== 200) return new Response('{}', { status: discord });
    if (g[2] === FUERA) return new Response('{"code":10007}', { status: 404 });
    return new Response(JSON.stringify({ nick: 'Apodo ' + g[2].slice(-1), user: { id: g[2], username: 'u' } }));
  }
  return new Response('{"id":"900000000000000001"}');
};

function objeto(vieja = false) {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const f = st.all(...p); return { toArray: () => f }; } st.run(...p); return { toArray: () => [] }; } };
  db.exec('CREATE TABLE jugo_temp (quien TEXT, temp TEXT, k TEXT, eventos INTEGER)');
  if (vieja) {
    db.exec("CREATE TABLE nuevos_agenda (id INTEGER PRIMARY KEY AUTOINCREMENT, act TEXT NOT NULL, cuando INTEGER NOT NULL, donde TEXT NOT NULL DEFAULT '', "
      + "host TEXT NOT NULL DEFAULT '', hostn TEXT NOT NULL DEFAULT '', ids TEXT NOT NULL DEFAULT '[]', anuncio TEXT NOT NULL DEFAULT '', "
      + "estado TEXT NOT NULL DEFAULT 'agendado', recordado INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL)");
    db.exec(`INSERT INTO nuevos_agenda (act, cuando, t) VALUES ('comp', ${T4}, ${T0})`);
  }
  const est = new Map([['nuevos_panel', { canal: '700000000000000001', msg: '700000000000000011' }],
    ['regreso_panel', { canal: '700000000000000002', msg: '700000000000000012' }], ['regreso_cfg', { t: T0, n: 1 }], ['guilds', {}]]);
  const o = { sql, env: { DISCORD_TOKEN: 'x' }, leer: (k) => est.get(k) || null, guardar: (k, v) => est.set(k, v), aBandeja() {} };
  NU.nuevosTablas(sql);
  AH.ahoraTablas(sql);
  for (const [q, n] of [[DOS, 2], [INACTIVO, 9], [ACTIVO, 30], [FUERA, 1]]) sql.exec('INSERT INTO jugo_temp VALUES (?, ?, ?, ?)', q, 'prueba', q, n);
  sql.exec('INSERT INTO regreso_inact (quien, ult, t) VALUES (?, ?, ?)', INACTIVO, '2026-10-20', T0);
  return o;
}
const filas = (o, t) => o.sql.exec(`SELECT quien, act, nombre FROM ${t} ORDER BY quien`).toArray();

// ── la agenda de antes, sin la columna del tipo ─────────────────────────────────────────────────
let o = objeto(true);
ok(NU.proximos(o, T0).length === 1 && NU.proximos(o, T0, 'vuelve').length === 0, 'lo que ya estaba agendado es de los nuevos');

// ── sin host ─────────────────────────────────────────────────────────────────────────────────────
ok(LE.publico(o, T0) === null && AH.respuesta(o, T0).pr === undefined, 'sin host: no sale en lo público');
ok(LE.tuyo(o, NUEVO, T0, DLX) === undefined, 'ni para un nuevo');
const vd = LE.tuyo(o, DLX, T0, DLX);
ok(vd && vd.ver && vd.ver.nuevos.falta === 1 && vd.ver.nuevos.c === T4, 'Dlx sí lo ve, marcado que falta el host', JSON.stringify(vd));
ok((await LE.apuntar(o, { quien: NUEVO, tipo: 'nuevos', si: true }, T0, DLX)).estado === 'no_esta' && !filas(o, 'nuevos_anot').length,
  'y nadie se anota por la página mientras no tenga host');

// ── con host, los dos ────────────────────────────────────────────────────────────────────────────
let r = await NU.panel(o, { anunciar: { id: 1, host: 'Ana' } });
ok(r.estado === 'anunciado' && LE.publico(o, T0).nuevos.h === 'Ana', '--anunciar pone el host y prende la tarjeta', JSON.stringify(r));
posts.length = 0;
r = await NU.agendar(o, { act: 'comp', dia: '11/1', hora: '8 PM', callado: true, tipo: 'vuelve', dueno: true }, T0);
ok(r.ok && r.cuando === T11 && !posts.some((x) => x.m === 'POST') && posts.some((x) => x.m === 'PATCH' && x.u.endsWith('/700000000000000012')),
  'agendar el de regreso: el 11 a las 8 PM ET, callado, y su panel muestra la fecha', JSON.stringify(r));
// (la fila de botones adentro del recuadro es del diseño del dragón, igual que el panel de los nuevos)
const pv = NU.panelVuelveMsg({ comp: 1 }, NU.proximos(o, T0, 'vuelve')), tx = V.textoV2(pv);
ok(tx.includes('<t:' + T11 / 1000 + ':F>') && !tx.includes('entre nuevos') && !V.medir(pv).problemas.filter((x) => !x.includes('adentro del recuadro')).length
  && ['evn:v-comp', 'evn:v-cypher', 'evn:v-din', 'evn:v-entr', 'evn:v-no'].every((x) => JSON.stringify(pv).includes('"' + x + '"')),
'y el panel con fecha entra en los topes de Discord, sin perder las otras actividades', tx);
ok(!LE.publico(o, T0).vuelve, 'el de regreso tampoco sale sin host');
r = await NU.anunciar(o, { id: 2, host: 'Beto' });
const an = posts.filter((x) => x.m === 'POST').slice(-1)[0];
ok(r.ok && an.u.includes('/channels/700000000000000002/') && V.textoV2(an.cuerpo).includes('de regreso') && !V.textoV2(an.cuerpo).includes('para nuevos'),
  'su anuncio va a su canal y dice «de regreso»');
const pub = AH.respuesta(o, T0).pr;
ok(pub && pub.nuevos.c === T4 && pub.vuelve.c === T11 && pub.nuevos.n === 0, 'los dos viajan en /api/ahora con su fecha y cuántos', JSON.stringify(pub));

// ── quién ve cuál ───────────────────────────────────────────────────────────────────────────────
let t = LE.tuyo(o, NUEVO, T0, DLX);
ok(t.nuevos.p === 1 && t.vuelve.p === 0 && t.ev === 0 && !t.ver, 'nuevo: la de nuevos y no la otra', JSON.stringify(t));
ok(LE.tuyo(o, DOS, T0, DLX).nuevos.p === 1, 'con 2 eventos todavía es nuevo');
t = LE.tuyo(o, INACTIVO, T0, DLX);
ok(t.vuelve.p === 1 && t.nuevos.p === 0, '45 días sin competir: la de regreso');
t = LE.tuyo(o, ACTIVO, T0, DLX);
ok(t.nuevos.p === 0 && t.vuelve.p === 0, 'quien compite seguido: ninguna');

// ── anotarse ────────────────────────────────────────────────────────────────────────────────────
r = await LE.apuntar(o, { quien: NUEVO, tipo: 'nuevos', si: true }, T0, DLX);
ok(r.estado === 'anotado' && r.an === 1 && r.n === 1 && filas(o, 'nuevos_anot')[0].nombre === 'Apodo 1', 'se anota, con su nombre de DRA', JSON.stringify(r));
r = await LE.apuntar(o, { quien: NUEVO, tipo: 'nuevos', si: true }, T0 + 50, DLX);
ok(r.estado === 'ya' && r.n === 1 && filas(o, 'nuevos_anot').length === 1, 'un doble toque no lo saca ni lo anota dos veces');
const dos = await Promise.all([1, 2].map(() => LE.apuntar(o, { quien: DOS, tipo: 'nuevos', si: true }, T0 + 60, DLX)));
ok(filas(o, 'nuevos_anot').length === 2 && dos.every((x) => x.an === 1 && ['anotado', 'ya'].includes(x.estado)), 'ni dos pedidos a la vez', JSON.stringify(dos));
r = await NU.anotar(o, { quien: NUEVO, nombre: 'x', accion: 'comp' }, T0 + 70);
ok(r.estado === 'quitado' && LE.publico(o, T0).nuevos.n === 1 && LE.tuyo(o, NUEVO, T0).nuevos.an === 0, 'es la misma lista que el botón de Discord: allá se saca y acá se ve');
r = await LE.apuntar(o, { quien: DOS, tipo: 'nuevos', si: false }, T0 + 80, DLX);
ok(r.estado === 'quitado' && r.an === 0 && r.n === 0 && (await LE.apuntar(o, { quien: DOS, tipo: 'nuevos', si: false }, T0 + 90, DLX)).estado === 'no_estaba', '«Ya no puedo» lo saca, y repetirlo no lo vuelve a meter');
ok((await LE.apuntar(o, { quien: INACTIVO, tipo: 'vuelve', si: true }, T0, DLX)).estado === 'anotado' && filas(o, 'regreso_anot').length === 1, 'el que vuelve se anota en la suya');
ok((await LE.apuntar(o, { quien: ACTIVO, tipo: 'nuevos', si: true }, T0, DLX)).estado === 'jugo' && (await LE.apuntar(o, { quien: ACTIVO, tipo: 'vuelve', si: true }, T0, DLX)).estado === 'activo'
  && filas(o, 'nuevos_anot').length === 0, 'quien compite seguido no entra a ninguna aunque mande el pedido a mano');
ok((await LE.apuntar(o, { quien: FUERA, tipo: 'nuevos', si: true }, T0, DLX)).estado === 'entra_dra' && !filas(o, 'nuevos_anot').length, 'sin estar en DRA no se anota: se le dice que entre');
discord = 503;
ok((await LE.apuntar(o, { quien: NUEVO, tipo: 'nuevos', si: true }, T0, DLX)).estado === 'ocupado' && !filas(o, 'nuevos_anot').length, 'si Discord no contesta, no se anota a ciegas');
discord = 200;
for (let i = 0; i < 12; i++) r = await LE.apuntar(o, { quien: NUEVO, tipo: 'nuevos', si: i % 2 === 0 }, T0 + 1000 + i, DLX);
ok(r.estado === 'espera' || (await LE.apuntar(o, { quien: NUEVO, tipo: 'nuevos', si: !r.an }, T0 + 2000, DLX)).estado === 'espera', 'tocar sin parar: se frena');
await NU.anotar(o, { quien: NUEVO, nombre: 'Secreta', accion: 'comp', poner: true }, T0 + 3000);
const crudo = JSON.stringify(AH.respuesta(o, T0));
ok(![NUEVO, DOS, INACTIVO].some((q) => crudo.includes(q)) && !/Secreta|Apodo/.test(crudo), 'lo público no lleva ni un ID ni un nombre de los anotados', crudo);

// ── la fecha ─────────────────────────────────────────────────────────────────────────────────────
ok(LE.publico(o, T4 + 1).nuevos === undefined && !!LE.publico(o, T4 + 1).vuelve && LE.publico(o, T11 + 1) === null, 'pasada la hora, cada una se va sola');
ok((await LE.apuntar(o, { quien: DOS, tipo: 'nuevos', si: true }, T4 + 1, DLX)).estado === 'no_esta', 'y ya no se puede anotar nadie');
ok(!NU.vencer(o, T11 - 60000, 'vuelve').length, 'con fecha puesta, una anotación vieja no se vence antes del evento');
posts.length = 0;
ok(await NU.recordar(o, T11 - 20 * 60000) === 1 && posts.some((x) => x.u.includes('/channels/700000000000000002/') && V.textoV2(x.cuerpo).includes('de regreso')), 'el recordatorio del de regreso va a su canal');
r = await NU.cerrarAgenda(o, { id: 2, accion: 'hecho', dueno: true });
ok(r.estado === 'hecho' && !filas(o, 'regreso_anot').length && filas(o, 'nuevos_anot').length === 1, '«Se hizo» saca a los de regreso y no toca a los nuevos');

// ── la puerta del Worker ───────────────────────────────────────────────────────────────────────
const mandado = [];
const env = { AVISOS: { idFromName: () => 1, get: () => ({ fetch: async (u, op) => { mandado.push(JSON.parse(op.body)); return new Response('{"estado":"anotado"}'); } }) } };
const pide = (cuerpo, quien) => LE.ruta(new Request('https://x/avisos/lobby-evento', { method: 'POST', body: cuerpo }), env,
  async () => (quien ? { id: quien } : { error: 'sin_sesion', estado: 401 }));
ok((await pide('{"t":"nuevos","si":true}', '')).status === 401 && !mandado.length, 'sin cuenta: 401 y nada llega al objeto');
await pide(JSON.stringify({ t: 'nuevos', si: true, quien: ACTIVO, id: ACTIVO, nombre: 'Otro' }), NUEVO);
ok(mandado.length === 1 && JSON.stringify(mandado[0]) === JSON.stringify({ quien: NUEVO, tipo: 'nuevos', si: true }), 'otro que se hace pasar: manda la sesión y no el pedido', JSON.stringify(mandado));
ok((await pide('{"t":"raro","si":true}', NUEVO)).status === 400 && (await pide('{"t":"nuevos"}', NUEVO)).status === 400 && (await pide('no', NUEVO)).status === 400 && mandado.length === 1, 'un pedido raro no pasa');

console.log('\n  ' + (fallas ? '🔴 ' + fallas + ' mal' : '✅') + ' lobby_eventos: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
