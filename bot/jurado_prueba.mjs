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
    && /^Está parejo, me inclino por \*\*Gocho/.test(JUR.textoOpinion(Object.assign({}, j, { conf: 0.5 })).split('\n')[1]),
  'el tono: claro con mucha confianza, parejo con poca');
  // 🔁 nunca al azar (Dlx, 15/12/2026): empate con los dos dándose duro → réplica; empate flojo → no opina
  const ver = (por, q) => JUR.veredicto({ por: JSON.stringify(por), senales: q ? JSON.stringify({ lados: q.map((n) => ({ quienes_n: n })) }) : '' });
  ok(ver([5, 4]) === 'replica' && ver([11, 10], [4, 4]) === 'replica' && ver([4, 4], [2, 2]) === 'replica'
    && ver([6, 6], [1, 1]) === 'calla' && ver([2, 2]) === 'calla' && ver([0, 0]) === 'calla' && ver([3, 2]) === 'calla'
    && ver([23, 18]) === 'elige' && ver([2, 0]) === 'elige' && ver([26, 7]) === 'elige' && ver([20, 17]) === 'replica',
  'réplica con los dos dándose duro y empatados; empate flojo, no opina; con diferencia, elige', JSON.stringify([ver([5, 4]), ver([6, 6], [1, 1]), ver([23, 18])]));
  const tr = JUR.textoOpinion(Object.assign({}, j, { por: '[5,4]' })).split('\n');
  const tf = JUR.textoFinal(Object.assign({}, j, { por: '[5,4]' }), [1], { si: 1, no: 0, com: 0 }).split('\n');
  ok(tr[1] === 'Para mí va a **réplica** — **Gocho 🇦🇷** y **Cronox 🇨🇱** se están dando duro: la llamada les reaccionó 5 a 4.'
    && tf[1] === 'Dije **réplica** · El organizador: pasa **Cronox 🇨🇱**' && !/Coincidimos|afinar/.test(tf[1]),
  'la réplica se dice con los dos nombres, y el cierre no la cuenta como acierto ni error', tr[1] + ' | ' + tf[1]);
  // 🔁 la réplica también acierta (Dlx, 16/12/2026): dijo réplica y hubo → 1; dijo réplica y no se vio → 2; dijo a alguien → como siempre
  const jr = Object.assign({}, j, { por: '[5,4]' });
  ok(JUR.acertoDe(Object.assign({}, jr, { rep: 1 }), [1]) === 1 && JUR.acertoDe(jr, [1]) === 2
    && JUR.acertoDe(Object.assign({}, j, { rep: 1 }), [0]) === 1 && JUR.acertoDe(Object.assign({}, j, { rep: 1 }), [1]) === 0
    && JUR.acertoDe(Object.assign({}, j, { rep: 1, rep_dijo: 1 }), [1]) === 1,
  '🔁 acertoDe(): réplica dicha y vista acierta; no vista no cuenta; a alguien, por quién pasó; la dicha antes de una «anula» también');
  const tfr = JUR.textoFinal(Object.assign({}, jr, { rep: 1 }), [1], { si: 0, no: 0, com: 0 }).split('\n')[1];
  const tor = JUR.textoOpinion(Object.assign({}, jr, { rep: 1 })).split('\n')[2];
  const tfe = JUR.textoFinal(Object.assign({}, j, { rep: 1 }), [0], { si: 0, no: 0, com: 0 }).split('\n')[1];
  ok(/✅ Fue a réplica, coincidimos/.test(tfr) && tor === '🔁 Se fue a réplica · ✅ Lo dije' && /🔁 hubo réplica.*✅ Coincidimos/.test(tfe),
  '🔁 los textos con réplica: «coincidimos» en el cierre, «lo dije» en la opinión, y «hubo réplica» si había dicho a alguien', [tfr, tor, tfe].join(' | '));
  ok(JUR.validar({ tipo: 'replica', g: '111000000', lados: [['100200000'], ['100100000']], t: 1 }).tipo === 'replica',
  '🔁 el grabador puede mandar «replica» (sin elige)');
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
  // 🧠 ULAYA aprende: las señales del contrato (v: 1), limpias
  const sv0 = JUR.validar({ tipo: 'fin', g: '111000000', lados: [['100200000'], ['100100000']], elige: 0, modelo: 'v3',
    senales: { v: 1, dur_s: 95.4, oyentes: 14, lados: [
      { reac: 9, reac_host: 1, reac_rival: -3, reac_fieles: 6, reac_neutros: 3, rap_s: 61.25, turnos: 3, sobre_beat: 1.7, energia: -21.5,
        quienes: { '200100000': 3, 'no-es-id': 4, '200200000': 'x' } },
      { reac: 2, reac_host: null, rap_s: 55, turnos: 3, sobre_beat: 0.4, quienes: [] }] } });
  const L0 = sv0.senales && sv0.senales.lados[0], L1 = sv0.senales && sv0.senales.lados[1];
  ok(sv0.modelo === 'v3' && L0 && L0.reac === 9 && L0.reac_rival === 0 && L0.sobre_beat === 1 && L0.energia === -21.5 && L0.rap_s === 61.25
    && JSON.stringify(L0.quienes) === '{"200100000":3}' && L1.reac_host === null && L1.energia === null && L1.reac_fieles === null
    && JSON.stringify(L1.quienes) === '{}' && sv0.senales.oyentes === 14,
  '🧠 las señales: números dentro de su rango, lo que no vino queda null (no cero), quienes sólo con IDs', JSON.stringify(sv0.senales));
  const sv1 = JUR.validar({ tipo: 'fin', g: '111000000', lados: [['100200000'], ['100100000']], elige: 0, modelo: 'v3; DROP',
    senales: { v: 1, lados: [{ reac: 1 }] } });
  ok(!sv1.error && !sv1.senales && !sv1.modelo && !JUR.validar({ tipo: 'fin', g: '111000000', lados: [['100200000'], ['100100000']], elige: 0 }).senales,
    '🧠 señales con otra cantidad de lados, o un modelo raro: la opinión entra igual, sin eso (como un grabador viejo)', JSON.stringify(sv1));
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

  // 6a2 · 🔁 empate flojo (2 a 2): ULAYA no opina —nunca al azar—, no sale nada y la fila queda «calla»
  n0 = pedidos.length;
  const rC = await opinion('fin', [[IDS.eva], [IDS.gil]], 0, { por: [2, 2], conf: 0.5 });
  ok(rC.estado === 'calla' && fila(rC.id).estado === 'calla' && fila(rC.id).vivo === 0 && !pedidos.slice(n0).some((p) => p.jurado),
    '🔁 empate sin reacciones: no opina ni publica nada', JSON.stringify(rC));
  sql.exec('DELETE FROM jurado WHERE id = ?', rC.id);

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
  // 🎙️ desde el 14/12/2026 el nivel del bot en vivo NO apaga a ULAYA («Directo en todos»: en FFA del 13/12 no opinó nunca)
  ok(r7.estado === 'pre' && !r7.motivo, 'en «Normal» ULAYA opina igual: el nivel es cuánto habla el bot, no ella', JSON.stringify(r7));
  sql.exec('DELETE FROM jurado WHERE id = ?', r7.id);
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
  // 🧠 lo que no se publicó también aprende: la tardía de Dora y la anulada de Gil tienen el resultado del organizador
  const fD = fila(r2.id), fG = fila(r4.id);
  ok(fD.estado === 'tarde' && fD.real === '[1]' && fD.acerto === 1 && fG.estado === 'vencida' && fG.real !== '[]',
    '🧠 la tardía y la vencida guardan lo que dijo el organizador, sin cambiar su estado', JSON.stringify([fD.estado, fD.real, fG.estado, fG.real]));
  JUR.limpiar(o, RELOJ + 200 * 86400e3, 'otro-dia');
  const quedan = sql.exec('SELECT real FROM jurado').toArray();
  ok(quedan.length >= 3 && quedan.every((x) => x.real !== '[]') && !sql.exec('SELECT 1 FROM jurado_voto').toArray().length,
    'la limpieza (una vez por día) se lleva lo de más de 120 días, menos las batallas con resultado (lo que ULAYA aprende)', quedan.length);

  // ── 7 · 🧠 ULAYA APRENDE: las señales, los pesos y los datos ─────────────────────────────────────────────────────────
  console.log('\n🧠 ULAYA aprende: sobre el objeto');
  // 7a · una 'fin' tardía con señales (Dora primero): se guardan en el orden de la llave (Cami, Dora), con el modelo
  const rS = await opinion('fin', [[IDS.dora], [IDS.cami]], 0, { modelo: 'v2', senales: { v: 1, dur_s: 120, oyentes: 11, lados: [
    { reac: 9, reac_host: 1, reac_rival: 0, reac_fieles: 5, reac_neutros: 4, rap_s: 70, turnos: 3, sobre_beat: 0.8, energia: 0.31, quienes: { '200100000': 4, '200300000': 2 } },
    { reac: 2, reac_host: 0, reac_rival: 1, reac_fieles: 1, reac_neutros: 1, rap_s: 66, turnos: 3, sobre_beat: null, energia: null, quienes: { '200300000': 1 } }] } });
  const fS = fila(rS.id);
  const sS = JSON.parse(fS.senales || 'null');
  ok(rS.id === r2.id && fS.modelo === 'v2' && sS && sS.lados[0].reac === 2 && sS.lados[1].reac === 9 && sS.lados[0].sobre_beat === null
    && fS.real === '[1]' && JSON.parse(fS.por).join() === '1,13',
  "🧠 las señales y el modelo se guardan en la fila, en el orden de la llave (como `por`), sin perder el resultado", JSON.stringify([rS, fS.senales]));
  // 7b · la ruta de los pesos: con la clave del ciclo y nada más
  const CLAVE = await A.claveCiclo('x');
  const ruta = async (r, metodo = 'GET', cuerpo = null, clave = CLAVE) => {
    const h = clave ? { 'x-lg-ciclo': clave } : {};
    const res = await A.rutaAvisos(new Request('https://x' + r, { method: metodo, headers: h, body: cuerpo ? JSON.stringify(cuerpo) : undefined }), env, r);
    return { st: res.status, j: await res.json() };
  };
  const p0 = await ruta('/avisos/jurado-pesos', 'GET', null, 'mala');
  const p1 = await ruta('/avisos/jurado-pesos');
  const pPut = await ruta('/avisos/jurado-pesos', 'PUT');
  ok(p0.st === 404 && p0.j.error === 'no existe' && p1.st === 404 && p1.j.version === 'formula' && pPut.st === 405,
    '🧠 GET /avisos/jurado-pesos: sin la clave no existe; sin pesos, 404 (ULAYA usa la fórmula); otro método, 405', JSON.stringify([p0, p1, pPut.st]));
  const F = JUR.JU_FEATURES;
  const buena = { features: F, pesos: F.map((_, i) => (i === 0 ? 1.2 : i === 5 ? -0.4 : 0.1)), b: 0, normal: { media: F.map(() => 0), desv: F.map(() => 2) },
    examen: { acierto: 0.75, n: 20, base: 'formula', base_acierto: 0.65, formula_acierto: 0.65 }, n_entreno: 96, lambda: 1 };
  const malas = await Promise.all([
    ruta('/avisos/jurado-pesos', 'POST', Object.assign({}, buena, { features: ['reac', 'gritos'], pesos: [1, 1], normal: { media: [0, 0], desv: [1, 1] } })),
    ruta('/avisos/jurado-pesos', 'POST', Object.assign({}, buena, { pesos: [1] })),
    ruta('/avisos/jurado-pesos', 'POST', Object.assign({}, buena, { normal: { media: F.map(() => 0), desv: F.map(() => 0) } })),
    ruta('/avisos/jurado-pesos', 'POST', buena, 'mala')]);
  ok(malas[0].j.error === 'features' && malas[1].j.error === 'pesos' && malas[2].j.error === 'normal' && malas[3].st === 404,
    '🧠 POST: una señal que no es del contrato, pesos de otro largo o un desvío cero no entran; sin la clave, tampoco', JSON.stringify(malas.map((x) => x.j)));
  const s1 = await ruta('/avisos/jurado-pesos', 'POST', buena);
  const g1 = await ruta('/avisos/jurado-pesos');
  ok(s1.j.ok && s1.j.version === 'v1' && g1.st === 200 && g1.j.version === 'v1' && g1.j.features.join() === F.join() && g1.j.pesos[0] === 1.2
    && g1.j.b === 0 && g1.j.normal.desv[0] === 2 && g1.j.examen.acierto === 0.75,
  '🧠 POST sube la versión (el número lo pone el objeto) y GET la devuelve con el contrato: version, features, pesos, b, normal', JSON.stringify(g1.j).slice(0, 300));
  const s2 = await ruta('/avisos/jurado-pesos', 'POST', Object.assign({}, buena, { version: 'v1' }));
  const sF = await ruta('/avisos/jurado-pesos', 'POST', { formula: true });
  const gF = await ruta('/avisos/jurado-pesos');
  const s3 = await ruta('/avisos/jurado-pesos', 'POST', buena);
  ok(s2.j.version === 'v2' && sF.j.version === 'formula' && gF.st === 404 && s3.j.version === 'v3',
    '🧠 cada versión tiene su número y no se repite, ni después de volver a la fórmula', JSON.stringify([s2.j, sF.j, gF.st, s3.j]));
  // 7c · los datos para entrenar: con resultado, de la más vieja a la más nueva, sin nombres ni quién reaccionó
  const dt = await ruta('/avisos/jurado-datos');
  const dS = (dt.j.filas || []).find((x) => x.id === r2.id) || {};
  const crudoD = JSON.stringify(dt.j);
  ok(dt.st === 200 && dt.j.n >= 3 && dt.j.filas.every((x) => x.real.length) && dS.senales && dS.senales.lados[1].reac === 9
    && dS.senales.lados[1].quienes_n === 2 && dS.modelo === 'v2' && dS.n === 2 && !/200100000|Dora|Cami/.test(crudoD)
    && dt.j.filas.every((x, i, xs) => !i || xs[i - 1].t <= x.t) && (await ruta('/avisos/jurado-datos', 'GET', null, 'mala')).st === 404,
  '🧠 GET /avisos/jurado-datos: las batallas con resultado, en orden, con señales y modelo; sin nombres ni Discord IDs', crudoD.slice(0, 400));
  // 7d · el Dashboard: la versión vigente, su examen, qué pesa y cuántas hay
  const pa = (await alObjeto('dueno-jurado', {})).aprende || {};
  ok(pa.vigente && pa.vigente.version === 'v3' && pa.vigente.examen.acierto === 0.75 && pa.vigente.n_entreno === 96
    && pa.vigente.pesos[0][0] === 'reac' && pa.con_resultado >= 3 && pa.con_senales === 1 && pa.historia[0].version === 'v3' && pa.minimo === 100,
  '🧠 el Dashboard: la versión, su examen, con cuántas se entrenó, los pesos y cuántas batallas hay para aprender', JSON.stringify(pa).slice(0, 300));
  // 7e · «olvidarme» también lo saca de quién reaccionó a quién
  await o.olvidar({ quien: '200100000' });
  const sO = JSON.parse(fila(r2.id).senales);
  ok(!JSON.stringify(sO).includes('200100000') && sO.lados[1].quienes['200300000'] === 2 && sO.lados[1].reac === 9,
    '🧠 «olvidarme» saca su Discord ID de las señales (los números quedan)', fila(r2.id).senales);
  JUR.limpiar(o, RELOJ + 400 * 86400e3, 'otro-dia-mas');
  ok(!sql.exec('SELECT 1 FROM jurado').toArray().length, 'y al año, se va todo');
  Date.now = ahoraReal;

  // 7f · LA MIGRACIÓN: la tabla de producción no tiene las columnas nuevas; se agregan sin perder nada
  {
    const db2 = new DatabaseSync(':memory:');
    const sql2 = { exec(q, ...ps) { const st = db2.prepare(String(q)); if (/^\s*SELECT|^\s*PRAGMA/i.test(q)) { const r = st.all(...ps); return { toArray: () => r }; } st.run(...ps); return { toArray: () => [] }; } };
    sql2.exec("CREATE TABLE jurado (id TEXT PRIMARY KEY, llave TEXT NOT NULL, bat TEXT NOT NULL, g TEXT NOT NULL, sv TEXT NOT NULL DEFAULT '', " +
      "ronda TEXT NOT NULL, lados TEXT NOT NULL DEFAULT '[]', nombres TEXT NOT NULL DEFAULT '[]', ids TEXT NOT NULL DEFAULT '[]', org TEXT NOT NULL DEFAULT '', " +
      "elige INTEGER NOT NULL DEFAULT 0, conf REAL NOT NULL DEFAULT 0, por TEXT NOT NULL DEFAULT '[]', turnos TEXT NOT NULL DEFAULT '[]', " +
      "t_fin INTEGER NOT NULL DEFAULT 0, estado TEXT NOT NULL, vivo INTEGER NOT NULL DEFAULT 1, canal TEXT NOT NULL DEFAULT '', ref TEXT NOT NULL DEFAULT '', " +
      "msg TEXT NOT NULL DEFAULT '', t_pre INTEGER NOT NULL DEFAULT 0, marca INTEGER NOT NULL DEFAULT 0, t_pub INTEGER NOT NULL DEFAULT 0, " +
      "real TEXT NOT NULL DEFAULT '[]', acerto INTEGER NOT NULL DEFAULT -1, si INTEGER NOT NULL DEFAULT 0, no INTEGER NOT NULL DEFAULT 0, " +
      "com INTEGER NOT NULL DEFAULT 0, motivo TEXT NOT NULL DEFAULT '', t_cierre INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL) WITHOUT ROWID");
    sql2.exec("INSERT INTO jurado (id, llave, bat, g, ronda, estado, real, t) VALUES ('abcdef012345', '9', 'Cuartos:0', '1', 'Cuartos', 'cerrada', '[0]', 5)");
    JUR.juradoTablas(sql2);
    JUR.juradoTablas(sql2);
    const cols = sql2.exec('PRAGMA table_info(jurado)').toArray().map((c) => c.name);
    const vieja = sql2.exec('SELECT senales, modelo, real FROM jurado').toArray()[0] || {};
    ok(cols.includes('senales') && cols.includes('modelo') && vieja.real === '[0]' && vieja.senales === '' && vieja.modelo === '',
      '🧠 la migración sobre la tabla que ya existe: agrega senales y modelo, dos veces sin romperse, y la fila vieja sigue', JSON.stringify([cols.slice(-3), vieja]));
  }
}

console.log('\n' + (fallas ? '❌ ' + fallas + ' fallas' : '✅ todo bien') + ' · ' + pasan + ' pasan');
process.exit(fallas ? 1 : 0);
