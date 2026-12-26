// 📈 La prueba de «Redes» (26/12/2026, Dlx: «que tengamos la forma de ver las estadísticas de las redes sociales en el dashboard»): que sin
// dato nunca sea cero, que la semana se compare con la semana, que la historia no invente ni se repita, y que lo vean sólo Dlx y los admins.
// Nada sale a internet. node bot/redes_panel_prueba.mjs
import * as A from './avisos.js';
import * as R from './redes_panel.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 700) : '')); }
};
const h = (dia, seg, vistas) => ({ dia, seg, vistas });

// ── los seguidores ──
let s = R.seguidores([h('2026-12-12', 146), h('2026-12-19', 166), h('2026-12-26', 183)]);
ok(s.hoy === 183 && s.s7.d === 17 && s.s7.de === '2026-12-19' && s.s30 === null && s.desde.d === 37 && s.desde.de === '2026-12-12', 'cuánto cambió en 7 días y, sin 30 días de historia, desde la primera lectura', s);
s = R.seguidores([h('2026-12-26', 248)]);
ok(s.hoy === 248 && s.s7 === null && s.s30 === null && s.desde === null && s.primera === '2026-12-26', 'el primer día no inventa ningún cambio', s);
ok(R.seguidores([h('2026-12-26', null, 50)]).hoy === null && R.seguidores([]).hoy === null, 'una red que no dice sus seguidores queda sin dato, no en cero');
ok(R.seguidores([h('2026-12-26', 0)]).hoy === 0, 'y un cero de verdad sigue siendo cero');
s = R.seguidores([h('2026-11-25', 100), h('2026-12-17', 150), h('2026-12-26', 140)]);
ok(s.s7.d === -10 && s.s7.de === '2026-12-17' && s.s30.d === 40, 'si falta el día justo vale el de antes, con su fecha; y puede bajar', s);

// ── las vistas de la semana ──
let v = R.vistas([h('2026-12-12', 0, 10285), h('2026-12-19', 0, 15669), h('2026-12-26', 0, 26835)], [[26, 9], [28, 5]]);
ok(v.modo === 'dias' && v.n === 11166 && v.antes === 5384 && v.de === '2026-12-19', 'la resta entre dos días, contra la semana de antes', v);
v = R.vistas([h('2026-12-19', null, 0), h('2026-12-26', null, 2707)], [[38, 2707], [0, null]]);
ok(v.modo === 'dias' && v.n === 2707 && v.antes === null && v.nueva === '2026-12-20', 'una red que empezó esta semana no tiene «semana anterior»: no es que tuvo cero', v);
v = R.vistas([h('2026-12-26', 248, 22909)], [[16, 4057], [46, 2567]]);
ok(v.modo === 'salio' && v.n === 4057 && v.antes === 2567 && v.listo === '2027-01-02', 'sin siete días de historia, lo que salió esa semana, y desde cuándo estará la otra cuenta', v);
ok(R.vistas([], []).n === null && R.vistas([], [[3, null], [0, null]]).n === null, 'sin ninguna lectura no hay número');
v = R.vistas([h('2026-12-10', 0, 5), h('2026-12-26', 0, 50)], [[1, 4], [1, 3]]);
ok(v.modo === 'salio' && v.n === 4, 'con un hueco de dos semanas no resta contra cualquier día', v);

// ── quién ──
ok(R.puede(['owner']) && R.puede(['admin']) && !R.puede(['mod', 'asistente']) && !R.puede([]) && !R.puede(), 'Dlx y los admins, nadie más');
ok(!A.PERMISOS.redes && !A.PERMISOS_EDITABLES.includes('redes'), 'no está en la tabla de permisos: no se le puede dar a un moderador');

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
let kv = 0;
const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
  { DISCORD_TOKEN: 'x', KV: { get: async () => null, put: async () => { kv += 1; } } });
await new Promise((r) => setTimeout(r, 5));
const ADMIN = '111111111111111111', MOD = '333333333333333333', T = Date.parse('2026-12-26T18:00:00Z'), dias = (n) => T + n * 86400000;
o.rolesPanelDe = (q) => ({ [ADMIN]: ['admin'], [MOD]: ['mod'] }[q] || []);

const red = (dia, seg, tot, x) => Object.assign({ leido: 1798294657, dia, seg, tot, con: 'ok', vence: '', desde: '2026-12-20', sale: [[2, 30], [0, null]] }, x);
const video = (n, r) => ({ v: 'ev/' + n, n: 'Título ' + n, q: 'A vs B', f: 'batalla', d: 50, dia: '2026-12-24', p: 'https://p/1.jpg', t: 1798000000, r });
const m = (x) => Object.assign({ t: 1798000000, v: 10, l: 1, c: 0, s: 2, k: 'https://x.com/1' }, x);
const manda = (x, t = T) => R.ciclo(o, Object.assign({ op: 'guardar', mem: { a: 1 }, semillas: { instagram: [['2026-12-19', 166, 15669], ['2026-12-26', 1, 1], ['ayer', 1, 1]] },
  j: { redes: { instagram: red('2026-12-26', 183, 26835), tiktok: red('2026-12-26', null, 2707) }, saber: [{ ok: 'si', red: ['x', 'otra'], n: 9, t: 'T', x: 'X' }],
    videos: [video(1, { tiktok: m({ v: null, k: 'javascript:alert(1)' }), instagram: m(), otra: m() }), { v: '' }, null, video(2, {})] } }, x), t);

ok(R.panel(o, A.DUENO, A.DUENO, T).t === 0 && R.panel(o, A.DUENO, A.DUENO, T).redes.length === 6 && R.panel(o, A.DUENO, A.DUENO, T).redes[0].seg.hoy === null, 'antes de la primera lectura contesta vacío, sin ceros');
ok(!R.ciclo(o, { op: 'guardar', j: { videos: 'x' } }).ok && !R.ciclo(o, { op: 'otra' }).ok && !o.leer('redes_j'), 'algo roto no pisa lo que hay');
ok(manda().ok && R.ciclo(o, { op: 'antes' }).mem.a === 1, 'guarda, y le devuelve al motor su memoria');
let P = R.panel(o, A.DUENO, A.DUENO, T);
const de = (P_, r) => P_.redes.find((x) => x.red === r);
ok(de(P, 'instagram').seg.hoy === 183 && de(P, 'instagram').seg.s7.d === 17 && de(P, 'instagram').vistas.n === 11166, 'la historia de antes entra una vez y no pisa lo leído hoy', de(P, 'instagram'));
ok(de(P, 'tiktok').seg.hoy === null && de(P, 'youtube').leido === null && de(P, 'youtube').vistas.n === null, 'lo que no se leyó queda sin dato');
ok(P.videos.length === 1 && P.videos[0].r.tiktok.v === null && P.videos[0].r.tiktok.k === '' && !P.videos[0].r.otra && P.saber[0].red.join() === 'x', 'un video sin lectura no vale cero, y sólo pasan enlaces https y redes de verdad', P.videos);
manda({}, T + 60000);
ok(sql.exec('SELECT COUNT(*) AS n FROM redes_dia').toArray()[0].n === 3, 'mandarlo dos veces el mismo día no repite la fila');
manda({ j: { redes: { instagram: red('2026-12-26', 183, 26835, { con: 'mal' }) }, videos: [], saber: [] } }, dias(1));
P = R.panel(o, ADMIN, A.DUENO, dias(1));
ok(de(P, 'instagram').serie.length === 2 && de(P, 'instagram').con === 'mal', 'una red que no contestó no repite el número de ayer como si fuera de hoy, y se dice');
manda({}, dias(R.DIAS_MAX + 30));
ok(sql.exec("SELECT COUNT(*) AS n FROM redes_dia WHERE dia < '2026-12-26'").toArray()[0].n === 0, 'la historia tiene tope de días');
manda();
o.sql.exec("INSERT INTO llegadas (dia, de, n) VALUES ('2026-12-25', 'twitter', 4), ('2026-12-01', 'twitter', 5), ('2026-12-25', 'instagram', 4), ('2026-12-25', 'ig', 3), ('2026-10-01', 'instagram', 90)");
P = R.panel(o, A.DUENO, A.DUENO, T);
ok(de(P, 'x').llegan.join() === '4,9' && de(P, 'instagram').llegan.join() === '7,7' && de(P, 'threads').llegan.join() === '0,0', 'cuántos llegaron desde cada red, en 7 y en 30 días (X se anota como «twitter», e Instagram también como «ig»)');
ok(R.panel(o, MOD, A.DUENO, T).estado === 403 && R.panel(o, '999', A.DUENO, T).estado === 403 && R.panel(o, '', A.DUENO, T).estado === 403 && !R.panel(o, MOD, A.DUENO, T).redes, 'a los demás, 403 y ni un número');

// ── por el objeto y por la puerta de afuera ──
const pide = async (ruta, cuerpo, cab = {}) => {
  const env = { DISCORD_TOKEN: 'x', AVISOS: { idFromName: () => 'a', get: () => ({ fetch: (u, i) => o.fetch(new Request(u, i)) }) }, KV: { get: async () => null } };
  const u = new Request('https://w' + ruta, { method: 'POST', body: JSON.stringify(cuerpo), headers: Object.assign({ 'content-type': 'application/json' }, cab) });
  return A.rutaAvisos(u, env, ruta);
};
let r = await o.fetch(new Request('https://avisos/redes', { method: 'POST', body: JSON.stringify({ por: MOD }), headers: { 'content-type': 'application/json' } }));
ok(r.status === 403, 'el objeto vuelve a mirar quién es');
r = await o.fetch(new Request('https://avisos/redes', { method: 'POST', body: JSON.stringify({ por: ADMIN }), headers: { 'content-type': 'application/json' } }));
ok(r.status === 200 && (await r.json()).redes.length === 6, 'y a un admin le contesta');
r = await pide('/avisos/dueno/redes', {}).catch((e) => ({ status: 'cayó: ' + e.message }));
ok(r && [401, 403].includes(r.status), 'sin sesión no se entra', r && r.status);
r = await pide('/avisos/redes-ciclo', { op: 'antes' }, { 'x-lg-ciclo': 'mala' }).catch((e) => ({ status: 'cayó: ' + e.message }));
ok(r && r.status === 404, 'lo del motor, sin su clave, no existe', r && r.status);
const CC = await import('./avisos.js').then((x) => x.claveCiclo);
if (CC) {
  r = await pide('/avisos/redes-ciclo', { op: 'antes' }, { 'x-lg-ciclo': await CC('x') });
  ok(r.status === 200 && (await r.json()).mem.a === 1, 'y con su clave, sí');
}
ok(kv === 0, 'ni una escritura de KV');

console.log('\n' + bien + ' bien · ' + fallas + ' mal');
process.exit(fallas ? 1 : 0);
