// 🎯 La prueba de «Busco batalla» (bot/busco.js, 29/11/2026): la cola de voz (y la escrita, que va a la de las impoescritas),
// el par de nivel parecido, el hilo con el cypher y la hoja de puntuación, la campana de los dos, el aviso a los interesados,
// los topes, el panel, lo que ve la página y los botones del Worker, con node:sqlite.
import * as BB from './busco.js';
import * as ESC from './escritas.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 500) : '')); }
};
const entra = (m) => { const r = V.medir(m); return r.problemas.length ? r.problemas.join(', ') : ''; };
const A = '600000000000000801', B = '600000000000000802', C = '600000000000000803', X = '600000000000000804';

// puras
ok(BB.vozDe(950, 1010) === BB.VOZ.primeros && BB.vozDe(1000, 1150) === BB.VOZ.intermedio && BB.vozDe(1100, 1250) === BB.VOZ.avanzado
  && BB.vozDe(null, 1120) === BB.VOZ.avanzado
  && BB.vozDe(null, null) === BB.VOZ.general, 'el cypher por nivel: primeros pasos, intermedio, avanzado; sin ELO, el general');
const pm = BB.panelMsg(2, 1, true);
ok(!V.medir(pm, { filasAdentro: true }).problemas.length && JSON.stringify(pm.allowed_mentions) === '{"parse":[]}' && /bb:voz/.test(JSON.stringify(pm)) && /bb:esc/.test(JSON.stringify(pm))
  && V.textoV2(pm).includes('**2** buscan'), 'el panel: cuántos buscan, voz y escrita, sin sonar a nadie', V.medir(pm, { filasAdentro: true }).problemas);
ok(!/bb:esc/.test(JSON.stringify(BB.panelMsg(0, 0, false))) && V.textoV2(BB.panelMsg(0, 0, false)).includes('Nadie'), 'sin las impoescritas prendidas, sólo voz');
const hm = BB.hiloMsg({ quien: A, nombre: 'Nube' }, { quien: B, nombre: 'Zurdo' }, BB.VOZ.intermedio);
ok(hm.components[0].content === '<@' + A + '> vs <@' + B + '>' && hm.allowed_mentions.users.join() === A + ',' + B
  && JSON.stringify(hm).includes(BB.HOJA + '?a=Nube&b=Zurdo') && JSON.stringify(hm).includes('<#' + BB.VOZ.intermedio + '>') && !entra(hm),
'el hilo: las menciones afuera, el cypher y la hoja de puntuación de Under Legends');
ok(BB.txt({ estado: 'tope' }).includes(String(BB.DIA_MAX)) && BB.txt({ modo: 'escrita', estado: 'apagado' }).includes('impoescritas'), 'los textos: el tope, y la escrita habla como las impoescritas');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } st.run(...p); return { toArray: () => [] }; } };
  const est = new Map();
  const bandeja = [];
  const o = { sql, env: { DISCORD_TOKEN: 'x' }, leer: (k) => (est.has(k) ? JSON.parse(JSON.stringify(est.get(k))) : null), guardar: (k, v) => est.set(k, JSON.parse(JSON.stringify(v))),
    paseDatos: () => ({ cfg: { temp: 't1' } }), aBandeja: (...a) => bandeja.push(a) };
  ESC.tablas(sql);
  BB.tablas(sql);
  const dc = [];
  let nId = 0;
  globalThis.fetch = async (url, op = {}) => {
    const u = String(url).replace('https://discord.com/api/v10', ''), metodo = op.method || 'GET';
    dc.push({ u, metodo, cuerpo: op.body ? JSON.parse(op.body) : null });
    if (metodo === 'POST') return new Response(JSON.stringify({ id: '97000000000000' + String(++nId).padStart(4, '0') }));
    return new Response('{}');
  };
  const T0 = Date.UTC(2026, 11, 6, 20, 0);
  ok(BB.entrar(o, { quien: A, modo: 'voz' }, T0).estado === 'apagado' && BB.ver(o, A, T0).on === false, 'apagado: no hay cola y la página no dibuja');
  await BB.rutaObjeto(o, '/busco', { accion: 'prender' }, T0);
  ok(dc.some((x) => x.metodo === 'POST' && x.u === '/channels/' + BB.CANAL + '/messages') && dc.some((x) => x.metodo === 'PUT' && x.u.includes('/pins/')),
    'prender: publica el panel en buscar-batalla y lo fija');
  let r = await BB.rutaObjeto(o, '/busco-entrar', { quien: A, nombre: 'Nube', nivel: 1010, modo: 'voz', desde: 'web' }, T0);
  ok(r.estado === 'en_cola' && r.n === 1 && BB.ver(o, A, T0).yo === 'voz', 'desde la página: a la cola de voz, y la página lo ve');
  ok(BB.entrar(o, { quien: A, modo: 'voz' }, T0).estado === 'en_cola', 'dos veces no duplica');
  ok(BB.entrar(o, { quien: X, modo: 'escrita' }, T0).estado === 'apagado', 'la escrita, con las impoescritas apagadas: apagada');
  // el interesado: C buscó hace unos días
  db.prepare('INSERT INTO busco_log (quien, t) VALUES (?, ?)').run(C, T0 - 3 * 86400000);
  let v = await BB.vuelta(o, T0 + 60000);
  ok(v.armadas === 0 && v.avisos === 0, 'solo hace un minuto: nada');
  v = await BB.vuelta(o, T0 + BB.AVISO_MS + 60000);
  ok(v.avisos === 1 && bandeja[0][0] === C && bandeja[0][2] === 'busco' && bandeja[0][4].includes('Nube'), 'solo hace 10 min: los que buscaron hace poco se enteran');
  v = await BB.vuelta(o, T0 + BB.AVISO_MS + 120000);
  ok(v.avisos === 0, 'y no se les repite el mismo día');
  const n0 = dc.length;
  await BB.rutaObjeto(o, '/busco-entrar', { quien: B, nombre: 'Zurdo', nivel: 1060, modo: 'voz', desde: 'dc' }, T0 + 700000);
  v = await BB.vuelta(o, T0 + 720000);
  const nuevos = dc.slice(n0);
  const hilo = nuevos.find((x) => x.u === '/channels/' + BB.CANAL + '/threads');
  ok(v.armadas === 1 && hilo && hilo.cuerpo.type === 11 && nuevos.filter((x) => x.metodo === 'PUT' && x.u.includes('/thread-members/')).length === 2
    && nuevos.some((x) => JSON.stringify(x.cuerpo || '').includes(BB.HOJA)) && !db.prepare('SELECT COUNT(*) AS n FROM busco_cola').get().n,
  'dos en la cola: el bot los junta, abre el hilo con los dos, el cypher y la hoja, y vacía la cola');
  ok(bandeja.filter((x) => x[2] === 'busco' && x[3].includes('rival')).length === 2, 'los dos se enteran por la campana (también quien buscó desde la página)');
  const vb = BB.ver(o, A, T0 + 730000);
  ok(vb.yo === '' && vb.ult && vb.ult.rival === 'Zurdo' && /discord\.com\/channels\//.test(vb.ult.hilo), 'la página: «te encontramos rival», con el link al hilo');
  ok(nuevos.some((x) => x.metodo === 'PATCH' && x.u.startsWith('/channels/' + BB.CANAL + '/messages/')), 'el panel se pone al día');
  for (let k = 0; k < BB.DIA_MAX; k++) { BB.entrar(o, { quien: X, modo: 'voz' }, T0 + 800000 + k); BB.salir(o, { quien: X }); }
  ok(BB.entrar(o, { quien: X, modo: 'voz' }, T0 + 900000).estado === 'tope', 'el tope: ' + BB.DIA_MAX + ' por día');
  ok(BB.salir(o, { quien: A }).estado === 'no_estaba', 'salir sin estar');
  // con las impoescritas prendidas, «escrita» va a esa cola
  await ESC.rutaObjeto(o, '/escritas', { accion: 'prender' }, T0);
  r = BB.entrar(o, { quien: C, nombre: 'Sol', nivel: 990, modo: 'escrita' }, T0 + 950000);
  ok(r.modo === 'escrita' && r.estado === 'en_cola' && db.prepare('SELECT COUNT(*) AS n FROM escrita_cola WHERE quien = ?').get(C).n === 1
    && BB.ver(o, C, T0 + 950000).yo === 'escrita', '«escrita»: la cola de las impoescritas, y la página lo ve');
  ok(BB.salir(o, { quien: C }).estado === 'fuera' && !db.prepare('SELECT COUNT(*) AS n FROM escrita_cola').get().n, 'salir saca de las dos colas');
  BB.entrar(o, { quien: A, modo: 'voz' }, T0 + 960000);
  v = await BB.vuelta(o, T0 + 960000 + BB.COLA_MS + 1000);
  ok(!db.prepare('SELECT COUNT(*) AS n FROM busco_cola').get().n, 'la cola vence a los ' + BB.COLA_MS / 60000 + ' minutos');
  BB.olvidar(o, B);
  ok(!db.prepare('SELECT COUNT(*) AS n FROM busco_log WHERE quien = ?').get(B).n, '«olvidarme» se lleva lo suyo');

  // el Worker: los botones del panel y las rutas de la página
  const resp = [];
  globalThis.fetch = async (url, op = {}) => { resp.push({ u: String(url), cuerpo: op.body ? JSON.parse(op.body) : null }); return new Response('{}'); };
  const env = { AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: async (url, op) => {
    const ruta = '/' + String(url).split('https://avisos/')[1];
    return new Response(JSON.stringify((await BB.rutaObjeto(o, ruta, JSON.parse(op.body || '{}'), T0 + 9e6)) || { error: 'ruta' }));
  } }) } };
  const esperas = [];
  const ctx = { waitUntil: (p) => esperas.push(p) };
  const H = { persona: async (id) => (id === X ? {} : { aka: 'Nube', rg: 'B' }), nivel: async (id) => (id === A ? 1060 : null) };
  const btn = (q, cid) => ({ application_id: 'app', token: 'tok', member: { user: { id: q, username: 'u' } }, data: { custom_id: cid } });
  let w = JSON.parse(await BB.componente(btn(A, 'bb:voz'), env, ctx, H).text());
  await Promise.all(esperas.splice(0));
  ok(w.type === 5 && (w.data.flags & V.EFIMERO) && JSON.stringify(resp.slice(-1)[0].cuerpo).includes('Estás en la cola'), '«Batalla de voz»: «pensando…» y después «estás en la cola»');
  const sesionDe = async (env_, req) => req.headers.get('x-yo') || '';
  const pedir = (ruta, metodo, yo, cuerpo) => new Request('https://w' + ruta, { method: metodo, headers: Object.assign({ 'content-type': 'application/json' }, yo ? { 'x-yo': yo } : {}),
    body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  let j = await (await BB.ruta(pedir('/busco', 'GET', A), env, false, sesionDe, H)).json();
  ok(j.on && j.yo === 'voz' && j.voz === 1, 'la página: GET /busco con la sesión dice que estás en la cola');
  ok((await BB.ruta(pedir('/busco/entrar', 'POST', '', { modo: 'voz' }), env, false, sesionDe, H)).status === 401, 'entrar sin sesión: 401');
  ok((await BB.ruta(pedir('/busco/entrar', 'POST', X, { modo: 'voz' }), env, false, sesionDe, H)).status === 403, 'sin AKA en la Liga: «verifícate»');
  ok((await BB.ruta(pedir('/busco/ciclo', 'POST', '', { accion: 'apagar' }), env, false, sesionDe, H)).status === 403, 'lo del ciclo sin la clave: 403');
  j = await (await BB.ruta(pedir('/busco/salir', 'POST', A), env, false, sesionDe, H)).json();
  ok(j.estado === 'fuera', 'salir desde la página');
}

console.log(fallas ? `\n  🔴 busco: ${fallas} mal, ${bien} bien\n` : `\n  ✅ busco: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
