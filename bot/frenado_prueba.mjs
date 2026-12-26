// 🧊 La prueba de los que se frenan (26/12/2026), sobre el objeto de verdad (SQLite de Node), sin red: la clave del ciclo, la memoria,
// quién ve la lista, «Ya le escribí» y deshacerlo, si escribir sirve, y que no salga ni un Discord ID ni una huella.
//
//     node bot/frenado_prueba.mjs
import * as F from './frenado.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); }
};
const H = (n) => 'p' + String(n).repeat(16);
const mem = (i, k, a, v = '') => ({ i, k, ult: '2026-12-01', a, v, m: i - 1 });
const it = (i, x = {}) => Object.assign({ i, t: 'p', n: 'Ana', u: 'ana.mc', sv: 'DDS', otros: ['FFA'], paro: ['DDS'], en_sv: 6, de_sv: 9, peso: 7, ritmo: 2, lleva: 24,
  ult: '2026-12-01', a: '2026-12-25', msg: 'Hola Ana, ¿cómo estás?' }, x);
const paq = (x = {}) => Object.assign({ t: '2026-12-26', xs: [it(1), it(2, { t: 's', n: '', u: '', sv: 'URBF', paro: [] })], volv: [],
  mem: [mem(1, H(1), '2026-12-25'), mem(2, 'sURBF', '2026-12-25')] }, x);

// ── lo puro ──
ok(F.limpio(paq()) && F.limpio(paq()).xs.length === 2, 'lo que manda el ciclo entra entero');
ok(F.limpio(null) === null && F.limpio({ t: 'hoy', xs: [], volv: [], mem: [] }) === null && F.limpio(paq({ mem: null })) === null, 'lo mal escrito no entra');
ok(F.limpio(paq({ mem: [mem(1, H(1), '2026-12-25'), mem(2, 'cualquiera', '2026-12-25')] })) === null, 'una memoria a medias se rechaza entera: avisaría dos veces');
const sucio = F.limpio(paq({ xs: [it(1, { n: 'Ana <@123456789012345678>', msg: 'hola 123456789012345678 @everyone' }), it(9)] }));
ok(sucio.xs.length === 1 && !/[0-9]{15}|[<>@]/.test(JSON.stringify(sucio.xs)), 'ni un ID, ni una mención, ni un aviso que no está en la memoria', sucio.xs);

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const A = await import('./avisos.js');
  const db = new DatabaseSync(':memory:');
  let filas = 0;
  const sql = { exec(q, ...ps) {
    const t = String(q).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); filas += rows.length; return { toArray: () => rows, rowsWritten: 0 }; }
    const r = st.run(...ps);
    return { toArray: () => [], rowsWritten: Number(r.changes) };
  } };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() }, { KV: { get: async () => null } });
  await new Promise((r) => setTimeout(r, 5));
  const pedir = async (ruta, d) => { const r = await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d), headers: { 'content-type': 'application/json' } })); return { e: r.status, j: await r.json() }; };
  const ver = (roles) => o.panelDueno({ roles, quien: '700000000000000001' }).frenado;

  ok(ver(['owner']) === null, 'antes de la primera vuelta del ciclo, nada (y la página no muestra el filtro)');
  let r = await pedir('frenado-ciclo', { leer: true });
  ok(r.e === 200 && Array.isArray(r.j.mem) && !r.j.mem.length, 'la memoria empieza vacía');
  r = await pedir('frenado-ciclo', { t: 'x' });
  ok(r.e === 400 && ver(['owner']) === null, 'algo mal escrito da error y no pisa nada');
  r = await pedir('frenado-ciclo', paq());
  ok(r.e === 200 && r.j.n === 2, 'la lista entra', r);
  r = await pedir('frenado-ciclo', { leer: true });
  ok(r.j.mem.length === 2 && r.j.mem[0].k === H(1), 'y el ciclo lee su memoria');

  // 🔐 quién la ve
  ok(ver(['owner']).xs.length === 2 && ver(['admin']).xs.length === 2 && ver(['moderador']).xs.length === 2, 'Dlx, Admin y Moderador la ven');
  ok(ver(['asistente']) === null, 'quien no ve los reportes, no');
  ok(A.permisoDeCaso('o1').join() === 'reportes', '«lo está viendo» de estos casos pide el mismo permiso');
  ok(!/p[0-9a-f]{16}|[0-9]{15}/.test(JSON.stringify(ver(['owner']))) && !('mem' in ver(['owner'])), 'a la página no va la memoria, ni una huella, ni un ID', ver(['owner']));
  filas = 0; F.panel(o);
  ok(filas <= 1, 'abrir la lista lee una sola fila', filas);

  // ✋ «Ya le escribí»
  r = await pedir('dueno-frenado', { i: 7, por: '700000000000000001' });
  ok(r.j.error === 'no_esta', 'un aviso que no existe');
  r = await pedir('dueno-frenado', { i: 1, por: '700000000000000001' });
  ok(r.j.ok && r.j.frenado.xs.map((x) => x.i).join() === '2' && r.j.frenado.esc[0].n === 'Ana', 'se va de la lista y queda en «Ya les escribieron»', r.j);
  await pedir('frenado-ciclo', paq());
  ok(ver(['owner']).xs.map((x) => x.i).join() === '2', 'y la vuelta que sigue del ciclo no lo trae de nuevo');
  r = await pedir('dueno-frenado', { i: 1, no: true, por: '700000000000000001' });
  ok(r.j.frenado.xs.length === 2 && !r.j.frenado.esc.length, 'deshacer lo devuelve');
  await pedir('dueno-frenado', { i: 1, por: '700000000000000001' });

  // 🔁 volvió, y un silencio nuevo es otro aviso
  const dia = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(Date.now() + n * 86400000));
  await pedir('frenado-ciclo', paq({ xs: [it(3, { a: dia(30) })], volv: [{ i: 1, n: 'Ana', sv: '', a: '2026-12-25', v: dia(2) }, { i: 2, n: '', sv: 'URBF', a: '2026-12-25', v: dia(3) }],
    mem: [mem(1, H(1), '2026-12-25', dia(2)), mem(2, 'sURBF', '2026-12-25', dia(3)), mem(3, H(1), dia(30)), mem(4, H(2), '2026-12-25', '2026-12-20')] }));
  const p = ver(['owner']);
  ok(p.xs.map((x) => x.i).join() === '3', 'si se frena otra vez, sale de nuevo aunque ya se le haya escrito', p.xs);
  ok(JSON.stringify(p.num) === JSON.stringify({ escritos: 1, volvieron: 1, sin: 2, solos: 1 }), 'a uno se le escribió y volvió; otro volvió solo; el que ya había vuelto al avisar no cuenta', p.num);
  ok(p.volv[0].sv === 'URBF' && p.volv[0].esc === false && p.volv[1].esc === true, 'los que volvieron, y a cuál se le escribió', p.volv);

  // 🌐 las rutas del Worker: la del ciclo pide su clave; la del Dashboard, sesión
  const llego = [], tok = 'x'.repeat(30), OTRO = '700000000000000009';
  let quien = OTRO, roles = [];
  const env = { DISCORD_TOKEN: tok, AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
    const s = String(u);
    if (s.endsWith('/sesion/quien')) return new Response(JSON.stringify({ quien }));
    if (s.endsWith('/rol-de')) return new Response(JSON.stringify({ roles }));
    if (s.endsWith('/uso')) return new Response('{"ok":true}');
    llego.push([s, op && op.body]);
    return new Response('{"ok":true}');
  } }) } };
  const puerta = async (ruta, cuerpo, h) => (await A.rutaAvisos(new Request('https://x' + ruta, { method: 'POST', body: JSON.stringify(cuerpo), headers: h || {} }), env, ruta)).status;
  const ses = { 'x-lg-ses': 'b'.repeat(40) }, D = '/avisos/dueno/frenado';
  const e1 = [await puerta('/avisos/frenado-ciclo', { leer: true }), await puerta('/avisos/frenado-ciclo', { leer: true }, { 'x-lg-ciclo': 'mala' }),
    await puerta(D, { i: 1 }), await puerta(D, { i: 'uno' }, ses), await puerta(D, { i: 1 }, ses)];
  roles = ['asistente'];
  e1.push(await puerta(D, { i: 1 }, ses));
  ok(e1.join() === '404,404,401,400,403,403' && !llego.length, 'sin la clave no existe; sin sesión 401; lo raro 400; sin rol o Asistente, 403: nada llega al objeto', e1);
  roles = ['moderador'];
  const e2 = [await puerta(D, { i: 1, por: 'yo', x: 1 }, ses), await puerta('/avisos/frenado-ciclo', { leer: true }, { 'x-lg-ciclo': await A.claveCiclo(tok) })];
  ok(e2.join() === '200,200' && llego.length === 2 && llego[0][1] === JSON.stringify({ i: 1, por: OTRO }), 'un Moderador pasa, y quién es lo dice la sesión', llego);
  const fs = await import('node:fs');
  const w = fs.readFileSync(new URL('./paginas/_worker.js', import.meta.url), 'utf8'), dep = fs.readFileSync(new URL('./desplegar.py', import.meta.url), 'utf8');
  ok(/'\/api\/avisos\/dueno\/frenado': 'POST'/.test(w) && !/\/api\/avisos\/frenado-ciclo/.test(w), 'la página llega a «Ya le escribí» y no a la ruta del ciclo');
  ok(/'frenado\.js'/.test(dep), 'el desplegador sube el módulo');
}
console.log(fallas ? '🔴 frenado_prueba: ' + fallas + ' mal, ' + bien + ' bien' : '✅ frenado_prueba: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
