// 📺 La prueba del directo del lado del Worker (01/12/2026): la clave de Instagram/TikTok que pega Dlx (lo que vale, que
// vence a la medianoche ET y que el Dashboard nunca la vuelve a ver entera), lo que lee el grabador (el VS que se está
// jugando, por la hora de su mensaje, y la clave entera) sobre el objeto de verdad con SQLite de Node, y las puertas: sólo
// el owner pega, y lo del grabador sólo con la clave del ciclo. node bot/directo_prueba.mjs
import * as A from './avisos.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 500) : '')); }
};

// ── lo puro ──
const v = (x) => A.validarDirectoExtra(Object.assign({ pl: 'instagram', url: 'rtmps://live-upload.instagram.com:443/rtmp/', clave: '1791234?s_bl=1&s_ow=10&a=Abc' }, x));
ok(!v({}).error && v({}).url === 'rtmps://live-upload.instagram.com:443/rtmp' && v({ pl: 'tiktok', url: 'rtmp://push-rtmp-l11.tiktokcdn.com/stage/' }).pl === 'tiktok',
  'Instagram y TikTok, con su URL rtmp/rtmps y su clave', JSON.stringify(v({})));
ok(v({ pl: 'youtube' }).error && v({ url: 'https://x.com/a' }).error && v({ url: 'rtmp://a|b/c' }).error && v({ clave: 'abc' }).error
  && v({ clave: 'a]b|c[dddd' }).error && v({ clave: "abcdef'g" }).error && A.validarDirectoExtra(null).error,
'ni otra plataforma, ni otra URL, ni caracteres que rompen el tee del grabador');
const t0 = Date.parse('2026-12-01T20:15:00Z');   // 3:15 PM ET
ok(A.finDiaET(t0) === Date.parse('2026-12-02T05:00:00Z') && A.finDiaET(Date.parse('2026-07-01T03:59:00Z')) === Date.parse('2026-07-01T04:00:00Z'),
  'vence a la medianoche del este (en invierno y en verano)', new Date(A.finDiaET(t0)).toISOString());
const pub = A.directoExtraPublico({ pl: 'tiktok', url: 'rtmp://push.tiktok.com/live', clave: 'stream-secreto-9876', t: 1, hasta: t0 + 1 }, t0);
ok(pub && pub.fin === '9876' && pub.host === 'push.tiktok.com' && !JSON.stringify(pub).includes('secreto') && A.directoExtraPublico({ clave: 'x', hasta: t0 }, t0) === null,
  'el Dashboard ve la plataforma, el servidor y los últimos 4; vencida, nada', JSON.stringify(pub));

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
} else {
  const db = new DatabaseSync(':memory:');
  const sql = {
    exec(q, ...ps) {
      const t = String(q).trim();
      if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
      const st = db.prepare(t);
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
      const r = st.run(...ps);
      return { toArray: () => [], rowsWritten: Number(r.changes) };
    },
  };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
    { KV: { get: async () => null } });
  await new Promise((r) => setTimeout(r, 5));
  const ahora = Date.now();
  // un id de Discord con la hora adentro (como `msDeId()` lo lee)
  const idDe = (ms) => String((BigInt(ms - 1420070400000) << 22n));
  const meter = (id, sv, msg, datos, t, estado, url) => sql.exec('INSERT INTO vs_cola (id, sv, canal, msg, datos, t, clave, firma, estado, url) ' +
    "VALUES (?, ?, '123456', ?, ?, ?, '', '', ?, ?)", id, sv, msg, JSON.stringify(datos), t, estado, url);
  ok(o.directoCiclo('FFA').vs === null && o.directoCiclo('').vs === null && o.directoCiclo('ffa').extra === null, 'sin nada, nada');
  // el de antes (anunciado hace 10 min), el que se juega (anunciado hace 1 min, sin imagen todavía) y el que sigue (sin mensaje)
  meter('v1', 'FFA', idDe(ahora - 10 * 60000), { a: { n: 'Ana' }, b: { n: 'Bea' }, ronda: 'Octavos', ev: 'DESGRACIAS' }, ahora - 30 * 60000, 'hecho', 'https://pub-a.r2.dev/vs/1.jpg');
  meter('v2', 'FFA', idDe(ahora - 60000), { a: { n: 'Cami' }, b: { n: 'Dani' }, ronda: 'Octavos', ev: 'DESGRACIAS' }, ahora - 40 * 60000, 'dibujando', '');
  meter('v3', 'FFA', '', { a: { n: 'Eva' }, b: { n: 'Flor' } }, ahora - 5000, 'hecho', 'https://pub-a.r2.dev/vs/3.jpg');
  meter('v4', 'DRA', idDe(ahora - 1000), { grupos: [[{ n: 'G' }, { n: 'H' }], [{ n: 'I' }], [{ n: 'J' }]] }, ahora, 'hecho', 'https://pub-a.r2.dev/vs/4.jpg');
  let c = o.directoCiclo('ffa');
  ok(c.vs && c.vs.id === 'v2' && c.vs.url === '' && c.vs.titulo === 'Cami vs Dani' && c.vs.ronda === 'Octavos',
    'el VS en juego es el último ANUNCIADO, por la hora de su mensaje (no por cuándo se encoló); el que sigue no cuenta; sin imagen, url vacía', JSON.stringify(c.vs));
  sql.exec("UPDATE vs_cola SET estado = 'hecho', url = 'https://pub-a.r2.dev/vs/2.jpg' WHERE id = 'v2'");
  c = o.directoCiclo('FFA');
  ok(c.vs.url === 'https://pub-a.r2.dev/vs/2.jpg' && o.directoCiclo('DRA').vs.titulo === 'G y H vs I vs J', 'con su imagen cuando llega; y los de equipos, por lados');
  // la clave de Instagram/TikTok
  ok(o.duenoDirectoExtra({ op: 'ver' }).extra === null, 'sin clave pegada, el Dashboard ve que no hay');
  ok(o.duenoDirectoExtra({ op: 'guardar', pl: 'tiktok', url: 'rtmp://x', clave: 'abcdefg' }).error, 'una que no vale no se guarda');
  const g = o.duenoDirectoExtra({ op: 'guardar', pl: 'tiktok', url: 'rtmp://push.tiktok.com/live/', clave: 'stream-secreto-1234', por: A.DUENO });
  ok(g.ok && g.extra.fin === '1234' && !JSON.stringify(g).includes('secreto') && !JSON.stringify(o.duenoDirectoExtra({ op: 'ver' })).includes('secreto'),
    'guardada: lo que vuelve al Dashboard nunca trae la clave entera', JSON.stringify(g));
  c = o.directoCiclo('FFA');
  ok(c.extra && c.extra.clave === 'stream-secreto-1234' && c.extra.url === 'rtmp://push.tiktok.com/live' && c.extra.pl === 'tiktok',
    'el grabador la lee entera (con la clave del ciclo)', JSON.stringify(c.extra));
  const x = o.leer('directo_extra');
  o.guardar('directo_extra', Object.assign(x, { hasta: Date.now() - 1 }));
  ok(o.directoCiclo('FFA').extra === null && o.duenoDirectoExtra({ op: 'ver' }).extra === null, 'pasada la medianoche ET, no va más');
  o.duenoDirectoExtra({ op: 'guardar', pl: 'instagram', url: 'rtmps://live-upload.instagram.com:443/rtmp/', clave: 'IG123456?s=1' });
  ok(o.duenoDirectoExtra({ op: 'borrar' }).extra === null && o.directoCiclo('FFA').extra === null && o.duenoDirectoExtra({ op: 'robar' }).error,
    'borrarla la saca también del grabador; y nada que no sea ver, guardar o borrar');
}

// ── las puertas del Worker ──
{
  const llego = [];
  let quien = A.DUENO;
  const tok = 'x'.repeat(30);
  const env = { DISCORD_TOKEN: tok, AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
    const s = String(u);
    if (s.endsWith('/sesion/quien')) return new Response(JSON.stringify({ quien }));
    if (s.endsWith('/uso')) return new Response('{"ok":true}');
    llego.push([s, op && op.body]);
    return new Response('{"ok":true}');
  } }) } };
  const puerta = (ruta, metodo, cuerpo, h) => A.rutaAvisos(new Request('https://x' + ruta, { method: metodo, body: cuerpo, headers: h || {} }), env, ruta.split('?')[0]);
  const ses = { 'x-lg-ses': 'b'.repeat(40) };
  const R = '/avisos/dueno/directo';
  const sin = await puerta(R, 'POST', '{"op":"ver"}');
  quien = '222222222222222222';
  const otro = await puerta(R, 'POST', '{"op":"ver"}', ses);
  quien = A.DUENO;
  const malOp = await puerta(R, 'POST', '{"op":"todo"}', ses);
  const grande = await puerta(R, 'POST', JSON.stringify({ op: 'guardar', clave: 'x'.repeat(3000) }), ses);
  ok(sin.status === 401 && otro.status === 403 && malOp.status === 400 && grande.status === 413 && llego.length === 0,
    'sin sesión 401; otra cuenta 403; lo raro y lo grande ni llegan al objeto', [sin.status, otro.status, malOp.status, grande.status].join());
  const b1 = await puerta(R, 'POST', JSON.stringify({ op: 'guardar', pl: 'tiktok', url: 'rtmp://a/b', clave: 'abcdef1', por: 'yo', raro: 1 }), ses);
  const cu = llego[0] ? JSON.parse(llego[0][1]) : {};
  ok(b1.status === 200 && llego[0][0] === 'https://avisos/dueno-directo' && cu.por === A.DUENO && !('raro' in cu) && cu.clave === 'abcdef1',
    'el owner pasa: quién pide lo dice la sesión, y sólo los campos que existen', llego[0] && llego[0][1]);
  llego.length = 0;
  const k = await A.claveCiclo(tok);
  const c1 = await puerta('/avisos/directo-ciclo?sv=FFA', 'GET');
  const c2 = await puerta('/avisos/directo-ciclo?sv=FFA', 'GET', undefined, { 'x-lg-ciclo': 'mal' });
  const c3 = await puerta('/avisos/directo-ciclo?sv=FFA', 'GET', undefined, { 'x-lg-ciclo': k });
  const c4 = await puerta('/avisos/directo-ciclo?sv=F%27A', 'GET', undefined, { 'x-lg-ciclo': k });
  ok(c1.status === 404 && c2.status === 404 && c3.status === 200 && c4.status === 400 && llego.length === 1 && llego[0][0] === 'https://avisos/directo-ciclo?sv=FFA',
    'lo del grabador sólo con la clave del ciclo: sin ella, «no existe»', JSON.stringify([c1.status, c2.status, c3.status, c4.status, llego]));

  // 🌐 el proxy de Pages deja pasar la del Dashboard, y no la del grabador
  const { default: proxy } = await import('./paginas/_worker.js');
  const antes = globalThis.fetch;
  let fue = null;
  globalThis.fetch = async (u) => { fue = String(u); return new Response('{}', { status: 200 }); };
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/dueno/directo', { method: 'POST', body: '{}' }), envP);
  const pasa = fue && fue.startsWith('https://liga-global-bot');
  fue = null;
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/directo-ciclo?sv=FFA', { method: 'GET' }), envP);
  const ciclo = fue && fue.startsWith('https://liga-global-bot');
  globalThis.fetch = antes;
  ok(pasa && !ciclo, 'el proxy de Pages deja pasar la del Dashboard y no la del grabador');
}

console.log('\n  ' + (fallas ? '🔴 ' + fallas + ' mal' : 'todo bien') + ' (' + bien + ' bien)');
process.exit(fallas ? 1 : 0);
