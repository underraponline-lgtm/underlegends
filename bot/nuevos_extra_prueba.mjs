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

  // ── 📋 el tablero del equipo (14/12/2026) ─────────────────────────────────────────────────────────────────────
  const AHORA = Date.UTC(2026, 11, 14, 20);   // 14/12, 3 PM ET
  const t20 = NU.aUnixET('20/12', '9 PM', AHORA);
  ok(t20 === Date.UTC(2026, 11, 21, 2), '«20/12» y «9 PM» en hora del este son las 02:00 UTC del 21/12', new Date(t20).toISOString());
  ok(NU.aUnixET('20/12', '21:30', AHORA) === Date.UTC(2026, 11, 21, 2, 30) && NU.aUnixET('5/7', '9 pm', AHORA) === Date.UTC(2027, 6, 6, 1),
    'también «21:30», y en julio (horario de verano, UTC-4)');
  ok(NU.aUnixET('2/1', '8 PM', AHORA) === Date.UTC(2027, 0, 3, 1) && NU.aUnixET('hoy', 'tarde', AHORA) === 0,
    'una fecha que ya pasó es del año que viene; lo que no se entiende da 0');
  ok(NU.accionValida('ag-comp') && NU.accionValida('ok-12') && NU.accionValida('x-3') && !NU.accionValida('ag-raro'),
    'los botones del tablero son acciones válidas (y una actividad que no existe no)');
  ok(NU.puedeTablero([HOST], false) && NU.puedeTablero(['858495852610715679'], false) && !NU.puedeTablero(['123'], false) && NU.puedeTablero([], true),
    'el tablero lo tocan los hosts, la directiva y Dlx; otro rol no');
  const md = NU.modalAgendar('cypher', 'Dash');
  ok(md.type === 9 && md.data.custom_id === 'evn:agm-cypher' && md.data.components.length === 4 && md.data.components[3].component.value === 'Dash',
    'el formulario: día, hora, dónde y quién conduce (con su nombre puesto)');
  for (const q of [A, B, C]) sql.exec("INSERT OR REPLACE INTO nuevos_anot (quien, act, nombre, t) VALUES (?, 'cypher', ?, ?)", q, 'N' + q.slice(-1), AHORA);
  est.set('nuevos_tablero', { canal: '700000000000000003', msg: '700000000000000004' });
  posts.length = 0;
  r = await NU.agendar(o, { act: 'cypher', dia: '20/12', hora: '9 PM', donde: 'cypher boombap', host: 'Dash', nombre: 'Dash', quien: A,
    roles: [HOST] }, AHORA);
  const an = posts.find((x) => x.u.endsWith('/channels/700000000000000001/messages'));
  ok(r.ok && r.avisados === 3 && an && an.cuerpo.allowed_mentions.users.length === 3 && V.textoV2(an.cuerpo).includes('<t:' + t20 / 1000 + ':F>'),
    'agendar: el anuncio en el canal público menciona a los 3 anotados y lleva la hora en la zona de cada uno', JSON.stringify(r));
  ok(posts.some((x) => x.u.endsWith('/messages/700000000000000004')) && JSON.stringify(posts.find((x) => x.u.endsWith('/messages/700000000000000004')).cuerpo).includes('"value":"1"'),
    'y el tablero se edita: el agendado aparece en el menú «Abrir un agendado…»');
  let sp = await NU.sub(o, { accion: 'ag', id: 1, roles: [HOST] }, AHORA);
  ok(JSON.stringify(sp.m).includes('evn:ok-1') && JSON.stringify(sp.m).includes('evn:ed-1') && JSON.stringify(sp.m).includes('evn:rec-1') && (sp.m.flags & 64),
    'el panel del agendado (efímero): Se hizo, Cancelar, Cambiar día u hora y Recordar ahora');
  sp = await NU.sub(o, { accion: 'act', act: 'cypher', roles: [HOST] }, AHORA);
  ok(JSON.stringify(sp.m).includes('evn:ag-cypher') && V.textoV2(sp.m).includes('3 anotados') && !entra(sp.m) && sp.m.components.every((c) => typeof c === 'object'),
    'el panel de una actividad: quiénes están y «Agendar» (y es un mensaje válido)', entra(sp.m));
  ok(V.textoV2((await NU.sub(o, { accion: 'act', act: 'cypher', roles: ['123'] }, AHORA)).m).includes('🔒'), 'y sin el rol, no se abre');
  r = await NU.reprogramar(o, { id: 1, dia: '21/12', hora: '8 PM', roles: [HOST] }, AHORA);
  ok(r.estado === 'reprogramado' && r.cuando === NU.aUnixET('21/12', '8 PM', AHORA), 'cambiar el día y la hora', JSON.stringify(r));
  const t21 = r.cuando;
  r = await NU.agendar(o, { act: 'cypher', dia: '20/12', hora: '9 PM', quien: B, roles: ['123'] }, AHORA);
  ok(r.estado === 'sin_rol', 'alguien sin rol no agenda');
  // 🔔 «Avísame» por privado: sólo a quien lo pidió, una vez
  ok(NU.avisame(o, { id: 1, quien: C }, AHORA).estado === 'puesto' && NU.avisame(o, { id: 1, quien: B }, AHORA).estado === 'puesto'
    && NU.avisame(o, { id: 1, quien: B }, AHORA).estado === 'quitado', '«Avísame»: se pone y, tocándolo otra vez, se saca');
  ok(NU.avisame(o, { id: 99, quien: C }, AHORA).estado === 'no_esta', 'de un evento que no está, no');
  ok(JSON.stringify(NU.panelMsg({ cypher: 3 }, NU.proximos(o, AHORA))).includes('evn:av-1'), 'el panel lleva «Avísame» al costado del próximo');
  posts.length = 0;
  ok((await NU.recordar(o, t21 - 60 * 60000)) === 0 && (await NU.recordar(o, t21 - 20 * 60000)) === 1 && (await NU.recordar(o, t21 - 10 * 60000)) === 0,
    'el recordatorio: no a la hora antes, sí a los 20 minutos, y una sola vez');
  const dms = posts.filter((x) => x.cuerpo && x.cuerpo.recipient_id);
  ok(dms.length === 1 && dms[0].cuerpo.recipient_id === C, 'y el privado le llega sólo a quien tocó «Avísame» (una vez)', JSON.stringify(dms.map((x) => x.cuerpo)));
  ok(V.textoV2(NU.panelMsg({ cypher: 3 }, NU.proximos(o, AHORA))).includes('30 minutos antes') && JSON.stringify(NU.panelMsg({ cypher: 3 })).includes('evn:menu'),
    'el panel público muestra el próximo, y el menú «Más opciones…»');
  r = await NU.cerrarAgenda(o, { accion: 'hecho', id: 1, roles: [HOST] });
  ok(r.estado === 'hecho' && !sql.exec("SELECT 1 FROM nuevos_anot WHERE act = 'cypher'").toArray().length,
    '«Se hizo»: los que tuvieron su evento salen de la lista');
  ok((await NU.cerrarAgenda(o, { accion: 'hecho', id: 1, roles: [HOST] })).estado === 'no_esta', 'cerrarlo dos veces no hace nada');
  ok(!entra(NU.tableroMsg(NU.lista(o, AHORA), [])), 'el tablero entra en los topes de Discord');

  // ── 📅 un solo evento con su fecha (25/12/2026): agendado callado, sin vencer, y el anuncio después ──
  const D = '800000000000000044', D2 = '800000000000000045', D3 = '800000000000000046', DIC = Date.UTC(2026, 11, 26, 3);
  sql.exec('DELETE FROM nuevos_anot');
  for (const q of [D, D2]) sql.exec("INSERT INTO nuevos_anot (quien, act, nombre, t) VALUES (?, 'comp', 'Nuevo', ?)", q, DIC - 20 * 86400000);
  sql.exec("INSERT INTO nuevos_anot (quien, act, nombre, t) VALUES (?, 'cypher', 'Nuevo', ?)", D, DIC - 20 * 86400000);
  est.set('nuevos_panel', { canal: '700000000000000001', msg: '700000000000000009' });
  posts.length = 0;
  r = await NU.panel(o, { agendar: { act: 'comp', dia: '4/1', hora: '8 PM', callado: true } }, DIC);
  const T4 = Date.UTC(2027, 0, 5, 1);
  ok(r.ok && r.cuando === T4 && r.avisados === 0 && !posts.some((x) => x.u.endsWith('/channels/700000000000000001/messages')),
    'agendar callado: el 4 de enero a las 8 PM ET, y no menciona a nadie', JSON.stringify(r));
  const idC = r.id;
  const pf = NU.panelMsg({ comp: 17, cypher: 8 }, NU.proximos(o, DIC)), tf = JSON.stringify(pf);
  ok(tf.includes('<t:' + T4 / 1000 + ':F>') && tf.includes('"evn:comp"') && !tf.includes('"evn:cypher"') && tf.includes('Me interesa: Cypher') && !tf.includes('Estamos armando el día') && !V.medir(pf, { filasAdentro: true }).problemas.length,
    'el panel: un solo evento con su fecha y un botón; las otras, en el menú', JSON.stringify(V.medir(pf, { filasAdentro: true }).problemas));
  const viejos = NU.vencer(o, DIC + 9 * 86400000);
  ok(viejos.join() === 'cypher' && sql.exec("SELECT 1 FROM nuevos_anot WHERE act = 'comp'").toArray().length === 2, 'con día puesto no se vence nadie; lo demás, igual que siempre', viejos.join());
  r = await NU.anotar(o, { quien: D3, nombre: 'Tarde', accion: 'comp' }, DIC + 9 * 86400000);
  ok(r.cuando === T4 && NU.respuestaTxt(r).includes('<t:' + T4 / 1000 + ':F>'), 'al anotarse, la respuesta ya dice el día', JSON.stringify(r));
  posts.length = 0;
  r = await NU.panel(o, { anunciar: { id: idC, host: 'Alguien' } }, DIC + 9 * 86400000);
  const ac = posts.find((x) => x.u.endsWith('/channels/700000000000000001/messages'));
  ok(r.estado === 'anunciado' && r.avisados === 3 && ac.cuerpo.allowed_mentions.users.includes(D3) && V.textoV2(ac.cuerpo).includes('Conduce Alguien'), 'el anuncio sale después, a los anotados de ese momento', JSON.stringify(r));
  ok((await NU.panel(o, { anunciar: { id: idC } }, DIC + 9 * 86400000)).estado === 'ya_anunciado', 'y una sola vez');
  sql.exec('DELETE FROM nuevos_anot WHERE quien = ?', D);
  posts.length = 0;
  await NU.recordar(o, T4 - 20 * 60000);
  const rc = posts.find((x) => x.u.endsWith('/channels/700000000000000001/messages'));
  ok(rc && rc.cuerpo.allowed_mentions.users.join() === [D2, D3].join(), 'el recordatorio: el que se sumó después sí, el que salió no', JSON.stringify(rc && rc.cuerpo.allowed_mentions));
}

console.log(fallas ? `\n  🔴 nuevos (extra): ${fallas} mal, ${bien} bien\n` : `\n  ✅ nuevos (extra): ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
