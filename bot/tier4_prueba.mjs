// 🚪 La prueba del Tier 4 en el Worker (26/12/2026), sobre el objeto de verdad (SQLite de Node) y un Discord de mentira: un
// servidor de `meta.reconocidos` no avisa nada, no sale en el calendario y no tiene panel ni perfil del bot, pero se sigue
// anotando quién se inscribe y quién está en su llamada; sin ninguno en Tier 4, todo igual que antes. node bot/tier4_prueba.mjs
import * as A from './avisos.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + extra : '')); }
};

// ── lo puro ──
ok(A.firmaLiga({ liga: ['DRA'], fuera: {} }) === '[["DRA"],{}]', 'sin Tier 4 la firma no cambia', A.firmaLiga({ liga: ['DRA'], fuera: {} }));
ok(A.firmaLiga({ liga: ['DRA'], reconocidos: ['ZZT'] }) !== A.firmaLiga({ liga: ['DRA'] }), 'con un Tier 4 cambia: el vigía vuelve a buscar');
ok(A.reconocidosDe({ reconocidos: ['ZZT', '<b>', 3] }).join() === 'ZZT' && !A.reconocidosDe(null).length, 'los reconocidos, sólo siglas');
ok(A.ajusteValido('tiers', { FFA: 1, ZZT: 4 }).ZZT === 4 && A.ajusteValido('tiers', { ZZT: 5 }) === undefined
  && A.ajusteValido('tiers', { ZZT: 0 }) === undefined, 'el ajuste `tiers` toma el 4, y el 5 y el 0 no');
ok(A.ajusteValido('altas', { ZZT: { n: 'Uno', g: '900000000000000002', t: 4 } }).ZZT.t === 4, 'y se puede dar de alta como sólo reconocido');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): no se prueba sobre el objeto');
  process.exit(fallas ? 1 : 0);
}

const G1 = '900000000000000001', G2 = '900000000000000002';
// 5 en punto: `calladosEv()` lee cada cinco minutos
const T0 = Math.floor(Date.now() / 300000) * 300000;
const anuncio = (id, nombre) => ({ id, content: '# ' + nombre + '\n**Formato:** 1vs1\n**Hora:** <t:' + Math.floor(T0 / 1000 + 1200) + ':t>\n**Premio:** rol',
  timestamp: new Date(T0 - 600000).toISOString(), author: { id: '700000000000000001' } });
const CANALES = {
  [G1]: [{ id: '11', name: 'eventos', type: 0 }, { id: '12', name: 'inscripciones', type: 0 }, { id: '13', name: 'general', type: 0 }, { id: '14', name: 'veredictos', type: 0 }],
  [G2]: [{ id: '21', name: 'eventos', type: 0 }, { id: '22', name: 'inscripciones', type: 0 }, { id: '23', name: 'general', type: 0 }, { id: '24', name: 'veredictos', type: 0 }],
};
const MSGS = {
  11: [anuncio('800000000000000011', 'COPA UNO')],
  21: [anuncio('800000000000000021', 'COPA DOS')],
  12: [{ id: '800000000000000012', content: 'yo', timestamp: new Date(T0 - 300000).toISOString(), author: { id: '700000000000000002', username: 'a' } }],
  22: [{ id: '800000000000000022', content: 'yo', timestamp: new Date(T0 - 300000).toISOString(), author: { id: '700000000000000003', username: 'b' } }],
};

async function objeto(meta) {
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
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() },
    { DISCORD_TOKEN: 'x', GH_TOKEN: 'x', GH_REPO: 'x/x', KV: { get: async (k) => (k === 'meta' ? JSON.stringify(meta) : null), put: async () => {} } });
  await new Promise((r) => setTimeout(r, 5));
  return o;
}
const SVS = [{ sv: 'FFA', nombre: 'Uno', guild: G1 }, { sv: 'ZZT', nombre: 'Dos', guild: G2 }];

const real = globalThis.fetch;
let pedidos = [];
globalThis.fetch = async (url, init) => {
  const u = String(url);
  pedidos.push(((init && init.method) || 'GET') + ' ' + u);
  const jr = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json' } });
  let m = /guilds\/(\d+)\/channels$/.exec(u);
  if (m) return jr(CANALES[m[1]] || [], CANALES[m[1]] ? 200 : 404);
  m = /channels\/(\d+)\/messages\?/.exec(u);
  if (m) return jr(MSGS[m[1]] || []);
  if (/users\/@me$/.test(u)) return jr({ id: '1' });
  if (/actions\/workflows\/llamada\.yml\/runs/.test(u)) return jr({ total_count: 0 });
  if (/llamada\.yml\/dispatches/.test(u)) return new Response(null, { status: 204 });
  return jr({}, 404);
};
try {
  // ── con ZZT en Tier 4 ──
  const o = await objeto({ liga: ['FFA'], reconocidos: ['ZZT'], fuera: {} });
  const c = await o.descubrir(SVS, T0);
  ok(c.lista.length === 1 && c.lista[0].sv === 'FFA', 'sus canales no entran a la lista de la campana', JSON.stringify(c.lista));
  ok(c.inscripciones.length === 1 && c.veredictos.length === 1 && c.generales.length === 1, 'ni a inscripciones, veredictos o chats generales de la Liga',
    JSON.stringify([c.inscripciones, c.veredictos, c.generales]));
  ok(c.callados && c.callados.an[0].id === '21' && c.callados.in[0].id === '22', 'van aparte, en `callados`', JSON.stringify(c.callados));
  for (const x of c.lista) for (const m of MSGS[x.id]) o.anotar(m, x, T0);
  await o.calladosEv(c, T0);
  const av = o.avisosTodos();
  ok(av.length && av.every((f) => f.sv === 'FFA'), 'sólo el anuncio del que está en la Liga se avisa', JSON.stringify(av.map((f) => [f.sv, f.estado])));
  const ev = o.leer('callados_ev') || {};
  ok(Object.keys(ev).length === 1 && Object.values(ev)[0].sv === 'ZZT' && Object.values(ev)[0].ini === Math.floor(T0 / 1000 + 1200) * 1000
    && !JSON.stringify(ev).includes('COPA'), 'del Tier 4 queda sólo la hora y el servidor', JSON.stringify(ev));
  await o.inscripciones(T0);
  const ins = o.sql.exec('SELECT sv FROM inscritos ORDER BY sv').toArray().map((r) => r.sv);
  ok(ins.join() === 'FFA,ZZT', 'y se sigue guardando quién se anota en los dos', ins.join());

  // sólo el Tier 4 compitiendo: el trabajo de la llamada se larga igual y no figura «en vivo»
  const o2 = await objeto({ liga: ['FFA'], reconocidos: ['ZZT'], fuera: {} });
  o2.guardar('callados_ev', { x: { sv: 'ZZT', ini: T0 - 60000 } });
  pedidos = [];
  await o2.llamada(T0);
  ok(pedidos.some((p) => /^POST .*llamada\.yml\/dispatches/.test(p)), 'su llamada se anota', pedidos.join('\n     '));
  ok(((o2.leer('llamada') || {}).vivos || []).length === 0, 'sin figurar «en vivo»', JSON.stringify(o2.leer('llamada')));
  pedidos = [];
  o2.guardar('callados_ev', { x: { sv: 'ZZT', ini: T0 - 20 * 3600000 } });
  o2.guardar('llamada', null);
  await o2.llamada(T0);
  ok(!pedidos.length, 'y con el evento terminado, no se pide nada');
  await o2.calladosEv({}, T0);
  ok(!Object.keys(o2.leer('callados_ev') || {}).length, 'lo que pasó se limpia solo');

  // ── el panel del dueño y el perfil del bot ──
  o.guardar('tiers', { servidores: [{ sv: 'FFA', tier: 1, dueno: '700000000000000005', ben: { panel: true, perfil: true } },
    { sv: 'ZZT', tier: 4, dueno: '700000000000000006', ben: { panel: true, perfil: true } }] });
  ok(o.tierSv('ZZT') === 4, 'el 4 no cae a 1', o.tierSv('ZZT'));
  ok(!o.sociosDe('700000000000000006').lista.length && o.sociosDe('700000000000000005').lista.length === 1, 'su dueño no tiene panel');
  ok(o.perfilBotFila('ZZT').on === false && o.perfilBotFila('FFA').on === true, 'ni perfil propio del bot, aunque haya quedado prendido');
  ok((await o.avisarEquipo('ZZT', 'x', 'T', 'C', T0)) === 0 && (await o.avisarEquipo('FFA', 'x', 'T', 'C', T0)) === 1, 'ni avisos a su equipo');
  ok(!o.consejoVotan().includes('ZZT'), 'ni voto en el consejo');

  // ── sin ninguno en Tier 4, como siempre ──
  const h = await objeto({ liga: ['FFA', 'ZZT'], fuera: {} });
  const ch = await h.descubrir(SVS, T0);
  ok(ch.lista.length === 2 && ch.inscripciones.length === 2 && ch.veredictos.length === 2 && ch.generales.length === 2 && !('callados' in ch),
    'sin Tier 4, los dos en la campana y sin nada nuevo guardado', JSON.stringify(ch));
  await h.calladosEv(ch, T0);
  ok(!h.leer('callados_ev'), 'ni se escribe nada');

  // ── 🧭 cuando entra un servidor, buscar sus canales no comparte los 50 pedidos de la vuelta que lee los anuncios (02/01/2027) ──
  const meta = { liga: ['FFA'], fuera: {} };
  const q = await objeto(meta);
  const rutas = [];
  const env = { AVISOS: { idFromName: (x) => x, get: () => ({ fetch: async (url, init) => {
    const ruta = new URL(url).pathname, de = pedidos.length;
    if (ruta !== '/vigilar' && ruta !== '/canales-buscar') return new Response('{}');
    const r = await q.fetch(new Request(url, init));
    rutas.push([ruta, pedidos.slice(de).filter((x) => /guilds\/\d+\/channels$/.test(x)).length, pedidos.slice(de).filter((x) => /channels\/\d1\/messages\?/.test(x)).length]);
    return r;
  } }) } };
  const minuto = async () => { rutas.length = 0; await A.vigilar(env, SVS, '', false); return JSON.stringify(rutas); };
  const m1 = await minuto();
  ok(m1 === '[["/vigilar",1,1]]', 'sin lista se busca en la misma vuelta, como siempre', m1);
  const m2 = await minuto();
  ok(m2 === '[["/vigilar",0,1]]', 'con la lista al día no se busca', m2);
  meta.liga = ['FFA', 'ZZT'];
  const m3 = await minuto();
  ok(m3 === '[["/vigilar",0,1],["/canales-buscar",2,0]]', 'entra otro: la vuelta lee lo que ya tenía y los canales se buscan en un pedido aparte', m3);
  const m4 = await minuto();
  ok(m4 === '[["/vigilar",0,2]]', 'y al minuto siguiente ya se leen los dos', m4);
  const vieja = q.leer('canales');
  q.guardar('canales', Object.assign({}, vieja, { t: vieja.t - 7 * 3600e3 }));
  const m5 = await minuto();
  ok(m5 === '[["/vigilar",0,2],["/canales-buscar",2,0]]' && q.leer('canales').t >= vieja.t, 'y a las 6 horas, igual', m5);
  ok(A.tocaBuscar(Object.assign({}, vieja, { v: -1 }), vieja.firma, vieja.t) === 'ya' && A.tocaBuscar(vieja, '', vieja.t) === '', 'una lista de otra versión no sirve: se busca en el momento');
} finally { globalThis.fetch = real; }

console.log((fallas ? '🔴 ' + fallas + ' fallas' : '✅ Tier 4 en el Worker') + ' · ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
