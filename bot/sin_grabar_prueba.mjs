// 🎙️ La prueba de los eventos sin grabar en Pendientes (26/12/2026), sobre el objeto de verdad (SQLite de Node), sin red: la clave del ciclo,
// lo que se entregó tarde, el motivo del grabador, quién ve la lista y «Listo».
//
//     node bot/sin_grabar_prueba.mjs
import * as S from './sin_grabar.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra) : '')); }
};
const G = '900000000000000001', C = '910000000000000001', I = (n) => '92000000000000000' + n, H = 3600000;
const hoy = Date.now(), dia = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(hoy + n * 24 * H));
const it = (n, x = {}) => Object.assign({ i: I(n), sv: 'FDS', g: G, c: C, n: '5 VIDAS', dia: dia(-1), h: hoy - 20 * H, por: 'sin causa conocida', s: true }, x);
const paq = (xs, dias = [dia(-3), dia(-2), dia(-1)]) => ({ t: hoy, dias, xs });

ok(S.limpio(paq([it(1)])).xs.length === 1, 'lo del ciclo entra');
{
  let F = { t: 1, xs: [], no: [{ g: G, desde: hoy - H, hasta: hoy, por: 'poca gente' }], ok: {} }, guardo = 0;
  const o = { leer: () => F, guardar: () => { guardo += 1; } };
  const r = S.ciclo(o, { leer: true }, hoy);
  ok(r.ok && r.no.length === 1 && r.no[0].por === 'poca gente' && !guardo, 'preguntar los motivos los devuelve y no escribe nada', r);
}
ok([null, {}, { t: 1, dias: [dia(0)], xs: [] }, { t: hoy, dias: ['ayer'], xs: [] }, { t: hoy, dias: [], xs: [] }].every((d) => S.limpio(d) === null), 'lo mal escrito no entra');
const sucio = S.limpio(paq([it(1, { n: 'Copa <@123456789012345678>', por: 'x 123456789012345678 @everyone' }), it(2, { dia: dia(-9) }), it(3, { i: 'x' })]));
ok(sucio.xs.length === 1 && !/[0-9]{15}|[<>@]/.test(sucio.xs[0].n + sucio.xs[0].por), 'ni una mención, ni un ID en los textos, ni un día que no es', sucio.xs);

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
    return { toArray: () => [], rowsWritten: Number(st.run(...ps).changes) };
  } };
  const red = [], fetchReal = globalThis.fetch;
  globalThis.fetch = async (u) => { red.push(String(u)); return new Response('{}'); };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() }, { KV: { get: async () => null } });
  await new Promise((r) => setTimeout(r, 5));
  red.length = 0;
  const pedir = async (ruta, d) => { const r = await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d), headers: { 'content-type': 'application/json' } })); return { e: r.status, j: await r.json() }; };
  const ver = (roles) => o.panelDueno({ roles, quien: '700000000000000001' }).sin_grabar;

  ok(ver(['owner']) === null, 'antes de la primera lista, nada (y la página no muestra el filtro)');
  let r = await pedir('sin-grabar-ciclo', { t: 'x' });
  ok(r.e === 400 && ver(['owner']) === null, 'algo mal escrito da error y no pisa nada');
  r = await pedir('sin-grabar-ciclo', paq([it(1), it(2, { por: 'ULAYA la grabó y la entrega nunca llegó', s: false, h: hoy - 10 * H })]));
  ok(r.e === 200 && r.j.n === 2, 'la lista de la noche entra', r);
  ok(ver(['owner']).xs.map((x) => x.i).join() === [I(2), I(1)].join() && ver(['owner']).xs[0].link === `https://discord.com/channels/${G}/${C}/${I(2)}`, 'lo más nuevo primero, con el link de su llave', ver(['owner']));
  ok(ver(['admin']).xs.length === 2 && ver(['moderador']).xs.length === 2 && ver(['asistente']) === null, 'la ve quien ve los reportes');
  ok(A.permisoDeCaso('g' + I(1)).join() === 'reportes', '«lo está viendo» pide el mismo permiso');
  filas = 0; S.panel(o);
  ok(filas <= 1, 'abrir la lista lee una sola fila', filas);

  // ❔ el motivo del grabador, sólo donde el ciclo no sabía
  r = await pedir('sin-grabar-ciclo', { no: { g: G, desde: hoy - 20.5 * H, hasta: hoy - 19 * H, por: 'en la llamada había como mucho 2 personas' } });
  const m = new Map(ver(['owner']).xs.map((x) => [x.i, x.por]));
  ok(r.e === 200 && m.get(I(1)) === 'en la llamada había como mucho 2 personas' && /nunca llegó/.test(m.get(I(2))), 'el motivo del grabador completa la que no tenía causa y no pisa la otra', [...m]);
  ok((await pedir('sin-grabar-ciclo', { no: { g: 'x', desde: 1, hasta: 2, por: '' } })).e === 400, 'un motivo mal escrito, no');

  // ✋ «Listo», deshacer, y la lista del mediodía
  r = await pedir('dueno-sin-grabar', { i: I(9), por: '700000000000000001' });
  ok(r.j.error === 'no_esta', 'uno que no existe');
  r = await pedir('dueno-sin-grabar', { i: I(1), por: '700000000000000001' });
  ok(r.j.ok && r.j.sin_grabar.xs.map((x) => x.i).join() === I(2), '«Listo» lo saca', r.j);
  await pedir('sin-grabar-ciclo', paq([it(1), it(2), it(3)]));
  ok(ver(['owner']).xs.map((x) => x.i).sort().join() === [I(2), I(3)].join(), 'y la vuelta que sigue no lo trae de nuevo');
  r = await pedir('dueno-sin-grabar', { i: I(1), no: true, por: '700000000000000001' });
  ok(r.j.sin_grabar.xs.length === 3, 'deshacer lo devuelve');
  await pedir('sin-grabar-ciclo', paq([it(3)]));
  ok(ver(['owner']).xs.map((x) => x.i).join() === I(3), 'lo que se entregó de madrugada sale solo');
  await pedir('sin-grabar-ciclo', paq([], [dia(0)]));
  ok(ver(['owner']).xs.length === 1, 'lo de días que ya no se miran queda esperando');
  ok(!red.length, '🔴 y nada de esto manda un mensaje', red);
  globalThis.fetch = fetchReal;

  // 🌐 las rutas del Worker: la del ciclo pide su clave; la del Dashboard, sesión y permiso
  const llego = [], tok = 'x'.repeat(30), OTRO = '700000000000000009';
  let roles = [];
  const env = { DISCORD_TOKEN: tok, AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
    const s = String(u);
    if (s.endsWith('/sesion/quien')) return new Response(JSON.stringify({ quien: OTRO }));
    if (s.endsWith('/rol-de')) return new Response(JSON.stringify({ roles }));
    if (s.endsWith('/uso')) return new Response('{"ok":true}');
    llego.push([s, op && op.body]);
    return new Response('{"ok":true}');
  } }) } };
  const puerta = async (ruta, cuerpo, h) => (await A.rutaAvisos(new Request('https://x' + ruta, { method: 'POST', body: JSON.stringify(cuerpo), headers: h || {} }), env, ruta)).status;
  const ses = { 'x-lg-ses': 'b'.repeat(40) }, D = '/avisos/dueno/sin-grabar', K = '/avisos/sin-grabar-ciclo';
  const e1 = [await puerta(K, paq([])), await puerta(K, paq([]), { 'x-lg-ciclo': 'mala' }), await puerta(D, { i: I(1) }), await puerta(D, { i: 1 }, ses), await puerta(D, { i: I(1) }, ses)];
  roles = ['asistente'];
  e1.push(await puerta(D, { i: I(1) }, ses));
  ok(e1.join() === '404,404,401,400,403,403' && !llego.length, 'sin la clave no existe; sin sesión 401; lo raro 400; sin permiso 403: nada llega al objeto', e1);
  roles = ['moderador'];
  const e2 = [await puerta(D, { i: I(1), por: 'yo', x: 1 }, ses), await puerta(K, paq([]), { 'x-lg-ciclo': await A.claveCiclo(tok) })];
  ok(e2.join() === '200,200' && llego.length === 2 && llego[0][1] === JSON.stringify({ i: I(1), por: OTRO }), 'un Moderador pasa, y quién es lo dice la sesión', llego);
  const fs = await import('node:fs');
  const lee = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
  ok(/'\/api\/avisos\/dueno\/sin-grabar': 'POST'/.test(lee('./paginas/_worker.js')) && !/\/api\/avisos\/sin-grabar-ciclo/.test(lee('./paginas/_worker.js')), 'la página llega a «Listo» y no a la ruta del ciclo');
  ok(/'sin_grabar\.js'/.test(lee('./desplegar.py')), 'el desplegador sube el módulo');
}
console.log(fallas ? '🔴 sin_grabar_prueba: ' + fallas + ' mal, ' + bien + ' bien' : '✅ sin_grabar_prueba: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
