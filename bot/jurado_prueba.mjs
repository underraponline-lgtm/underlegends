// ⚖️ LA PRUEBA DE EL JURADO EN VIVO (13/12/2026), SIN RED.
//
//     node bot/jurado_prueba.mjs
//
// El objeto de verdad (SQLite de Node), el Worker de verdad (la firma de Discord con un par de claves de mentira) y un
// Discord falso que anota todo lo que se le manda. Lo que tiene que pasar, en el orden en que pasa una noche:
//
//   1 · el grabador manda 'pre' → nada sale todavía;
//   2 · el organizador marca quién pasó → El Jurado sale ANTES del «✅ pasa», como respuesta al mensaje del cruce, y el
//       «¿Quién gana?» del público de esa batalla se cierra;
//   3 · los votos (uno por persona, cambiable, marcados los que compiten y el organizador) y el modal del comentario,
//       por los botones de verdad;
//   4 · con el resultado, se EDITA el mensaje con lo que dijo el organizador y lo que dijo la gente;
//   5 · lo tardío: el «✅ pasa» salió antes y la opinión no se publica; o Discord falla y el «✅ pasa» espera 90 s;
//   6 · 'anula', el interruptor del Dashboard, el nivel, 'fin' antes de la marca, el índice y lo que cuesta un voto.
//
// ⚠️ `node:sqlite` es de Node 22.5 en adelante: CI corre Node 20 y ahí sólo se prueban las funciones puras. Correrla en
// esta PC antes de subir algo del bot en vivo.
import { webcrypto } from 'node:crypto';
if (!globalThis.crypto) globalThis.crypto = webcrypto;

const A = await import('./avisos.js');
const JUR = await import('./jurado.js');
await import('./paginas/llave_vivo.js');

let fallas = 0, pasan = 0;
const ok = (cond, que, det) => {
  console.log(`  ${cond ? '✅' : '❌'} ${que}`);
  if (cond) pasan++;
  else { fallas++; if (det !== undefined) console.log('     ↳', String(det).slice(0, 900)); }
};

// ── 1. LO PURO (corre también en Node 20) ─────────────────────────────────────────────────────────────────────────────
console.log('\n⚖️ El Jurado: lo puro');
{
  const v = JUR.validar({ tipo: 'pre', g: '111000000', lados: [['100200000'], ['100100000', 'x']], elige: 0, conf: 1.7, por: [13, -2], turnos: [3], t_fin: 5, t: 6 });
  ok(!v.error && v.conf === 1 && v.por.join() === '13,0' && v.turnos.join() === '3,0' && v.lados[1].join() === '100100000',
    'validar: limpia la confianza, los números y los ids que no son ids', JSON.stringify(v));
  ok(JUR.validar({ tipo: 'otro', g: '111000000', lados: [['1'], ['2']] }).error === 'tipo'
    && JUR.validar({ tipo: 'fin', g: '111000000', lados: [['100100000'], ['100200000']], elige: 2 }).error === 'elige'
    && JUR.validar({ tipo: 'anula', g: '111000000', lados: [['100100000'], ['100200000']] }).tipo === 'anula'
    && JUR.validar({ tipo: 'fin', g: 'x', lados: [['100100000'], ['100200000']], elige: 0 }).error === 'g',
  'validar: rechaza lo que no es del contrato; «anula» no necesita a quién elige');
  const q = [new Set(['100200000']), new Set(['100100000'])];
  const e1 = JUR.emparejar(q, [['100100000'], ['100200000']]);
  const e2 = JUR.emparejar(q, [['100100000'], []]);
  ok(e1 && e1.map.join() === '1,0' && !e1.parcial && e2 && e2.map.join() === '1,0' && e2.parcial
    && JUR.emparejar(q, [['100100000'], ['100100000']]) === null && JUR.emparejar(q, [[], []]) === null,
  'emparejar: cada lado de la batalla con su lado del pedido; uno sin cuenta se queda con el que sobra', JSON.stringify([e1, e2]));
  const j = { ronda: 'Cuartos', nombres: JSON.stringify(['Gocho 🇦🇷', 'Cronox 🇨🇱']), elige: 0, conf: 0.7, por: JSON.stringify([13, 1]) };
  const t = JUR.textoOpinion(j).split('\n');
  ok(t[0] === '🎙️ ULAYA · Cuartos' && t[1] === 'Para mí pasa **Gocho 🇦🇷** — la llamada le reaccionó a 13 contra 1 de **Cronox 🇨🇱**.'
    && t[2] === '¿Estás de acuerdo?', 'la opinión, como la escribió Dlx', t.join(' | '));
  ok(/^Me inclino claro por \*\*Gocho/.test(JUR.textoOpinion(Object.assign({}, j, { conf: 0.9 })).split('\n')[1])
    && /^Está parejo, me inclino por \*\*Gocho/.test(JUR.textoOpinion(Object.assign({}, j, { por: '[5,4]' })).split('\n')[1])
    && /^Está parejo, me inclino por \*\*Gocho/.test(JUR.textoOpinion(Object.assign({}, j, { conf: 0.5 })).split('\n')[1]),
  'el tono: claro con mucha confianza, parejo con poca o con una reacción de diferencia');
  const f = JUR.textoFinal(j, [1], { si: 3, no: 5, com: 1 });
  ok(/Dije \*\*Gocho 🇦🇷\*\* · El organizador: pasa \*\*Cronox 🇨🇱\*\* · Esta vez no, lo anoto para afinar/.test(f)
    && /3 de acuerdo · 5 en desacuerdo · 1 comentario$/.test(f) && !/equivoc/i.test(f) && /✅ Coincidimos/.test(JUR.textoFinal(j, [0], { si: 0, no: 0, com: 2 })),
  'el cierre: nunca dice que el organizador se equivocó', f);
  const cu = JUR.cuerpo(JUR.textoOpinion(j), 'abcdef012345');
  const bs = cu.components[1].components.map((b) => b.custom_id);
  ok(cu.flags === 32768 && cu.allowed_mentions.parse.length === 0 && cu.components[0].accent_color === JUR.JU_COLOR
    && cu.components[0].components[0].accessory.media.url === JUR.JU_IMG && bs.join() === 'ju:abcdef012345:s,ju:abcdef012345:n,ju:abcdef012345:c'
    && JUR.cuerpo('x', 'abcdef012345', true).components[1].components.length === 1,
  'el mensaje: V2, sin mencionar a nadie, con la cara de El Jurado y los tres botones (cerrado, sólo Comentar)', JSON.stringify(bs));
  ok(A.ajusteValido('jurado', { FFA: false, DRA: true }).FFA === false && A.ajusteValido('jurado', { ffa: false }) === undefined
    && A.ajusteValido('jurado', null) === null, 'el interruptor del Dashboard: siglas y sí o no');
  const ms = [{ m: 'b:Cuartos:0:bea', bi: 'Cuartos:0' }, { m: 'u:Cuartos:0:zoe', de: 'b:Cuartos:0:bea' }, { m: 'b:Cuartos:1:dora', bi: 'Cuartos:1' }];
  ok(JUR.sinRetenidos(ms, new Set(['Cuartos:0'])).map((x) => x.m).join() === 'b:Cuartos:1:dora',
    'lo que espera a El Jurado: su «✅ pasa» y el «suma a» que cuelga de él, nada más');
}

// ── 2. SOBRE EL OBJETO DE VERDAD ──────────────────────────────────────────────────────────────────────────────────────
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): El Jurado no se prueba sobre el objeto');
} else {
  console.log('\n⚖️ El Jurado: sobre el objeto, con Discord falso');
  const db = new DatabaseSync(':memory:');
  let leidas = 0, escritas = 0;
  const sql = {
    exec(q, ...ps) {
      const t = String(q).trim();
      if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
      const st = db.prepare(t);
      if (/^\s*(SELECT|WITH|PRAGMA|EXPLAIN)/i.test(t)) { const rows = st.all(...ps); leidas += Math.max(1, rows.length); return { toArray: () => rows }; }
      const r = st.run(...ps);
      escritas += Number(r.changes) || 0;
      return { toArray: () => [] };
    },
  };
  const CANAL = '555000000000000001', G = '111000000', ORG = '3000000';
  const IDS = { ana: '100100000', bea: '100200000', cami: '100300000', dora: '100400000', eva: '100500000', fio: '100600000', gil: '100700000', hugo: '100800000' };
  const kv = new Map([['cfg:' + G, JSON.stringify({ vivo: CANAL, vivo_nivel: 'todo' })], ['turnos:nombres', JSON.stringify({ n: IDS })]]);
  let RELOJ = Date.parse('2026-12-13T23:00:00Z');
  const ahoraReal = Date.now;
  Date.now = () => RELOJ;
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() },
    { DISCORD_TOKEN: 'x', TEMPORADA: 't1', KV: { get: async (k) => kv.get(k) ?? null, put: async () => {} } });
  await new Promise((r) => setTimeout(r, 5));
  o.guardar('ajustes_dueno', {});

  // 📮 Discord falso: anota cada pedido, con el cuerpo leído como texto; `mal` hace fallar los mensajes de El Jurado
  const pedidos = [];
  let mal = 0, sig = 0;
  globalThis.fetch = async (u, op = {}) => {
    const b = op.body ? JSON.parse(op.body) : null;
    const texto = b ? JSON.stringify(b) : '';
    const esJ = /🎙️ ULAYA · /.test(texto);   // la firma de la opinión (era «El Jurado» hasta que Dlx pidió que la diga ULAYA)
    pedidos.push({ u: String(u), m: op.method || 'GET', b, texto, jurado: esJ });
    if (esJ && mal) return new Response('{"message":"falla"}', { status: 500 });
    return new Response(JSON.stringify({ id: 'm' + (++sig) }), { status: 200 });
  };
  const alObjeto = async (ruta, d) => (await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d),
    headers: { 'content-type': 'application/json' } }))).json();
  const CU = '# COPA SOOLAR\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n⌞Eva 🇨🇴⌝ 🆚 ⌞Fio 🇵🇪⌝\n⌞Gil 🇺🇾⌝ 🆚 ⌞Hugo 🇨🇺⌝\n';
  const SEMI = (a, b) => CU + '`[ SEMIFINAL ]`\n⌞' + a + '⌝ 🆚 ⌞' + b + '⌝\n';
  const T0 = RELOJ;
  const llave = (texto) => sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
    "VALUES ('9', '2', 'FFA', ?, ?, ?, ?, ?, ?, '[]') ON CONFLICT(id) DO UPDATE SET ed = excluded.ed, texto = excluded.texto",
  G, ORG, T0 - 60000, RELOJ, texto, RELOJ);
  const vuelta = async (seg) => { RELOJ += seg * 1000; await o.chatVivo(RELOJ); };
  const opinion = (tipo, lados, elige, extra = {}) => alObjeto('jurado', Object.assign({ tipo, g: G, lados, elige, conf: 0.8,
    por: [13, 1], turnos: [3, 3], t_fin: RELOJ - 5000, t: RELOJ }, extra));
  const fila = (id) => sql.exec('SELECT * FROM jurado WHERE id = ?', id).toArray()[0] || {};
  const cruceDe = (i) => (sql.exec("SELECT msg FROM chat_vivo WHERE llave = '9' AND canal = ? AND m = ?", CANAL, 'v:Cuartos:' + i).toArray()[0] || {}).msg;

  // ── la noche: arranca la llave y sale el cruce de Ana vs Bea (en «Cada batalla», el de su apuesta y su voto)
  llave(CU);
  await vuelta(0);
  const c0 = cruceDe(0);
  ok(!!c0, 'arranca: el cruce de Ana vs Bea sale con su mensaje (al que El Jurado va a responder)', JSON.stringify(pedidos.map((p) => p.m + ' ' + p.texto.slice(0, 80))));

  // 1 · 'pre': la batalla terminó para el grabador. Bea primero, para probar que se acomoda al orden de la llave
  let n0 = pedidos.length;
  RELOJ += 20000;
  const r1 = await opinion('pre', [[IDS.bea], [IDS.ana]], 0);
  ok(r1.ok && r1.estado === 'pre' && pedidos.length === n0, "'pre': se guarda y no se publica nada", JSON.stringify(r1));
  const J1 = r1.id;
  const f1 = fila(J1);
  ok(f1.bat === 'Cuartos:0' && f1.elige === 1 && JSON.parse(f1.por).join() === '1,13' && f1.org === ORG
    && JSON.parse(f1.ids).flat().includes(IDS.bea), 'ubicada por los lados (Bea es el lado 2 de la llave): elige y reacciones en ese orden', JSON.stringify(f1));
  const r1b = await opinion('pre', [[IDS.bea], [IDS.ana]], 0, { por: [14, 1] });
  ok(r1b.id === J1 && JSON.parse(fila(J1).por).join() === '1,14', "otra 'pre' de la misma batalla reemplaza la opinión, en la misma fila");

  // 2 · el organizador marca a Bea: El Jurado sale en esa misma vuelta, respondiendo al cruce, ANTES que todo lo demás
  llave(SEMI('Bea 🇨🇱', ''));
  const nMarca = pedidos.length;
  await vuelta(40);
  const nuevos = pedidos.slice(nMarca);
  const iJ = nuevos.findIndex((p) => p.jurado && p.m === 'POST');
  const pj = nuevos[iJ] || {};
  const vistos = () => JSON.stringify(pedidos.slice(nMarca).map((p) => p.m + ' ' + (p.jurado ? 'JURADO ' : '')
    + (JSON.stringify(p.b).match(/"content":"([^"]{0,70})/) || [''])[0]));
  ok(iJ === 0, 'con la marca del organizador, El Jurado es lo primero que sale (antes que el cruce de la que sigue)', vistos());
  ok(pj.b && pj.b.message_reference && pj.b.message_reference.message_id === c0 && /Me inclino claro por \*\*Bea 🇨🇱\*\*[^"]*14 contra 1 de \*\*Ana 🇦🇷/.test(pj.texto),
    'responde al mensaje del cruce, con la opinión y la explicación', pj.texto);
  ok(nuevos.filter((p) => p.jurado && p.m === 'POST').length === 1 && fila(J1).estado === 'pub', 'un solo mensaje de El Jurado por batalla');
  const qgDe = (r, a, b) => A.codigoDe('9:' + r + ':' + [a, b].map(A.claveTurno).sort().join('|') + ':qg').slice(0, 12);
  const qgId = qgDe('Cuartos', 'Ana 🇦🇷', 'Bea 🇨🇱');
  ok((sql.exec('SELECT jc FROM qg WHERE id = ?', qgId).toArray()[0] || {}).jc === 1 && o.qgVotar({ quien: '200900000', id: qgId, lado: 'A' }).error,
    'el «¿Quién gana?» del público de esa batalla quedó cerrado al salir El Jurado');
  const r1c = await opinion('fin', [[IDS.bea], [IDS.ana]], 1);
  ok(r1c.ya && r1c.estado === 'pub' && pedidos.filter((p) => p.jurado && p.m === 'POST').length === 1 && fila(J1).elige === 1,
    "un 'fin' que llega después no publica otro ni cambia lo publicado", JSON.stringify(r1c));

  // 3 · los votos y el comentario, POR LOS BOTONES DE VERDAD (el Worker firmado, con el objeto atrás)
  const { default: worker } = await import('./worker.js');
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const par = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
  const env = { DISCORD_PUBLIC_KEY: hex(await crypto.subtle.exportKey('raw', par.publicKey)), DISCORD_TOKEN: 'x', TEMPORADA: 't1',
    KV: { get: async (k) => kv.get(k) ?? null, put: async () => {}, delete: async () => {} },
    AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: (u, init) => o.fetch(new Request(u, init)) }) } };
  const pend = [];
  const ctx = { waitUntil: (p) => pend.push(p) };
  const tocar = async (obj) => {
    RELOJ += 61000;
    const cuerpo = JSON.stringify(Object.assign({ application_id: A.APP_ID, token: 'tk', guild_id: G, channel_id: CANAL }, obj));
    const ts = String(Math.floor(Date.now() / 1000));
    const s = hex(await crypto.subtle.sign('Ed25519', par.privateKey, new TextEncoder().encode(ts + cuerpo)));
    const n = pedidos.length;
    const r = await worker.fetch(new Request('https://x/', { method: 'POST', headers: { 'x-signature-ed25519': s, 'x-signature-timestamp': ts }, body: cuerpo }), env, ctx);
    await Promise.all(pend.splice(0));
    const resp = await r.json();
    const edit = pedidos.slice(n).filter((p) => /\/webhooks\//.test(p.u)).pop();
    return { resp, txt: edit ? edit.texto : JSON.stringify(resp) };
  };
  const boton = (quien, v) => tocar({ type: 3, data: { custom_id: 'ju:' + J1 + ':' + v, component_type: 2 }, member: { user: { id: quien } } });
  const b1 = await boton('200100000', 's');
  ok(b1.resp.type === 4 && (b1.resp.data.flags & 64) && /Anotado: estás \*\*de acuerdo\*\*/.test(b1.txt) && !/\d+ de acuerdo/.test(b1.txt),
    '✅ De acuerdo: «un momento» que ve sólo él, y después la respuesta, sin el conteo', b1.txt);
  const b2 = await boton('200200000', 'n');
  const b3 = await boton('200300000', 's');
  const b3b = await boton('200300000', 'n');
  const b3c = await boton('200300000', 'n');
  ok(/en desacuerdo[^"]*Comentar/.test(b2.txt) && /Cambiaste tu voto/.test(b3b.txt) && /Ya lo tenías así/.test(b3c.txt),
    '❌ En desacuerdo invita a comentar; un voto se puede cambiar, y repetirlo no cambia nada', [b2.txt, b3b.txt, b3c.txt].join(' || '));
  const b4 = await boton(IDS.ana, 's');
  const b5 = await boton(ORG, 'n');
  const vs = sql.exec('SELECT quien, v, marca FROM jurado_voto WHERE id = ? ORDER BY quien', J1).toArray();
  ok(/compites en esta batalla/.test(b4.txt) && /organizas este evento/.test(b5.txt)
    && vs.find((x) => x.quien === IDS.ana).marca === 'propia' && vs.find((x) => x.quien === ORG).marca === 'org' && vs.length === 5,
  'los que compiten y el organizador votan, pero quedan marcados (no cuentan)', JSON.stringify(vs));
  const bm = await tocar({ type: 3, data: { custom_id: 'ju:' + J1 + ':c', component_type: 2 }, member: { user: { id: '200200000' } } });
  const campo = bm.resp.data && bm.resp.data.components[0].components[0];
  ok(bm.resp.type === 9 && bm.resp.data.custom_id === 'jm:' + J1 && campo.max_length === 400 && campo.min_length === 3,
    '💬 Comentar abre el modal al instante (sin preguntarle al objeto), hasta 400 letras', JSON.stringify(bm.resp).slice(0, 300));
  const modal = (quien, texto) => tocar({ type: 5, data: { custom_id: 'jm:' + J1, components: [{ type: 1, components: [{ type: 4, custom_id: 'txt', value: texto }] }] },
    member: { user: { id: quien } } });
  const m1 = await modal('200200000', 'La segunda ronda la ganó Ana por los remates, ' + 'x'.repeat(500));
  const m2 = await modal('200400000', 'ok');
  const com = sql.exec('SELECT quien, texto, marca FROM jurado_com WHERE id = ?', J1).toArray();
  ok(/Gracias/.test(m1.txt) && /nadie más lo ve/.test(m1.txt) && /unas palabras/.test(m2.txt) && com.length === 1 && com[0].texto.length === 400,
    'el comentario: privado, uno por persona, cortado en 400 letras; uno de dos letras no se anota', JSON.stringify([m1.txt, m2.txt, com.map((c) => c.texto.length)]));
  // lo que cuesta un voto (filas del objeto, sin el Worker)
  leidas = 0; escritas = 0;
  for (let k = 0; k < 50; k++) JUR.votar(o, { quien: String(700000000 + k), id: J1, v: k % 2 ? 's' : 'n' }, RELOJ);
  const lv = leidas / 50, ev = escritas / 50;
  ok(lv <= 2 && ev === 1, 'un voto lee 2 filas y escribe 1 (sin XP ni Puntos: votar no da premio) — medido ' + lv + ' / ' + ev);
  sql.exec("DELETE FROM jurado_voto WHERE quien >= '700000000' AND quien < '800000000'");

  // 4 · el resultado ya está en la llave: sale el «✅ pasa» (después de El Jurado) y se EDITA el mensaje de El Jurado
  n0 = pedidos.length;
  await vuelta(60);
  await vuelta(60);
  const desdeMarca = pedidos.slice(nMarca);
  const iP = desdeMarca.findIndex((p) => /✅[^"]*Bea/.test(p.texto) && !p.jurado);
  ok(iP > desdeMarca.findIndex((p) => p.jurado && p.m === 'POST'), 'y el «✅ pasa» de Bea sale después de El Jurado', vistos());
  const ed = pedidos.slice(n0).find((p) => p.jurado && p.m === 'PATCH');
  ok(!!ed && ed.u.endsWith('/messages/' + fila(J1).msg) && /Dije \*\*Bea 🇨🇱\*\* · El organizador: pasa \*\*Bea 🇨🇱\*\* · ✅ Coincidimos/.test(ed.texto)
    && /1 de acuerdo · 2 en desacuerdo · 1 comentario/.test(ed.texto) && ed.b.components[1].components.length === 1,
  'con el resultado, se edita: lo que dije, lo que dijo el organizador y la gente (sin los marcados); queda sólo Comentar',
  ed ? ed.texto : JSON.stringify(pedidos.slice(n0).map((p) => p.m + ' ' + p.texto.slice(0, 80))));
  const fc = fila(J1);
  ok(fc.estado === 'cerrada' && fc.acerto === 1 && fc.si === 1 && fc.no === 2 && fc.com === 1 && fc.vivo === 0, 'y queda cerrada, con si acertó y las cifras');
  const tardeV = JUR.votar(o, { quien: '200500000', id: J1, v: 's' }, RELOJ);
  ok(tardeV.ok && tardeV.marca === 'despues' && /ya salió/.test(tardeV.txt), 'un voto después del resultado se guarda marcado, y no cuenta');
  n0 = pedidos.length;
  await vuelta(60);
  ok(!pedidos.slice(n0).some((p) => p.jurado), 'cerrada, no se vuelve a editar');

  // 5a · TARDÍA: Dora pasa SIN opinión guardada, sale su «✅ pasa», y la opinión del grabador llega después
  llave(SEMI('Bea 🇨🇱', 'Dora 🇲🇽'));
  for (let k = 0; k < 4; k++) await vuelta(60);
  const dichoDora = pedidos.some((p) => /✅[^"]*Dora/.test(p.texto) && !p.jurado);
  n0 = pedidos.length;
  const r2 = await opinion('fin', [[IDS.cami], [IDS.dora]], 1);
  ok(dichoDora && r2.estado === 'tarde' && fila(r2.id).estado === 'tarde' && !pedidos.slice(n0).some((p) => p.jurado),
    'tardía: el «✅ pasa» ya salió, así que la opinión no se publica y queda guardada para el Dashboard', JSON.stringify(r2));

  // 5b · DISCORD FALLA: el «✅ pasa» espera a El Jurado hasta 90 s desde la marca, y después sale igual (la opinión, tardía)
  const r3 = await opinion('pre', [[IDS.eva], [IDS.fio]], 0);
  mal = 1;
  llave(SEMI('Bea 🇨🇱', 'Dora 🇲🇽') + '⌞Eva 🇨🇴⌝ 🆚 ⌞⌝\n');
  n0 = pedidos.length;
  await vuelta(30);
  const marca = fila(r3.id).marca;
  await vuelta(30);
  const antes90 = pedidos.slice(n0).some((p) => /✅[^"]*Eva/.test(p.texto) && !p.jurado);
  const intentos = pedidos.slice(n0).filter((p) => p.jurado && p.m === 'POST').length;
  await vuelta(31);
  for (let k = 0; k < 3; k++) await vuelta(60);
  const despues90 = pedidos.slice(n0).some((p) => /✅[^"]*Eva/.test(p.texto) && !p.jurado);
  ok(marca > 0 && !antes90 && intentos >= 2 && despues90 && fila(r3.id).estado === 'tarde' && fila(r3.id).motivo === 'venció la espera',
    'si Discord falla: el «✅ pasa» espera (reintenta El Jurado) y a los 90 s sale igual; la opinión queda tardía',
    JSON.stringify({ marca, antes90, intentos, despues90, f: fila(r3.id).estado, mo: fila(r3.id).motivo }));
  mal = 0;

  // 6a · 'anula': volvió el rap; la opinión provisional se descarta y el «✅ pasa» no espera
  const r4 = await opinion('pre', [[IDS.gil], [IDS.hugo]], 0);
  const r4b = await alObjeto('jurado', { tipo: 'anula', g: G, lados: [[IDS.gil], [IDS.hugo]], t: RELOJ });
  llave(SEMI('Bea 🇨🇱', 'Dora 🇲🇽') + '⌞Eva 🇨🇴⌝ 🆚 ⌞Gil 🇺🇾⌝\n');
  n0 = pedidos.length;
  for (let k = 0; k < 3; k++) await vuelta(60);
  ok(r4b.estado === 'anulada' && !pedidos.slice(n0).some((p) => p.jurado) && pedidos.slice(n0).some((p) => /✅[^"]*Gil/.test(p.texto)),
    "'anula': no sale El Jurado y el «✅ pasa» de Gil no espera", JSON.stringify([r4b, fila(r4.id).estado]));
  for (let k = 0; k < 11; k++) await vuelta(60);
  ok(fila(r4.id).estado === 'vencida' && fila(r4.id).vivo === 0, 'y la anulada que nadie rehízo se olvida a los diez minutos', fila(r4.id).estado);

  // 6b · 'fin' ANTES de la marca: se publica en el momento; cuando el organizador marca, se edita
  const SEMI2 = SEMI('Bea 🇨🇱', 'Dora 🇲🇽') + '⌞Eva 🇨🇴⌝ 🆚 ⌞Gil 🇺🇾⌝\n';
  n0 = pedidos.length;
  await vuelta(60);
  const r5 = await opinion('fin', [[IDS.bea], [IDS.dora]], 1, { por: [2, 9], conf: 0.65 });
  const pub5 = pedidos.slice(n0).find((p) => p.jurado && p.m === 'POST');
  const qgS = qgDe('Semifinales', 'Bea 🇨🇱', 'Dora 🇲🇽');
  const qS = sql.exec('SELECT estado, jc FROM qg WHERE id = ?', qgS).toArray()[0] || {};
  ok(qS.estado === 'abierta' && qS.jc === 1 && o.qgVotar({ quien: '200900000', id: qgS, lado: 'A' }).error === 'jurado',
    'con la batalla sin resultado, el «¿Quién gana?» sigue abierto para la llave pero ya no acepta votos: «ya opinó El Jurado»', JSON.stringify(qS));
  ok(r5.estado === 'pub' && !!pub5 && /Para mí pasa \*\*Dora 🇲🇽\*\*/.test(pub5.texto),
    "'fin' sin marca: sale al instante, del pedido del grabador (no espera la vuelta del vigía)", JSON.stringify(r5));
  llave(SEMI2 + '`[ FINAL ]`\n⌞Bea 🇨🇱⌝ 🆚 ⌞⌝\n');
  n0 = pedidos.length;
  for (let k = 0; k < 3; k++) await vuelta(60);
  const ed5 = pedidos.slice(n0).find((p) => p.jurado && p.m === 'PATCH');
  ok(!!ed5 && /Dije \*\*Dora 🇲🇽\*\* · El organizador: pasa \*\*Bea 🇨🇱\*\* · Esta vez no, lo anoto para afinar/.test(ed5.texto) && fila(r5.id).acerto === 0,
    'y si el organizador dice otra cosa: «Esta vez no, lo anoto para afinar»', ed5 ? ed5.texto : '');

  // 6c · el interruptor del Dashboard y el nivel: apagado no guarda nada que haga esperar
  o.ajuste({ cual: 'jurado', valor: { FFA: false } });
  const r6 = await opinion('pre', [[IDS.eva], [IDS.gil]], 0);
  ok(r6.estado === 'apagado' && fila(r6.id).vivo === 0 && /apagado/.test(r6.motivo), 'con El Jurado apagado en ese servidor: no sale, y no frena nada', JSON.stringify(r6));
  o.ajuste({ cual: 'jurado', valor: null });
  kv.set('cfg:' + G, JSON.stringify({ vivo: CANAL, vivo_nivel: 'normal' }));
  o.cfgChat = new Map();
  sql.exec('DELETE FROM jurado WHERE id = ?', r6.id);
  const r7 = await opinion('pre', [[IDS.eva], [IDS.gil]], 0);
  ok(r7.estado === 'apagado' && r7.motivo === 'nivel', 'en «Normal» (un nivel que no habla de cada batalla) tampoco', JSON.stringify(r7));
  kv.set('cfg:' + G, JSON.stringify({ vivo: CANAL, vivo_nivel: 'todo' }));
  o.cfgChat = new Map();
  const r8 = await alObjeto('jurado', { tipo: 'fin', g: G, lados: [['9999991'], ['9999992']], elige: 0, t: RELOJ });
  ok(r8.error === 'sin batalla', 'una opinión de gente que no está en ninguna batalla no se ubica (y se cuenta)', JSON.stringify(r8));

  // 6c2 · «A FULL»: ahí el «✅ pasa» no es un mensaje nuevo sino una EDICIÓN del cruce; El Jurado sale antes igual
  {
    const G2 = '222000000', CANAL2 = '555000000000000002';
    kv.set('cfg:' + G2, JSON.stringify({ vivo: CANAL2, vivo_nivel: 'full' }));
    const llave2 = (texto) => sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
      "VALUES ('19', '3', 'DRA', ?, ?, ?, ?, ?, ?, '[]') ON CONFLICT(id) DO UPDATE SET ed = excluded.ed, texto = excluded.texto",
    G2, ORG, RELOJ - 60000, RELOJ, texto, RELOJ);
    llave2(CU);
    let cruce = '';
    for (let k = 0; k < 10 && !cruce; k++) {
      await vuelta(60);
      cruce = (sql.exec("SELECT msg FROM chat_vivo WHERE llave = '19' AND canal = ? AND m = 'v:Cuartos:0'", CANAL2).toArray()[0] || {}).msg || '';
    }
    const rF = await opinion('pre', [[IDS.ana], [IDS.bea]], 0, { g: G2 });
    llave2(SEMI('Ana 🇦🇷', ''));
    const nF = pedidos.length;
    await vuelta(60);
    const nv = pedidos.slice(nF).filter((p) => p.u.includes(CANAL2));
    const iJF = nv.findIndex((p) => p.jurado && p.m === 'POST');
    const iEF = nv.findIndex((p) => p.m === 'PATCH' && p.u.endsWith('/messages/' + cruce) && /✅ Pasa \*\*Ana/.test(p.texto));
    ok(!!cruce && rF.estado === 'pre' && iJF === 0 && iEF > iJF && nv[iJF].b.message_reference.message_id === cruce,
      'en «A full»: El Jurado responde al cruce y DESPUÉS el cruce se edita con el «✅ Pasa»',
      JSON.stringify({ cruce, rF, ped: nv.map((p) => p.m + (p.jurado ? ' JURADO' : '') + ' ' + p.u.split('/').slice(-2).join('/')) }));
    sql.exec("DELETE FROM vivo WHERE id = '19'");
  }

  // 6d · lo que cuesta cada vuelta: la lectura de las vivas va por el índice parcial
  const plan = db.prepare('EXPLAIN QUERY PLAN SELECT * FROM jurado WHERE vivo = 1').all().map((x) => x.detail).join(' | ');
  ok(/jurado_vivo/.test(plan), 'la vuelta de cada minuto lee sólo las vivas, por su índice', plan);
  const p2 = db.prepare("EXPLAIN QUERY PLAN SELECT 1 FROM chat_vivo WHERE llave = '9' AND canal = 'c' AND m >= 'b:x:' AND m < 'b:x;'").all().map((x) => x.detail).join();
  ok(/PRIMARY KEY|sqlite_autoindex/.test(p2), '¿ya se dijo el «✅ pasa»? por la clave primaria de chat_vivo', p2);

  // 6e · el Dashboard, «olvidarme» y la limpieza
  const pn = await alObjeto('dueno-jurado', {});
  ok(pn.total.opino === 3 && pn.total.cerradas === 2 && pn.total.acerto === 1 && pn.total.tardias === 2 && pn.total.sin_batalla === 1
    && pn.comentarios.length === 1 && pn.comentarios[0].bat.dijo === 'Bea 🇨🇱' && pn.comentarios[0].voto === 'n' && pn.sv.FFA.opino === 2,
  'el Dashboard: cuántas opinó, cuántas acertó, tardías, sin ubicar, y los comentarios con su batalla y su voto',
  JSON.stringify({ t: pn.total, c: pn.comentarios.map((c) => [c.bat && c.bat.dijo, c.voto]) }));
  await o.olvidar({ quien: '200200000' });
  ok(!sql.exec("SELECT 1 FROM jurado_voto WHERE quien = '200200000'").toArray().length && !sql.exec("SELECT 1 FROM jurado_com WHERE quien = '200200000'").toArray().length,
    '«olvidarme» se lleva sus votos y su comentario');
  JUR.limpiar(o, RELOJ + 200 * 86400e3, 'otro-dia');
  ok(!sql.exec('SELECT 1 FROM jurado').toArray().length && !sql.exec('SELECT 1 FROM jurado_voto').toArray().length,
    'la limpieza (una vez por día) se lleva lo de más de 120 días');
  Date.now = ahoraReal;
}

console.log('\n' + (fallas ? '❌ ' + fallas + ' fallas' : '✅ todo bien') + ' · ' + pasan + ' pasan');
process.exit(fallas ? 1 : 0);
