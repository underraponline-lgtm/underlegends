// 🙋 La prueba de anotarse a un evento desde la página (27/12/2026, bot/anotarse.js): apagado de fábrica, qué escribe el bot y de quién es, en qué
// canal, una sola vez, los «no» con su razón, bajarse, entrar al servidor con el mismo toque y las puertas. node bot/anotarse_prueba.mjs
import * as W from './anotarse.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); } else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 700) : '')); }
};
const ANA = '700000000000000001', BEA = '700000000000000002', G = '800000000000000001';
const C_AN = '810000000000000001', C_IN = '810000000000000002', C_IN2 = '810000000000000003';
const META = { inscribir: { FFA: [[C_IN2, 'otra', 'zzz'], [C_IN, 'cat1', 'abc']], DRA: [[C_AN, 'cat1', 'dra']] } };

// ── lo puro ──
const m = (id, bot, content) => ({ author: { id, bot }, content });
ok(W.autorDe(m(ANA, false, 'Ana')) === ANA && W.autorDe(m(W.APP, true, W.textoDe('Ana', 'ar', ANA))) === ANA && W.autorDe(m('9', true, 'x <@' + ANA + '>')) === '' && W.autorDe(m(W.APP, true, 'INSCRIPCIONES ABIERTAS')) === '',
  'la que pone el bot es de la persona que menciona; la de otro bot, de nadie');
ok(W.textoDe('Ana', 'ar', ANA) === 'Ana 🇦🇷 <@' + ANA + '>', 'lo que escribe: nombre, bandera y la cuenta');
ok(W.nombreLimpio(' Lil  Ana 🇦🇷 ').aka === 'Lil Ana' && ['x', 'yo', 'https://a.b', '@everyone', '<@1>', 'a b c d', 'uno/dos', 'q'.repeat(30), '¿ana?'].every((x) => W.nombreLimpio(x).error), 'un nombre, no una frase, un link ni una mención');
const url = 'https://discord.com/channels/' + G + '/' + C_AN + '/1';
ok(W.canalDe(url, META.inscribir.FFA, [{ id: C_AN, p: 'cat1' }]) === C_IN && W.canalDe(url, META.inscribir.FFA, []) === C_IN2 && W.canalDe(url, META.inscribir.DRA, []) === '' && W.canalDe(url, null, null) === '',
  'el canal de su categoría, si no el primero, y nunca el del anuncio');
const L1 = [{ id: C_AN, p: 'cat1' }], V = (id, p) => ({ id, p, sv: 'X' });
ok(W.canalDe(url, null, L1, [V(C_IN, 'cat1')]) === C_IN && W.canalDe(url, undefined, L1, [V(C_IN2, 'otra')]) === C_IN2, 'un servidor que no está en la lista a mano: el que encontró el vigía');
ok(W.canalDe(url, [[C_IN2, 'cat1', 'x']], L1, [V(C_IN, 'cat1')]) === C_IN, 'el de la lista ya no existe: se usa el que hay');
ok(W.canalDe(url, META.inscribir.FFA, L1, [V(C_IN2, 'otra'), V(C_IN, 'cat1')]) === C_IN && W.canalDe(url, [[C_IN, 'cat1', 'x']], L1, [V(C_IN2, 'cat1'), V(C_IN, 'cat1')]) === C_IN, 'con varios, el que dice la lista');
ok(W.canalDe(url, null, L1, [V(C_IN, 'cat1'), V(C_IN2, 'cat1')]) === '' && W.canalDe(url, null, L1, [V(C_IN, 'a'), V(C_IN2, 'b')]) === '' && W.canalDe(url, null, L1, [V(C_AN, 'cat1')]) === '',
  'varios y nadie dijo cuál: no se adivina, y el del anuncio nunca');
const x1 = [{ texto: 'INSCRIPCIONES ABIERTAS' }, { texto: 'Ana 🇦🇷' }, { texto: '¿ya cerradas las inscripciones?' }];
ok(!W.cerradas(x1) && W.cerradas([...x1, { texto: 'INSCRIPCIONES CERRADAS' }]) && !W.cerradas([{ texto: 'inscripciones cerradas' }, { texto: 'se abren inscripciones' }]), 'cerradas: lo último que se dijo, y una pregunta no cierra');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const A = await import('./avisos.js');
  const db = new DatabaseSync(':memory:');
  let escritas = 0, kv = 0;
  const sql = { exec(q, ...ps) {
    const t = String(q).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const r = st.run(...ps); escritas += Number(r.changes);
    return { toArray: () => [], rowsWritten: Number(r.changes) };
  } };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
    { DISCORD_TOKEN: 'x'.repeat(30), KV: { get: async (k) => (k === 'meta' ? JSON.stringify(META) : null), put: async () => { kv += 1; } } });
  await new Promise((r) => setTimeout(r, 5));
  const pedir = async (ruta, d) => { const r = await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d), headers: { 'content-type': 'application/json' } })); return r.json(); };
  // 🌐 Discord de mentira
  const dc = [], real = globalThis.fetch;
  let dentro = 200, manda = 200, borra = 204, une = 201, n = 0, mudo = null;
  globalThis.fetch = async (u, op = {}) => {
    const s = String(u), me = op.method || 'GET';
    dc.push([me, s.replace('https://discord.com/api/v10', ''), op.body ? JSON.parse(op.body) : null]);
    if (me === 'PUT') return new Response(une === 201 ? '{}' : JSON.stringify({ code: 30001 }), { status: une });
    if (me === 'DELETE') return new Response(null, { status: borra });
    if (/\/roles$/.test(s)) return new Response(JSON.stringify([{ id: '31', name: 'Organizador', permissions: '0' }, { id: '32', name: 'Fan', permissions: '0' }]));
    if (/\/members\//.test(s)) return new Response(JSON.stringify({ roles: /\/9$/.test(s) ? ['31'] : ['32'], communication_disabled_until: mudo }), { status: dentro });
    if (me === 'POST') { n += 1; return new Response(JSON.stringify({ id: '82000000000000000' + n, timestamp: new Date().toISOString() }), { status: manda }); }
    return new Response('[]');
  };
  const H1 = 3600000, sf = (t) => String((BigInt(t - 1420070400000) << 22n));
  const EV1 = sf(Date.now() - 2 * H1), EV2 = sf(Date.now() - 2 * H1 + 5), EV3 = sf(Date.now() - 2 * H1 + 9);
  const poner = (id, sv, ini) => o.sql.exec('INSERT INTO avisos (id, sv, cuerpo, estado, creado, desde, hasta) VALUES (?, ?, ?, 1, ?, 0, 0)', id, sv,
    JSON.stringify({ tipo: 'evento', sv, t: 'COPA', ini, url: 'https://discord.com/channels/' + G + '/' + C_AN + '/' + id }), Date.now());
  poner(EV1, 'FFA', Date.now() + H1); poner(EV2, 'DRA', Date.now() + H1); poner(EV3, 'FFA', Date.now() - H1);
  o.guardar('canales', { lista: [{ id: C_AN, p: 'cat1' }] });
  const a = (quien, ev, x) => pedir('anotarse-anotar', Object.assign({ quien, ev, aka: 'Ana', cc: 'ar', lista: true }, x));

  ok((await a(ANA, EV1)).error === 'apagado' && !dc.length && (await pedir('anotarse-ver', { quien: ANA })).on === 0, 'de fábrica está apagado y no toca Discord');
  await pedir('anotarse-ciclo', { accion: 'prender' });
  const r1 = await a(ANA, EV1);
  const post = dc.find((x) => x[0] === 'POST');
  ok(r1.ok && post[1] === '/channels/' + C_IN + '/messages' && post[2].content === 'Ana 🇦🇷 <@' + ANA + '>' && !post[2].allowed_mentions.parse.length && post[2].enforce_nonce && post[2].nonce.length <= 25,
    'escribe en el canal de ese evento, sin que suene', [r1, post]);
  const ins = db.prepare('SELECT autor_id, texto FROM inscritos').all();
  ok(ins.length === 1 && ins[0].autor_id === ANA && A.anotadosDe([{ id: EV1, sv: 'FFA', ini: Date.now() + H1, pub: 1 }], [{ sv: 'FFA', pub: 2, texto: ins[0].texto, autor_id: ANA }])[EV1][0].aka === 'Ana', 'y ya sale en la lista de anotados, a su nombre', ins);
  dc.length = 0;
  const r2 = await a(ANA, EV1);
  ok(r2.ya === 1 && r2.web === 1 && !dc.length, 'dos veces no: ya está', r2);
  o.sql.exec("INSERT INTO inscritos (id, canal, nombre, sv, autor_id, autor, pub, ed, texto) VALUES ('5', ?, '', 'FFA', ?, 'bea', ?, 1, 'Bea 🇨🇱')", C_IN, BEA, Date.now());
  const r3 = await a(BEA, EV1);
  ok(r3.ya === 1 && !r3.web && !dc.length, 'si ya te anotaste en Discord, no te pone otra vez', r3);
  // 🕐 un anuncio sin hora: se puede, hasta tres horas después de publicado (4 de los 6 eventos del 31/12 a la noche)
  const EV7 = sf(Date.now() - 2 * H1 + 17), EV8 = sf(Date.now() - 4 * H1); poner(EV7, 'FFA', null); poner(EV8, 'FFA', null);
  const r7 = await a(ANA, EV7), p7 = dc.filter((x) => x[0] === 'POST').length;
  ok(r7.ok && r7.ini === null && p7 === 1 && (await a(ANA, EV8)).error === 'empezo', 'sin hora en el anuncio también se anota, y a las tres horas ya no', [r7, dc]);
  o.sql.exec("INSERT INTO inscritos (id, canal, nombre, sv, autor_id, autor, pub, ed, texto) VALUES ('8', ?, '', 'FFA', '700000000000000012', 'leo', ?, 1, 'Leo 🇵🇪')", C_IN, Date.now());
  o.sql.exec('UPDATE avisos SET estado = 2 WHERE id = ?', EV1);
  const r8 = await a('700000000000000012', EV7, { aka: 'Leo', cc: 'pe' });
  ok(r8.ya === 1 && !r8.web, 'y si ya lo escribiste en Discord, tampoco te pone dos veces', r8);
  o.sql.exec('UPDATE avisos SET estado = 1 WHERE id = ?', EV1); o.sql.exec("DELETE FROM inscritos WHERE id = '8' OR ev = ?", EV7); o.sql.exec('DELETE FROM avisos WHERE id IN (?, ?)', EV7, EV8); o.sql.exec('DELETE FROM anot_web WHERE ev = ?', EV7);
  if (o.rutaOlvidar) o.rutaOlvidar('insc:FFA'); dc.length = 0;
  // 🔴 un servidor que no está en `meta.inscribir` y sí tiene su canal (EFS, MOB, WOF…)
  const EV9 = sf(Date.now() - 2 * H1 + 13); poner(EV9, 'EFS', Date.now() + H1);
  ok((await a(ANA, EV9)).error === 'sin_canal', 'sin canal conocido, lleva al anuncio');
  o.guardar('canales', { lista: [{ id: C_AN, p: 'cat1' }], inscripciones: [{ id: C_IN2, sv: 'WOF', p: 'cat1' }, { id: '810000000000000009', sv: 'EFS', p: 'cat1' }] });
  const r9 = await a(ANA, EV9);
  ok(r9.ok && dc.find((x) => x[0] === 'POST')[1] === '/channels/810000000000000009/messages', 'y con el que encontró el vigía, lo anota ahí', [r9, dc]);
  const cl = Object.fromEntries((o.clicsBuf && [...o.clicsBuf.values()][0]) || []);
  ok(cl['anotarse:quedó en la lista'] >= 1 && cl['anotarse:no, sin canal'] >= 1 && !JSON.stringify(cl).includes(ANA) && W.cuenta('/anotarse-ver', { ok: true }) === '' && A.claveClic('anotarse:no, sin canal'),
    'y se cuenta en qué terminó cada intento, sin decir de quién', cl);
  await W.bajar(o, { quien: ANA, ev: EV9 }); o.sql.exec('DELETE FROM anot_web WHERE ev = ?', EV9); o.guardar('canales', { lista: [{ id: C_AN, p: 'cat1' }] }); dc.length = 0;
  ok((await a(ANA, EV2)).error === 'sin_canal' && (await a(ANA, EV3)).error === 'empezo' && (await a(ANA, '123456789012345678')).error === 'no_existe' && (await a(ANA, EV1 + '9')).error && !dc.length, 'sin canal, ya empezado o que no existe: dice cuál');
  const CIRO = '700000000000000003';
  ok((await a(CIRO, EV1, { lista: false, aka: 'https://x.y' })).error === 'nombre' && (await a(CIRO, EV1, { lista: false, cc: '' })).error === 'pais' && !dc.length, 'quien no está en la Lista: un nombre de verdad y su país');
  dentro = 404;
  const r4 = await a(CIRO, EV1, { lista: false, aka: 'Ciro' });
  dentro = 200; manda = 403;
  const r5 = await a(CIRO, EV1, { lista: false, aka: 'Ciro' });
  manda = 200;
  ok(r4.error === 'afuera' && r5.error === 'sin_permiso' && !db.prepare('SELECT 1 FROM anot_web WHERE quien = ?').all(CIRO).length, 'afuera del servidor o sin permiso: no queda a medias', [r4, r5]);
  const r6 = await a(CIRO, EV1, { lista: false, aka: 'Ciro', cc: 'co' });
  const v6 = await pedir('anotarse-ver', { quien: CIRO });
  ok(r6.ok && v6.aka === 'Ciro' && v6.cc === 'co' && v6.ev.join() === EV1, 'y su nombre y su país se recuerdan para la próxima', v6);
  borra = 500; const b0 = await pedir('anotarse-bajar', { quien: CIRO, ev: EV1 }); borra = 204; dc.length = 0;
  const b1 = await pedir('anotarse-bajar', { quien: CIRO, ev: EV1 }), b2 = await pedir('anotarse-bajar', { quien: BEA, ev: EV1 });
  ok(b0.error === 'discord' && b1.ok && dc.length === 1 && dc[0][0] === 'DELETE' && !db.prepare("SELECT 1 FROM inscritos WHERE autor_id = ?").all(CIRO).length && b2.error === 'no_esta' && db.prepare('SELECT 1 FROM inscritos WHERE autor_id = ?').all(BEA).length === 1, 'bajarse borra el mensaje del bot, y nunca el que escribiste tú', [b0, b1, b2]);
  // 🔁 las fallas de la revisión del 27/12
  const dijo = (id, quien, texto, canal = C_IN) => { o.sql.exec("INSERT INTO inscritos (id, canal, nombre, sv, autor_id, autor, pub, ed, texto) VALUES (?, ?, '', 'FFA', ?, 'x', ?, 1, ?)", id, canal, quien, Math.floor(Date.now() / 1000) * 1000, texto); o.rutaOlvidar('insc:FFA'); };
  const DANI = '700000000000000004', EVA = '700000000000000005', FER = '700000000000000006', GIO = '700000000000000007', HUGO = '700000000000000008';
  dijo('71', DANI, 'buenas gente hoy se prende todo');
  const c1 = await a(DANI, EV1, { aka: 'Dani' });
  ok(c1.ok && !c1.ya, 'hablar en el canal no es anotarse', c1);
  mudo = new Date(Date.now() + 5 * H1).toISOString();
  const c2 = await a(EVA, EV1, { aka: 'Eva' }); mudo = null;
  ok(c2.error === 'silenciado' && c2.hasta > Date.now() && !db.prepare('SELECT 1 FROM anot_web WHERE quien = ?').all(EVA).length, 'silenciado en ese servidor: tampoco por acá, y no gasta uno del día', c2);
  dijo('72', EVA, 'se cierran las inscripciones jaja');
  const c3 = await a(EVA, EV1, { aka: 'Eva' });
  ok(c3.ok && !c3.ya, 'cualquiera no cierra las inscripciones', c3);
  // dos eventos del mismo servidor a la vez: cada una es del suyo
  const EV4 = sf(Date.now() - H1); poner(EV4, 'FFA', Date.now() + 3 * H1);
  const c4 = await a(ANA, EV4), c5 = await a(FER, EV4, { aka: 'Fer y Gol' });
  await o.anotados(Date.now());
  const por = o.anotadosPor.por, nom = (id) => (por[id] || []).map((y) => y.aka).join();
  ok(c4.ok && !c4.ya && c5.ok && /Ana/.test(nom(EV1)) && !/Fer/.test(nom(EV1)) && nom(EV4) === 'Ana,Fer y Gol', 'dos eventos del mismo servidor: cada quien en el que tocó, y un nombre con «y» es uno', [c4, c5, por]);
  // ⏰ el aviso de 15 minutos: con lo que lee el vigía de verdad, nadie anotado desde la página pasa por «se bajó»
  const AN = await import('./anotado.js'), L = {}, m1 = o.anotadosPor.insc.filter((x) => x.ev);
  AN.apuntarLeidas(L, 'FFA', m1.map((x, i) => ({ id: String(i), author: { id: W.APP, bot: true }, content: x.texto, timestamp: new Date(x.pub).toISOString() })), 1, Date.now() + 1000);
  const yo = por[EV4].concat(por[EV1].filter((y) => m1.some((x) => x.autor_id === y.autor)));
  ok(yo.length >= 4 && AN.bajaron(yo, L.FFA, [], Date.now() + 2000).size === 0, 'a quien se anotó desde la página no se le toma por bajado', [yo, [...L.FFA.ids]]);
  const nonces = dc.filter((x) => x[0] === 'POST').map((x) => x[2].nonce);
  // 🚦 anotarse y bajarse sin parar
  dc.length = 0; let vueltas = 0, tope = null;
  for (let i = 0; i < 12 && !tope; i++) { const x = await a(GIO, EV1, { aka: 'Gio' }); if (x.error) tope = x.error; else { vueltas++; await pedir('anotarse-bajar', { quien: GIO, ev: EV1 }); } }
  const nn = dc.filter((x) => x[0] === 'POST').map((x) => x[2].nonce);
  ok(tope === 'tope' && vueltas === W.DIA_MAX && new Set(nn).size === nn.length && nn.every((x) => x.length <= 25) && new Set(nonces).size === nonces.length, 'anotarse y bajarse sin parar llega al tope, y volver a anotarse escribe un mensaje nuevo', [tope, vueltas, nn]);
  // ✂️ se cortó antes de guardar el mensaje: pasado un minuto se puede de nuevo, y si el mensaje existe el vigía completa la fila
  o.sql.exec("INSERT INTO anot_web (ev, quien, sv, canal, aka, cc, t) VALUES (?, ?, 'FFA', ?, 'Hugo', 'ar', ?)", EV1, HUGO, C_IN, Date.now() - 90000);
  const he = W.eventoDe(o, { id: '555', author: { id: W.APP, bot: true }, content: 'Hugo 🇦🇷 <@' + HUGO + '>' }, C_IN), h1 = await pedir('anotarse-bajar', { quien: HUGO, ev: EV1 });
  o.sql.exec("UPDATE anot_web SET msg = '', baja = 0, t = ? WHERE quien = ?", Date.now() - 90000, HUGO);
  const h2 = await a(HUGO, EV1, { aka: 'Hugo' });
  ok(he === EV1 && h1.ok && h2.ok && !h2.ya, 'un intento cortado no deja a nadie trabado', [he, h1, h2]);
  // 🗑️ olvidarme: primero los mensajes de Discord
  dc.length = 0; await W.olvidar(o, ANA);
  ok(dc.filter((x) => x[0] === 'DELETE').length === 2 && !db.prepare('SELECT 1 FROM anot_web WHERE quien = ?').all(ANA).length, 'olvidarme borra también los mensajes que puso el bot', dc);
  ok(W.nombreLimpio('ㅤㅤ').error && W.nombreLimpio('Ana y Bea').error && W.nombreLimpio('Yeyo').aka === 'Yeyo', 'ni un nombre invisible ni dos en uno');
  dc.length = 0;
  o.sql.exec("INSERT INTO inscritos (id, canal, nombre, sv, autor_id, autor, pub, ed, texto) VALUES ('6', ?, '', 'FFA', '9', 'org', ?, 1, 'INSCRIPCIONES CERRADAS')", C_IN, Date.now());
  ok((await a(CIRO, EV1)).error === 'cerradas', 'con las inscripciones cerradas, no escribe');
  o.sql.exec("INSERT INTO inscritos (id, canal, nombre, sv, autor_id, autor, pub, ed, texto) VALUES ('7', ?, '', 'FFA', ?, 'x', ?, 1, 'diganme cuando se abren las inscripciones')", C_IN, DANI, Date.now() + 5);
  ok((await a(CIRO, EV1)).error === 'cerradas', 'y cualquiera no las reabre');
  await pedir('anotarse-ciclo', { accion: 'no', no: ['ffa', '<x>'] });
  ok((await a(CIRO, EV1)).error === 'sin_canal', 'un servidor que no lo quiere queda afuera');
  await pedir('anotarse-ciclo', { accion: 'no', no: [] });

  // ⚡ las puertas del Worker
  const lleg = []; let frena = 0;
  const env = { DISCORD_TOKEN: 'x', AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => { const r = String(u).split('/').pop(); lleg.push([r, JSON.parse(op.body)]); return new Response(JSON.stringify(r === 'anotarse-guild' ? { g: G } : { ok: true })); } }) } };
  const hit = async (p, met, cuerpo, ses, ciclo) => { const r = await W.ruta(new Request('https://x' + p, { method: met, body: cuerpo ? JSON.stringify(cuerpo) : undefined }), env, !!ciclo, async () => ses || '', { persona: async (id) => (id === ANA ? { aka: 'Ana', cc: 'ar' } : {}), frenado: () => frena, deToken: async (t) => (t === 'tokendeana1' ? ANA : BEA) }); return [r.status, await r.text()]; };
  const p0 = [(await hit('/anotarse/anotar', 'POST', { ev: EV1 }))[0], (await hit('/anotarse/anotar', 'GET', null, ANA))[0], (await hit('/anotarse/anotar', 'POST', { ev: 'x' }, ANA))[0], (await hit('/anotarse/ciclo', 'POST', { accion: 'prender' }, ANA))[0]];
  ok(p0.join() === '401,405,400,403' && !lleg.length, 'sin sesión, mal pedido o sin la clave: no llega nada', p0);
  const s0 = await hit('/anotarse', 'GET');
  ok(s0[0] === 200 && /"entrar":1/.test(s0[1]) && /"ev":\[\]/.test(s0[1]) && lleg.length === 1 && lleg[0][1].quien === '', 'sin sesión dice si está prendido, y nada de nadie', s0);
  const roto = await W.ruta(new Request('https://x/anotarse'), { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async () => { throw new Error('x'); } }) } }, false, async () => '', {});
  ok(roto.status === 502, 'y un tropiezo no se guarda como «apagado»', roto.status); lleg.length = 0;
  await hit('/anotarse/anotar', 'POST', { ev: EV1, quien: BEA, aka: 'Otro', cc: 'cl' }, ANA);
  ok(lleg[0][1].quien === ANA && lleg[0][1].aka === 'Ana' && lleg[0][1].cc === 'ar' && lleg[0][1].lista === true, 'el nombre y el país de la Lista ganan a lo que diga el pedido', lleg);
  lleg.length = 0; dc.length = 0;
  const t1 = await hit('/anotarse/anotar', 'POST', { ev: EV1, token: 'tokendebea1' }, ANA);
  ok(t1[0] === 403 && !lleg.length && !dc.length, 'el permiso de otra cuenta no suma a nadie', t1);
  await hit('/anotarse/anotar', 'POST', { ev: EV1, token: 'tokendeana1' }, ANA);
  ok(dc[0][0] === 'PUT' && dc[0][1] === '/guilds/' + G + '/members/' + ANA && lleg.map((x) => x[0]).join() === 'anotarse-guild,anotarse-anotar', 'con el suyo: entra y queda anotado, en un toque', [dc, lleg]);
  une = 400; lleg.length = 0;
  ok(/lleno/.test((await hit('/anotarse/anotar', 'POST', { ev: EV1, token: 'tokendeana1' }, ANA))[1]) && lleg.length === 1, 'con la cuenta en el máximo de servidores lo dice y no la anota');
  frena = 30; lleg.length = 0; dc.length = 0;
  ok((await hit('/anotarse/anotar', 'POST', { ev: EV1, token: 'tokendeana1' }, ANA))[0] === 429 && !dc.length && !lleg.length, 'y entrar a servidores tiene freno');
  globalThis.fetch = real;
  const fs = await import('node:fs');
  const w = fs.readFileSync(new URL('./paginas/_worker.js', import.meta.url), 'utf8'), dep = fs.readFileSync(new URL('./desplegar.py', import.meta.url), 'utf8');
  ok(/'\/api\/anotarse\/anotar'/.test(w) && /'anotarse\.js'/.test(dep), 'la página llega a la ruta y el desplegador sube el módulo');
}
// 🌐 el viaje entero en la página (bot/paginas/cuenta.js): ir a Discord con el permiso, volver, abrir la sesión y RECIÉN AHÍ anotarse
{
  const vm = await import('node:vm'), fs = await import('node:fs');
  const viaje = async (vuelta, sinCuenta) => {
    const guarda = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
    const pedidos = [], avisos = [], cuenta = [], nada = () => {};
    const c = { sessionStorage: guarda(), localStorage: guarda(), location: { origin: 'https://x', hash: '', href: '' }, history: { replaceState: (_a, _b, u) => { c.fue = u; } }, console, URL, URLSearchParams,
      document: { addEventListener: nada, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: {}, visibilityState: 'visible' }, navigator: {}, setTimeout: nada, setInterval: nada, clearTimeout: nada,
      Event: class { constructor(n) { this.type = n; } }, dispatchEvent: (e) => { if (e.type === 'lg:anotar') avisos.push(c.ANOTAR); }, addEventListener: nada, DC_APP: '1', D: null, rutaLG: () => 'eventos/123',
      fetch: async (u, op) => { const d = [u, JSON.parse((op && op.body) || 'null')];
        // el conteo de quién toca «Entrar» (`pasoEntrar()` de cuenta.js) va aparte: no es un paso de anotarse
        if (u === '/api/avisos/tutorial') cuenta.push(d[1].ev); else pedidos.push(d); return { status: 200, ok: true, json: async () => (u === '/api/cuenta' ? (sinCuenta ? { error: 'x' } : { id: '7' }) : { ok: true, n: 9 }) }; } };
    c.window = c; vm.createContext(c);
    c.leerLS = (_k, x) => x;
    for (const f of ['guardarLS', 'nuevaCuenta', 'pintaPopCuenta', 'errorCuenta', 'quienSoy', 'urlDe']) c[f] = nada;
    vm.runInContext(fs.readFileSync(new URL('./paginas/cuenta.js', import.meta.url), 'utf8'), c);
    c.quienSoy = nada; c.pintaPopCuenta = nada; c.errorCuenta = () => ''; c.nuevaCuenta = () => true; c.urlDe = (x) => x; c.pintaCuenta = nada;
    vm.runInContext("anotarmeA('55', { aka: 'Ana', cc: 'ar' })", c);
    const ida = new URL(c.location.href), st = ida.searchParams.get('state');
    c.__vueltaDC = vuelta(st); vm.runInContext('volverDeDiscord()', c);
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
    await new Promise((r) => setTimeout(r, 5));
    return { ida, pedidos, avisos, cuenta, fue: c.fue, queda: c.sessionStorage.getItem('lg:anotar') };
  };
  const v = await viaje((st) => '#access_token=tok1234567890&state=' + st);
  ok(/guilds\.join/.test(v.ida.searchParams.get('scope')) && v.ida.searchParams.get('prompt') === 'consent' && v.fue === '#/eventos/123', 'pide el permiso con la pantalla de Discord y vuelve a donde estabas', [v.ida.href, v.fue]);
  ok(v.pedidos.map((x) => x[0]).join() === '/api/cuenta,/api/anotarse/anotar' && v.pedidos[1][1].ev === '55' && v.pedidos[1][1].aka === 'Ana' && v.pedidos[1][1].token === 'tok1234567890' && !v.queda, 'primero entra y después se anota, una vez', v.pedidos);
  ok(v.avisos.length === 2 && v.avisos[0].cargando && v.avisos[1].ok && v.avisos[1].ev === '55', 'y la página se entera', v.avisos);
  const no = await viaje((st) => '#error=access_denied&state=' + st), otro = await viaje(() => '#access_token=tok1234567890&state=najeno'), sin = await viaje((st) => '#access_token=tok1234567890&state=' + st, true);
  ok(!no.pedidos.length && no.avisos[0].error === 'cancelado' && !otro.pedidos.length && sin.pedidos.length === 1 && sin.avisos[0].error === 'entrar', 'si cancela, si el permiso es de otro viaje o si no se pudo entrar: no se anota nada', [no, otro, sin].map((x) => [x.pedidos, x.avisos]));
  const pasos = (x) => x.cuenta.filter((e) => /^ent_/.test(e)).join('+'), por = (x) => x.cuenta.filter((e) => /^mal_/.test(e)).join('+');
  ok([v, no, otro, sin].map(por).join() === ',mal_cancelado,mal_otro,mal_sesion_ocupada', 'y por qué no entró: canceló, volvió en otro navegador o falló lo nuestro', [v, no, otro, sin].map(por));
  ok([v, no, otro, sin].map(pasos).join() === 'ent_toca+ent_si,ent_toca+ent_no,ent_toca+ent_mal,ent_toca+ent_mal', 'y se cuenta en qué quedó cada quien: entró, dijo que no o falló', [v, no, otro, sin].map((x) => x.cuenta));
}
console.log(fallas ? '🔴 anotarse_prueba: ' + fallas + ' mal, ' + bien + ' bien' : '✅ anotarse_prueba: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
