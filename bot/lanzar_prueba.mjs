// 🚀 La prueba de «Lanzar» (26/12/2026, Dlx: «quiero lanzarlo ya manualmente como lo hago, sin la necesidad de ti»): que un video salga una
// sola vez en cada red aunque haya dos toques, dos admins, un reintento o un robot en el medio; los permisos; la hora del este; lo que hace
// el vigía cuando GitHub no contesta; y el video subido en partes. Nada sale a internet: GitHub, R2 y Discord son de mentira.
// node bot/lanzar_prueba.mjs
import * as A from './avisos.js';
import * as L from './lanzar.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 700) : '')); }
};
const ADMIN = '111111111111111111', ADMIN2 = '222222222222222222', MOD = '333333333333333333', NADIE = '999999999999999999', D = A.DUENO, MIN = 60000;

// ── la hora del este ──
ok(new Date(L.momento('2026-12-27', '18:30')).toISOString() === '2026-12-27T23:30:00.000Z' && new Date(L.momento('2027-07-01', '18:30')).toISOString() === '2027-07-01T22:30:00.000Z',
  'la hora se escribe en hora del este, en invierno y en verano');
ok(!L.momento('2026-12-27', '25:00') && !L.momento('mañana', '18:30') && !L.momento('2027-03-14', '02:30'), 'una hora que no existe no vale (ni la que se salta el cambio de hora)');
ok(L.nivel(['owner'], false) === 'owner' && L.nivel(['admin'], undefined) === 'admin' && L.nivel(['admin'], false) === '' && !L.nivel(['mod', 'asistente'], true) && !L.nivel([], true),
  'Dlx siempre; los admins si Dlx no se lo quitó; nadie más');
ok(!A.PERMISOS.lanzar && !A.PERMISOS_EDITABLES.includes('lanzar'), 'no está en la tabla de permisos: no se le puede dar a un moderador');

const { DatabaseSync } = await import('node:sqlite').catch(() => ({}));
if (!DatabaseSync) { console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba'); process.exit(fallas ? 1 : 0); }

const db = new DatabaseSync(':memory:');
const sql = { exec(q, ...ps) {
  const t = String(q).trim();
  if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
  const st = db.prepare(t);
  if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
  const r = st.run(...ps);
  return { toArray: () => [], rowsWritten: Number(r.changes) };
} };
const r2 = { partes: {}, borrados: [], listos: [] };
const CARTAS = {
  createMultipartUpload: async (k) => ({ uploadId: 'up-' + k }),
  resumeMultipartUpload: (k) => ({ uploadPart: async (n, b) => { (r2.partes[k] = r2.partes[k] || {})[n] = b.byteLength; return { partNumber: n, etag: 'e' + n }; },
    complete: async (ps) => { r2.listos.push([k, ps.map((p) => p.partNumber).join()]); }, abort: async () => { r2.borrados.push(k); } }),
  delete: async (k) => { r2.borrados.push(k); },
};
const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
  { KV: { get: async () => null }, CARTAS, GH_TOKEN: 'x', GH_REPO: 'a/b' });
await new Promise((r) => setTimeout(r, 5));
o.rolesPanelDe = (q) => ({ [ADMIN]: ['admin'], [ADMIN2]: ['admin'], [MOD]: ['mod'] }[q] || []);
let gh = 204;
const dis = [];
o.gh = async (ruta, op) => { dis.push(ruta + ' ' + JSON.parse(op.body).inputs.que); if (!gh) throw new Error('corte'); return { status: gh }; };

const et = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  .formatToParts(new Date(t)).map((x) => [x.type, x.value])); return { dia: `${p.year}-${p.month}-${p.day}`, hora: p.hour + ':' + p.minute, min: Number(p.hour) * 60 + Number(p.minute) }; };
let T = Date.now();
const HOY = et(T).dia, REDES6 = Object.fromEntries(L.REDES.map((r) => [r, { tope: r === 'facebook' ? 90 : 180, letras: r === 'x' ? 20 : 100, hoy: 0, por_dia: 10 }]));
const video = (n, x) => Object.assign({ v: 'ev/' + n, tipo: 'fila', t: 'Título ' + n, quien: 'A vs B', dura: 50, portada: '', ya: {}, no: {}, textos: {} }, x);
const cat = (x) => L.ciclo(o, { op: 'catalogo', c: Object.assign({ dia: HOY, redes: REDES6, videos: [], plan: [] }, x) }, T - 1000);
ok(!L.ciclo(o, { op: 'catalogo', c: { videos: 'x' } }).ok && !o.leer('lanzar_cat'), 'una lista rota no pisa la que hay');
cat({ videos: [video(1, { ya: { youtube: 'https://y' } }), video(2, { dura: 100 }), ...Array.from({ length: 20 }, (_, i) => video(i + 3)), { v: '../../x' }],
  plan: [{ dia: et(T + 1440 * MIN).dia, min: 720, red: 'x', v: 'ev/3' }, { dia: et(T + 1440 * MIN).dia, min: 720, red: 'tiktok', v: 'ev/4' }] });
let n = 0;
const nid = () => 'pedido-' + String(++n).padStart(4, '0');
const pide = (d, por = ADMIN) => L.accion(o, Object.assign({ por }, d), D, T);
const txt = (rs) => Object.fromEntries(rs.map((r) => [r, 'hola ' + r]));
const crea = (v, redes, mas, por) => pide(Object.assign({ op: 'crear', id: nid(), v, redes, ahora: true, textos: txt(redes) }, mas), por);
const est = (id) => Object.fromEntries(sql.exec('SELECT red, estado FROM lanzar_red WHERE id = ?', id).toArray().map((x) => [x.red, x.estado]));
const motor = (d) => L.ciclo(o, d, T);

// ── quién ──
for (const [q, nom] of [[NADIE, 'una cuenta cualquiera'], [MOD, 'un moderador'], ['', 'sin cuenta']]) ok((await pide({ op: 'ver' }, q)).estado === 403 && (await crea('ev/5', ['x'], {}, q)).estado === 403, nom + ': 403, ni ver ni lanzar');
ok((await pide({ op: 'ver' })).nivel === 'admin' && (await pide({ op: 'ver' }, D)).nivel === 'owner', 'Dlx y los admins, sí');
ok((await pide({ op: 'admins', si: false })).estado === 403, 'un admin no toca el interruptor');
await pide({ op: 'admins', si: false }, D);
ok((await pide({ op: 'ver' })).estado === 403 && (await pide({ op: 'ver' }, D)).admins === false, 'Dlx les quita el permiso y dejan de entrar');
await pide({ op: 'admins', si: true }, D);

// ── lanzar ahora, una sola vez ──
const P1 = nid(), cuerpo = { op: 'crear', id: P1, v: 'ev/1', redes: ['instagram', 'x', 'inventada'], ahora: true, textos: { instagram: 'uno', x: 'dos' } };
let r = await pide(cuerpo);
ok(r.ok && r.pedidos[0].id === P1 && r.pedidos[0].redes.length === 2 && dis.length === 1 && dis[0] === '/actions/workflows/lanzar.yml/dispatches cola' && r.tarda === 4,
  'queda guardado y dispara la tarea, sin decir qué video es', JSON.stringify([r.error, dis]));
ok(!/ev\/1|uno|pedido/.test(dis.join()), 'a GitHub (público) no le llega ni el video ni el texto');
r = await pide(cuerpo);
ok(r.ok && sql.exec('SELECT COUNT(*) AS n FROM lanzar').toArray()[0].n === 1 && dis.length === 1, 'el segundo toque es el mismo pedido');
ok(/ya está en camino en X/.test((await crea('ev/1', ['x', 'tiktok'], {}, ADMIN2)).error) && sql.exec('SELECT COUNT(*) AS n FROM lanzar').toArray()[0].n === 1, 'otro admin con el mismo video en la misma red: no, y no guarda la mitad');
ok(/ya salió en YouTube/.test((await crea('ev/1', ['youtube'])).error), 'donde ya salió, no');
ok(/hasta 90 segundos/.test((await crea('ev/2', ['facebook'])).error) && /entran 20/.test((await crea('ev/2', ['x'], { textos: { x: 'a'.repeat(21) } })).error)
  && /Falta el texto de Threads/.test((await crea('ev/2', ['threads'], { textos: {} })).error) && /ya no está en la lista/.test((await crea('ev/999', ['x'])).error), 'muy largo, texto de más, sin texto o un video que no está: lo dice');

// ── el motor ──
let q = motor({ op: 'leer', corrida: 'c1' }).pedidos;
ok(q.length === 1 && q[0].redes.join() === 'instagram,x' && q[0].textos.x === 'dos', 'el motor lee el pedido con sus textos');
ok(motor({ op: 'tomar', id: P1, red: 'x', corrida: 'c1' }).ok && motor({ op: 'tomar', id: P1, red: 'x', corrida: 'c1' }).ok && !motor({ op: 'tomar', id: P1, red: 'x', corrida: 'c2' }).ok,
  'cada red se la lleva una sola corrida');
ok(!motor({ op: 'robot', red: 'x', v: 'ev/1' }).ok && motor({ op: 'robot', red: 'tiktok', v: 'ev/1' }).ok, 'el robot no saca en esa red lo que está a mano; en otra, sí');
ok(/saliendo solo en TikTok/.test((await crea('ev/1', ['tiktok'])).error), 'y lo que el robot está sacando no se lanza a mano');
ok(/no se puede mover/.test((await pide({ op: 'mover', id: P1, ahora: true })).error), 'mientras sale no se mueve');
motor({ op: 'listo', id: P1, red: 'x', estado: 'salio', corrida: 'c1', pid: '9', link: 'https://x.com/a' });
motor({ op: 'listo', id: P1, red: 'instagram', estado: 'fallo', corrida: 'c1', error: 'La red no pudo leer el video.' });
r = (await pide({ op: 'ver' })).pedidos[0];
ok(r.redes[1].estado === 'salio' && r.redes[1].link === 'https://x.com/a' && /no pudo leer/.test(r.redes[0].error), 'se ve qué salió, con su enlace, y por qué no la otra', JSON.stringify(r.redes));
ok(!motor({ op: 'listo', id: P1, red: 'x', estado: 'fallo', corrida: 'c9' }).ok && est(P1).x === 'salio', 'otra corrida no borra lo que salió');
motor({ op: 'listo', id: P1, red: 'x', estado: 'salio', corrida: 'c1', link: 'javascript:alert(1)' });
ok((await pide({ op: 'ver' })).pedidos[0].redes[1].link === 'https://x.com/a', 'un enlace raro no entra');
ok(motor({ op: 'apartados' }).redes.x.includes('ev/1') && motor({ op: 'apartados' }).ratos.x[0][1] >= T + 59 * MIN, 'los robots saben qué salió a mano, y que esa hora ya está usada');

// ── reintentar ──
r = await pide({ op: 'reintentar', id: P1 }, ADMIN2);
ok(r.ok && est(P1).instagram === 'espera' && est(P1).x === 'salio' && motor({ op: 'leer', corrida: 'c3' }).pedidos[0].redes.join() === 'instagram', 'Reintentar va sólo a la que falló', r.error);
ok(/No hay nada para reintentar/.test((await pide({ op: 'reintentar', id: P1 })).error), 'dos toques en Reintentar: uno solo');
motor({ op: 'tomar', id: P1, red: 'instagram', corrida: 'c3' });
T += 11 * MIN; await L.vuelta(o, T);
ok(est(P1).instagram === 'mirar', 'si se cortó a mitad queda para mirar: pudo haber salido');
ok(/No hay nada/.test((await pide({ op: 'reintentar', id: P1 })).error) && /ya está en camino/.test((await crea('ev/1', ['instagram'])).error), 'y no se repite solo');
await pide({ op: 'aclarar', id: P1, red: 'instagram', salio: true });
ok(est(P1).instagram === 'salio', 'alguien miró y dice que salió');

// ── a una hora ──
const en = (m) => { const x = et(T + m * MIN); return { ahora: false, dia: x.dia, hora: x.hora }; };
dis.length = 0;
r = await crea('ev/3', ['x', 'threads'], en(40));
const P2 = 'pedido-' + String(n).padStart(4, '0');
ok(r.ok && dis.length === 0 && motor({ op: 'leer', corrida: 'c4' }).pedidos.length === 0, 'programado: no dispara todavía', r.error);
ok(!r.plan.some((x) => x.v === 'ev/3') && r.plan.some((x) => x.v === 'ev/4'), 'y el turno del robot con ese video ya no se muestra');
ok(/ya pasó/.test((await crea('ev/6', ['x'], en(-30))).error) && /14 días/.test((await crea('ev/6', ['x'], en(20 * 1440))).error), 'ni en el pasado ni a más de 14 días');
T += 30 * MIN; await L.vuelta(o, T); ok(dis.length === 0, 'diez minutos antes, nada');
T += 5 * MIN; await L.vuelta(o, T); await L.vuelta(o, T + 1000);
ok(dis.length === 1, 'cinco minutos antes la dispara, una vez', dis.join());
ok(motor({ op: 'leer', corrida: 'c5' }).pedidos.length === 1, 'el motor la lee antes de su hora para tenerla lista');
ok(!motor({ op: 'tomar', id: P2, red: 'x', corrida: 'c5' }).ok, 'pero no la puede sacar antes');
await pide({ op: 'mover', id: P2, ...en(60) });
T += 5 * MIN;
ok(motor({ op: 'tomar', id: P2, red: 'x', corrida: 'c5' }).por === 'movido', 'si la movieron mientras esperaba, no sale');
await pide({ op: 'cancelar', id: P2 });
ok(est(P2).x === 'cancelado' && !motor({ op: 'tomar', id: P2, red: 'x', corrida: 'c5' }).ok && motor({ op: 'robot', red: 'x', v: 'ev/3' }).ok, 'cancelada no sale, y vuelve a la fila del robot');

// ── GitHub no contesta ──
gh = 0; dis.length = 0;
r = await crea('ev/7', ['x']);
const P3 = 'pedido-' + String(n).padStart(4, '0');
ok(r.ok && r.github && est(P3).x === 'espera', 'si GitHub no contesta se dice, y el pedido queda');
gh = 204; T += MIN; await L.vuelta(o, T);
ok(dis.length === 2, 'el minuto siguiente se intenta otra vez');
for (let i = 0; i < 40; i++) { T += MIN; await L.vuelta(o, T); }
ok(dis.length === 4 && est(P3).x === 'fallo', 'tres intentos sin señales y se cierra como «no salió»', dis.length + ' ' + JSON.stringify(est(P3)));

// ── frenar al robot ──
await pide({ op: 'frenar', v: 'ev/8', redes: ['x'] });
ok(!motor({ op: 'robot', red: 'x', v: 'ev/8' }).ok && motor({ op: 'apartados' }).redes.x.includes('ev/8'), 'lo frenado no lo saca el robot');
r = await pide({ op: 'soltar', v: 'ev/8', redes: ['x'] });
ok(!r.frenados.length && motor({ op: 'robot', red: 'x', v: 'ev/8' }).ok, 'y soltarlo lo devuelve');

// ── el tope de la red ──
{
  const j = et(T); cat({ dia: j.dia, redes: Object.assign({}, REDES6, { threads: Object.assign({}, REDES6.threads, { hoy: 9 }) }), videos: Array.from({ length: 20 }, (_, i) => video(i + 3)) });
  const a = await crea('ev/9', ['threads']), b = await crea('ev/10', ['threads']);
  ok(a.ok && /tope de 10/.test(b.error), 'el tope del día cuenta también lo de los robots', JSON.stringify([a.error, b.error]));
}

// ── un video de alguien ──
{
  const tam = L.PARTE + 5000, i = await pide({ op: 'subir_inicio', tam, dura: 40 });
  ok(i.ok && i.partes === 2 && /^[0-9a-f-]{36}$/.test(i.id), 'empieza la subida, con una dirección que no se adivina');
  ok((await pide({ op: 'subir_inicio', tam: 400e6, dura: 40 })).estado === 413 && /3 minutos/.test((await pide({ op: 'subir_inicio', tam, dura: 200 })).error), 'muy pesado o muy largo: lo dice antes de subirlo');
  const uno = new Uint8Array(L.PARTE), dos = new Uint8Array(5000);
  const manda = (m, b, por = ADMIN) => L.parte(o, { por, id: i.id, n: m }, b.buffer);
  ok(/no es un video/.test((await manda(1, uno)).error), 'lo que no es un video no entra');
  uno.set([102, 116, 121, 112], 4);
  ok((await manda(1, uno, ADMIN2)).estado === 404 && /cortada/.test((await manda(2, uno)).error) && /cortada/.test((await manda(3, dos)).error), 'ni la parte de otro, ni una cortada, ni una de más');
  await manda(1, uno);
  ok(/Faltan partes/.test((await pide({ op: 'subir_fin', subida: i.id })).error), 'sin todas las partes no termina');
  await manda(2, dos); await manda(2, dos);
  const f = await pide({ op: 'subir_fin', subida: i.id }), f2 = await pide({ op: 'subir_fin', subida: i.id });
  ok(f.v === 'propio/' + i.id && f2.ok && r2.listos.length === 1 && r2.listos[0][1] === '1,2', 'y termina una vez');
  r = await crea(f.v, ['youtube', 'x']);
  const p = motor({ op: 'leer', corrida: 'c8' }).pedidos.find((x) => x.v === f.v);
  ok(r.ok && p.tipo === 'propio' && p.propio.clave === 'subidas/' + i.id + '.mp4', 'se lanza igual que los otros', r.error);
  const s2 = await pide({ op: 'subir_inicio', tam, dura: 40 });
  T += 3 * 1440 * MIN; await L.vuelta(o, T);
  ok(r2.borrados.length === 1 && r2.borrados[0].includes(s2.id), 'lo que se subió a medias se borra solo a los dos días; lo lanzado, no', r2.borrados.join());
}
o.olvidar && L.olvidar(o, ADMIN);
ok(!sql.exec('SELECT 1 FROM lanzar WHERE quien = ?', ADMIN).toArray().length && sql.exec('SELECT COUNT(*) AS n FROM lanzar').toArray()[0].n > 3, '«Olvidarme» saca el nombre y deja el pedido');

// ── las puertas ──
{
  const llego = [], tok = 'x'.repeat(30);
  let quien = D;
  const rolesDe = { [ADMIN]: ['admin'], [MOD]: ['mod'] };
  const env = { DISCORD_TOKEN: tok, AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
    const s = String(u);
    if (s.includes('sesion')) return new Response(JSON.stringify({ quien }), { status: 200 });
    if (s.endsWith('/rol-de')) return new Response(JSON.stringify({ roles: rolesDe[JSON.parse(op.body).quien] || [] }), { status: 200 });
    if (/lanzar/.test(s)) llego.push([s, op.body]);
    return new Response('{"ok":true}', { status: 200 });
  } }) } };
  const puerta = (ruta, body, h) => A.rutaAvisos(new Request('https://x' + ruta, { method: 'POST', body, headers: Object.assign({ 'x-lg-ses': 'b'.repeat(40) }, h) }), env, ruta.split('?')[0]);
  const R = '/avisos/dueno/lanzar', RP = R + '-parte';
  const parte = () => puerta(RP + '?id=abc&n=1&por=' + D, new Uint8Array(10), { 'content-length': '10' });
  for (const [q2, nom] of [[NADIE, 'una cuenta cualquiera'], [MOD, 'un moderador']]) {
    quien = q2;
    ok((await puerta(R, '{"op":"ver"}')).status === 403 && (await parte()).status === 403 && !llego.length, nom + ': 403 en las dos puertas, y no llega al objeto');
  }
  quien = ADMIN;
  const a = await puerta(R, JSON.stringify({ op: 'ver', por: D })), b = await parte();
  ok(a.status === 200 && b.status === 200 && JSON.parse(llego[0][1]).por === ADMIN && new URL(llego[1][0]).searchParams.get('por') === ADMIN, 'un admin pasa, y quién es lo dice la sesión y no el pedido', JSON.stringify(llego.map((x) => x[0])));
  ok((await puerta(R, 'x'.repeat(24001))).status === 413 && (await puerta(RP, new Uint8Array(4), { 'content-length': String(L.PARTE + 1) })).status === 413, 'lo muy grande, no');
  llego.length = 0;
  ok((await puerta('/avisos/lanzar-ciclo', '{"op":"leer"}')).status === 404 && !llego.length && (await puerta('/avisos/lanzar-ciclo', '{"op":"leer"}', { 'x-lg-ciclo': await A.claveCiclo(tok) })).status === 200, 'lo del motor, sólo con su clave');
  const { default: proxy } = await import('./paginas/_worker.js');
  const antes = globalThis.fetch;
  let fue = null;
  globalThis.fetch = async (u, op) => { fue = [String(u), op]; return new Response('{}', { status: 200 }); };
  const va = async (ruta, body) => { fue = null; return (await proxy.fetch(new Request('https://underlegends.pages.dev' + ruta, { method: 'POST', body, headers: { 'content-length': String(body.length) } }), { ASSETS: { fetch: async () => new Response('', { status: 404 }) } })).status; };
  const p1 = await va('/api/avisos/dueno/lanzar', 'x'.repeat(20000)), f1 = fue;
  const p2 = await va('/api/avisos/dueno/lanzar-parte?id=abc&n=2&otro=1', new Uint8Array(50)), f2 = fue;
  const p3 = await va('/api/avisos/dueno/lanzar-parte?id=abc&n=2', new Uint8Array(L.PARTE + 1));
  await va('/api/avisos/lanzar-ciclo', '{}');
  globalThis.fetch = antes;
  ok(p1 === 200 && f1[0].endsWith('/avisos/dueno/lanzar') && p2 === 200 && f2[0].endsWith('/avisos/dueno/lanzar-parte?id=abc&n=2') && p3 === 413 && !fue, 'la página deja pasar los textos y las partes, con su tope, y no lo del motor', JSON.stringify([p1, p2, p3, f2 && f2[0], fue && fue[0]]));
}

console.log('\n  ' + (fallas ? '🔴 ' + fallas + ' mal' : 'todo bien') + ' (' + bien + ' bien)');
process.exit(fallas ? 1 : 0);
