/**
 * Las pruebas de ⏰ «¿A qué hora empieza?» (bot/hora.js).
 *
 *     node bot/hora_prueba.mjs            las pruebas
 *     node bot/hora_prueba.mjs --ver DIR  y deja los mensajes en DIR, tal como salen
 *
 * El objeto entero con su SQLite de verdad (`node:sqlite`), el lector de anuncios de verdad y la red simulada; los clics
 * entran por el Worker con su firma.
 */
import fs from 'node:fs';
import * as A from './avisos.js';
import * as HR from './hora.js';
import * as AN from './anotado.js';
import * as V from './vista.js';
import worker from './worker.js';

let buenas = 0, malas = 0;
const ok = (c, t, x = '') => { if (c) buenas++; else malas++; console.log(`  ${c ? '✓' : '✗'} ${t}${c ? '' : '  ' + x}`); };
const MIN = 60000, HORA = 60 * MIN, iso = (ms) => new Date(ms).toISOString();
const [ORG, STAFF, OTRO, DLX] = ['100000000000000001', '100000000000000009', '100000000000000005', A.DUENO];
// un reloj propio: la prueba da lo mismo a cualquier hora
let RELOJ = Date.UTC(2026, 11, 26, 18);
Date.now = () => RELOJ;
const G = '1468472442925092958', CANAL = '300000000000000001';

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) { console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): no se prueba'); process.exit(0); }
const db = new DatabaseSync(':memory:');
let leidas = 0;
const sql = { exec(t0, ...ps) {
  const t = String(t0).trim();
  if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
  const st = db.prepare(t);
  if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); leidas += rows.length; return { toArray: () => rows, rowsWritten: 0 }; }
  return { toArray: () => [], rowsWritten: Number(st.run(...ps).changes) };
} };
const filas = (t, ...p) => sql.exec(t, ...p).toArray();
const par = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const KV = { ['d:' + ORG]: 'orga', ['d:' + STAFF]: 'juez' };
const env = { KV: { get: async (k) => KV[k] || null, put: async () => {}, list: async () => ({ keys: [] }) }, DISCORD_TOKEN: 'x',
  DISCORD_PUBLIC_KEY: hex(await crypto.subtle.exportKey('raw', par.publicKey)) };
let ajustes = {};
const nuevo = async () => {
  const x = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() }, env);
  await new Promise((z) => setTimeout(z, 5));
  x.ajustes = () => ajustes;
  x.persona = (k) => (k === 'p:orga' ? JSON.stringify({ cc: 'co' }) : null);
  return x;
};
let o = await nuevo();
env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: (u, x) => o.fetch(new Request(u, x)) }) };

const red = []; let falla = {}, enHilo = [], nMsg = 0;
globalThis.fetch = async (u0, x = {}) => {
  const u = String(u0), m = x.method || 'GET', ruta = u.replace(/^https:\/\/discord\.com\/api\/v10/, '');
  red.push({ m, u: ruta, b: x.body ? JSON.parse(x.body) : null });
  const f = Object.entries(falla).find(([k]) => new RegExp(k).test(m + ' ' + ruta));
  const st = f ? f[1] : 200, j = m === 'GET' ? enHilo : { id: m === 'PATCH' ? ruta.split('/').pop() : '77' + String(++nMsg).padStart(15, '0') };
  return { ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j), headers: new Headers() };
};
const de = (m, re) => red.filter((x) => x.m === m && re.test(x.u));
const limpia = () => { red.length = 0; falla = {}; enHilo = []; };
const H = { momentoMs: A.momentoMs, zona: (cc) => A.ZONA_BANDERA[String(cc || '').toUpperCase()] || '', pais: (t) => {
  const b = /([\u{1F1E6}-\u{1F1FF}])([\u{1F1E6}-\u{1F1FF}])/u.exec(t);
  return b ? String.fromCharCode(b[1].codePointAt(0) - 0x1F1E6 + 65, b[2].codePointAt(0) - 0x1F1E6 + 65) : A.paisEscrito(t) || ''; } };

// ═══ lo que escribe ══════════════════════════════════════════════════════════
console.log('\n  lo que escribe en «Otra hora»');
const P = Date.UTC(2026, 11, 26, 18, 0);  // 1 PM en Colombia y en el este, 3 PM en Argentina
for (const [t, cc, q] of [
  ['8 PM Colombia', '', P + 7 * HORA], ['8pm 🇨🇴', '', P + 7 * HORA], ['20:00', 'co', P + 7 * HORA], ['20:00 Argentina', 'co', P + 5 * HORA], ['8 PM', 'ar', P + 5 * HORA],
  ['8 PM ET', '', P + 7 * HORA], ['8 de la noche Colombia', '', P + 7 * HORA], ['hoy 8 PM Perú', '', P + 7 * HORA], ['mañana 8 PM Colombia', '', P + 31 * HORA],
  ['mañana 10 de la mañana', 'co', P + 21 * HORA], ['mañana 20:00 Argentina', '', P + 29 * HORA], ['lunes 8 PM Colombia', '', P + 55 * HORA],
  ['en 40 minutos', '', P + 40 * MIN], ['40 min', '', P + 40 * MIN], ['en media hora', '', P + 30 * MIN], ['2 horas', '', P + 2 * HORA], ['en una hora', '', P + HORA],
  ['ahora', '', P], [`<t:${(P + HORA) / 1000}:t>`, '', P + HORA],
  ['8 PM', '', 'pais'], ['8 PM', 'us', 'pais'], ['mañana 8 PM', '', 'pais'], ['8', 'co', 'no'], ['cuando se llene', 'co', 'no'], ['', 'co', 'no'], ['25:00 Colombia', '', 'no'],
  ['10 AM Colombia', '', 'dia']]) {
  const r = HR.leerHora(t, cc, H, P);
  ok(typeof q === 'string' ? r.error === q : r.ini === q, `«${t}»${cc ? ' de alguien de ' + cc : ''} → ${typeof q === 'string' ? 'pregunta: ' + q : iso(q).slice(5, 16)}`, JSON.stringify([r, r.ini && iso(r.ini)]));
}

// ═══ el objeto ═══════════════════════════════════════════════════════════════
const nieve = (ms) => String((BigInt(ms) - 1420070400000n) << 22n);
let serie = 0;
const c = { id: CANAL, sv: 'FFA', svn: 'Freestyle For All', g: G, nombre: 'eventos' };
const texto = (n, h) => `# 🏆 ${n}\n**HORARIO:** ${h}\n**MODALIDAD:** 1V1\n**CUPOS:** 16\n**INSCRIPCIONES:** abiertas`;
const anuncio = (n, h, x = {}) => Object.assign({ id: nieve(T) + '', channel_id: CANAL, content: texto(n, h), timestamp: iso(T), edited_timestamp: null, embeds: [], author: { id: ORG, username: 'orga' } }, x);
// cuándo se publicó el anuncio de cada caso
let T = Date.now() - 5 * MIN;
const caso = (n, h = 'cuando se llene', x = {}, can = c) => { T = Date.now() - 5 * MIN + (++serie) * 1000; const m = anuncio(n, h, x); o.anotar(m, can, T); return m; };
const fila = (ev) => filas('SELECT * FROM hora_ped WHERE ev = ?', ev)[0];
const cuerpo = (ev) => JSON.parse(filas('SELECT cuerpo FROM avisos WHERE id = ?', ev)[0].cuerpo);
const vuelta = (t) => HR.vuelta(o, o.hrH, t);
o.hrH = A.HR_H;

console.log('\n  cuándo pregunta');
let m = caso('NOCHE UNO');
ok(cuerpo(m.id).ini === null && fila(m.id).estado === 0, 'un anuncio sin hora queda por preguntar', JSON.stringify(fila(m.id)));
await vuelta(T + MIN);
ok(!red.length, 'al minuto todavía no: por si corrige el anuncio');
await vuelta(T + 2 * MIN);
const post = de('POST', /messages$/)[0];
ok(red.length === 3 && red[0].u === `/channels/${CANAL}/threads` && red[0].b.type === 12 && /thread-members\/100000000000000001$/.test(red[1].u) && post, 'a los dos, en un hilo privado con esa persona', JSON.stringify(red.map((x) => x.m + x.u)));
const PREG = post.b;
ok(PREG.components[0].content === '<@' + ORG + '>' && !JSON.stringify(PREG.components.slice(1)).includes('<@') && JSON.stringify(PREG.allowed_mentions) === JSON.stringify({ users: [ORG] }) && PREG.enforce_nonce,
  'la mención va afuera del recuadro y suena sólo a esa persona');
const sel = V.piezas(PREG, 3)[0];
ok(sel.options.map((x) => x.label).join() === 'Ya mismo,En 15 minutos,En 30 minutos,En 1 hora,Otra hora' && sel.custom_id.length <= 100, 'el menú, con sus cinco opciones');
limpia(); for (let i = 3; i < 30; i++) await vuelta(T + i * MIN);
o = await nuevo(); o.hrH = A.HR_H; await vuelta(T + 31 * MIN);
ok(!de('POST', /./).length, 'una sola vez, también después de un reinicio');
const hilo1 = fila(m.id).hilo;
const m2 = caso('NOCHE DOS'); limpia(); await vuelta(T + 2 * MIN);
ok(red.filter((x) => x.m === 'POST').length === 1 && red.find((x) => x.m === 'POST').u === `/channels/${hilo1}/messages`, 'la del evento siguiente va al mismo hilo del buzón', JSON.stringify(red.map((x) => x.m + x.u)));
ok(!red.some((x) => /users\/@me/.test(x.u)) && !de('POST', new RegExp(CANAL + '/messages')).length, 'nada por mensaje directo ni en el canal');

const noPregunta = async (t, hacer, x = {}) => {
  const k = caso('CASO ' + (++serie), x.h, x.m, x.c); limpia();
  if (hacer) hacer(k);
  await vuelta(T + (x.min || 2) * MIN); await vuelta(T + ((x.min || 2) + 1) * MIN);
  ok(!de('POST', /./).length, t, JSON.stringify([fila(k.id), red.map((y) => y.m + y.u)]));
  return k;
};
await noPregunta('con hora no pregunta', null, { h: 'EN 30 MINUTOS' });
await noPregunta('en DDF está apagado', null, { c: Object.assign({}, c, { sv: 'DDF', g: '1469009547971526659' }) });
ajustes = { pedir_hora: { DDF: true, FFA: false } };
await noPregunta('y se apaga en FFA desde el Dashboard', null);
m = caso('DIMENSION', 'cuando se llene', {}, Object.assign({}, c, { sv: 'DDF', g: '1469009547971526659' })); limpia(); await vuelta(T + 2 * MIN);
ok(de('POST', /messages$/).length === 1, 'y se prende en DDF');
ajustes = {};
ok(A.ajusteValido('pedir_hora', { DDF: true }).DDF === true && A.ajusteValido('pedir_hora', { DDF: 'si' }) === undefined && A.ajusteValido('pedir_hora', null) === null, 'el ajuste es sí o no por servidor');
const llave = (k, pub) => { sql.exec("INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, visto, texto) VALUES (?, '1', 'FFA', ?, ?, ?, ?, ?, 'x')", 'v' + k.id, G, ORG, pub, pub, pub); };
await noPregunta('con la llave publicada no pregunta', (k) => llave(k, T + MIN)); sql.exec('DELETE FROM vivo');
const rapean = (t) => o.guardar('voz_vivo', { t, g: { [G]: { ab: [], en: [], t, th: t, ha: { [ORG]: 20 } } } });
await noPregunta('con alguien rapeando y el anuncio de hace 10 minutos: ya empezó', () => rapean(T + 11 * MIN), { min: 11 });
m = caso('ESPERA'); limpia(); rapean(T + 2 * MIN); await vuelta(T + 2 * MIN);
ok(!red.length && fila(m.id).estado === 0, 'recién anunciado y rapeando otro evento: espera');
o.guardar('voz_vivo', { t: 0, g: {} }); await vuelta(T + 6 * MIN);
ok(de('POST', /messages$/).length === 1, 'y pregunta cuando terminan');
await noPregunta('cancelado: no', (k) => sql.exec("INSERT INTO cancelados (id, sv, cuerpo, t, por) VALUES (?, 'FFA', '{}', ?, 'x')", k.id, T));
await noPregunta('de hace más de dos horas: no', null, { min: 121 });
sql.exec('INSERT INTO buzon_no (quien, t) VALUES (?, 1)', ORG);
await noPregunta('quien apagó los hilos del buzón: no', null); sql.exec('DELETE FROM buzon_no');
await noPregunta('un anuncio de un bot: no', null, { m: { author: { id: ORG, bot: true } } });
// la red
m = caso('SIN RED'); limpia(); falla = { 'POST .*messages': 503 }; await vuelta(T + 2 * MIN); falla = {}; await vuelta(T + 3 * MIN); await vuelta(T + 4 * MIN);
const nn = de('POST', /messages$/);
ok(nn.length === 2 && nn[0].b.nonce === nn[1].b.nonce && fila(m.id).estado === 1, 'si Discord falla, prueba al minuto siguiente con el mismo nonce', JSON.stringify(nn.length));
m = caso('SIN HILO'); limpia(); falla = { ['POST /channels/' + hilo1]: 404 }; await vuelta(T + 2 * MIN);
ok(de('POST', /threads$/).length === 1 && fila(m.id).msg, 'si su hilo ya no está, abre otro');
sql.exec('DELETE FROM buzon_hilo'); m = caso('SIN PERMISO'); limpia(); falla = { 'POST .*threads': 403 }; await vuelta(T + 2 * MIN); await vuelta(T + 3 * MIN);
ok(de('POST', /./).length === 1 && fila(m.id).estado === 3, 'sin permiso para abrir hilos se calla: nunca cae al canal', JSON.stringify(fila(m.id)));

// ═══ los clics ═══════════════════════════════════════════════════════════════
console.log('\n  quién contesta y dónde queda');
const clic = async (did, custom_id, x = {}) => {
  RELOJ += 5000;
  const cu = JSON.stringify(Object.assign({ type: x.hora === undefined ? 3 : 5, id: String(++serie), token: 't', application_id: 'a', guild_id: x.g || G, channel_id: '5',
    member: { user: { id: did, username: 'u' }, permissions: x.perm || '0', roles: [] }, message: { id: '9', components: [] },
    data: x.hora === undefined ? { custom_id, component_type: 3, values: [x.v] }
      : { custom_id, components: [{ type: 1, components: [{ type: 4, custom_id: 'hora', value: x.hora }] }] } }));
  const ts = String(Math.floor(Date.now() / 1000)), sig = hex(await crypto.subtle.sign('Ed25519', par.privateKey, new TextEncoder().encode(ts + cu)));
  const r = await worker.fetch(new Request('https://x/', { method: 'POST', headers: { 'x-signature-ed25519': sig, 'x-signature-timestamp': ts }, body: cu }), env, { waitUntil() {}, passThroughOnException() {} });
  return r.json();
};
const idM = (ev, q = 'h') => `hr:${q}:${ev}:${ORG}:${G}`;
ajustes = { eventos_discord: { FFA: true } };
m = caso('LA GRANDE'); sql.exec("UPDATE posts SET hecho = 1, msg = '880000000000000001' WHERE id = ?", m.id);
sql.exec("INSERT INTO buzon_hilo (rid, quien, hilo, t, claves, borrado, sv) VALUES ('h9', ?, '990000000000000001', ?, '[]', 0, 'FFA')", ORG, Date.now());
await vuelta(T + 2 * MIN); limpia();
let r = await clic(OTRO, idM(m.id), { v: '30' });
ok(r.type === 4 && r.data.flags & 64 && /quien publicó el anuncio o el staff/.test(JSON.stringify(r.data)) && cuerpo(m.id).ini === null, 'otra persona no puede, y sólo lo ve ella', JSON.stringify(r).slice(0, 200));
r = await clic(STAFF, idM(m.id), { v: '30', perm: '8192', g: '999999999999999999' });
ok(r.type === 4 && cuerpo(m.id).ini === null, 'el staff de otro servidor tampoco');
r = await clic(ORG, idM(m.id), { v: 'otra' });
ok(r.type === 9 && r.data.custom_id === idM(m.id, 'o') && r.data.title.length <= 45 && r.data.components[0].components[0].label.length <= 45, '«Otra hora» abre el formulario');
const FORM = r.data;
r = await clic(ORG, idM(m.id, 'o'), { hora: 'a la noche' });
ok(r.type === 4 && /No entendí la hora/.test(JSON.stringify(r.data)) && cuerpo(m.id).ini === null, 'lo que no se entiende lo dice, y no guarda nada');
const antes = Date.now() + 5000;
r = await clic(ORG, idM(m.id), { v: '30' });
const cu = cuerpo(m.id), INI = cu.ini;
ok(r.type === 7 && Math.abs(INI - antes - 30 * MIN) < 5000 && JSON.stringify(r.data).includes(`<t:${INI / 1000}:t>`) && !JSON.stringify(r.data).includes('La puso'), 'quien publicó elige «En 30 minutos» y la pregunta se vuelve la respuesta', JSON.stringify(r).slice(0, 300));
const CONT = r.data;
ok(o.anunciosVistos(Date.now(), 36, 40).some((x) => x.ini === INI), 'la página la ve ya mismo', JSON.stringify(o.anunciosVistos(Date.now(), 36, 40).slice(0, 2)));
ok(filas('SELECT ini FROM anuncio_autor WHERE id = ?', m.id)[0].ini === INI, 'y el grabador');
ok(filas('SELECT ini, estado FROM ev_discord WHERE id = ?', m.id)[0].ini === INI, 'y el evento de Discord, si está prendido');
ok(filas('SELECT 1 FROM claves WHERE clave = ?', A.clavesEvento('LA GRANDE', INI).guardar).length === 1, 'y las claves de «¿es el mismo evento?»');
ok(o.agendaCiclo().horas.some((x) => x.ev === m.id && x.ini === INI) && !JSON.stringify(o.agendaCiclo().horas).includes(ORG), 'y el ciclo la recibe, sin quién la dijo');
limpia(); await vuelta(Date.now());
ok(de('PATCH', /\/channels\/1500690475089399858\/messages\/880000000000000001/).length === 1 && JSON.stringify(red).includes(`<t:${INI / 1000}:R>`), 'la tarjeta de eventos-hoy se edita con la hora', JSON.stringify(red.map((x) => x.m + x.u)));
limpia(); await vuelta(Date.now()); ok(!de('PATCH', /./).length && !fila(m.id).falta, 'una vez');
// corregirla
sql.exec("UPDATE ev_discord SET estado = 1, ev = '660000000000000001' WHERE id = ?", m.id);
RELOJ += 5000;
r = await clic(STAFF, idM(m.id, 'o'), { hora: 'en 90 minutos', perm: '8192' });
const INI2 = cuerpo(m.id).ini;
ok(r.type === 7 && INI2 - INI > 55 * MIN && JSON.stringify(r.data).includes('La puso <@' + STAFF) && !r.data.allowed_mentions.users, 'el staff la corrige; dice quién, sin sonarle a nadie', JSON.stringify(r).slice(0, 300));
ok(filas('SELECT desde, estado FROM avisos WHERE id = ?', m.id + ':antes')[0].desde === INI2 - A.HR_H.ANTES, 'a más de una hora, con su recordatorio');
limpia(); await vuelta(Date.now());
ok(de('PATCH', /scheduled-events\/660000000000000001/).length === 1 && filas('SELECT ini FROM ev_discord WHERE id = ?', m.id)[0].ini === INI2, 'y el evento de Discord ya creado se mueve');
llave(m, Date.now()); RELOJ += 5000;
r = await clic(ORG, idM(m.id), { v: '60' });
ok(r.type === 4 && /ya empezó/.test(JSON.stringify(r.data)) && cuerpo(m.id).ini === INI2, 'con la llave publicada ya no se cambia'); sql.exec('DELETE FROM vivo');
ajustes = {};

// ═══ la pone por su cuenta ═══════════════════════════════════════════════════
console.log('\n  si la pone por su cuenta');
const abierta = async (n) => { const k = caso(n); await vuelta(T + 2 * MIN); limpia(); return k; };
const mira = (k, x) => HR.mirar(o, HR.abiertas(o), x, A.HR_H, T + 4 * MIN);
m = await abierta('EDITADO'); mira(m, Object.assign({}, m, { content: texto('EDITADO', 'EN 20 MINUTOS'), edited_timestamp: iso(T + 3 * MIN) }));
ok(Math.abs(cuerpo(m.id).ini - (T + 23 * MIN)) < 1500, 'edita el anuncio con «EN 20»: cuenta desde la edición', String(cuerpo(m.id).ini - T));
await vuelta(T + 4 * MIN);
ok(de('PATCH', /messages/).some((x) => /La leí en tu anuncio/.test(JSON.stringify(x.b))) && !de('POST', /./).length, 'y la pregunta se edita sola', JSON.stringify(red.map((x) => x.m + x.u)));
m = await abierta('MENSAJE'); const di = (t, a = ORG) => ({ id: nieve(T + 3 * MIN), channel_id: CANAL, content: t, timestamp: iso(T + 3 * MIN), author: { id: a } });
mira(m, di('empezamos en 20', OTRO)); mira(m, di('las inscripciones cierran en 10 minutos')); mira(m, di('gracias a todos'));
ok(cuerpo(m.id).ini === null, 'lo de otra persona, las inscripciones o la charla no son la hora');
mira(m, di('arrancamos en 20 minutos')); ok(Math.abs(cuerpo(m.id).ini - (T + 23 * MIN)) < 1500, '«arrancamos en 20 minutos» en el canal, sí');
m = await abierta('EN EL HILO'); enHilo = [{ author: { id: ORG }, content: '8 PM', timestamp: iso(T + 5 * MIN) }];
const parT = Math.ceil((T + 5 * MIN) / (2 * MIN)) * 2 * MIN; await vuelta(parT);
const esp = HR.leerHora('8 PM', 'co', H, T + 5 * MIN);
ok(esp.error ? cuerpo(m.id).ini === null : cuerpo(m.id).ini === Math.round(esp.ini / 1000) * 1000, 'la escribe en el hilo, sin país: vale el de su perfil', JSON.stringify([esp, cuerpo(m.id).ini]));
m = await abierta('OTRA VEZ'); const m3 = Object.assign({}, m, { id: nieve(T + 200), content: texto('OTRA VEZ', 'EN 45 MINUTOS'), timestamp: iso(T + 3 * MIN) });
o.anotar(m3, c, T + 3 * MIN); ok(Math.abs((cuerpo(m.id).ini || 0) - (T + 48 * MIN)) < 1500, 'lo publica de nuevo con hora: vale para el primero');
m = await abierta('LLUVIA'); sql.exec("INSERT INTO cancelados (id, sv, cuerpo, t, por) VALUES (?, 'FFA', '{}', 1, 'x')", m.id);
for (let i = 0; i < 7; i++) await vuelta(Math.ceil(T / MIN) * MIN + (4 + i) * MIN);
ok(de('PATCH', /messages/).filter((x) => /Se canceló/.test(JSON.stringify(x.b))).length === 1, 'si se cancela, la pregunta lo dice', JSON.stringify([fila(m.id), red.map((x) => x.m + x.u)]));

// ═══ el aviso de 15 minutos con esa hora ═════════════════════════════════════
console.log('\n  el aviso de 15 minutos');
ok(!AN.horaEditada({ timestamp: iso(T), edited_timestamp: iso(T + 9 * MIN) }, T + HORA, () => null, T + 5 * MIN).cambio, 'editar el anuncio por otra cosa no borra la hora contestada');
let e = AN.horaEditada({ timestamp: iso(T), edited_timestamp: iso(T + 9 * MIN) }, T + HORA, () => T + 2 * HORA, T + 5 * MIN);
ok(e.cambio && e.ini === T + 2 * HORA, 'y si después la escribe en el anuncio, vale ésa');
ok(!AN.horaEditada({ timestamp: iso(T), edited_timestamp: iso(T + 2 * MIN) }, T + HORA, () => T + 2 * HORA, T + 5 * MIN).cambio, 'una edición de antes de contestar, no');
// de punta a punta: contesta «en 15» y a quien se anotó hace 3 minutos, que no vio ninguna hora, también le llega
ajustes = { aviso_anotado: true };
m = caso('QUINCE'); KV['turnos:nombres'] = JSON.stringify({ n: { [A.claveTurno('Orga')]: ORG } });
sql.exec("INSERT INTO inscritos (id, canal, sv, autor_id, autor, pub, ed, texto) VALUES ('i1', 'c', 'FFA', ?, 'x', ?, 0, 'Orga')", ORG, T + 30000);
HR.ponerHora(o, m.id, Date.now() + 15 * MIN, { quien: ORG, por: 'boton' }, A.HR_H);
await o.anotados(Date.now()); limpia();
let n = await AN.vuelta(o, o.anotadosPor, { empujar: async () => 201, claveTurno: A.claveTurno, claveDeNombre: A.claveDeNombre, muerta: () => false, DC: 'https://discord.com/api/v10', UA: 'x' }, Date.now());
ok(n.avisos === 1, 'contesta «En 15 minutos»: el aviso sale en ese minuto, también a quien se anotó recién', JSON.stringify([n, o.anotadosPor && o.anotadosPor.por]));

// ═══ lo que gasta, olvidar y el texto ════════════════════════════════════════
console.log('\n  lo que gasta y lo que se borra');
sql.exec('UPDATE hora_ped SET estado = 3, falta = 0'); o.rutaOlvidar('hora_ped'); HR.abiertas(o);
o = await nuevo(); o.hrH = A.HR_H; leidas = 0; await vuelta(Date.now());
ok(leidas <= 1, 'con nada abierto y el objeto recién despierto, un minuto cuesta una fila', String(leidas));
ok(filas('PRAGMA table_info(hora_ped)').some((x) => x.name === 'quien'), 'se muda con la cuenta');
HR.olvidar(o, ORG); ok(!filas('SELECT 1 FROM hora_ped WHERE autor = ? OR quien = ?', ORG, ORG).length, '«olvidarme» borra quién');
HR.limpiar(o, Date.now() + 31 * 24 * HORA); ok(!filas('SELECT 1 FROM hora_ped').length, 'y al mes se borra todo');
const TODO = JSON.stringify([PREG, CONT, FORM, HR.ERRORES]);
ok(!/\bjug(ar|as|á|ada)\b|\b(vos|tenés|podés|elegí|poné|escribí|mirá)\b|[—–]/i.test(TODO), 'en tú, sin «jugar» y sin rayas largas');
ok(V.medir(PREG).ok !== false && V.medir(CONT).ok !== false, 'entra en los topes de Discord', JSON.stringify(V.medir(PREG)));
if (process.argv[2] === '--ver') {
  const d = process.argv[3]; fs.mkdirSync(d, { recursive: true });
  for (const [k, x] of Object.entries({ pregunta: PREG, otra_hora: FORM, contestada: CONT, errores: HR.ERRORES })) fs.writeFileSync(`${d}/${k}.json`, JSON.stringify(x, null, 1) + '\n');
}
console.log(`\n  ${malas ? '✗' : '✓'} hora: ${buenas} bien, ${malas} mal`);
process.exit(malas ? 1 : 0);
