/**
 * Las pruebas de lo de Mods sobre una persona y sobre un aviso (bot/mods_accion.js): silenciar, quitar una foto o una frase,
 * y pausar el aviso de un evento. Con el objeto entero y su SQLite de verdad.
 *
 *     node bot/mods_accion_prueba.mjs
 */
import * as A from './avisos.js';
import * as MA from './mods_accion.js';

let buenas = 0, malas = 0;
const ok = (c, t, x = '') => { if (c) buenas++; else malas++; console.log(`  ${c ? '✓' : '✗'} ${t}${c ? '' : '  ' + x}`); };
const DIA = 86400000;
const [ANA, MOD, OTRO] = ['100000000000000001', '100000000000000005', '100000000000000006'];

// ═══ la ruta: quién puede ════════════════════════════════════════════════════
{
  const visto = [];
  const real = globalThis.fetch;
  let quien = ANA, permiso = false;
  globalThis.fetch = async (u) => (/oauth2\/@me$/.test(String(u)) ? new Response(JSON.stringify({ application: { id: A.APP_ID }, user: { id: quien, username: 'x' } })) : new Response('{}', { status: 404 }));
  const env = { KV: { get: async () => null, put: async () => {} }, AVISOS: { idFromName: () => 1, get: () => ({ fetch: async (u, x) => {
    const r = new URL(typeof u === 'string' ? u : u.url).pathname;
    if (r === '/rol-de') return new Response(JSON.stringify({ roles: permiso ? ['moderador'] : [], tabla: null }));
    if (r === '/mods-accion') visto.push(JSON.parse(x.body));
    return new Response('{"ok":true}');
  } }) } };
  const pedir = async (b) => (await A.rutaAvisos(new Request('https://x/avisos/mods', { method: 'POST', body: JSON.stringify(Object.assign({ token: 'abcdefghijklmnop' }, b)),
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '1.1.1.1' } }), env, '/avisos/mods')).status;
  let s = await pedir({ que: 'silencio', accion: 'poner', k: 'ana', dias: 7 });
  ok(s === 403 && !visto.length, 'sin permiso, 403 y no llega al objeto', String(s));
  permiso = true;
  s = await pedir({ que: 'silencio', accion: 'poner', k: 'ana', dias: 7 });
  ok(s === 200 && visto.length === 1 && visto[0].rol === 'liga' && visto[0].quien === ANA && visto[0].dias === 7, 'con el permiso de los reportes, sí, y va quién lo hizo', s + JSON.stringify(visto));
  quien = A.DUENO; permiso = false;
  s = await pedir({ que: 'aviso', accion: 'ver', ids: ['a:1500000000000000001'], rol: 'x', quien: '1' });
  ok(s === 200 && visto[1] && visto[1].rol === 'dlx' && visto[1].quien === A.DUENO, 'Dlx, como Dlx: el rol y la cuenta no se toman del pedido', s + JSON.stringify(visto[1]));
  ok(await pedir({ que: 'borrar', k: 'ana' }) === 400 && await pedir({ que: 'foto', k: '../x' }) === 400 && await pedir({ que: 'foto', com: 'x' }) === 400, 'lo que no existe o viene mal, 400');
  globalThis.fetch = real;
}

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec(t0, ...ps) {
    const t = String(t0).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const x = st.run(...ps);
    return { toArray: () => [], rowsWritten: Number(x.changes) };
  } };
  const KV = { ['d:' + ANA]: 'ana', ['d:' + MOD]: 'mod' }, puesto = {};
  let alarma = null;
  const o = new A.Avisos({ storage: { sql, setAlarm(t) { alarma = t; }, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() },
    { KV: { get: async (k) => KV[k] || null, put: async (k, v) => { puesto[k] = v; } } });
  await new Promise((z) => setTimeout(z, 5));
  const ahora = Date.now();
  for (const [id, k] of [[ANA, 'ana'], [MOD, 'mod'], [OTRO, 'otro']]) sql.exec('INSERT INTO idk (id, k, t) VALUES (?, ?, ?)', id, k, ahora);
  o.rolesV2();
  const filas = (t, ...p) => sql.exec(t, ...p).toArray();
  o.rolesPanelDe = (id) => (id === A.DUENO ? ['owner'] : id === MOD ? ['moderador'] : []);
  const H = { DUENO: A.DUENO, despertar: (t) => o.despertar(t) };
  const mod = (x) => MA.hacer(o, Object.assign({ quien: OTRO, rol: 'liga', k: 'ana' }, x), H, ahora);
  const dlx = (x) => MA.hacer(o, Object.assign({ quien: A.DUENO, rol: 'dlx', k: 'ana' }, x), H, ahora);
  const log = () => filas('SELECT quien, rol, que, antes, despues FROM socio_log ORDER BY rowid DESC LIMIT 1')[0] || {};
  const post = (ruta, b) => o.fetch(new Request('https://avisos' + ruta, { method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } }));

  // 🔇 silenciar
  let r = await mod({ que: 'persona' });
  ok(r.ok && !r.silencio && !r.foto.mods && !r.frase.txt, 'mirar no cambia nada', JSON.stringify(r));
  ok((await mod({ que: 'silencio', accion: 'poner', dias: 3 })).error === 'datos' && (await mod({ que: 'silencio', accion: 'poner', k: 'nadie', dias: 7 })).error === 'sin_cuenta', 'sólo 1, 7 o 30 días, y a alguien con cuenta');
  r = await mod({ que: 'silencio', accion: 'poner', dias: 7 });
  ok(r.ok && r.silencio.hasta === ahora + 7 * DIA && MA.silenciado(o, ANA, ahora) === ahora + 7 * DIA && !MA.silenciado(o, ANA, ahora + 8 * DIA), 'queda en silencio 7 días y se vence solo', JSON.stringify(r));
  ok(log().quien === OTRO && log().rol === 'liga' && /silencia a/.test(log().que) && log().despues === '7 días', 'en el registro, con quién lo hizo', JSON.stringify(log()));
  ok(filas("SELECT titulo FROM bandeja WHERE quien = ? AND tipo = 'socio'", A.DUENO).length === 1, 'y a Dlx le llega a la campana si lo hizo otra persona');
  let j = await (await post('/comentar', { quien: ANA, k: 'ana', pub: { id: 'abcdefabcdef' }, tx: 'hola', resp: '' })).json();
  ok(j.error === 'silenciado' && j.hasta === ahora + 7 * DIA, 'no puede comentar, y se le dice hasta cuándo', JSON.stringify(j));
  j = await (await post('/perfil-mio', { quien: ANA, de: 'ana', frase: 'otra cosa' })).json();
  ok(j.error === 'silenciado', 'ni cambiar su frase', JSON.stringify(j));
  r = await mod({ que: 'silencio', accion: 'quitar' });
  j = await (await post('/comentar', { quien: ANA, k: 'ana', pub: { id: 'abcdefabcdef' }, tx: 'hola', resp: '' })).json();
  ok(r.ok && !r.silencio && j.ok, 'deshacer: vuelve a comentar', JSON.stringify(j));
  ok((await mod({ que: 'silencio', accion: 'quitar' })).error === 'ya_no', 'y no se deshace dos veces');
  // desde el comentario
  const com = filas('SELECT id FROM comentario LIMIT 1')[0].id;
  r = await mod({ que: 'silencio', accion: 'poner', dias: 1, k: undefined, com });
  ok(r.ok && MA.silenciado(o, ANA, ahora), 'y desde un comentario suyo');
  await mod({ que: 'silencio', accion: 'quitar' });
  // a quién no
  ok((await mod({ que: 'silencio', accion: 'poner', dias: 7, k: 'mod' })).error === 'staff' && (await dlx({ que: 'silencio', accion: 'poner', dias: 7, k: 'mod' })).ok, 'a quien tiene un rol en la página, sólo Dlx');
  ok((await mod({ que: 'silencio', accion: 'poner', dias: 7, k: 'otro' })).error === 'tuyo', 'nadie se silencia solo');
  sql.exec('INSERT OR REPLACE INTO idk (id, k, t) VALUES (?, ?, ?)', A.DUENO, 'dlx', ahora);
  ok((await mod({ que: 'foto', accion: 'quitar', k: 'dlx' })).error === 'staff', 'y a Dlx, nadie');

  // 📷 la foto
  const pedidas = []; o.redibujarFoto = async (q) => { pedidas.push(q); };
  r = await mod({ que: 'foto', accion: 'quitar' });
  ok(r.ok && r.foto.mods && r.foto.oculta && filas('SELECT 1 FROM foto_oculta WHERE quien = ?', ANA).length && pedidas[0] === ANA, 'quitar la foto: se oculta (no se borra) y sus cartas se piden de nuevo', JSON.stringify(r));
  j = await (await post('/mi-foto', { quien: ANA, ocultar: false })).json();
  ok(j.error === 'foto_mods' && filas('SELECT 1 FROM foto_oculta WHERE quien = ?', ANA).length, 'la persona no la vuelve a mostrar por su cuenta', JSON.stringify(j));
  r = await mod({ que: 'foto', accion: 'poner' });
  ok(r.ok && !r.foto.oculta && !filas('SELECT 1 FROM foto_oculta').length, 'deshacer: vuelve tal cual');
  sql.exec('INSERT INTO foto_oculta (quien, t) VALUES (?, 1)', ANA);
  await mod({ que: 'foto', accion: 'quitar' }); await mod({ que: 'foto', accion: 'poner' });
  ok(filas('SELECT 1 FROM foto_oculta WHERE quien = ?', ANA).length === 1, 'si la persona ya la tenía oculta, deshacer no se la muestra');

  // 💬 la frase
  ok((await mod({ que: 'frase', accion: 'quitar' })).error === 'ya_no', 'sin frase no hay nada que quitar');
  await post('/perfil-mio', { quien: ANA, de: 'ana', frase: 'Vengo a ganar' });
  r = await mod({ que: 'frase', accion: 'quitar' });
  ok(r.ok && r.frase.txt === '' && r.frase.mods.txt === 'Vengo a ganar' && log().antes === 'Vengo a ganar', 'quitar la frase: se vacía y queda guardada', JSON.stringify(r));
  r = await mod({ que: 'frase', accion: 'poner' });
  ok(r.ok && r.frase.txt === 'Vengo a ganar' && !r.frase.mods, 'deshacer: vuelve la misma');
  await mod({ que: 'frase', accion: 'quitar' });
  await post('/perfil-mio', { quien: ANA, de: 'ana', frase: 'Una nueva' });
  ok((await mod({ que: 'frase', accion: 'poner' })).error === 'otra' && filas('SELECT frase FROM perfil_mio WHERE quien = ?', ANA)[0].frase === 'Una nueva', 'si ya escribió otra, no se pisa');

  // ⏸ el aviso de un evento
  const EV = '1500000000000000001', OT = '1500000000000000002', ini = ahora + 2 * 3600000;
  const cu = (id, t) => JSON.stringify({ v: 1, tipo: 'evento', id, t, sv: 'FFA', ini, url: 'https://discord.com/channels/1/2/' + id });
  const av = (id, est, base = id) => sql.exec('INSERT INTO avisos (id, sv, cuerpo, desde, hasta, creado, estado) VALUES (?, ?, ?, ?, ?, ?, ?)', id, 'FFA', cu(base, 'NOCHE DE PRUEBA'), ahora + 60000, ini, ahora, est);
  av(EV, 1); av(EV + ':antes', 0, EV); av(OT, 0); av(OT + ':antes', 0, OT);
  const est = (id) => filas('SELECT estado FROM avisos WHERE id = ?', id)[0].estado;
  const a = (accion, id = EV) => mod({ que: 'aviso', accion, ids: ['12', 'a:' + id], k: undefined });
  r = await a('ver');
  ok(r.ok && r.n === 'NOCHE DE PRUEBA' && !r.pausado && r.esperan.join() === 'antes', 'dice qué falta salir', JSON.stringify(r));
  r = await a('pausar');
  ok(r.ok && r.pausado && est(EV + ':antes') === A.NO_SALIO && est(EV) === 1 && MA.avisoPausado(o, EV), 'pausar: el que faltaba no sale, el que ya salió queda como estaba', JSON.stringify(r));
  ok(est(OT) === 0 && est(OT + ':antes') === 0 && !o.pausada(), 'los demás eventos y la campana siguen igual');
  ok(MA.NO_SALIO === A.NO_SALIO && (await a('pausar')).error === 'ya_no' && (await mod({ que: 'aviso', accion: 'pausar', ids: ['12'] })).error === 'datos', 'una vez, y con su anuncio');
  alarma = null;
  r = await a('reanudar');
  ok(r.ok && !r.pausado && est(EV + ':antes') === 0 && alarma, 'deshacer: vuelve a la cola y la alarma se arma');
  await a('pausar'); sql.exec('UPDATE avisos SET estado = 2 WHERE id = ?', EV + ':antes');
  await a('reanudar');
  ok(est(EV + ':antes') === 2, 'uno que se canceló mientras tanto no vuelve');
  sql.exec('UPDATE avisos SET cuerpo = ? WHERE id = ?', JSON.stringify({ tipo: 'evento', t: 'X', ini: ahora - 1000 }), OT);
  ok((await a('pausar', OT)).error === 'empezo' && (await a('ver', '1500000000000000009')).error === 'no_esta', 'el que ya empezó no se pausa');

  // 🚦 el tope del día frena lo nuevo, nunca un deshacer
  await dlx({ que: 'silencio', accion: 'poner', dias: 1 });
  const tope = o.cuentaCambio; o.cuentaCambio = () => false;
  ok((await dlx({ que: 'foto', accion: 'quitar' })).error === 'tope' && (await dlx({ que: 'silencio', accion: 'quitar' })).ok, 'con el tope del día lleno no se hace otra cosa, pero sí se deshace');
  o.cuentaCambio = tope;

  // 🗑️ olvidar, mudar, limpiar
  ok(MA.TABLAS_QUIEN.every((t) => filas(`PRAGMA table_info(${t})`).some((c) => c.name === 'quien')), 'lo que muda de cuenta tiene `quien`');
  await mod({ que: 'silencio', accion: 'poner', dias: 30 });
  MA.olvidar(o, ANA, ahora);
  ok(MA.silenciado(o, ANA, ahora), 'borrar los datos no levanta un silencio que sigue corriendo');
  MA.limpiar(o, ahora + 31 * DIA);
  ok(!filas('SELECT 1 FROM silencio WHERE quien = ?', ANA).length && !filas('SELECT 1 FROM aviso_pausado').length, 'y lo vencido se borra solo');
}
console.log(`\n  ${malas ? '✗' : '✓'} mods_accion: ${buenas} bien, ${malas} mal`);
process.exit(malas ? 1 : 0);
