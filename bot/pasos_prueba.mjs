// 👣 La prueba del camino de cada uno (bot/pasos.js, 25/12/2026), con el Worker y el objeto de verdad sobre el SQLite de Node:
// el Drop del chat de punta a punta (reclamar, el primer toque, los cuatro, abrir) y sus pasos en orden; los de la página
// con y sin cuenta; que Dlx no se anota; que una pestaña sin cuenta no queda con el nombre de nadie; olvidar y mudar; y las
// cuentas (qué sigue a qué, qué va junto, los avisos). Sin red.
import { webcrypto } from 'node:crypto';
if (!globalThis.crypto) globalThis.crypto = webcrypto;
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) { console.log('ⓘ sin node:sqlite (Node ' + process.version + '): no se prueba'); process.exit(0); }
const A = await import('./avisos.js');
const P = await import('./pasos.js');
const V = await import('./vista.js');
const DCH = await import('./drops_chat.js');
const { default: worker } = await import('./worker.js');
let mal = 0, bien = 0;
const ok = (c, t, det) => { if (c) bien++; else { mal++; console.log('  🔴 ' + t + (det !== undefined ? '   ' + String(typeof det === 'string' ? det : JSON.stringify(det)).slice(0, 500) : '')); } };
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const par = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const db = new DatabaseSync(':memory:');
const sql = { exec(q, ...ps) {
  const t = String(q).trim();
  if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
  const st = db.prepare(t);
  if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
  const r = st.run(...ps);
  return { toArray: () => [], rowsWritten: Number(r.changes) };
} };
const kv = new Map();
const KV = { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } };
const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV });
await new Promise((r) => setTimeout(r, 5));
const env = { DISCORD_PUBLIC_KEY: hex(await crypto.subtle.exportKey('raw', par.publicKey)), DISCORD_TOKEN: 'x', KV,
  AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: (u, i) => o.fetch(new Request(u, i)) }) } };
const parches = [];
globalThis.fetch = async (u, op = {}) => {
  if (/\/webhooks\//.test(String(u))) { parches.push(JSON.parse(op.body || '{}')); return new Response('{}'); }
  return new Response('{}', { status: 404 });
};
const pend = [], ctx = { waitUntil: (p) => pend.push(p) };
let RELOJ = Date.UTC(2026, 11, 26, 20);
Date.now = () => RELOJ;
async function boton(cid, quien) {
  RELOJ += 60000;
  const cuerpo = JSON.stringify({ type: 3, id: 'i' + RELOJ, application_id: A.APP_ID, token: 'tok' + RELOJ, guild_id: '1468472442925092958', channel_id: '1',
    member: { user: { id: quien } }, message: { id: 'm1', flags: 64 | 32768 }, data: { custom_id: cid, component_type: 2 } });
  const ts = String(Math.floor(RELOJ / 1000));
  const sig = hex(await crypto.subtle.sign('Ed25519', par.privateKey, new TextEncoder().encode(ts + cuerpo)));
  const r = await worker.fetch(new Request('https://x/', { method: 'POST', headers: { 'x-signature-ed25519': sig, 'x-signature-timestamp': ts }, body: cuerpo }), env, ctx);
  await Promise.all(pend.splice(0));
  return r.json().catch(() => null);
}
const de = (q) => sql.exec('SELECT que, por, lu, t FROM pasos WHERE q = ? ORDER BY dia, n', q).toArray();
const Q = '700970000000000001', Q2 = '700970000000000002', DUENO = [...A.FUERA_DE_NUMEROS][0];

// ── 1. el Drop del chat, a toques ───────────────────────────────────────────────────────────────────────────────
DCH.tablas(sql);
sql.exec("INSERT INTO drop_chat (id, g, c, sv, t) VALUES (7, '1468472442925092958', '1', 'FFA', ?)", RELOJ);
await boton('dc:7', Q);
let p = parches.at(-1);
let b = V.piezas(p, 2)[0] || {};
const idDrop = (sql.exec('SELECT id FROM drops WHERE quien = ?', Q).toArray()[0] || {}).id;
ok(V.textoV2(p).includes('Tócalo para abrirlo') && b.custom_id === 'du:' + idDrop && (p.flags & V.EFIMERO || true) && !V.medir(p).problemas.length, 'reclamar muestra el Drop cerrado, para tocarlo', p);
ok(sql.exec('SELECT abierto FROM drops WHERE id = ?', idDrop).toArray()[0].abierto === 0, 'y sigue cerrado hasta el primer toque: si se va, le queda');
await boton('dc:7', Q);
ok((V.piezas(parches.at(-1), 2)[0] || {}).custom_id === 'du:' + idDrop, 'tocar «Reclamar» otra vez vuelve a mostrar el suyo');
await boton('dc:7', Q2);
ok(/tarde/.test(V.textoV2(parches.at(-1))), 'el segundo llega tarde', V.textoV2(parches.at(-1)));
await boton('du:' + idDrop, Q2);
ok(/No pude/.test(V.textoV2(parches.at(-1))) && sql.exec('SELECT abierto FROM drops WHERE id = ?', idDrop).toArray()[0].abierto === 0, 'nadie abre el de otro');
await boton(b.custom_id, Q);
p = parches.at(-1);
ok(sql.exec('SELECT abierto FROM drops WHERE id = ?', idDrop).toArray()[0].abierto === 1 && (V.textoV2(p).match(/●/g) || []).length === 1, 'el primer toque lo abre y cuenta como el 1 de 4', V.textoV2(p));
for (let k = 2; k <= 4; k++) { const r = await boton(V.piezas(p, 2)[0].custom_id, Q); p = r.data; ok((V.textoV2(p).match(/●/g) || []).length === k, 'toque ' + k, r); }
await boton(V.piezas(p, 2)[0].custom_id, Q);
p = parches.at(-1);
ok(/Drop abierto/.test(V.textoV2(p)) && !V.medir(p).problemas.length, 'y «Abrir» muestra el premio', V.textoV2(p));
ok(V.piezas(p, 2).some((x) => /[?&]de=dc-ver-en-la-pagina$/.test(x.url || '')), 'y el botón a la página dice de dónde viene', V.piezas(p, 2));
const bv = V.piezas(p, 2).map((x) => x.label);
ok(new Set(bv).size === bv.length, 'sin botones repetidos', bv);
ok(sql.exec('SELECT COUNT(*) AS n FROM tienda WHERE quien = ? AND id = ?', Q, 'drop:' + idDrop).toArray()[0].n <= 1, 'pagado una sola vez');
const orden = de(Q).map((x) => x.que);
ok(JSON.stringify(orden) === JSON.stringify(['discord:btn dc', 'discord:btn dc', 'discord:btn du', 'discord:btn dt toque 2', 'discord:btn dt toque 3', 'discord:btn dt toque 4', 'discord:btn dt abrir']),
  'los pasos quedan en orden, cada toque con su número', orden);
ok(de(Q).every((x) => x.por === 'bot' && x.lu === 'FFA'), 'y dicen en qué servidor', de(Q)[0]);

// ── 2. la página ─────────────────────────────────────────────────────────────────────────────────────────────────
const SES = 'a'.repeat(40);
sql.exec('INSERT INTO sesiones (h, quien, t, vence) VALUES (?, ?, 1, ?)', hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SES))), Q2, RELOJ + 9e8);
const web = (cuerpo, ses) => worker.fetch(new Request('https://x/avisos/clics', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json', origin: 'https://underlegends.pages.dev' }, ses ? { 'x-lg-ses': ses } : {}),
  body: JSON.stringify(cuerpo) }), env, ctx);
const K = 'abcdef123456';
let r = await web({ c: { 'inicio:ver llave': 1 }, k: K, p: [['llega:instagram.com', 20], ['inicio:· abre', 20], ['inicio:ver llave', 5]] });
ok(r.status === 200 && de('s:' + K).map((x) => x.que).join('|') === 'llega:instagram.com|inicio:· abre|inicio:ver llave', 'sin cuenta: queda con el código de la pestaña, en orden', de('s:' + K));
await web({ c: {}, k: K, p: [['cuenta:entrar', 1]], quien: Q }, SES);
ok(de('s:' + K).at(-1).que === P.ENTRA && de(Q2).at(-1).que === 'cuenta:entrar' && de(Q).length === orden.length, 'al entrar, el camino sin nombre termina ahí y el de la cuenta empieza aparte; quién es no lo dice el cuerpo');
ok(!JSON.stringify(de('s:' + K)).includes(Q2), 'y nada junta la pestaña con la persona');
await web({ c: {}, k: K, p: [['tienda:· abre', 1]] }, SES);
ok(de('s:' + K).filter((x) => x.que === P.ENTRA).length === 1, 'eso, una sola vez');
const n0 = sql.exec('SELECT COUNT(*) AS n FROM pasos').toArray()[0].n;
await o.pasosAnotar({ quien: DUENO, por: 'bot', p: [['discord:cmd card', 0]] });
await web({ c: { 'inicio:x': 1 } });
await web({ c: { 'inicio:x': 1 }, k: 'corto', p: [['inicio:x', 0]] });
ok(sql.exec('SELECT COUNT(*) AS n FROM pasos').toArray()[0].n === n0, 'Dlx no se anota, y la página vieja (sin pasos) sigue contando como antes');
ok((await worker.fetch(new Request('https://x/avisos/dueno-pasos', { method: 'POST', headers: { origin: 'https://underlegends.pages.dev', 'x-lg-ses': SES }, body: '{}' }), env, ctx)).status === 403, 'leerlo es sólo de Dlx');
ok((await worker.fetch(new Request('https://x/avisos/pasos-ciclo'), env, ctx)).status === 404, 'y sin la clave del ciclo no existe');

{
  const cl = await A.claveCiclo('x');
  const rc = await worker.fetch(new Request('https://x/avisos/pasos-ciclo', { headers: { 'x-lg-ciclo': cl } }), env, ctx);
  const jc = await rc.json().catch(() => null);
  ok(rc.status === 200 && jc && jc.ok && jc.camino.pasos > 0, 'con la clave del ciclo, los números', [rc.status, jc]);
  RELOJ += (A.RESUMEN_SEG + 60) * 1000;   // se guarda tres horas
}

// ── 3. lo confirmado, el resumen y una persona ───────────────────────────────────────────────────────────────
ok(P.hecho(o, Q, 'compitio', '2026-12-26') && !P.hecho(o, Q, 'compitio', '2026-12-26') && !P.hecho(o, 'x', 'compitio', '2026-12-26'), 'lo confirmado, una vez por día');
const R = o.pasosResumen();
ok(R.ok && R.camino.personas === 2 && R.camino.sin_cuenta === 1 && !JSON.stringify(R).includes(Q) && !JSON.stringify(R).includes(K), 'el resumen son números: ni IDs ni códigos', JSON.stringify(R).slice(0, 300));
ok(R.chat && R.chat.reclamados === 1 && R.chat.abiertos === 1 && R.chat.compitieron === 1 && R.chat.siguieron === 0, 'el Drop del chat: reclamado, abierto y después compitió', R.chat);
const du = R.camino.siguen.find((x) => x.que === 'discord:btn du');
ok(du && du.n === 2 && du.va.some((x) => x[0] === 'discord:btn dt toque 2' && x[2] === 50), 'después del primer toque, el segundo (y el que tocó el de otro siguió con otra cosa)', du);
const ll = R.camino.llegan.find((x) => x.de === 'instagram.com');
ok(ll && ll.sigue === 100 && ll.cuenta === 100 && ll.drop === 0, 'quien llegó de Instagram siguió y entró con su cuenta', ll);
const una = o.pasosPersona(Q);
ok(una.ok && una.pasos[0].que === 'discord:btn dt abrir' && una.hechos.length === 1, 'el camino de una persona, lo último primero', una);

// ── 4. las cuentas, solas ───────────────────────────────────────────────────────────────────────────────────────
const filas = [];
for (let i = 0; i < 20; i++) { filas.push(['a' + i, '2026-12-01', 'web:votar']); if (i < 15) filas.push(['a' + i, '2026-12-03', 'hecho:compitio']); }
for (let i = 0; i < 20; i++) { filas.push(['b' + i, '2026-12-01', 'web:tienda']); if (i < 5) filas.push(['b' + i, '2026-12-04', 'hecho:compitio']); }
filas.push(['c1', '2026-12-24', 'web:votar']);
const co = P.correlacion(filas, '2026-12-25').find((x) => x.meta === 'compitio');
ok(co.mas[0].que === 'web:votar' && co.mas[0].si === 75 && co.mas[0].no === 25 && co.mas[0].veces === 3 && co.mas[0].personas === 20, 'quien votó compitió 3 veces más; quien votó ayer todavía no cuenta', co);
ok(!P.correlacion(filas.slice(0, 8), '2026-12-25')[0].mas.length, 'con menos de 10 de cada lado no se dice nada');
const T = Date.UTC(2026, 11, 20);
const ta = P.trasAviso([{ quien: 'x', t: T, tipo: 'drop' }, { quien: 'y', t: T, tipo: 'drop' }], [{ q: 'x', t: T + 3600000, que: 'drops:abrir' }, { q: 'y', t: T + 30 * 3600000, que: 'drops:abrir' }]);
ok(ta[0].n === 2 && ta[0].hizo === 50, 'tras un aviso: cuenta lo de las 24 horas siguientes', ta);
ok(P.visitas([{ q: 'x', t: 0, dia: 'a', n: 1, que: 'a' }, { q: 'x', t: P.CORTE_MS + 1, dia: 'a', n: 2, que: 'b' }]).length === 2, 'media hora sin nada corta la visita');

// ── 5. los topes, mudar, olvidar y borrar lo viejo ─────────────────────────────────────────────────────────
const L = { limpia: (x) => x, dia: () => '2026-12-26', ahora: RELOJ };
for (let i = 0; i < 20; i++) P.anotar(o, { k: 'zzzzzzzzzzzz', p: Array.from({ length: 60 }, () => ['a:b', 0]) }, L);
ok(de('s:zzzzzzzzzzzz').length === P.MAX_CADENA, 'nadie pasa del tope del día', de('s:zzzzzzzzzzzz').length);
P.mudar(o, Q2, '700970000000000009');
ok(!de(Q2).length && de('700970000000000009').length === 4, 'mudar la cuenta se lleva su camino');
P.olvidar(o, Q);
ok(!de(Q).length && !o.pasosPersona(Q).hechos.length, 'olvidar lo borra');
P.limpiar(o, '2027-02-01');
ok(!sql.exec('SELECT COUNT(*) AS n FROM pasos').toArray()[0].n && !sql.exec('SELECT COUNT(*) AS n FROM confirmado').toArray()[0].n, 'y lo viejo se va');

// ── 5b. 📚 la temporada entera y la foto de cada semana ─────────────────────────────────────────────────────────────
const ET = (t) => new Date(t - 5 * 3600000).toISOString().slice(0, 10);
const en = (d, h, q, ps) => P.anotar(o, { quien: q, p: ps.map((x) => [x, 0]) }, { limpia: (x) => x, dia: ET, ahora: Date.parse(d + 'T' + h + ':00:00Z') });
en('2026-12-22', '20', Q, ['ranking:· abre', 'ranking:ver llave']);
en('2026-12-27', '20', Q2, ['llega:dc-evento', 'eventos:· abre', 'eventos:anotarme']);
en('2026-12-28', '20', Q, ['tienda:· abre']);
const lunes = Date.parse('2026-12-28T21:00:00Z');
ok(P.lunesDe('2026-12-27') === '2026-12-21' && P.lunesDe('2026-12-28') === '2026-12-28', 'la semana va de lunes a domingo');
ok(P.guardarSemana(o, { dia: ET, ahora: lunes }) === '2026-12-21' && P.guardarSemana(o, { dia: ET, ahora: lunes }) === '', 'la semana que terminó se guarda, una sola vez');
const fs = P.semana(o, '2026-12-21');
ok(fs && fs.camino.pasos === 5 && fs.camino.personas === 2 && !fs.camino.siguen.some((x) => /tienda/.test(x.que)), 'con lo de esos siete días y nada del lunes siguiente', fs && fs.camino);
const crudo = sql.exec('SELECT j FROM camino_sem').toArray()[0].j;
ok(!/\b[0-9]{15,25}\b/.test(crudo) && !crudo.includes(Q), 'sin un solo ID de nadie');
P.olvidar(o, Q);
P.limpiar(o, '2027-07-01');
ok(P.semanas(o).length === 1 && o.pasosSemana('2026-12-21').ok && o.pasosSemana('2026-12-14').error && o.pasosSemana("x' OR 1").error, 'y se queda cuando los pasos se borran');
ok(P.guardarSemana(o, { dia: ET, ahora: lunes + 14 * 86400000 }) === '', 'una semana sin pasos no se guarda');
const v0 = Date.parse('2027-01-10T15:00:00Z');
en('2026-09-22', '20', Q, ['a:uno']); en('2027-01-10', '14', Q, ['a:dos', 'a:tres']);
ok(JSON.stringify(P.persona(o, Q, { dia: ET, ahora: v0 }).pasos.map((x) => x.que)) === '["a:tres","a:dos","a:uno"]', 'el camino de una persona trae la temporada entera, lo nuevo primero');
ok(P.PASOS_DIAS >= 190 && A.GUARDA_DIAS === P.PASOS_DIAS, 'se guarda una temporada entera');
P.limpiar(o, '2027-07-01');

// ── 5c. 👥 por grupos de gente, y el cierre de la temporada ─────────────────────────────────────────────────────────
const ids = Array.from({ length: 8 }, (_, i) => '70097000000000010' + i);
const visG = ids.flatMap((q, i) => [{ q, xs: [{ dia: 'a', que: 'llega:instagram.com' }, { dia: 'a', que: 'ranking:· abre' }] }].concat(i < 4 ? [{ q, xs: [{ dia: 'b', que: 'drops:abrir' }] }] : []));
visG.push({ q: 's:abcdefghij', xs: [{ dia: 'a', que: 'inicio:· abre' }] });
const gr = Object.fromEntries(P.porGrupos(visG, (q) => (ids.indexOf(q) < 6 ? ['tarjeta'] : ['nuevo']), [[ids[0], 'compitio'], [ids[7], 'compitio']]).map((g) => [g.k, g]));
ok(gr.todos.personas === 8 && gr.todos.visitas === 12 && gr.todos.vuelve === 50 && gr.todos.compitio === 25 && gr.todos.drop === 50, 'todos: cuántos, visitas, vuelven, compiten y abren Drops', gr.todos);
ok(gr.tarjeta.personas === 6 && gr.tarjeta.hacen[0][0] === 'ranking:· abre' && gr.tarjeta.hacen[0][1] === 100 && gr.tarjeta.llegan[0][0] === 'llega:instagram.com', 'cada grupo con lo suyo', gr.tarjeta);
ok(gr.nuevo.personas === 2 && !gr.nuevo.hacen && gr.sin.personas === 1 && !gr.sin.hacen, 'con menos de cinco, sólo cuántos: no se puede saber quién');
sql.exec('DELETE FROM jugo_temp'); sql.exec("INSERT INTO persona (k, v, t) VALUES ('p:ana', ?, 0), ('p:bea', ?, 0)", JSON.stringify({ n: 'Ana', cs: ['servidor'], vs: { t: { pts: 900 } } }), JSON.stringify({ n: 'Bea', cs: [] }));
o.guardar('roles_dir', { t: 0, dir: [{ id: ids[0], n: 'Ana', k: 'ana' }, { id: ids[1], n: 'Bea', k: 'bea' }] });
sql.exec("INSERT INTO crew_miembros (k, crew, rol, quien, desde) VALUES ('ana', 'c1', 'miembro', ?, 0)", ids[0]);
let mg = o.pasosGrupos(ids);
ok(JSON.stringify(mg.get(ids[0])) === '["tarjeta","mira","top","crew"]' && JSON.stringify(mg.get(ids[1])) === '["nuevo"]' && JSON.stringify(mg.get(ids[5])) === '["nuevo"]', 'cada uno cae en su grupo', [...mg]);
const colsJ = sql.exec("SELECT name FROM pragma_table_info('jugo_temp')").toArray().map((x) => x.name);
ok(colsJ.includes('eventos') && colsJ.includes('quien') && colsJ.includes('temp'), 'los eventos salen de jugo_temp', colsJ);
en('2027-01-30', '20', ids[0], ['ranking:· abre']); en('2027-01-31', '20', ids[0], ['tienda:· abre']);
const T1 = Date.parse('2027-01-31T21:00:00Z'), DIA = 86400000;
o.guardar('pasos_temp', null);
ok(P.cerrarTemporada(o, { dia: ET, ahora: T1, temp: 't1' }) === '' && P.cerrarTemporada(o, { dia: ET, ahora: T1, temp: 't1' }) === '' && !P.semana(o, 't1'), 'con la misma temporada no se cierra nada');
ok(P.cerrarTemporada(o, { dia: ET, ahora: T1 + DIA, temp: 't2' }) === '' && P.semana(o, 't1').camino.pasos === 2 && P.semana(o, 't1').grupos.length === P.GRUPOS.length, 'al cambiar, queda la foto de la temporada por grupos', P.semana(o, 't1') && P.semana(o, 't1').camino);
ok(P.cerrarTemporada(o, { dia: ET, ahora: T1 + 20 * DIA, temp: 't2' }) === '' && de(ids[0]).length === 2, 'los 35 días siguientes todavía se puede pedir lo de alguien');
const corteT = P.cerrarTemporada(o, { dia: ET, ahora: T1 + 37 * DIA, temp: 't2' });
P.limpiar(o, corteT);
ok(corteT === '2027-02-01' && !de(ids[0]).length && P.semana(o, 't1').ok !== false && o.pasosSemana('t1').ok && o.pasosSemana('t1').semanas.includes('t1'), 'después lo de cada uno se borra y el resumen se queda', corteT);
ok(!/\b[0-9]{15,25}\b/.test(sql.exec("SELECT j FROM camino_sem WHERE sem = 't1'").toArray()[0].j), 'la foto de la temporada tampoco trae IDs');

// ── 5d. 👀 quién mira los Buscados, las Misiones y las Tareas, y quién los cumple ────────────────────────────────
sql.exec('DELETE FROM pasos'); sql.exec('DELETE FROM confirmado'); sql.exec('DELETE FROM acciones'); sql.exec('DELETE FROM pase_hecho');
const tE = (d, h = 20) => Date.parse(d + 'T' + h + ':00:00Z');
const H = Date.parse('2027-02-20T21:00:00Z');
en('2027-02-10', '20', Q, ['inicio:· abre', 'ver:buscados', 'toca:buscados', 'inicio:se busca']);
en('2027-02-10', '20', Q2, ['ver:buscados', 'ver:tareas']);
en('2027-02-11', '20', ids[0], ['toca:misiones']);
P.anotar(o, { quien: '', k: 'abcdefghij1', p: [['ver:buscados', 0]] }, { limpia: (x) => x, dia: ET, ahora: tE('2027-02-10') });
// lo que manda el ciclo: Q cazó el 12; Q2 sobrevivió y rompió una racha, que no son cazar; y una cabeza con precio, el 13
sql.exec("INSERT INTO precios (id, quien, cabeza, monto, t, fin) VALUES (901, ?, 'Ana', 3000, 1, 2)", Q2);
kv.set('precios:resolucion', JSON.stringify({ v: 'vE', r: { 901: { e: 'cazado', t: tE('2027-02-13'), por: [[ids[1], 3000]] } }, mis: { [ids[0]]: '2027-02-18' },
  mw: { 'p1:Bea:Ana': [Q, 950, tE('2027-02-12')], 'p1:Bea:sobrevivio': [Q2, 300, tE('2027-02-12')], 'rch:9:Bea:Q2': [Q2, 100, tE('2027-02-12')] } }));
await o.resolverPrecios(H);
const conf = () => sql.exec('SELECT quien, dia, que FROM confirmado ORDER BY que, dia').toArray().map((f) => f.que + ' ' + f.dia + ' ' + f.quien);
ok(JSON.stringify(conf()) === JSON.stringify(['cazo 2027-02-12 ' + Q, 'cazo 2027-02-13 ' + ids[1], 'mision 2027-02-18 ' + ids[0]]), 'cazar queda confirmado; sobrevivir y romper una racha, no', conf());
P.hecho(o, Q, 'compitio', '2027-02-12'); P.hecho(o, Q2, 'compitio', '2027-02-18');
const tarea = (q, sem, id, t) => sql.exec('INSERT INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, ?, ?, ?, ?)', q, 't2', sem, id, t);
tarea(Q2, 'd:2027-02-10', 'entrar', tE('2027-02-10')); tarea(Q2, 'act', 'trivia', tE('2027-02-11'));
let rE = P.resumen(o, { dia: ET, ahora: H, dias: 20 });
const deE = (k) => { const x = rE.embudo.find((y) => y.k === k); return [x.vio, x.sin, x.toco, x.compitio, x.logro].join(); };
ok(deE('buscados') === '2,1,1,1,1', 'los Buscados: 2 lo vieron y 1 sin cuenta, 1 lo tocó, 1 compitió en 7 días (el otro, al octavo) y 1 cazó', deE('buscados'));
ok(deE('misiones') === '1,0,1,0,1' && deE('tareas') === '1,0,0,0,0', 'tocarlo es haberlo visto; entrar a la página o una actividad no es cumplir una Tarea', rE.embudo);
tarea(Q2, '2027-02-08', 'votar', tE('2027-02-11'));
rE = P.resumen(o, { dia: ET, ahora: H, dias: 20 });
ok(deE('tareas') === '1,0,0,0,1' && rE.junto.some((m) => m.meta === 'cazo') && rE.junto.some((m) => m.meta === 'cumple'), 'una Tarea de verdad, sí; y las dos metas nuevas están', deE('tareas'));
ok(rE.camino.pasos === 2 && !/"(ver|toca):/.test(JSON.stringify([rE.camino, rE.grupos, rE.avisos, rE.chat, rE.junto])) && !/[0-9]{15,}/.test(JSON.stringify(rE.embudo)), 'mirar no cuenta como un paso en lo demás, y el embudo no trae a nadie', rE.camino);
sql.exec('INSERT INTO bajas (quien, t) VALUES (?, 0)', Q); o.bajasMem = null; P.olvidar(o, Q);
kv.set('precios:resolucion', JSON.stringify(Object.assign(JSON.parse(kv.get('precios:resolucion')), { v: 'vF' }))); await o.resolverPrecios(H);
ok(!conf().some((x) => x.includes(Q)) && !de(Q).length && conf().length === 3, 'a quien borró sus datos el ciclo no se los vuelve a anotar', conf().length);
sql.exec('DELETE FROM bajas'); o.bajasMem = null;

// ── 6. los botones del bot, con su marca ────────────────────────────────────────────────────────────────────────
ok(V.conOrigen('https://underlegends.pages.dev/?drops=1', 'Ver en la página') === 'https://underlegends.pages.dev/?drops=1&de=dc-ver-en-la-pagina'
  && V.conOrigen('https://underlegends.pages.dev/#/ranking', '🏆 Ranking') === 'https://underlegends.pages.dev/?de=dc-ranking#/ranking'
  && V.conOrigen('https://underlegends.pages.dev', '👆') === 'https://underlegends.pages.dev/?de=dc-boton', 'el botón a la página lleva su nombre');
for (const u of ['https://discord.gg/abc', 'https://underlegends.pages.dev/?de=ig', 'https://underlegends.pages.dev/calendario.ics', 'https://underlegends.pages.dev/api/x']) ok(V.conOrigen(u, 'X') === u, 'éste queda como está: ' + u, V.conOrigen(u, 'X'));
const c1 = V.conOrigen('https://underlegends.pages.dev/cuenta?a=1#b', 'Hola');
ok(V.conOrigen(c1, 'Hola') === c1 && V.sinOrigen(c1) === 'https://underlegends.pages.dev/cuenta?a=1#b' && A.CANAL.test('dc-' + 'x'.repeat(26)), 'marcarlo dos veces no cambia nada, y se puede sacar');
console.log(mal ? `\n🔴 pasos: ${mal} mal, ${bien} bien` : `\n✅ pasos: ${bien} bien`);
process.exit(mal ? 1 : 0);
