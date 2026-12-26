/**
 * Las pruebas de ⏰ «15 minutos antes, a quien se anotó» (bot/anotado.js).
 *
 *     node bot/anotado_prueba.mjs
 *
 * El objeto entero con su SQLite de verdad (`node:sqlite`) y la red simulada: qué sale, a quién, por dónde, una sola vez,
 * y qué pasa si cambia la hora, si se cancela, si la red falla o si el objeto se reinicia a la mitad.
 */
import * as A from './avisos.js';
import * as AN from './anotado.js';

let buenas = 0, malas = 0;
const ok = (c, t, x = '') => { if (c) buenas++; else malas++; console.log(`  ${c ? '✓' : '✗'} ${t}${c ? '' : '  ' + x}`); };
const MIN = 60000, HORA = 60 * MIN;

// ═══ quién es ════════════════════════════════════════════════════════════════
const [ANA, BEA, CIO, STAFF] = ['100000000000000001', '100000000000000002', '100000000000000003', '100000000000000009'];
const Y = (n, autor, x = {}) => Object.assign({ n, aka: n, cc: '', autor, msg: '1' }, x);
const q = (y, d) => AN.deQuien(y, Object.assign({ k: '', mensajes: 1, cuenta: '', cc: '' }, d), A.claveDeNombre);
ok(q(Y('ana', ANA), { k: 'ana' }).id === ANA && q(Y('ana', ANA), { k: 'ana' }).por === 'autor', 'quien escribió su propio nombre');
ok(q(Y('ana', ANA), { k: 'ana-2', cuenta: ANA }).id === ANA, 'y con su cuenta en la Lista');
ok(q(Y('ana', ANA), { k: 'ana-ar' }).id === ANA, 'y con el perfil de un homónimo (`ana-ar`)');
let r = q(Y('bea', STAFF), { k: 'juez', cuenta: BEA, mensajes: 1 });
ok(r && r.id === BEA && r.por === 'otro', 'el staff anota a otra persona: va a la anotada, no al staff', JSON.stringify(r));
ok(q(Y('bea', STAFF), { k: '', cuenta: BEA, mensajes: 3 }).id === BEA, 'también si no tiene perfil pero anotó a varios');
ok(q(Y('nadie', STAFF), { k: 'juez' }) === null, 'a quien no está en la Lista, nadie: tampoco al del staff');
ok(q(Y('bea', STAFF), { k: '', cuenta: BEA, mensajes: 1 }) === null, 'una cuenta que no conocemos y un nombre de otra: no se sabe, nadie');
ok(q(Y('bea', STAFF, { cc: 'ar' }), { k: 'juez', cuenta: BEA, cc: 'cl' }) === null
  && q(Y('bea', STAFF, { cc: 'ar' }), { k: 'juez', cuenta: BEA, cc: 'ar' }).id === BEA, 'el mismo nombre con otra bandera es un homónimo: nadie');
ok(q(Y('park', ANA), { k: 'parkjisung' }).id === ANA && q(Y('park', ANA), { k: 'parkjisung', cuenta: BEA }).id !== ANA
  && q(Y('park', ANA), { k: 'parkjisung', mensajes: 2 }) === null, '«park» es parkjisung si escribió una vez y ese nombre no es de otra cuenta');

// ═══ la hora de un anuncio editado ═══════════════════════════════════════════
const iso = (ms) => new Date(ms).toISOString();
const P = Date.UTC(2026, 11, 22, 20, 0);
const fija = (h) => () => h, desde = (m) => (msg, base) => Date.parse(base) + m * MIN;
ok(!AN.horaEditada({ timestamp: iso(P) }, P + HORA, fija(P)).cambio, 'sin editar, no cambia');
ok(!AN.horaEditada({ timestamp: iso(P), edited_timestamp: iso(P + 5 * MIN) }, P + HORA, fija(P + HORA)).cambio, 'editado y con la misma hora, no cambia');
r = AN.horaEditada({ timestamp: iso(P), edited_timestamp: iso(P + 5 * MIN) }, P + HORA, fija(P + 2 * HORA));
ok(r.cambio && r.ini === P + 2 * HORA, 'editado a otra hora fija: la nueva');
r = AN.horaEditada({ timestamp: iso(P), edited_timestamp: iso(P + 20 * MIN) }, P + 30 * MIN, desde(45));
ok(r.cambio && r.ini === 0, '«en 45» editado a los 20 minutos: no se sabe desde cuándo cuenta, sin hora');
ok(AN.horaEditada({ timestamp: iso(P), edited_timestamp: iso(P + MIN) }, P + HORA, () => null).ini === 0, 'le sacaron la hora: sin hora');
ok(A.horaDeAnuncio({ id: '1', content: '', timestamp: iso(P), embeds: [] }, iso(P)) === null, 'un mensaje que no es un anuncio no da hora');

// ═══ quién se bajó ═══════════════════════════════════════════════════════════
ok(['me bajo', 'Me bajo gente, perdón', 'ya no voy', 'sácame de la lista', 'yo me salgo 😢', 'perdon, no voy a poder ir'].every(AN.dijoBaja)
  && !['no puedo entrar al canal', 'Bajan 🇦🇷', 'No Way 🇨🇱', 'Ana', 'me anoto', ''].some(AN.dijoBaja), 'bajarse es el mensaje entero, no una palabra');
{
  const lp = Array.from({ length: 6 }, (x, i) => Y('r' + i, String(300000000000000000n + BigInt(i)), { msg: String(P + i * MIN) }));
  const msj = (y) => ({ author: { id: y.autor }, timestamp: iso(Number(y.msg)) });
  const leidas = (l, canales = 1) => { const L = {}; AN.apuntarLeidas(L, 'FFA', l && l.map(msj), canales, P + HORA); return L.FFA; };
  const van = (L, insc = [], l = lp, t = P + HORA) => [...AN.bajaron(l, L, insc, t)].length;
  ok(van(leidas(lp)) === 0 && van(leidas(lp.slice(1))) === 1 && van(leidas(lp.slice(2))) === 2, 'quien borró su inscripción ya no está');
  ok(van(leidas([])) === 0 && van(leidas(lp.slice(4))) === 0 && van(leidas([]), [], lp.slice(0, 1)) === 0, 'si limpiaron el canal, no se bajó nadie');
  ok(van(leidas(null)) === 0 && van(leidas(lp.slice(1), 2)) === 0 && van(leidas(lp.slice(1)), [], lp, P + 2 * HORA) === 0, 'si no se leyó todo el canal, o fue hace rato, no se sabe: nadie');
  const muchos = Array.from({ length: 50 }, (x, i) => Y('z' + i, '4', { msg: String(P + (3 + i) * MIN) }));
  ok(van(leidas(muchos), [], lp.slice(0, 2)) === 0, 'lo que quedó más atrás de los 50 mensajes no cuenta como borrado');
  const dice = (y, t, min) => ({ autor_id: y.autor, pub: Number(y.msg) + min * MIN, texto: t, sv: 'FFA' });
  ok(van(null, [dice(lp[2], 'me bajo', 5)]) === 1 && van(null, [dice(lp[2], 'me bajo', -5)]) === 0, '«me bajo» después de anotarse, sí; antes, no');
  const st = [Y('a', STAFF, { msg: '10' }), Y('b', STAFF, { msg: '20' })];
  ok([...AN.bajaron(st, null, [{ autor_id: STAFF, pub: 30, texto: 'me bajo' }], P)].length === 0, 'el staff que anotó a varios y dice «me bajo» no saca a los demás');
}

// ═══ lo que se lee ═══════════════════════════════════════════════════════════
const EV = '1500000000000000001';
const E = { v: 1, tipo: 'evento', id: EV, t: 'NOCHE *DE* PRUEBA', sv: 'FFA', svn: 'FFA', ini: P, mod: '1v1', cup: '8', pre: '', url: 'https://discord.com/channels/1/2/' + EV };
const M = AN.mensaje(ANA, E, 'ok', P, { aka: 'Ana', por: 'autor' });
ok(M.components[0].type === 10 && M.components[0].content === '<@' + ANA + '>' && JSON.stringify(M.allowed_mentions) === JSON.stringify({ users: [ANA] })
  && !JSON.stringify(M.components.slice(1)).includes('<@'), 'la mención va afuera del recuadro y sólo a esa persona');
const txM = JSON.stringify(M);
ok(txM.includes(`<t:${P / 1000}:R>`) && txM.includes('Te anotaste como **Ana**') && JSON.stringify(AN.mensaje(ANA, E, 'ok', P, { aka: 'Ana', por: 'otro' })).includes('Te anotaron como'),
  'la hora la dibuja Discord en la suya, y dice con qué nombre está');
ok(txM.includes('NOCHE \\\\*DE\\\\* PRUEBA'), 'el nombre del evento no rompe el formato');
const TODO = ['ok', 'hora', 'sin', 'pausado', 'cancelado'].map((e) => JSON.stringify([AN.mensaje(ANA, E, e, e === 'sin' ? 0 : P, { aka: 'Ana' }), AN.campana(E, e, P)])).join(' ');
ok(!/\bjug(ar|aste|as|á)\b|\b(vos|tenés|podés|anotate|mirá)\b/i.test(TODO), 'en tú, y competir en vez de jugar');

// ═══ el objeto ═══════════════════════════════════════════════════════════════
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const db = new DatabaseSync(':memory:');
  let escritas = 0;
  const sql = { exec(t0, ...ps) {
    const t = String(t0).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const x = st.run(...ps);
    if (!/^CREATE/i.test(t)) escritas += Number(x.changes);
    return { toArray: () => [], rowsWritten: Number(x.changes) };
  } };
  const KV = { ['d:' + ANA]: 'ana', ['d:' + BEA]: 'bea', ['d:' + STAFF]: 'juez', ['d:' + CIO]: 'cio',
    'turnos:nombres': JSON.stringify({ n: { [A.claveTurno('Ana')]: ANA, [A.claveTurno('Bea')]: BEA, [A.claveTurno('Cio')]: CIO } }) };
  const nuevo = async () => {
    const x = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() },
      { KV: { get: async (k) => KV[k] || null }, DISCORD_TOKEN: 'x' });
    await new Promise((z) => setTimeout(z, 5));
    return x;
  };
  let o = await nuevo();
  const red = []; let falla = 0;
  const estados = {};
  const H = { empujar: async (s, texto, opc) => { red.push({ a: 'cel', id: s.id, d: JSON.parse(texto), opc }); return falla || estados[s.id] || 201; },
    claveTurno: A.claveTurno, claveDeNombre: A.claveDeNombre, muerta: (e) => e === 404 || e === 410, DC: 'https://discord.com/api/v10', UA: 'x' };
  const real = globalThis.fetch; let nMsg = 0;
  globalThis.fetch = async (u, x) => {
    red.push({ a: 'hilo', u: String(u), m: x.method, b: JSON.parse(x.body) });
    if (falla) return { ok: false, status: falla, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ id: x.method === 'PATCH' ? String(u).split('/').pop() : '77' + (++nMsg) }) };
  };
  const INI = P + 2 * HORA, S = (n) => INI - n * MIN;
  const evento = (id, x = {}) => {
    const c = Object.assign({}, E, { id, ini: INI }, x);
    sql.exec('INSERT OR REPLACE INTO avisos (id, sv, cuerpo, desde, hasta, creado, estado, cursor) VALUES (?, ?, ?, ?, ?, ?, 1, 100)', id, c.sv, JSON.stringify(c), P, INI, P);
    return { id, sv: c.sv, ini: c.ini, n: c.t, url: c.url, cup: c.cup };
  };
  const anot = (n, autor, min = 90) => ({ n: n.toLowerCase(), aka: n, cc: '', b: false, autor, msg: String(S(min)) });
  const cel = (quien, svs = '') => { sql.exec('INSERT INTO subs (endpoint, p256dh, auth, svs, quien, alta, visto) VALUES (?, ?, ?, ?, ?, ?, 1)', 'https://p/' + Math.random(), 'a', 'b', svs, quien, P);
    return sql.exec('SELECT MAX(id) AS i FROM subs').toArray()[0].i; };
  const hilo = (quien, h, t = P) => sql.exec("INSERT INTO buzon_hilo (rid, quien, hilo, t, claves, borrado, sv) VALUES (?, ?, ?, ?, '[]', 0, 'DRA')", 'r' + h, quien, h, t);
  const filas = (t, ...p) => sql.exec(t, ...p).toArray();
  const camp = (quien) => filas("SELECT titulo, cuerpo FROM bandeja WHERE quien = ? AND tipo = 'anotado'", quien);
  const limpia = () => { red.length = 0; };

  const e1 = evento(EV);
  const g = { evs: [e1], por: { [EV]: [anot('Ana', ANA), anot('Bea', STAFF), anot('Fantasma', STAFF)] } };
  const cAna = cel(ANA), cStaff = cel(STAFF);
  hilo(BEA, '900000000000000002');

  // 🟢 prendido de fábrica (26/12/2026); apagado en el Dashboard, nada
  const deFabrica = o.ajustes.bind(o);
  ok(AN.encendido(o) === true, 'sin tocar nada está PRENDIDO');
  o.ajustes = () => Object.assign({}, deFabrica(), { aviso_anotado: false });
  escritas = 0;
  ok(AN.encendido(o) === false && await AN.vuelta(o, g, H, S(15)) === null && !red.length && escritas === 0, 'apagado: ni manda ni escribe una fila');
  o.ajustes = deFabrica;
  ok(A.ajusteValido('aviso_anotado', true) === true && A.ajusteValido('aviso_anotado', false) === false && A.ajusteValido('aviso_anotado', 'si') === undefined
    && A.ajusteValido('aviso_anotado', null) === null, 'el interruptor del Dashboard es sí, no o «como estaba»');
  const viejos = o.ajustes.bind(o);
  const prender = (x) => { x.ajustes = () => Object.assign({}, viejos(), { aviso_anotado: true }); };
  prender(o);

  await AN.vuelta(o, g, H, S(16));
  ok(!red.length, 'a 16 minutos todavía no');
  escritas = 0;
  let n = await AN.vuelta(o, g, H, S(15));
  ok(n.avisos === 2 && n.sin_saber === 1 && red.length === 2, 'a 15 minutos: a las dos personas que se sabe quién son, y a nadie más', JSON.stringify([n, red.length]));
  ok(red[0].a === 'cel' && red[0].id === cAna && red[0].d.mio === 1 && red[0].d.tipo === 'antes' && red[0].opc.ttl === 15 * 60, 'Ana, al celular', JSON.stringify(red[0]));
  ok(red[1].a === 'hilo' && red[1].m === 'POST' && red[1].u.endsWith('/channels/900000000000000002/messages') && JSON.stringify(red[1].b).includes('Te anotaron como **Bea**'), 'Bea, a su hilo del buzón', JSON.stringify(red[1]));
  ok(!red.some((x) => x.id === cStaff) && !red.some((x) => /users\/@me/.test(x.u || '')) && !camp(STAFF).length, 'al del staff que las anotó, nada; y ningún mensaje privado');
  ok(camp(ANA).length === 1 && /Ya casi empieza/.test(camp(ANA)[0].titulo) && camp(BEA).length === 1, 'y a las dos, la campana de la página');
  const porAviso = escritas / 2;
  console.log('    · filas escritas por aviso: ' + porAviso + ' (más el índice de cada tabla), pedidos: 1 por celular y 1 por hilo');
  ok(porAviso <= 6, 'gasta pocas filas');

  limpia();
  await AN.vuelta(o, g, H, S(14));
  o = await nuevo(); prender(o);
  await AN.vuelta(o, g, H, S(13));
  ok(!red.length && camp(ANA).length === 1, 'una sola vez, también después de un reinicio');

  // 🕐 cambia la hora
  const est = (tipo, nueva, mas, pub) => sql.exec("INSERT OR REPLACE INTO estados (id, sv, tipo, nueva, mas, texto, pub, evento, t) VALUES (?, 'FFA', ?, ?, ?, '', ?, ?, ?)", 'm' + pub, tipo, nueva, mas, pub, EV, pub);
  est('atrasado', 0, 30, S(12)); sql.exec("UPDATE estados SET mas = ? WHERE mas = 30", 30 * MIN);
  await AN.vuelta(o, g, H, S(11));
  const patch = red.filter((x) => x.a === 'hilo');
  ok(patch.length === 1 && patch[0].m === 'PATCH' && patch[0].u.endsWith('/messages/771') && JSON.stringify(patch[0].b).includes(`<t:${(INI + 30 * MIN) / 1000}:t>`), 'se atrasa: el MISMO mensaje se edita con la hora nueva', JSON.stringify(red));
  ok(!red.some((x) => x.a === 'cel') && /Cambió la hora/.test(camp(ANA)[0].titulo) && camp(ANA).length === 1, 'al celular no se repite (la corrección general ya le llega) y la campana se corrige en la misma fila');
  limpia();
  await AN.vuelta(o, g, H, S(10)); await AN.vuelta(o, g, H, INI + 15 * MIN);
  ok(!red.length, 'corregido una vez, no insiste, y a los 15 minutos de la hora nueva no avisa de nuevo');
  // ❌ se cancela
  sql.exec("INSERT INTO cancelados (id, sv, cuerpo, t, por) VALUES (?, 'FFA', '{}', ?, 'mensaje')", EV, INI);
  await AN.vuelta(o, null, H, INI + 16 * MIN);
  ok(red.length === 1 && red[0].m === 'PATCH' && JSON.stringify(red[0].b).includes('Se canceló') && /Se canceló/.test(camp(BEA)[0].titulo), 'se cancela después del aviso: el mismo mensaje lo dice', JSON.stringify(red));

  // ⏰ la hora que contestó el organizador (`hc`, bot/hora.js) y después cambió: nadie más manda esa corrección al celular
  {
    const idH = '1500000000000000050', eH = evento(idH, { hc: S(20) });
    const lH = [anot('Ana', ANA, 21)];
    limpia(); let nH = await AN.vuelta(o, { evs: [eH], por: { [idH]: lH } }, H, S(15));
    ok(nH.avisos === 1, 'quien se anotó antes de que el organizador contestara no vio la hora: le llega');
    evento(idH, { ini: INI + 20 * MIN, hc: S(12) }); limpia();
    nH = await AN.vuelta(o, null, H, S(12));
    ok(nH.correcciones === 1 && red.some((x) => x.a === 'cel' && x.d.nueva === INI + 20 * MIN), 'y si la cambia en su pregunta, se le corrige también en el celular', JSON.stringify(red));
    ok(filas('SELECT 1 FROM anotado WHERE ev = ?', idH).length === 1, 'sin un segundo aviso');
    sql.exec('INSERT INTO anotado_hora (ev, ini, ed) VALUES (?, 0, ?)', idH, S(11)); limpia();
    await AN.vuelta(o, null, H, S(11));
    ok(red.some((x) => x.a === 'cel' && x.d.nueva === 0), 'si el anuncio editado se queda sin hora, también al celular: el resto del servidor no recibe nada de eso', JSON.stringify(red));
  }

  // sin hora segura, cancelado, en pausa: no sale
  const caso = async (nombre, hacer, x = {}, min = 10) => {
    limpia(); const id = String(1500000000000000100n + BigInt(caso.n = (caso.n || 0) + 1));
    const e = evento(id, x.ev || {});
    hacer(id);
    const m = await AN.vuelta(o, { evs: [e], por: { [id]: x.l || [anot('Ana', ANA)] } }, H, S(min));
    ok(x.sale ? m.avisos === x.sale : !m.avisos && !red.length, nombre, JSON.stringify([m, red]));
    return id;
  };
  await caso('cancelado antes: no sale', (id) => sql.exec("INSERT INTO cancelados (id, sv, cuerpo, t, por) VALUES (?, 'FFA', '{}', 1, 'x')", id));
  const conEstado = (tipo) => (id) => sql.exec("INSERT INTO estados (id, sv, tipo, texto, pub, evento, t) VALUES (?, 'FFA', ?, '', ?, ?, 1)", 'x' + id, tipo, S(40), id);
  await caso('«se atrasa un rato», sin hora nueva: no sale', conEstado('atrasado'));
  await caso('en pausa: no sale', conEstado('pausado'));
  await caso('la hora editada que no se sabe: no sale', (id) => sql.exec('INSERT INTO anotado_hora (ev, ini, ed) VALUES (?, 0, ?)', id, S(30)));
  await caso('la hora editada para más tarde: espera a la nueva', (id) => sql.exec('INSERT INTO anotado_hora (ev, ini, ed) VALUES (?, ?, ?)', id, INI + HORA, S(30)));
  await caso('⏸ el aviso de ese evento, pausado desde Mods: no sale', (id) => sql.exec("INSERT INTO aviso_pausado (ev, por, t) VALUES (?, 'x', 1)", id));
  await caso('a menos de 3 minutos ya no sirve: no sale', () => {}, {}, 2);
  await caso('quien se anotó hace un momento ya vio la hora: no sale', () => {}, { l: [anot('Ana', ANA, 24)] });
  await caso('el suplente no, el titular sí', () => {}, { ev: { cup: '1' }, l: [anot('Ana', ANA), anot('Cio', CIO)], sale: 1 });
  ok(!camp(CIO).length, 'y al suplente no le quedó nada');
  o.inscLeidas = {}; AN.apuntarLeidas(o.inscLeidas, 'FFA', [{ author: { id: CIO }, timestamp: iso(S(90)) }], 1, S(10));
  await caso('Ana borró su inscripción: a ella no, y al suplente que toma su lugar, sí', () => {}, { ev: { cup: '1' }, l: [anot('Ana', ANA), anot('Cio', CIO)], sale: 1 });
  ok(camp(CIO).length === 1, 'le llegó a Cio'); o.inscLeidas = null; sql.exec('DELETE FROM bandeja WHERE quien = ?', CIO);
  ok(AN.pagina(o, ANA, false).anotado.si === false && AN.pagina(o, ANA, null).anotado.si === false, 'cada uno lo apaga en Ajustes → Avisos');
  await caso('y apagado no le llega', () => {});
  ok(AN.pagina(o, ANA, true).anotado.si === true && AN.pagina(o, 'x', true).error, 'y lo vuelve a prender');
  sql.exec('INSERT INTO buzon_no (quien, t) VALUES (?, 1)', BEA);
  await caso('quien apagó los hilos del buzón no recibe nada en Discord, sólo la campana de la página', () => {}, { l: [anot('Bea', STAFF)], sale: 1 });
  ok(!red.length, 'ni un pedido');
  sql.exec('DELETE FROM buzon_no');

  // 📵 la red falla: se prueba al minuto siguiente, y después no se repite
  falla = 503;
  const idR = await caso('la red falla: no queda como avisado', () => {}, { sale: 0, l: [] });
  const gR = { evs: [{ id: idR, sv: 'FFA', ini: INI, cup: '' }], por: { [idR]: [anot('Ana', ANA)] } };
  limpia();
  n = await AN.vuelta(o, gR, H, S(12));
  ok(red.length === 1 && !n.avisos && !filas('SELECT 1 FROM anotado WHERE ev = ?', idR).length, 'con un 503 se suelta', JSON.stringify(n));
  falla = 0;
  n = await AN.vuelta(o, gR, H, S(11));
  ok(n.avisos === 1 && (await AN.vuelta(o, gR, H, S(10))).avisos === 0, 'y al minuto siguiente sale, una vez');
  // ☠️ el celular que ya no existe se borra
  estados[cAna] = 410;
  await caso('un celular muerto: igual le queda la campana', () => {}, { sale: 1 });
  ok(!filas('SELECT 1 FROM subs WHERE id = ?', cAna).length, 'y se borra ese celular');

  // 🚦 muchos anotados: no más de TOPE pedidos por minuto, y todos llegan antes de que empiece
  const gente = Array.from({ length: 30 }, (x, i) => String(200000000000000000n + BigInt(i)));
  const idx = JSON.parse(KV['turnos:nombres']);
  gente.forEach((g1, i) => { KV['d:' + g1] = 'rapero' + i; idx.n[A.claveTurno('Rapero' + i)] = g1; hilo(g1, String(910000000000000000n + BigInt(i))); });
  KV['turnos:nombres'] = JSON.stringify(idx); o.indiceTurnos = null;
  const idG = '1500000000000000900', eG = evento(idG, { cup: '' }), gG = { evs: [eG], por: { [idG]: gente.map((g1, i) => anot('Rapero' + i, g1)) } };
  let max = 0, tot = 0;
  for (let m = 15; m >= 3; m--) { limpia(); tot += (await AN.vuelta(o, gG, H, S(m))).avisos; max = Math.max(max, red.length); }
  ok(tot === 30 && max <= AN.TOPE, 'treinta anotados: hasta ' + AN.TOPE + ' pedidos por minuto y llegan todos', JSON.stringify([tot, max]));
  // 🔕 la campana entera en pausa
  o.pausada = () => true;
  await caso('con la campana en pausa no sale nada', () => {});
  ok(Object.values((o.leer('anotado') || {}).dias || {}).some((x) => x.avisos > 30), 'y cuenta cuántos salen por día');

  // 🔗 ENTERO, desde lo que escribe la gente: la fila del evento y los mensajes de inscripción, por `anotados()`
  o = await nuevo(); prender(o);
  const nieve = (ms) => String((BigInt(ms) - 1420070400000n) << 22n), idE = nieve(P + 5000);
  evento(idE, { sv: 'DNW', cup: '16' });
  const escribe = (autor, texto, min) => sql.exec("INSERT INTO inscritos (id, canal, sv, autor_id, autor, pub, ed, texto) VALUES (?, 'c', 'DNW', ?, 'x', ?, 0, ?)", nieve(S(min)) + autor.slice(-1), autor, S(min), texto);
  escribe(ANA, 'Ana 🇦🇷', 60); escribe(STAFF, 'Bea 🇨🇱', 55); escribe(CIO, 'Cio', 20);
  limpia(); estados[cAna] = 201; const c2 = cel(ANA);
  await o.anotados(S(15));
  const nE = await AN.vuelta(o, o.anotadosPor, H, S(15));
  ok(nE.avisos === 2 && red.some((x) => x.id === c2) && filas('SELECT quien FROM anotado WHERE ev = ? ORDER BY quien', idE).map((x) => x.quien).join() === ANA + ',' + BEA,
    'de punta a punta: sale a Ana y a Bea (que la anotó el staff), y no a quien se anotó hace 5 minutos', JSON.stringify([nE, o.anotadosPor]));
  // ✏️ el anuncio editado, con el lector de verdad
  const an = (h, ed) => ({ id: idE, content: '# 🏆 LA NOCHE\n**HORARIO:** ' + h + '\n**MODALIDAD:** 1V1\n**CUPOS:** 16\n**INSCRIPCIONES:** abiertas', timestamp: iso(P), edited_timestamp: ed ? iso(ed) : null, embeds: [] });
  const T1 = `<t:${INI / 1000}:t>`, T2 = `<t:${(INI + HORA) / 1000}:t>`;
  if (A.horaDeAnuncio(an(T1), iso(P)) === INI) {
    AN.mirarAnuncio(o, idE, INI, an(T1, P + MIN), A.horaDeAnuncio);
    ok(!filas('SELECT 1 FROM anotado_hora WHERE ev = ?', idE).length, 'editado sin tocar la hora: nada');
    AN.mirarAnuncio(o, idE, INI, an(T2, P + 2 * MIN), A.horaDeAnuncio);
    ok(AN.horaDe(o, idE, INI).ini === INI + HORA, 'editado con otra hora: vale la nueva');
    limpia(); await AN.vuelta(o, null, H, S(14));
    ok(red.some((x) => x.a === 'cel' && x.d.est === 'atrasado' && x.d.nueva === INI + HORA) && filas('SELECT ini FROM anotado WHERE ev = ? AND quien = ?', idE, ANA)[0].ini === INI + HORA,
      'y a Ana se le corrige en el celular: esa corrección no la manda nadie más', JSON.stringify(red));
    AN.mirarAnuncio(o, idE, INI, an(T1, P + 3 * MIN), A.horaDeAnuncio);
    ok(AN.horaDe(o, idE, INI).ini === INI, 'y si la vuelven a dejar como estaba, también');
  } else ok(false, 'el anuncio de la prueba no se lee', String(A.horaDeAnuncio(an(T1), iso(P))));

  // 🗑️ olvidar, mudar y limpiar
  ok(AN.TABLAS_QUIEN.every((t) => filas(`PRAGMA table_info(${t})`).some((c) => c.name === 'quien')), 'las tablas que mudan de cuenta tienen `quien`');
  AN.olvidar(o, ANA);
  ok(!filas('SELECT 1 FROM anotado WHERE quien = ?', ANA).length, '«olvidarme» las borra');
  AN.limpiar(o, INI + 10 * 24 * HORA);
  ok(!filas('SELECT 1 FROM anotado').length, 'y a los tres días se borran solas');
  globalThis.fetch = real;
}
console.log(`\n  ${malas ? '✗' : '✓'} anotado: ${buenas} bien, ${malas} mal`);
process.exit(malas ? 1 : 0);
