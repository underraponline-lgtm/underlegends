/**
 * Las pruebas de 📅 los eventos programados de cada servidor (bot/programados.js).
 *
 *     node bot/programados_prueba.mjs
 *
 * El objeto entero con su SQLite de verdad (`node:sqlite`) y el lector de anuncios de verdad; Discord, simulado.
 */
import * as A from './avisos.js';
import * as HR from './hora.js';
import * as PR from './programados.js';

let buenas = 0, malas = 0;
const ok = (c, t, x = '') => { if (c) buenas++; else malas++; console.log(`  ${c ? '✓' : '✗'} ${t}${c ? '' : '  ' + x}`); };
const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA, iso = (ms) => new Date(ms).toISOString();
const [ORG, OTRO, YO] = ['100000000000000001', '100000000000000005', '1550026808404217926'];
let RELOJ = Date.UTC(2026, 11, 27, 0, 33);
Date.now = () => RELOJ;

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) { console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): no se prueba'); process.exit(0); }
let db, sql, o, ajustes = {}, red = [], discord = {};
const env = { KV: { get: async () => null, put: async () => {}, list: async () => ({ keys: [] }) }, DISCORD_TOKEN: 'x' };
const G = { CH: '1074328197400887388', SR: '492346406976356374', FFA: '1468472442925092958' };
globalThis.fetch = async (u0, x = {}) => {
  const u = String(u0); red.push((x.method || 'GET') + ' ' + u.replace('https://discord.com/api/v10', ''));
  const g = /guilds\/(\d+)\/scheduled-events$/.exec(u), v = g && discord[g[1]];
  const st = typeof v === 'number' ? v : 200;
  return { ok: st < 300, status: st, json: async () => (Array.isArray(v) ? v : g ? [] : {}), text: async () => '', headers: new Headers() };
};
const nuevo = async () => {
  db = new DatabaseSync(':memory:');
  sql = { exec(t0, ...ps) {
    const t = String(t0).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const r = st.all(...ps); return { toArray: () => r, rowsWritten: 0 }; }
    return { toArray: () => [], rowsWritten: Number(st.run(...ps).changes) };
  } };
  o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() }, env);
  await new Promise((z) => setTimeout(z, 5));
  o.ajustes = () => ajustes;
  o.avisosTodos = () => filas('SELECT id, sv, cuerpo, creado, estado, cursor, enviados, fallos FROM avisos ORDER BY creado DESC');
  ajustes = {}; red = []; discord = {};
  o.guardar('canales', { t: RELOJ, yo: YO, lista: [], guilds: Object.entries(G).map(([sv, g]) => ({ sv, svn: 'Servidor ' + sv, g })) });
};
const filas = (t, ...p) => sql.exec(t, ...p).toArray();
const nieve = (ms, n = 7) => String(((BigInt(ms) - 1420070400000n) << 22n) | BigInt(n));
const evento = (nombre, ini, x = {}) => Object.assign({ id: nieve(RELOJ - MIN, evento.n = (evento.n || 0) + 1), name: nombre, description: '',
  scheduled_start_time: iso(ini), status: 1, entity_type: 2, creator_id: ORG, creator: { username: 'orga' } }, x);
const pasa = async (min) => { for (let i = 0; i < min; i++) { RELOJ += MIN; await PR.vuelta(o, A.PR_H, RELOJ); } };
const prog = (id) => filas('SELECT * FROM programado WHERE id = ?', id)[0];
const avisos = () => filas("SELECT id, estado, cuerpo FROM avisos WHERE estado != 2 AND id NOT LIKE '%:%'").map((r) => ({ id: r.id, ...JSON.parse(r.cuerpo) }));
const anuncio = (sv, n, h, x = {}) => {
  const m = Object.assign({ id: nieve(RELOJ), channel_id: '300000000000000001', timestamp: iso(RELOJ), edited_timestamp: null, embeds: [], author: { id: ORG, username: 'orga' },
    content: `# 🏆 ${n}\n**HORARIO:** ${h}\n**MODALIDAD:** 1V1\n**CUPOS:** 16\n**INSCRIPCIONES:** abiertas` }, x);
  o.anotar(m, { id: '300000000000000001', sv, svn: sv, g: G[sv], nombre: 'eventos' }, RELOJ);
  return m;
};

console.log('\n  qué es una competencia');
for (const [n, si] of [['🎁 NAVIDAD FREESTYLE RAP BATTLE 2026 🎁', 1], ['🏟️ | 𝗞𝗬𝗦𝗦 🆚️ 𝗦𝗜𝗘𝗧𝗘𝗣𝗢', 1], ['COPA SERPIENTE 3', 1], ['Noche de 1v1', 1], ['Noche de películas', 0], ['Torneo de Minecraft', 0],
  ['Reunión de staff', 0], ['Cypher de los viernes', 0], ['Escucha del disco nuevo de rap', 0]]) {
  ok(PR.esCompe(n) === !!si, `«${n}» ${si ? 'sí' : 'no'}`);
}
ok(PR.esCompe('HADES', 'Inscripciones abiertas, 16 cupos') && !PR.esCompe('HADES', ''), 'un nombre que no lo dice vale por su descripción');
ok(PR.esDuelo('𝗞𝗬𝗦𝗦 🆚️ 𝗦𝗜𝗘𝗧𝗘𝗣𝗢') && !PR.esDuelo('Batalla 1 vs 1') && !PR.esDuelo('COPA 2v2'), 'el duelo, y no el formato');
ok(PR.mismo('RAP DE CALLE VOL 3', 'rap de calle vol. 3') && !PR.mismo('INFIERNO VOL 11', 'INFIERNO VOL 12') && !PR.mismo('Copa Freestyle', 'Liga Freestyle'), 'el mismo nombre, con su número');

console.log('\n  Cypherhood: sin anuncio en ningún canal');
await nuevo();
let ini = RELOJ + 57 * MIN;
const nav = evento('🎁 NAVIDAD FREESTYLE RAP BATTLE 2026 🎁', ini);
discord[G.CH] = [nav];
await pasa(5);
ok(prog(nav.id) && prog(nav.id).nombre === 'NAVIDAD FREESTYLE RAP BATTLE 2026' && !avisos().length, 'lo encuentra en minutos y espera por si publican el anuncio', JSON.stringify([prog(nav.id), avisos()]));
ok(PR.paraCiclo(o).length === 1 && !JSON.stringify(o.agendaCiclo().programados).includes(ORG), 'ya va al calendario, sin quién lo creó');
await pasa(16);
let av = avisos();
ok(av.length === 1 && av[0].id === nav.id && av[0].ini === ini && av[0].url === `https://discord.com/events/${G.CH}/${nav.id}` && av[0].svn === 'Servidor CH', 'y se anuncia una vez, con su hora', JSON.stringify(av));
ok(filas('SELECT id FROM posts').length === 1 && filas('SELECT autor FROM anuncio_autor')[0].autor === ORG && !filas('SELECT id FROM ev_discord').length, 'sale en eventos-hoy, el grabador lo sabe y no se crea otro evento en su Discord');
await pasa(10);
ok(avisos().length === 1 && filas('SELECT id FROM posts').length === 1, 'y no se repite');
o.inscDe = () => [{ sv: 'CH', texto: 'Kravitz 🇨🇷', autor_id: OTRO, pub: RELOJ }];
await o.anotados(RELOJ);
ok(o.anotadosPor && (o.anotadosPor.por[nav.id] || []).length === 1, 'quien se anota queda en ese evento: a él le llega el de 15 minutos', JSON.stringify(o.anotadosPor));
nav.scheduled_start_time = iso(ini + 30 * MIN);
await pasa(4);
ok(avisos()[0].ini === ini + 30 * MIN && prog(nav.id).estado === 1, 'le cambian la hora y el aviso la sigue', JSON.stringify(avisos()));
discord[G.CH] = [];
await pasa(3);
ok(prog(nav.id).estado === 1, 'falta una vez: todavía no es una cancelación');
await pasa(3);
ok(prog(nav.id).estado === 2, 'falta dos: lo borraron');
RELOJ += RELOJ / MIN % 2 ? MIN : 0; red = [];
await o.cancelaciones(Math.floor(RELOJ / MIN) % 2 ? RELOJ + MIN : RELOJ);
ok(filas('SELECT por FROM cancelados')[0]?.por === 'evento' && !red.some((x) => /channels\/undefined/.test(x)), 'y se cancela como cualquiera', JSON.stringify([filas('SELECT * FROM cancelados'), red]));

console.log('\n  borrado y creado otra vez');
await nuevo();
ini = RELOJ + 30 * MIN;
const e1 = evento('COPA DEL BARRIO', ini);
discord[G.CH] = [e1];
await pasa(5);
const e2 = evento('Copa del Barrio', ini + 15 * MIN);
discord[G.CH] = [e2];
await pasa(8);
av = avisos();
ok(av.length === 1 && av[0].id === e1.id && av[0].ini === ini + 15 * MIN && av[0].url.endsWith(e2.id) && !prog(e1.id) && prog(e2.id).estado === 1, 'es el mismo aviso, con la hora y el enlace nuevos', JSON.stringify([av, prog(e2.id)]));

console.log('\n  con un anuncio');
await nuevo();
ini = RELOJ + 2 * HORA;
const m1 = anuncio('FFA', 'HADES', 'cuando se llene');
const h1 = evento('HADES 🔥', ini);
discord[G.FFA] = [h1];
await pasa(3);
ok(avisos().length === 1 && avisos()[0].id === m1.id && avisos()[0].ini === ini && prog(h1.id).estado === 4, 'el anuncio sin hora toma la del evento', JSON.stringify([avisos(), prog(h1.id)]));
const hp = filas('SELECT * FROM hora_ped WHERE ev = ?', m1.id)[0];
ok(hp.estado === 2 && hp.por === 'dc' && !red.some((x) => /threads/.test(x)), 'y ya no se le pregunta al organizador');
ok(JSON.stringify(HR.contestada(hp)).includes('evento que crearon en Discord') && !JSON.stringify(HR.contestada(hp)).includes('La puso'), 'si ya se le había preguntado, dice de dónde salió');
ok(o.agendaCiclo().horas.some((x) => x.ev === m1.id && x.ini === ini) && !PR.paraCiclo(o).length, 'el ciclo recibe la hora, y no un evento de más');
await nuevo();
const m2 = anuncio('FFA', 'HADES', `<t:${(RELOJ + HORA) / 1000 | 0}:t>`);
discord[G.FFA] = [evento('Hades', RELOJ + HORA + 5 * MIN)];
await pasa(22);
ok(avisos().length === 1 && avisos()[0].id === m2.id, 'el anuncio que ya tenía hora: nada nuevo', JSON.stringify(avisos()));
await nuevo();
anuncio('FFA', 'HADES', 'cuando se llene', { author: { id: OTRO, username: 'otro' } });
discord[G.FFA] = [evento('BATALLA DE SOMBRAS', RELOJ + HORA)];
await pasa(25);
ok(avisos().length === 1 && avisos()[0].ini === null, 'uno que podría ser el mismo y no se sabe: no suena ni se le inventa la hora', JSON.stringify(avisos()));

console.log('\n  el anuncio llega después');
await nuevo();
ini = RELOJ + 30 * MIN;
const e3 = evento('BATALLA DE SOMBRAS', ini);
discord[G.FFA] = [e3];
await pasa(4);
ok(avisos().length === 1, 'ya se avisó con el evento');
const m3 = anuncio('FFA', 'BATALLA DE SOMBRAS VOL 1', 'cuando se llene');
av = avisos();
ok(av.length === 1 && av[0].id === e3.id && av[0].url.endsWith(m3.id) && av[0].mod && prog(e3.id).estado === 4 && filas('SELECT id FROM posts').length === 1, 'no suena dos veces, y el enlace lleva al anuncio', JSON.stringify(av));

console.log('\n  lo que no se anuncia');
await nuevo();
const du = evento('🏟️ | 𝗞𝗬𝗦𝗦 🆚️ 𝗦𝗜𝗘𝗧𝗘𝗣𝗢', RELOJ + HORA), pe = evento('Noche de películas', RELOJ + HORA), nu = evento('COPA NUESTRA', RELOJ + HORA, { creator_id: YO }), le = evento('COPA LEJANA', RELOJ + 3 * DIA);
discord[G.SR] = [du, pe, nu, le];
await pasa(30);
ok(!avisos().length, 'ni un duelo, ni una noche de películas, ni el que creó el bot, ni el de dentro de tres días', JSON.stringify(avisos()));
const pc = PR.paraCiclo(o);
ok(prog(du.id).nombre === 'KYSS vs SIETEPO' && pc.map((x) => x.nombre).join() === 'KYSS vs SIETEPO,COPA LEJANA' && pc[0].duelo === 1, 'al calendario van el duelo y el lejano', JSON.stringify(pc));
RELOJ = Date.parse(le.scheduled_start_time) - 170 * MIN;
await pasa(2);
av = avisos();
ok(av.length === 1 && av[0].t === 'COPA LEJANA' && av[0].id !== le.id && Math.abs(A.msDeId(av[0].id) - (av[0].ini - DIA)) < 1000, 'el lejano suena tres horas antes, y sus inscripciones cuentan desde el día anterior', JSON.stringify(av));
await nuevo();
const se = evento('BATALLA SEMANAL', RELOJ + 35 * MIN, { recurrence_rule: { frequency: 2 } });
discord[G.CH] = [se];
await pasa(5);
RELOJ += 2 * HORA; se.scheduled_start_time = iso(Date.parse(se.scheduled_start_time) + 7 * DIA);
await pasa(12);
ok(avisos().length === 1 && prog(se.id).estado === 0, 'el semanal ya jugado espera su próxima fecha');
RELOJ = Date.parse(se.scheduled_start_time) - HORA;
await pasa(12);
ok(new Set(avisos().map((x) => x.id)).size === 2, 'y vuelve a sonar esa semana', JSON.stringify(avisos()));

console.log('\n  los pedidos a Discord');
await nuevo();
discord[G.CH] = 403;
await pasa(60);
ok(red.length <= 3 * 6 + 1, `tres servidores sin nada en una hora: ${red.length} pedidos`);
ok(PR.cuentas(o).err.CH === 403, 'el que no deja leer queda anotado');
ajustes = { leer_programados: { CH: false } }; red = [];
await pasa(30);
ok(!red.some((x) => x.includes(G.CH)), 'y se apaga por servidor');
ok(JSON.stringify(A.ajusteValido('leer_programados', { CH: false })) === '{"CH":false}' && A.ajusteValido('leer_programados', { CH: 'x' }) === undefined, 'el ajuste, sólo sí o no');
PR.olvidar(o, ORG);
ok(!filas("SELECT 1 AS x FROM programado WHERE autor = ?", ORG).length, 'quien pide que lo olviden, sale');

console.log(`\n  ${buenas} bien, ${malas} mal\n`);
process.exit(malas ? 1 : 0);
