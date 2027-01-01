// 🔁 La prueba de «los que vuelven» del lado del Worker (bot/regreso.js, 28/11/2026), sin Discord, sin Cloudflare y sin red:
//   1. lo puro: lo que manda el ciclo se limpia, los topes, los mensajes (sólo suena el inactivo, V2, sin rayas ni voseo)
//   2. el objeto de verdad (SQLite de Node): apagado no hace nada; prendido, las opciones de cada uno, el llamado (anota
//      primero, publica en de-regreso o en el hilo de la crew y si Discord no quiere lo desanota), los topes de día y semana,
//      volver a apagarlo y «olvidarme»
//   3. el push con un empujar de mentira: sólo a quien tiene dispositivo, una vez por semana
//   4. la ruta del Worker (la sesión y la clave del ciclo) y los botones `rg:`
//
//     node bot/regreso_prueba.mjs
import * as RG from './regreso.js';
import * as V from './vista.js';
import { readFileSync } from 'node:fs';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + extra : '')); }
};
const H = 3600000, DIA = 24 * H;
const relojReal = Date.now;
let AHORA = Date.UTC(2026, 11, 2, 0, 0);   // 1/12, 7 PM ET
Date.now = () => AHORA;
const fetchReal = globalThis.fetch;
//: la dirección de un DM, armada en pedazos (herramientas/sin_dm.py busca la entera)
const DM = '/users/@me/' + 'channels';

const YO = '100000000000000001', ANA = '100000000000000002', BETO = '100000000000000003', CARO = '100000000000000004', OTRO = '100000000000000009';
const HILO = '1576000000000000001';
const CICLO = {
  on: { revancha: true, crew: true, push: true, nostalgia: true },
  inact: { [ANA]: ['Ana', 60], [BETO]: ['Beto', 50], [CARO]: ['Caro <@&1>', 80] },
  rev: { [YO]: [[ANA, 'LA COPA', 700, '2026-10-12', 'final'], [BETO, 'OTRA', 650, '2026-10-01', 'cuartos'], [OTRO, 'X', 1, '', '']] },
  crew: { [YO]: ['Follombia', 'Follombia', HILO, [[CARO, 80], [ANA, 60]]], [OTRO]: ['x', 'x', 'no-es-id', [[CARO, 80]]] },
};

// ── 1. lo puro ───────────────────────────────────────────────────────────────────────────────────────────────────────
const L = RG.limpiarCiclo(CICLO);
ok(!L.error && L.rev[YO].length === 2, 'del ciclo: una revancha contra alguien que no es inactivo no entra', JSON.stringify(L.rev));
ok(L.inact[CARO][0] === 'Caro &1' || !L.inact[CARO][0].includes('<@'), 'los nombres llegan sin menciones escondidas', L.inact[CARO][0]);
ok(L.crew[OTRO][2] === '' && L.crew[YO][2] === HILO, 'un hilo que no es un ID se cae (y va a de-regreso)');
ok(RG.limpiarCiclo({}).error && RG.limpiarCiclo(null).error, 'sin interruptores no se toma nada');
ok(RG.cupo({ de: [], a: [] }).ok && RG.cupo({ de: [AHORA - H, AHORA - 2 * H], a: [] }).no === 'dia'
   && RG.cupo({ de: [], a: [AHORA - 3 * DIA] }).no === 'semana' && RG.cupo({ de: [AHORA - 2 * DIA], a: [AHORA - 8 * DIA] }).ok,
'los topes: 2 por día, la misma persona una vez por semana');
const m = RG.msgLlamado({ tipo: 'rev', de: YO, a: ANA, evento: 'LA COPA', dia: '2026-10-12', ronda: 'final' });
ok(JSON.stringify(m.allowed_mentions) === JSON.stringify({ parse: [], users: [ANA] }), 'el llamado le suena SÓLO al inactivo', JSON.stringify(m.allowed_mentions));
ok(m.flags === V.V2 && m.components[0].content === '<@' + ANA + '>', 'V2, con la mención arriba de todo');
ok(RG.suenaAfuera(m).length === 0, 'la mención que suena va AFUERA del recuadro (adentro no avisa: Dlx, 28/11)');
ok(RG.suenaAfuera({ allowed_mentions: { users: [ANA] }, components: [{ type: 17, components: [{ type: 10, content: '<@' + ANA + '>' }] }] }).length === 1,
  'y el chequeo ve una mención que quedó adentro');
const txt = JSON.stringify(m);
ok(txt.includes('<@' + YO + '>') && txt.includes('la final') && txt.includes('12 oct'), 'dice quién lo pide, de qué evento, ronda y día');
ok(txt.includes(RG.IMG('revancha')) && txt.includes(RG.BOTON_ANOTARME), 'el cartel fijo y «Anotarme» (el botón del panel De regreso)');
const mc = RG.msgLlamado({ tipo: 'crew', de: YO, a: CARO, crew: 'Follombia', dias: 80 });
ok(JSON.stringify(mc).includes('Follombia') && JSON.stringify(mc).includes('80 días') && JSON.stringify(mc.allowed_mentions.users) === JSON.stringify([CARO]),
  'el de la crew: su crew, sus días y sólo él');
ok(RG.suenaAfuera(mc).length === 0, 'el de la crew: la mención afuera del recuadro');
for (const [n, x] of [['revancha', m], ['crew', mc]]) {
  const t = JSON.stringify(x);
  ok(!t.includes('—') && !/\b(vos|tenés|podés|jugás|volvé|anotate)\b/i.test(t), 'el de ' + n + ': sin rayas largas y en tú');
  const med = V.medir ? V.medir(x) : { ok: true };
  ok(!med || med.ok !== false, 'el de ' + n + ' entra en los topes de Discord', JSON.stringify(med));
}
ok(RG.panelMsg({ ok: true, on: { revancha: false, crew: false } }).components.length > 0, 'apagado, el panel lo dice');
ok(RG.diaCorto('2026-10-12') === '12 oct' && RG.rondaTxt('semifinales') === 'la semifinal', 'días y rondas en palabras');
for (const e of ['apagado', 'semana', 'dia', 'no_es', 'activo', 'discord', 'x']) {
  ok(!RG.respuestaTxt({ error: e }).includes('—'), 'la respuesta «' + e + '» sin rayas');
}

// ── 2. el objeto de verdad ───────────────────────────────────────────────────────────────────────────────────────────
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
} else {
  const Av = await import('./avisos.js');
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
  const o = new Av.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
    { KV: { get: async () => null }, DISCORD_TOKEN: 'x' });
  await new Promise((r) => setTimeout(r, 5));
  const pedir = async (ruta, cuerpo) => (await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(cuerpo || {}) }))).json();
  // Discord de mentira: anota qué se publicó y dónde
  const publicados = [];
  let discordOk = true, hiloOk = true;
  globalThis.fetch = async (u, op) => {
    const s = String(u);
    if (s.startsWith('https://discord.com/api/v10/')) {
      ok(!s.includes(DM), 'nunca un DM', s);
      const canal = (/channels\/(\d+)\/messages/.exec(s) || [])[1];
      const sale = discordOk && (canal !== HILO || hiloOk);
      if (sale) publicados.push({ canal, cuerpo: JSON.parse(op.body) });
      return new Response(sale ? '{"id":"1"}' : '{}', { status: sale ? 200 : 403 });
    }
    return fetchReal(u, op);
  };

  let r = await pedir('regreso-opciones', { quien: YO });
  ok(r.ok && !r.on.revancha && !r.on.crew && !r.rev, 'sin el ciclo, todo apagado y sin leer nada', JSON.stringify(r));
  r = await pedir('regreso-llamar', { quien: YO, a: ANA, tipo: 'rev' });
  ok(r.error === 'apagado' && !publicados.length, 'apagado, el llamado no publica nada');

  r = await pedir('regreso-ciclo', CICLO);
  // ✍️ lo mismo otra vez no escribe nada, y un cambio escribe sólo esa fila (31/12/2026: se borraba y reescribía todo)
  {
    const foto = () => JSON.stringify(['rg_datos', 'rg_inact'].map((t) => sql.exec('SELECT * FROM ' + t + ' ORDER BY quien').toArray()));
    const fijo = { o: { sql: { exec: (t, ...ps) => { if (/^(INSERT|DELETE|UPDATE)/.test(t) && /rg_(datos|inact)/.test(t)) escribio.push([t, ps[0]]); return sql.exec(t, ...ps); } }, guardar: () => {} } };
    let escribio = [];
    const antes = foto();
    RG.ciclo(fijo.o, CICLO, AHORA);
    ok(!escribio.length && foto() === antes, 'el mismo ciclo otra vez no reescribe las listas', JSON.stringify(escribio));
    const otro = { on: CICLO.on, inact: { ...CICLO.inact, [ANA]: ['Ana', 61] }, rev: {}, crew: CICLO.crew };
    escribio = [];
    RG.ciclo(fijo.o, otro, AHORA);
    ok(escribio.length === 2 && sql.exec('SELECT dias FROM rg_inact WHERE quien = ?', ANA).toArray()[0].dias === 61
      && sql.exec('SELECT rev FROM rg_datos WHERE quien = ?', YO).toArray()[0].rev === '[]', 'un cambio escribe sólo lo distinto', JSON.stringify(escribio));
    escribio = [];
    RG.ciclo(fijo.o, { on: CICLO.on, inact: { [ANA]: ['Ana', 60] }, rev: {}, crew: {} }, AHORA);
    ok(sql.exec('SELECT quien FROM rg_inact').toArray().length === 1 && !sql.exec('SELECT quien FROM rg_datos').toArray().length, 'quien ya no llega, se saca');
    RG.ciclo(fijo.o, CICLO, AHORA);
    ok(foto() === antes, 'y vuelve a quedar igual a lo que manda el ciclo');
  }
  ok(r.ok && r.personas === 2 && r.inactivos === 3, 'el ciclo: los interruptores y las listas', JSON.stringify(r));
  r = await pedir('regreso-opciones', { quien: YO });
  ok(r.on.revancha && r.rev.length === 2 && r.rev[0].nombre === 'Ana' && r.rev[0].evento === 'LA COPA' && r.quedan === 2,
    'las revanchas de cada uno, con el nombre y el evento', JSON.stringify(r));
  ok(r.crew && r.crew.gente.length === 2 && r.crew.nombre === 'Follombia', 'y su crew', JSON.stringify(r.crew));
  ok((await pedir('regreso-opciones', { quien: BETO })).rev.length === 0, 'quien no tiene revanchas, nada');

  r = await pedir('regreso-llamar', { quien: YO, a: ANA, tipo: 'rev' });
  ok(r.ok && r.canal === RG.CANAL_REGRESO && publicados.length === 1 && publicados[0].canal === RG.CANAL_REGRESO,
    'la revancha sale en de-regreso', JSON.stringify(r));
  ok(JSON.stringify(publicados[0].cuerpo.allowed_mentions.users) === JSON.stringify([ANA]), 'y le suena sólo a Ana');
  r = await pedir('regreso-llamar', { quien: YO, a: ANA, tipo: 'rev' });
  ok(r.error === 'semana' && publicados.length === 1, 'a Ana no se la vuelve a llamar esta semana', JSON.stringify(r));
  r = await pedir('regreso-opciones', { quien: YO });
  ok(r.rev[0].ya === true && r.quedan === 1, 'la lista dice que ya la llamaron y cuántos quedan hoy');

  r = await pedir('regreso-llamar', { quien: YO, a: CARO, tipo: 'crew' });
  ok(r.ok && r.canal === HILO && publicados[1].canal === HILO, 'la crew va al hilo de su crew', JSON.stringify(r));
  r = await pedir('regreso-llamar', { quien: YO, a: BETO, tipo: 'rev' });
  ok(r.error === 'dia', 'el tercero del día no sale', JSON.stringify(r));
  r = await pedir('regreso-llamar', { quien: YO, a: OTRO, tipo: 'rev' });
  ok(r.error === 'no_es' || r.error === 'activo', 'alguien que no es tu rival inactivo, no', JSON.stringify(r));
  r = await pedir('regreso-llamar', { quien: YO, a: YO, tipo: 'rev' });
  ok(r.error === 'yo' || r.error === 'activo' || r.error === 'no_es', 'a uno mismo, no');

  // 📬 a un Miembro de DRA, a su hilo privado (la campana → el buzón) y NADA en el canal (Dlx, 09/12/2026)
  {
    AHORA += 9 * DIA;
    o.guardar('pase', { miembros: [ANA] });
    o.guardar('pase_v', 'rg1');
    o._pase = null;
    const antes = publicados.length;
    const rp = await pedir('regreso-llamar', { quien: YO, a: ANA, tipo: 'rev' });
    const f = sql.exec("SELECT * FROM bandeja WHERE quien = ? AND tipo = 'llamado'", ANA).toArray()[0] || {};
    ok(rp.ok && rp.privado && publicados.length === antes && f.clave === 'rg:rev:' + YO && /te pide la revancha/.test(f.titulo) && /LA COPA/.test(f.cuerpo),
      '📬 la revancha a un Miembro: a su hilo privado, sin publicar nada', JSON.stringify([rp, f]));
    ok(/hilo privado/.test(RG.respuestaTxt(rp)), '📬 y a quien la pidió se lo dice');
    ok((await pedir('regreso-llamar', { quien: YO, a: ANA, tipo: 'rev' })).error === 'semana', '📬 con el mismo tope: una vez por semana');
    o.guardar('pase', { miembros: [] });
    o.guardar('pase_v', 'rg2');
    o._pase = null;
  }
  AHORA += DIA + H;
  hiloOk = false;
  const OTRO2 = '100000000000000010';
  await pedir('regreso-ciclo', Object.assign({}, CICLO, { crew: { [OTRO2]: ['k', 'KS', HILO, [[BETO, 50]]] } }));
  r = await pedir('regreso-llamar', { quien: OTRO2, a: BETO, tipo: 'crew' });
  ok(r.ok && r.canal === RG.CANAL_REGRESO, 'si el hilo de la crew no deja, va a de-regreso', JSON.stringify(r));
  discordOk = false;
  r = await pedir('regreso-llamar', { quien: YO, a: BETO, tipo: 'rev' });
  ok(r.error === 'semana', 'y Beto ya quedó llamado esta semana (por la crew)');
  AHORA += 8 * DIA;
  r = await pedir('regreso-llamar', { quien: YO, a: BETO, tipo: 'rev' });
  ok(r.error === 'discord' && !sql.exec('SELECT * FROM rg_llamado WHERE a = ? AND t = ?', BETO, AHORA).toArray().length,
    'si Discord no publica, el llamado no cuenta', JSON.stringify(r));
  discordOk = true;

  // ── 3. el push ─────────────────────────────────────────────────────────────────────────────────────────────────────
  sql.exec("INSERT INTO subs (endpoint, p256dh, auth, alta, visto, quien) VALUES ('https://push.test/1', 'p', 'a', 1, 1, ?)", ANA);
  const empujados = [];
  const ay = { empujar: async (s, c) => { empujados.push([s.id, c]); return 201; }, cuerpoPersonal: (x) => JSON.stringify(x), MUERTA: (e) => e === 404 || e === 410 };
  const lista = [[ANA, '🎤 Mañana hay un evento a tu hora', 'LA COPA · sábado 9 PM ET en FFA', RG.WEB_LG + '/eventos', 'rg1205'], [BETO, 't', 'c', '', 'rg1205']];
  r = await RG.push(o, { lista }, ay, AHORA);
  ok(r.ok && r.enviados === 1 && r.sin_sub === 1 && empujados.length === 1, 'el push: al celular, sólo a quien tiene dispositivo', JSON.stringify(r));
  const hb = sql.exec("SELECT quien, tipo, titulo FROM bandeja WHERE tipo = 'tuhora' ORDER BY quien").toArray();
  ok(r.en_bandeja === 2 && hb.length === 2 && hb.every((x) => x.tipo === 'tuhora'),
    '🎤 y a la campana (y al hilo del buzón) de los dos, tengan o no el celular', JSON.stringify(hb));
  r = await RG.push(o, { lista }, ay, AHORA + 3 * DIA);
  ok(r.enviados === 0 && r.tope === 2 && empujados.length === 1, 'y una vez por semana', JSON.stringify(r));
  r = await RG.push(o, { lista }, ay, AHORA + 8 * DIA);
  ok(r.enviados === 1, 'a la semana siguiente, otra vez');

  // ── 📼 «¿Te acuerdas?» a la campana ──────────────────────────────────────────────────────────────────────────────
  const NOS = { items: [[ANA, 'nos:abc123:i', '📼 ¿Te acuerdas? Tu batalla contra Yo', 'LA COPA · la final · 12 de octubre. Hace 60 días que no compites: ¿te animas a otra?', 'https://www.youtube.com/watch?v=abcdefghijk'],
    [YO, 'nos:abc123:ar', '📼 ¿Te acuerdas? Tu batalla contra Ana', 'LA COPA <@1> · la final', 'https://www.youtube.com/watch?v=abcdefghijk'],
    [BETO, 'nos:abc123:x', 't', 'c', 'https://www.youtube.com/watch?v=abcdefghijk'], [CARO, 'nos:abc123:a', 't', 'c', 'https://malo.example/x']] };
  r = await pedir('regreso-nostalgia', NOS);
  ok(r.ok && r.puestos === 2 && r.malos === 2, 'la nostalgia a la campana de los dos (una clave o un link raro no entra)', JSON.stringify(r));
  const b = sql.exec("SELECT quien, clave, tipo, cuerpo, url FROM bandeja WHERE tipo = 'nostalgia' ORDER BY quien").toArray();
  ok(b.length === 2 && b.every((x) => x.tipo === 'nostalgia') && !b.some((x) => x.cuerpo.includes('<@')), 'en su bandeja, tipo nostalgia, sin menciones', JSON.stringify(b));
  r = await pedir('regreso-nostalgia', NOS);
  ok(r.puestos === 0 && r.tope === 2, 'una por persona cada 30 días', JSON.stringify(r));
  const BV = await import('./buzon_vista.js');
  const itI = Object.assign({ t: AHORA, visto: 0 }, b.find((x) => x.quien === ANA));
  const itA = Object.assign({ t: AHORA, visto: 0 }, b.find((x) => x.quien === YO));
  const aI = BV.accionDe(itI), aA = BV.accionDe(itA);
  ok(Array.isArray(aI) && aI[0].url === 'https://www.youtube.com/watch?v=abcdefghijk' && aI[1].custom_id === 'evn:v-comp',
    'en el buzón: «Ver la batalla» y «Anotarme» al que no juega', JSON.stringify(aI));
  ok(Array.isArray(aA) && aA[1].custom_id === 'rg:ver', 'y «Mis revanchas» al que juega', JSON.stringify(aA));
  ok(BV.imagenDe(itI) === 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg', 'con la portada de la batalla de imagen');
  ok(BV.imagenDe({ tipo: 'nostalgia', clave: 'nos:x:a', url: 'https://underlegends.pages.dev/freestyle-rap/llave/700?t=3-0' }).includes('/discord/regreso/nostalgia.png'),
    'la de un evento grabado, con su cartel fijo');
  const hilo = BV.mensajeHilo(ANA, [itI], { g: RG.GUILD_DRA });
  const ht = JSON.stringify(hilo);
  ok(ht.includes('hqdefault.jpg') && ht.includes('evn:v-comp') && ht.includes('Ver la batalla'), 'el hilo del buzón la arma con su imagen y sus botones');
  ok(!V.medir || V.medir(hilo, { filasAdentro: true }).problemas.length === 0, 'y entra en los topes de Discord', JSON.stringify(V.medir && V.medir(hilo, { filasAdentro: true })));

  // apagar desde el ciclo
  await pedir('regreso-ciclo', { on: { revancha: false, crew: false, push: false }, inact: {}, rev: {}, crew: {} });
  r = await pedir('regreso-opciones', { quien: YO });
  ok(!r.on.revancha && !r.rev, 'el ciclo lo apaga y el objeto deja de mostrar');
  r = await pedir('regreso-nostalgia', NOS);
  ok(r.error === 'apagado', 'la nostalgia apagada no pone nada');
  r = await RG.push(o, { lista }, ay, AHORA + 30 * DIA);
  ok(r.error === 'apagado', 'el push apagado no manda');
  RG.olvidar(o, ANA);
  ok(!sql.exec('SELECT * FROM rg_llamado WHERE a = ? OR de = ?', ANA, ANA).toArray().length
     && !sql.exec('SELECT * FROM rg_push WHERE quien = ?', ANA).toArray().length, '«olvidarme» la saca de todo');

  // ── 4. la ruta del Worker y los botones ────────────────────────────────────────────────────────────────────────────
  await pedir('regreso-ciclo', CICLO);
  const env = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: (u, op) => o.fetch(new Request(u, op)) }) }, DISCORD_TOKEN: 'x' };
  const conSes = async () => YO;
  const sinSes = async () => '';
  let w = await RG.ruta(new Request('https://w/regreso'), env, {}, false, conSes);
  let j = await w.json();
  ok(w.status === 200 && j.rev && j.rev.length === 2, 'GET /regreso: lo de quien mira, con su sesión');
  w = await RG.ruta(new Request('https://w/regreso/llamar', { method: 'POST', body: '{"a":"' + BETO + '","tipo":"rev"}' }), env, {}, false, sinSes);
  ok(w.status === 401, 'llamar sin sesión, no');
  w = await RG.ruta(new Request('https://w/regreso/ciclo', { method: 'POST', body: '{}' }), env, {}, false, conSes);
  ok(w.status === 403, 'lo del ciclo sin la clave, no');
  const helpers = {
    aviso: (t) => ({ aviso: t }), alObjeto: (e, ruta, c) => pedir(ruta, c), idDe: (i) => i.member.user.id, esEfimero: () => false,
    pensandoYEditar: async (i, ctx, trabajo) => trabajo(), actualizarLuego: async (i, ctx, trabajo) => trabajo(),
  };
  const i = (cid) => ({ data: { custom_id: cid }, member: { user: { id: YO } }, guild_id: RG.GUILD_DRA });
  const pm = await RG.boton(i('rg:ver'), env, {}, helpers);
  const ptxt = JSON.stringify(pm);
  ok(pm.flags & V.EFIMERO && ptxt.includes('Ana') && ptxt.includes('rg:rev:' + ANA), '«Mis revanchas»: efímero, con un botón por rival');
  AHORA += 2 * DIA;
  const antes = publicados.length;
  const pr = await RG.boton(i('rg:rev:' + ANA), env, {}, helpers);
  ok(JSON.stringify(pr).includes('Listo') && publicados.length === antes + 1, '«Revancha» publica y lo dice', JSON.stringify(pr).slice(0, 300));
  ok((await RG.boton(i('rg:xx'), env, {}, helpers)).aviso, 'un botón que no existe, aviso');
  globalThis.fetch = fetchReal;
}

// ── 5. las reglas de la casa ─────────────────────────────────────────────────────────────────────────────────────────
const src = readFileSync(new URL('./regreso.js', import.meta.url), 'utf-8');
ok(!src.includes('@me/' + 'channels'), 'regreso.js no sabe mandar DMs');
const py = readFileSync(new URL('./regreso.py', import.meta.url), 'utf-8');
ok(py.includes("CANAL_REGRESO = '" + RG.CANAL_REGRESO + "'") && py.includes("IMG_V = '" + RG.IMG_V + "'"), 'regreso.py y regreso.js dicen lo mismo');
// (28/11/2026, Dlx: «1. sí»: la nostalgia, a tus avisos, y la revancha; y el 12/12/2026, «dale»: el push de «mañana hay un
// evento a tu hora», que ahora va también al hilo del buzón. Lo demás sigue apagado)
{
  const enc = (/ENCENDIDO = \{([^}]*)\}/.exec(py) || [])[1] || '';
  const prendidas = [...enc.matchAll(/'(\w+)': True/g)].map((m) => m[1]).sort().join();
  ok(prendidas === 'crew,nostalgia,push,revancha', 'en regreso.py, prendidas la nostalgia, la revancha, «Tu crew te reclama» (01/01/2027) y «a tu hora»', prendidas);
}

Date.now = relojReal;
console.log(fallas ? `\n🔴 ${fallas} mal · ${bien} bien` : `\n✅ regreso: ${bien} bien`);
process.exit(fallas ? 1 : 0);
