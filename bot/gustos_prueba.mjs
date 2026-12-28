// ⚙️ La prueba de lo que cada quien elige de su cuenta (bot/gustos.js, 28/12/2026), sin Cloudflare y sin red: elegir, bloquear,
// quién puede, qué no suena y a qué hora, las sesiones, las duplas, la copia y la salida.
//     node bot/gustos_prueba.mjs
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import * as GU from './gustos.js';

let fallas = 0, bien = 0;
const ok = (c, t, x) => { if (c) bien += 1; else { fallas += 1; console.log('  🔴 ' + t + (x !== undefined ? '\n     ' + JSON.stringify(x) : '')); } };
const db = new DatabaseSync(':memory:');
const sql = { exec: (q, ...a) => { const s = db.prepare(q); const f = /^\s*select/i.test(q) ? s.all(...a) : (s.run(...a), []); return { toArray: () => f }; } };
const bandeja = [];
const o = { sql, cuentaCambio: () => true, aBandeja: (...a) => bandeja.push(a) };
GU.tablas(sql);
db.exec('CREATE TABLE sigue (quien TEXT, a TEXT); CREATE TABLE subs (id INTEGER PRIMARY KEY, quien TEXT, endpoint TEXT, p256dh TEXT, auth TEXT);' +
  'CREATE TABLE sesiones (h TEXT PRIMARY KEY, quien TEXT, t INTEGER, vence INTEGER); CREATE TABLE tienda (quien TEXT, que TEXT); CREATE TABLE reporte (quien TEXT, x TEXT)');
const YO = '100000000000000001', T = Date.UTC(2026, 11, 28, 18, 0), H = (s) => createHash('sha256').update(s).digest('hex');
const ac = (x, t = T) => GU.accion(o, Object.assign({ quien: YO, de: 'yo-mc' }, x), t);

// ── elegir ──
let r = await ac({ c: 'retan', v: 's' });
ok(r.ok && r.g.retan === 's' && r.g.comentan === 't', 'elegir quién te reta queda, y lo demás sigue igual', r);
ok((await ac({ c: 'retan', v: 'x' })).error && (await ac({ c: 'dupla', v: 'si' })).error && (await ac({ c: 'inventada', v: true })).error && (await ac({})).error, 'lo que no existe no entra');
ok(!GU.puede(o, YO, 'rival', 'retan') && GU.puede(o, YO, 'rival', 'comentan'), 'con «Quien yo sigo», un desconocido no te reta y sí comenta');
sql.exec('INSERT INTO sigue VALUES (?, ?)', YO, 'rival');
ok(GU.puede(o, YO, 'rival', 'retan'), 'a quien sigues sí');
ok(GU.puede(o, '100000000000000099', 'rival', 'retan') && GU.puede(o, '', 'rival', 'retan'), 'quien nunca eligió nada recibe de todos');
await ac({ c: 'retan', v: 'n' });
ok(!GU.puede(o, YO, 'rival', 'retan'), 'con «Nadie», ni a quien sigues');

// ── bloquear ──
r = await ac({ bloquea: 'rival', n: 'Rival' });
ok(r.bloq.length === 1 && r.bloq[0].n === 'Rival' && !GU.puede(o, YO, 'rival', 'comentan') && GU.bloqueo(o, YO, 'rival'), 'un bloqueado tampoco comenta', r.bloq);
ok((await ac({ bloquea: 'yo-mc' })).error === 'tu' && (await ac({ bloquea: '<b>' })).error === 'faltan datos', 'ni a ti ni una clave rara');
r = await ac({ suelta: 'rival' });
ok(r.bloq.length === 0 && GU.puede(o, YO, 'rival', 'comentan'), 'y se quita');

// ── lo que suena ──
sql.exec('INSERT INTO subs (quien, endpoint) VALUES (?, ?)', YO, 'https://x');
ok(GU.subsDe(o, YO, 'liga', T).length === 1, 'sin tocar nada, suena');
await ac({ c: 'av_liga', v: false });
ok(GU.subsDe(o, YO, 'liga', T).length === 0 && GU.subsDe(o, YO, 'seguidos', T).length === 1, 'apagar uno no apaga los otros');
await ac({ c: 'callar', v: 'noche', tz: 'America/Santiago' });
ok(GU.callado(o, YO, 'seguidos', Date.UTC(2026, 11, 29, 3, 0)) && !GU.callado(o, YO, 'seguidos', T) && !GU.callado(o, YO, 'turno', Date.UTC(2026, 11, 29, 3, 0)),
  'de noche (la suya: medianoche en Santiago) no suena, salvo «te toca»');
await ac({ c: 'callar', v: 'toca' });
ok(GU.callado(o, YO, 'social', T) && !GU.callado(o, YO, 'turno', T), '«Sólo si me toca»');
ok(GU.horaEn('no/existe', T) === 12, 'una zona rara no rompe nada');

// ── las sesiones ──
for (const [s, t] of [['aaa', T - 5], ['bbb', T - 9]]) sql.exec('INSERT INTO sesiones VALUES (?, ?, ?, ?)', H(s), YO, t, T + 9e9);
r = await GU.ver(o, { quien: YO, ses: 'aaa' }, T);
ok(r.ses.length === 2 && r.ses.filter((x) => x.esta).length === 1 && !JSON.stringify(r).includes(H('aaa')) && !('tz' in r.g), 'dice cuál es ésta sin dar la llave', r.ses);
ok((await ac({ cierra: true, ses: 'zzz' })).error === 'sesion' && sql.exec('SELECT * FROM sesiones').toArray().length === 2, 'sin saber cuál es ésta no cierra ninguna');
ok(GU.entro(o, YO, T) && bandeja.length === 1, 'avisa que entraron en otro lado');
r = await ac({ cierra: true, ses: 'aaa' });
ok(r.ses.length === 1 && r.ses[0].esta && !GU.entro(o, YO, T), 'cierra las demás; con una sola no hay aviso');

// ── duplas ──
await ac({ c: 'hora', v: 'noc' });
ok(GU.duplas(o, T).duplas.length === 0, 'nadie sale sin prenderla');
await ac({ c: 'dupla', v: true });
ok(JSON.stringify(GU.duplas(o, T).duplas) === '[{"k":"yo-mc","h":"noc"}]' && GU.duplas(o, T + 31 * 864e5).duplas.length === 0, 'sale con su hora, y a los 30 días se cae sola');
ok((await GU.accion(o, { quien: '100000000000000002', de: '', c: 'dupla', v: true }, T)).error === 'perfil', 'sin perfil no hay dupla');

// ── la copia y la salida ──
sql.exec('INSERT INTO tienda VALUES (?, ?)', YO, 'gorra'); sql.exec('INSERT INTO reporte VALUES (?, ?)', YO, 'lo que dijo otro');
const c = GU.copia(o, { quien: YO }, ['tienda', 'reporte', 'no_existe', 'gustos'], T), tx = JSON.stringify(c);
ok(c.datos.tienda[0].que === 'gorra' && c.datos.gustos && !c.datos.reporte, 'la copia trae lo tuyo y no lo que otro escribió de ti');
ok(!tx.includes(H('aaa')) && !tx.includes('https://x'), 'sin la llave de tu sesión ni la de tu celular');
GU.olvidar(o, YO);
ok(sql.exec('SELECT * FROM gustos').toArray().length + sql.exec('SELECT * FROM bloqueo').toArray().length === 0, 'al irte no queda nada');

console.log(fallas ? '🔴 ' + fallas + ' fallas' : '✅ gustos: ' + bien + ' comprobaciones');
process.exit(fallas ? 1 : 0);
