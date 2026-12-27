/**
 * Las pruebas de 🔔 «Avísame cuando me toque» (bot/turno_boton.js).
 *
 *     node bot/turno_boton_prueba.mjs
 *
 * El objeto entero con su SQLite de verdad (`node:sqlite`) y Discord simulado: el botón sale una vez, se queda abajo y se va al
 * terminar; y el privado le llega sólo a quien lo pidió, dos veces por batalla como mucho.
 */
import * as A from './avisos.js';
import * as TB from './turno_boton.js';
import * as V from './vista.js';

let buenas = 0, malas = 0;
const ok = (c, t, x = '') => { if (c) buenas++; else malas++; console.log(`  ${c ? '✓' : '✗'} ${t}${c ? '' : '  ' + x}`); };
const MIN = 60000, HORA = 60 * MIN;
const [ANA, BEA, CIO, NUEVO, STAFF] = [1, 2, 3, 4, 9].map((n) => '10000000000000000' + n);
const G = '900000000000000001', CANAL = '900000000000000002', EV = '1500000000000000001', LL = '1500000000000000900';
const T0 = Date.UTC(2026, 11, 27, 1, 0);

// ═══ los nombres ═════════════════════════════════════════════════════════════
const cl = (...n) => TB.clavesDe(n, A.claveTurno);
ok(cl('#3 | ATACAMA | Valen').includes('valen') && cl('🎤 1 · Valen').includes('valen'), 'del apodo con número y crew sale el nombre');
ok(!cl('#3 | AB | 12', '', null).some((c) => c === '3' || c === 'ab' || c === '12'), 'ni un número suelto ni dos letras cuentan como nombre');

// ═══ lo que se lee ═══════════════════════════════════════════════════════════
const b1 = JSON.stringify(TB.botonMsg({ ev: EV, sv: 'FFA', nombre: 'HADES' }));
ok(b1.includes('"inv:av:FFA"') && b1.includes('Avísame del próximo evento') && b1.indexOf('mtq:') < b1.indexOf('inv:av') && b1.includes('¿Hoy no compites'), 'al costado, «Avísame del próximo evento» de ese servidor');
const b0 = TB.botonMsg({ ev: EV, nombre: 'HADES *VOL* 2 @everyone' });
ok(b0.flags & 4096 && !b0.allowed_mentions.parse.length && JSON.stringify(b0).includes('mtq:' + EV) && !JSON.stringify(b0).includes('@everyone'),
  'el botón sale sin sonar y no menciona a nadie');
const TODO = JSON.stringify([b0, ...['sigue', 'ahora'].flatMap((tipo) => [true, false].map((enVoz) => TB.privadoMsg({ tipo, enVoz, ev: EV, nombre: 'HADES', sv: 'FFA', contra: 'Bea', ronda: 'Cuartos', url: 'https://discord.com/x' }))),
  ...['puesto', 'ya', 'quitado', 'no_esta', ''].map((estado) => TB.respuesta({ estado, ev: EV, nombre: 'HADES' }))]);
ok(!/\bjug(ar|aste|as|á)\b|\b(vos|tenés|podés|anotate|mirá|tocá)\b/i.test(TODO), 'en tú, y rapear en vez de jugar');
ok(V.medir ? ['sigue', 'ahora'].every((tipo) => { const m = V.medir(TB.privadoMsg({ tipo, ev: EV, nombre: 'x'.repeat(300), contra: 'y'.repeat(900) })); return !m || !(m.errores || []).length; }) : true, 'entra en lo que Discord deja');

const L = (rondas) => ({ rondas: rondas.map(([r, ...b]) => ({ r, b })) });
ok(TB.termino(L([['Semifinal', [['a', 'b'], 'a'], [['c', 'd'], 'c']], ['Final', [['a', 'c'], 'c']]])) === true
  && TB.termino(L([['Semifinal', [['a', 'b'], 'a'], [['c', 'd'], 'c']], ['Final', [['a', 'c'], '']]])) === false
  && TB.termino(L([['Semifinal', [['a', 'b'], 'a'], [['c', 'd'], 'c']]])) === false, 'terminó sólo con la final ganada');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec(t0, ...ps) {
    const t = String(t0).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const x = st.run(...ps);
    return { toArray: () => [], rowsWritten: Number(x.changes) };
  } };
  const KV = { ['cfg:' + G]: JSON.stringify({ vivo: CANAL }), 'turnos:nombres': JSON.stringify({ n: { ana: ANA, bea: BEA, cio: CIO }, o: { [ANA]: 'Ana', [BEA]: 'Bea' } }) };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() },
    { KV: { get: async (k) => KV[k] || null }, DISCORD_TOKEN: 'x' });
  await new Promise((z) => setTimeout(z, 5));

  // Discord de mentira: el chat es una lista de ids en orden
  const chat = [], borrados = [], dms = []; let n = 100, cerrado = '', roto = false, enVoz = new Set();
  const publicar = () => { const id = String(700000000000000000n + BigInt(++n)); chat.push(id); return id; };
  globalThis.fetch = async (u, x = {}) => {
    u = String(u); const m = x.method || 'GET', b = x.body ? JSON.parse(x.body) : null;
    const r = (status, j = {}) => ({ ok: status < 300, status, json: async () => j, clone() { return this; }, text: async () => '' });
    if (u.endsWith('/@me/channels')) return r(200, { id: 'dm' + b.recipient_id });
    if (/\/channels\/dm/.test(u)) {
      const q = /\/channels\/dm(\d+)/.exec(u)[1];
      if (roto) return r(503);
      if (q === cerrado) return r(403);
      dms.push({ q, t: JSON.stringify(b) }); return r(200, { id: '1' });
    }
    if (/voice-states/.test(u)) return enVoz.has(/voice-states\/(\d+)/.exec(u)[1]) ? r(200, { channel_id: '5' }) : r(404);
    if (u.includes('/channels/' + CANAL + '/messages')) {
      if (m === 'POST') return r(200, { id: publicar() });
      if (m === 'DELETE') { const id = u.split('/').pop(); borrados.push(id); chat.splice(chat.indexOf(id), 1); return r(204); }
      const d = /after=(\d+)&limit=(\d+)/.exec(u);
      return r(200, d ? chat.filter((id) => BigInt(id) > BigInt(d[1])).slice(0, Number(d[2])).map((id) => ({ id })) : []);
    }
    return r(404);
  };
  const H = { DC: 'https://discord.com/api/v10', UA: 'x', enSilencio: () => false };
  const boton = () => sql.exec('SELECT * FROM turno_boton').toArray()[0] || null;

  // ── el botón ──
  const insc = (aka, autor) => ({ n: aka.toLowerCase(), aka, autor, msg: String(T0) });
  const ev = { id: EV, sv: 'FFA', ini: T0, n: 'HADES', url: `https://discord.com/channels/${G}/3/${EV}` };
  o.anotadosPor = { evs: [ev], por: { [EV]: [insc('Ana', ANA), insc('Bea', STAFF)] }, insc: [] };
  await TB.vuelta(o, H, T0 - 30 * MIN);
  ok(!boton(), 'con dos anotados todavía no sale');
  o.anotadosPor.por[EV].push(insc('Fulano', NUEVO), insc('Cio', STAFF));
  await TB.vuelta(o, H, T0 - 30 * MIN);
  const primero = boton();
  ok(primero && primero.ev === EV && chat.length === 1, 'con tres o más, sale en el chat del servidor');
  await TB.vuelta(o, H, T0 - 29 * MIN);
  ok(boton().msg === primero.msg && chat.length === 1, 'y no se repite');
  for (let i = 0; i < TB.TAPADO - 1; i++) publicar();
  await TB.vuelta(o, H, T0 - 25 * MIN);
  ok(boton().msg === primero.msg, 'con pocos mensajes debajo se queda quieto');
  publicar();
  await TB.vuelta(o, H, T0 - 20 * MIN);
  ok(boton().msg !== primero.msg && chat[chat.length - 1] === boton().msg && borrados.join() === primero.msg, '⬇️ tapado: uno nuevo al final y afuera el viejo');

  // ── pedirlo ──
  const pedir = (quien, nombres, x = {}) => TB.pedir(o, Object.assign({ ev: EV, quien, nombres }, x), A.claveTurno, T0 - 15 * MIN);
  let r = await pedir(ANA, ['#1 | ATACAMA | Ana']);
  ok(r.estado === 'puesto' && r.como === 'Ana', 'quien lo toca queda, y se le dice con qué nombre está', JSON.stringify(r));
  ok((await pedir(ANA, ['Ana'])).estado === 'ya', 'tocar dos veces no lo saca');
  r = await pedir(NUEVO, ['pepe']);
  ok(r.como === 'Fulano', 'quien no está en la Lista se reconoce por la única inscripción que mandó', JSON.stringify(r));
  ok((await pedir(STAFF, ['juez'])).como === '', 'al del staff que anotó a varios no se le pega el nombre de otro');
  ok((await pedir(BEA, ['Bea'], { ev: '1500000000000000777' })).estado === 'no_esta', 'un evento que ya no está');
  await pedir(STAFF, [], { quitar: true });
  ok(!sql.exec('SELECT 1 FROM rec_pedido WHERE quien = ?', STAFF).toArray().length && !sql.exec('SELECT 1 FROM turno_quien WHERE quien = ?', STAFF).toArray().length, '«Ya no me avises» no deja nada guardado');
  await pedir('100000000000000007', ['Ana']);
  const idx0 = { ana: ANA };
  ok(TB.conPedidos(o, idx0, EV, A.claveTurno).ana === ANA, 'llamarse como alguien de la Lista no le quita su aviso');
  await pedir('100000000000000008', ['Zeta']); await pedir('100000000000000006', ['Zeta']);
  ok(!TB.conPedidos(o, idx0, EV, A.claveTurno).zeta, 'dos con el mismo nombre: ninguno, no se adivina');
  await pedir(CIO, ['valen']);
  ok(TB.conPedidos(o, { cio: CIO }, EV, A.claveTurno).valen === undefined, 'a quien la Lista ya conoce no se le suma otro nombre');

  // ── la llave: el evento sigue siendo el mismo ──
  const vivas = (o2, link = '', id = LL, ed = T0) => TB.apuntar(o2, [{ id, g: G, sv: 'FFA', ed, pub: ed, nombre: 'HADES', link, L: L([['Final', [['Ana', 'Fulano'], '']]]) }], A.claveTurno, ed);
  vivas(o);
  ok(TB.evDeLlave(o, LL) === EV, 'una llave sin anuncio toma el evento del botón que ya está en ese chat');
  vivas(o, 'https://discord.com/channels/1/2/1500000000000000555');
  ok(TB.evDeLlave(o, LL) === EV, 'y eso no cambia más');
  o.guardar('chat_heredada', { t: T0, de: LL, a: '1500000000000000901' });
  TB.apuntar(o, [{ id: '1500000000000000901', g: 'otro', sv: 'FFA', ed: T0, pub: T0, nombre: 'HADES', link: '', L: L([['Final', [['Ana', 'Fulano'], '']]]) }], A.claveTurno, T0);
  ok(TB.evDeLlave(o, '1500000000000000901') === EV, 'la llave borrada y publicada otra vez es el mismo evento');

  // ── `turnos()` de verdad, con una llave de verdad ──
  await import('./paginas/llave_vivo.js').catch(() => null);
  if (!globalThis.LlaveVivo) ok(false, 'el lector de la llave no se pudo cargar');
  else {
    const texto = (g1 = '', g2 = '') => ['**HADES**', '', '**Cuartos**', 'Ana vs Dante ✅ Ana', 'Fulano vs Eco' + g1, 'Bea vs Foca' + g2, 'Cio vs Gato'].join('\n');
    let t = T0 + 5 * MIN;
    const llave = (L2) => { o._L = L2; };
    // el texto lo lee el lector de la página, que tiene sus propias pruebas: acá se le da la llave ya leída
    const LV = globalThis.LlaveVivo, deVerdad = { u: LV.unirPartidas, a: LV.aLlave, s: LV.sinHuecos };
    LV.unirPartidas = () => [{ id: LL, g: G, sv: 'FFA' }]; LV.aLlave = () => o._L; LV.sinHuecos = (x) => x;
    const armar = (b) => ({ id: LL, sv: 'FFA', nombre: 'HADES', ed: t, pub: T0, links: [`https://discord.com/channels/${G}/3/${LL}`], rondas: [{ r: 'Cuartos', b }] });
    sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', LL, '3', 'FFA', G, STAFF, T0, t + HORA, texto(), t);
    const paso = async () => { t += MIN; if (o._L) o._L.ed = t; await o.turnos(t); };
    const de = (q) => dms.filter((x) => x.q === q);

    enVoz = new Set([ANA]);
    llave(armar([[['Dante', 'Eco'], 'Dante'], [['Ana', 'Bea'], ''], [['Fulano', 'Cio'], '']]));
    await paso();
    ok(de(ANA).length === 1 && /Te toca/.test(de(ANA)[0].t) && /Ya estás en la llamada/.test(de(ANA)[0].t) && /\*\*Bea\*\*/.test(de(ANA)[0].t), 'a quien le toca le llega, también si ya está en la llamada, con su rival', JSON.stringify(dms));
    ok(de(NUEVO).length === 1 && /Eres el próximo/.test(de(NUEVO)[0].t) && /Ve entrando a la llamada/.test(de(NUEVO)[0].t), 'y al que sigue, aunque sea su primer evento');
    ok(!de(BEA).length, 'a quien no lo pidió, ningún privado');
    await paso(); await paso(); await paso();
    ok(de(ANA).length === 1 && de(NUEVO).length === 1, 'una vez cada uno, no cada minuto', String(dms.length));
    cerrado = CIO;
    llave(armar([[['Dante', 'Eco'], 'Dante'], [['Ana', 'Bea'], 'Ana'], [['Fulano', 'Cio'], '']]));
    await paso(); await paso();
    ok(de(NUEVO).length === 2 && /Te toca/.test(de(NUEVO)[1].t), 'cuando le toca, el segundo');
    ok(sql.exec('SELECT enviado FROM rec_pedido WHERE quien = ?', CIO).toArray()[0].enviado === 2, 'con los privados cerrados no se insiste');
    cerrado = '';
    ok((await TB.pedir(o, { ev: EV, quien: CIO, nombres: ['Cio'] }, A.claveTurno, t)).estado === 'ya' && TB.pide(o, EV, CIO), 'y si los abre y toca de nuevo, vuelve a andar');

    roto = true;
    llave(armar([[['Dante', 'Eco'], 'Dante'], [['Fulano', 'Cio'], 'Cio'], [['Ana', 'Cio'], '']]));
    await paso(); const antes = de(ANA).length; roto = false; await paso();
    ok(de(ANA).length === antes + 1, 'si Discord falla, sale en la vuelta siguiente');
    Object.assign(LV, { unirPartidas: deVerdad.u, aLlave: deVerdad.a, sinHuecos: deVerdad.s });

    // ── y se va ──
    TB.apuntar(o, [{ id: LL, g: G, sv: 'FFA', ed: t, pub: T0, nombre: 'HADES', link: '', L: L([['Final', [['Ana', 'Cio'], 'Ana']]]) }], A.claveTurno, t);
    const msg = boton().msg;
    await TB.vuelta(o, H, t);
    ok(!boton() && borrados.includes(msg), 'con campeón, el botón se borra solo');
  }

  // ── apagado, y lo que se olvida ──
  o.tbVivas = null; o.anotadosPor.evs = [Object.assign({}, ev, { ini: T0 + 3 * HORA })];
  await TB.vuelta(o, H, T0 + 3 * HORA);
  ok(!!boton(), 'vuelve a salir para el que sigue');
  const f0 = o.ajustes.bind(o);
  o.ajustes = () => Object.assign({}, f0(), { turno_boton: false });
  await TB.vuelta(o, H, T0 + 3 * HORA + MIN);
  ok(!boton() && !TB.pide(o, EV, ANA), 'apagado en el Dashboard, se va de los chats y no se escribe a nadie');
  ok(A.ajusteValido('turno_boton', false) === false && A.ajusteValido('turno_boton', 'si') === undefined && A.ajusteValido('turno_boton', null) === null, 'el interruptor es sí, no o «como estaba»');
  TB.olvidar(o, ANA);
  ok(!sql.exec('SELECT 1 FROM turno_quien WHERE quien = ?', ANA).toArray().length, '«olvidarme» borra sus nombres');
  TB.limpiar(o, T0 + 5 * 24 * HORA);
  ok(!sql.exec("SELECT 1 FROM rec_pedido WHERE clave LIKE 'turno:%'").toArray().length && !sql.exec('SELECT 1 FROM turno_quien').toArray().length, 'y a los dos días no queda nada de nadie');
}
console.log(`\n  ${buenas} bien, ${malas} mal`);
process.exit(malas ? 1 : 0);
