// 🎧 La prueba de la invitación a quien escucha y no compite (bot/invitar_oyentes.js, 26/12/2026), sobre el objeto de verdad
// (SQLite de Node) y con un Discord de mentira: apagada no manda nada; quién cuenta como público; los topes de la noche y de la
// semana; que no nombre a nadie; los textos, que rotan; «Avísame», un privado y sólo a quien tocó; la medida, sin IDs.
//
//     node bot/invitar_oyentes_prueba.mjs
import * as INV from './invitar_oyentes.js';
import * as V from './vista.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 700) : '')); }
};
const MIN = 60000, H = 60 * MIN, DIA = 24 * H, reloj = Date.now;
// sábado 26/12/2026, 11 PM ET
const T0 = Date.UTC(2026, 11, 27, 4);
let AHORA = T0;
Date.now = () => AHORA;
const URL_A = 'https://discord.com/channels/1/2/900000000000000777';

// ── lo puro ──
ok(INV.TEXTOS.length >= 6 && new Set(INV.TEXTOS.map((x) => x.join())).size === INV.TEXTOS.length, 'seis textos o más, todos distintos');
const P = { id: '900000000000000777', n: 'NOCHE DE BARRAS VOL 3', ini: T0 + 20 * H, url: URL_A };
for (let i = 0; i < INV.TEXTOS.length; i++) for (const p of [null, P]) {
  const m = INV.mensaje('FFA', 'Freestyle For All', p, i, 0x111111), tx = V.textoV2(m);
  ok(!V.medir(m).problemas.length, 'el mensaje entra en los topes de Discord', JSON.stringify(V.medir(m).problemas));
  ok(!/[—–]|\bjug|\bvos\b|\bvivo\b|te vimos|<@|@everyone|undefined|null/i.test(tx) && JSON.stringify(m.allowed_mentions) === '{"parse":[]}', 'sin nombrar a nadie, sin rayas largas y de tú', tx);
  ok(p ? tx.includes('<t:' + P.ini / 1000 + ':F>') && JSON.stringify(m).includes('"inv:ev-' + P.id + ':FFA"') && JSON.stringify(m).includes(URL_A)
    : JSON.stringify(m).includes('"inv:av:FFA"'), 'con el próximo evento, su hora y su anuncio; sin él, «Avísame del próximo»');
  ok(V.piezas(m, 2).filter((b) => b.style === 1).length === 1 && V.piezas(m, 2).some((b) => b.custom_id === 'inv:como:FFA'), 'un solo botón azul, y «Cómo funciona»');
}
ok(!V.medir(INV.comoMsg()).problemas.length && (INV.comoMsg().flags & V.EFIMERO), '«Cómo funciona» lo ve sólo quien lo toca');
ok(INV.valido({ FFA: true }).FFA === true && INV.valido(null) === null && [[], 'x', { ffa: true }, { FFA: 1 }].every((x) => INV.valido(x) === undefined), 'el ajuste: sólo {SERVIDOR: sí o no}');
ok(INV.nocheDe(Date.UTC(2026, 11, 27, 7)) === '2026-12-26' && INV.nocheDe(Date.UTC(2026, 11, 27, 16)) === '2026-12-27', 'lo que termina a las 2 AM es de la noche anterior');
const usados = [];
for (let i = 0; i < INV.TEXTOS.length; i++) usados.push({ txt: INV.cualTexto(usados), t: T0 + i });
ok(new Set(usados.map((x) => x.txt)).size === INV.TEXTOS.length && INV.cualTexto(usados) === usados[0].txt, 'salen todos antes de repetir, y se repite el más viejo');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) { console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba'); if (process.env.CI) fallas += 1; }
else {
  const salio = [];
  let estado = 200;
  globalThis.fetch = async (url, op = {}) => {
    const u = String(url);
    salio.push({ u, m: op.method || 'GET', c: op.body ? JSON.parse(op.body) : null });
    if (u.endsWith('/@me/channels')) return new Response(JSON.stringify({ id: '8' + JSON.parse(op.body).recipient_id.slice(1) }));
    return new Response('{"id":"900000000000000001"}', { status: estado });
  };
  const A = await import('./avisos.js');
  const db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...ps) {
    const t = String(q).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const r = st.run(...ps);
    return { toArray: () => [], rowsWritten: Number(r.changes) };
  } };
  const env = { DISCORD_TOKEN: 'x', KV: { get: async () => null, put: async () => {} } };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() }, env);
  await new Promise((r) => setTimeout(r, 5));
  const pedir = async (ruta, d) => (await o.fetch(new Request('https://avisos' + ruta, { method: 'POST', body: JSON.stringify(d), headers: { 'content-type': 'application/json' } }))).json();
  const q = (n) => '7000000000000003' + String(n).padStart(2, '0');
  const CANAL = '500000000000000005';
  let nLl = 0;
  /** una llave con `n` escuchando `min` minutos, desde la persona `de` */
  const llave = (n, min = 30, t = AHORA, de = 0) => {
    const id = '6000000000000000' + String(++nLl).padStart(2, '0');
    for (let i = 0; i < n; i++) sql.exec('INSERT INTO publico (llave, quien, min, t) VALUES (?, ?, ?, ?)', id, q(de + i), min, t);
    return id;
  };
  let ev = 900;
  const cerrar = async (ids, x = {}) => { const e = String(++ev); const r = await pedir('/invitar-oyentes', { eventos: [Object.assign({ ev: e, sv: 'FFA', nombre: 'Freestyle For All', canal: CANAL, ids: [].concat(ids), fuera: [], sin: 0 }, x)] }); return (r.pasos[e] || [])[1]; };
  const mandados = () => salio.filter((x) => x.u.includes('/channels/' + CANAL + '/messages'));
  const prender = (v) => o.guardar('ajustes_dueno', { invitar_oyentes: v });

  // ── apagada de fábrica ──
  ok(await cerrar(llave(8)) === 'habria' && !salio.length, 'sin tocar el ajuste no le escribe a Discord: anota que habría salido');
  ok(await cerrar(llave(8)) === 'noche' && !salio.length, 'y lo cuenta con los mismos topes');

  // ── a quién cuenta ──
  prender({ FFA: true });
  ok(o.ajustes().invitar_oyentes && o.ajustes().invitar_oyentes.FFA === true, 'el ajuste se lee');
  ok(await cerrar(llave(4)) === 'pocos', 'con cuatro no sale');
  ok(await cerrar(llave(8), { fuera: [q(0), q(1), q(2), q(3)] }) === 'pocos', 'los que compitieron o trabajaron no son público');
  ok(await cerrar(llave(8), { sin: 4 }) === 'pocos', 'los que compitieron sin cuenta conocida se descuentan');
  ok(await cerrar(llave(8, 6)) === 'pocos', 'quien pasó seis minutos no cuenta');
  ok(await cerrar(llave(8, 30, AHORA - 3 * H)) === 'tarde', 'tres horas después, tampoco');
  ok(await cerrar(llave(8), { sv: 'WOF' }) === 'habria', 'prendida en FFA no sale en WOF');
  ok(!salio.length, 'nada de eso le escribió a Discord');

  // ── sale, una por noche ──
  const doble = [llave(5, 6), llave(5, 6, AHORA, 0)];
  ok(await cerrar(doble) === 'salio' && mandados().length === 1, 'una llave en dos mensajes suma los minutos, y sale en el chat del campeón');
  ok(!mandados()[0].c.content && !JSON.stringify(mandados()[0].c).includes(q(0)), 'sin ningún ID adentro');
  ok(await cerrar(llave(9)) === 'noche' && mandados().length === 1, 'otro evento la misma noche: no');
  const r2 = await pedir('/invitar-oyentes', { eventos: [{ ev: String(ev - 1), sv: 'FFA', canal: CANAL, ids: [], fuera: [] }] });
  ok(!Object.keys(r2.pasos).length && mandados().length === 1, 'el ciclo lo repite y no pasa nada');

  // ── tres por semana ──
  const vistos = new Set([V.textoV2(mandados()[0].c)]);
  for (let i = 1; i <= 2; i++) { AHORA = T0 + i * DIA; ok(await cerrar(llave(9)) === 'salio', 'la noche ' + (i + 1)); vistos.add(V.textoV2(mandados().slice(-1)[0].c)); }
  AHORA = T0 + 3 * DIA;
  ok(await cerrar(llave(9)) === 'semana' && mandados().length === 3, 'la cuarta de la semana no sale');
  ok(vistos.size === 3, 'cada vez con otro texto');
  AHORA = T0 + 7 * DIA + MIN;
  ok(await cerrar(llave(9)) === 'salio', 'a la semana vuelve a salir');

  // ── el silencio, la pausa y un canal cerrado ──
  AHORA = T0 + 9 * DIA;
  o.guardar('ajustes_dueno', { invitar_oyentes: { FFA: true }, silencio: { desde: '22:00', hasta: '08:00' } });
  ok(await cerrar(llave(9)) === 'silencio', 'en el horario de silencio, no');
  prender({ FFA: true });
  o.guardar('chat_pausa:' + CANAL, AHORA + H);
  ok(await cerrar(llave(9)) === 'pausa', 'con el chat en pausa, no');
  o.guardar('chat_pausa:' + CANAL, 0);
  estado = 403;
  ok(await cerrar(llave(9)) === 'error', 'si Discord no deja, queda anotado');
  estado = 200;
  ok(await cerrar(llave(9)) === 'salio', 'y el que no salió no gasta la noche');

  // ── con el próximo evento anunciado ──
  const anuncio = (id, ini, sv = 'FFA') => { sql.exec('INSERT INTO avisos (id, sv, cuerpo, desde, hasta, creado) VALUES (?, ?, ?, ?, ?, ?)', id, sv,
    JSON.stringify({ v: 1, tipo: 'evento', id, t: 'BARRAS *VOL* 3', sv, ini, url: 'https://discord.com/channels/1/2/' + id }), AHORA, ini, AHORA); o.tirar && o.tirar('avisos'); };
  AHORA = T0 + 20 * DIA;
  const E1 = '900000000000000701', E2 = '900000000000000702', E3 = '900000000000000703';
  anuncio(E1, AHORA + 30 * H); anuncio(E2, AHORA + 20 * H); anuncio(E3, AHORA + 5 * H, 'WOF');
  sql.exec('INSERT INTO cancelados (id, sv, cuerpo, t) VALUES (?, ?, ?, ?)', E2, 'FFA', '{}', AHORA);
  ok((INV.proximo(o, 'FFA', AHORA) || {}).id === E1, 'el próximo es de ese servidor y no uno cancelado', JSON.stringify(INV.proximo(o, 'FFA', AHORA)));
  ok(await cerrar(llave(9)) === 'salio' && V.textoV2(mandados().slice(-1)[0].c).includes('BARRAS VOL 3'), 'el mensaje dice cuál es');
  // «Recuérdamelo»
  let r = await pedir('/invitar-avisame', { que: 'ev-' + E1, sv: 'FFA', quien: q(1) });
  ok(r.estado === 'puesto' && INV.avisameTxt(r).includes('media hora antes'), 'un toque y queda', JSON.stringify(r));
  const dms = () => salio.filter((x) => x.u.endsWith('/@me/channels')).map((x) => x.c.recipient_id);
  ok(await INV.vuelta(o, AHORA) === 0 && !dms().length, 'antes de hora no llega nada');
  AHORA += 29 * H + 31 * MIN;
  ok(await INV.vuelta(o, AHORA) === 1 && dms().join() === q(1), 'media hora antes le llega, y sólo a quien tocó');
  ok(await INV.vuelta(o, AHORA + 5 * MIN) === 0 && dms().length === 1 && !sql.exec("SELECT 1 FROM rec_pedido WHERE clave LIKE 'evt:%'").toArray().length, 'una sola vez, y no queda guardado que lo pidió');
  ok((await pedir('/invitar-avisame', { que: 'ev-' + E1, sv: 'FFA', quien: q(2) })).estado === 'paso', 'el botón de un evento que ya pasó lo dice');

  // ── «Avísame del próximo» ──
  // empieza en menos de media hora: no hay recordatorio que valga
  ok((await pedir('/invitar-avisame', { que: 'av', sv: 'FFA', quien: q(3) })).estado === 'ya', 'si el próximo está por empezar, lo dice');
  AHORA += H;
  r = await pedir('/invitar-avisame', { que: 'av', sv: 'FFA', quien: q(3) });
  ok(r.estado === 'puesto' && INV.avisameTxt(r).includes('próximo evento'), 'avísame del próximo');
  await pedir('/invitar-avisame', { que: 'av', sv: 'FFA', quien: q(4) });
  r = await pedir('/invitar-avisame', { que: 'av', sv: 'FFA', quien: q(4) });
  ok(r.estado === 'tenia' && INV.avisameTxt(r).includes('Ya lo tenías') && JSON.stringify(INV.respuesta(r, 'FFA')).includes('"inv:no:FFA"'), 'tocarlo otra vez NO lo saca, y trae cómo sacarlo');
  r = await pedir('/invitar-avisame', { que: 'no', sv: 'FFA', quien: q(4) });
  ok(r.estado === 'quitado' && !JSON.stringify(INV.respuesta(r, 'FFA')).includes('inv:no'), '«Ya no me avises» lo saca');
  ok((await pedir('/invitar-avisame', { que: 'av', sv: 'ffa', quien: q(4) })).error && (await pedir('/invitar-avisame', { que: 'av', sv: 'FFA', quien: 'x' })).error, 'lo mal escrito no entra');
  const nuevo = (id, sv, ini) => INV.alAnunciar(o, { id, sv, nom: 'Freestyle For All', n: 'LA PRÓXIMA', ini, url: 'https://discord.com/channels/1/2/' + id }, AHORA);
  ok(!nuevo('900000000000000801', 'WOF', AHORA + H) && nuevo('900000000000000802', 'FFA', AHORA + H), 'sólo el del servidor que pidió');
  sql.exec('INSERT INTO cancelados (id, sv, cuerpo, t) VALUES (?, ?, ?, ?)', '900000000000000802', 'FFA', '{}', AHORA);
  ok(await INV.vuelta(o, AHORA) === 0 && dms().length === 1, 'si se cancela antes de avisar, no se avisa');
  ok(nuevo('900000000000000803', 'FFA', AHORA + H) && await INV.vuelta(o, AHORA) === 1 && dms().slice(-1)[0] === q(3), 'y sigue esperando el que viene');
  ok(!nuevo('900000000000000804', 'FFA', AHORA + 2 * H), 'es un aviso solo: el evento siguiente ya no le llega');
  const priv = salio.filter((x) => x.u.includes('/channels/8') && x.c.components).slice(-1)[0].c;
  ok(!V.medir(priv).problemas.length && V.textoV2(priv).includes('anunció un evento') && JSON.stringify(priv).includes('"inv:av:FFA"'), 'el privado dice qué evento y trae cómo pedir otro');

  // ── el próximo YA está anunciado, y hay uno en curso con el mensaje fijo ──
  const EC = '900000000000000901', ES = '900000000000000902';
  anuncio(EC, AHORA + 40 * MIN); anuncio(ES, AHORA + 26 * H); o.rutaOlvidar('avisos');
  sql.exec("INSERT INTO turno_boton (canal, g, sv, ev, nombre, msg, t, visto, vivo) VALUES ('5', '1', 'FFA', ?, 'x', '9', 1, 1, 1)", EC);
  r = await pedir('/invitar-avisame', { que: 'av', sv: 'FFA', quien: q(5) });
  ok(r.estado === 'puesto' && r.que === 'ev-' + ES && INV.avisameTxt(r).includes('ya está anunciado') && INV.avisameTxt(r).includes(ES), 'no es el que se está jugando: es el que sigue, con su día y su enlace', JSON.stringify(r));
  ok((await pedir('/invitar-avisame', { que: 'av', sv: 'FFA', quien: q(5) })).estado === 'tenia', 'y otra vez, ya lo tenía');
  await pedir('/invitar-avisame', { que: 'av', sv: 'FFA', quien: q(6) });
  await pedir('/invitar-avisame', { que: 'no', sv: 'WOF', quien: q(6) });
  ok(sql.exec('SELECT 1 FROM rec_pedido WHERE quien = ?', q(6)).toArray().length === 1, 'sacarlo en otro servidor no toca éste');
  await pedir('/invitar-avisame', { que: 'no', sv: 'FFA', quien: q(6) });
  ok(!sql.exec('SELECT 1 FROM rec_pedido WHERE quien = ?', q(6)).toArray().length, 'en el suyo, sí');
  const antes = dms().length;
  await INV.vuelta(o, AHORA + 25 * H + 31 * MIN);
  ok(dms().length === antes + 1 && dms().slice(-1)[0] === q(5), 'media hora antes le llega el suyo, y a nadie más');
  sql.exec("DELETE FROM turno_boton");

  // ── la medida ──
  sql.exec('DELETE FROM publico'); sql.exec('DELETE FROM invitar_mide'); sql.exec("DELETE FROM invitar_ev");
  o.guardar('invitar_medido', '');
  AHORA = T0 + 60 * DIA;
  const dia = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(AHORA - n * DIA));
  sql.exec("INSERT INTO invitar_ev (ev, sv, noche, oyen, que, t) VALUES ('1', 'FFA', ?, 9, 'salio', 1)", dia(13));
  const L1 = llave(6, 30, AHORA - 13 * DIA, 10), L2 = llave(4, 30, AHORA - 13 * DIA, 30), L3 = llave(3, 30, AHORA - DIA, 40), L4 = llave(3, 30, AHORA, 50);
  const mide = { llaves: { [L1]: ['FFA', dia(13)], [L2]: ['WOF', dia(13)], [L3]: ['FFA', dia(1)], [L4]: ['FFA', dia(0)] },
    // el 10 ya competía, el 11 debutó esa misma noche, el 12 después; en WOF, uno
    debut: { [q(10)]: dia(40), [q(11)]: dia(13), [q(12)]: dia(5), [q(30)]: dia(2) } };
  ok((await pedir('/invitar-oyentes', { eventos: [] })).falta === true, 'el objeto pide la medida una vez por día');
  ok((await pedir('/invitar-oyentes', { mide: { llaves: mide.llaves, debut: {} } })).falta === true, 'sin saber quién compitió no se mide: no es «no debutó nadie»');
  ok((await pedir('/invitar-oyentes', { mide })).falta === false, 'medido, no la vuelve a pedir hoy');
  let p = INV.panel(o, AHORA);
  ok(p.con.join() === '4,1' && p.sin.join() === '4,1' && p.abiertas === 1, 'FFA: cuatro que nunca habían competido y uno debutó; WOF, sin invitación, 4 y 1; la de ayer, abierta', JSON.stringify(p));
  AHORA += DIA; sql.exec('DELETE FROM publico');
  await pedir('/invitar-oyentes', { mide });
  p = INV.panel(o, AHORA);
  ok(p.con.join() === '4,1' && p.sin.join() === '4,1', 'cuando se borra quién escuchó, las cantidades quedan');
  const guardado = JSON.stringify([sql.exec('SELECT * FROM invitar_ev').toArray(), sql.exec('SELECT * FROM invitar_mide').toArray(), p]);
  ok(!guardado.includes('70000000000000'), 'y no queda ningún ID', guardado);
  INV.limpiar(o, AHORA + 200 * DIA);
  ok(!sql.exec('SELECT 1 FROM invitar_mide').toArray().length, 'a los 150 días se borra');
}
Date.now = reloj;
console.log('\n  invitar_oyentes: ' + bien + ' bien' + (fallas ? ' · 🔴 ' + fallas + ' mal' : '') + '\n');
process.exit(fallas ? 1 : 0);
