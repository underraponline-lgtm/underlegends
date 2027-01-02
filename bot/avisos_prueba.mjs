// LA PRUEBA DE LOS AVISOS, SIN RED.
//
//     node bot/avisos_prueba.mjs
//
// Tres cosas, y las tres tienen que dar exacto:
//
//   1 · EL CIFRADO CONTRA EL EJEMPLO DEL RFC 8291. Con la clave y la sal
//       del apéndice A, `cifrar()` tiene que dar el cuerpo del §5 byte a
//       byte. Un cifrado que «parece andar» y está mal no falla: el
//       teléfono recibe algo que no puede abrir y lo tira callado.
//   2 · EL LECTOR DE ANUNCIOS CONTRA PYTHON, en `bot/avisos_casos.json`.
//       Ver `bot/avisos_casos.py`: es el contrato entre los dos.
//   3 · VAPID Y LA ALTA: la firma verifica y la alta rechaza lo que no es
//       un servicio de push.
//
// ⚠️ NODE 18 NO TIENE `crypto` GLOBAL (llegó en la 19) y el Worker sí.
// Se lo pone acá para que el módulo corra igual en los dos lados.
import { RD as RD_WEB } from '../web/src/nueva/ruleta_partes.js';
import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const aqui = dirname(fileURLToPath(import.meta.url));
const A = await import('./avisos.js');
// 👣 las direcciones, sin su `?de=dc-…`: la marca la mira pasos_prueba.mjs
(await import('./vista.js')).MARCA.si = false;

// 🎨 EL BOT EN VIVO EN COMPONENTES V2 (18/11/2026, `cuerpoV2()`): lo que se manda, visto como antes para poder leer los dos
// formatos igual. `content` es el texto de ADENTRO del recuadro (sin el `### ` del título), `afuera` la línea de las
// menciones, `components` los botones del recuadro e `img` la imagen de abajo. Un cuerpo de antes queda como está
const vista = (b) => {
  if (!b || !(Number(b.flags) & 32768)) return b;
  const top = b.components || [];
  const caja = top.find((c) => c.type === 17) || { components: [] };
  const gal = top.find((c) => c.type === 12);
  return Object.assign({}, b, {
    content: caja.components.filter((c) => c.type === 10).map((c) => String(c.content).replace(/^### /, '')).join('\n'),
    afuera: top.filter((c) => c.type === 10).map((c) => c.content).join('\n'),
    // 🔘 los botones: desde el 19/11/2026 van debajo de la imagen, afuera del recuadro (antes, adentro). Se leen de los dos
    components: caja.components.filter((c) => c.type === 1).concat(top.filter((c) => c.type === 1)),
    img: gal ? gal.items[0].media.url : '',
    // de arriba a abajo: 10 las menciones · 17 el recuadro · 12 la imagen · 1 los botones
    orden: top.map((c) => c.type),
  });
};

let fallas = 0;
// ⚡ los resúmenes del Dashboard quedan guardados 10 min (`delMinuto('resumen:…')`, 10/11/2026): para mirar lo recién
// anotado, se tira la copia (en memoria y en `estado`)
const sinCopia = (o) => {
  o.rutaMem = {};
  try { o.sql.exec("DELETE FROM estado WHERE k LIKE 'ruta:resumen:%'"); } catch (e) { /* sin tabla */ }
  if (o.estadoMem) for (const k of [...o.estadoMem.keys()]) if (k.startsWith('ruta:resumen:')) o.estadoMem.delete(k);
};
const R2_PRUEBA = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev';
const ok = (cond, que, det) => {
  console.log(`  ${cond ? '✅' : '❌'} ${que}`);
  if (!cond) {
    fallas++;
    // lo que se vio, si la prueba lo trae: sin esto, un ❌ no dice por qué
    if (det !== undefined) console.log('      ' + String(det).slice(0, 400));
  }
};

// ── 0 · un anuncio editado después de descartado ────────────────────
{
  const sin = { id: '1', edited_timestamp: null };
  const ed = { id: '1', edited_timestamp: '2026-09-25T20:00:00+00:00' };
  const descartada = (m) => ({ estado: 2, hasta: 0, cuerpo: A.marcaDescarte(m) });
  ok(A.releer(undefined, sin), 'lo que nunca pasó se lee');
  ok(!A.releer(descartada(sin), sin), 'lo descartado y sin tocar no se vuelve a leer');
  ok(!A.releer({ estado: 2, hasta: 0, cuerpo: '{}' }, sin),
    'y las filas de antes (`{}`) tampoco, si nadie las editó');
  ok(A.releer(descartada(sin), ed), 'editado después de descartarlo: se lee de nuevo');
  ok(!A.releer(descartada(ed), ed), 'y una vez releído, no otra vez');
  ok(!A.releer({ estado: 1, hasta: 999, cuerpo: '{"t":"X"}' }, ed),
    'lo avisado no se vuelve a leer aunque lo editen');
  ok(!A.releer({ estado: 0, hasta: 999, cuerpo: '{"t":"X"}' }, ed), 'lo que está en cola tampoco');
  ok(!A.releer({ estado: 2, hasta: 999, cuerpo: '{"t":"X"}' }, ed), 'ni lo vencido');
}

// ── 0a · el evento cancelado (Dlx, 01/10/2026: «B») ─────────────────
{
  console.log('0a · el evento cancelado');
  const ev = { tipo: 'evento', t: 'DESGRACIAS EN TOKYO VOL 21 2v2' };
  const avisado = Date.parse('2026-10-01T23:21:00Z');
  const ed = '2026-10-02T00:15:00.000000+00:00';
  ok(A.cancelado(404, null, ev, avisado) === 'borrado', 'el anuncio borrado (404) es un evento cancelado');
  ok(A.cancelado(404, { code: 10008 }, ev, avisado) === 'borrado' && A.cancelado(404, { code: 10003 }, ev, avisado) === '',
    'el mensaje borrado (10008) sí; el canal borrado entero (10003) no cancela sus eventos');
  ok(A.cancelado(200, { content: '❌ EVENTO CANCELADO, perdón', edited_timestamp: ed }, ev, avisado) === 'editado',
    'el editado después de avisarlo diciendo «cancelado» también');
  ok(A.cancelado(200, { content: 'SUSPENDIDO hasta nuevo aviso', edited_timestamp: ed }, ev, avisado) === 'editado',
    'y «suspendido»');
  ok(A.cancelado(200, { content: 'si no te presentás tu cupo queda cancelado', edited_timestamp: ed },
    { ...ev, cx: 1 }, avisado) === '',
  'pero no si el anuncio ya decía la palabra al avisarlo (una regla, no una cancelación)');
  ok(A.cancelado(200, { content: 'si no te presentás tu cupo queda cancelado', edited_timestamp: null }, ev, avisado) === '',
    'ni si no se editó después de avisarlo (los anotados antes de `cx`)');
  ok(A.cancelado(200, { content: 'TOKYO VOL 21 · 2v2 · cupos 16', edited_timestamp: ed }, ev, avisado) === '',
    'el anuncio editado sin la palabra, no');
  ok(A.cancelado(403, null, ev) === '' && A.cancelado(500, null, ev) === '' && A.cancelado(0, null, ev) === '',
    'y un 403, un 5xx o sin red no dicen nada: no se cancela porque Discord no contestó');
}

// ── 0c · «te toca» y la copia cancelada de `eventos-hoy` (Dlx, 01/10/2026) ──
{
  console.log('0c · te toca');
  // ⚠️ los mismos casos que `clave_turno()` en bot/avisos_personales.py
  ok(['Geoka 🇦🇷', 'Júpiter 🇲🇽', 'tito calderon 🇦🇷', 'Park-Ji Sung🇰🇷', '𝐑𝐚𝐧𝐠𝐨'].map(A.claveTurno).join('|') ===
    'geoka|jupiter|titocalderon|parkjisung|rango', 'la clave de un nombre, igual que en Python');
  const R = (b) => ({ id: '9', nombre: 'COPA', links: ['https://discord.com/channels/1/2/9'], rondas: [{ r: 'Cuartos', b }] });
  const t = A.turnosDe(R([[['A', 'B'], 'A', ''], [['C', 'D'], '', ''], [['E', 'F'], '', ''], [['G'], '', '']]));
  ok(t && t.ahora.lados.join() === 'C,D' && t.sigue.lados.join() === 'E,F',
    'en orden: AHORA la primera sin ganador, SIGUE la de después; el cruce que espera rival no cuenta');
  ok(A.turnosDe(R([[['A', 'B'], 'A', ''], [['C', 'D'], '', ''], [['E', 'F'], 'E', '']])) === null,
    'fuera de orden (una de más adelante ya decidida): no se sabe cuál va, no se avisa');
  ok(A.turnosDe(R([[['A', 'B', 'C'], '', 'pasan 2'], [['D', 'E'], '', '']])).ahora.lados.join() === 'D,E',
    'un grupo resuelto sin un ganador (pasan 2) ya se jugó');
  const hueco = A.turnosDe(R([[['A', 'B'], 'A', ''], [['C', 'D'], '', ''], [['E', 'F'], 'E', ''], [['G', 'H'], 'G', ''],
    [['I', 'J'], '', ''], [['K', 'L'], '', '']]));
  ok(hueco && hueco.ahora.lados.join() === 'I,J' && hueco.sigue.lados.join() === 'K,L',
    'una sin ganador con DOS jugadas después quedó atrás: se sigue desde la última jugada');
  ok(A.turnosDe(R([[['A', 'B'], 'A', '']])) === null, 'sin nada por jugar, nada');
  ok(A.turnosDe(R([[['A', 'B'], '', ''], [['C', 'D'], '', '']])) === null,
    'sin nada jugado todavía, nada: la llave se publica antes de que el evento arranque');
  // los frenos de Dlx: (a) lo reemplazaron, (b) ya está en la llamada, (c) la batalla se jugó
  const LL = R([[['Ana', 'Bea'], 'Ana', ''], [['Cami', 'Dora'], '', ''], [['Eli + Fer', 'Gabo + Hugo'], '', '']]);
  const IDX = { cami: '3', dora: '4', eli: '5', hugo: '8' };
  const T0 = 1790000000000;
  const de = (hs) => (id) => (id in hs ? hs[id] : null);
  const ll0 = A.aLlamar(LL, A.turnosDe(LL), IDX, de({}), T0);
  ok(ll0.map((c) => c.tipo + ':' + c.did + ':' + c.n).join() === 'ahora:3:1,ahora:4:1,sigue:5:1,sigue:8:1',
    'AHORA y la que SIGUE, a cada uno con su Discord; en un 2v2, a los dos de cada lado');
  const b3 = ll0[0].base;
  ok(A.aLlamar(LL, A.turnosDe(LL), IDX, de({ [b3 + ':ahora:1']: T0 - 20000 }), T0).filter((c) => c.did === '3').length === 0,
    'no vuelve a sonar antes del minuto');
  const otra = A.aLlamar(LL, A.turnosDe(LL), IDX, de({ [b3 + ':ahora:1']: T0 - 61000 }), T0).find((c) => c.did === '3');
  ok(otra && otra.n === 2 && /:ahora:2$/.test(otra.clave), 'al minuto vuelve a sonar: el segundo toque');
  ok(!A.aLlamar(LL, A.turnosDe(LL), IDX, de({ [b3 + ':ahora:1']: T0 - 300000, [b3 + ':ahora:2']: T0 - 240000,
    [b3 + ':ahora:3']: T0 - 180000 }), T0).some((c) => c.did === '3'), 'después de ' + A.TOQUES + ' toques, no más');
  ok(!A.aLlamar(LL, A.turnosDe(LL), IDX, de({ [b3 + ':voz']: T0 - 60000 }), T0).some((c) => c.did === '3'),
    '(b) con la llamada confirmada no se lo llama más por esa batalla');
  const reemplazo = R([[['Ana', 'Bea'], 'Ana', ''], [['Iván', 'Dora'], '', ''], [['Eli + Fer', 'Gabo + Hugo'], '', '']]);
  ok(!A.aLlamar(reemplazo, A.turnosDe(reemplazo), IDX, de({}), T0).some((c) => c.did === '3'),
    '(a) si el organizador lo reemplazó, la llave ya no lo nombra y no se lo llama');
  const jugada = R([[['Ana', 'Bea'], 'Ana', ''], [['Cami', 'Dora'], 'Dora', ''], [['Eli + Fer', 'Gabo + Hugo'], '', '']]);
  const ll2 = A.aLlamar(jugada, A.turnosDe(jugada), IDX, de({}), T0);
  ok(!ll2.some((c) => c.did === '3') && ll2.some((c) => c.did === '5' && c.tipo === 'ahora'),
    '(c) con la batalla jugada se deja de llamar, y le toca a la siguiente');
  // 🎙️ «te toca» con los micrófonos de la llamada (19/11/2026, `turnosVivo()`)
  const LT = R([[['Ana', 'Bea'], 'Ana', ''], [['Cami', 'Dora'], '', ''], [['Eli', 'Fer'], '', ''], [['Gabo', 'Hugo'], '', '']]);
  const IDV = { ana: '700000000000000011', bea: '700000000000000012', cami: '700000000000000013', dora: '700000000000000014',
    eli: '700000000000000015', fer: '700000000000000016', gabo: '700000000000000017', hugo: '700000000000000018' };
  const idsV = (l) => String(l).split(/\s*[,+&]\s*/).map((m) => IDV[A.claveTurno(m)]).filter(Boolean);
  const tv = (L, ab) => A.turnosVivo(L, ab === null ? null : { ab, en: Object.values(IDV) }, idsV);
  const ladosV = (b) => (b ? b.lados.join(',') : '-');
  ok(JSON.stringify(tv(LT, null)) === JSON.stringify(A.turnosDe(LT)) && JSON.stringify(tv(LT, [])) === JSON.stringify(A.turnosDe(LT)),
    '«te toca» sin micrófonos, o entre batalla y batalla (nadie con el micrófono abierto): el de siempre');
  const enOrden = tv(LT, [IDV.cami, IDV.dora]);
  ok(enOrden && ladosV(enOrden.ahora) === 'Cami,Dora' && ladosV(enOrden.sigue) === 'Eli,Fer',
    'la que la llave dice, con sus micrófonos abiertos: «Sos el próximo» a la que sigue, como siempre');
  const salteada = tv(LT, [IDV.gabo, IDV.hugo]);
  const llS = A.aLlamar(LT, salteada, { cami: '3', dora: '4', gabo: '7', hugo: '8' }, de({}), T0);
  ok(salteada && ladosV(salteada.ahora) === 'Gabo,Hugo' && salteada.sigue === null && !llS.some((c) => c.did === '3' || c.did === '4'),
    'salteada (pelean Gabo y Hugo): a Cami y Dora no les suena «¡Te toca!», y la que sigue no se sabe', JSON.stringify(llS));
  const sinJugar = R([[['Ana', 'Bea'], '', ''], [['Cami', 'Dora'], '', '']]);
  const arranco = tv(sinJugar, [IDV.ana, IDV.bea]);
  ok(A.turnosDe(sinJugar) === null && arranco && ladosV(arranco.ahora) === 'Ana,Bea' && ladosV(arranco.sigue) === 'Cami,Dora',
    'antes de la primera decidida no se avisaba; con los micrófonos de Ana y Bea abiertos arrancó: «Sos el próximo» a Cami y Dora');
  // el lector de la página, cargado como módulo: lo que hace el vigía (`turnos()`)
  await import('./paginas/llave_vivo.js');
  const LV = globalThis.LlaveVivo;
  ok(!!(LV && LV.aLlave), 'el lector de la página carga como módulo, como en el Worker');
  const L = LV.aLlave(LV.unirPartidas([{ id: '7', canal: '2', sv: 'FFA', g: '1', autor: 'x', pub: 1, ed: 1,
    texto: '# COPA\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n`[ SEMIFINALES ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞⌝\n' }])[0]);
  const tl = A.turnosDe(L);
  ok(tl && tl.ahora.lados.join(' vs ') === 'Cami 🇻🇪 vs Dora 🇲🇽' && tl.sigue === null,
    'con una llave de verdad: le toca a Cami contra Dora');
  const c = A.cuerpoTurno(L, tl.ahora, 'ahora');
  ok(c.tipo === 'turno' && /¡Te toca!/.test(c.t) && /Cami 🇻🇪 vs Dora 🇲🇽/.test(c.b) && /llamada/.test(c.b) &&
    /reemplaza/.test(c.b), 'el aviso dice que te toca, contra quién, que entres a la llamada y que si no te reemplazan');
  ok(/¡Te están llamando!/.test(A.cuerpoTurno(L, tl.ahora, 'ahora', 2).t), 'el segundo toque dice que te están llamando');
  // 🎤 EL BOT EN VIVO EN LOS CHATS (05/10/2026): los cuatro momentos, con una llave de verdad
  const llaveDe = (txt) => LV.aLlave(LV.unirPartidas([{ id: '9', canal: '2', sv: 'FFA', g: '1', autor: 'x', pub: 1, ed: 1,
    texto: txt }])[0]);
  const CUARTOS = '# COPA __SOOLAR__\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n';
  const m0 = A.momentosChat(llaveDe(CUARTOS), '', [['Ana', 89], ['Dora', 82]]);
  ok(m0.length === 1 && m0[0].m === 'llave' && m0[0].texto.includes('Arrancó **COPA \\_\\_SOOLAR**')
    && /Ana \(OVR 89\), Dora \(OVR 82\)/.test(m0[0].texto) && /underlegends\.pages\.dev/.test(m0[0].texto),
  'en vivo, al salir la llave: el nombre (sin que Discord lo lea como formato), los favoritos y el link');
  const SEMIS = CUARTOS.replace('⌞Ana 🇦🇷⌝ 🆚', '⌞Ana 🇦🇷⌝ ✅ 🆚').replace('⌞Dora 🇲🇽⌝', '⌞Dora 🇲🇽⌝ ✅')
    + '`[ FINAL ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Dora 🇲🇽⌝\n';
  const m1 = A.momentosChat(llaveDe(SEMIS), 'COPA SOOLAR', []);
  ok(m1.map((x) => x.m).join() === 'llave,rondas,final' && /\*\*Cuartos\*\*: pasaron Ana 🇦🇷, Dora 🇲🇽/.test(m1[1].texto)
    && /La final de \*\*COPA SOOLAR\*\*: Ana 🇦🇷 contra Dora 🇲🇽/.test(m1[2].texto),
  'con los cuartos cerrados y la final armada: quién pasó y la final');
  const m2 = A.momentosChat(llaveDe(SEMIS + '\nCAMPEÓN: Dora 🇲🇽\n'), 'COPA SOOLAR', []);
  ok(m2[m2.length - 1].m === 'campeon'
    && /^🏆 \*\*Dora 🇲🇽\*\* es el campeón de \*\*COPA SOOLAR\*\*\nGanó 2 batallas y en la final le ganó a Ana 🇦🇷\.\n\n\[La llave entera\]\(<https:\/\/underlegends\.pages\.dev\/freestyle-rap\/eventos>\)$/.test(m2[m2.length - 1].texto)
    && !m2.some((x) => x.m === 'final'), 'con campeón: el cierre con su noche, y la final ya no', m2[m2.length - 1].texto);
  // los frenos: sólo el último momento, un mensaje nuevo cada 10 minutos, y lo que cambia se edita
  const T = 1790000000000;
  let p = A.planChat(m1, {}, 0, T, true);
  ok(p.map((x) => x.tipo + ':' + x.m).join() === 'saltar:llave,saltar:rondas,mandar:final',
    'si ya hay final, lo que no salió se saltea: no se dice tarde');
  p = A.planChat(m1, { llave: { msg: '5', texto: m1[0].texto } }, T - 5 * 60000, T, true);
  ok(p.map((x) => x.tipo + ':' + x.m).join() === 'saltar:rondas', 'a los 5 minutos del último mensaje, no sale otro');
  p = A.planChat(m1, { llave: { msg: '5', texto: 'otro' }, rondas: { msg: '6', texto: 'antes' } }, T - 11 * 60000, T, true);
  ok(p.map((x) => x.tipo + ':' + x.m).join() === 'editar:rondas,mandar:final' && p[0].msg === '6',
    'a los 10 minutos sí; y las rondas se editan en su mensaje («Arrancó» no: sus favoritos se leen una vez)');
  ok(!A.planChat(m1, {}, 0, T, false).some((x) => x.tipo === 'mandar'), 'de una llave quieta no se dice nada nuevo');
  // 🏆 UN SOLO MENSAJE POR CAMPEÓN (13/10/2026): si el aviso del ciclo salió antes, el cierre se le agrega a ESE mensaje
  const hCiclo = { llave: { msg: '5', texto: m2[0].texto }, campeon: { msg: '9', texto: '' } };
  p = A.planChat(m2, hCiclo, T, T, false);
  ok(p.filter((x) => x.tipo !== 'saltar').map((x) => x.tipo + ':' + x.m + ':' + x.msg).join() === 'editar:campeon:9'
    && p.find((x) => x.tipo === 'editar').texto === m2[m2.length - 1].texto,
  'el cierre, después del aviso del ciclo: se edita en ese mensaje, aunque la llave ya esté quieta');
  ok(!A.planChat(m2, { campeon: { msg: '9', texto: 'ya dicho' } }, 0, T, true).some((x) => x.tipo !== 'saltar')
    && !A.planChat(m2, { campeon: { msg: '', texto: '' } }, 0, T, true).some((x) => x.tipo !== 'saltar'),
  'el cierre que ya dijo el bot en vivo (o que salteó) no se vuelve a tocar');
  const m2t = A.momentosChat(llaveDe(SEMIS + '\nCAMPEÓN: Dora 🇲🇽\n'), 'COPA SOOLAR', [], 'todo');
  const hTodo = Object.fromEntries(m2t.map((x) => [x.m, { msg: '5', texto: 'x' }]));
  hTodo.campeon = { msg: '9', texto: '' };
  ok(A.planChat(m2t, hTodo, T, T, false, 'todo').map((x) => x.tipo + ':' + x.m).join() === 'editar:campeon',
    'y en «cada batalla» también');
  // 🔊 CUÁNTO HABLA (05/10/2026, Dlx: «por cada llave o un nivel de intensidad»): lo justo, normal o cada batalla
  ok(A.nivelChat('', '') === 'normal' && A.nivelChat('', 'todo') === 'todo' && A.nivelChat('poco', 'todo') === 'poco'
    && A.nivelChat('cualquiera', 'poco') === 'poco', 'el nivel: el de Dlx gana, si no el del admin, si no «normal»');
  const p0 = A.momentosChat(llaveDe(SEMIS), 'COPA SOOLAR', [], 'poco');
  ok(p0.map((x) => x.m).join() === 'llave', 'lo justo: con la final armada todavía no dice nada más que el arranque');
  ok(A.momentosChat(llaveDe(SEMIS + '\nCAMPEÓN: Dora 🇲🇽\n'), 'COPA SOOLAR', [], 'poco').map((x) => x.m).join() === 'llave,campeon',
    'lo justo: el arranque y el campeón');
  const t1 = A.momentosChat(llaveDe(SEMIS), 'COPA SOOLAR', [], 'todo');
  ok(t1.map((x) => x.m.replace(/:.*/, '')).join() === 'llave,b,b,final'
    && /✅ \*\*Ana 🇦🇷\*\* pasa · Cuartos · contra Bea 🇨🇱/.test(t1[1].texto)
    && /✅ \*\*Dora 🇲🇽\*\* pasa · Cuartos · contra Cami 🇻🇪/.test(t1[2].texto),
  'cada batalla: quién pasó en cada una, con la ronda y contra quién');
  let q = A.planChat(t1, {}, 0, T, true, 'todo');
  ok(q.length === 1 && q[0].tipo === 'mandar' && q[0].m.length === 4 && /^🎤 Arrancó/.test(q[0].texto)
    && /La final/.test(q[0].texto), 'cada batalla: lo que no salió va JUNTO en un mensaje, no se saltea');
  const hechoLl = { llave: { msg: '5', texto: t1[0].texto } };
  ok(!A.planChat(t1, hechoLl, T - 60000, T, true, 'todo').length, 'cada batalla: al minuto del último, todavía no');
  q = A.planChat(t1, hechoLl, T - A.CHAT_ENTRE_TODO, T, true, 'todo');
  ok(q.length === 1 && q[0].m.length === 3 && /^⚔️ \*\*COPA SOOLAR\*\*\n✅/.test(q[0].texto),
    'cada batalla: a los 2 minutos sí, con el nombre del evento arriba');
  ok(!A.planChat(t1, hechoLl, 0, T, false, 'todo').length, 'cada batalla: de una llave quieta tampoco');
  const muchas = [t1[0]].concat(Array.from({ length: 12 }, (x, i) => ({ m: 'b:Filtros:' + i, cab: '⚔️ **X**', texto: '✅ ' + i })));
  q = A.planChat(muchas, hechoLl, 0, T, true, 'todo');
  ok(q.filter((x) => x.tipo === 'saltar').length === 12 - A.CHAT_JUNTAS && q[q.length - 1].m.length === A.CHAT_JUNTAS
    && /✅ 11$/.test(q[q.length - 1].texto), 'cada batalla: si se juntaron de más, van las últimas ' + A.CHAT_JUNTAS);
  // 🛑 un mensaje que no salió frena el canal sólo si no se arregla solo (revisión del 05/10/2026)
  ok(A.pausaChat(403) === 30 * 60000 && A.pausaChat(404) === 30 * 60000 && A.pausaChat(429, 30) === 30000
    && A.pausaChat(429, 0.4) === 5000 && A.pausaChat(500) === 0 && A.pausaChat(0) === 0,
  'sin permiso o sin canal, media hora; un 429, lo que pide Discord; un 500 o la red, al minuto siguiente');
  // 🔴 LOS GRUPOS DE «PASAN N» (revisión del 05/10/2026): las octavas de a tres de FFA salían «pasaron » sin nadie
  const GRUPO = '# COPA\n`[ OCTAVOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝ 🆚 ⌞Cami 🇻🇪⌝\n⌞Dora 🇲🇽⌝ 🆚 ⌞Eli 🇦🇷⌝ 🆚 ⌞Fer 🇨🇱⌝\n'
    + '`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Dora 🇲🇽⌝\n⌞Bea 🇨🇱⌝ 🆚 ⌞Fer 🇨🇱⌝\n';
  const g1 = A.momentosChat(llaveDe(GRUPO), 'COPA', []);
  const rg = g1.find((x) => x.m === 'rondas');
  ok(rg && /\*\*Octavos\*\*: pasaron Ana 🇦🇷, Bea 🇨🇱, Dora 🇲🇽, Fer 🇨🇱/.test(rg.texto),
    'normal: en los grupos donde pasan dos, nombra a los dos', rg && rg.texto);
  const g2 = A.momentosChat(llaveDe(GRUPO), 'COPA', [], 'todo').filter((x) => x.cab);
  ok(g2.length === 4 && /✅ \*\*Ana 🇦🇷\*\* pasa · Octavos · de un grupo con Bea 🇨🇱 y Cami 🇻🇪/.test(g2[0].texto)
    && new Set(g2.map((x) => x.m)).size === 4,
  'cada batalla: uno por cada uno que pasa, y un grupo dice «de un grupo con» (no «contra»: pueden pasar dos)', g2.map((x) => x.texto).join(' | '));
  // 🔁 EL REPECHAJE Y EL RENGLÓN COPIADO (21/11/2026, DESGRACIAS EN TOKYO VOL 32 de FFA): quien aparece en dos batallas de
  // la misma ronda pasa de una sola (`dondePaso()`). Bea pierde su grupo y pasa por el repechaje (el último grupo): «Bea
  // pasa» sale del repechaje y no de su grupo. Y si un renglón copiado deja a Ana ganando dos grupos, no se dice nada
  {
    const REPECHAJE = '# COPA R\n`[ OCTAVOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝ 🆚 ⌞Cami 🇻🇪⌝\n⌞Dora 🇲🇽⌝ 🆚 ⌞Eli 🇦🇷⌝ 🆚 ⌞Fer 🇨🇱⌝\n'
      + '⌞Gil 🇨🇴⌝ 🆚 ⌞Hugo 🇵🇪⌝ 🆚 ⌞Ivo 🇺🇾⌝\n⌞Bea 🇨🇱⌝ 🆚 ⌞Eli 🇦🇷⌝ 🆚 ⌞Hugo 🇵🇪⌝ 🆚 ⌞Ivo 🇺🇾⌝\n'
      + '`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Dora 🇲🇽⌝\n⌞Gil 🇨🇴⌝ 🆚 ⌞Bea 🇨🇱⌝\n';
    const r1 = A.momentosChat(llaveDe(REPECHAJE), 'COPA R', [], 'todo').filter((x) => /^b:Octavos:/.test(x.m));
    const quien = r1.map((x) => x.m.replace(/^b:Octavos:/, ''));
    ok(quien.join() === '0:ana,1:dora,2:gil,3:bea'
      && /✅ \*\*Bea 🇨🇱\*\* pasa · Octavos · de un grupo con Eli 🇦🇷, Hugo 🇵🇪 y Ivo 🇺🇾/.test(r1[3].texto),
      'el repechaje: Bea perdió su grupo y pasó por el repechaje; su «pasa» sale una vez, del repechaje', quien.join());
    const normal = A.momentosChat(llaveDe(REPECHAJE), 'COPA R', []).find((x) => x.m === 'rondas');
    ok(normal && /pasaron Ana 🇦🇷, Dora 🇲🇽, Gil 🇨🇴, Bea 🇨🇱/.test(normal.texto) && (normal.texto.match(/Bea/g) || []).length === 1,
      'y en «normal», el resumen de la ronda la nombra una sola vez', normal && normal.texto);
    const COPIADO = '# COPA C\n`[ OCTAVOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝ 🆚 ⌞Cami 🇻🇪⌝\n⌞Ana 🇦🇷⌝ 🆚 ⌞Dora 🇲🇽⌝ 🆚 ⌞Eli 🇦🇷⌝\n'
      + '`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞⌝\n';
    const r2 = A.momentosChat(llaveDe(COPIADO), 'COPA C', [], 'todo').filter((x) => /^b:/.test(x.m));
    ok(!r2.length, 'un renglón copiado deja a Ana ganando dos grupos: no se dice ningún «pasa» hasta que la llave se arregle',
      r2.map((x) => x.texto).join(' | '));
    const r3 = A.momentosChat(llaveDe(COPIADO.replace('⌞Ana 🇦🇷⌝ 🆚 ⌞Dora 🇲🇽⌝', '⌞Fio 🇺🇾⌝ 🆚 ⌞Dora 🇲🇽⌝')), 'COPA C', [], 'todo')
      .filter((x) => /^b:/.test(x.m));
    ok(r3.length === 1 && r3[0].m === 'b:Octavos:0:ana', 'cuando el organizador lo arregla, sale el de Ana, de su grupo',
      r3.map((x) => x.m).join());
  }
  // 🧑‍🤝‍🧑 LOS CINCO ERRORES DE LA COMPE POR 1.5 DÓLARES (FFA, 12/10/2026): banderas, equipos que crecen y mayúsculas
  {
    const g = A.genteChat('RODRILP 🇦🇷, 🇨🇱 VELATZ 🇨🇱, 🇨🇴 SNOW 🇨🇴 🇦🇷');
    ok(g.map((y) => y.n + y.fl).join('|') === 'RODRILP🇦🇷|VELATZ🇨🇱|SNOW🇨🇴'
      && A.genteChat('BETELGEUSE 🇷🇪, 🇦🇷 GUESS 🇦🇷, 🇵🇦 ERIAN 🇵🇦 🇷🇪').map((y) => y.fl).join() === '🇷🇪,🇦🇷,🇵🇦',
    'cada uno con UNA bandera, la de su pedazo: la que el lector corrió al final no se le pega al último', g);
    ok(A.genteChat('🏳️‍⚧️ VEPG 🏳️‍⚧️')[0].n === 'VEPG' && A.genteChat('DYNOCO 🇦🇷 (R) 🇦🇷')[0].n === 'DYNOCO (R)'
      && A.genteChat('DYNOCO 🇦🇷 (R) 🇦🇷')[0].fl === '🇦🇷', 'sin adornos que no son letras, y el revivido con su (R)');
    const tb = { snow: { n: 'Snow', k: 'snow', cc: 'co', ovr: 92 }, number: { n: 'Number', k: 'number', cc: 'uy', ovr: 54 } };
    const bus = (n) => ({ snow: 'snow', number: 'number' })[A.claveTurno(n)] || '';
    ok(A.nombresChat(A.genteChat('🇨🇴 SNOW 🇨🇴 + PEPE 🇦🇷', bus, tb)) === 'Snow 🇨🇴 y PEPE 🇦🇷',
      'con la Liga: su nombre y su país de la Liga, no las mayúsculas de la llave; y «A y B»');
    // 🙈 la mención, sólo a quien está en el servidor del chat (19/10/2026: «¿por qué dice unknown user?»)
    const idsT = { snow: '700000101', number: '700000102' };
    const gm = A.genteChat('SNOW 🇨🇴, NUMBER 🇺🇾', bus, tb, idsT, (k) => k === 'snow');
    ok(gm[0].id === '700000101' && gm[1].id === '' && A.textoV1(A.nombresChat(gm)) === '<@700000101> 🇨🇴 y Number 🇺🇾'
      && A.genteChat('SNOW', bus, tb, idsT)[0].id === '700000101',
    'la mención sólo a quien está en ese servidor; a los demás, su nombre (si no, Discord pone «@unknown-user»)');
    // 🪪 LOS DOS LADOS CON LA MISMA REGLA (01/12/2026, Dlx: «el bot menciona a un usuario pero no al otro»). `enSv` es la
    // cuenta en ese servidor, medida por el ciclo: el que juega su primer evento (sin perfil, `k` vacío) también
    const idsV = { snow: '700000101', number: '700000102', keozz: '700000103', provenza: '700000104', pichulamc: '700000105' };
    const enFFA = new Set(['700000101', '700000102', '700000103', '700000104', '700000105']);
    const enV = (k, id) => enFFA.has(id);
    const vs = (txt, en) => A.textoV1(A.nombresChat(A.genteChat(txt, bus, tb, idsV, en)));
    ok(vs('SNOW 🇨🇴, NUMBER 🇺🇾', enV) === '<@700000101> 🇨🇴 y <@700000102> 🇺🇾', 'los dos en el servidor: los dos mencionados',
      vs('SNOW 🇨🇴, NUMBER 🇺🇾', enV));
    ok(vs('SNOW 🇨🇴, NUMBER 🇺🇾', (k, id) => id === '700000101') === '<@700000101> 🇨🇴 y Number 🇺🇾',
      'uno fuera del servidor: ése va con su nombre y su bandera, nunca como mención (que sería «@unknown-user»)');
    ok(vs('SNOW 🇨🇴, NUMBER 🇺🇾', () => false) === 'Snow 🇨🇴 y Number 🇺🇾' && vs('ANTROPOMORFO 🇧🇮, PEPE', enV) === 'ANTROPOMORFO 🇧🇮 y PEPE',
      'ninguno en el servidor, o ninguno con cuenta en la Lista: los dos con su nombre');
    ok(vs('KEOZZ', enV) === '<@700000103>' && vs('🇨🇴 SNOW 🇨🇴 + KEOZZ', enV) === '<@700000101> 🇨🇴 y <@700000103>',
      'el que juega su primer evento (sin perfil todavía) se menciona igual si su cuenta está en el servidor: Keozz en FFA, 30/11',
      vs('🇨🇴 SNOW 🇨🇴 + KEOZZ', enV));
    ok(vs('SNOW 🇨🇴 + NUMBER 🇺🇾', (k, id) => id === '700000102') === 'Snow 🇨🇴 y <@700000102> 🇺🇾',
      'equipos: cada uno del equipo con su propia regla');
    // la #737 de FFA (30/11): la llave decía «Provenza» y el vigía la reconoció como PichulaMc: dos cuentas, ninguna mención
    const tbP = { pichulamc: { n: 'PichulaMc', k: 'pichulamc', cc: 'ar' } };
    const gP = A.genteChat('Provenza 🇦🇷', (n) => (A.claveTurno(n) === 'provenza' ? 'pichulamc' : ''), tbP, idsV, enV);
    ok(gP[0].n === 'PichulaMc' && gP[0].id === '', 'el nombre de la llave y la persona reconocida son dos cuentas: ninguna mención', gP);
    const gP2 = A.genteChat('PICHU 🇦🇷', (n) => (A.claveTurno(n) === 'pichu' ? 'pichulamc' : ''), tbP, idsV, enV);
    ok(gP2[0].id === '700000105', 'y si la llave lo escribe de otra forma, la cuenta sale de quien reconoció la Liga', gP2);
    // el equipo que crece: «pasa» una vez, y quien llega después «se suma»
    const G1 = '# COMPE\n`[ OCTAVOS ]`\n⌞Teo 🇨🇴⌝ 🆚 ⌞Rodri 🇦🇷⌝\n⌞Zaik 🇪🇸⌝ 🆚 ⌞Verc 🇨🇱 + Rizas 🇻🇪⌝\n'
      + '`[ CUARTOS ]`\n⌞Rodri 🇦🇷⌝ 🆚 ⌞Verc 🇨🇱 + Rizas 🇻🇪⌝\n';
    // como en FFA: el organizador suma a Velatz al equipo de Rodri en las dos rondas
    const G2 = G1.split('⌞Rodri 🇦🇷⌝').join('⌞Rodri 🇦🇷 + Velatz 🇨🇱⌝');
    const e1 = A.momentosChat(llaveDe(G1), 'COMPE', [], 'todo');
    const pasa = e1.find((x) => /Rodri/.test(x.texto) && x.m.startsWith('b:'));
    const equipo = e1.find((x) => /Verc/.test(x.texto) && x.m.startsWith('b:'));
    const p1 = A.planChat(e1, { llave: { msg: '1' } }, 0, T, true, 'todo');
    ok(pasa && /✅ \*\*Rodri 🇦🇷\*\* pasa · Octavos · contra Teo 🇨🇴/.test(pasa.texto)
      && equipo && /✅ \*\*Verc 🇨🇱 y Rizas 🇻🇪\*\* pasan · Octavos · contra Zaik 🇪🇸/.test(equipo.texto)
      && p1.length === 1 && !/suma a/.test(p1[0].texto) && p1[0].m.some((m) => m.startsWith('u:')),
    'un equipo que ya estaba entero: «pasan», y sus integrantes van en esa línea, sin «suma a»', p1[0] && p1[0].texto);
    const hechos = { llave: { msg: '1' } };
    for (const m of p1[0].m) hechos[m] = { msg: '2' };
    const e2 = A.momentosChat(llaveDe(G2), 'COMPE', [], 'todo');
    const p2 = A.planChat(e2, hechos, 0, T, true, 'todo');
    ok(p2.length === 1 && /🧩 \*\*Rodri\*\* suma a \*\*Velatz 🇨🇱\*\* a su equipo/.test(p2[0].texto) && !/pasa/.test(p2[0].texto),
      'y si el ganador suma a alguien después: «suma a», no otro «pasa · de un grupo con…»', p2[0] && p2[0].texto);
    // el cierre: su noche, el batacazo, la racha (sólo con perfiles de antes de la llave) y su tarjeta
    const CI = '# COPA\n`[ CUARTOS ]`\n⌞Number 🇺🇾⌝ ✅ 🆚 ⌞Snow 🇨🇴⌝\n⌞Ana 🇦🇷⌝ ✅ 🆚 ⌞Bea 🇨🇱⌝\n'
      + '`[ FINAL ]`\n⌞Number 🇺🇾⌝ 🆚 ⌞Ana 🇦🇷⌝\nCAMPEÓN: Number 🇺🇾\n';
    const L = Object.assign(llaveDe(CI), { pub: 5000 });
    const perf = { number: { rd: [4, 4] } };
    const opc = { buscar: bus, tabla: tb, perf, perfT: L.pub - 1, cartaDe: (k) => 'https://pub-a.r2.dev/' + k + '/temporada.webp' };
    const ci = A.momentosChat(L, 'COPA', [], 'normal', opc).find((x) => x.m === 'campeon');
    ok(ci && /^🏆 \*\*Number 🇺🇾\*\* es el campeón de \*\*COPA\*\*\nGanó 2 batallas y en la final le ganó a Ana 🇦🇷\./.test(ci.texto)
      && /💥 El batacazo: \*\*Number 🇺🇾\*\* \(OVR 54\) le ganó a \*\*Snow 🇨🇴\*\* \(OVR 92\) en Cuartos\./.test(ci.texto)
      && /🔥 La racha: \*\*Number 🇺🇾\*\* lleva 6 duelos ganados seguidos\./.test(ci.texto)
      && ci.img === 'https://pub-a.r2.dev/number/temporada.webp', 'el cierre: el campeón con su noche, lo mejor de la noche y su tarjeta', ci && ci.texto);
    const ci2 = A.momentosChat(L, 'COPA', [], 'normal', Object.assign({}, opc, { perfT: L.pub + 1 })).find((x) => x.m === 'campeon');
    ok(!/La racha/.test(ci2.texto) && /batacazo/.test(ci2.texto), 'con perfiles de después de la llave, la racha se calla: la noche ya estaría contada');
    // 🔁 desplegar a mitad de un evento: lo dicho con las claves viejas no se repite, y lo nuevo sigue saliendo
    const viejas = { llave: { msg: '1' }, 'b:Octavos:rodri|teo:rodri': { msg: '2' }, 'v:Cuartos:rodri|verc': { msg: '3' } };
    const mg = A.migrarHechos(viejas, e2, { r: 'Cuartos', i: 0 });
    const conMig = Object.assign({}, viejas, Object.fromEntries(mg.map((m) => [m, { msg: '' }])));
    ok(mg.includes('b:Octavos:0:rodri') && mg.includes('v:Cuartos:0') && mg.includes('migrado')
      && !A.planChat(e2, conMig, 0, T, true, 'todo').length && A.migrarHechos(conMig, e2.concat({ m: 'b:Cuartos:0:x' })).length === 0
      && A.migrarHechos({ llave: { msg: '1' }, 'b:Octavos:0:rodri': { msg: '2' } }, e2).length === 0,
    'desplegado a mitad de un evento: lo dicho con las claves viejas no se repite, una sola vez, y lo nuevo sigue', mg);
    const pc = A.planChat([ci], { llave: { msg: '1' } }, 0, T, true, 'normal');
    ok(pc.length === 1 && pc[0].img === ci.img, 'la tarjeta del campeón viaja con su mensaje');
    // 🧩 DESGRACIAS EN TOKYO VOL 34 2vs2 (FFA, 22/11/2026): el «✅ pasan» que sale solo llevaba la tarjeta del PRIMERO del
    // equipo, y si ése no tenía, salía sin imagen aunque el compañero sí la tuviera
    {
      const tbE = { bna: { n: 'BNA', k: 'bna', cc: 'ar' }, eidp: { n: 'EIDP', k: 'eidp', cc: 'uy' }, santi: { n: 'Santi', k: 'santi', cc: 'ar' } };
      const busE = (n) => ({ bna: 'bna', eidp: 'eidp', santi: 'santi' })[A.claveTurno(n)] || '';
      const EQ = '# COPA\n`[ CUARTOS ]`\n⌞BNA 🇦🇷 + EIDP 🇺🇾⌝ 🆚 ⌞SANTI 🇦🇷 + EREMITA 🇦🇷⌝\n⌞A1⌝ 🆚 ⌞B1⌝\n'
        + '`[ SEMIFINALES ]`\n⌞BNA 🇦🇷 + EIDP 🇺🇾⌝ 🆚 ⌞⌝\n';
      const carta = (k) => (k === 'eidp' ? 'https://pub-a.r2.dev/eidp/temporada.webp' : '');
      const eq = A.momentosChat(llaveDe(EQ), 'COPA', [], 'full', { buscar: busE, tabla: tbE, cartaDe: carta })
        .find((x) => x.m.startsWith('b:Cuartos:0:'));
      const sinNadie = A.momentosChat(llaveDe(EQ), 'COPA', [], 'full', { buscar: busE, tabla: tbE, cartaDe: () => '' })
        .find((x) => x.m.startsWith('b:Cuartos:0:'));
      ok(eq && /pasan · Cuartos/.test(eq.texto) && eq.img === 'https://pub-a.r2.dev/eidp/temporada.webp' && sinNadie && !sinNadie.img,
        'el «pasan» de un equipo lleva la tarjeta de cualquiera de los que pasaron, no sólo la del primero', eq && JSON.stringify([eq.texto, eq.img]));
    }
  }
  ok(Object.keys(A.NIVELES_CHAT).join() === 'poco,normal,todo,datos,full' && A.ajusteValido('en_vivo_nivel', { FFA: 'full' }).FFA === 'full'
    && A.ajusteValido('en_vivo_nivel', { FFA: 'mucho' }) === undefined, 'el ajuste del Dashboard acepta los cinco, y nada más');
  // 🎛️ los ajustes de más del Dashboard (07/10/2026): apuestas, aviso de cada evento, silencio y ritmo
  {
    // 🎲 sin tope desde el 11/11/2026 (Dlx: «que no haya nivel max de apuesta»): un `tope` de una página vieja se acepta y no
    // se guarda, y ni el texto ni la configuración lo tienen
    const ap = A.ajusteValido('apuestas', { montos: [20, 50, 100], minutos: 5, tope: 300, apagadas: { DRA: true } });
    ok(ap && ap.montos.join() === '20,50,100' && ap.minutos === 5 && !('tope' in ap) && ap.apagadas.DRA === true
      && A.ajusteValido('apuestas', { montos: [100, 50], minutos: 3 }) === undefined
      && !!A.ajusteValido('apuestas', { montos: [50, 100], minutos: 3, tope: 80 })
      && !!A.ajusteValido('apuestas', { montos: [50, 100], minutos: 3 })
      && A.ajusteValido('apuestas', { montos: [50, 100], minutos: 30 }) === undefined
      && A.ajusteValido('apuestas', null) === null,
    'las apuestas: botones de menor a mayor y de 1 a 15 minutos; el tope ya no existe (uno viejo se ignora)');
    const c = A.apuestasCfg({ apuestas: ap }), c0 = A.apuestasCfg({ apuestas: { montos: [50, 100], minutos: 3, tope: 500 } });
    ok(c.cierra === 5 * 60000 && !('tope' in c) && !('tope' in c0) && A.apuestasCfg({}).montos.join() === '50,100,250,500'
      && c0.cierra === 3 * 60000 && A.botonesApuesta('x', 'Ana', 'Beto', false, c.montos)[0].components.length === 3
      && /5 minutos/.test(A.lineaApuesta('abierta', c)) && /sin tope/.test(A.lineaApuesta('abierta', c))
      && !/\b500\b|\b300\b/.test(A.lineaApuesta('abierta', c0)) && /3 minutos/.test(A.lineaApuesta('abierta', c0)),
    'sin ajuste vale lo de siempre, con ajuste los botones y los minutos lo dicen, y el renglón dice «sin tope»', A.lineaApuesta('abierta', c));
    // 🎲 prendidas a mano en cualquier nivel (13/10/2026, Dlx: «sin la necesidad de que el bot esté en full o con datos»)
    const ap2 = A.ajusteValido('apuestas', { montos: [50, 100], minutos: 3, tope: 500, apagadas: { DDF: true }, prendidas: { URBF: true } });
    const c2 = A.apuestasCfg({ apuestas: ap2 });
    ok(ap2 && ap2.prendidas.URBF === true
      && A.ajusteValido('apuestas', { montos: [50, 100], minutos: 3, tope: 500, prendidas: { URBF: 'si' } }) === undefined
      && A.hayApuestas('URBF', 'normal', c2, {}) && A.hayApuestas('URBF', 'poco', c2, null)
      && A.hayApuestas('FFA', 'normal', c2, {}) && A.hayApuestas('FFA', 'todo', c2, { apuestas: true })
      && A.hayApuestas('FFA', 'full', c2, {}) && A.hayApuestas('FFA', 'full', c0, {})
      && A.hayApuestas('DDF', 'full', c2, { apuestas: true }) && A.hayApuestas('DDF', 'normal', c2, {}),
    'las apuestas: «No hay apuestas en» gana; lo demás (prendidas viejas incluidas) ya no cambia nada');
    // 🎲 SIEMPRE, EN TODOS LOS NIVELES (11/11/2026, Dlx: «sin importar lo que los demás tengan seleccionado» y, para los
    // servidores sin cruce, «Sí, también ahí»): antes «Con datos» no la ponía nunca, ni prendida, y abajo iba sólo prendida
    ok(A.hayApuestas('FFA', 'datos', c0, {}) && A.hayApuestas('FFA', 'datos', c0, { apuestas: false }) && A.hayApuestas('URBF', 'datos', c2, null)
      && A.hayApuestas('DDF', 'datos', c2, { apuestas: true }) && A.hayApuestas('FFA', 'normal', c0, {})
      && A.hayApuestas('FFA', 'poco', c0, { apuestas: false }) && A.hayApuestas('FFA', 'todo', c0, {}) && A.hayApuestas('DDF', 'poco', c2, {}),
    'las apuestas, siempre: en todos los niveles y elija lo que elija el admin; sólo «No hay apuestas en» las saca');
    // 🏷️ los botones con el nombre del ranking (11/11/2026): un equipo que no entra entero va con el primero y cuántos más
    const lbl = (bs) => bs.flatMap((f) => f.components).map((x) => x.label);
    ok(A.etiquetaLado(['Liberia', 'Pichulamc'], 'EddyLaSombra + Pichulamc') === 'Liberia +1' && A.etiquetaLado(['Ana', 'Bea']) === 'Ana y Bea'
      && A.etiquetaLado(['Letrao'], 'letrao 🇨🇱') === 'Letrao' && A.etiquetaLado([], 'letrao 🇨🇱') === 'letrao'
      && A.etiquetaLado(['EddyLaSombraXX', 'Bea']) === 'EddyLaS… +1' && A.etiquetaLado(['EddyLaSombraXX', 'Bea']).length === 11
      && A.nombreLado(['Liberia', 'Pichulamc'], 'x') === 'Liberia y Pichulamc' && A.nombreLado([], 'letrao 🇨🇱') === 'letrao'
      && lbl(A.botonesVoto('q', 'EddyLaSombra + Pichulamc', 'letrao', [], [['Liberia', 'Pichulamc'], ['Letrao']])).join('|') === 'Liberia +1|Letrao'
      && lbl(A.botonesElegir({ id: 'q', a: 'EddyLaSombra + Pichulamc', b: 'letrao', gente: [['Liberia', 'Pichulamc'], ['Letrao']] }, 'ap')).join('|') === 'Liberia +1|Letrao'
      && lbl(A.botonesApuesta('x', 'EddyLaSombra', 'letrao', false, [50, 100], [['Liberia', 'Pichulamc'], ['Letrao']]))[0] === 'Liberia +1 · 50'
      && lbl(A.botonesVoto('q', 'Ana 🇦🇷', 'Bea')).join('|') === 'Ana|Bea'
      && A.genteDe({ gente: '[["Ana","Bea"],["Cami"]]' })[0].join() === 'Ana,Bea' && A.genteDe({ gente: 'roto' }).length === 0 && A.genteDe(null).length === 0,
    'los botones del voto y la apuesta, con el nombre del ranking; sin gente guardada (un mensaje de antes), lo de la llave');
    // 🗳️ «¿Quién gana?» (13/10/2026): el renglón, cómo cierra, y que se cambia SÓLO su renglón
    // 🃏 «Conseguí tu tarjeta» (14/10/2026, Dlx: «Botón abajo de la imagen», «Sólo con silueta»)
    const ct = 'https://pub-a.r2.dev/snow/temporada.webp', cs = 'https://pub-a.r2.dev/kochi/servidor.webp';
    const ft = A.filaTarjeta({ a: { n: 'Ortiz', carta: '' }, b: { n: 'Trot', carta: ct } });
    ok(ft.length === 1 && ft[0].components.length === 1 && ft[0].components[0].style === 5
      && ft[0].components[0].url === 'https://underlegends.pages.dev/freestyle-rap/tarjetas' && /tarjeta/.test(ft[0].components[0].label)
      && A.filaTarjeta({ a: { carta: ct }, b: { carta: cs } }).length === 0
      && A.filaTarjeta({ a: { carta: '' }, b: { carta: '' } }).length === 1
      && A.filaTarjeta(null).length === 0 && A.filaTarjeta({ a: { carta: '' } }).length === 0,
    '«Consigue tu tarjeta»: sale si alguno del vs va con la silueta; con sólo la Servidor (una tarjeta) no; sin vs, nada');
    // 📊🌙 EL REMAKE DEL VS (02/11/2026): «Ver estadísticas» al lado de «Consigue tu tarjeta», lo de esta noche, la ficha
    const fv = A.filasVs({ a: { carta: '' }, b: { carta: ct }, fid: 'abcdef012345' });
    ok(fv.length === 1 && fv[0].components[0].custom_id === 'vx:abcdef012345' && fv[0].components[1].url === A.HUB_TARJETAS
      && A.filasVs({ a: { carta: ct }, b: { carta: ct }, fid: 'abcdef012345' })[0].components.length === 1
      && A.filasVs({ a: { carta: ct }, b: { carta: ct } }).length === 0
      && A.filasVs({ a: {}, b: {}, fid: 'no-vale' })[0].components[0].url === A.HUB_TARJETAS,
    '«Estadísticas» y «Consigue tu tarjeta», en UNA fila (18/11/2026); sin ficha (o con un id que no vale), lo de antes');
    const fv3 = A.filasVs({ a: { n: 'Valen', k: 'valen', carta: '' }, b: { n: 'Oasis', k: 'oasis', carta: ct }, fid: 'abcdef012345' });
    ok(fv3.length === 1 && fv3[0].components.map((c) => c.label).join('|') === 'Estadísticas|Perfiles|Consigue tu tarjeta',
      'los tres botones del vs (Estadísticas, Perfiles y Consigue tu tarjeta) van en una sola fila, no uno debajo del otro');
    // 🔁 LA LLAVE REPUBLICADA (18/11/2026, NEW GENESIS de FFA): el mismo cuadro con otro título es la misma llave
    const cuerpoNG = '\n\n**[•OCTAVOS DE FINAL•]**\n\n▪️   [YOR] 🆚 [NC] 🆚 [ONZAS] vs [COLESITO]\n▪️   [THANIEL] 🆚 [GEOKA] 🆚 [AKUSERU] 🆚 [SINTEXT]\n'
      + '▪️   [OKAM] 🆚 [PARK JI SUNG]\n▪️   [RIZAS] 🆚 [RODRI LP] 🆚 [LRS] 🆚 [TENOR]\n▪️   [JULDA] 🆚 [TOMMYHILFIGER] 🆚 [DEKO] 🆚 [SNOW] 🆚 [ROMEO]\n';
    const otraNoche = '**__ COPA SOOLAR 9 __**\n\n**[•OCTAVOS•]**\n▪️ [VALEN] 🆚 [GUTY]\n▪️ [OASIS] 🆚 [BADTERNE]\n▪️ [LIBERIA] 🆚 [DREXX]\n▪️ [NC] 🆚 [MOLUSCO]\n';
    ok(A.mismaLlave('**__ DESGRACIAS EN TOKYO VOL 21 1v1 __**' + cuerpoNG, '**__ ↱  |🔌 NEW GENESIS 🔌|  ↲__**' + cuerpoNG)
      && !A.mismaLlave(otraNoche, '**__ ↱  |🔌 NEW GENESIS 🔌|  ↲__**' + cuerpoNG)
      && !A.mismaLlave('**__ VOL 2 __**\n[NC] 🆚 [YOR]', '**__ VOL 3 __**\n[NC] 🆚 [YOR]'),
    'la llave borrada y publicada otra vez con otro título es la MISMA (la gente coincide); otra noche con un par en común, no; con muy poca gente no se adivina');
    const genteN = (l) => A.genteChat(l, null, null);
    const rondasN = [{ r: 'Octavos', b: [[['Oasis, Badterne', 'Molusco, LRS'], 'Oasis, Badterne'], [['Liberia', 'Drexx'], 'Liberia']] },
      { r: 'Cuartos', b: [[['Oasis', 'Liberia'], '']] }];
    const nn = A.nocheVs(rondasN, 'Cuartos', genteN);
    ok(nn({ n: 'Oasis', k: '' }) === 'Esta noche pasó con Badterne' && nn({ n: 'Liberia', k: '' }) === 'Esta noche le ganó a Drexx'
      && A.nocheVs(rondasN, 'Octavos', genteN)({ n: 'Oasis', k: '' }) === '' && nn(null) === '',
    'esta noche: «pasó con…» si pasó en dupla, «le ganó a…» en un mano a mano, y nada en la primera ronda');
    ok(A.probVs({ sc: 75.3 }, { sc: 71.4 })[0] === 57 && A.probVs({ ovr: 92 }, { ovr: 82 }).join() === '64,36,OVR'
      && A.probVs({ ovr: 92 }, {}) === null && A.probVs({ sc: 99 }, { sc: 1 })[0] === 97,
    'el pronóstico de la ficha es la misma cuenta que la barra de la imagen (`prob_vs()` de bot/kit.py)');
    const fx = { ev: 'COPA X', ronda: 'Cuartos', a: { n: 'Oasis', fl: '🇨🇱' }, b: { n: 'Liberia', fl: '🇦🇷' }, pron: [57, 43, 'Score'],
      h2h: [['07/10', 'DESGRACIAS', 'b'], ['15/10', 'LA REDENCIÓN', 'a'], ['25/10', 'AGUANTE', 'a']],
      forma: [{ g: 8, t: 10, s: 'PGGGPGGGGG', perdio: ['PRAISERIZA', 'Abyssus'] }, { g: 0, t: 0, s: '', perdio: [] }],
      temp: [[32, 38], null], comunes: { n: 7, tot: [7, 1, 4, 4], filas: [['PRAISERIZA', 1, 1, 0, 2]] }, noche: ['pasó con Badterne', ''] };
    const plano = (c) => (Array.isArray(c) ? c.map(plano).join('\n') : c && c.content ? c.content : c && c.components ? plano(c.components) : '');
    const fx2 = Object.assign({}, fx, { sv: 'FRZ', puesto: [[12, 175], [44, 175]], dims: ['Eficiencia', 'Consistencia', 'Dominancia', 'Racha', 'Diversidad'],
      comp: [{ sc: 56.1, rg: 'A', dm: [48, 54, 15, 46, 41] }, { sc: 33.2, rg: '', dm: null }],
      vienen: [{ ult: ['Campeón', 'Cuartos', 'Ronda de 32'], lejos: 45, t: 20, aca: 6, mejor: 'Campeón' }, null],
      rivales: [{ cuesta: ['Vandu', 0, 3], gana: ['MCO', 3, 0] }, { cuesta: null, gana: null }] });
    const cf = A.fichaComponentes(fx2, true);
    const tx = plano(cf);
    // 📱 el resumen: mucho más corto, con lo importante, y sin el detalle
    const res = plano(A.fichaComponentes(fx2));
    const ren = (t) => t.split('\n').filter((x) => x.trim()).length;
    ok(ren(res) <= 22 && ren(res) * 2 < ren(tx) && /Oasis 57 %/.test(res) && /⭐ Favorito: Oasis/.test(res) && /\*\*Oasis 2\*\* – 1 Liberia/.test(res) && /Últimos 5 duelos/.test(res)
      && /\*\*Oasis\*\*/.test(res) && /56\.1\*\* · Score · 33\.2/.test(res) && /84 % · Duelos ganados · -/.test(res) && /Oasis pasó con Badterne/.test(res)
      && !/ganó Liberia|Le cuesta|Competitivo|mismos rivales|Cómo vienen|Puesto en duelos/.test(res),
    'el resumen de la ficha: mucho más corto y sin el detalle, que queda en «Ver todo»', res);
    ok(cf[0].type === 17 && Number.isInteger(cf[0].accent_color) && cf[0].components[0].type === 9
      && cf[0].components[0].accessory.media.url === 'https://underlegends.pages.dev/logos/frz.webp'
      && /\*\*Oasis 57 %\*\* · Liberia 43 %/.test(tx) && /\*\*Oasis 2\*\* – 1 Liberia/.test(tx) && /ganó Liberia/.test(tx)
      && /8 de 10/.test(tx) && /Perdió con PRAISERIZA y Abyssus/.test(tx) && /Le cuesta Vandu \(0–3\)/.test(tx) && /Le gana a MCO \(3–0\)/.test(tx)
      && /Liberia\*\*\n-# Sin duelos leídos/.test(tx) && /32 de 38 \(84 %\) · Duelos · -/.test(tx) && /\*\*#12\*\* · Puesto en duelos · #44/.test(tx)
      && /\*\*Oasis:\*\* Campeón · Cuartos · Ronda de 32\n-# En FRZ: 6 eventos, lo mejor Campeón/.test(tx) && /\*\*45 %\*\* · Llega a semifinal/.test(tx) === false
      && /45 % · Llega a semifinal o más · -/.test(tx) && /\*\*Oasis 7–1\*\* · Liberia 4–4/.test(tx) && /Oasis pasó con Badterne/.test(tx)
      && !/OVR/.test(tx) && tx.length <= 3500 && A.fichaComponentes(null) === null
      && /primera vez que se cruzan/.test(plano(A.fichaComponentes(Object.assign({}, fx2, { h2h: [] })))),
    'la ficha: su caja con el logo, pronóstico, cara a cara, forma, a quién le cuesta, cómo vienen, la comparación con el mejor en negrita, rivales y la noche; nada de la carta', tx);
    ok(/🎖️ Competitivo/.test(tx) && /\*\*56\.1\*\* · Score · 33\.2/.test(tx) && /A · Rango · Sin letra/.test(tx) && /48 · Eficiencia · -/.test(tx),
      'lo competitivo: el Score con el mejor en negrita, la letra, y las dimensiones sólo con la Competitiva abierta', tx);
    // una ficha vieja, guardada antes de esto, sale igual; y sin servidor no hay logo
    const vieja = A.fichaComponentes(fx);
    ok(vieja[0].components[0].type === 10 && /Oasis 57/.test(plano(vieja)), 'una ficha guardada antes del cambio sale igual, sin el logo', plano(vieja).slice(0, 200));
    ok(A.favoritoVs(57, 43).t === 'Favorito' && A.favoritoVs(55, 45) === null && A.favoritoVs(20, 80).t === 'Gran favorito' && A.favoritoVs(20, 80).lado === 1
      && /⭐ Favorito: Oasis/.test(tx), 'el favorito de la ficha es la misma regla que el de la imagen');
    ok(A.vieneVs({ k: 'x' }, { perf: { x: { ev: [[3, 'Campeón', 1], [9, 'R32', 1], [7, 'Cuartos', 1], [5, 'Semifinal', 1]] } }, evs: { 3: ['a', 'FRZ'], 7: ['b', 'FRZ'], 9: ['c', 'FFA'] } }, 'FRZ').mejor === 'Campeón'
      && A.vieneVs({ k: 'x' }, { perf: { x: { ev: [[3, 'Campeón', 1], [9, 'R32', 1], [7, 'Cuartos', 1], [5, 'Semifinal', 1]] } }, evs: { 3: ['a', 'FRZ'], 7: ['b', 'FRZ'], 9: ['c', 'FFA'] } }, 'FRZ').lejos === 50
      && A.vieneVs({ k: 'x' }, { perf: { x: { ev: [[3, 'Campeón', 1], [9, 'R32', 1]] } }, evs: {} }, 'FRZ').ult[0] === 'Ronda de 32'
      && A.vieneVs({ k: 'y' }, { perf: {} }, 'FRZ') === null, 'cómo viene: lo último primero, cuánto llega lejos y lo mejor en ese servidor');
    const bv = A.botonesVoto('q1', 'Snow 🇨🇴', 'Makmah');
    ok(bv[0].components.map((x) => x.custom_id).join() === 'qg:q1:A,qg:q1:B' && bv[0].components[0].label.replace(/⠀/g, '') === 'Snow'
      && /Vota abajo/.test(A.lineaVoto('A', 'B', 0, 0)) && /\*\*A\*\* 75 % · \*\*B\*\* 25 % \(4 votos\)/.test(A.lineaVoto('A', 'B', 3, 1))
      && /iba con \*\*A\*\* \(75 %, 4 votos\): acertó/.test(A.lineaVoto('A', 'B', 3, 1, 'A'))
      && /se equivocó/.test(A.lineaVoto('A', 'B', 3, 1, 'B')) && /dividido/.test(A.lineaVoto('A', 'B', 2, 2, 'A'))
      && /Nadie votó/.test(A.lineaVoto('A', 'B', 0, 0, 'x'))
      && A.conLineaVoto('⚔️ x\n🗳️ viejo\n✅ Pasa A', '🗳️ nuevo') === '⚔️ x\n🗳️ nuevo\n✅ Pasa A'
      && A.conLineaVoto('⚔️ x', '🗳️ nuevo') === '⚔️ x\n🗳️ nuevo',
    '«¿Quién gana?»: los dos botones, cómo va, si el público acertó, y se cambia sólo su renglón');
    ok(A.ajusteValido('aviso_evento', { sv: { DRA: 'chat', FFA: 'no' }, resto: 'DRA' }).sv.FFA === 'no'
      && A.ajusteValido('aviso_evento', { sv: { DRA: 'siempre' } }) === undefined,
    'el aviso de cada evento: por servidor «chat» o «no», y a dónde va el que no tiene');
    const sil = A.ajusteValido('silencio', { desde: '23:00', hasta: '08:00' });
    // 03:00 UTC del 8/10 son las 23:00 del este (EDT); 12:30 UTC son las 08:30
    ok(sil && A.enSilencio({ silencio: sil }, Date.UTC(2026, 9, 8, 3, 0))
      && A.enSilencio({ silencio: sil }, Date.UTC(2026, 9, 8, 10, 0))
      && !A.enSilencio({ silencio: sil }, Date.UTC(2026, 9, 8, 12, 30))
      && !A.enSilencio({}, Date.UTC(2026, 9, 8, 3, 0))
      && A.ajusteValido('silencio', { desde: '25:00', hasta: '08:00' }) === undefined,
    'el horario de silencio, en hora del este y cruzando la medianoche');
    const r = A.ajusteValido('ritmo', { normal: 5, batalla: 3 });
    const ms = [{ m: 'llave', texto: 'Arrancó' }];
    ok(r && A.ritmoCfg({ ritmo: r }).normal === 5 * 60000 && A.ritmoCfg({}).batalla === A.CHAT_ENTRE_TODO
      && A.planChat(ms, {}, 0, 6 * 60000, true, 'normal', 5 * 60000).length === 1
      && A.planChat(ms, {}, 2 * 60000, 6 * 60000, true, 'normal', 5 * 60000).length === 0
      && A.ajusteValido('ritmo', { normal: 1, batalla: 3 }) === undefined,
    'el ritmo del bot en vivo: cada cuánto puede hablar en un canal');
  }
  ok(JSON.stringify(A.favoritosDe(llaveDe(CUARTOS), [{ n: 'Ana', ovr: 80 }, { n: 'Dora', ovr: 90 },
    { n: 'Cami', ovr: 70 }, { n: 'cami', ovr: 75 }])) === '[["Dora",90],["Ana",80]]',
  'los favoritos: los de más OVR de la llave; un nombre de dos personas no cuenta');
  // 🪪 con `buscar` (17/11/2026): quien la llave escribe con un alias sale con su nombre de la Liga
  {
    const LL = { rondas: [{ b: [[['velatzzzz 🇨🇱', 'Ana'], '']] }] };
    const tb = [{ n: 'Velatz 🇨🇱', k: 'velatz', ovr: 95 }, { n: 'Ana', k: 'ana', ovr: 80 }];
    const bus = (n) => ({ velatzzzz: 'velatz', ana: 'ana' }[n.toLowerCase()] || '');
    ok(JSON.stringify(A.favoritosDe(LL, tb, bus)) === '[["Velatz",95],["Ana",80]]' && JSON.stringify(A.favoritosDe(LL, tb)) === '[["Ana",80]]',
      'los favoritos, con el nombre de la Liga aunque la llave escriba otro (y sin `buscar`, como antes)');
    const cu = A.cuerpoTurno({ nombre: 'COPA', id: 'x' }, { lados: ['velatzzzz 🇨🇱', 'Ana + bea'], r: 'Final' }, 'ahora', 1,
      (p) => ({ velatzzzz: 'Velatz', bea: 'Bea' }[A.claveTurno(p)] || ''));
    ok(cu.b.startsWith('Velatz vs Ana + Bea (Final)'), '«te toca»: cada nombre como lo conoce la Liga', cu.b);
  }
  ok(A.chatGeneralDe([{ id: '1', type: 0, name: '💬┇charla' }, { id: '2', type: 0, name: 'chat-general' },
    { id: '3', type: 2, name: 'general' }, { id: '4', type: 0, name: 'general-staff' }]) === '2',
  'el chat general: «general» de texto, nunca el del staff ni el de voz');
  ok(A.chatGeneralDe([{ id: '1', type: 0, name: '「💬」𝐃𝐮𝐝𝐚𝐬' }, { id: '2', type: 0, name: '「💬」𝖢𝖾𝗇𝗍𝗋𝖺𝗅-𝖥𝖵𝖲' },
    { id: '3', type: 0, name: '「🤖」𝐉𝐮𝐞𝐜𝐞𝐬-𝐂𝐡𝐚𝐭', parent_id: 'adm' }], new Set(['adm'])) === '2'
    && A.chatGeneralDe([{ id: '1', type: 0, name: '「🌏」𝐂𝐄𝐍𝐓𝐑𝐀𝐋-𝐅𝐅𝐒' }, { id: '2', type: 0, name: 'chat-general' }]) === '2',
  'el chat de FVS y de FFS: «Central-FVS» (con letras decoradas) es su chat, y un «chat-general» le gana');
  const dra = [{ id: '1', type: 4, name: '🐣 ╣ EQUIPO NUEVOS ════════' }, { id: '2', type: 0, name: '╏💬╏chat-nuevos', parent_id: '1' },
    { id: '3', type: 0, name: '╏💬╏chat-representantes' }, { id: '4', type: 0, name: '💬˚┊conversacion' }];
  ok(A.chatGeneralDe(dra) === '4' && A.chatGeneralDe(dra.slice(0, 2)) === '', 'el chat de DRA es «conversacion», y el de un equipo no es el general');
  const mc = A.mensajeRedCancelado({ t: 'VOL 21 2v2', sv: 'FFA', svn: 'Freestyle For All', ini: 1790000000000,
    url: 'https://discord.com/channels/1/2/3' }, 'borrado');
  ok(/^❌ CANCELADO/.test(mc.embeds[0].title) && mc.allowed_mentions.parse.length === 0 &&
    !mc.components[0].components.some((x) => x.label === 'Ir al anuncio'),
  'la copia cancelada: dice CANCELADO, no menciona a nadie y no lleva al anuncio borrado');
}

// ── 0b · los avisos de cada uno ───────────────────────────────────────
{
  console.log('0b · los avisos de cada uno');
  const hoy = new Date().toISOString();
  const cola = A.colaPersonal(JSON.stringify([
    { id: 'a1', quien: '554330098812059679', titulo: 'Desbloqueaste tu tarjeta', cuerpo: 'x',
      url: 'https://underlegends.pages.dev/#/r/konan', t: hoy },
    { id: 'a2', quien: 'no-es-un-id', titulo: 'x', t: hoy },
    { id: 'a3', quien: '554330098812059679', t: hoy },
  ]));
  ok(cola.length === 1 && cola[0].id === 'a1', 'la cola deja pasar sólo lo que se puede mandar');
  // 🔴 LA COLA YA NO SE BORRA AL LEERLA: lo de más de una semana no sale
  const vieja = new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString();
  ok(A.colaPersonal(JSON.stringify([{ id: 'v', quien: '554330098812059679', titulo: 'x', t: vieja },
    { id: 's', quien: '554330098812059679', titulo: 'x' }])).length === 0,
    'lo de más de una semana, o sin fecha, no sale');
  ok(A.colaPersonal('esto no es json').length === 0 && A.colaPersonal(null).length === 0,
    'y una cola rota o vacía no rompe nada');
  const c = JSON.parse(A.cuerpoPersonal(cola[0]));
  ok(c.tipo === 'personal' && c.t === 'Desbloqueaste tu tarjeta' && c.url.endsWith('#/r/konan'),
    'el cuerpo lleva el título y el link al perfil');
  ok(JSON.parse(A.cuerpoPersonal({ id: 'z', titulo: 't', url: 'https://otro.sitio/x' })).url === '/',
    'un link que no es de la página no viaja');

  // vincular: el ID sale de Discord, nunca de la página
  const antes = globalThis.fetch;
  const llamadas = [];
  const env = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, o) => {
    llamadas.push([u, o && o.body]); return new Response('{"ok":true}'); } }) } };
  const pedir = (cuerpo) => A.rutaAvisos(new Request('https://x/avisos/vincular',
    { method: 'POST', body: JSON.stringify(cuerpo) }), env, '/avisos/vincular');
  let r = await pedir({ endpoint: 'https://push/1', token: 'x' });
  ok(r.status === 400 && !llamadas.length, 'un permiso con forma rara se rechaza sin molestar al objeto');
  globalThis.fetch = async () => new Response('{}', { status: 401 });
  r = await pedir({ endpoint: 'https://push/1', token: 'permisoFalso1234567890' });
  ok(r.status === 401 && !llamadas.length, 'uno que Discord no reconoce, también');
  // Discord contesta `/oauth2/@me` con de qué app es el permiso y quién es (revisión del 03/10/2026)
  const como = (app) => async () => new Response(JSON.stringify({ application: { id: app }, user: { id: '554330098812059679' } }), { status: 200 });
  globalThis.fetch = como('999999999999999999');
  r = await pedir({ endpoint: 'https://push/1', token: 'permisoAjeno1234567890' });
  ok(r.status === 401 && !llamadas.length, 'un permiso bueno de OTRA app no vincula (serían los avisos de otra persona)');
  globalThis.fetch = como(A.APP_ID);
  r = await pedir({ endpoint: 'https://push/1', token: 'permisoBueno1234567890', quien: '1' });
  const cuerpo = JSON.parse(llamadas[0] ? llamadas[0][1] : '{}');
  ok(r.status === 200 && cuerpo.quien === '554330098812059679' && cuerpo.endpoint === 'https://push/1',
    'uno bueno vincula con el ID que dice Discord (el que manda la página no cuenta)');
  globalThis.fetch = antes;
}

// ── 1 · el ejemplo del RFC 8291 ─────────────────────────────────────
{
  const as_pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
  const as_priv = 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw';
  const ua_pub = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';
  const auth = 'BTBZMqHH6r4Tts7J_aSIgg';
  const sal = 'DGv6ra1nlYgDCS1FRnbzlw';
  const esperado = 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml' +
    'mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT' +
    'pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN';
  const pub = A.b64u.dec(as_pub);
  const jwk = { kty: 'EC', crv: 'P-256', d: as_priv,
    x: A.b64u.enc(pub.slice(1, 33)), y: A.b64u.enc(pub.slice(33, 65)) };
  const par = {
    privateKey: await crypto.subtle.importKey('jwk', jwk,
      { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']),
    publicKey: await crypto.subtle.importKey('raw', pub,
      { name: 'ECDH', namedCurve: 'P-256' }, true, []),
  };
  const out = await A.cifrar('When I grow up, I want to be a watermelon', ua_pub, auth,
    { par, sal: A.b64u.dec(sal) });
  console.log('1 · cifrado (RFC 8291, apéndice A)');
  ok(A.b64u.enc(out) === esperado, `el cuerpo es el del RFC byte a byte (${out.length} bytes)`);
}

// ── 2 · el lector, contra lo que da Python ──────────────────────────
{
  console.log('2 · el lector de anuncios contra Python (bot/avisos_casos.json)');
  const { casos } = JSON.parse(readFileSync(join(aqui, 'avisos_casos.json'), 'utf8'));
  let mal = 0;
  for (const c of casos) {
    const a = A.parsearAnuncio({ content: c.content });
    // (con la fecha que le pasa el vigía: `fechaConNombre()`, igual que `cuando.momento()`)
    const ms = a ? A.momentoMs(a.horario, c.timestamp, A.fechaConNombre(a.fecha, a.nombre)) : null;
    const js = {
      es: !!a,
      nombre: a ? a.nombre : '',
      horario: a ? a.horario : '',
      ini: ms == null ? null : new Date(ms).toISOString().slice(0, 19),
    };
    const e = c.espera;
    if (js.es !== e.es || js.nombre !== e.nombre || js.horario !== e.horario || js.ini !== e.ini) {
      mal++;
      console.log(`     ❌ ${c.sv} ${c.id}\n        Python ${JSON.stringify(e)}\n        JS     ${JSON.stringify(js)}`);
    }
  }
  const anuncios = casos.filter((c) => c.espera.es).length;
  ok(mal === 0, `los ${casos.length} casos dan lo mismo que en Python (${anuncios} anuncios)`);
  ok(casos.length >= 30, 'hay casos de verdad para comparar');
  // URBF, 14/11/2026: `<t:…:s>` no es de los siete estilos de siempre; es el `_MARCA` de cuando.py
  ok(A.momentoMs('<t:1790109000:s>', '2026-09-22T00:00:00', null) === 1790109000000, 'la marca <t:…:s> también es la hora');
  // DISCORD STYLE 20 (DDS, 08/11/2026): la hora de verdad contra el título sin hora, y la fecha con el mes escrito
  const dds = A.camposLineas('📅 **FECHA:** Domingo 29 de noviembre.\n🕖 **HORA:** 7:00 PM 🇵🇪 Perú.\n\n🌎 **HORARIOS INTERNACIONALES**');
  ok(/7:00/.test(dds.horario || '') && A.horaBandera(dds.horario, '2026-11-08T05:10:49', dds.fecha) === Date.parse('2026-11-30T00:00:00Z')
    && A.horaBandera('21:00 🇦🇷', '2026-12-20T15:00:00', '2 de enero') === Date.parse('2027-01-03T00:00:00Z')
    && A.horaBandera('- 5pm🇲🇽', '2026-12-12T20:17:38', '- Mañana') === Date.parse('2026-12-13T23:00:00Z')
    && A.horaBandera('21:00 🇦🇷', '2026-12-31T20:00:00', 'MAÑANA 🔥') === Date.parse('2027-01-02T00:00:00Z')
    && A.horaBandera('21:00 🇦🇷', '2026-12-31T04:30:00', 'mañana') === null && A.horaBandera('21:00 🇦🇷', '2026-12-31T20:00:00', 'Mañana ya') === null,
  '«HORA: 7:00 PM 🇵🇪» le gana a «HORARIOS INTERNACIONALES», y «Domingo 29 de noviembre» es ese día (y «2 de enero», el año que viene)',
  JSON.stringify(dds));
  // 📅 el punto 38 de la auditoría (19/11/2026): la fecha con números, el número suelto y «AHORA». Los bordes de la
  // ventana no vienen en ningún mensaje real, así que van acá con lo que da `cuando.hora_bandera()` (su self-check)
  const bordes = [
    ['🇵🇪 Perú: 7:00 PM', '2026-10-12T23:14:20', '06/11', '2026-11-07T00:00:00'],   // Duo Style Vol.5 (DDS)
    ['21:00🇪🇸', '2026-08-27T14:05:09', '30/8/2026', '2026-08-30T19:00:00'],
    ['(16:30🇪🇸 )', '2026-08-14T15:21:54', '(15/8/2026)', '2026-08-15T14:30:00'],
    ['22:30 🇨🇱', '2026-09-26T00:57:15', '04/10', '2026-10-05T01:30:00'],
    ['22:30 🇨🇱', '2026-09-26T00:57:15', '25/09/26', '2026-09-26T01:30:00'],
    ['23:30 🇨🇱', '2026-09-26T04:00:00', '25/09/26', '2026-09-26T02:30:00'],
    ['22:30 🇨🇱', '2026-09-26T00:57:15', '7', '2026-09-26T01:30:00'],               // GENESIS BATTLES «Fecha 7» (SR)
    ['23 HS 🇦🇷', '2026-08-25T01:30:52', '2', '2026-08-25T02:00:00'],
    ['21:00 🇲🇽', '2026-11-19T19:46:46', '17/11/2026', null],
    ['21:00 🇦🇷', '2026-10-05T06:09:00', '1/1', null],
    ['21:00 🇦🇷', '2026-10-05T06:09:00', '19/11', '2026-11-20T00:00:00'],
    ['21:00 🇦🇷', '2026-10-05T06:09:00', '20/11', null],
    ['21:00 🇦🇷', '2026-10-05T06:09:00', '28/37 D', null],
    ['21:00 🇦🇷', '2026-10-05T06:09:00', '3 2V2', null],
    ['21:00 🇦🇷', '2026-10-05T06:09:00', '31/02', null],
    ['6:40 🇵🇪 Perú', '2026-11-01T23:20:51', 'AHORA (si completamos)', '2026-11-01T23:20:51'],   // DISCORD STYLE 19
    ['22:30 🇨🇱', '2026-09-26T22:10:00', 'en 20 minutos', '2026-09-26T22:30:00'],
    // 🔴 la FECHA que cuenta desde la publicación tiene que EMPEZAR así (revisión del 20/11/2026): éstas, sin hora
    ['21:00 🇦🇷', '2026-11-20T15:00:00', 'EN 2 SEMANAS', null],
    ['21:00 🇦🇷', '2026-11-20T15:00:00', 'en 3 dias', null],
    ['21:00 🇦🇷', '2026-11-20T15:00:00', 'Arrancamos mañana', null],
    ['21:00 🇦🇷', '2026-11-20T15:00:00', 'ya se anunciará', null],
    ['21:00 🇦🇷', '2026-11-20T15:00:00', 'Mañana ya', null],
    ['21:00 🇦🇷', '2026-11-20T15:00:00', 'EN VIVO por twitch', null],
    ['21:00 🇦🇷', '2026-11-20T15:00:00', 'YAAA', '2026-11-20T15:00:00'],
    ['21:00 🇦🇷', '2026-11-20T15:00:00', 'en media hora', '2026-11-20T15:30:00'],
  ];
  const malB = bordes.filter(([h, p, f, e]) => {
    const ms = A.horaBandera(h, p, f);
    return (ms == null ? null : new Date(ms).toISOString().slice(0, 19)) !== e;
  });
  ok(!malB.length, 'la fecha con números entre −1 y +45 días, y «7» es la edición: lo mismo que Python', JSON.stringify(malB));
  ok(new Date(A.momentoMs('6:40 🇵🇪 Perú', '2026-11-01T23:20:51', 'AHORA (si completamos)')).toISOString().slice(0, 19)
    === '2026-11-01T23:20:51' && A.momentoMs('CUANDO TODO ESTÉ LISTO', '2026-10-26T22:09:18', 'HOY') == null
    && A.momentoMs('', '2026-11-16T00:26:14', 'hoy y ahora') == null
    && A.momentoMs('', '2026-11-10T21:01:25', 'en 20 minutos') == null
    && new Date(A.momentoMs('22:00 HS ARG (45 minutos dps d', '2026-10-29T00:15:00', 'HOY YAYAYA')).toISOString().slice(0, 19)
    === '2026-10-29T01:00:00',
  '«FECHA: AHORA» (DISCORD STYLE 19, DDS) es la hora de publicación; «HOY» sigue sin hora; sin hora que leer, la fecha relativa no da una; y «HOY YAYAYA» con «22:00 HS ARG» sigue siendo hoy');
  // 🔴 el número suelto no tapa el día del nombre (revisión del 20/11/2026): lo mismo que `cuando.fecha_con_nombre()`
  const sab = A.momentoMs('22:30 🇨🇱', '2026-09-24T22:00:00', A.fechaConNombre('7', 'GENESIS SABADO'));
  const gen = A.momentoMs('22:30 🇨🇱', '2026-09-26T00:57:15', A.fechaConNombre('7', 'GENESIS BATTLES'));
  ok(sab != null && new Date(sab).toISOString().slice(0, 19) === '2026-09-27T01:30:00'
    && gen != null && new Date(gen).toISOString().slice(0, 19) === '2026-09-26T01:30:00'
    && A.fechaConNombre('7', 'COPA') === '7' && A.fechaConNombre('', 'LA DEL LUNES') === 'LUNES',
  '«Fecha 7» con «SÁBADO» en el nombre es el sábado; sin día en el nombre, la edición: lo mismo que Python',
  JSON.stringify([sab, gen]));
  // 🔑 la tarjeta del Centro de Competencias de DRA: sin texto, en un embed
  // (el contrato guarda sólo texto; ver el self-check de bot/anuncios.py)
  const inscr = '¡Inscríbete presionando el botón de abajo!';
  const t = A.parsearAnuncio({ content: '', embeds: [{ title: '🏆 LA NOCHE DEL FREE', description: inscr }] });
  ok(!!t && t.nombre === 'LA NOCHE DEL FREE', 'la tarjeta del Centro de Competencias de DRA');
  ok(!A.parsearAnuncio({ content: '', embeds: [{ title: '🏆 prueba', description: inscr }] }),
    'y la de una prueba del sistema, no');
}

// ── 3 · VAPID y la alta ─────────────────────────────────────────────
{
  console.log('3 · VAPID y la alta');
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true,
    ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const env = { VAPID_PUBLICA: A.b64u.enc(pub), VAPID_PRIVADA: jwk.d };
  const jwt = await A.jwtVapid('https://fcm.googleapis.com', env, Date.UTC(2026, 8, 24));
  const [c, b, f] = jwt.split('.');
  const bien = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, par.publicKey,
    A.b64u.dec(f), new TextEncoder().encode(c + '.' + b));
  ok(bien, 'la firma del JWT verifica con la clave pública');
  const claims = JSON.parse(new TextDecoder().decode(A.b64u.dec(b)));
  ok(claims.aud === 'https://fcm.googleapis.com' && claims.sub.startsWith('https://'),
    'aud es el servicio y sub es https (Apple no acepta otra cosa)');
  ok(claims.exp - Date.UTC(2026, 8, 24) / 1000 <= 24 * 3600, 'vence antes de 24 h (RFC 8292)');

  const p256dh = A.b64u.enc(pub);
  const auth = A.b64u.enc(new Uint8Array(16).fill(7));
  const sub = (endpoint, k) => ({ endpoint, keys: k || { p256dh, auth } });
  ok(A.suscripcionValida(sub('https://fcm.googleapis.com/fcm/send/abc')) === '', 'acepta FCM');
  ok(A.suscripcionValida(sub('https://updates.push.services.mozilla.com/wpush/v2/x')) === '', 'acepta Mozilla');
  ok(A.suscripcionValida(sub('https://web.push.apple.com/QGx')) === '', 'acepta Apple');
  ok(A.suscripcionValida(sub('https://wns2-par02p.notify.windows.com/w/?token=x')) === '', 'acepta Windows');
  ok(A.suscripcionValida(sub('https://evil.example.com/push')) !== '', 'rechaza un host que no es de push');
  ok(A.suscripcionValida(sub('http://fcm.googleapis.com/x')) !== '', 'rechaza sin https');
  ok(A.suscripcionValida(sub('https://fcm.googleapis.com/x', { p256dh: 'AAAA', auth })) !== '',
    'rechaza una clave que no es un punto P-256');
}

// ── 3b · qué escucha el vigía y qué publica en eventos-hoy ──────────
{
  console.log('3b · el vigía y eventos-hoy');
  const si = ['〢🔥〉eventos-hoy', '✦🏆︱eventos', '［🏆］eventos', '〢🥇〉competenciasᵀᴵᴱᴿ¹',
    '👾˚┊ffa-competencias', '〢🗓️〉proximos-eventos'];
  const no = ['✦📢︱anuncios', '•「🌐」novedades', '✦⚡︱novedades', '［📢］anuncios'];
  ok(si.every((n) => A.PATRON_VIGIA.test(n)), 'escucha los de eventos y competencias');
  ok(no.every((n) => !A.PATRON_VIGIA.test(n)), 'y no los de anuncios ni novedades (Dlx, 25/09)');
  // 🏛️ la ACADEMIA (04/10/2026): su canal de eventos se llama «torneos», y «organizar-eventos» es del staff
  ok(A.PATRON_VIGIA.test('🥇┇torneos') && !A.PATRON_VIGIA.test('📢┇anuncios・') && A.STAFF.test('organizar-eventos'),
     'el «torneos» de la ACADEMIA sí; su «anuncios» no, y «organizar-eventos» es del staff');
  const m = A.mensajeRed({ t: 'ELRAP FECHA 7', sv: 'FFA', svn: 'Freestyle For All',
    ini: Date.UTC(2026, 8, 25, 1, 0), mod: '1vs1', cup: '16', pre: '',
    url: 'https://discord.com/channels/1/2/3' });
  const e = m.embeds[0];
  ok(!m.content, 'sin texto: el lector de anuncios no lo puede tomar por un anuncio');
  ok(Array.isArray(m.allowed_mentions.parse) && !m.allowed_mentions.parse.length,
    'no le hace ping a nadie');
  ok(e.description.includes('<t:1790298000:R>'), 'la hora va como marca de Discord (cada uno en su zona)');
  ok(m.components[0].components.every((b) => b.style === 5 && b.url),
    'los dos botones son links: al anuncio y a la campana');
  // «Inscribite ya» (Dlx, 03/10/2026: «1. a»): la invitación al canal donde se anota ESE evento
  const meta = { inscribir: { URBF: [['111', 'torneos', 'AAA'], ['222', 'cabrana', 'BBB']], DRA: [['500', 'comp', 'CCC']] },
    invita: { SR: 'https://discord.gg/SRSR' } };
  const canales = { lista: [{ id: '300', p: 'cabrana', sv: 'URBF' }, { id: '301', p: 'otra', sv: 'URBF' }, { id: '500', p: 'comp', sv: 'DRA' }] };
  const url = (sv, cid) => ({ sv, url: 'https://discord.com/channels/9/' + cid + '/7' });
  ok(A.invitacionPara(url('URBF', '300'), canales, meta).url === 'https://discord.gg/BBB',
    'la del canal de inscripciones de la misma categoría que el anuncio (Urban: la Cabrana con la suya)');
  ok(A.invitacionPara(url('URBF', '301'), canales, meta).url === 'https://discord.gg/AAA',
    'sin una de su categoría, la primera del servidor');
  ok(A.invitacionPara(url('DRA', '500'), canales, meta).url === 'https://discord.gg/CCC',
    'la del mismo canal del anuncio, donde DRA se anota con el botón de la tarjeta');
  const sr = A.invitacionPara(url('SR', '900'), canales, meta);
  ok(sr.tipo === 'servidor' && sr.url === 'https://discord.gg/SRSR', 'sin ninguna de inscripciones, la del servidor');
  ok(A.invitacionPara(url('FFS', '1'), canales, meta) === null && A.invitacionPara(url('FFS', '1'), null, null) === null,
    'y sin nada, nada');
  const mi = A.mensajeRed({ t: 'X', sv: 'URBF', url: 'https://discord.com/channels/9/300/7',
    ins: { url: 'https://discord.gg/BBB', tipo: 'inscribir' } });
  const b0 = mi.components[0].components[0];
  ok(b0.label === 'Inscríbete ya' && b0.url === 'https://discord.gg/BBB' && mi.embeds[0].url === b0.url,
    '«Inscríbete ya» (en tú) en el botón y en el título, no el link al mensaje');
  const ms = A.mensajeRed({ t: 'X', sv: 'SR', url: 'https://discord.com/channels/9/1/7', ins: sr });
  ok(ms.components[0].components[0].label === 'Entrar al servidor', 'con la del servidor, «Entrar al servidor»');
  ok(m.components[0].components[0].label === 'Ir al anuncio', 'y sin ninguna, el anuncio, como antes');

  // 🎨 LA TARJETA NUEVA (Dlx, 11/11/2026: «Toda, y que bueno cada sv tenga un banner…»)
  // 📢 los canales de anuncios quietos se leen cada 3 minutos, y ninguno queda sin leer (31/12/2026)
  {
    const h = Date.UTC(2027, 0, 1, 1), D = 864e5, L = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => ({ id }));
    const u = { a: h - D, b: h - 20 * D, c: 0, d: h - 300 * D, e: h - 15 * D, f: h - 13 * D };
    const v = [0, 1, 2].map((m) => A.canalesDelMinuto(L, u, h + m * 60000).map((c) => c.id));
    ok(v.every((x) => ['a', 'f', 'g'].every((q) => x.includes(q))), 'los que se mueven, y el que todavía no se conoce, se leen cada minuto');
    ok(['b', 'c', 'd', 'e'].every((q) => v.filter((x) => x.includes(q)).length === 1) && Math.max(...v.map((x) => x.length)) === 5,
      'y los quietos, una vez cada tres minutos y repartidos');
    // 🔴 con rechazos de Cloudflare recientes: la mitad por minuto, y en dos minutos se leyeron todos los que se mueven
    {
      const M = Array.from({ length: 21 }, (_, i) => ({ id: 'm' + i })), um = {};
      M.forEach((c, i) => { um[c.id] = h - (i < 15 ? 3600e3 : 60 * 864e5); });
      const w = [0, 1, 2, 3, 4, 5].map((k) => A.canalesDelMinuto(M, um, h + k * 60000, true).map((c) => c.id)), dos = new Set(w[0].concat(w[1]));
      ok(w.every((x) => x.length <= 9) && M.slice(0, 15).every((c) => dos.has(c.id)) && new Set(w.flat()).size === 21, 'lleno: minuto por medio, y ninguno se queda sin leer');
      ok(A.canalesDelMinuto(M, um, h).length === 17, 'y sin rechazos se leen como siempre');
    }
    ok(A.canalesDelMinuto(L, undefined, h).length === 7 && A.canalesDelMinuto(null, u, h).length === 0, 'sin saber nada se leen todos');
  }
  // 🔁 el mismo evento anunciado dos veces avisa una (12/11/2026, FDS: «RAP SIN GROSERIAS» dos veces en 37 s)
  {
    const t1 = Date.UTC(2026, 10, 12, 23, 44, 50), t2 = Date.UTC(2026, 10, 12, 23, 45, 20);
    const c1 = A.clavesEvento('RAP SIN GROSERIAS', t1), c2 = A.clavesEvento('Rap sin groserías!', t2);
    ok(c1.guardar !== c2.guardar && c2.buscar.includes(c1.guardar),
      'dos anuncios a 30 s, a los dos lados de un redondeo, se reconocen como el mismo evento');
    const sin = A.clavesEvento('RAP SIN GROSERIAS', null);
    ok(c2.buscar.includes(sin.guardar) && c1.guardar.startsWith(sin.prefijo),
      'y uno sin hora se cruza con el mismo con hora, en los dos sentidos');
    ok(!A.clavesEvento('RAP SIN GROSERIAS', t1 + 40 * 60000).buscar.includes(c1.guardar)
      && !A.clavesEvento('RAP SIN GROSERIAS 2', t1).buscar.includes(c1.guardar),
      'pero el mismo nombre 40 min después, u otro nombre, es otro evento');
    // 🔴 31/12/2026: el `LIKE` con un nombre de más de 50 bytes tumbaba el vigía. Se busca por rango
    const la = (x) => x >= sin.prefijo && x < sin.hasta, otra = A.clavesEvento('RAP SIN GROSERIAS 2', null).guardar;
    ok(la(c1.guardar) && la(sin.guardar) && !la(otra) && !la(A.clavesEvento('RAP SIN GROSERIA', t1).guardar),
      'sin hora, el rango encuentra el mismo nombre con cualquier hora, y ningún otro');
  }
  ok(A.modalidadRed('1 VS 1') === '1 vs 1' && A.modalidadRed('1V1') === '1 vs 1' && A.modalidadRed('1vs1') === '1 vs 1'
    && A.modalidadRed('2v2') === '2 vs 2' && A.modalidadRed('MULTIVERSE') === 'Multiverse' && A.modalidadRed('') === '',
  'la modalidad, una sola forma: «1 vs 1», y lo demás como oración');
  ok(A.cuposRed('8') === '8 cupos' && A.cuposRed('(8/12/16)') === '8/12/16 cupos' && A.cuposRed('0/8-16') === '0/8-16 cupos'
    && A.cuposRed('INFINITOS') === 'cupos libres' && A.cuposRed('INDEFINIDOS') === 'cupos libres' && A.cuposRed('') === '',
  'los cupos, legibles: «8 cupos», «cupos libres»');
  const pr = A.premioRed('HONOR Y UN RECONOCIMIENTO EN EL APARTADO VITRINA (SI QUIERES');
  ok(pr.startsWith('Premio: honor y un reconocimiento') && pr.endsWith('…') && !pr.includes('(') && pr.length <= 60,
    'el premio en mayúsculas pasa a oración y se corta en una palabra entera, sin el paréntesis colgando');
  ok(A.premioRed('<:FFA:1514509117459533954> **aura**') === 'Premio: aura', 'sin los emojis del servidor ni los asteriscos');
  const ahora = Date.UTC(2026, 10, 12, 12);
  const metaEh = { eh: { col: { DDF: '#00ADEC' }, ico: { DDF: '1469009547971526659/5804cd58babd2d5483cccd7377f5e602' },
    ban: { DDF: 'https://underlegends.pages.dev/banners/ddf.jpg?v=1', XX: 'https://otro.com/x.jpg' },
    sem: { desde: '2026-11-09T16:00:00Z', hasta: '2026-11-16T16:00:00Z', mult: { DDF: 3, ACAD: 2.25 },
      dorado: { sv: 'SR', desde: '2026-11-10T05:00:00Z' } } } };
  const vd = A.visualRed('DDF', metaEh, ahora);
  ok(vd.col === 0x00ADEC && vd.ico.startsWith('https://cdn.discordapp.com/icons/1469009547971526659/') && vd.mult === 3
    && vd.ban.endsWith('ddf.jpg?v=1') && !vd.dorado, 'el color, el ícono, el banner y el ×3 de DDF salen de meta');
  ok(A.visualRed('SR', metaEh, ahora).dorado && A.visualRed('XX', metaEh, ahora).ban === ''
    && A.visualRed('DDF', metaEh, Date.UTC(2026, 10, 17)).mult === 0 && A.visualRed('ZZ', {}, ahora).col === 0x29B298,
  'el dorado de SR; un banner que no es de la página no entra; la semana vencida no multiplica; sin datos, el verde de antes');
  ok(A.visualRed('DDF', metaEh, ahora, Date.UTC(2026, 10, 16, 15)).mult === 3 && A.visualRed('DDF', metaEh, ahora, Date.UTC(2026, 10, 16, 16)).mult === 0
    && !A.visualRed('SR', metaEh, ahora, Date.UTC(2026, 10, 18)).dorado, 'un evento que empieza pasada la semana no promete su multiplicador ni el dorado');
  const cn = { t: 'ZONA MORTAL', sv: 'DDF', svn: 'Dimensión del Freestyle', ini: Date.UTC(2026, 10, 12, 21), mod: '1 VS 1',
    cup: '8', pre: 'PUNTOS', url: 'https://discord.com/channels/9/1/7', ins: { url: 'https://discord.gg/DDF', tipo: 'inscribir' },
    vis: Object.assign({}, vd, { img: '' }) };
  const t0 = A.mensajeRed(cn).embeds[0];
  ok(t0.color === 0x00ADEC && t0.author.name === 'Dimensión del Freestyle · DDF' && t0.thumbnail.url === vd.ico
    && t0.image.url === vd.ban && t0.title === 'ZONA MORTAL', 'con su color, su servidor arriba, su ícono y su banner');
  ok(t0.description.includes('🎤 1 vs 1 · 🎟️ 8 cupos · 🏅 Premio: puntos') && t0.description.includes('×3')
    && !t0.footer.text.includes('al minuto'), 'los datos limpios, el ×3 de la semana y un pie que no habla del bot');
  ok(A.mensajeRed(Object.assign({}, cn, { vis: Object.assign({}, vd, { img: 'https://pub-x.r2.dev/afiches/7.png' }) }))
    .embeds[0].image.url.endsWith('afiches/7.png'), 'con afiche, el afiche y no el banner');
  const t1 = A.mensajeRed(cn, { fase: 'empezo' });
  ok(t1.embeds[0].description.startsWith('▶️ Empezó <t:') && !t1.embeds[0].description.includes(':R>'),
    'pasada la hora: «Empezó», y nunca más «Empieza hace 19 horas»');
  const t2 = A.mensajeRed(cn, { fase: 'vivo', n: 16 });
  ok(t2.embeds[0].description.startsWith('🔴 **En vivo ahora** · 16 en la llave') && !t2.embeds[0].description.includes('×3')
    && t2.components[0].components[0].label === 'Síguela en vivo', 'en vivo: lo dice, lleva a la llave y ya no ofrece el ×3');
  const t3 = A.mensajeRed(cn, { fase: 'fin', camp: 'TEITO' });
  ok(t3.embeds[0].description.startsWith('🏆 **Campeón: TEITO**') && t3.components[0].components[0].label === 'Ver la llave',
    'terminado: el campeón y «Ver la llave»');
  ok(A.mensajeRed({ t: 'X', sv: 'FFA', url: 'https://discord.com/channels/9/1/7' }).embeds[0].description === undefined,
    'sin hora ni datos no hay descripción vacía (Discord la rechaza)');
  const L = (final) => ({ participantes: 8, rondas: [{ r: 'Cuartos', b: [[['A', 'B'], 'A']] }].concat(final ? [{ r: 'Final', b: [[['A', 'C'], final]] }] : []) });
  ok(A.faseDeLlave(L('')).fase === 'vivo' && A.faseDeLlave(L('')).n === 8 && A.faseDeLlave(L('C **🇦🇷**')).camp === 'C 🇦🇷'
    && A.faseDeLlave({ rondas: [{ r: 'Cuartos', b: [] }] }) === null, 'la fase sale de la llave: jugada, con campeón, o nada');
  ok(A.imagenDe({ attachments: [{ content_type: 'image/png', width: 900, size: 1000, url: 'https://cdn.discordapp.com/a.png' }] })
    === 'https://cdn.discordapp.com/a.png' && A.imagenDe({ attachments: [{ content_type: 'video/mp4', width: 900, url: 'v' }] }) === ''
    && A.imagenDe({ embeds: [{ image: { url: 'https://cdn.discordapp.com/b.jpg' } }] }) === 'https://cdn.discordapp.com/b.jpg',
  'el afiche: la primera imagen del anuncio, adjunta o de un embed; un video no');
  ok(A.FASES_RED.join() === ',empezo,vivo,fin', 'las fases, en orden: sólo se avanza');
  // 🏆 al terminar, la tarjeta del campeón (Dlx, 11/11/2026: «Sí, su tarjeta»)
  const dcc = { tabla: { teito: { k: 'teito', n: 'Teito', cc: 'ar' } }, buscar: (n) => (/teito/i.test(n) ? 'teito' : ''),
    cartaDe: (k, sv) => 'https://r2/' + k + '/' + (sv === 'DDF' ? 'sv-ddf' : 'temporada') + '.webp' };
  const fc = A.campeonRed(A.faseDeLlave(L('TEITO 🇦🇷')), dcc, 'DDF');
  ok(fc.camp.startsWith('Teito') && fc.img === 'https://r2/teito/sv-ddf.webp', 'el campeón con su nombre de la Liga y su tarjeta de ese servidor');
  ok(A.mensajeRed(cn, fc).embeds[0].image.url === fc.img && A.mensajeRed(cn, { fase: 'vivo' }).embeds[0].image.url === vd.ban,
    'la tarjeta del campeón reemplaza al banner sólo al terminar');
  const feq = A.campeonRed(A.faseDeLlave(L('TEITO, OTRO')), dcc, 'DDF');
  ok(!feq.img && A.campeonRed(A.faseDeLlave(L('NADIE')), dcc, 'DDF').img === undefined,
    'un equipo campeón, o alguien sin tarjeta, deja la imagen que había');
  const mcx = A.mensajeRedCancelado(Object.assign({}, cn, { vis: vd }), 'borrado');
  ok(mcx.embeds[0].thumbnail.url === vd.ico && !mcx.embeds[0].image, 'la cancelada conserva el ícono y pierde la imagen');
}

// ── 4 · el ida y vuelta: lo que se cifra se puede abrir ─────────────
{
  console.log('4 · ida y vuelta');
  const ua = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true,
    ['deriveBits']);
  const uaPub = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const texto = JSON.stringify({ v: 1, tipo: 'evento', t: 'ELRAP FECHA 7 — ñandú 🐍' });
  const cuerpo = await A.cifrar(texto, A.b64u.enc(uaPub), A.b64u.enc(auth));
  // lo que hace el navegador al recibir (RFC 8291 §3.4), escrito aparte
  const sal = cuerpo.slice(0, 16);
  const asPub = cuerpo.slice(21, 86);
  const asKey = await crypto.subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, ua.privateKey, 256));
  const hk = async (s, i, info, n) => new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: s, info },
    await crypto.subtle.importKey('raw', i, 'HKDF', false, ['deriveBits']), n * 8));
  const enc = (s) => new TextEncoder().encode(s);
  const info = new Uint8Array([...enc('WebPush: info\x00'), ...uaPub, ...asPub]);
  const ikm = await hk(auth, ecdh, info, 32);
  const cek = await hk(sal, ikm, enc('Content-Encoding: aes128gcm\x00'), 16);
  const nonce = await hk(sal, ikm, enc('Content-Encoding: nonce\x00'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const claro = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, k, cuerpo.slice(86)));
  ok(claro[claro.length - 1] === 2, 'termina con el delimitador 0x02');
  ok(new TextDecoder().decode(claro.slice(0, -1)) === texto, 'se abre y dice lo mismo, con tildes y emoji');
  ok(cuerpo.length < 4000, `entra en el tope de 4 KB de los servicios (${cuerpo.length} bytes)`);
}


// ── las llaves en vivo que se borraron en Discord (28/09/2026) ──────
{
  const m = (...ids) => ids.map((id) => ({ id: String(id) }));
  ok(A.borradasDelCanal(['1554223046741467277'], null, 4).length === 0,
    'si la lectura falló no se saca nada');
  ok(JSON.stringify(A.borradasDelCanal(['12', '9', '14'], m(13, 12, 11, 10), 4)) === '["14"]',
    'se saca la guardada más nueva que la lectura y que no vino (se borró)');
  ok(!A.borradasDelCanal(['9'], m(13, 12, 11, 10), 4).length,
    'la más vieja que la lectura se queda: la lectura no la cubre');
  ok(JSON.stringify(A.borradasDelCanal(['4', '6'], m(6, 5), 4)) === '["4"]',
    'con menos de 4 mensajes la lectura es el canal entero');
  ok(JSON.stringify(A.borradasDelCanal(['1554223046741467277', '1554203282082373804'],
    m('1554203282082373804', '1553957529648767098', '1550360301994639381', '1550272189805232213'), 4))
    === '["1554223046741467277"]',
  'el caso real: la llave de burla borrada sale, la COMPE DEL VACILE se queda');
}


// ── las categorías de staff (FFS LEAGUE, 28/09/2026) ──
{
  const cs = [
    { id: '1', type: 4, name: '🈺𝒜𝒟𝑀𝐼𝒩𝐼𝒮𝒯𝑅𝒜𝒞𝐼𝒪𝒩🫅' },
    { id: '2', type: 4, name: '𝐏𝐋𝐀𝐙𝐀𝐒 𝐅𝐅𝐒👑' },
    { id: '3', type: 0, name: '🏛️𝔸ℕ𝕌ℕℂ𝕀𝕆𝕊🏛️', parent_id: '1' },
    { id: '4', type: 4, name: 'STAFF ZONE' },
  ];
  const f = A.categoriasStaff(cs);
  ok(f.has('1') && f.has('4') && !f.has('2') && !f.has('3') && f.size === 2,
    'la categoría de administración (en letras decoradas) es de staff; la de las plazas, no: ' + [...f].join(','));
}

// ── seguir raperos: lo que se les avisa a los seguidores (28/09/2026) ──
{
  ok(['makma', 'volk-co', 'last-x2', 'ржунимагу', 'lazaro'].every(A.claveValida) &&
    !['', 'a/b', 'a b', '-x', '../x', 'x'.repeat(61), null, 7].some(A.claveValida),
  'una clave de perfil: letras y números de cualquier alfabeto y el -cc de los choques; nada más');
  const ahora = Date.parse('2026-10-14T15:00:00Z');
  const muro = [
    { tipo: 'campeon', t: '2026-10-14T02:00:00Z', quien: ['Ana 🇦🇷', 'Bea'], ks: ['ana', 'bea'], ev: 'COPA', sv: 'SR' },
    { tipo: 'rango', t: '2026-10-14T12:22:00Z', quien: ['Cid'], ks: ['cid'], rg: 'B', primero: true },
    { tipo: 'tarjeta', t: '2026-10-14T12:22:00Z', quien: ['Dan'], ks: [''], carta: 'pais' },
    { tipo: 'premios', t: '2026-10-13T15:00:00Z', figura: ['Ana 🇦🇷', 9000], servidor: ['SR', 3], ks: { figura: 'ana' } },
    { tipo: 'caza', t: '2026-10-12T22:00:00Z', quien: ['Eva'], ks: ['eva'], a: 'Cid', ev: 'VIEJA' },
    { tipo: 'anuncio', t: '2026-10-14T14:00:00Z', ev: 'SNAKE ARENA', sv: 'SR' },
  ];
  const c = A.paraSeguidores(muro, ahora);
  ok(c.length === 4 && c.map((x) => x.k).join() === 'ana,bea,cid,ana',
    'de las últimas 24 h y de alguien con perfil: el equipo campeón, el rango y el premio; ' +
    'la tarjeta sin perfil, la caza de hace dos días y el anuncio, no  ' + c.map((x) => x.k).join());
  ok(c[0].pub === c[1].pub && c[0].pub !== c[3].pub,
    'los dos del mismo equipo son la misma publicación: a quien sigue a los dos le llega uno');
  ok(c[0].titulo === '🏆 Ana 🇦🇷 y su equipo ganaron COPA' && c[2].titulo === '🎖️ Cid ya tiene rango: B' &&
    c[3].titulo === '🥇 Ana 🇦🇷 es la figura de la semana', c.map((x) => x.titulo).join(' | '));
  ok(c[0].url === 'https://underlegends.pages.dev/freestyle-rap/r/ana' && A.paraSeguidores(muro, ahora)[0].pub === c[0].pub,
    'el aviso abre su perfil, y la misma publicación da siempre el mismo número (no se repite)');
  ok(A.tituloSeguido({ tipo: 'tarjeta', carta: 'competitivo' }, 'Ana') === '🃏 Ana desbloqueó su tarjeta Competitiva' &&
    A.tituloSeguido({ tipo: 'anuncio' }, 'Ana') === '', 'la tarjeta con su nombre; lo que no es de nadie, nada');
  ok(!A.paraSeguidores(null, ahora).length && !A.paraSeguidores([{ tipo: 'rango', t: 'x', ks: ['a'] }], ahora).length,
    'sin muro, o con una fecha rota, nada');
  // ⚓ las anclas de cada batalla para el grabador, y 🔁 el micrófono del lado sin cuenta (25/11/2026)
  const anc = A.anclasDe([{ m: 'v:Cuartos:2', t: 500 }, { m: 'b:Cuartos:2:ana', t: 900 }, { m: 'b:Cuartos:2:bea', t: 950 },
    { m: 'v:Semifinal:0', t: 1200 }, { m: 'llave', t: 1 }, { m: 'u:Cuartos:2:ana', t: 5 }, { m: 'campeon', t: 3 }]);
  ok(JSON.stringify(anc) === JSON.stringify({ 'Cuartos:2': { ini: 500, fin: 900 }, 'Semifinal:0': { ini: 1200 } }),
    'las anclas: el cruce (v:) es el arranque y el primer resultado (b:) el final; lo demás del chat no cuenta  ' + JSON.stringify(anc));
  const mic = A.micDeLados([{ lado: 'Cata', did: '111111111111111111' }, { lado: 'Dan', did: '222222222222222222' },
    { lado: 'Dan', did: '333333333333333333' }, { lado: 'Eva', did: 'x' }]);
  ok(JSON.stringify(mic) === JSON.stringify({ Cata: '111111111111111111' }),
    'el micrófono de un lado sin cuenta, sólo si es uno (con dos, no se sabe cuál)  ' + JSON.stringify(mic));
  // 🎬 «tu batalla ya tiene video» (25/11/2026): a cada uno de los que salen, con su rival y la ronda; sin rid o viejo, nada
  const tv = A.paraProtagonistas([
    { tipo: 'short', t: '2026-10-14T13:00:00Z', rid: 'ul-puristas-3', ev: 'PURISTAS', ronda: 'cuartos', quien: ['Ana', 'Bea'], ks: ['ana', 'bea'] },
    { tipo: 'short', t: '2026-10-14T13:00:00Z', ev: 'SIN RID', quien: ['Cid'], ks: ['cid'] },
    { tipo: 'short', t: '2026-10-12T13:00:00Z', rid: 'ul-vieja-1', quien: ['Eva'], ks: ['eva'] },
    { tipo: 'campeon', t: '2026-10-14T13:00:00Z', rid: 'ul-x-1', quien: ['Dan'], ks: ['dan'] }], ahora);
  ok(tv.length === 2 && tv[0].k === 'ana' && tv[1].k === 'bea' && tv[0].pub === tv[1].pub
    && tv[0].titulo === '🎬 Tu batalla en PURISTAS ya tiene video' && tv[0].cuerpo === 'Cuartos, contra Bea · toca para verlo y compartirlo'
    && tv[1].cuerpo.startsWith('Cuartos, contra Ana') && tv[0].url === 'https://underlegends.pages.dev/freestyle-rap/videos/ul-puristas-3',
  'tu batalla ya tiene video: a los dos que salen, cada uno con su rival; sin link, de hace dos días o que no es un short, nada  '
    + JSON.stringify(tv.map((x) => [x.k, x.titulo, x.cuerpo])));
  // 🎞️ un video nuevo de un canal (25/11/2026): abre Videos con ese video, y a alguien de afuera no se le dice «en la Liga»
  const v = A.paraSeguidores([{ tipo: 'video', t: '2026-10-14T13:00:00Z', rid: 'abcDEF12345', ev: 'FMS', ks: ['l-mecha', 'g--gazir'], quien: ['Mecha', 'Gazir'] }], ahora);
  ok(v.length === 2 && v[0].titulo === '🎞️ Nuevo video de Mecha en FMS' && v[0].url === 'https://underlegends.pages.dev/freestyle-rap/videos/abcDEF12345'
    && v[0].cuerpo.includes('en la Liga') && !v[1].cuerpo.includes('en la Liga') && v[0].pub === v[1].pub,
  'el video nuevo de un canal: su título, abre ese video, una sola publicación para los dos  ' + JSON.stringify(v.map((x) => [x.titulo, x.cuerpo, x.url])));
}

// ── 👏 felicitar: cuándo suena y qué dice (02/10/2026) ──
{
  console.log('\n  👏 felicitar');
  const ahora = Date.parse('2026-10-14T15:00:00Z');
  const M = 60 * 1000, H = 60 * M;
  const f = (o) => Object.assign({ n: 1, avisado: 0, primero: ahora - 20 * M, t_avisado: 0, t: '2026-10-14T02:00:00Z' }, o);
  ok(A.aplausoParaAvisar(f({}), ahora) && !A.aplausoParaAvisar(f({ primero: ahora - 5 * M }), ahora),
    'el primero suena, pero espera 10 minutos para juntar a los que felicitan a la vez');
  ok(!A.aplausoParaAvisar(f({ n: 2, avisado: 1, t_avisado: ahora - 2 * H }), ahora) &&
    A.aplausoParaAvisar(f({ n: 3, avisado: 1, t_avisado: ahora - 2 * H }), ahora),
    'después, sólo al llegar a un hito: 2 no, 3 sí');
  ok(!A.aplausoParaAvisar(f({ n: 5, avisado: 3, t_avisado: ahora - 20 * M }), ahora),
    'y nunca dos veces en una hora');
  ok(!A.aplausoParaAvisar(f({ t: '2026-10-01T02:00:00Z' }), ahora) && !A.aplausoParaAvisar(f({ n: 0 }), ahora) &&
    !A.aplausoParaAvisar(null, ahora), 'de lo de hace más de una semana, sin aplausos o sin fila, nada');
  ok(A.hitoAplausos(0) === 0 && A.hitoAplausos(4) === 3 && A.hitoAplausos(12) === 10 && A.hitoAplausos(9999) === 500,
    'los hitos: 1, 3, 5, 10, 25…');
  const av = A.avisoAplauso(12, A.motivoAplauso({ tipo: 'campeon', ev: 'COPA' }));
  ok(av.titulo === '👏 12 personas te felicitaron' && av.cuerpo.startsWith('Por ganar COPA.') &&
    A.avisoAplauso(1, '').titulo === '👏 Alguien te felicitó', av.titulo + ' | ' + av.cuerpo);
  ok(A.avisoSeguidores(1, 'Konan').titulo === '⭐ Konan empezó a seguirte' && A.avisoSeguidores(1, '').titulo === '⭐ Alguien nuevo te sigue' &&
    A.avisoSeguidores(3, 'Konan').titulo === '⭐ 3 personas nuevas te siguen',
    'alguien te sigue: con su nombre si es uno y es de la Liga; si no, cuántos');
  ok(A.motivoAplauso({ tipo: 'rango', rg: 'B', primero: true }) === 'conseguir tu primera letra: B' &&
    A.motivoAplauso({ tipo: 'rango', rg: 'A' }) === 'subir a rango A' &&
    A.motivoAplauso({ tipo: 'caza', a: 'Bea', ev: 'COPA' }) === 'cazar a Bea en COPA' &&
    A.motivoAplauso({ tipo: 'tarjeta' }) === '', 'el motivo de cada logro; lo que no es un logro, nada');
  // 🔄 lo que publica sola la gente (bot/muro_solos.py, 15/11/2026)
  ok(A.tituloSeguido({ tipo: 'top10', rk: 'competitivo' }, 'Ana') === '🔝 Ana entró al top 10 del Ranking Competitivo' &&
    A.tituloSeguido({ tipo: 'subio', de: 30, a: 12 }, 'Ana') === '📈 Ana subió 18 puestos en la semana' &&
    A.tituloSeguido({ tipo: 'svlunes', sv: 'FFA' }, 'Ana') === '' &&
    A.motivoAplauso({ tipo: 'racha', racha: 5 }) === 'llegar a 5 eventos seguidos' && !A.APLAUDIBLES.crewunion && !A.APLAUDIBLES.svlunes,
  'lo nuevo de la gente avisa a sus seguidores y se felicita; lo de un servidor solo y entrar a una crew, no');
}

// ── los canales de veredictos: también «votaciones» y «resultados» (Dlx, 02/10/2026) ──
{
  console.log('\n  los canales de veredictos que mira el vigía');
  const es = (n) => A.PATRON_VEREDICTOS.test(n.normalize('NFKD')) && !A.NO_VEREDICTOS.test(n.normalize('NFKD'));
  ok(es('✦🗳️︱votaciones') && es('「🐂」𝐕𝐎𝐓𝐀𝐂𝐈𝐎𝐍𝐄𝐒') && es('［👨‍⚖️］veredictos') && es('「👑」𝐑𝐄𝐒𝐔𝐋𝐓𝐀𝐃𝐎𝐒'),
    'las votaciones de FFA y FFS, los veredictos y los resultados (en letras matemáticas también)');
  ok(!es('「📑」𝙍𝙚𝙨𝙪𝙡𝙩𝙖𝙙𝙤𝙨-𝙋𝙤𝙨𝙩𝙪𝙡𝙖𝙘𝙞𝙤𝙣𝙚𝙨') && !es('✦📝︱inscripciones'),
    'las postulaciones no (quién entra al staff), ni las inscripciones');
}

// ── 🕵️ quién es cada nombre de una llave en vivo (Dlx, 02/10/2026: «múltiples vías para detectar quiénes participan») ──
{
  console.log('\n  quién es cada nombre en vivo: la inscripción, la llamada y la mención');
  ok(A.normPagina('Park-Ji Sung🇰🇷') === 'parkjisung' && A.normPagina('@Six (pichula)') === 'six' &&
    A.normPagina('Agustín') === 'agustin', 'como la página: sin banderas, signos, tildes ni la historia del final');
  ok(JSON.stringify(A.nombresInscripcion('Park-Ji Sung🇰🇷')) === '["parkjisung"]' &&
    A.nombresInscripcion('Dxg 🇲🇽 x Soneto 🇪🇨').length === 2 && A.nombresInscripcion('ACH + Yor').length === 2 &&
    JSON.stringify(A.nombresInscripcion('Zaik 🇪🇸 (suplente)')) === '["zaik"]',
  'una inscripción: un nombre, una pareja (con «x» entre banderas, o «+»), y la nota entre paréntesis afuera');
  const insc = [
    { autor_id: '9', texto: 'Park-Ji Sung🇰🇷' },              // la de Oasis, con su nombre troll
    { autor_id: '7', texto: 'prr' }, { autor_id: '7', texto: 'prrr 🇦🇴' },   // dos grafías del mismo: valen
    { autor_id: '5', texto: 'Player' }, { autor_id: '5', texto: 'Steven' },  // anota a otros: no vale
    { autor_id: '3', texto: 'Korey + Tayo' },                 // una pareja: no dice quién es quién
  ];
  const voz = { 4: { n: ['ANTORCHA OLÍMPICA', 'carlos vive', 'ivanjajaa'] }, 8: { n: ['Sol'] }, 6: { n: ['Sol'] } };
  const men = { 2: ['MAKMA', 'makmah'] };
  const idx = A.indiceVivo(insc, voz, men);
  const q = A.quienesDe(['Park-Ji Sung🇰🇷', 'PRRR', 'Steven', 'Korey', 'ANTORCHA OLÍMPICA 🇦🇷', '@MAKMA', 'Sol', 'Yo'], idx);
  ok(q.parkjisung === '9' && q.prrr === '7' && q.antorchaolimpica === '4' && q.makma === '2',
    'el nombre troll por la inscripción de su cuenta, las dos grafías, el apodo de la llamada y la mención: ' + JSON.stringify(q));
  ok(!q.steven && !q.player && !q.korey && !q.tayo,
    'quien anota a otros no es ninguno de ellos, y una pareja no dice quién es quién');
  ok(!q.sol && !q.yo, 'un nombre de dos cuentas no es de ninguna, y uno de dos letras tampoco');
  const m = A.mencionesDe({ mentions: [{ id: '11', username: 'oasis', global_name: 'Oasis', member: { nick: 'Park-Ji Sung' } },
    { id: 'x', username: 'roto' }] });
  ok(JSON.stringify(m) === '{"11":["Park-Ji Sung","Oasis","oasis"]}',
    'la mención trae el apodo, el nombre visible y el usuario; un id que no es un número, no');
}

// ── 🔤 un tipeo de su propio nombre no es anotar a otros (la auditoría de los lectores, punto 30, 19/11/2026) ──
// @fobosrap17 se anotó «PHOBOS 🇲🇽» el 11 y el 13/11 y «Phobia 🇲🇽» el 10/11 en FFA: la #55 («¿quién es PHOBOS?», #610).
// Las mismas cuentas y los mismos pares que el self-check de sheet/decidir.py: las tres copias dicen lo mismo
{
  console.log('\n  un tipeo de su propio nombre (PHOBOS y Phobia, #610), como decidir.grafias_de_cuenta()');
  ok(A.mismaGrafia('phobos', 'phobia') && A.mismaGrafia('tenor', 'tnor') && A.mismaGrafia('mato', 'matito') &&
    A.mismaGrafia('k1ngt0', 'kingto') && A.mismaGrafia('prr', 'prrr'),
  'una grafía: 2 letras con 5 o más, 0,8 o más, o uno dentro del otro');
  ok(!A.mismaGrafia('gocho', 'lucho') && !A.mismaGrafia('choka', 'geoka') && A.GRAFIA_LARGO === 6,
    'dos nombres de 5 letras a dos letras no son la misma grafía: «gocho» y «lucho» son dos cuentas (revisión del punto 30)');
  ok(!A.mismaGrafia('campoy', 'canoiy') && !A.mismaGrafia('player', 'steven') && !A.mismaGrafia('ola', 'olx') &&
    Math.abs(A.parecidoNombres('tenor', 'tnor') - 8 / 9) < 1e-9 && Math.abs(A.parecidoNombres('campoy', 'canoiy') - 2 / 3) < 1e-9 &&
    A.letrasEntre('campoy', 'canoiy') === 3 && A.letrasEntre('ab', 'ba') === 1,
  'no: «campoy» y «canoiy» (3 letras, 0,67), Player y Steven; el parecido y las letras dan lo mismo que difflib y _letras()');
  ok(A.grafiasDeCuenta([['phobos', '🇲🇽'], ['phobos', '🇲🇽'], ['phobia', '🇲🇽']]) === 'parecido' &&
    A.grafiasDeCuenta([['prr', ''], ['prrr', '🇦🇴']]) === 'siempre' && A.grafiasDeCuenta([['player', ''], ['steven', '']]) === '' &&
    A.grafiasDeCuenta([['phobos', '🇲🇽'], ['phobia', '🇦🇷']]) === '' && A.grafiasDeCuenta([['prr', '🇲🇽'], ['prrr', '🇦🇷']]) === 'siempre',
  'PHOBOS es una grafía nueva; «prr» la de siempre; Player y Steven no; con dos banderas la nueva no vale (la de siempre sí)');
  const insc = [
    { autor_id: '721593404726968451', texto: 'PHOBOS 🇲🇽' }, { autor_id: '721593404726968451', texto: 'PHOBOS 🇲🇽' },
    { autor_id: '721593404726968451', texto: 'Phobia 🇲🇽' },
    { autor_id: '1451400270264274944', texto: 'Infected🇨🇴' }, { autor_id: '1451400270264274944', texto: 'Incfected🇨🇴' },
    { autor_id: '1533174828855722102', texto: 'Campoy🇪🇸' }, { autor_id: '1533174828855722102', texto: 'canoiy🇪🇸' },
  ];
  const res = { duenos: { infected: ['1174409397397631030'] } };
  const idx = A.indiceVivo(insc, {}, {}, res);
  const q = A.quienesDe(['PHOBOS 🇲🇽', 'Phobia', 'Infected 🇨🇴', 'Incfected', 'Campoy'], idx);
  ok(q.phobos === '721593404726968451' && q.phobia === '721593404726968451' && !q.infected && !q.incfected && !q.campoy,
    'PHOBOS y Phobia son @fobosrap17; la cuenta de DARK ANGEL no («Infected» es de Infecte); Campoy tampoco: ' + JSON.stringify(q));
  ok(A.quienesDe(['Infected'], A.indiceVivo(insc, {}, {})).infected === '1451400270264274944' &&
    !A.quienesDe(['Incfected'], A.indiceVivo([...insc, { autor_id: '1174409397397631030', texto: 'Infected' }], {}, {})).incfected,
  'sin la Lista entraba; y que la cuenta de Infecte se anote «Infected» alcanza para frenarla');
  ok(!A.quienesDe(['PHOBOS 🇵🇪'], idx).phobos &&
    A.quienesDe(['PHOBOS 🇵🇪'], A.indiceVivo(insc, { '721593404726968451': { n: ['PHOBOS'] } }, {}, res)).phobos === '721593404726968451' &&
    A.chocaBandera('X 🇵🇪', '🇲🇽') && !A.chocaBandera('X', '🇲🇽') && !A.chocaBandera('X 🇲🇽', '🇲🇽🇨🇴'),
  'un «PHOBOS 🇵🇪» no es lo que entró por un tipeo con 🇲🇽; si la llamada lo dice, sí (la bandera es sólo de la inscripción)');
  ok(A.deOtraCuenta(['shadw', 'shadow'], '2', { shadow: ['1', '2'] }, { shadow: ['1'] }, ['1']) === '' &&
    A.deOtraCuenta(['mato', 'matito'], '1555731451180482560', {}, { mato: ['702969188121313352'] }) === 'mato',
  'la otra cuenta de la misma persona no es «otra»; la que se anotó «Mato» en FDS sí (frena a MAT MC)');
}


// 🙋 LOS ANOTADOS (03/10/2026): qué cuenta como inscripción, de qué evento es, y de quién es la cara
{
  console.log('\n🙋 los anotados de cada evento');
  const p = (t) => A.pareceAnotado(t);
  ok(JSON.stringify(p('saiko 🇨🇱')) === '{"aka":"saiko","cc":"cl","b":true}' && p('Fokox🇦🇷').aka === 'Fokox',
    'un nombre con su bandera: el nombre, el país y que la trae');
  ok(p('Kravitz<a:COSTARICA:1340260308148555826>').cc === 'cr' && p('Kravitz<a:COSTARICA:1340260308148555826>').aka === 'Kravitz',
    'la bandera de un emoji del servidor, por su nombre');
  ok(p('te imaginas') && !p('te imaginas').b, 'dos palabras sin bandera pasan, pero sin bandera: lo decide el nombre conocido');
  ok(!p('Empieza cuando ?') && !p('@everyone 1 CUPO MASS') && !p('INSCRIPCIONES ABIERTAS 🔥') && !p('cerramos inscripciones') &&
    !p('CHECk estoy haciendo una prueba pero si hay inscritos') && !p('🇦🇷') && !p(''),
    'una pregunta, un aviso, la marca de abiertas o cerradas, una frase, sólo la bandera: nada');
  const t0 = Date.parse('2026-10-03T20:00:00Z');
  const evs = [{ id: 'a', sv: 'FFA', pub: t0, ini: t0 + 30 * 60000 }, { id: 'b', sv: 'FFA', pub: t0 + 10 * 60000, ini: t0 + 4 * 3600000 },
    { id: 'c', sv: 'SR', pub: t0, ini: t0 + 3600000 }];
  const insc = [{ sv: 'FFA', pub: t0 + 5 * 60000, texto: 'Snow 🇨🇴', autor_id: '1' }, { sv: 'FFA', pub: t0 + 15 * 60000, texto: 'yinn 🇲🇽', autor_id: '2' },
    { sv: 'FFA', pub: t0 + 2 * 3600000, texto: 'Oasis 🇨🇱', autor_id: '3' }, { sv: 'FFA', pub: t0 + 6 * 60000, texto: 'snow🇨🇴', autor_id: '9' },
    { sv: 'SR', pub: t0 - 60000, texto: 'Antes 🇦🇷', autor_id: '4' }, { sv: 'URBF', pub: t0 + 60000, texto: 'Otro 🇦🇷', autor_id: '5' }];
  const por = A.anotadosDe(evs, insc);
  ok(JSON.stringify((por.a || []).map((x) => x.aka)) === '["Snow","yinn"]' && JSON.stringify((por.b || []).map((x) => x.aka)) === '["Oasis"]',
    'cada uno al evento que arranca primero entre los ya anunciados; uno ya empezado hace más de media hora, no: ' + JSON.stringify(por));
  ok(!por.c && Object.keys(por).length === 2, 'antes del anuncio, o de un servidor sin evento: de nadie; y la misma persona, una vez');
  ok(A.claveDeNombre('volk', 'volk-co') && A.claveDeNombre('snow', 'snow') && A.claveDeNombre('parkji', 'parkjisung') &&
    !A.claveDeNombre('denik', 'jesuslgamer31') && !A.claveDeNombre('sol', 'solx'),
    'la cara de la cuenta sólo si su perfil se llama como lo que escribió (quien anota a otro no le presta la cara)');
  // 🔑 LA REDENCION (FFA, MULTIVERSE, 03/10/2026): los equipos, el compañero por definir y «primera»
  const ps = (t) => JSON.stringify((A.personasDeInscripcion(t) || []).map((x) => x.aka + (x.cc ? ':' + x.cc : '')));
  ok(ps('Trot 🇪🇸+?') === '["Trot:es"]' && ps('Dyzz🇨🇱 +??') === '["Dyzz:cl"]',
    'el compañero por definir («+?») no es nadie, y no tira la inscripción');
  ok(ps('Crk🇲🇽  primera') === '["Crk:mx"]' && ps('nc🇮🇶primera') === '["nc:iq"]', '«primera» es llegar primero, no el nombre');
  ok(ps('Eclipse🇨🇱 +alter🇨🇱') === '["Eclipse:cl","alter:cl"]' && ps('Zignos 🇩🇴 - Abyssus 🇨🇦') === '["Zignos:do","Abyssus:ca"]' &&
    ps('yinn+ji sung park') === '["yinn","ji sung park"]' && ps('luisito y @mathias') === '["luisito","@mathias"]',
    'un equipo es una persona por lado: «+», « - », « y »');
  ok(ps('PichulaMc PolloSport Erian 🇦🇷 🇦🇷 🇵🇦') === '["PichulaMc:ar","PolloSport:ar","Erian:pa"]' &&
    ps('HASSAN🇦🇷 ABYSSUS🇵🇦') === '["HASSAN:ar","ABYSSUS:pa"]',
    'los nombres y después las banderas, en orden; y cada uno con la suya sin separador');
  ok(ps('dxg🇲🇽🇨🇴') === '["dxg:mx"]' && ps('Park-Ji Sung 🇰🇷') === '["Park-Ji Sung:kr"]' && !A.personasDeInscripcion('¿puedo anotarme?'),
    'dos banderas pegadas son de uno, el guion sin espacios es parte del nombre, y una pregunta sigue sin ser nadie');
  const eq = A.anotadosDe([{ id: 'r', sv: 'FFA', pub: t0, ini: t0 + 30 * 60000 }],
    [{ sv: 'FFA', pub: t0 + 60000, texto: 'Zignos 🇩🇴 - Abyssus 🇨🇦', autor_id: '7' }, { sv: 'FFA', pub: t0 + 120000, texto: 'Abyssus 🇨🇦', autor_id: '8' }]);
  ok(JSON.stringify((eq.r || []).map((x) => x.aka)) === '["Zignos","Abyssus"]' && eq.r[0].msg === eq.r[1].msg,
    'el equipo entra como dos, del mismo mensaje; y quien ya estaba en un equipo no se repite');
  ok(A.msDeId('1556032680762671145') === Date.parse('2026-10-03T19:58:20.783Z') && A.msDeId('no') === 0,
    'la hora de un mensaje sale de su id (el anuncio de DESGRACIAS EN TOKYO VOL 21: 3:58 PM ET)');
}

// 🔥 LA RACHA DIARIA Y LOS NIVELES: la cuenta del objeto, con los mismos números que `bot/racha.py --auto`
{
  console.log('\n🔥 la racha diaria y los niveles');
  const r = A.rachaDeDias;
  const x = r(['2026-10-01', '2026-10-02', '2026-10-03'], '2026-10-04');
  ok(x.actual === 3 && x.inicio === '2026-10-01' && !x.hoy && x.maxima === 3 && x.total === 3,
    'ayer contó: la racha sigue viva todo el día de hoy');
  // 🛟 un día en blanco no la corta (una vez por semana); dos sí (13/10/2026, «8. B»)
  ok(r(['2026-10-01', '2026-10-02'], '2026-10-04').actual === 2 && r(['2026-10-01', '2026-10-02'], '2026-10-05').actual === 0
    && r([], '2026-10-04').actual === 0, 'un día en blanco no la corta, dos sí, y sin días no hay racha');
  ok(r(['2026-10-01', '2026-10-02', '2026-10-04', '2026-10-05'], '2026-10-05').actual === 4
    && r(['2026-10-01', '2026-10-03', '2026-10-05'], '2026-10-05').actual === 1
    && r(['2026-10-01', '2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09',
      '2026-10-10', '2026-10-12'], '2026-10-12').actual === 10,
  'el día perdonado no suma, y se perdona uno por semana');
  const y = r(['2026-09-20', '2026-09-21', '2026-09-22', '2026-09-23', '2026-10-03', '2026-10-04'], '2026-10-04');
  ok(y.actual === 2 && y.maxima === 4 && y.hoy && y.inicio === '2026-10-03', 'la de ahora y la mejor son distintas');
  ok(r(['2026-10-31', '2026-11-01', '2026-11-02'], '2026-11-02').actual === 3 && r(['2026-12-31', '2027-01-01'], '2027-01-01').actual === 2,
    'el cambio de mes, de año y de horario no la cortan');
  // 🔥 «tu racha se corta hoy» (13/10/2026, «hacer todo»): sólo si hoy no entraste y mañana valdría 0
  const p = A.rachaEnPeligro;
  ok(!p(['2026-10-01', '2026-10-02', '2026-10-03'], '2026-10-04'), 'con el día de perdón sin usar, no se corta: no se avisa');
  const pe = p(['2026-10-01', '2026-10-03', '2026-10-04', '2026-10-05'], '2026-10-06');
  ok(pe && pe.actual === 4, 'con el perdón ya usado esta semana, sí: se avisa con los días que lleva');
  ok(!p(['2026-10-01', '2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06'], '2026-10-06'), 'si hoy ya entraste, no');
  ok(!p(['2026-10-03', '2026-10-05'], '2026-10-06'), 'una racha de menos de ' + A.RACHA_AVISO_MIN + ' días, no');
  ok(!p(['2026-10-01', '2026-10-02'], '2026-10-05'), 'una que ya se cortó, tampoco');
  const nv = (xp) => A.nivelDeXp(xp, 10).n;
  ok([0, 19, 20, 899, 900].map(nv).join() === '1,1,2,9,10', 'el nivel de cada experiencia, como `racha.nivel()`');
  const n5 = A.nivelDeXp(250, 10);
  ok(n5.n === 5 && n5.base === 200 && n5.sig === 300, 'el nivel trae dónde empieza y dónde termina');
}

// 🔴 NINGÚN MÉTODO DEL OBJETO PISADO POR UN DATO SUYO. El Dashboard llamaba `this.dueno()` y el vigía guarda en
// `this.dueno` el Discord ID de Dlx: desde la primera vuelta del vigía, «this.dueno is not a function» (04/10/2026).
// Ninguna prueba lo veía, porque ninguna corre el vigía antes de pedir el Dashboard. Se mira el texto de la clase:
// los nombres de sus métodos contra los `this.x =` que la clase escribe.
{
  const fuente = readFileSync(join(aqui, 'avisos.js'), 'utf8');
  const ini = fuente.indexOf('export class Avisos');
  const clase = ini >= 0 ? fuente.slice(ini) : '';
  const metodos = new Set([...clase.matchAll(/^ {2}(?:async\s+)?([A-Za-z_]\w*)\s*\([^)]*\)\s*\{/gm)].map((m) => m[1]));
  const datos = new Set([...clase.matchAll(/this\.([A-Za-z_]\w*)\s*=(?!=)/g)].map((m) => m[1]));
  const pisados = [...metodos].filter((m) => datos.has(m) && m !== 'constructor');
  ok(ini >= 0 && metodos.size > 50 && !pisados.length,
    'ningún método del objeto se pisa con un dato (' + metodos.size + ' métodos' +
    (pisados.length ? ', pisados: ' + pisados.join(', ') : '') + ')');
}

// 🎤 EL BOT EN VIVO SOBRE EL OBJETO DE VERDAD (05/10/2026): SQLite de Node y Discord falso. ⚠️ `node:sqlite` es de Node
// 22.5 en adelante: con uno más viejo (CI usa el 20) se dice y se sigue; las funciones puras ya se probaron arriba
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (!DatabaseSync) {
    console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el bot en vivo no se prueba sobre el objeto');
  } else {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        // el mismo tope que la base del objeto: acá no existe, y por eso nadie lo vio hasta que pasó de verdad (31/12/2026)
        if (/LIKE \?/.test(t) && ps.some((x) => /%/.test(x) && Buffer.byteLength(String(x)) > 50)) throw new Error('LIKE or GLOB pattern too complex: SQLITE_ERROR');
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const CANAL = '555000000000000001', GENERAL = '444000000000000001';
    const kv = new Map([['cfg:111', JSON.stringify({ vivo: CANAL })],
      ['web:lobby', JSON.stringify({ tabla: [{ n: 'Ana', ovr: 88 }, { n: 'Dora', ovr: 91 }] })]]);
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
    await new Promise((r) => setTimeout(r, 5));
    // 🎲 LAS APUESTAS VAN APARTE: desde el 11/11/2026 salen siempre, también en «normal», un mensaje por batalla, y desde el
    // 12/11 no se pueden apagar (`hayApuestas()`). Esta prueba cuenta los mensajes de la charla, así que el mensaje de la
    // apuesta («Apuestas abiertas», sus botones `ap:`) se anota en `apuestasVistas` y no en `pedidos`. La apuesta tiene su propia prueba
    const SIN_AP = {};
    o.guardar('ajustes_dueno', SIN_AP);
    // 📏 los pedidos por vuelta: se escribe sólo si sube o si Cloudflare rechazó alguno, y al otro día empieza de cero
    {
      const h = Date.UTC(2027, 0, 1, 1), r = (n, t, d = 0) => o.pedidosRonda(n, t, h + d);
      const a = r(30, 0), b = r(20, 0), c = r(52, 2), d = r(40, 1), e = r(10, 0, 864e5);
      ok(a.max === 30 && b.max === 30 && c.max === 52 && c.tope === 2 && d.max === 52 && d.tope === 3, 'los pedidos por vuelta guardan la más cargada del día y suman los rechazados');
      ok(e.max === 10 && e.tope === 0 && e.ayer.max === 52 && e.ayer.tope === 3, 'y al otro día empiezan de cero, con ayer al lado');
      const f = o.pedidosRonda(10, 2, h + 864e5, { 'discord channels/#/messages': 2 }), g = o.pedidosRonda(10, 1, h + 864e5, { 'discord channels/#/messages': 1 });
      ok(f.que['discord channels/#/messages'] === 2 && g.que['discord channels/#/messages'] === 3, 'y dice de qué clase eran los rechazados');
      o.sql.exec("DELETE FROM estado WHERE k = 'pedidos_ronda'");
    }
    // 🔴 el anuncio de FFA del 31/12/2026 que tumbó el vigía 20 minutos: nombre larguísimo y sin hora. Y un mensaje que falla no corta a los demás
    {
      const hoy = Date.now(), cn = { id: '555000000000000077', g: '111', sv: 'FFA', svn: 'FFA', nombre: 'eventos' }, mal = [];
      const de = (id, nombre, min) => ({ id, type: 0, timestamp: new Date(hoy - min * 60000).toISOString(), author: { id: '222000000000000009', username: 'x' },
        content: `**${nombre}**\n\n**Modalidad:** 1V1\n**Cupos:** 8\n**Horario:** cuando haya equipos pares\n**Premios:** aura`, attachments: [], embeds: [] });
      const LARGO = 'LA REGENERACION DE LA POBLACION DE LOS CANALLAS DEL FIN DEL MUNDO V1';
      const real = o.anotar;
      o.anotar = function (m, c, a) { if (m.id === '900000000000000002') throw new Error('roto'); return real.call(this, m, c, a); };
      const n = o.anotarTodos([de('900000000000000001', LARGO, 1), de('900000000000000002', 'ESTE FALLA', 1), de('900000000000000003', 'COPA CORTA', 1),
        de('900000000000000004', LARGO, 0)], cn, hoy, mal);
      delete o.anotar;
      const est = (id) => (o.sql.exec('SELECT estado FROM avisos WHERE id = ?', id).toArray()[0] || {}).estado;
      ok(n === 2 && est('900000000000000001') !== 2 && est('900000000000000003') !== 2, 'un nombre de 58 bytes sin hora se avisa, y el que sigue también (' + n + ')');
      ok(est('900000000000000004') === 2, 'y el mismo nombre publicado otra vez no avisa dos veces');
      ok(mal.length === 1 && /900000000000000002.*roto/.test(mal[0]), 'un mensaje que falla queda anotado y no corta la vuelta');
      for (const t of ['avisos', 'claves', 'repetidos', 'posts']) o.sql.exec('DELETE FROM ' + t);
    }
    const antesF = globalThis.fetch;
    const pedidos = [], apuestasVistas = [];
    globalThis.fetch = async (u, op = {}) => {
      if (op.body && /"custom_id":"ap[:a-z]|Apuestas abiertas/.test(op.body)) {
        apuestasVistas.push((op.method || 'GET') + ' ' + vista(JSON.parse(op.body)).content);
        return new Response(JSON.stringify({ id: 'a' + apuestasVistas.length }), { status: 200 });
      }
      pedidos.push({ u: String(u), m: op.method || 'GET', b: op.body ? vista(JSON.parse(op.body)) : null });
      return new Response(JSON.stringify({ id: 'm' + pedidos.length }), { status: 200 });
    };
    const T = Date.parse('2026-10-05T23:00:00Z');
    const CU = '# COPA SOOLAR\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n';
    const FI = CU.replace('⌞Ana 🇦🇷⌝ 🆚', '⌞Ana 🇦🇷⌝ ✅ 🆚').replace('⌞Dora 🇲🇽⌝', '⌞Dora 🇲🇽⌝ ✅') + '`[ FINAL ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Dora 🇲🇽⌝\n';
    const llave = (texto, ed) => sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
      "VALUES ('9', '2', 'FFA', '111', 'x', ?, ?, ?, ?, '[]') ON CONFLICT(id) DO UPDATE SET ed = excluded.ed, " +
      'texto = excluded.texto', T - 60000, ed, texto, ed);
    llave(CU, T);
    await o.chatVivo(T);
    await o.chatVivo(T + 60000);
    ok(pedidos.length === 1 && pedidos[0].m === 'POST' && pedidos[0].u.endsWith('/channels/' + CANAL + '/messages')
      && /Dora \(OVR 91\), Ana \(OVR 88\)/.test(pedidos[0].b.content) && JSON.stringify(pedidos[0].b.allowed_mentions) === '{"parse":[]}',
    'en vivo, sobre el objeto: sale la llave, una vez, en el canal del admin y sin mencionar a nadie');
    llave(FI, T + 5 * 60000);
    await o.chatVivo(T + 5 * 60000);
    const a5 = pedidos.length;
    await o.chatVivo(T + 11 * 60000);
    llave(FI + '\nCAMPEÓN: Dora 🇲🇽\n', T + 12 * 60000);
    await o.chatVivo(T + 12 * 60000);
    const a12 = pedidos.length;
    await o.chatVivo(T + 22 * 60000);
    // 🎲 la final la anuncia el mensaje de su apuesta («⚔️ Final: Ana vs Dora»), no un «🔥 La final de…» aparte
    ok(a5 === 1 && a12 === 1 && pedidos.length === 2 && apuestasVistas.some((x) => /^POST [^]*⚔️ Final: \*\*Ana/.test(x))
      && /🏆 \*\*Dora 🇲🇽\*\* es el campeón de \*\*COPA SOOLAR\*\*/.test(pedidos[1].b.content),
    'la final (con su apuesta) y el campeón, cada uno a los 10 minutos del anterior: dos mensajes de charla y uno de apuesta');
    o.guardar('ajustes_dueno', Object.assign({ en_vivo: { FFA: false } }, SIN_AP));
    sql.exec('DELETE FROM chat_vivo');
    const apAntes = apuestasVistas.length;
    await o.chatVivo(T + 40 * 60000);
    // y sin chat tampoco hay apuesta: lo único que las saca es el bot en vivo apagado
    const apagado = pedidos.length === 2 && apuestasVistas.length === apAntes;
    o.guardar('ajustes_dueno', Object.assign({ en_vivo: { FFA: true } }, SIN_AP));
    kv.set('cfg:111', '{}');
    o.guardar('canales', { generales: [{ sv: 'FFA', g: '111', id: GENERAL }] });
    llave(FI + '\nCAMPEÓN: Dora 🇲🇽\n', T + 41 * 60000);
    await o.chatVivo(T + 41 * 60000);
    ok(apagado && pedidos.length === 3 && pedidos[2].u.endsWith('/channels/' + GENERAL + '/messages'),
      'apagado desde el Dashboard no escribe aunque el admin lo prendió; prendido desde ahí, va al chat general');
    o.guardar('ajustes_dueno', SIN_AP);
    sql.exec('DELETE FROM chat_vivo');
    await o.chatVivo(T + 60 * 60000);
    ok(pedidos.length === 3, 'sin canal del admin ni el Dashboard, no escribe');
    // 🏆 UN SOLO MENSAJE POR CAMPEÓN (13/10/2026): el aviso del ciclo salió primero y quedó anotado; el cierre se le suma
    kv.set('cfg:111', JSON.stringify({ vivo: CANAL }));
    o.guardar('canales', { generales: [] });
    ok(o.cierreVivo({ canal: CANAL, ids: ['9'], msg: '777' }).ok && !o.cierreVivo({ canal: CANAL, ids: ['9'] }).msg
      && o.cierreVivo({ canal: 'x', ids: ['9'] }).error && o.cierreVivo({ canal: CANAL, ids: [] }).error,
    'el aviso del ciclo queda anotado como el campeón de la llave, y sin texto todavía no es un cierre');
    llave(FI + '\nCAMPEÓN: Dora 🇲🇽\n', T + 70 * 60000);
    const a70 = pedidos.length;
    await o.chatVivo(T + 70 * 60000);
    await o.chatVivo(T + 90 * 60000);
    const ed = pedidos.slice(a70);
    ok(ed.length === 1 && ed[0].m === 'PATCH' && ed[0].u.endsWith('/channels/' + CANAL + '/messages/777')
      && /🏆 \*\*Dora 🇲🇽\*\* es el campeón/.test(ed[0].b.content) && !('embeds' in ed[0].b) && !('flags' in ed[0].b),
    'el cierre se le agrega al mensaje del ciclo (sólo el texto: su embed se queda), una vez y sin mensaje nuevo',
    JSON.stringify(ed.map((x) => x.m + ' ' + x.u)));
    o.cierreVivo({ canal: CANAL, ids: ['9'], msg: '888' });
    const cv = await (await o.fetch(new Request('https://avisos/cierre-vivo', { method: 'POST',
      body: JSON.stringify({ canal: CANAL, ids: ['1', '9'] }), headers: { 'content-type': 'application/json' } }))).json();
    ok(cv.msg === '777', 'y el ciclo lo encuentra como el cierre (por fetch); anotar otro no lo pisa', JSON.stringify(cv));
    // 🏆 Y CON OTRO MENSAJE DE LA MISMA LLAVE (14/10/2026, FF Freestyle Clasico de Urban: el bot en vivo anota la llave con
    // el título suelto de arriba y el ciclo con la primera batalla, y el campeón salió dos veces)
    const sf = (t) => String(BigInt(t - 1420070400000) << 22n);
    const S = Date.parse('2026-10-14T21:51:00Z');
    const idV = sf(S), idC = sf(S + 40000), lejos = sf(S + 3 * 3600000);
    sql.exec('DELETE FROM chat_vivo');
    sql.exec("INSERT INTO chat_vivo (llave, canal, m, msg, texto, t) VALUES (?, ?, 'campeon', 'm55', '🏆 Motera', ?)", idV, CANAL, T);
    ok(o.cierreVivo({ canal: CANAL, ids: [idC] }).msg === 'm55' && !o.cierreVivo({ canal: CANAL, ids: [lejos] }).msg,
      'el ciclo encuentra el cierre anotado con otro mensaje de la llave (40 s antes), y no el de una llave de 3 h después');
    sql.exec('DELETE FROM chat_vivo');
    sql.exec("DELETE FROM vivo WHERE id = '9'");
    o.cierreVivo({ canal: CANAL, ids: [idC], msg: '999' });
    sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
      "VALUES (?, '2', 'FFA', '111', 'x', ?, ?, ?, ?, '[]')", idV, T + 99 * 60000, T + 100 * 60000,
    FI + '\nCAMPEÓN: Dora 🇲🇽\n', T + 100 * 60000);
    const a100 = pedidos.length;
    await o.chatVivo(T + 100 * 60000);
    await o.chatVivo(T + 120 * 60000);
    const ed2 = pedidos.slice(a100).filter((x) => /\/channels\/555/.test(x.u));
    ok(ed2.length >= 1 && ed2.every((x) => x.m === 'PATCH' && x.u.endsWith('/messages/999'))
      && ed2.some((x) => /🏆 \*\*Dora 🇲🇽\*\* es el campeón/.test(x.b.content || '')),
    'y si el ciclo salió primero, el cierre se le suma aunque cada uno anotara la llave con otro mensaje',
    JSON.stringify(ed2.map((x) => x.m + ' ' + x.u)));
    // 📏 y lo medido (05/10/2026): las lecturas de KV de cada persona van juntas, y nunca dicen de quién
    const md = o.medidasVer();
    ok(md.kv['cfg:*'] > 0 && !Object.keys(md.kv).some((k) => /111/.test(k)),
      'lo medido cuenta las lecturas de KV por clave, sin el id de nadie (' + JSON.stringify(md.kv) + ')');
    ok(A.claveMedida('redes:konan') === 'redes:*' && A.claveMedida('pnick:123:456') === 'pnick:*'
      && A.claveMedida('web:lobby') === 'web:lobby' && A.claveMedida('meta') === 'meta' && A.claveMedida('cualquier-cosa') === 'otra',
    'una clave de alguien, aunque sea nueva, sale sólo por su prefijo (revisión del 05/10: `redes:` y `pnick:` se colaban)');
    // 👆 los toques de toda la página (16/10/2026): se suman por día, y lo que no tiene la forma no entra
    o.clics({ c: { 'ranking:→ perfil': 3, 'inicio:ver llave': 1, 'x:<b>': 5 } });
    o.clics({ c: { 'ranking:→ perfil': 2, 'tienda:comprar': 999 } });
    // 🐞 los errores de la página (19/10/2026): validados, juntados en memoria y nunca de quién
    {
      const ev = A.errorValido({ d: 'publicaciones', m: 'useAplausos is not defined  en 1234567890123', f: 'inicio/inicio-publicaciones.js:1:2345', t: 'ReferenceError' });
      ok(ev && ev.msg === 'useAplausos is not defined en #' && ev.f === 'inicio/inicio-publicaciones.js:1:2345'
        && A.errorValido({ d: 'Mala Seccion', m: 'x' }) === null && A.errorValido({ d: 'x', m: '' }) === null
        && A.errorValido({ d: 'x', m: 'y', f: 'https://otro.com/a.js?z=1' }).f === '',
      'un error de la página: la sección y el mensaje, con los números largos tapados; lo que no tiene forma no entra', JSON.stringify(ev));
      for (let k = 0; k < 3; k += 1) o.errorPagina({ d: 'publicaciones', m: 'useAplausos is not defined', f: 'inicio/inicio-publicaciones.js:1:2345', t: 'ReferenceError' });
      o.errorPagina({ d: 'global', m: 'otro' });
      const antesE = o.sql.exec('SELECT COUNT(*) AS n FROM errores_pag').toArray()[0].n;
      const er = o.erroresResumen();
      const pub = er.find((x) => x.donde === 'publicaciones');
      ok(antesE === 0 && er.length === 2 && pub.n === 3 && pub.dias === 1 && pub.f === 'inicio/inicio-publicaciones.js:1:2345' && !('k' in pub),
        'los errores se juntan en memoria (ni una fila por pedido) y el Dashboard los ve sumados', JSON.stringify(er));
      // y el que se repite, una vez al canal de Logs (el de una sola vez, no)
      const fA = globalThis.fetch;
      const logs = [];
      globalThis.fetch = async (u, op = {}) => { logs.push({ u: String(u), b: op.body ? vista(JSON.parse(op.body)) : null }); return new Response('{}', { status: 200 }); };
      const n1 = await o.erroresAvisar(Date.now());
      const n2 = await o.erroresAvisar(Date.now());
      globalThis.fetch = fA;
      ok(n1 === 1 && n2 === 0 && logs.length === 1 && logs[0].u.endsWith('/channels/' + A.CANAL_LOGS + '/messages')
        && /useAplausos is not defined/.test(logs[0].b.content) && logs[0].b.allowed_mentions.parse.length === 0,
      'un error que se repite avisa UNA vez al canal de Logs; el que pasó una sola vez, no', JSON.stringify(logs));
    }
    // 📅 los eventos de Discord (19/10/2026): se crean sólo donde se prendió, en vivo a la hora, terminados después
    {
      const fAntes = globalThis.fetch;
      const pedidosEv = [];
      let resp = 200;
      globalThis.fetch = async (u, op = {}) => {
        pedidosEv.push({ u: String(u), m: op.method || 'GET', b: op.body ? vista(JSON.parse(op.body)) : null });
        return new Response(JSON.stringify({ id: 'EV1' }), { status: resp });
      };
      const t0 = Date.now();
      const fila = (id, sv, ini) => o.sql.exec('INSERT INTO ev_discord (id, sv, g, nombre, url, ini, fin, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        id, sv, '900', 'EL TORNEO ' + id, 'https://discord.com/channels/900/1/' + id, ini, ini + A.EV_DC_DURA, t0);
      const est = (id) => (o.sql.exec('SELECT estado, ev, error FROM ev_discord WHERE id = ?', id).toArray()[0] || {});
      o.ajuste({ cual: 'eventos_discord', valor: { FFA: true } });
      fila('e1', 'FFA', t0 + 3600e3);
      fila('e2', 'DRA', t0 + 3600e3);
      await o.eventosDiscord(t0);
      const crear = pedidosEv.find((p) => p.m === 'POST' && /\/guilds\/900\/scheduled-events$/.test(p.u));
      ok(!!crear && crear.b.entity_type === 3 && crear.b.name === 'EL TORNEO e1' && crear.b.scheduled_start_time === new Date(t0 + 3600e3).toISOString()
        && est('e1').estado === 1 && est('e1').ev === 'EV1' && est('e2').estado === undefined,
      'un anuncio de un servidor prendido pasa a ser un evento de su Discord; el de uno apagado no', JSON.stringify(pedidosEv));
      pedidosEv.length = 0;
      await o.eventosDiscord(t0 + 3600e3);
      await o.eventosDiscord(t0 + 3600e3 + A.EV_DC_DURA);
      ok(pedidosEv.map((p) => p.b && p.b.status).join() === '2,3' && est('e1').estado === 3,
        'a la hora se pone en vivo y, tres horas después, terminado', JSON.stringify(pedidosEv));
      fila('e3', 'FFA', t0 + 7200e3);
      await o.eventosDiscord(t0);
      o.sql.exec("INSERT INTO cancelados (id, sv, cuerpo, t) VALUES ('e3', 'FFA', '{}', ?)", t0);
      pedidosEv.length = 0;
      await o.eventosDiscord(t0 + 60e3);
      ok(pedidosEv.length === 1 && pedidosEv[0].b.status === 4 && est('e3').estado === 4, 'si el organizador lo cancela, se cancela allá también');
      resp = 403;
      fila('e4', 'FFA', t0 + 7200e3);
      await o.eventosDiscord(t0 + 120e3);
      ok(est('e4').estado === 9 && est('e4').error === 'permiso' && (o.eventosDiscordEstado(t0 + 200e3).FFA || {}).error === 'permiso',
        'sin el permiso de crear eventos queda anotado para el Dashboard, sin reintentar', JSON.stringify(est('e4')));
      // 🔴 se borra por cuándo termina, no por cuándo se anotó (revisión del 20/11/2026): la fecha con números se cree
      // hasta 45 días después, y una fila anotada hace 31 días para un evento de dentro de una hora se borraba creada
      fila('e5', 'FFA', t0 + 3600e3);
      o.sql.exec("UPDATE ev_discord SET estado = 1, ev = 'EV5', t = ? WHERE id = 'e5'", t0 - 31 * 86400e3);
      fila('e6', 'FFA', t0 - 32 * 86400e3);
      o.sql.exec("UPDATE ev_discord SET estado = 3, ev = 'EV6' WHERE id = 'e6'");
      await o.eventosDiscord(t0 + 180e3);
      ok(est('e5').estado === 1 && est('e5').ev === 'EV5' && est('e6').estado === undefined,
        'la fila de un evento anotado hace 31 días que todavía no empezó sigue; la de uno que terminó hace más de 30, no',
        JSON.stringify([est('e5'), est('e6')]));
      ok(A.ajusteValido('eventos_discord', { FFA: true, DRA: false }) && A.ajusteValido('eventos_discord', { ffa: true }) === undefined,
        'el ajuste: siglas de servidor y sí o no');
      o.ajuste({ cual: 'eventos_discord', valor: null });
      globalThis.fetch = fAntes;
    }
    // (pasada del 19/10/2026: se juntan en memoria y van a la base una vez por minuto, o cuando el Dashboard los pide)
    ok(o.sql.exec('SELECT COUNT(*) AS n FROM clics').toArray()[0].n === 0, 'los toques se juntan en memoria: ni una fila escrita por pedido');
    const cr = o.clicsResumen();
    ok(cr.n['ranking:→ perfil'][0] === 5 && cr.n['inicio:ver llave'][0] === 1 && !cr.n['x:<b>'] && !cr.n['tienda:comprar']
      && A.claveClic('Ranking:x') === '' && A.claveClic('eventos:inscribite ya') === 'eventos:inscribite ya',
    'los toques se suman por sección y etiqueta; una etiqueta rara o una cantidad imposible no entra', JSON.stringify(cr.n));
    // 🔗 la página de los links va aparte: con 80 etiquetas más tocadas encima, igual tiene que verse (30/12/2026)
    for (let i = 0; i < 90; i++) o.sql.exec('INSERT INTO clics (dia, k, n) VALUES (?, ?, 50) ON CONFLICT(dia, k) DO NOTHING', A.diaET(), 'ranking:relleno ' + 'abcdefghij'[i % 10] + 'klmnopqrs'[Math.floor(i / 10)]);
    o.sql.exec('INSERT INTO clics (dia, k, n) VALUES (?, ?, 2)', A.diaET(), A.claveClic('links:discord instagram'));
    const cl = o._clicsResumen();
    ok(cl.links['discord instagram'][0] === 2 && !cl.n['links:discord instagram'] && Object.keys(cl.links).length === 1,
      'la página de los links se ve en el Dashboard aunque otras cosas se toquen más', JSON.stringify(cl.links));
    o.sql.exec("DELETE FROM clics WHERE k LIKE 'ranking:relleno%' OR k LIKE 'links:%'");
    // 🗂️ qué opciones se usan y cuáles no (31/12/2026, bot/que_se_usa.js)
    {
      const clicsAntes = o.sql.exec('SELECT dia, k, n FROM clics').toArray(), van = [];
      const envO = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => { van.push([u, op.body]); return new Response('{"ok":true}'); } }) } };
      const manda = async (c) => (await A.rutaAvisos(new Request('https://x/avisos/clics', { method: 'POST', body: JSON.stringify(c) }), envO, '/avisos/clics')).status;
      ok(await manda({ o: { radio: ['abrirla', 'canal beats', '<b>'], 'Mal Zona': ['x'], tienda: 'no es lista' } }) === 200
        && van[0][1] === JSON.stringify({ c: {}, o: ['radio:abrirla', 'radio:canal beats'] }) && await manda({ o: { radio: ['<b>'] } }) === 400,
      '🗂️ qué opciones hay: sólo etiquetas limpias, y sin ninguna no pasa', JSON.stringify(van));
      const filas0 = o.sql.exec('SELECT COUNT(*) AS n FROM estado').toArray()[0].n;
      for (let i = 0; i < 6; i++) o.clics({ o: ['radio:abrirla', 'radio:canal beats', '<mala>'] });
      o.clics({ c: { 'radio:abrirla': 3, 'radio:· minuto beats': 7 } });
      ok(o.sql.exec('SELECT COUNT(*) AS n FROM estado').toArray()[0].n === filas0, '🗂️ se juntan en memoria: seis navegadores, ni una escritura');
      o.clicsVolcar();
      o.sql.exec("INSERT INTO clics (dia, k, n) VALUES ('2026-12-30', 'radio:siguiente', 900), ('2026-12-30', 'radio:terminar', 460)");
      const u = await (await o.fetch(new Request('https://avisos/uso-opciones', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } }))).json();
      ok(u.ok && u.opciones['radio:abrirla'][0] === 6 && u.opciones['radio:canal beats'][1] === A.diaET() && !u.opciones['<mala>']
        && u.clics.some((x) => x[0] === 'radio:abrirla' && x[1] === 3 && x[2] === 3) && !u.clics.some((x) => x[0] === 'radio:canal beats' || /:(siguiente|terminar)$/.test(x[0]))
        && u.radio.length === 14 && u.radio[13][0] === A.diaET() && u.radio[13][1].beats === 7 && !Object.keys(u.radio[12][1]).length,
      '🗂️ el Dashboard sabe qué se tocó, qué vieron todos y no tocó nadie, y cuántos minutos sonó la radio por día', JSON.stringify([u.opciones, u.clics, u.radio.slice(-1)]));
      ok((await A.rutaAvisos(new Request('https://x/avisos/dueno/uso', { method: 'POST', body: '{}' }), envO, '/avisos/dueno/uso')).status === 401, '🗂️ sin cuenta no se ve');
      o.sql.exec("DELETE FROM clics WHERE k LIKE 'radio:%'"); o.sql.exec("DELETE FROM estado WHERE k IN ('opciones', 'resumen:botones')"); if (o.estadoMem) o.estadoMem.delete('opciones');
      ok(o.sql.exec('SELECT dia, k, n FROM clics').toArray().length === clicsAntes.length, '(quedó como estaba)');
    }
    o.medidasGuardar(Date.now(), true);
    ok((o.leer('medidas') || {}).kv && o.medidasVer().kv['cfg:*'] === md.kv['cfg:*'],
      'guardar lo medido no lo cuenta dos veces');
    // ✍️ dos siestas en la misma hora escriben UNA fila cada una; a la hora pasa lo acumulado, entero y sin repetir
    {
      const t0 = Date.now(), k0 = o.medidasVer().kv['cfg:*'], ac = () => (o.leer('medidas') || {}).kv['cfg:*'], g0 = ac();
      const escribe = []; const real = o.guardar; o.guardar = function (k, v) { escribe.push(k); return real.call(this, k, v); };
      o.med.kv['cfg:*'] = 3; o.medidasGuardar(t0 + 1000, true); o.med.kv['cfg:*'] = 4; o.medidasGuardar(t0 + 2000, true);
      const una = escribe.join(), antes = ac(), ve = o.medidasVer().kv['cfg:*'];
      o.med.kv['cfg:*'] = 5; o.medidasGuardar(t0 + 61 * 60000, true);
      delete o.guardar;
      ok(una === 'medidas_hoy,medidas_hoy' && antes === g0 && ve === k0 + 7 && ac() === k0 + 12 && o.medidasVer().kv['cfg:*'] === k0 + 12
        && !(o.leer('medidas_hoy') || {}).pend, 'cada siesta guarda una fila, y a la hora lo acumulado pasa entero', JSON.stringify([una, antes, ve, ac(), k0]));
    }
    globalThis.fetch = antesF;
  }
}

// 📊 EL USO POR SEMANA (18/10/2026, «Comparar semanas» del Dashboard): de lunes a domingo, y «a igual día» (`k`)
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 0));
    for (const [d, q, p] of [['2026-10-12', 'a', 'web'], ['2026-10-13', 'b', 'bot'], ['2026-10-15', 'a', 'web'],
      ['2026-10-06', 'c', 'web'], ['2026-10-09', 'd', 'bot'], ['2026-10-11', 'e', 'web']]) {
      o.sql.exec('INSERT INTO uso (dia, quien, por) VALUES (?, ?, ?)', d, q, p);
    }
    for (const [d, n] of [['2026-10-12', 10], ['2026-10-14', 5], ['2026-10-06', 7], ['2026-10-10', 3]]) {
      o.sql.exec('INSERT INTO visitas (dia, n) VALUES (?, ?)', d, n);
    }
    // un jueves: la semana de ahora lleva 4 días, y la anterior se mide entera y en sus 4 primeros
    const ss = o.usoSemanas(Date.parse('2026-10-15T16:00:00Z'));
    const [a, b] = ss.slice(-2);
    ok(ss.length === 2 && b.lunes === '2026-10-12' && b.personas === 2 && b.bot === 1 && b.web === 1 && b.visitas === 15
      && a.lunes === '2026-10-05' && a.personas === 3 && a.visitas === 10 && a.k.personas === 1 && a.k.visitas === 7,
    'el uso por semana: personas, bot, cuenta y visitas de lunes a domingo, y la anterior también a igual día', JSON.stringify(ss));
    // 🔗 de qué link llegó la visita (21/11/2026, el plan de alcance): el canal suma, lo inválido no, y 40 canales por día
    const vis0 = () => o.sql.exec('SELECT COALESCE(SUM(n), 0) AS n FROM visitas WHERE dia = ?', A.diaET()).toArray()[0].n;
    const v0 = vis0();
    for (const de of ['urbanstreet', 'urbanstreet', 'redgol', 'MAYUS', '<script>', 'a', 'x'.repeat(31)]) o.visita({ de });
    o.visita({});
    o.visita(null);
    let L = o.llegadasResumen();
    ok(vis0() - v0 === 9 && L.length === 2 && L[0].de === 'urbanstreet' && L[0].n === 2 && L[1].de === 'redgol' && L[1].n === 1,
      'la visita con ?de=: urbanstreet 2, redgol 1; mayúsculas, código, una letra y 31 letras no son canal (pero la visita cuenta)',
      JSON.stringify(L));
    for (let i = 0; i < 45; i++) o.visita({ de: 'canal-' + i });
    L = o.llegadasResumen();
    ok(L.length === 40 && !L.some((x) => x.de === 'canal-40') && L.some((x) => x.de === 'urbanstreet'),
      'y con tope: 40 canales por día (urbanstreet y redgol ya estaban; los que sobran no entran)', String(L.length));
    o.visita({ de: 'urbanstreet' });
    ok(o.llegadasResumen().find((x) => x.de === 'urbanstreet').n === 3, 'un canal que ya estaba sigue sumando pasado el tope');
    // 📱👆 LOS NAVEGADORES DISTINTOS Y QUIÉN INTERACTUÓ, POR SEMANA (23/11/2026, los cinco cuadros de Números)
    const sem0 = () => o.sql.exec('SELECT COALESCE(SUM(n), 0) AS n FROM visitas_sem WHERE dia = ?', A.diaET()).toArray()[0].n;
    const s0 = sem0(), w0 = vis0();
    o.visita({ sem: 1 });
    o.visita({ sem: 1, ya: 1 });
    o.visita({ ya: 1 });
    ok(sem0() - s0 === 2 && vis0() - w0 === 1,
      'la primera visita de la semana suma un navegador distinto; con `ya` (ya contó hoy) no vuelve a sumar la del día', (sem0() - s0) + ' / ' + (vis0() - w0));
    o.sql.exec('DELETE FROM visitas_sem');
    for (const [d, n] of [['2026-10-13', 4], ['2026-10-14', 2]]) o.sql.exec('INSERT INTO visitas_sem (dia, n) VALUES (?, ?)', d, n);
    const T = (d) => Date.parse(d + 'T16:00:00Z');
    o.sql.exec('INSERT INTO aplausos (id, quien, t) VALUES (?, ?, ?)', 'p1', 'a', T('2026-10-13'));
    o.sql.exec('INSERT INTO aplausos (id, quien, t) VALUES (?, ?, ?)', 'p2', 'a', T('2026-10-15'));
    o.sql.exec('INSERT INTO aplausos (id, quien, t) VALUES (?, ?, ?)', 'p1', 'b', T('2026-10-14'));
    o.sql.exec('INSERT INTO votos (enc, quien, op, t) VALUES (?, ?, ?, ?)', 'e1', 'c', 'x', T('2026-10-07'));
    o.sql.exec('INSERT INTO comentario (pub, quien, k, tx, t) VALUES (?, ?, ?, ?, ?)', 'p1', 'a', 'a', 'hola', T('2026-10-08'));
    // una a las 11 PM ET del domingo 11 (las 3 AM UTC del lunes): es de la semana del 5, no de la del 12
    o.sql.exec('INSERT INTO sigue (quien, a, t) VALUES (?, ?, ?)', 'd', 'x', Date.parse('2026-10-12T03:00:00Z'));
    // 🧩 y por tipo (23/11/2026): una persona que sólo eligió su marco también interactuó
    o.sql.exec('INSERT INTO marco_elige (quien, marco, t) VALUES (?, ?, ?)', 'e', 'oro', T('2026-10-14'));
    const s2 = o._usoSemanas(Date.parse('2026-10-15T16:00:00Z'));
    const [p, q] = s2.slice(-2);
    ok(q.lunes === '2026-10-12' && q.abrieron === 6 && q.abrieron_desde === '2026-10-13' && q.hacen === 3
      && p.lunes === '2026-10-05' && p.abrieron === null && p.hacen === 3 && p.k.hacen === 2,
    'por semana: navegadores distintos (con desde cuándo, y «—» antes), y quién interactuó, con el día en hora del este', JSON.stringify([p, q]));
    const hp = q.hacen_por, hb = p.hacen_por;
    ok(hp.aplaudieron.p === 2 && hp.aplaudieron.n === 3 && !hp.aplaudieron.parcial && hp.personalizaron.p === 1 && hp.comentaron.p === 0
      && hb.comentaron.p === 1 && hb.votaron.p === 1 && hb.siguieron.p === 1 && hb.aplaudieron.p === 0 && p.k.hacen_por.votaron.p === 1,
    'y por tipo: personas distintas y cuántas veces (2 aplaudieron 3 veces; marco, comentario, voto y seguir en su semana)', JSON.stringify([hb, hp]));
    o.sql.exec('INSERT INTO uso (dia, quien, por) VALUES (?, ?, ?)', '2026-11-10', 'a', 'web');
    // 🧾 QUÉ HIZO CADA UNO Y DÓNDE (23/11/2026): la acción de la página por su ruta, la de Discord por comando o botón
    ok(A.accionDiscord({ type: 2, data: { name: 'drops' } }) === 'cmd:drops' && A.accionDiscord({ type: 3, data: { custom_id: 'dd:star:x:1' } }) === 'btn:dd'
      && A.accionDiscord({ type: 5, data: { custom_id: 'monto:abc' } }) === 'mod:monto' && A.accionDiscord({ type: 4, data: { name: 'x' } }) === ''
      && A.accionWeb(new Request('https://x/avisos/drop-abrir')) === 'web:drop-abrir' && A.accionWeb(new Request('https://x/api/avisos/seguir')) === 'web:seguir'
      && A.accionWeb(new Request('https://x/avisos/dueno/ajuste')) === '',
    'la acción: `cmd:` el comando, `btn:` el prefijo del botón, `mod:` el formulario; en la página la ruta, y lo del Dashboard no');
    const AH = Date.now(), DIA = 86400000;
    o.usoAnotar({ quien: '1111111', por: 'web', que: 'web:drop-abrir' });
    o.usoAnotar({ quien: '1111111', por: 'web', que: 'web:drop-abrir' });
    o.usoAnotar({ quien: '2222222', por: 'bot', que: 'btn:dd' });
    o.usoAnotar({ quien: '3333333', por: 'bot', que: 'cmd:drops' });
    o.usoAnotar({ quien: '1111111', por: 'web', que: 'no vale esto' });
    const ac = o._accionesResumen(AH);
    const fila = (q, p) => ac.filas.find((f) => f.que === q && f.por === p);
    ok(ac.personas === 3 && ac.web === 1 && ac.bot === 2 && fila('web:drop-abrir', 'web').p === 1 && fila('btn:dd', 'bot').p === 1
      && ac.filas.length === 3 && fila('web:drop-abrir', 'web').antes === null,
    'qué hace la gente: personas distintas por acción y lugar (repetir no suma, lo inválido no entra, sin 14 días no hay «antes»)', JSON.stringify(ac));
    // 🐉 los drops: dados, abiertos, de qué tipo, cuántos esperan y dónde se abrieron
    o.sql.exec('INSERT INTO drops (quien, origen, t, abierto, rareza, premio, t_abierto) VALUES (?, ?, ?, 1, 2, ?, ?)', '1111111', 'pdia:2026-11-20', AH - DIA, 'pts:50', AH - DIA);
    o.sql.exec('INSERT INTO drops (quien, origen, t) VALUES (?, ?, ?)', '2222222', 'star:red:ig', AH - 2 * DIA);
    o.sql.exec('INSERT INTO drops (quien, origen, t, abierto, rareza, premio, t_abierto) VALUES (?, ?, ?, 1, 0, ?, ?)', '2222222', 'cofre:x', AH - 10 * DIA, 'pts:10', AH - 9 * DIA);
    const dr = o._dropsResumen(AH);
    ok(dr.semana.dados === 2 && dr.semana.abiertos === 1 && dr.semana.personas === 1 && dr.semana.por.pdia.abiertos === 1 && dr.semana.por.star.dados === 1
      && dr.semana.rarezas[2] === 1 && dr.antes.abiertos === 1 && dr.antes.por.cofre.abiertos === 1 && dr.cerrados === 1 && dr.con_cerrados === 1
      && dr.donde.web === 1 && dr.donde.discord === 1 && dr.donde.mira_discord === 1,
    'los drops: dados y abiertos por tipo, la rareza, la semana de antes, los cerrados y dónde se abrieron (página o Discord)', JSON.stringify(dr));
    // 🐉 el recordatorio de los drops cerrados (23/11/2026): una vez por día, y sólo a quien tiene alguno cerrado
    const av1 = o.dropsAviso('2222222'), av2 = o.dropsAviso('2222222'), av3 = o.dropsAviso('1111111'), av4 = o.dropsAviso('x');
    ok(av1.mostrar === true && av1.n === 1 && av2.mostrar === false && av3.mostrar === false && av4.mostrar === false,
      'el recordatorio de drops: a quien tiene cerrados, una vez por día; a quien no tiene, nunca', JSON.stringify([av1, av2, av3]));
    // 📚 EL HISTÓRICO (23/11/2026): la primera vez de cada uno, para siempre, y lo de antes desde `uso`
    o.sql.exec('INSERT OR IGNORE INTO uso (dia, quien, por) VALUES (?, ?, ?)', '2026-10-20', '4444444', 'web');
    const hi = o._historico(AH);
    ok(hi.web.n >= 2 && hi.web.desde <= '2026-10-20' && hi.bot.n >= 2 && hi.cuenta.n >= hi.web.n && hi.drops.personas === 2 && hi.drops.abiertos === 2
      && hi.drops.dados === 3 && hi.drops.nuevos === 1 && hi.activos.n >= 1,
    'el histórico: entraron con su cuenta (con lo de antes desde `uso`), usaron el bot, abrieron drops (personas, abiertos, dados, nuevos)', JSON.stringify(hi));
    const viejas = o._usoSemanas(Date.parse('2026-11-12T16:00:00Z')).filter((x) => x.hacen_por);
    ok(viejas.some((x) => x.hacen_por.aplaudieron.parcial) && !viejas[viejas.length - 1].hacen_por.aplaudieron.parcial,
      'una semana que empezó hace más de 30 días dice que sus aplausos están incompletos (se borran a los 30)', JSON.stringify(viejas.map((x) => [x.lunes, x.hacen_por.aplaudieron])));
    // 🙈 DLX Y LOS BOTS NO CUENTAN (23/11/2026, Dlx: «I don't want my account to be counted in this or the bots»)
    o.usoAnotar({ quien: A.DUENO, por: 'web', que: 'web:seguir' });
    o.usoAnotar({ quien: A.APP_ID, por: 'bot', que: 'cmd:card' });
    const cuantos = (t, q) => o.sql.exec('SELECT COUNT(*) AS n FROM ' + t + ' WHERE quien = ?', q).toArray()[0].n;
    ok(cuantos('uso', A.DUENO) === 0 && cuantos('acciones', A.DUENO) === 0 && cuantos('historia', A.DUENO) === 0 && cuantos('uso', A.APP_ID) === 0,
      'Dlx y el bot no entran a uso, acciones ni historia');
    // y lo que ya había, se borra una vez
    o.guardar('fuera_limpio', null);
    o.sql.exec('INSERT OR IGNORE INTO uso (dia, quien, por) VALUES (?, ?, ?)', '2026-11-20', A.DUENO, 'web');
    o.sql.exec('INSERT OR IGNORE INTO historia (quien, que, primera) VALUES (?, ?, ?)', A.DUENO, 'web', '2026-10-01');
    o.sql.exec('INSERT OR IGNORE INTO acciones (dia, que, por, quien) VALUES (?, ?, ?, ?)', '2026-11-20', 'web:seguir', 'web', A.DUENO);
    o.fueraLimpiar();
    ok(cuantos('uso', A.DUENO) === 0 && cuantos('historia', A.DUENO) === 0 && cuantos('acciones', A.DUENO) === 0 && !!o.leer('fuera_limpio'),
      'lo que Dlx dejó antes en los números se borra una vez');
    // 👀 QUIÉN ESTÁ EN LA PÁGINA (23/11/2026): con su sesión, con su nombre de Discord; sin cuenta, una pestaña; Dlx no
    const sesDe = async (quien, n) => (await (await o.sesion('/sesion/nueva', Object.assign({ quien }, n ? { n } : {}))).json()).ses;
    const sP = await sesDe('5555555', 'Pepe');
    const sD = await sesDe(A.DUENO, 'Dlx');
    // 🔁 LA SESIÓN NO SE VENCE MIENTRAS ENTRES (22/12/2026): se corre a `SESION_DIAS` desde hoy, una vez por día, y sólo si
    // se pide alargar; una vencida no revive
    {
      const DIA = 86400000, sV = await sesDe('5555556');
      const vence = () => o.sql.exec('SELECT vence FROM sesiones WHERE quien = ?', '5555556').toArray()[0].vence;
      const pon = (t) => o.sql.exec('UPDATE sesiones SET vence = ? WHERE quien = ?', t, '5555556');
      const pide = async (x) => { const r = await o.sesion('/sesion/quien', Object.assign({ ses: sV }, x)); return { s: r.status, j: await r.json() }; };
      ok(!(await pide({ alarga: 1 })).j.r, 'recién entrado no hace falta alargarla');
      const vieja = Date.now() + 2 * DIA;
      pon(vieja);
      ok(!(await pide({})).j.r && vence() === vieja, 'sin pedirlo, no se alarga (las rutas que no reponen la cookie)');
      const a1 = await pide({ alarga: 1 });
      ok(a1.j.quien === '5555556' && a1.j.r === 1 && vence() > Date.now() + (A.SESION_DIAS - 1) * DIA, 'a dos días de vencer, vuelve a durar entera');
      ok(!(await pide({ alarga: 1 })).j.r, 'y el mismo día no escribe otra vez');
      pon(Date.now() - 1000);
      ok((await pide({ alarga: 1 })).s === 404, 'una vencida no revive');
      o.sql.exec('DELETE FROM sesiones WHERE quien = ?', '5555556');
      // diez dispositivos: el undécimo cierra el que hace más que no se usa, no el más viejo
      const once = [];
      for (let i = 0; i < 10; i++) once.push(await sesDe('5555556'));
      const hs = o.sql.exec('SELECT h FROM sesiones WHERE quien = ? ORDER BY rowid', '5555556').toArray().map((x) => x.h);
      o.sql.exec('UPDATE sesiones SET t = t - 999999, vence = vence + 5000 WHERE h = ?', hs[0]);
      o.sql.exec('UPDATE sesiones SET vence = vence - 9999999 WHERE h = ?', hs[5]);
      await sesDe('5555556');
      const quedan = o.sql.exec('SELECT h FROM sesiones WHERE quien = ?', '5555556').toArray().map((x) => x.h);
      ok(quedan.length === 10 && quedan.includes(hs[0]) && !quedan.includes(hs[5]), 'el undécimo dispositivo cierra el que no se usa, no el celular de siempre');
      o.sql.exec('DELETE FROM sesiones WHERE quien = ?', '5555556');
    }
    const st = async (d) => (await o.aqui(d)).status;
    ok(await st({ k: 'pepepestana1', s: 'ranking', ses: sP }) === 200 && await st({ k: 'sincuenta001', s: 'inicio' }) === 200
      && await st({ k: 'pepepestana1', s: 'tienda', ses: sP }) === 200 && await st({ k: 'dlxpestana01', s: 'inicio', ses: sD }) === 200
      && await st({ k: 'MAL', s: 'x' }) === 400 && await st({ k: 'otrasincuen2', s: '<b>' }) === 200,
    'el aviso: código válido con o sin sesión; un código malo no entra');
    o.guardar('ruta:resumen:quien', null);
    if (o.rutaMem) delete o.rutaMem['resumen:quien'];
    const na = o.numerosAhora();
    const pepe = na.ahora.con.find((x) => x.quien === '5555555');
    const hoyHoras = na.horas.reduce((s, x) => s + x.n, 0), hoyNc = na.horas.reduce((s, x) => s + x.nc, 0);
    const hoyD = na.por_dia[na.por_dia.length - 1] || {};
    ok(na.ok && na.ahora.con.length === 1 && pepe && pepe.n === 'Pepe' && pepe.s === 'tienda' && na.ahora.sin === 2
      && na.ahora.secc.otra === 1 && hoyHoras === 3 && hoyNc === 1 && hoyD.con === 1 && hoyD.sin === 2
      && na.entraron.some((x) => x.quien === '5555555' && x.dias === 1 && x.n === 'Pepe') && !na.entraron.some((x) => x.quien === A.DUENO)
      && cuantos('aqui', A.DUENO) === 0 && cuantos('cuenta_nombre', A.DUENO) === 0,
    'ahora: Pepe con su nombre y su última sección, dos pestañas sin cuenta (la sección rara es «otra»), por hora y por día una vez cada pestaña; Dlx, en ningún lado',
    JSON.stringify({ ahora: na.ahora, horas: na.horas, por_dia: na.por_dia, entraron: na.entraron }));
    // 🎬 QUIÉN ENTRÓ A VIDEOS (29/11/2026): cada pestaña deja una fila por sección y por día al cambiar (no en cada aviso);
    // Pepe pasó por Videos y se fue a la Tienda: sigue contando; Dlx entra y no queda; la pestaña sin cuenta cuenta como una
    const filasAntes = o.sql.exec('SELECT COUNT(*) AS n FROM aqui_secc').toArray()[0].n;
    await st({ k: 'pepepestana1', s: 'tienda', ses: sP });
    const igual = o.sql.exec('SELECT COUNT(*) AS n FROM aqui_secc').toArray()[0].n === filasAntes;
    await st({ k: 'pepepestana1', s: 'reels', ses: sP });
    await st({ k: 'pepepestana1', s: 'tienda', ses: sP });
    await st({ k: 'sincuenta001', s: 'reels' });
    await st({ k: 'dlxpestana01', s: 'reels', ses: sD });
    o.guardar('ruta:resumen:quien', null);
    if (o.rutaMem) delete o.rutaMem['resumen:quien'];
    const nv = o.numerosAhora().videos;
    ok(igual && nv && nv.con.length === 1 && nv.con[0].quien === '5555555' && nv.con[0].n === 'Pepe' && nv.con[0].dias === 1 && nv.sin === 1
      && !!nv.desde && cuantos('aqui_secc', A.DUENO) === 0
      && o.sql.exec("SELECT COUNT(*) AS n FROM aqui_secc WHERE k = 'pepepestana1'").toArray()[0].n === 3,
    'Videos: el mismo aviso en la misma sección no escribe; Pepe pasó por Videos y se fue y cuenta, con su nombre; una pestaña sin cuenta; Dlx no',
    JSON.stringify(nv));
    // ⏱️ ¿SE QUEDAN? (23/11/2026): el tiempo de cada pestaña (con tope de 3 h), el rebote, las secciones, si vuelven y quién
    // pasó más tiempo
    const AHe = Date.now(), hoyE = A.diaET(AHe);
    o.sql.exec("INSERT INTO aqui_dia (dia, k, quien, ini, t, ns) VALUES (?, 'eng0000001', '', ?, ?, 1)", hoyE, AHe - 30000, AHe);
    o.sql.exec("INSERT INTO aqui_dia (dia, k, quien, ini, t, ns) VALUES (?, 'eng0000002', '7777777', ?, ?, 3)", hoyE, AHe - 600000, AHe);
    o.sql.exec("INSERT INTO aqui_dia (dia, k, quien, ini, t, ns) VALUES (?, 'eng0000003', '', ?, ?, 2)", hoyE, AHe - 6 * 3600000, AHe);
    o.sql.exec("INSERT INTO aqui_dia (dia, k, quien, ini, t, ns) VALUES (?, 'eng0000004', '', 0, ?, 1)", hoyE, AHe);
    for (const vu of [-1, 1, 5, 5, 40]) o.visita({ vu });
    o.visita({ vu: 3, ya: 1 });
    const en = o._enganche(AHe);
    const gr = Object.fromEntries(en.grupos.map((g) => [g.g, g.n]));
    ok(gr['<1'] >= 1 && gr['5-15'] >= 1 && gr['60+'] >= 1 && en.rebote > 0 && en.vuelven.nuevo === 1 && en.vuelven['1'] === 1 && en.vuelven['2-7'] === 2
      && en.vuelven['30+'] === 1 && en.mas_tiempo.some((x) => x.quien === '7777777' && x.ms === 600000)
      && !en.mas_tiempo.some((x) => Number(x.ms) > 3 * 3600000) && en.pestanas >= 3,
    'se quedan: cada pestaña en su grupo (6 h cuentan 3), las de menos de un minuto son rebote, las de antes sin `ini` no cuentan, vuelven por días (la del mismo día no suma) y quién pasó más tiempo',
    JSON.stringify({ gr, rebote: en.rebote, vuelven: en.vuelven, mas: en.mas_tiempo }));
    // 🛠️ el staff: quien tiene un rol de staff en el directorio, con lo que corrigió
    o.guardar('roles_dir', { t: Date.now(), dir: [{ k: 'pepe', n: 'Pepe Rap', id: '5555555', a: { organizador: ['FFA'] } },
      { k: 'nadie', n: 'Nadie', id: '6666666', a: { competidor: [] } }, { k: 'dlx', n: 'Dlx', id: A.DUENO, a: {} }] });
    o.socioAnotar('FFA', '5555555', 'organizador', 'llave: corregir', '', '');
    o.guardar('ruta:resumen:quien', null);
    if (o.rutaMem) delete o.rutaMem['resumen:quien'];
    const ns = o.numerosAhora();
    ok(ns.staff.length === 1 && ns.staff[0].quien === '5555555' && ns.staff[0].n === 'Pepe Rap' && ns.staff[0].corr === 1 && ns.staff[0].web === 1
      && ns.staff_activos === 1 && ns.ahora.con[0].n === 'Pepe Rap' && ns.ahora.con[0].dn === 'Pepe',
    'el staff: el organizador con su corrección y sus días; el nombre de la Lista primero y el de Discord al lado; Dlx no está', JSON.stringify(ns.staff));
    // 👥 tu equipo de la página, aparte (23/11/2026): los roles que pone Dlx; y el staff suma a los equipos de los paneles
    o.guardar('roles_dir', { t: Date.now(), dir: [{ k: 'pepe', n: 'Pepe Rap', id: '5555555', a: { organizador: ['FFA'] } },
      { k: 'mod', n: 'La Mod', id: '8888888', a: { moderador: [], jurado: ['CH'] } }, { k: 'dlx', n: 'Dlx', id: A.DUENO, a: {} }] });
    o.guardar('socio_equipo', { FFA: [{ id: '9999999', n: 'Admin 🇦🇷', rol: 'admin' }, { id: '5555555', n: 'Pepe', rol: 'moderador' }], CH: [{ id: A.DUENO, n: 'Dlx' }] });
    o.guardar('ruta:resumen:quien', null);
    if (o.rutaMem) delete o.rutaMem['resumen:quien'];
    const ne = o.numerosAhora();
    const deS = (id) => ne.staff.find((x) => x.quien === id);
    ok(ne.equipo_n === 1 && ne.equipo[0].quien === '8888888' && JSON.stringify(ne.equipo[0].roles) === '[["moderador"]]'
      && ne.staff_n === 3 && JSON.stringify(deS('8888888').roles) === '[["jurado",["CH"]]]' && deS('9999999').n === 'Admin'
      && JSON.stringify(deS('9999999').roles) === '[["staff",["FFA"]]]' && JSON.stringify(deS('5555555').roles) === '[["organizador",["FFA"]],["staff",["FFA"]]]'
      && !deS(A.DUENO),
    'tu equipo: sólo los roles de la página; el staff: los de cada servidor más los equipos de los paneles (sin bandera en el nombre); la Mod que también es jurado, en las dos; Dlx en ninguna',
    JSON.stringify({ equipo: ne.equipo, staff: ne.staff }));
    // 🗑️ y pedir que lo olviden se lo lleva todo
    await o.olvidar({ quien: '5555555' });
    ok(cuantos('aqui', '5555555') === 0 && cuantos('aqui_dia', '5555555') === 0 && cuantos('aqui_secc', '5555555') === 0 && cuantos('cuenta_nombre', '5555555') === 0
      && cuantos('historia', '5555555') === 0 && cuantos('acciones', '5555555') === 0,
    'olvidar a alguien borra quién estuvo en la página, su nombre, la primera vez de cada cosa y sus acciones');
  }
}

// 🎬 LOS REELS SOBRE EL OBJETO DE VERDAD (24/11/2026): «¿quién ganó?» —un voto por cuenta y por video, que se cambia y
// se saca; el reparto recién con 20 votos; cuatro personas por video como mucho— y cuánto se mira cada uno, de a tandas
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 0));
    const V = 'dQw4w9WgXcQ', V2 = 'abc_DEF-123';
    const votar = async (d) => { const r = o.reelsVoto(d); return { s: r.status, j: await r.json() }; };
    const id = (i) => String(100000000000 + i);
    let r = null;
    for (let i = 1; i <= 19; i++) r = await votar({ quien: id(i), v: V, k: i % 3 ? 'konan' : 'axinu' });
    ok(r.s === 200 && r.j.ok && r.j.n === 19 && r.j.r === null && r.j.mio === 'konan',
      'reels: con 19 votos se dice cuántos y no el reparto', JSON.stringify(r.j));
    r = await votar({ quien: id(20), v: V, k: 'konan' });
    ok(r.j.n === 20 && r.j.r && r.j.r.konan === 14 && r.j.r.axinu === 6, 'reels: con 20, el reparto', JSON.stringify(r.j));
    r = await votar({ quien: id(20), v: V, k: 'axinu' });
    ok(r.j.n === 20 && r.j.r.konan === 13 && r.j.r.axinu === 7 && r.j.mio === 'axinu', 'reels: votar a otro cambia el voto, no suma', JSON.stringify(r.j));
    r = await votar({ quien: id(20), v: V, k: '' });
    ok(r.j.n === 19 && r.j.r === null && r.j.mio === '', 'reels: k vacío saca el voto (y con 19 se vuelve a esconder el reparto)', JSON.stringify(r.j));
    // cuatro personas por video, contando las de los demás
    await votar({ quien: id(30), v: V2, k: 'a1' });
    await votar({ quien: id(31), v: V2, k: 'a2' });
    await votar({ quien: id(32), v: V2, k: 'a3' });
    const r4 = await votar({ quien: id(33), v: V2, k: 'a4' });
    const r5 = await votar({ quien: id(34), v: V2, k: 'a5' });
    const r6 = await votar({ quien: id(33), v: V2, k: 'a6' });
    const r7 = await votar({ quien: id(34), v: V2, k: 'a1' });
    ok(r4.s === 200 && r5.s === 400 && r6.s === 200 && r7.s === 200 && r7.j.n === 5,
      'reels: una quinta persona en el mismo video no entra; quien era la única de la suya la puede cambiar', [r4.s, r5.s, r6.s, r7.s, r7.j.n].join());
    const malos = [{ quien: id(1), v: 'corto', k: 'x' }, { quien: id(1), v: V, k: 'x'.repeat(41) }, { quien: id(1), v: V, k: '<b>' },
      { quien: id(1), v: V }, { quien: 'nadie', v: V, k: 'konan' }];
    const sMalos = [];
    for (const d of malos) sMalos.push((await votar(d)).s);
    ok(sMalos.every((s) => s === 400), 'reels: un video, una clave o una cuenta sin forma no votan', sMalos.join());
    // la GET del objeto: cuántos y el reparto, nunca quién
    const vl = 'ul-ffa20261127-1', l1 = await votar({ v: vl, k: 'liga:soulb', quien: '900000000000000101' });
    ok(l1.s === 200 && l1.j.mio === 'liga:soulb' && o.reelsCuenta(vl).n === 1 && (await votar({ v: vl, k: 'otra:soulb', quien: '900000000000000101' })).s === 400
      && (await votar({ v: vl, k: '', quien: '900000000000000101' })).j.n === 0, 'reels: el voto en un short de la Liga (`liga:<clave>`) se guarda', l1);
    const m1 = await votar({ quien: id(2), mios: [V, V2, V] }), m2 = await votar({ quien: id(99), mios: [V] });
    ok(m1.s === 200 && JSON.stringify(m1.j.mios) === JSON.stringify({ [V]: 'konan' }) && JSON.stringify(m2.j.mios) === '{}'
      && !A.reelsMios({ mios: [] }) && !A.reelsMios({ mios: ['x'] }) && !A.reelsMios({ mios: Array(41).fill(V) }) && (await votar({ quien: id(2), mios: ['x'] })).s === 400,
    'reels: cada quien pregunta lo que votó, sólo lo suyo', [m1, m2]);
    const g = await o.fetch(new Request('https://avisos/reels-votos?v=' + V));
    const gt = await g.text();
    ok(g.status === 200 && JSON.parse(gt).n === 19 && !gt.includes(id(1)) && /max-age=30/.test(g.headers.get('cache-control') || ''),
      'reels: /reels-votos dice cuántos, sin ningún Discord ID, 30 s', gt);
    const gMal = await o.fetch(new Request('https://avisos/reels-votos?v=x'));
    ok(gMal.status === 400, 'reels: /reels-votos sin un video de verdad, 400', String(gMal.status));
    // cuánto se mira: de a tandas, en memoria y a la base al quedar quieto
    o.reelsVistos({ v: { [V]: [12, 0, 1], [V2]: [2, 1, 0], malo: [1, 0, 0], ['x'.repeat(11)]: [601, 0, 0] } });
    const pv = await o.fetch(new Request('https://avisos/reels-vistos', { method: 'POST', body: JSON.stringify({ v: { [V]: [30, 0, 0] } }) }));
    ok(pv.status === 200 && db.prepare('SELECT COUNT(*) AS n FROM reels_dia').get().n === 0, 'reels: lo visto espera en memoria', String(pv.status));
    o.quietoVolcar();
    const fila = db.prepare('SELECT n, seg, salt, fin FROM reels_dia WHERE v = ?').get(V);
    ok(fila && fila.n === 2 && fila.seg === 42 && fila.salt === 0 && fila.fin === 1 && db.prepare('SELECT COUNT(*) AS n FROM reels_dia').get().n === 2,
      'reels: al quedar quieto, a la base: dos vistas de 42 s, una al final; lo que no tiene forma no entra', JSON.stringify(fila));
    const muchos = {};
    for (let i = 0; i < 40; i++) muchos['v' + String(i).padStart(10, '0')] = [1, 0, 0];
    ok(Object.keys(A.reelsVistosValidos({ v: muchos })).length === A.REELS_LOTE && A.reelsVistosValidos({ v: { [V]: [1, 2, 0] } }) === null
      && A.reelsVistosValidos({ v: { [V]: [1.5, 0, 0] } }) === null && A.reelsVistosValidos(null) === null,
    'reels: una tanda trae 30 videos como mucho, y segundos enteros con saltos y finales de 0 o 1');
    o.reelsVistos({ v: { [V2]: [5, 0, 1] } });
    const st = await o.fetch(new Request('https://avisos/reels-stats'));
    const sj = await st.json();
    ok(st.status === 200 && sj.d === 7 && JSON.stringify(sj.v[V]) === '[2,42,0,1]' && JSON.stringify(sj.v[V2]) === '[2,7,1,1]'
      && /max-age=600/.test(st.headers.get('cache-control') || ''),
    'reels: /reels-stats suma 7 días por video (lo que estaba en memoria también), 10 minutos', JSON.stringify(sj));
    // olvidar a alguien se lleva sus votos
    await o.olvidar({ quien: id(2) });
    ok(o.reelsCuenta(V).n === 18, 'reels: olvidar a alguien borra su voto', JSON.stringify(o.reelsCuenta(V)));
  }
}

// 🎬 Y LOS REELS POR LA PUERTA (24/11/2026): el voto pide cuenta y el «quien» del cuerpo no pasa; los votos van con el
// video en la dirección; lo visto pasa limpio
{
  const llego = [];
  const envR = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
    const s = String(u);
    if (s.endsWith('/sesion/quien')) return new Response(JSON.stringify({ quien: '100000000000000777' }));
    if (s.endsWith('/uso')) return new Response('{"ok":true}');
    llego.push([s, op && op.body]);
    return new Response('{"ok":true}');
  } }) } };
  const ses = 'b'.repeat(40);
  const pedir = (ruta, metodo, cuerpo, h) => A.rutaAvisos(new Request('https://x' + ruta, { method: metodo, body: cuerpo, headers: h || {} }),
    envR, ruta.split('?')[0]);
  const sin = await pedir('/avisos/reels-voto', 'POST', '{"v":"dQw4w9WgXcQ","k":"konan"}');
  const con = await pedir('/avisos/reels-voto', 'POST', '{"v":"dQw4w9WgXcQ","k":"konan","quien":"1"}', { 'x-lg-ses': ses });
  const mal = await pedir('/avisos/reels-voto', 'POST', '{"v":"dQw4w9WgXcQ","k":"<b>"}', { 'x-lg-ses': ses });
  ok(sin.status === 401 && con.status === 200 && mal.status === 400 && llego.length === 1 && llego[0][0] === 'https://avisos/reels-voto'
    && llego[0][1] === JSON.stringify({ quien: '100000000000000777', v: 'dQw4w9WgXcQ', k: 'konan' }),
  'reels por la puerta: sin cuenta no se vota, y al objeto llega quién lo dice la sesión', JSON.stringify(llego));
  llego.length = 0;
  const g1 = await pedir('/avisos/reels-votos?v=dQw4w9WgXcQ', 'GET');
  const g2 = await pedir('/avisos/reels-votos?v=../estado', 'GET');
  const v1 = await pedir('/avisos/reels-vistos', 'POST', JSON.stringify({ v: { dQw4w9WgXcQ: [9, 0, 1], otro: [1, 0, 0] }, quien: '1' }));
  const v2 = await pedir('/avisos/reels-vistos', 'POST', '{"v":{"x":[1,0,0]}}');
  const st = await pedir('/avisos/reels-stats', 'GET');
  ok(g1.status === 200 && g2.status === 400 && v1.status === 200 && v2.status === 400 && st.status === 200
    && llego.map((x) => x[0]).join() === 'https://avisos/reels-votos?v=dQw4w9WgXcQ,https://avisos/reels-vistos,https://avisos/reels-stats'
    && llego[1][1] === '{"v":{"dQw4w9WgXcQ":[9,0,1]}}',
  'reels por la puerta: el video va en la dirección validado, y de lo visto pasa sólo lo que tiene forma', JSON.stringify(llego));
}

// 🗳️ «¿QUIÉN GANA?» SOBRE EL OBJETO DE VERDAD (13/10/2026): un voto por persona, que se cambia, y cerrado no se vota
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 0));
    o.sql.exec('INSERT INTO qg (id, canal, msg, sv, llave, ronda, a, b, dicho, abre) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      'q1', '555', '777', 'FFA', 'L1', 'Octavos', 'Snow 🇨🇴', 'Makmah', '', Date.now());
    const v1 = o.qgVotar({ quien: '100000001', id: 'q1', lado: 'A' });
    const v2 = o.qgVotar({ quien: '100000002', id: 'q1', lado: 'A' });
    const v3 = o.qgVotar({ quien: '100000002', id: 'q1', lado: 'B' });
    o.sql.exec("UPDATE qg SET estado = 'cerrada' WHERE id = 'q1'");
    const v4 = o.qgVotar({ quien: '100000003', id: 'q1', lado: 'A' });
    ok(v1.ok && v1.nombre === 'Snow' && !v1.cambio && v2.na === 2 && v3.cambio && v3.na === 1 && v3.nb === 1
      && v4.error === 'cerrada' && o.qgVotar({ quien: 'x', id: 'q1', lado: 'A' }).error === 'datos'
      && o.qgVotar({ quien: '100000004', id: 'nada', lado: 'A' }).error === 'no existe',
    '«¿Quién gana?» en el objeto: un voto por persona que se puede cambiar, y cerrado no se vota', JSON.stringify([v1, v3, v4]));
    // 📖 las historias que viste, en tu cuenta (18/10/2026, Dlx: «yes»): se suman, no se repiten, quedan las 600 más nuevas
    {
      const hv = async (d) => (await o.historiasVistas(d).json());
      const r1 = await hv({ quien: '100000030', ids: ['m:abc', 'hoy:2026-10-18:2:0'] });
      const r2 = await hv({ quien: '100000030', ids: ['m:abc', 'sem:FFA:2026-10-12'] });
      const r3 = await hv({ quien: '100000030' });
      const otro = await hv({ quien: '100000031' });
      // (las 600 de días anteriores: en un mismo día hay un tope, ver abajo)
      for (let k = 0; k < A.HISTORIAS_TOPE; k += 1) {
        o.sql.exec('INSERT INTO hvistas (quien, id, t) VALUES (?, ?, ?)', '100000032', 'viejo-' + k, Date.now() - 2 * 86400e3 - k);
      }
      await hv({ quien: '100000032', ids: ['nueva-1', 'nueva-2'] });
      const n32 = o.sql.exec("SELECT COUNT(*) AS n FROM hvistas WHERE quien = '100000032'").toArray()[0].n;
      const n32nuevas = o.sql.exec("SELECT COUNT(*) AS n FROM hvistas WHERE quien = '100000032' AND id LIKE 'nueva-%'").toArray()[0].n;
      ok(r1.vistas.length === 2 && r2.vistas.length === 3 && r3.vistas.map((x) => x[0]).sort().join() === 'hoy:2026-10-18:2:0,m:abc,sem:FFA:2026-10-12'
        && otro.vistas.length === 0 && n32 === A.HISTORIAS_TOPE && n32nuevas === 2 && (await o.historiasVistas({ quien: 'x' }).json()).error,
      'las historias vistas en tu cuenta: se suman sin repetir, cada uno las suyas, hasta 600 (se van las más viejas)', JSON.stringify([r2, n32]));
      // 🔴 y un tope por día (pasada del 19/10/2026): ids inventados en un bucle no escriben filas sin fin
      const muchas = Array.from({ length: 120 }, (_, k) => 'x' + k);
      for (let k = 0; k < 6; k += 1) await hv({ quien: '100000033', ids: muchas.map((x) => x + '-' + k) });
      const n33 = o.sql.exec("SELECT COUNT(*) AS n FROM hvistas WHERE quien = '100000033'").toArray()[0].n;
      ok(n33 === A.HISTORIAS_DIA, 'en un mismo día, hasta ' + A.HISTORIAS_DIA + ' historias distintas por persona', n33);
    }
    // 🗳️ «¿quién gana la liga?» (14/10/2026): uno por persona y liga, se cambia; afuera se ve cuántos; los de una liga
    // que cerró hace más de 30 días se borran, y los de una que sigue no (su cierre se corre con cada voto)
    {
      const ah = Date.UTC(2026, 9, 14, 23, 0);
      const DIA = 86400000;
      const abierta = ah + 9 * DIA;
      const cierran = { 'fmh-espana': abierta, 'fms-peru': ah + 20 * DIA };
      o.sql.exec('INSERT INTO liga_voto (liga, quien, op, t, cierra) VALUES (?, ?, ?, ?, ?)', 'fzl', '100000020', 'CEKO', ah - 90 * DIA, ah - 40 * DIA);
      o.sql.exec('INSERT INTO liga_voto (liga, quien, op, t, cierra) VALUES (?, ?, ?, ?, ?)', 'fms-peru', '100000021', 'SOL', ah - 60 * DIA, ah - 35 * DIA);
      const l1 = o.ligaVotar({ quien: '100000011', liga: 'fmh-espana', op: 'ORTIZ', cierra: abierta, cierran }, ah);
      const l2 = o.ligaVotar({ quien: '100000012', liga: 'fmh-espana', op: 'ORTIZ', cierra: abierta, cierran }, ah);
      const l3 = o.ligaVotar({ quien: '100000012', liga: 'fmh-espana', op: 'STORMED', cierra: abierta, cierran }, ah);
      const lv = o.ligasVotos();
      const quedan = o.sql.exec('SELECT liga, quien FROM liga_voto ORDER BY liga, quien').toArray().map((x) => x.liga + ':' + x.quien);
      ok(l1.ok && !l1.cambio && l2.cuenta.ORTIZ === 2 && l3.cambio && l3.cuenta.ORTIZ === 1 && l3.cuenta.STORMED === 1
        && lv.votos['fmh-espana'].ORTIZ === 1 && !JSON.stringify(lv).includes('10000001')
        && o.ligaVotar({ quien: 'x', liga: 'fmh-espana', op: 'A', cierra: abierta }).error === 'datos'
        && o.ligaVotar({ quien: '100000013', liga: '../x', op: 'A', cierra: abierta }).error === 'datos',
      '«¿quién gana la liga?» en el objeto: uno por persona y liga, se cambia, y afuera se ve cuántos y nunca quién', JSON.stringify([l3, lv]));
      ok(!quedan.includes('fzl:100000020') && quedan.includes('fms-peru:100000021'),
        'los votos de una liga que cerró hace más de 30 días se borran; los de una que sigue, no (su cierre se corrió)', JSON.stringify(quedan));
    }
    // 🎁 el premio de la semana: 50 + 50 por día entrado la semana pasada, una vez por semana (13/10/2026)
    const martes = Date.UTC(2026, 9, 13, 18, 0);
    for (const dia of ['2026-10-05', '2026-10-06', '2026-10-06', '2026-10-09', '2026-10-12']) {
      o.sql.exec('INSERT OR IGNORE INTO activo (quien, dia) VALUES (?, ?)', '100000009', dia);
    }
    const s0 = o.semanal('100000009', false, martes);
    const s1 = o.semanal('100000009', true, martes);
    const s2 = o.semanal('100000009', true, martes);
    const cobrado = o.sql.exec("SELECT COALESCE(SUM(monto), 0) AS n FROM tienda WHERE quien = '100000009'").toArray()[0].n;
    const nadie = o.semanal('100000010', false, martes);
    // 🔥 desde el 13/10/2026 ya no paga: lo reemplaza la racha, día por día (Dlx: «La racha lo reemplaza»)
    ok(s0.dias === 3 && s0.monto === 200 && !s0.cobrado && !s1.cobrado && !s2.cobrado && cobrado === 0
      && nadie.monto === 50 && s0.semana === '2026-10-12' && s0.proximo === '2026-10-19',
    'el premio de la semana ya no se cobra: lo paga la racha (cuenta igual los días de la semana pasada)',
    JSON.stringify([s0, s1, cobrado]));
    // 📣 los reportes de las llaves, con acciones (13/10/2026, Dlx: «Sí, todas»)
    const V = A.validarDecisionReporte;
    const vn = V({ id: 6, accion: 'nombre', n: '464', nombre: 'Agus', reporta: true });
    const vg = V({ id: 3, accion: 'ganador', n: '401', ronda: 'Final', lados: ['Zetryko', 'Abyssus'], ganador: 'Zetryko' });
    ok(V({ id: 1, accion: 'prueba' }).accion === 'prueba' && vn.fix && vn.fix.reporta === true && vn.fix.n === '464'
      && V({ id: 4, accion: 'nombre', n: '423', nombre: 'Agus', nuevo: 'Agustin 🇺🇾' }).fix.nuevo === 'Agustin 🇺🇾'
      && V({ id: 4, accion: 'nombre', n: '423', nombre: 'Agus', es: 'X', nuevo: 'Y' }).error
      && V({ id: 4, accion: 'nombre', n: '423', nombre: 'Agus' }).error
      && V({ id: 4, accion: 'nombre', n: 'v:1', nombre: 'Agus', es: 'X' }).error
      && V({ id: 4, accion: 'nombre', n: '423', nombre: '<b>', es: 'X' }).error
      && vg.fix.ganador === 'Zetryko' && V({ id: 3, accion: 'ganador', n: '401', ronda: 'Final', lados: ['A', 'B'], ganador: 'C' }).error
      && V({ id: 0, accion: 'listo' }).error && V({ id: 2, accion: 'borrar' }).error,
    'lo que Dlx decide de un reporte se valida: una sola persona por nombre, el ganador es uno de los lados, sin HTML',
    JSON.stringify([vn, vg]));
    // 🚫 y la llave entera (05/11/2026): sólo pide el evento, y su causa es la del organizador si no se dice otra
    const vnc = V({ id: 13, accion: 'no_cuenta', n: '567' });
    ok(vnc.fix && vnc.fix.tipo === 'no_cuenta' && vnc.fix.n === '567' && vnc.causa === 'organizador'
      && V({ id: 13, accion: 'no_cuenta', n: 'v:1' }).error && V({ id: 13, accion: 'no_cuenta' }).error
      && V({ id: 13, accion: 'no_cuenta', n: '567', causa: 'llave_bot' }).causa === 'llave_bot',
    'una llave que no cuenta pide el número del evento', JSON.stringify(vnc));
    // 🏟️ y de una liga (14/10/2026): quien lo mandó u otro de la Lista; alguien nuevo no (una liga no crea gente)
    const vl = V({ id: 8, accion: 'nombre', liga: 'fmh-carimex', nombre: 'FORCE', reporta: true });
    ok(vl.fix && vl.fix.liga === 'fmh-carimex' && vl.fix.reporta === true && !vl.fix.n
      && V({ id: 8, accion: 'nombre', liga: 'fmh-carimex', nombre: 'Agustín', es: 'AGUSTÍN51K' }).fix.es === 'AGUSTÍN51K'
      && V({ id: 8, accion: 'nombre', liga: 'fmh-carimex', nombre: 'Agustín', nuevo: 'Agustin X' }).error
      && V({ id: 8, accion: 'ganador', liga: 'fmh-carimex', ronda: 'x', lados: ['A', 'B'], ganador: 'A' }).error
      && V({ id: 8, accion: 'nombre', liga: '../x', nombre: 'A', es: 'B' }).error,
    'un nombre de una liga: quien lo mandó u otro de la Lista; alguien nuevo o el ganador, no', JSON.stringify(vl));
    // ⏳ los reportes con la hora de AHORA, no la de `martes`: `colaReportes()` borra con el reloj de verdad los de más de
    // `REPORTE_VIDA_DIAS`, y con la fecha fija del 13/10 la prueba se rompió sola el 29/10 a las 2 PM (hora del este)
    const recien = Date.now() - 60000;
    o.sql.exec("INSERT INTO reportes (quien, llave, que, texto, t) VALUES ('100000021', '464', 'nombre', 'soy yo', ?)", recien);
    o.sql.exec("INSERT INTO reportes (quien, llave, que, texto, t) VALUES ('100000022', '360', 'otro', 'probando', ?)", recien);
    const [r1, r2] = o.sql.exec('SELECT id FROM reportes ORDER BY id').toArray().map((x) => x.id);
    const d1 = await o.duenoReporte(V({ id: r1, accion: 'nombre', n: '464', nombre: 'Agus', reporta: true }));
    const d2 = await o.duenoReporte(V({ id: r2, accion: 'prueba' }));
    const e1 = await o.reportesEstados({ estados: { [r1]: ['aplicado', '«Agus» en la #464 ahora es AGUSTÍN51K'], [r2]: ['aplicado', 'x'] } });
    const band = o.sql.exec("SELECT titulo, cuerpo, url FROM bandeja WHERE quien = '100000021'").toArray();
    const fin = o.reportesDueno(martes + 60000);
    ok(d1.ok && d1.reportes.find((x) => x.id === r1).estado === 'corregir' && d2.ok && e1.n === 1
      && band.length === 1 && band[0].titulo === '✅ Corregimos la llave #464' && band[0].cuerpo.startsWith('«Agus» en la #464')
      && band[0].url.endsWith('/freestyle-rap/llave/464')
      && !o.sql.exec("SELECT 1 FROM bandeja WHERE quien = '100000022'").toArray().length
      && fin.find((x) => x.id === r1).estado === 'aplicado' && (await o.duenoReporte(V({ id: r1, accion: 'listo' }))).error,
    'un reporte: Dlx elige qué corregir, el ciclo dice que lo aplicó y a quien lo mandó le llega a su campana (sólo lo '
    + 'que se corrigió, y lo aplicado ya no se cambia)', JSON.stringify([d1.reportes, e1, band]));
    // 🔎 por qué se cerró cada reporte (25/10/2026): la corrección trae su causa, la prueba también, y una que no es de la
    // lista no vale. El conteo dura aunque el reporte se borre
    const cz = o.causasDueno(Date.now());
    const vc = V({ id: 9, accion: 'listo', causa: 'organizador' });
    ok(vn.causa === 'nombre_bot' && vg.causa === 'llave_bot' && V({ id: 1, accion: 'prueba' }).causa === 'prueba'
      && vc.causa === 'organizador' && V({ id: 9, accion: 'listo', causa: 'ya_arreglado' }).causa === 'ya_arreglado' && V({ id: 9, accion: 'listo' }).causa === '' && V({ id: 9, accion: 'listo', causa: 'x' }).error
      && cz.find((x) => x.causa === 'nombre_bot').n7 === 1 && cz.find((x) => x.causa === 'prueba').n120 === 1 && Array.isArray(d1.reportes_causas),
    'cada reporte cerrado guarda por qué (de una lista fija) y el Dashboard cuenta cuál falla más', JSON.stringify([cz, vc]));
    // 👀 «lo estoy viendo»: cada uno ve lo que miran los otros, no lo suyo; un caso por persona; vence a los 10 minutos
    const vv1 = o.duenoViendo({ quien: '100000021', k: 'r12' });
    const vv2 = o.duenoViendo({ quien: '100000022', k: 'qn1' });
    const vv3 = o.duenoViendo({ quien: '100000021', k: 'r13' });
    const vv4 = o.duenoViendo({ quien: '100000022', k: '<x>' });
    ok(!vv1.viendo.length && vv2.viendo.length === 1 && vv2.viendo[0].k === 'r12' && vv3.viendo.length === 1 && vv3.viendo[0].k === 'qn1'
      && vv4.viendo.length === 1 && vv4.viendo[0].k === 'r13',
    '«lo estoy viendo»: se ven los casos que miran los otros, uno por persona, y una clave rara no se guarda', JSON.stringify([vv2, vv3, vv4]));
    // 🔐 cada caso pide su permiso, y el panel corto sólo trae los casos de lo que ese rol ve (la revisión del 11/11)
    ok(A.permisoDeCaso('qb1').join() === 'decidir' && A.permisoDeCaso('r12').includes('reportes_cerrar')
      && A.permisoDeCaso('fx').join() === 'fondos' && A.permisoDeCaso('zz').join() === 'ajustes',
    'cada caso de Pendientes pide el permiso de lo que es');
    // ✋ «Lo tomo» y las notas internas (11/11/2026): uno lo toma y se le saca al otro; soltar sólo el suyo (o Dlx);
    // la nota queda aunque se suelte; una clave rara no se guarda; sin Discord ID en lo que ve el Dashboard
    const cs1 = o.duenoCaso({ quien: '100000021', k: 'qn1', tomo: true });
    const cs2 = o.duenoCaso({ quien: '100000022', k: 'qn1', nota: '  le escribí,   espero respuesta ' });
    const cs3 = o.duenoCaso({ quien: '100000022', k: 'qn1', tomo: false });
    const cs4 = o.duenoCaso({ quien: '100000021', k: 'qn1', tomo: false });
    const cs5 = o.duenoCaso({ quien: '100000021', k: '<x>', nota: 'no' });
    ok(!Object.keys(o.casosDueno(['fondos'])).includes('qn1') && Object.keys(o.casosDueno(['decidir'])).includes('qn1'),
      'el panel corto trae sólo los casos de lo que ese rol ve');
    ok(cs1.casos.qn1.tomo && cs2.casos.qn1.notas[0].txt === 'le escribí, espero respuesta' && cs3.casos.qn1.tomo
      && !cs4.casos.qn1.tomo && cs4.casos.qn1.notas.length === 1 && !cs5.casos['<x>'] && !JSON.stringify(cs4).includes('100000021'),
    '«Lo tomo» y las notas internas: soltar sólo el suyo, la nota queda, y sin el Discord ID de nadie', JSON.stringify([cs1, cs4]));
    // 🔁 avisarle a uno de la lista de primerizos que vuelva: a su campana, con un texto fijo; sin cuenta no; una vez
    // cada 7 días; y queda quién lo mandó
    o.sql.exec("INSERT OR REPLACE INTO idk (id, k, t) VALUES ('100000031', 'primerizo', 1)");
    const av1 = o.avisoVuelve({ k: 'primerizo', que: 'evento', por: '100000021' });
    const av2 = o.avisoVuelve({ k: 'primerizo', que: 'pase', por: '100000021' });
    const av3 = o.avisoVuelve({ k: 'nadie', que: 'evento', por: '100000021' });
    const av4 = o.avisoVuelve({ k: 'primerizo', que: 'gratis', por: '100000021' });
    const bv = o.sql.exec("SELECT titulo, url FROM bandeja WHERE quien = '100000031'").toArray();
    ok(av1.ok && av1.avisados.primerizo[1] === 'evento' && av2.error === 'reciente' && av3.error === 'sin_cuenta' && av4.error
      && bv.length === 1 && bv[0].url === '/freestyle-rap/eventos',
    'avisarle a un primerizo que vuelva: a su campana, texto fijo, sólo con cuenta y una vez por semana', JSON.stringify([av1, av2, av3, bv]));
    // 💰 la economía de los Puntos de Tienda: entra, sale (los precios también salen), quién tiene cuánto y lo raro
    const ah = Date.now();
    o.sql.exec("INSERT OR REPLACE INTO tienda (id, ref, quien, monto, t) VALUES ('ap:x:100000031', 0, '100000031', 6000, ?), ('crew:100000032:1', 0, '100000032', -2500, ?)", ah - 3600000, ah - 3600000);
    const eco = o.economiaDueno(ah, ah - 30 * 864e5, 5000);
    const yo31 = eco.top.find((x) => x[0] === 'primerizo');
    ok(eco && eco.origen.ap[0] >= 6000 && eco.origen.crew[1] >= 2500 && yo31 && yo31[1] >= 11000
      && eco.raros.some((x) => x[0] === 'primerizo') && eco.personas >= 2 && o.economiaDueno(ah, 0, null) === null,
    'los Puntos de Tienda: qué entra y sale por origen, quién tiene cuánto (con su perfil) y quién sumó mucho en 24 h', JSON.stringify(eco).slice(0, 400));
    // 🗂️ la ficha de una persona y las notas del staff: etiqueta fija, fecha de fin sólo en la sanción, sin HTML; la propia
    // la borra quien la escribió, cualquiera un Admin; la ficha dice si tiene cuenta, sus Puntos y sus notas
    const VN = A.validarNota;
    const n1 = o.duenoNota(Object.assign(VN({ k: 'primerizo', et: 'sancion', texto: '  insultó   en el chat ', dias: 7 }), { por: '100000021' }));
    const n2 = o.duenoNota(Object.assign(VN({ k: 'primerizo', et: 'ayuda', texto: 'perdió su cuenta' }), { por: '100000022' }));
    const id1 = n1.notas.find((x) => x.et === 'sancion').id, id2 = n2.notas.find((x) => x.et === 'ayuda').id;
    const b1 = o.duenoNota(Object.assign(VN({ borrar: id2 }), { por: '100000021' }));
    const b2 = o.duenoNota(Object.assign(VN({ borrar: id2 }), { por: '100000021', jefe: true }));
    const fi = o.duenoFicha({ k: 'primerizo', billetera: { desde: ah - 30 * 864e5, inicial: 5000 } });
    ok(n1.notas[0].texto === 'insultó en el chat' && n1.notas[0].hasta > Date.now() && VN({ k: 'x', et: 'nota', texto: 'a', dias: 7 }).error
      && VN({ k: 'x', et: 'gratis', texto: 'a' }).error && VN({ k: 'x', et: 'nota', texto: '<b>' }).error
      && b1.error === 'no' && b2.ok && b2.notas.length === 1 && b2.notas[0].id === id1
      && fi.cuenta && fi.saldo >= 11000 && fi.notas.length === 1 && fi.vuelve && fi.vuelve.que === 'evento' && !JSON.stringify(fi).includes('100000031'),
    'la ficha y las notas del staff: etiqueta fija, sanción con fin, borrar la propia (o un Admin), y sin Discord IDs', JSON.stringify(fi).slice(0, 300));
    // 👤 cómo se ve una cuenta en Discord: su usuario, su foto y su apodo en cada servidor de la Liga; un servidor que no contesta se
    // cuenta aparte (no es «no está»), y una cuenta que no está en ninguno igual dice cómo se llama
    {
      const antesF = globalThis.fetch, antesG = o.leer('guilds'), idC = '175928847299117063', H32 = 'a'.repeat(32), pedidos = [];
      o.guardar('guilds', { DRA: '100000000000000001', FFA: '100000000000000002', URBF: '100000000000000003' });
      globalThis.fetch = async (u) => {
        const s = String(u); pedidos.push(s);
        const R = (x, st = 200) => new Response(JSON.stringify(x), { status: st });
        if (s.includes('/members/search')) return R([{ nick: 'Nova FFA', user: { id: idC, username: 'nova' } }, { user: { id: '175928847299117064', username: 'novabot', bot: true } }]);
        if (s.includes('100000000000000001/members/' + idC)) return R({ nick: 'Nova 🇵🇪', joined_at: '2026-02-01T00:00:00Z', avatar: H32, user: { id: idC, username: 'nova', global_name: 'Nova', avatar: 'a_' + H32 } });
        if (s.includes('100000000000000002/members/' + idC)) return R({ joined_at: '2026-01-01T00:00:00Z', user: { id: idC, username: 'nova', global_name: 'Nova', avatar: 'a_' + H32 } });
        if (s.includes('100000000000000003/members/')) return R({}, 500);
        if (s.includes('/users/175928847299117099')) return R({ id: '175928847299117099', username: 'afuera' });
        return R({}, 404);
      };
      const c1 = await o.duenoCuentaDc({ id: idC }), c2 = await o.duenoCuentaDc({ id: '175928847299117099' }), c3 = await o.duenoCuentaDc({ k: 'nadie-asi' }), c4 = await o.duenoCuentaDc({ sv: 'FFA', q: 'nov' }), c5 = await o.duenoCuentaDc({ sv: 'NOVA', q: 'nov' });
      globalThis.fetch = antesF; o.guardar('guilds', antesG || {});
      ok(c1.ok && c1.usuario === 'nova' && c1.nombre === 'Nova' && c1.av.includes('/avatars/') && c1.mal === 1 && c1.sv.map((x) => x.sv + ':' + x.n).join() === 'FFA:,DRA:Nova 🇵🇪'
        && c1.sv[1].av.includes('/guilds/100000000000000001/') && new Date(c1.creada).getUTCFullYear() === 2016
        && c2.ok && c2.usuario === 'afuera' && !c2.sv.length && c3.sin && c4.xs.length === 1 && c4.xs[0].nombre === 'Nova FFA' && c5.error === 'sin_guild' && pedidos.length > 5,
      'una cuenta de Discord para el staff: su usuario, su foto y su apodo en cada servidor nuestro', JSON.stringify([c1, c2, c3, c4, c5]).slice(0, 700));
    }
    // 🧪 el grupo sin aviso: ~15 % por sorteo fijo de la clave, nunca recibe «Avisarle», y se anota al llegar la lista
    const ks = Array.from({ length: 2000 }, (_, i) => 'r' + i);
    const enC = ks.filter((x) => A.enControlVuelve(x));
    const kc = enC[0];
    o.sql.exec("INSERT OR REPLACE INTO idk (id, k, t) VALUES ('100000041', ?, 1)", kc);
    const avc = o.avisoVuelve({ k: kc, que: 'evento', por: '100000021' });
    const vcl = o.vuelveCiclo();
    ok(enC.length > 2000 * 0.11 && enC.length < 2000 * 0.19 && A.enControlVuelve(kc) === A.enControlVuelve(kc) && avc.error === 'control'
      && vcl.lista.some((x) => x[0] === 'primerizo' && x[2] === 'aviso'),
    'el grupo sin aviso: uno de cada ~7 por sorteo fijo, no se le puede avisar, y el ciclo lee quién avisado y quién no', String(enC.length));
    // 🗳️ los veredictos en tiempo real (26/10/2026): llegan de la conexión de la llamada; un «.» no pisa, un borrado no
    // borra, cada versión queda en el historial, y un canal que no es de veredictos no entra
    o.guardar('canales', Object.assign({}, o.leer('canales') || {}, { veredictos: [{ id: '9001', sv: 'FFA', g: '1' }] }));
    const t0 = Date.now();
    o.veredictosVivo({ ev: [{ t: 'c', id: '700001', canal: '9001', autor: '100000041', pub: t0, texto: 'Gana <@100000042>',
      mentions: [{ id: '100000042', username: 'zorro' }] }, { t: 'c', id: '700002', canal: '9999', pub: t0, texto: 'otro canal' }] });
    o.veredictosVivo({ ev: [{ t: 'u', id: '700001', canal: '9001', pub: t0, ed: t0 + 3000, texto: '.' }] });
    o.veredictosVivo({ ev: [{ t: 'd', id: '700001', canal: '9001' }] });
    const vf = o.sql.exec("SELECT texto FROM veredictos WHERE id = '700001'").toArray()[0];
    const vh = o.sql.exec("SELECT texto FROM veredictos_hist WHERE id = '700001' ORDER BY rowid").toArray().map((r) => r.texto);
    ok(vf && vf.texto === 'Gana @zorro' && vh.join('|') === 'Gana @zorro|.|' + A.BORRADO
      && !o.sql.exec("SELECT 1 FROM veredictos WHERE id = '700002'").toArray().length
      && A.pisaConNada('Gana X', ' . ') && !A.pisaConNada('Gana X', 'Gana Y') && !A.pisaConNada('', '.'),
    'los veredictos en tiempo real: con el nombre de la mención, un «.» no pisa, el borrado queda marcado y nada se pierde',
    JSON.stringify([vf, vh]));
    // ⚡ el redibujo a pedido (26/10/2026): un pedido por persona, la espera, el tope del día y la versión en /persona
    o.sql.exec("INSERT OR REPLACE INTO persona (k, v, t) VALUES ('p:dlx', ?, 1)", JSON.stringify({ n: 'DLX', cs: ['temporada'] }));
    const rd1 = o.pedirRedibujo(A.DUENO);
    const rd2 = o.pedirRedibujo(A.DUENO);
    const nrd = o.sql.exec("SELECT COUNT(*) AS n FROM redibujo WHERE k = 'dlx'").toArray()[0].n;
    o.redibujoListo({ quienes: ['DLX'] });
    const conVr = JSON.parse(o.persona('p:dlx'));
    o.sql.exec("UPDATE redibujo SET dia = ?, veces = ? WHERE k = 'dlx'", new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), A.REDIBUJO_DIA);
    const rd3 = o.pedirRedibujo(A.DUENO);
    ok(rd1 && rd1.en === 0 && rd2 && nrd === 1 && conVr.vr > 0 && o.versionesRedibujo().dlx === conVr.vr && rd3.limite
      && o.pedirRedibujo('100000099') === null,
    'el redibujo a pedido: pedir dos veces es un pedido, «listo» le pone la versión a /persona, y con el tope del día no se pide más',
    JSON.stringify([rd1, rd2, nrd, conVr.vr, rd3]));
    // 👥 la imagen de su tarjeta de crew (27/12/2026): llega con «listo» y /persona la lleva mientras la elija y la crew la tenga a la vista
    {
      const { desdePlantilla } = await import('./crew_carta.js');
      const eds = (n) => o.sql.exec('UPDATE crew_miembros SET ed = ? WHERE k = ?', n, 'dlx');
      const cr = () => JSON.parse(o.persona('p:dlx')).cr;
      o.sql.exec("INSERT INTO crews (id, nombre, norm, creada, t, carta) VALUES ('CrewImg', 'CrewImg', 'crewimg', 1, 1, ?)", JSON.stringify(desdePlantilla('clasica', 'liga')));
      const antesM = o.sql.exec("SELECT * FROM crew_miembros WHERE k = 'dlx'").toArray()[0];
      o.sql.exec("DELETE FROM crew_miembros WHERE k = 'dlx'");
      for (const k of ['dlx', 'ci1', 'ci2', 'ci3', 'ci4']) o.sql.exec("INSERT INTO crew_miembros (k, crew, rol, desde) VALUES (?, 'CrewImg', 'miembro', 1)", k);
      const r1 = o.redibujoListo({ quienes: [], crews: { dlx: { crew: 'CrewImg', sello: '0123456789im' }, malo: { crew: 'CrewImg', sello: 'x' } } });
      // 🔌 por la ruta de verdad: nace apagada, y apagada no se la lleva ni quien la eligió
      const llave = async (accion) => (await o.fetch(new Request('https://avisos/crews-carta', { method: 'POST', body: JSON.stringify({ accion }) }))).json();
      eds(1); const nace = (await llave('estado')).on, cerrada = cr(); eds(0);
      const abre = (await llave('prender')).on;
      const sin = cr(); eds(1); const con = cr();
      await llave('apagar'); const otra = cr(); eds(0); await llave('prender'); const vuelve = cr();
      ok(nace === false && cerrada === undefined && abre === true && otra === undefined && r1.n === 1 && sin === undefined && con === '0123456789im' && vuelve === undefined, 'la imagen de su tarjeta de crew: /persona la lleva sólo si la eligió',
        JSON.stringify([r1, sin, con, vuelve]));
      o.sql.exec("DELETE FROM crew_miembros WHERE crew = 'CrewImg'"); o.sql.exec("DELETE FROM crews WHERE id = 'CrewImg'"); o.sql.exec('DELETE FROM crew_img');
      if (antesM) o.sql.exec('INSERT INTO crew_miembros (k, crew, rol, quien, desde) VALUES (?, ?, ?, ?, ?)', antesM.k, antesM.crew, antesM.rol, antesM.quien, antesM.desde);
    }
    // 🃏 la carta principal (26/10/2026): una de las cuatro o vacía; otra cosa no
    const cp1 = o.cartaPrincipal({ quien: '100000041', carta: 'pais' });
    const cp2 = o.cartaPrincipal({ quien: '100000041', carta: 'trucha' });
    const cp3 = o.cartaPrincipal({ quien: '100000041', carta: '' });
    ok(cp1.principal === 'pais' && cp2.error && cp3.principal === '' && typeof o.cartasPrincipales() === 'object',
      'la carta principal: una de las cuatro, «Automático» la borra y otra cosa no vale', JSON.stringify([cp1.principal, cp2, cp3.principal]));
    // 🗂️ las sanciones activas y 📊 los números del propio Dashboard
    const sa = o.sancionesActivas(Date.now());
    o.dashMed('deshacer', 1); o.dashMed('deshacer', 1);
    const dm = o.dashMedResumen(Date.now());
    ok(sa.primerizo > Date.now() && dm.deshacer === 2 && dm.reportes && dm.reportes.n >= 1,
    'las sanciones en pie por perfil, y los números del Dashboard (lo que tarda un reporte, los deshacer)', JSON.stringify([sa, dm]));
    // ✅ Decidir en el Dashboard (13/10/2026, «Sí, con Reportes»)
    const PS = [{ id: 'n1', tipo: 'Nombre desconocido', sec: 'COPA · FFA · 07/10', que: '¿Quién es ZORRO?', pistas: '—',
      opciones: ['Es alguien nuevo', 'Es un troll (no cuenta)'], link: 'javascript:x', libre: true },
    { id: 'b1', tipo: 'Batalla sin ganador', sec: 'COPA', que: '¿Quién ganó?', pistas: '', opciones: ['Ganó A', 'Ganó B'], link: '' }];
    const VR = A.validarRespuestaDecidir;
    ok(VR({ id: 'n1', r: 'Es Zorrito' }, PS).r === 'Es Zorrito' && VR({ id: 'b1', r: 'Es Zorrito' }, PS).error
      && VR({ id: 'b1', r: 'Ganó B', nota: 'lo dijo el org' }, PS).nota === 'lo dijo el org' && VR({ id: 'zz', r: 'Ganó B' }, PS).error
      && VR({ id: 'b1', r: 'Ganó <b>' }, PS).error && VR({ id: 'n1', borrar: true }, PS).borrar,
    '✅ Decidir: una de las opciones, o «Es <nombre>» sólo en las de nombre; sin HTML, y una pregunta que ya no está no se contesta');
    const de1 = o.decidirEstados({ preguntas: PS });
    const dd1 = o.duenoDecidir({ id: 'b1', r: 'Ganó A' });
    const dd2 = o.duenoDecidir({ id: 'n1', r: 'Es Zorrito', nota: 'su cuenta es zorrito_' });
    const ciclo1 = o.decidirCiclo();
    // 🧮 lo que paga cada respuesta, cuándo se cierra sola y la sugerencia del bot pasan; lo raro, no
    const def = o.decidirEstados({ preguntas: [Object.assign({ efectos: { 'Ganó A': [['A', 2000], ['B', 'x']], mal: 'no' }, igual: true,
      vence: 123, sug: 'Ganó A' }, PS[0])] });
    const pef = (o.leer('decidir_preguntas') || {}).preguntas[0];
    ok(def.ok && pef.efectos['Ganó A'][0][1] === 2000 && pef.efectos['Ganó A'][1][1] === 0 && !('mal' in pef.efectos) && pef.igual
      && pef.vence === 123 && pef.sug === 'Ganó A', 'las preguntas guardan qué paga cada respuesta, cuándo vencen y la sugerencia', JSON.stringify(pef));
    // 🏆 de qué liga es (hay dos «FMS España») y la pregunta entera, sin cortar donde dice qué hace cada respuesta (29/12/2026)
    o.decidirEstados({ preguntas: [Object.assign({}, PS[0], { liga: 'lkr-fms-espana', que: 'a'.repeat(700) }), Object.assign({}, PS[1], { liga: '<b>' })] });
    const pl2 = (o.leer('decidir_preguntas') || {}).preguntas;
    ok(pl2[0].liga === 'lkr-fms-espana' && pl2[0].que.length === 700 && pl2[1].liga === '', 'cada pregunta dice de qué liga es, y no llega cortada');
    o.decidirEstados({ preguntas: PS });
    o.decidirEstados({ preguntas: PS.slice(0, 1) });     // la b1 se aplicó: ya no está
    const ciclo2 = o.decidirCiclo();
    ok(de1.n === 2 && dd1.ok && dd2.decidir.preguntas[0].link === '' && ciclo1.respuestas.b1.r === 'Ganó A'
      && ciclo1.respuestas.n1.nota === 'su cuenta es zorrito_' && !ciclo2.respuestas.b1 && ciclo2.respuestas.n1
      && o.duenoDecidir({ id: 'b1', r: 'Ganó A' }).error,
    '✅ Decidir: el ciclo publica, Dlx contesta, el ciclo lo lee, y lo de una pregunta que se cerró se va',
    JSON.stringify([ciclo1, ciclo2]));
    // 🔎 el grupo y la importancia llegan al Dashboard, y 🤖 lo que se resolvió solo se puede deshacer (13/10/2026)
    o.decidirEstados({ preguntas: [Object.assign({ grupo: '🏆 Evento', imp: 'alta' }, PS[0]), Object.assign({ imp: 'urgente' }, PS[1])],
      solas: [{ id: 's1', tipo: 'Evento dudoso', sec: '#463', que: 'ESCALA', r: 'Está bien así', regla: 'R1', porque: 'el #463 se sacó', t: 5 }] });
    const dsh = o.decidirDueno();
    const malo = o.duenoDecidir({ id: 'zz', deshacer: true });
    const bien = o.duenoDecidir({ id: 's1', deshacer: true });
    ok(dsh.preguntas[0].grupo === '🏆 Evento' && dsh.preguntas[0].imp === 'alta' && dsh.preguntas[1].imp === ''
      && dsh.solas.length === 1 && dsh.solas[0].regla === 'R1' && malo.error && bien.ok
      && o.decidirCiclo().deshacer.includes('s1') && bien.decidir.deshacer.includes('s1'),
    '✅ Decidir: el grupo y la importancia pasan (sólo alta, media o baja), y lo que una regla resolvió se deshace y el ciclo se entera',
    JSON.stringify([dsh.preguntas, malo, o.decidirCiclo()]));
    // 🔑 deshacer POR ENTRADA (20/11/2026): R21 contestó «LARRIX🇦🇷» como Terry en el #619 (fila 1293) y en el #620 (fila
    // 1600), con el mismo id de pregunta. Deshacer la del #620 no toca la del #619 (`decidir.clave_sola()`)
    o.decidirEstados({ preguntas: PS, solas: [
      { id: '80dfbe776a', k: '80dfbe776a:1293', tipo: 'Nombre desconocido', sec: '#619', que: 'LARRIX', r: 'Es Terry (en este evento)', regla: 'R21', porque: 'x', t: 5 },
      { id: '80dfbe776a', k: '80dfbe776a:1600', tipo: 'Nombre desconocido', sec: '#620', que: 'LARRIX', r: 'Es Terry (en este evento)', regla: 'R21', porque: 'x', t: 6 },
      { id: 'otra', k: '<b>:1', tipo: 'x', t: 7 }] });
    const k620 = o.duenoDecidir({ id: '80dfbe776a', k: '80dfbe776a:1600', deshacer: true });
    const kMala = o.duenoDecidir({ id: '80dfbe776a', k: '80dfbe776a:9', deshacer: true });
    const des20 = o.decidirCiclo().deshacer;
    const so20 = o.decidirDueno().solas;
    ok(k620.ok && kMala.error && des20.includes('80dfbe776a:1600') && !des20.includes('80dfbe776a:1293') && !des20.includes('80dfbe776a')
      && so20[0].k === '80dfbe776a:1293' && so20[2].k === '' && VR({ id: '80dfbe776a', k: '80dfbe776a:1293', deshacer: true }, PS, so20).k === '80dfbe776a:1293',
    '✅ Decidir: deshacer va por la entrada (`k`): la del #620 no se lleva la del #619, una clave que no está no vale, y una clave rara no pasa',
    JSON.stringify([k620, kMala, des20, so20]));
    // 🏷️ los roles de la página (13/10/2026)
    const VRol = A.validarRol;
    ok(VRol({ id: '100000031', rol: 'asistente', si: true }).rol === 'asistente' && VRol({ id: '100000031', rol: 'owner', si: true }).error
      && VRol({ id: 'x', rol: 'admin', si: true }).error && VRol({ id: '100000031', rol: 'admin' }).error
      && VRol({ id: '100000031', rol: 'staff', si: null }).si === null,
    'los roles a mano: cualquiera menos Owner, y con sí, no o «como sale solo»');
    o.rolesEstados({ dir: [{ k: 'konan', n: 'Konan 🇦🇷', id: '100000031', a: { competidor: [] } },
      { k: 'catarsis', n: 'Catarsis 🇦🇷', id: '100000032', a: { socio: ['URBF'], staff: ['URBF'], competidor: [] } },
      { k: 'dlx', n: 'DLX 🇺🇸', id: A.DUENO, a: { socio: ['DRA', 'FFA'] } }] });
    o.duenoRol({ id: '100000031', rol: 'asistente', si: true });
    o.duenoRol({ id: '100000032', rol: 'staff', si: false });
    const rr = o.roles().r;
    const rd = o.duenoRol({ id: '100000032', rol: 'staff', si: null });
    ok(JSON.stringify(rr.konan) === JSON.stringify([['asistente'], ['competidor']])
      && JSON.stringify(rr.catarsis) === JSON.stringify([['socio', ['URBF']], ['competidor']])
      && rr.dlx[0][0] === 'owner' && rd.roles.hist.length === 3 && rd.roles.hist[0].n === 'Catarsis 🇦🇷'
      && JSON.stringify(o.roles().r.catarsis) === JSON.stringify([['socio', ['URBF']], ['staff', ['URBF']], ['competidor']]),
    'los roles: los que salen solos, lo que pone o saca Dlx encima, Owner sólo Dlx, y el historial', JSON.stringify(rr));
    // 🏛️ el dueño puesto a mano (`socios_duenos`) también lleva el emblema de Socio: Drako de FFA (01/12/2026)
    const ajAntes = o.leer('ajustes_dueno');
    o.guardar('ajustes_dueno', Object.assign({}, ajAntes || {}, { socios_duenos: { FFA: ['100000031'] } }));
    o._roles = null;
    const rs = o.roles().r;
    o.guardar('ajustes_dueno', ajAntes || {});
    o._roles = null;
    ok(JSON.stringify(rs.konan) === JSON.stringify([['asistente'], ['socio', ['FFA']], ['competidor']])
      && JSON.stringify(rs.catarsis) === JSON.stringify([['socio', ['URBF']], ['staff', ['URBF']], ['competidor']]),
    'el dueño puesto a mano en el Dashboard lleva el emblema de Socio de ese servidor', JSON.stringify([rs.konan, rs.catarsis]));
    // 🖼️ tu fondo (13/10/2026): con el nivel del Pase, se ve recién aprobado, y elegís dónde
    const enR2 = {};
    o.env.CARTAS = { put: async (k, b) => { enR2[k] = b.length; }, delete: async (k) => { delete enR2[k]; } };
    const webp = Buffer.from([0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0, 0, 0]).toString('base64');
    const sinNivel = await o.fondo({ quien: '100000051', de: 'nadie', img: webp });
    const falsa = await o.fondo({ quien: A.DUENO, de: 'dlx', img: Buffer.from('hola mundo, no soy imagen').toString('base64') });
    const sub = await o.fondo({ quien: A.DUENO, de: 'dlx', img: webp, pagina: false });
    const antes = o.fondos().f;
    const ap = await o.duenoFondo({ quien: A.DUENO, si: true });
    const despues = o.fondos().f;
    const aj = await o.fondo({ quien: A.DUENO, de: 'dlx', perfil: false, pagina: true });
    const borr = await o.fondo({ quien: A.DUENO, borrar: true });
    ok(sinNivel.error === 'premium' && sinNivel.falta === A.FONDO_NIVEL && falsa.error === 'no es una imagen'
      && sub.fondo.estado === 'revisar' && sub.fondo.pend.includes('/fondos/') && !sub.fondo.pagina && !antes.dlx
      && ap.ok && despues.dlx && despues.dlx[1] === 1 && despues.dlx[2] === 0 && aj.fondo.perfil === false && aj.fondo.pagina === true
      && borr.fondo === null && Object.keys(enR2).length === 0,
    'tu fondo: pide el nivel del Pase y que sea una imagen de verdad, se ve recién aprobado, eliges dónde, y quitarlo lo borra de R2',
    JSON.stringify([sinNivel, falsa, sub, despues, enR2]));
    // 🖼️ TUS FONDOS POR LUGAR (17/11/2026): cualquiera elige la bandera o su servidor sin subir nada; `mia` en el VS en
    // vivo va con su imagen; lo que no existe no se guarda; quitar la imagen deja lo elegido
    o._fondos = null;
    const sinImg = await o.fondo({ quien: '100000052', de: 'ana2', lugares: { perfil: 'bandera', vs: 'servidor', vivo: 'servidor', esc: 'xx', ficha: 'auto', otro: 'mia' } });
    const mapa1 = o.fondos().f.ana2;
    o._fondos = null;
    // la imagen, puesta a mano: subirla contaría en el registro del filtro, que mide la prueba de abajo
    o.sql.exec("INSERT INTO fondos (quien, k, estado, url, pend, perfil, pagina, motivo, t, subidas) VALUES (?, 'dlx', 'ok', ?, '', 1, 0, '', 1, '')",
      A.DUENO, 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/fondos/' + 'ab'.repeat(12) + '.webp');
    const conImg = await o.fondo({ quien: A.DUENO, de: 'dlx', lugares: { vivo: 'mia', esc: 'mia' } });
    o._fondos = null;
    const vivoDlx = o.fondoVivo('dlx'), vivoAna = o.fondoVivo('ana2'), vivoNadie = o.fondoVivo('nadie');
    const sinPrem = o.puedeFondo('100000052');
    const quita = await o.fondo({ quien: A.DUENO, borrar: true });
    o._fondos = null;
    const mapa2 = o.fondos().f.dlx;
    const vsLado = await (async () => { o._fondos = null; await o.fondo({ quien: '100000052', de: 'ana2', lugares: { vivo: 'bandera' } }); o._fondos = null;
      const r = o.vsEncolar({ canal: '123456', msg: '99', a: { n: 'Ana', k: 'ana2' }, b: { n: 'Otro', k: 'nadie' } });
      return JSON.parse(o.sql.exec('SELECT datos FROM vs_cola WHERE id = ?', r.id).toArray()[0].datos); })();
    ok(sinImg.ok && sinImg.fondo === null && JSON.stringify(sinImg.lugares) === JSON.stringify({ perfil: 'bandera', vs: 'servidor' })
      && mapa1 && mapa1[0] === '' && mapa1[3].perfil === 'bandera' && !('vivo' in mapa1[3])
      && conImg.lugares.vivo === 'mia' && /\/fondos\//.test(vivoDlx) && vivoAna === '' && vivoNadie === ''
      && !sinPrem.si && sinPrem.prem === false
      && quita.fondo === null && quita.lugares.vivo === 'mia' && mapa2 && mapa2[0] === '' && mapa2[3].vivo === 'mia'
      && vsLado.a.fondo === 'bandera' && vsLado.b.fondo === '',
    'tus fondos por lugar: sin imagen se elige bandera o servidor, mia va en el VS en vivo, lo inventado no entra, quitar la imagen deja lo elegido',
    JSON.stringify([sinImg, mapa1, conImg.lugares, vivoDlx, sinPrem, quita, mapa2, vsLado.a, vsLado.b]));
    // 🎯 DÓNDE CAE LA PORTADA (28/11/2026, Drako): `[x, y]` en %, de 0 a 100, lo que falta es 50; lo que no es un número o se
    // sale del rango no entra (tampoco lo que el Worker marca como 'mal'), y guardarla no toca lo elegido en cada lugar
    o._fondos = null;
    const pMal = [await o.fondo({ quien: '100000052', de: 'ana2', pos: [120, 30] }), await o.fondo({ quien: '100000052', de: 'ana2', pos: 'arriba' }),
      await o.fondo({ quien: '100000052', de: 'ana2', pos: 'mal' }), await o.fondo({ quien: '100000052', de: 'ana2', pos: [-1, 50] })];
    const pOk = await o.fondo({ quien: '100000052', de: 'ana2', pos: [20.4, 80] });
    o._fondos = null;
    const pMapa = o.fondos().f.ana2;
    const pParcial = await o.fondo({ quien: '100000052', de: 'ana2', pos: { y: 10 } });
    const pNuevo = await o.fondo({ quien: '100000053', de: 'ana3', pos: [0, 100] });
    const pPuras = [A.posFondo([0, 100]), A.posFondo([NaN, 2]), A.posFondo(['50', 'x']), A.posFondo(null), A.posFondo([]), A.posGuardada('7,93'), A.posGuardada('')];
    ok(pMal.every((x) => x.error === 'posición') && pOk.ok && JSON.stringify(pOk.pos) === '[20,80]' && pOk.lugares.vivo === 'bandera'
      && pMapa && JSON.stringify(pMapa[4]) === '[20,80]' && pMapa[3].vivo === 'bandera'
      && JSON.stringify(pParcial.pos) === '[50,10]' && pNuevo.ok && JSON.stringify(pNuevo.pos) === '[0,100]' && pNuevo.fondo === null
      && JSON.stringify(pPuras) === JSON.stringify([[0, 100], null, null, null, [50, 50], [7, 93], null])
      && o.fondoDe('100000051').pos === null,
    'tu portada: la posición va de 0 a 100 (lo que falta es 50), lo que no vale no entra, se guarda sin tocar los lugares y viaja en fondos()',
    JSON.stringify([pMal, pOk, pMapa, pParcial, pNuevo, pPuras]));
    // ⚠️ los lugares y sus opciones viven también en web/src/fondos.js (`LUGARES`): si se separan, la página ofrece algo
    // que el objeto no guarda (o al revés)
    const webF = readFileSync(join(aqui, '..', 'web', 'src', 'fondos.js'), 'utf8');
    const enWeb = {};
    for (const m of webF.matchAll(/\['(\w+)', '[^']*', '[^']*', \[([^\]]*)\]/g)) enWeb[m[1]] = m[2].split(',').map((x) => x.trim().replace(/'/g, ''));
    // 🛡️ el nivel de «Tu crew» (25/11/2026) también está en web/src/pase.js
    const webP = readFileSync(join(aqui, '..', 'web', 'src', 'pase.js'), 'utf8');
    const nCrew = Number((/NIVEL_FONDO_CREW = (\d+)/.exec(webP) || [])[1]);
    ok(nCrew === A.FONDO_CREW_NIVEL && A.LUGARES_FONDO.fila.includes('crew'), 'tus fondos: «Tu crew» se abre en el mismo nivel del Pase en el objeto y en la página',
      JSON.stringify([nCrew, A.FONDO_CREW_NIVEL]));
    ok(JSON.stringify(enWeb) === JSON.stringify(A.LUGARES_FONDO), 'tus fondos: los lugares y sus opciones son los mismos en el objeto y en la página',
      JSON.stringify([enWeb, A.LUGARES_FONDO]));
    // 💬 LOS CHATS GENERALES (17/11/2026, bot/chats.py): lo que importa se suma sin repetir, queda lo de 30 días, lo inventado
    // no entra, y el interruptor del socio es un sí o no
    const ahoraC = Date.now();
    const m1 = { sv: 'FFA', g: '123456', c: '234567', id: '345678', autor: '456789', n: 'Ana', k: 'ana', t: ahoraC, texto: 'evento falso', motivo: 'evento falso' };
    const c1 = o.chatsCiclo({ dia: '2026-11-17', por_sv: { FFA: { msgs: 40, marcados: 1 } }, marcados: [m1, { sv: 'ffa', id: 'x' }] });
    const c2 = o.chatsCiclo({ dia: '2026-11-18', por_sv: {}, marcados: [m1, Object.assign({}, m1, { id: '345679', t: ahoraC - 40 * 86400000 })] });
    const enChats = o.leer('chats');
    ok(c1.ok && c1.marcados === 1 && c2.ok && c2.marcados === 1 && enChats.marcados[0].texto === 'evento falso' && enChats.dia === '2026-11-18'
      && o.chatsCiclo({ marcados: 'no' }).error && A.socioAjusteValido('leer_chat', false) === false && A.socioAjusteValido('leer_chat', 'no') === undefined
      && A.CFG_BASE.leer_chat === true,
    'los chats: lo que importa se suma sin repetir, se van los de más de 30 días, lo inventado no entra, y el interruptor es sí o no',
      JSON.stringify([c1, c2, enChats]));
    await o.fondo({ quien: A.DUENO, de: 'dlx', lugares: {} });
    o.sql.exec("DELETE FROM fondos WHERE quien IN (?, ?)", '100000052', A.DUENO);
    o._fondos = null;
    // 🛡️ el filtro automático (13/10/2026): limpio se ve ya, con algo que no va no entra, y lo dudoso espera revisión
    const LF = A.leerFiltro;
    const linea = (o2) => A.FILTRO_CATEGORIAS.map((k) => k + '=' + (o2[k] || 'no')).join(' ');
    ok(LF(linea({})).v === 'ok' && LF(linea({ SEXUAL: 'yes' })).v === 'no' && LF(linea({ GORE: 'yes' })).si[0] === 'GORE'
      && LF(linea({ HATE: 'maybe' })).v === 'revisar' && LF(linea({ DRUGS: 'yes' })).v === 'revisar'
      && LF('I cannot help with that').v === 'revisar' && LF('SEXUAL=no GORE=no').v === 'revisar'
      && LF('SEXUAL: No, GORE: no, VIOLENCE=no HATE=no DRUGS=no PERSONAL=YES').v === 'no',
    'el filtro: todo «no» pasa, un «sí» en lo que no va frena, «quizás» o drogas a revisar, y sin las seis respuestas, a revisar');
    let contesta = linea({});
    o.env.AI = { run: async () => { if (contesta === null) throw new Error('la IA no anda'); return { response: contesta }; } };
    const limpio = await o.fondo({ quien: A.DUENO, de: 'dlx', img: webp });
    const yaSeVe = o.fondos().f.dlx;
    contesta = linea({ SEXUAL: 'yes' });
    const frenado = await o.fondo({ quien: A.DUENO, de: 'dlx', img: webp });
    const r2Frenado = Object.keys(enR2).length;
    contesta = linea({ GORE: 'maybe' });
    const dudoso = await o.fondo({ quien: A.DUENO, de: 'dlx', img: webp });
    await o.duenoFondo({ quien: A.DUENO, si: false });
    contesta = null;
    const sinIA = await o.fondo({ quien: A.DUENO, de: 'dlx', img: webp });
    await o.duenoFondo({ quien: A.DUENO, si: false });
    const fd = o.filtroDueno();
    const quitado = await o.duenoFondo({ quien: A.DUENO, si: false, motivo: 'No va' });
    const tras = o.fondos().f.dlx;
    delete o.env.AI;
    await o.fondo({ quien: A.DUENO, borrar: true });
    ok(limpio.filtro === 'ok' && limpio.fondo.estado === 'ok' && !limpio.fondo.pend && yaSeVe && yaSeVe[0] === limpio.fondo.url
      && frenado.error === 'filtro' && frenado.cats[0] === 'SEXUAL' && r2Frenado === 1
      && dudoso.filtro === 'revisar' && dudoso.fondo.pend && dudoso.fondo.url === limpio.fondo.url
      && sinIA.filtro === 'revisar' && fd.cuenta.ok === 1 && fd.cuenta.no === 1 && fd.cuenta.revisar === 3
      && fd.vivos.length === 1 && fd.frenados[0].si[0] === 'SEXUAL'
      && quitado.ok && !tras && Object.keys(enR2).length === 0,
    'el filtro en el objeto: limpio se ve sin esperar, frenado no guarda nada, dudoso o sin IA a revisar, y lo que pasó se puede quitar',
    JSON.stringify([limpio, frenado, dudoso, sinIA, fd, enR2]));
    // 📸 tu foto de tarjeta (13/10/2026): con el nivel, una por carta, una por semana, y con el filtro
    const enR2f = {};
    o.env.CARTAS = { put: async (k, b) => { enR2f[k] = b.length; }, delete: async (k) => { delete enR2f[k]; },
      get: async (k) => (enR2f[k] ? { arrayBuffer: async () => new Uint8Array(Buffer.from(webp, 'base64')).buffer } : null) };
    o.env.FOTOS_SAL = 'sal'; o.env.TEMPORADA = 't1';
    let resp = linea({});
    o.env.AI = { run: async () => ({ response: resp }) };
    const sinNivelF = await o.fotoCarta({ quien: '100000051', de: 'nadie', img: webp, cartas: ['temporada'] });
    const sinPerfil = await o.fotoCarta({ quien: '100000051', de: '', img: webp, cartas: ['temporada'] });
    const P0 = o.puedeFotoCarta;
    o.puedeFotoCarta = () => ({ si: true, nivel: 15, falta: 15 });
    const f1 = await o.fotoCarta({ quien: '100000052', de: 'konan', img: webp, cartas: ['temporada', 'servidor'] });
    const k1 = Object.keys(enR2f).sort();
    const f2 = await o.fotoCarta({ quien: '100000052', de: 'konan', img: webp, cartas: ['servidor'] });
    const f3 = await o.fotoCarta({ quien: '100000052', de: 'konan', borrar: ['servidor'] });
    const k3 = Object.keys(enR2f).sort();
    const f4 = await o.fotoCarta({ quien: '100000052', de: 'konan', img: webp, cartas: ['servidor'] });
    resp = linea({ SEXUAL: 'maybe' });
    const f5 = await o.fotoCarta({ quien: '100000052', de: 'konan', img: webp, cartas: ['pais'] });
    const pendF = o.fotosCartaDueno();
    const ap5 = await o.duenoFotoCarta({ quien: '100000052', si: true });
    const k5 = Object.keys(enR2f).sort();
    resp = linea({ GORE: 'yes' });
    const f6 = await o.fotoCarta({ quien: '100000052', de: 'konan', img: webp, cartas: ['competitivo'] });
    const vivosF = o.filtroDueno().vivos.filter((x) => x.tipo === 'foto');
    const quitarF = await o.duenoFotoCarta({ quien: '100000052', si: false, motivo: 'No va' });
    const k7 = Object.keys(enR2f);
    o.puedeFotoCarta = P0;
    delete o.env.AI;
    ok(sinNivelF.error === 'nivel' && sinNivelF.falta === A.FOTO_CARTA_NIVEL && sinPerfil.error === 'sin_perfil' && f1.filtro === 'ok'
      && JSON.stringify(k1) === JSON.stringify(['fotos/sal-t1/konan@servidor.webp', 'fotos/sal-t1/konan@temporada.webp'])
      && f1.cartas.temporada.estado === 'ok' && f1.cartas.temporada.url.endsWith('/fotos/sal-t1/konan@temporada.webp')
      && f2.error === 'semana' && f2.cartas[0] === 'servidor' && f3.cartas.servidor.estado === ''
      && JSON.stringify(k3) === JSON.stringify(['fotos/sal-t1/konan@temporada.webp']) && f4.error === 'semana'
      && f5.filtro === 'revisar' && f5.cartas.pais.pend.includes('/pendientes/') && !k3.includes('fotos/sal-t1/konan@pais.webp')
      && pendF.length === 1 && pendF[0].cartas[0] === 'pais' && ap5.ok && k5.includes('fotos/sal-t1/konan@pais.webp')
      && !k5.some((k) => k.startsWith('pendientes/')) && f6.error === 'filtro' && f6.cats[0] === 'GORE'
      && vivosF.length === 1 && vivosF[0].cartas.length === 2 && quitarF.ok && k7.length === 0
      && A.claveFoto({ FOTOS_SAL: 'x', TEMPORADA: 't1' }, 'konan') === 'fotos/x-t1/konan.webp'
      && A.claveFoto({}, 'konan', 'pais') === 'fotos/t1/konan@pais.webp',
    'tu foto de tarjeta: pide el nivel y tu perfil, va en las cartas que eliges, una por semana (también después de volver a la de Discord), la dudosa espera afuera de las caras, la frenada no entra, y se puede quitar',
    JSON.stringify([sinNivelF, f1, f2, f3, f4, f5, pendF, ap5, k5, f6, vivosF, k7]));
    // 🛡️ anti-doxeo: una imagen con metadatos (la ubicación, la cámara) no entra (13/10/2026)
    const TM = A.tieneMetadatos;
    const riff = (chunks) => {
      const cuerpo = Buffer.concat(chunks.map(([t, n]) => Buffer.concat([Buffer.from(t), Buffer.from([n, 0, 0, 0]), Buffer.alloc(n + (n & 1))])));
      return new Uint8Array(Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP'), cuerpo]));
    };
    const jpg = (segs) => new Uint8Array(Buffer.concat([Buffer.from([0xFF, 0xD8]),
      ...segs.map(([m, n]) => Buffer.concat([Buffer.from([0xFF, m, 0, n + 2]), Buffer.alloc(n)])), Buffer.from([0xFF, 0xDA, 0, 2])]));
    const png = (chunks) => new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
      ...chunks.map(([t, n]) => Buffer.concat([Buffer.from([0, 0, 0, n]), Buffer.from(t), Buffer.alloc(n + 4)]))]));
    ok(!TM(riff([['VP8 ', 10]])) && TM(riff([['VP8X', 10], ['VP8 ', 10], ['EXIF', 6]])) && TM(riff([['VP8 ', 9], ['XMP ', 4]]))
      && !TM(jpg([[0xE0, 14], [0xDB, 4]])) && TM(jpg([[0xE0, 14], [0xE1, 20]])) && TM(jpg([[0xFE, 5]]))
      && !TM(png([['IHDR', 13], ['IDAT', 8], ['IEND', 0]])) && TM(png([['IHDR', 13], ['tEXt', 8], ['IEND', 0]])),
    'anti-doxeo: un webp, un jpeg o un png con EXIF, XMP o texto adentro no entra; el limpio, sí');
    // 🧽 …pero se le SACAN en vez de rechazarla (19/10/2026: el JPEG que arma Safari trae un Exif suyo y a todo iPhone y
    // iPad se le frenaba el logo de la crew, el fondo y la foto de tarjeta)
    const LM = A.limpiarMetadatos;
    const jx = jpg([[0xE0, 14], [0xE1, 20], [0xDB, 4], [0xFE, 5]]), jl = LM(jx);
    const wx = riff([['VP8X', 10], ['VP8 ', 10], ['EXIF', 6], ['XMP ', 3]]);
    wx[20] = 0x0C | 0x10;
    const wl = LM(wx);
    const tamW = wl[4] | (wl[5] << 8) | (wl[6] << 16) | (wl[7] << 24);
    const px = png([['IHDR', 13], ['tEXt', 8], ['IDAT', 8], ['iTXt', 3], ['IEND', 0]]), pl = LM(px);
    const jpgSano = jpg([[0xE0, 14], [0xDB, 4]]);
    ok(!TM(jl) && jl[0] === 0xFF && jl[1] === 0xD8 && jl.length === jx.length - 24 - 9 && jl[jl.length - 3] === 0xDA
      && !TM(wl) && tamW === wl.length - 8 && (wl[20] & 0x0C) === 0 && (wl[20] & 0x10) === 0x10
      && !TM(pl) && pl.length === px.length - 20 - 15 && String.fromCharCode(...pl.subarray(pl.length - 8, pl.length - 4)) === 'IEND'
      && LM(jpgSano).length === jpgSano.length && LM(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])).length === 13
      && LM(new Uint8Array([0xFF, 0xD8, 0x00, 0x00, 0, 0, 0, 0, 0, 0, 0, 0])) === null,
    'anti-doxeo: los metadatos se sacan (JPEG, webp con su marca en VP8X y el largo del RIFF, PNG) y la imagen queda sana; lo que no se entiende, no entra');
    // 🪪 la mención a los de las crews sin verificar (19/10/2026): por crew, con la mención a quien tiene cuenta y el
    // nombre a quien no, la fecha en hora del este, y partido si no entra en un mensaje de Discord
    const TSV = A.textosSinVerificar;
    const hastaSV = Date.UTC(2026, 9, 26, 22, 0);   // lun 26/10, 6 PM ET
    const sv1 = TSV([{ k: 'a', id: '800000001', crew: 'Fontana', hasta: hastaSV }, { k: 'b', n: 'Be_to', crew: 'Fontana', hasta: hastaSV },
      { k: 'c', id: '800000003', crew: 'KS', hasta: hastaSV }], 'https://x/cuenta/verificar');
    const sv2 = TSV([{ k: 'a', id: '800000001', crew: 'Fontana', hasta: hastaSV }], 'https://x');
    const muchos = TSV(Array.from({ length: 120 }, (_, i) => ({ k: 'k' + i, id: String(800000100 + i), crew: 'C' + (i % 40), hasta: hastaSV })), 'https://x');
    ok(sv1.length === 1 && sv1[0].texto.includes('**Fontana:** <@800000001>, Be\\_to') && sv1[0].texto.includes('**KS:** <@800000003>')
      && sv1[0].texto.includes('hasta el **lun 26/10**') && sv1[0].texto.includes('Tienen') && sv1[0].ids.join() === '800000001,800000003'
      && sv1[0].ks.join() === 'a,b,c' && sv2[0].texto.includes('Tiene hasta') && sv2[0].texto.includes('Está en una crew')
      && muchos.length > 1 && muchos.every((m) => m.texto.length <= 2000 && m.ids.length <= 100)
      && muchos.reduce((n, m) => n + m.ks.length, 0) === 120 && !TSV([], 'x').length,
    'crews sin verificar: por crew, menciona a quien tiene cuenta y nombra a quien no, la fecha en ET, y entra en Discord');
    // 🗳️ a quién votó el público (TAG 🗳️ FAVORITO DEL PÚBLICO, 19/10/2026)
    const FD = A.favoritoDe;
    ok(FD('Ana', 'Beto', 3, 1) === 'Ana' && FD('Ana', 'Beto', 1, 1) === '' && FD('Ana', 'Beto', 2, 2) === ''
      && FD('Ana', 'Beto', 1, 2, ['Cyn'], [4]) === 'Cyn' && FD('Ana, Eva', 'Beto', 5, 1) === '' && FD('Ana', 'Beto', 0, 0) === '',
    'favorito del público: el más votado con 3 votos o más, sin empate arriba y sin equipos');
    // 🔐 los permisos del Dashboard (13/10/2026)
    const PR = A.puedeRol;
    ok(PR(['owner'], 'roles') && !PR(['admin'], 'roles') && PR(['admin'], 'ajustes') && PR(['moderador'], 'reportes')
      && !PR(['asistente'], 'reportes') && PR(['asistente'], 'reportes_cerrar') && PR(['asistente'], 'fondos')
      && !PR(['moderador'], 'ajustes') && !PR([], 'panel') && !PR(['competidor', 'staff'], 'panel'),
    'qué puede cada rol: Owner todo, Admin todo menos Roles, Moderador corrige, Asistente sólo lo que no mueve puntos, los demás nada');
    // 🎛️ la tabla la cambia Dlx (11/11/2026): sólo roles del Dashboard y permisos que existen; «roles» nunca
    {
      const T0 = A.tablaPermisos(null), hoy = 1e12, vp = (x) => A.validarPersona({ id: '222222222222222222', si: [], no: [], ...x }, hoy), a = vp({ si: ['decidir'] }), b = vp({ no: ['reportes'], hasta: hoy + 5 });
      ok(a && a.si.includes('panel') && A.puedeRol([A.ROL_PERSONA], 'decidir', A.conPersona(T0, a, hoy)) && !A.puedeRol([A.ROL_PERSONA], 'ajustes', A.conPersona(T0, a, hoy)), 'a una persona se le da un permiso, y entra al Dashboard', '');
      ok(b && !A.puedeRol(['admin'], 'reportes', A.conPersona(T0, b, hoy)) && A.puedeRol(['admin'], 'reportes', A.conPersona(T0, b, hoy + 6)) && A.puedeRol(['admin'], 'ajustes', A.conPersona(T0, b, hoy)), 'o se le quita, hasta la fecha', '');
      ok(!vp({ si: ['roles'] }) && !vp({ si: ['decidir'], no: ['decidir'] }) && !vp({ hasta: hoy - 1 }) && !A.validarPersona({ id: A.DUENO || '1', si: [], no: [] }), 'dar roles es sólo de Dlx', '');
    }
    const TP = A.tablaPermisos, VP = A.validarPermisos;
    const tp = TP({ decidir: ['asistente', 'competidor'], roles: ['admin'], nada: ['admin'] });
    ok(JSON.stringify(tp.decidir) === '["asistente"]' && JSON.stringify(tp.roles) === '[]' && !tp.nada
      && PR(['asistente'], 'decidir', tp) && !PR(['moderador'], 'decidir', tp) && PR(['moderador'], 'reportes', tp)
      && VP({ decidir: ['asistente'] }) && !VP({ roles: ['admin'] }) && !VP({ decidir: ['staff'] }) && !VP([]) && !VP(null),
    'la tabla de permisos: lo que cambia Dlx gana, sin roles ni permisos inventados, y dar roles sigue siendo sólo del owner');
    o.duenoRol({ id: '100000061', rol: 'asistente', si: true });
    o.duenoRol({ id: '100000062', rol: 'moderador', si: true });
    o.duenoRol({ id: '100000063', rol: 'staff', si: true });
    o.rolesEstados({ dir: [{ k: 'mod', n: 'Mod Test', id: '100000061', a: {} }, { k: 'asis', n: 'Asis Test', id: '100000062', a: {} }] });
    const pm = o.panelDueno({ quien: '100000061', roles: o.rolesPanelDe('100000061') });
    const pa = o.panelDueno({ quien: '100000062', roles: o.rolesPanelDe('100000062') });
    const pd = o.panelDueno();
    o.sql.exec("INSERT INTO reportes (quien, llave, que, texto, t) VALUES ('100000071', '466', 'otro', 'x', ?)", Date.now() - 60000);
    const rid = o.sql.exec('SELECT MAX(id) AS id FROM reportes').toArray()[0].id;
    const rp2 = await o.duenoReporte(Object.assign(V({ id: rid, accion: 'listo' }), { por: '100000061' }));
    ok(JSON.stringify(o.rolesPanelDe('100000061')) === '["asistente"]' && o.rolesPanelDe('100000063').length === 0
      && JSON.stringify(o.rolesPanelDe(A.DUENO)) === '["owner"]'
      && pm.limitado && pm.permisos.includes('fondos') && !pm.permisos.includes('decidir') && pm.yo === 'Mod Test' && !pm.uso
      && pa.limitado && pa.permisos.includes('decidir') && pa.decidir && !pa.ajustes
      && !pd.limitado && pd.permisos.includes('roles') && pd.yo === ''
      && rp2.reportes.find((x) => x.id === rid).por === 'Mod Test',
    'el panel de cada rol: el Asistente y el Moderador ven sólo lo suyo, Dlx todo, y queda quién cerró cada reporte',
    JSON.stringify([pm.permisos, pa.permisos]));
  }
}

// 🔁 ASISTENTE Y MODERADOR, CON LOS NOMBRES DADOS VUELTA (11/11/2026): lo guardado de antes cambia de nombre una sola
// vez y cada uno conserva lo que podía
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 0));
    // lo que había antes del cambio: el de arriba se llamaba asistente y el de abajo moderador
    o.sql.exec('INSERT INTO roles_manual (quien, rol, si, t) VALUES (?, ?, 1, 1)', '200000001', 'asistente');
    o.sql.exec('INSERT INTO roles_manual (quien, rol, si, t) VALUES (?, ?, 1, 1)', '200000002', 'moderador');
    o.guardar('roles_hist', [{ id: '200000001', rol: 'asistente', si: true, t: 1 }]);
    const r1 = o.rolesPanelDe('200000001'), r2 = o.rolesPanelDe('200000002');
    o._rolesV2 = false;
    const r1b = o.rolesPanelDe('200000001');
    ok(JSON.stringify(r1) === '["moderador"]' && JSON.stringify(r2) === '["asistente"]' && JSON.stringify(r1b) === '["moderador"]'
      && A.puedeRol(r1, 'decidir') && !A.puedeRol(r2, 'decidir') && o.leer('roles_hist')[0].rol === 'moderador',
    'el cambio de nombre se hace una sola vez y cada uno sigue pudiendo lo mismo', JSON.stringify([r1, r2, r1b]));
    // 🎛️ y la tabla: Dlx le da «decidir» al Asistente, el panel lo muestra, y «lo de siempre» lo saca
    const c = o.duenoPermisos({ cambios: { decidir: ['admin', 'moderador', 'asistente'] }, por: A.DUENO });
    const pa = o.panelDueno({ quien: '200000002', roles: o.rolesPanelDe('200000002') });
    const malo = o.duenoPermisos({ cambios: { roles: ['admin'] } });
    const v = o.duenoPermisos({ siempre: true, por: A.DUENO });
    ok(c.ok && pa.permisos.includes('decidir') && malo.error && v.ok && !v.permisos.tabla.decidir.includes('asistente')
      && c.permisos.hist.length === 1 && v.permisos.hist.length === 2,
    'la tabla de permisos: Dlx la cambia, el panel la respeta, «roles» no se toca y se puede volver a lo de siempre');
    // 🎚️ qué llaves cuentan: queda pedido hasta que el ciclo dice que ya está, y pedir lo que ya es así no pide nada
    const VL = A.validarLlaveCuenta;
    ok(!VL({ clave: 'X', cuenta: false }).error === false && VL({ clave: 'COPA · FFA · 01/11', cuenta: 'si' }).error
      && VL({ clave: 'COPA · ffa · 01/11', cuenta: true }).error && VL({ clave: 'COPA · FFA · 01/11', cuenta: false, n: '567' }).n === '567',
    'validar «cuenta / no cuenta»: la clave de decisiones.json, con el servidor en mayúsculas y la fecha DD/MM');
    const l1 = o.duenoLlaveCuenta({ clave: 'COPA · FFA · 01/11', cuenta: false, por: A.DUENO });
    const c1 = o.llavesCiclo({ no_cuentan: [] });
    const c2 = o.llavesCiclo({ no_cuentan: ['COPA · FFA · 01/11'] });
    const l2 = o.duenoLlaveCuenta({ clave: 'COPA · FFA · 01/11', cuenta: false, por: A.DUENO });
    const l3 = o.duenoLlaveCuenta({ clave: 'COPA · FFA · 01/11', cuenta: true, por: A.DUENO });
    ok(l1.ok && l1.llaves_cuenta.pedidos['COPA · FFA · 01/11'] && Object.keys(c1.pedidos).length === 1 && !Object.keys(c2.pedidos).length
      && !Object.keys(l2.llaves_cuenta.pedidos).length && l3.llaves_cuenta.pedidos['COPA · FFA · 01/11'].cuenta === true
      && o.panelDueno().llaves_cuenta.no_cuentan.includes('COPA · FFA · 01/11'),
    'las llaves del Dashboard: el pedido espera al ciclo, el ciclo lo borra al aplicarlo y lo que ya es así no se pide');
    // 🌆 el fondo del VS: a R2, uno por servidor, el anterior se borra y se puede volver al de siempre
    const rDos = { puestos: [], borrados: [], async put(k) { this.puestos.push(k); }, async delete(k) { this.borrados.push(k); } };
    o.env.CARTAS = rDos;
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xda, 0, 8, 1, 1, 0, 0, 0x3f, 0, 0x12, 0xff, 0xd9]).toString('base64');
    const v1 = await o.duenoVsFondo({ sv: 'FFA', img: jpg, por: A.DUENO });
    const v2 = await o.duenoVsFondo({ sv: 'FFA', img: jpg, por: A.DUENO });
    const vNo = await o.duenoVsFondo({ sv: 'FFA', img: Buffer.from('hola').toString('base64') });
    const v3 = await o.duenoVsFondo({ sv: 'FFA', borrar: true });
    ok(v1.ok && /\/vs_fondos\/ffa-\d+\.jpg$/.test(v1.vs_fondos.FFA.url) && v2.ok && rDos.borrados.length === 2 && vNo.error
      && v3.ok && !v3.vs_fondos.FFA && rDos.puestos.length === 2,
    'el fondo del VS: se sube a R2, el anterior se borra, lo que no es imagen no entra y se vuelve al de siempre', JSON.stringify([v1, rDos]));
  }
}

// 🪪 EL MISMO NOMBRE, OTRA PERSONA (02/01/2027, Dlx: «hay muchos agus… lo que importa es el ID de Discord»): la #872 de
// Urban, con dos Agustín en la misma llave. Cada uno, por su bandera y por la cuenta que se anotó; nunca el Agus de siempre
{
  console.log('\n🪪 el mismo nombre, otra persona: manda la cuenta que se anotó\n');
  const AG = '400000000000000101', A51 = '400000000000000102', EI = '400000000000000103', DX = '400000000000000104';
  const I = { v: 1, n: { agus: AG, agustin: AG, agustin51k: A51, eidp: EI, agustinlareliquia: EI, dxg: DX },
    o: { [AG]: 'Agus', [A51]: 'AGUSTÍN51K', [EI]: 'EIDP' }, r: { URBF: { agustin: [A51, '🇨🇱'] } }, p: { agus: '🇦🇷', agustin: '🇦🇷' } };
  const de = (xs) => xs.map(([autor_id, texto]) => ({ autor_id, texto }));
  const ins = de([[A51, 'agustin51k🇨🇱'], [EI, 'Agustín la reliquia 🇺🇾'], [DX, 'agustin 🇨🇱'], [DX, 'forza 🇻🇪']]);
  const f = (ns, xs, sv = 'URBF') => JSON.stringify(A.fuertesDe(ns, xs, I, sv));
  const q = f(['AGUSTIN🇨🇱', 'AGUSTIN🇺🇾', 'PANCHOK🇨🇱', 'AGUSTIN'], ins);
  ok(q === JSON.stringify({ 'agustin|🇨🇱': A51, 'agustin|🇺🇾': EI }),
    'los dos en la misma llave: el chileno por la regla de Urban, el uruguayo por su cuenta; sin bandera no se sabe cuál', q);
  const q2 = f(['Agustin🇺🇾', 'AGUSTIN'], ins);
  ok(q2 === JSON.stringify({ 'agustin|🇺🇾': EI, 'agustin|': EI }), 'y si sólo está el uruguayo, «AGUSTIN» en semifinales es el mismo', q2);
  ok(f(['AGUSTIN🇺🇾'], de([[DX, 'agustin la reliquia 🇺🇾']])) === '{}' && f(['AGUSTIN🇺🇾'], []) === '{}',
    'quien anota a otro no dice quién es, y sin nadie anotado la regla de Urban no le da un uruguayo al chileno');
  ok(f(['AGUS🇺🇾', 'AGUSTIN🇺🇾'], ins, 'DDF') === JSON.stringify({ 'agustin|🇺🇾': EI }), '«AGUS» no es «Agustín la reliquia» si también está «AGUSTIN»');
  ok(f(['AGUSTIN🇺🇾'], [...ins, ...de([['999', 'Agustin 🇺🇾']])], 'FFA') === '{}', 'si alguien se anotó con el nombre exacto y esa bandera, el que sólo empieza igual no cuenta');
  ok(f(['AGUSTIN🇦🇷', 'AGUSTIN'], de([[EI, 'Agustín la reliquia 🇦🇷']]), 'FFA') === '{}' && f(['AGUSTIN'], [], 'URBF') === JSON.stringify({ 'agustin|': A51 }),
    'al de siempre no se le quita por uno de su mismo país; y en Urban, sin bandera, es el de Urban');

  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(x, ...ps) {
        const t = String(x).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const fila = (n, k, cc) => ({ n, k, cc, ovr: 60 });
    const kv = new Map([['turnos:nombres', JSON.stringify(I)], ['d:' + AG, 'agus'], ['d:' + A51, 'agustin51k'], ['dn:' + EI, 'eidp'],
      ['web:lobby', JSON.stringify({ tabla: [fila('Agus', 'agus', 'ar'), fila('AGUSTÍN51K', 'agustin51k', 'cl'), fila('EIDP', 'eidp', 'uy')], alias: { agustin: 'agus' } })]]);
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (g) => g() },
      blockConcurrencyWhile: async (g) => g() }, { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
    await new Promise((r) => setTimeout(r, 5));
    const T = Date.parse('2027-01-01T19:30:00Z');
    sql.exec("INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) VALUES ('72', '2', 'URBF', '777', 'x', ?, ?, ?, ?, '[]')", T - 60000, T,
      '# 100 SEGUIDORES\n`[ OCTAVOS ]`\n⌞AGUSTIN🇨🇱 ⌝   vs.  ⌞FORZA🇻🇪 ⌝\n⌞PANCHOK🇨🇱 ⌝   vs.  ⌞AGUSTIN🇺🇾 ⌝\n`[ CUARTOS ]`\n⌞FORZA🇻🇪 ⌝   vs.  ⌞PANCHOK🇨🇱 ⌝\n', T);
    ins.forEach((x, i) => sql.exec("INSERT INTO inscritos (id, canal, sv, autor, autor_id, pub, ed, texto) VALUES (?, '3', 'URBF', 'x', ?, ?, ?, ?)",
      'i' + i, x.autor_id, T - 30 * 60000, T - 30 * 60000, x.texto));
    await o.quienes(T);
    const g = o.leer('quien') || {}, u = (g.svs || {}).URBF || {};
    ok(u['agustin|🇨🇱'] === 'agustin51k' && u['agustin|🇺🇾'] === 'eidp' && g.ctas.URBF['agustin|🇺🇾'] === EI, 'el vigía lo sabe solo, con su perfil', JSON.stringify(g));
    const pub = JSON.stringify(o.vivo());
    ok(o.vivo().oficial.URBF['agustin|🇺🇾'] === 'EIDP' && ![AG, A51, EI, DX].some((x) => pub.includes(x)),
      'a la página va el nombre de la Liga y el perfil, nunca la cuenta');
    const dc = await o.datosCruce(T), buscar = o.buscarEn('URBF', dc), ids = o.idxEn('URBF', I.n);
    const g1 = A.genteChat('AGUSTIN🇺🇾', buscar, dc.tabla, ids)[0], g2 = A.genteChat('AGUSTIN🇨🇱', buscar, dc.tabla, ids)[0];
    ok(g1.n === 'EIDP' && g1.id === EI && g2.n === 'AGUSTÍN51K' && g2.id === A51, 'el bot en vivo nombra y menciona a cada uno', JSON.stringify([g1, g2]));
    ok(!ids.agustin && ids.eidp === EI && o.idxEn('FFA', I.n).agustin === AG && o.buscarEn('FFA', dc)('AGUSTIN') === 'agus',
      '«te toca» no llama al Agus que no está; en otro servidor, todo como siempre');
    // la página: la llave en vivo con su gente (`conOficiales()` y `quienVivo()` de bot/paginas/datos.js)
    const vm = await import('node:vm'), fs = await import('node:fs');
    const src = fs.readFileSync(new URL('./paginas/datos.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const trozo = (a) => { const i = src.indexOf('\nfunction ' + a + '('); return i < 0 ? '' : src.slice(i, src.indexOf('\n}\n', i) + 3).replace(/^(\nfunction \w+\([^\n]*\}\n)[\s\S]*$/, '$1'); };
    const c = { VIVO: JSON.parse(pub), kDe: (n) => (/agustin/i.test(n) ? 'agus' : '') };
    vm.createContext(c);
    vm.runInContext(['normNombre', 'normVivo', 'claveFuerte', 'quienVivo', 'conOficiales'].map(trozo).join('\n'), c);
    const L = vm.runInContext("conOficiales({ sv: 'URBF', rondas: [{ r: 'Octavos', b: [[['AGUSTIN🇨🇱', 'FORZA🇻🇪'], 'FORZA🇻🇪'], [['PANCHOK🇨🇱, AGUSTIN🇺🇾 (R)', 'FIN'], 'FIN']] }] })", c);
    ok(JSON.stringify(L.rondas[0].b) === JSON.stringify([[['AGUSTÍN51K🇨🇱', 'FORZA🇻🇪'], 'FORZA🇻🇪'], [['PANCHOK🇨🇱, EIDP🇺🇾 (R)', 'FIN'], 'FIN']])
      && vm.runInContext("quienVivo('URBF')('AGUSTIN🇺🇾')[0]", c) === 'eidp' && vm.runInContext("quienVivo('FFA')('AGUSTIN')[0]", c) === 'agus',
    'y la página dibuja a cada uno con su nombre de la Liga', JSON.stringify(L.rondas[0].b));
  }
}

// 🧹 «CON DATOS», MENOS DE GOLPE (Dlx, 12/10/2026, el General de Urban: «mucho spam… todo de golpe… no menciona a la
// gente»): el cruce menciona sin que suene, el resultado se le agrega a ESE mensaje y la final sale una sola vez
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    console.log('\n🧹 «con datos»: el resultado en el mensaje del cruce\n');
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const CANAL = '555000000000000077';
    const ANA = '123456789012345678';
    const kv = new Map([['cfg:111', JSON.stringify({ vivo: CANAL, vivo_nivel: 'datos' })],
      ['web:lobby', JSON.stringify({ tabla: [{ n: 'Ana', k: 'ana', ovr: 88, cc: 'ar' }, { n: 'Bea', k: 'bea', ovr: 60, cc: 'cl' }] })],
      ['turnos:nombres', JSON.stringify({ n: { ana: ANA } })]]);
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
    await new Promise((r) => setTimeout(r, 5));
    // 🙈 Ana está en FFA (sus servidores, en `persona`): por eso se la menciona (ver `genteChat()`)
    sql.exec('INSERT OR REPLACE INTO persona (k, v, t) VALUES (?, ?, 0)', 'p:ana', JSON.stringify({ n: 'Ana', svs: ['FFA'] }));
    // 🪪 `estaEn()` (01/12/2026): decide lo que el ciclo midió en Discord para LA CUENTA que se menciona (`s` del índice),
    // también sin perfil; la ficha, sólo en un servidor que el ciclo no mide. Nunca una mención a quien no está ahí
    {
      const it = [o.indiceTurnos, o.indiceTurnosT];
      sql.exec('INSERT OR REPLACE INTO persona (k, v, t) VALUES (?, ?, 0)', 'p:zoe', JSON.stringify({ n: 'Zoe', svs: ['FFA', 'WOF'] }));
      o.indiceTurnos = { n: { ana: ANA }, s: { [ANA]: ['FFA'], 700000998: ['DRA'], 700000997: ['DRA', 'FFA'] } };
      ok(o.estaEn('ana', ANA, 'FFA') && o.estaEn('', '700000997', 'FFA'),
        'la cuenta en el servidor se menciona, con perfil o sin él (el que juega su primer evento)');
      ok(!o.estaEn('zoe', '700000998', 'FFA') && !o.estaEn('', '700000998', 'FFA') && !o.estaEn('ana', '', 'FFA')
        && !o.estaEn('ana', '700000996', 'FFA'),
      'medido que esa cuenta no está (o no se sabe de ella): no se menciona, aunque la ficha de la persona diga que sí');
      ok(o.estaEn('zoe', '700000998', 'WOF') && !o.estaEn('', '700000998', 'WOF'),
        'un servidor que el ciclo no mide: la ficha de la persona, y sin saber quién es, nadie');
      [o.indiceTurnos, o.indiceTurnosT] = it;
      sql.exec("DELETE FROM persona WHERE k = 'p:zoe'");
    }
    const antesF = globalThis.fetch;
    const pedidos = [];
    globalThis.fetch = async (u, op = {}) => {
      pedidos.push({ u: String(u), m: op.method || 'GET', b: op.body ? vista(JSON.parse(op.body)) : null });
      return new Response(JSON.stringify({ id: 'm' + pedidos.length }), { status: 200 });
    };
    const T = Date.parse('2026-10-12T23:00:00Z');
    const llave = (texto, ed) => sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
      "VALUES ('9', '2', 'FFA', '111', 'x', ?, ?, ?, ?, '[]') ON CONFLICT(id) DO UPDATE SET ed = excluded.ed, " +
      'texto = excluded.texto', T - 60000, ed, texto, ed);
    // ⏳ desde el 19/11/2026 el cruce con vs ESPERA a su imagen (`vsEspera()`): `vuelta()` es la vuelta del vigía y, si
    // quedó un cruce esperando, la imagen que llega (`vsListo()`, que lo manda en ese momento, con ella)
    const R2V = R2_PRUEBA + '/vs/ffa-';
    const vuelta = async (t) => {
      await o.chatVivo(t);
      for (const f of sql.exec("SELECT id FROM vs_cola WHERE msg = '' AND estado != 'hecho'").toArray()) {
        await o.vsListo({ id: f.id, url: R2V + f.id + '.jpg' }, t);
      }
    };
    llave('# COPA Y\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n', T);
    await o.chatVivo(T);
    ok(!pedidos.length && sql.exec("SELECT COUNT(*) AS n FROM vs_cola WHERE msg = ''").toArray()[0].n === 1,
      'el cruce espera a su imagen: todavía no sale nada, y el vs va a la cola sin mensaje', JSON.stringify(pedidos));
    await vuelta(T);
    const m1 = pedidos[0];
    ok(m1 && m1.m === 'POST' && m1.b.img.startsWith(R2V) && /^10,17,12(,1)+$/.test(m1.b.orden.join()),
      'la imagen llega y el cruce sale CON ella: las menciones, el recuadro, la imagen y debajo los botones', m1 && m1.b.orden.join());
    // 🎨 en V2 (18/11/2026): la mención va AFUERA del recuadro, en la línea de arriba, y adentro su nombre en negrita
    ok(pedidos.length === 1 && m1.m === 'POST' && m1.b.flags === 32768 && m1.b.content.includes('⚔️ Cuartos: **Ana 🇦🇷** vs **Bea 🇨🇱**')
      && m1.b.afuera.includes('<@' + ANA + '>') && !m1.b.content.includes('<@') && JSON.stringify(m1.b.allowed_mentions) === '{"parse":[]}',
    'con datos: el cruce menciona a quien la Liga conoce (afuera del recuadro, en V2), y no suena', m1 && JSON.stringify(m1.b));
    // 🎲 y lleva la apuesta, siempre (11/11/2026): el voto abre el modal (`ve:`), con el nombre del ranking en los botones
    const fila1 = ((m1 && m1.b.components) || [])[0] || {};
    ok(/^🎲 \*\*Apuestas abiertas/m.test((m1 && m1.b.content) || '') && (fila1.components || []).length === 2
      && fila1.components.every((x) => /^ve:/.test(x.custom_id)) && fila1.components.map((x) => x.label).join('|') === 'Ana|Bea',
    'con datos: la apuesta va en el cruce, siempre, y los botones dicen el nombre del ranking', JSON.stringify(m1 && m1.b.components));
    llave('# COPA Y\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ ✅ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n`[ FINAL ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞⌝\n', T + 3 * 60000);
    await vuelta(T + 3 * 60000);
    const ed = pedidos.find((p, i) => i >= 1 && p.m === 'PATCH');
    const nuevo = pedidos.find((p, i) => i >= 1 && p.m === 'POST');
    // 🎨 en V2 una edición manda TODO: el texto con el resultado, y los botones que el mensaje ya tenía (`chat_v2`)
    ok(ed && ed.u.endsWith('/messages/m1') && /\n✅ Pasa \*\*Ana 🇦🇷\*\*$/.test(ed.b.content) && ed.b.flags === 32768
      && ed.b.afuera.includes('<@123456789012345678>') && ed.b.components.length === m1.b.components.length
      && nuevo && !/✅/.test(nuevo.b.content) && /Cuartos: \*\*Cami 🇻🇪\*\* vs \*\*Dora 🇲🇽\*\*/.test(nuevo.b.content),
    'el resultado se le agrega al mensaje de su cruce (con sus mismos botones), y el mensaje nuevo es sólo el cruce que viene',
    JSON.stringify(pedidos.slice(1).map((p) => [p.m, p.u.slice(-14), p.b && p.b.content])));
    const n2 = pedidos.length;
    llave('# COPA Y\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ ✅ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ ✅ 🆚 ⌞Dora 🇲🇽⌝\n`[ FINAL ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Cami 🇻🇪⌝\n',
      T + 6 * 60000);
    await vuelta(T + 6 * 60000);
    const finales = pedidos.slice(n2).filter((p) => p.m === 'POST');
    ok(finales.length === 1 && /⚔️ Final: /.test(finales[0].b.content) && !/🔥 La final de/.test(finales[0].b.content),
      'la final sale una sola vez: el cruce, sin el «🔥 La final de…» repetido', JSON.stringify(finales.map((p) => p.b.content)));
    // 🕵️ quien se anotó con otro nombre (13/10/2026: «Frifaier» era Cronox): lo que sabe la página (`quien`) va primero
    o.guardar('quien', { t: T, svs: { FFA: { frifaier: 'ana' } } });
    const n3 = pedidos.length;
    sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
      "VALUES ('10', '2', 'FFA', '111', 'x', ?, ?, ?, ?, '[]')", T + 29 * 60000, T + 30 * 60000,
    '# COPA Z\n`[ CUARTOS ]`\n⌞Frifaier 🇨🇱⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n', T + 30 * 60000);
    await vuelta(T + 30 * 60000);
    const zf = pedidos.slice(n3).find((p) => p.m === 'POST' && /COPA Z/.test((p.b && p.b.content) || ''));
    ok(zf && zf.b.afuera.includes('<@' + ANA + '>') && zf.b.content.includes('**Ana') && !zf.b.content.includes('Frifaier'),
      'quien se anotó con otro nombre sale como quien es (por la inscripción, `quien`)', zf && zf.b.content);
    // 🧮 TODOS CONTRA TODOS (19/10/2026, Dlx: «¿qué sucede cuando son 3 personas distintas batallando?»): un cruce con un
    // botón de voto por lado, y se vota a cualquiera de los tres
    const n4 = pedidos.length;
    sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
      "VALUES ('11', '3', 'FFA', '111', 'z', ?, ?, ?, ?, '[]')", T + 59 * 60000, T + 60 * 60000,
    '# COPA TRES\n`[ OCTAVOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝ 🆚 ⌞Cami 🇻🇪⌝\n⌞Dora 🇲🇽⌝ 🆚 ⌞Eli 🇨🇴⌝ 🆚 ⌞Fer 🇵🇪⌝\n', T + 60 * 60000);
    await vuelta(T + 60 * 60000);
    const tres = pedidos.slice(n4).find((p) => p.m === 'POST' && /TODOS CONTRA TODOS/.test((p.b && p.b.content) || ''));
    const bts = tres && tres.b.components && tres.b.components[0] ? tres.b.components[0].components : [];
    ok(tres && bts.length === 3 && bts.map((x) => x.custom_id.slice(-1)).join('') === 'ABC'
      && /Octavos: \*\*Ana 🇦🇷\*\* vs \*\*Bea 🇨🇱\*\* vs \*\*Cami 🇻🇪\*\*/.test(tres.b.content),
    'todos contra todos: el cruce sale, con un botón por lado', JSON.stringify(pedidos.slice(n4).map((p) => [p.m, p.b && p.b.content, p.b && p.b.components])));
    const qid = bts.length ? bts[2].custom_id.split(':')[1] : '';
    const v1 = o.qgVotar({ quien: '700000201', id: qid, lado: 'C' }, T + 61 * 60000);
    const v2 = o.qgVotar({ quien: '700000202', id: qid, lado: 'A' }, T + 61 * 60000);
    const v3 = o.qgVotar({ quien: '700000203', id: qid, lado: 'D' }, T + 61 * 60000);
    ok(v1.ok && v1.nombre === 'Cami' && v1.pct === 100 && v2.ok && v2.n === 2 && v2.pct === 50 && v3.error === 'datos',
      'se vota a cualquiera de los tres (y a un cuarto que no existe, no)', JSON.stringify([v1, v2, v3]));
    ok(A.lineaVoto('Ana', 'Bea', 2, 1, '', ['Cami'], [1]) === '🗳️ El público: **Ana** 50 % · **Bea** 25 % · **Cami** 25 % (4 votos)'
      && /iba con \*\*Cami\*\* \(100 %, 2 votos\): acertó/.test(A.lineaVoto('Ana', 'Bea', 0, 0, 'C', ['Cami'], [2]) || '')
      && A.lineaVoto('Ana', 'Bea', 3, 1, '') === '🗳️ El público: **Ana** 75 % · **Bea** 25 % (4 votos)',
    'el renglón con tres lados, y el de dos como siempre');
    // 👤 el todos contra todos también trae «Perfiles» (11/11/2026)
    const vpTres = ((tres && tres.b.components) || []).flatMap((f) => f.components || []).find((x) => /^vp:/.test(x.custom_id || ''));
    const pfTres = vpTres ? o.vsPerfiles(vpTres.custom_id.split(':')[1]) : {};
    ok(!!vpTres && pfTres.ok && pfTres.comps.length === 3, 'todos contra todos: «Perfiles», una caja por cada uno', JSON.stringify(pfTres));
    // 🎨 EL V2 (18/11/2026): un mensaje de ANTES del cambio (sin fila en `chat_v2`) se sigue editando como siempre, con
    // `content` y la mención `<@id>`; y ningún texto sale a Discord con los caracteres de uso privado de la mención
    const nV = pedidos.length;
    await o.chatFetch('2', 'viejo1', { content: '✅ Pasa ' + A.nombreChat({ id: ANA, n: 'Ana' }), allowed_mentions: { parse: [] } }, 'FFA');
    const viejo = pedidos[nV];
    ok(viejo && viejo.m === 'PATCH' && viejo.u.endsWith('/messages/viejo1') && viejo.b.content === '✅ Pasa <@' + ANA + '>'
      && !(Number(viejo.b.flags) & 32768), 'un mensaje de antes del V2 se edita como siempre, con la mención de siempre', viejo && viejo.b);
    ok(!JSON.stringify(pedidos.map((p) => p.b)).match(/[-]/), 'ningún mensaje sale con los caracteres internos de la mención');
    const c2 = A.cuerpoV2('🎤 Arrancó **COPA**\n✅ ' + A.nombreChat({ id: ANA, n: 'Ana' }) + ' pasa · **' + A.nombreChat({ id: '700000777', n: 'Bea' }) + ' 🇨🇱**',
      [{ type: 1, components: [{ type: 2, style: 5, label: 'Síguela', url: 'https://x' }] }], 'https://pub-a.r2.dev/vs/a.jpg', A.colorChat('FFA'));
    ok(c2.flags === 32768 && c2.components[0].type === 10 && c2.components[0].content === '🎤 <@' + ANA + '> (Ana) y <@700000777> (Bea)'
      && c2.components[1].type === 17 && c2.components[1].components.length === 1
      && c2.components[1].components[0].content === '### 🎤 Arrancó **COPA**\n✅ **Ana** pasa · **Bea 🇨🇱**'
      && c2.components[2].type === 12 && c2.components[2].items[0].media.url.endsWith('/a.jpg') && c2.components[3].type === 1
      && JSON.stringify(c2.allowed_mentions) === '{"parse":[]}',
    'V2: las menciones arriba y afuera; adentro el título y los nombres en negrita (sin doble negrita); la imagen abajo, y los botones debajo de la imagen, afuera del recuadro (19/11/2026)',
    JSON.stringify(c2));
    // 🏷️ EL AKA AL LADO DE LA MENCIÓN (21/11/2026, Dlx: «que sea mención simplemente, quizás entre paréntesis el aka»): en
    // el celular una mención sin cargar se ve «@unknown-user»; con el aka se lee quién es. Sin el «(R)» del repechaje, una
    // sola vez por persona aunque aparezca dos veces, y quien no tiene cuenta no va a la línea
    const cR = A.cuerpoV2('✅ ' + A.nombreChat({ id: ANA, n: 'Ana (R)' }) + ' pasa · de un grupo con '
      + A.nombreChat({ id: '700000777', n: 'B_ea' }) + ' y ' + A.nombreChat({ id: '', n: 'Cami' }) + '\n🔥 ' + A.nombreChat({ id: ANA, n: 'Ana (R)' }),
    [], '', A.colorChat('FFA'));
    ok(cR.components[0].content === '✅ <@' + ANA + '> (Ana) y <@700000777> (B\\_ea)' && A.akaMencion('sin menciones', ANA) === '',
      'la línea de menciones lleva el aka entre paréntesis: sin «(R)», una vez por persona, y sólo de quien se menciona', JSON.stringify(cR.components[0]));
    const c3 = A.cuerpoV2('🎤 Arrancó **COPA**', [{ type: 1, components: [{ type: 2, style: 5, label: 'x', url: 'https://x' }] }], '', A.colorChat('FFA'));
    ok(c3.components.map((c) => c.type).join() === '17,1', 'sin imagen, los botones van igual afuera, debajo del recuadro', JSON.stringify(c3));
    // 👥🏷️ CON EQUIPOS (11/11/2026, Dlx: «Sí, agrégalo» y «que ahí abajo sea el nombre como aparece en el ranking»): «Perfiles»
    // de los dos lados, sin «Estadísticas», y los botones con el nombre de la Liga aunque la llave diga «ana» y «bea»
    const n5 = pedidos.length;
    sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
      "VALUES ('12', '4', 'FFA', '111', 'z', ?, ?, ?, ?, '[]')", T + 119 * 60000, T + 120 * 60000,
    '# COPA EQUIPOS\n`[ FINAL ]`\n⌞ana 🇦🇷 + bea 🇨🇱⌝ 🆚 ⌞Cami 🇻🇪⌝\n', T + 120 * 60000);
    await vuelta(T + 120 * 60000);
    const eq = pedidos.slice(n5).find((p) => p.m === 'POST' && /Final: /.test((p.b && p.b.content) || ''));
    const bEq = ((eq && eq.b.components) || []).flatMap((f) => f.components || []);
    const veEq = bEq.filter((x) => /^ve:/.test(x.custom_id || '')), vpEq = bEq.find((x) => /^vp:/.test(x.custom_id || ''));
    const pfEq = vpEq ? o.vsPerfiles(vpEq.custom_id.split(':')[1]) : {};
    const fichaEq = vpEq ? o.vsFicha(vpEq.custom_id.split(':')[1]) : {};
    ok(veEq.map((x) => x.label).join('|') === 'Ana y Bea|Cami' && !!vpEq && !bEq.some((x) => /^vx:/.test(x.custom_id || ''))
      && pfEq.ok && pfEq.comps.length === 2 && A.contarComponentes(pfEq.comps) <= 40 && /\*\*Ana\*\*/.test(JSON.stringify(pfEq.comps))
      && /\*\*Bea\*\*/.test(JSON.stringify(pfEq.comps)) && fichaEq.error === 'vacia',
    'con equipos: «Perfiles» de los dos lados, sin «Estadísticas», y los botones con el nombre del ranking',
    JSON.stringify([eq && eq.b.content, eq && eq.b.components, pfEq]));
    // 🗳️ y el voto contesta con el nombre del ranking
    const qEq = veEq.length ? veEq[0].custom_id.split(':')[1] : '';
    const vEq = qEq ? o.qgVotar({ quien: '700000211', id: qEq, lado: 'A' }, T + 121 * 60000) : {};
    ok(vEq.ok && vEq.nombre === 'Ana y Bea', 'el voto de un equipo dice el nombre del ranking', JSON.stringify(vEq));
    globalThis.fetch = antesF;
  }
}

// 👥 «PERFILES» CON EQUIPOS, SIN PASARSE DE LO QUE DISCORD DEJA (11/11/2026): con caras si entran, sin caras el 8 contra 1 del
// Multiverse —con caras serían 41 componentes—, y nunca más de 40 ni de 4.000 letras
{
  const cara = (i) => ({ n: 'Rapero' + i, fl: '🇦🇷', k: 'r' + i,
    p: { av: '123456789012345678/abc' + i, pos: i + 1, rg: 'A', ev: 5, oro: 1, pod: 2, wr: 60, crew: 'X', sv: 'FFA' } });
  const caras = (cs) => (JSON.stringify(cs).match(/"type":11/g) || []).length;
  const g21 = A.perfilesGrupos({ sv: 'FFA', grupos: [[cara(0), cara(1)], [cara(2)]] });
  const g81 = A.perfilesGrupos({ sv: 'FFA', grupos: [Array.from({ length: 8 }, (_, i) => cara(i)), [cara(8)]] });
  const g50 = A.perfilesGrupos({ sv: 'FFA', grupos: Array.from({ length: 5 }, (_, j) => Array.from({ length: 10 }, (_, i) => cara(j * 10 + i))) });
  const sinFila = A.perfilesGrupos({ sv: 'FFA', grupos: [[{ n: 'Nadie', fl: '', k: '', p: null }], [cara(1)]] });
  ok(g21.length === 2 && caras(g21) === 3 && A.contarComponentes(g21) <= 40 && g21[0].components.filter((c) => c.type === 1).length === 1
    && g81.length === 2 && caras(g81) === 0 && A.contarComponentes(g81) <= 40 && /Rapero7/.test(JSON.stringify(g81))
    && g81[0].components.filter((c) => c.type === 1).length === 2
    && A.contarComponentes(g50) <= 40 && A.letrasComponentes(g50) <= 4000 && g50.length === 5
    && /Todavía no tiene perfil en la Liga/.test(JSON.stringify(sinFila)) && A.perfilesGrupos({ grupos: [[cara(0)]] }) === null
    && A.perfilesComponentes({ sv: 'FFA', grupos: [[cara(0)], [cara(1)]] }).length === 2,
  'perfiles con equipos: con caras si entran (2v1), sin caras el 8 contra 1, y nunca más de 40 componentes ni 4.000 letras',
  JSON.stringify([A.contarComponentes(g21), A.contarComponentes(g81), A.contarComponentes(g50), A.letrasComponentes(g50)]));
  // 📊 y la fila de botones: «Perfiles» con equipos sólo si tiene su ficha; el mano a mano, como siempre
  const fq = (vs) => A.filasVs(vs).flatMap((f) => f.components).map((x) => x.custom_id || x.url || '');
  ok(fq({ grupos: [[{ n: 'A' }], [{ n: 'B' }]], pid: 'abcdef012345' }).includes('vp:abcdef012345')
    && !fq({ grupos: [[{ n: 'A' }], [{ n: 'B' }]] }).some((x) => /^vp:/.test(x))
    && fq({ a: { n: 'Ana', k: 'ana', carta: 'x' }, b: { n: 'Bea', k: 'bea', carta: 'x' }, fid: '0123456789ab' }).join('|') === 'vx:0123456789ab|vp:0123456789ab',
  'la fila del vs: «Perfiles» con equipos sólo con su ficha; el mano a mano, igual que antes');
}

// 🎲 LA APUESTA SOLA, EN LOS NIVELES DE ABAJO (11/11/2026, Dlx: «Sí, también ahí»): sin prender nada, un mensaje por
// batalla con la apuesta y el voto y los botones del cruce (`ve:`), con el nombre del ranking; el voto y la apuesta quedan
// anotados para el mismo mensaje
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const CANAL = '555000000000000031';
    const kv = new Map([['cfg:111', JSON.stringify({ vivo: CANAL, vivo_nivel: 'normal' })],
      ['web:lobby', JSON.stringify({ tabla: [{ n: 'Ana', k: 'ana', ovr: 88, cc: 'ar' }, { n: 'Bea', k: 'bea', ovr: 60, cc: 'cl' }] })]]);
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
    await new Promise((r) => setTimeout(r, 5));
    const antesF = globalThis.fetch;
    const pedidos = [];
    globalThis.fetch = async (u, op = {}) => {
      pedidos.push({ u: String(u), m: op.method || 'GET', b: op.body ? vista(JSON.parse(op.body)) : null });
      return new Response(JSON.stringify({ id: 'm' + pedidos.length }), { status: 200 });
    };
    const T = Date.parse('2026-11-11T23:00:00Z');
    sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
      "VALUES ('9', '2', 'SR', '111', 'x', ?, ?, ?, ?, '[]')", T - 60000, T,
    '# COPA N\n`[ CUARTOS ]`\n⌞ana 🇦🇷⌝ 🆚 ⌞bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n', T);
    await o.chatVivo(T);
    const sola = pedidos.find((p) => p.m === 'POST' && /🎲 \*\*Apuestas abiertas/.test((p.b && p.b.content) || ''));
    const bs = ((sola && sola.b.components) || []).flatMap((f) => f.components || []);
    const apS = sql.exec('SELECT * FROM apuestas').toArray()[0];
    const qS = sql.exec('SELECT * FROM qg').toArray()[0];
    ok(!!sola && bs.length === 2 && bs.every((x) => /^ve:/.test(x.custom_id)) && bs.map((x) => x.label).join('|') === 'Ana|Bea'
      && /🗳️ /.test(sola.b.content) && !!apS && !!qS && apS.msg === qS.msg && JSON.parse(qS.gente)[0][0] === 'Ana'
      && bs[0].custom_id === 've:' + qS.id + ':A:' + apS.id,
    'en «Normal», la apuesta sale sola sin prenderla: la batalla, la apuesta y el voto, con los botones del cruce y el nombre del ranking',
    JSON.stringify(pedidos.map((p) => [p.m, p.b && p.b.content, p.b && p.b.components])));
    // 🗳️ y el voto del modal anda sobre ese mensaje (el `vm:` de worker.js vota siempre, apueste o no)
    const vS = qS ? o.qgVotar({ quien: '700000301', id: qS.id, lado: 'B' }, T + 60000) : {};
    ok(vS.ok && vS.nombre === 'Bea', 'y se puede votar en ese mensaje, con el nombre del ranking', JSON.stringify(vS));
    globalThis.fetch = antesF;
  }
}

// 👀 EL PÚBLICO DE CADA EVENTO (21/11/2026; Dlx: «A… aunque pueden pasar muchas cosas en llamada, ten en cuenta eso,
// A»): Railway manda los minutos de cada uno en la llamada, en tandas; se suman por llave, una tanda repetida cuenta una,
// y a los `PUBLICO_MIN` va un Dragón Drop, uno por día (`publico()`)
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    console.log('\n👀 el público de cada evento: minutos sumados, un drop por día\n');
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    o.state = o.state || {};
    o.state.storage = o.state.storage || { transactionSync: (f) => f() };
    if (!o.state.storage.transactionSync) o.state.storage.transactionSync = (f) => f();
    await new Promise((r) => setTimeout(r, 5));
    const T = Date.parse('2026-11-21T21:00:00Z');
    const L1 = '1573781006723588198', L2 = '1573781006723588199', L3 = '1573781006723588200';
    const ANA = '700000000000000101', BEA = '700000000000000102';
    const drops = (q) => sql.exec('SELECT origen FROM drops WHERE quien = ? ORDER BY origen', q).toArray().map((x) => x.origen);
    const min = (l, q) => (sql.exec('SELECT min FROM publico WHERE llave = ? AND quien = ?', l, q).toArray()[0] || {}).min || 0;

    const r1 = o.publico({ g: '1', llave: L1, tanda: L1 + ':1', min: { [ANA]: 10, [BEA]: 5, x: 9 } }, T);
    ok(r1.ok && r1.n === 2 && r1.premiados === 0 && min(L1, ANA) === 10 && min(L1, BEA) === 5,
      'una tanda: suma los minutos de cada uno; un ID que no es de Discord no entra', JSON.stringify(r1));
    const r2 = o.publico({ g: '1', llave: L1, tanda: L1 + ':1', min: { [ANA]: 10 } }, T + 1000);
    ok(r2.ya && min(L1, ANA) === 10, 'la misma tanda otra vez (un reintento) no suma dos veces');
    const r3 = o.publico({ g: '1', llave: L1, tanda: L1 + ':2', min: { [ANA]: 10, [BEA]: 999 } }, T + 5 * 60000);
    ok(r3.premiados === 2 && min(L1, ANA) === 20 && min(L1, BEA) === 5 + A.PUBLICO_TANDA_MAX
      && drops(ANA).length === 1 && drops(ANA)[0] === 'mira:' + A.diaET(T),
    'a los 20 minutos SUMADOS le toca su Dragón Drop: a Ana (10 + 10) y a Bea (5 + el tope de 15 por tanda, aunque mandó 999)', JSON.stringify({ r3, d: drops(ANA) }));
    o.publico({ g: '1', llave: L1, tanda: L1 + ':3', min: { [ANA]: 10 } }, T + 10 * 60000);
    ok(drops(ANA).length === 1, 'seguir mirando la misma llave no da otro');
    o.publico({ g: '2', llave: L2, tanda: L2 + ':1', min: { [ANA]: 15 } }, T + 60 * 60000);
    o.publico({ g: '2', llave: L2, tanda: L2 + ':2', min: { [ANA]: 15 } }, T + 65 * 60000);
    ok(drops(ANA).length === 1, 'otro evento el mismo día: uno por día, no da otro drop');
    o.publico({ g: '1', llave: L3, tanda: L3 + ':1', min: { [ANA]: 15 } }, T + 26 * 3600000);
    o.publico({ g: '1', llave: L3, tanda: L3 + ':2', min: { [ANA]: 15 } }, T + 26 * 3600000 + 5 * 60000);
    ok(drops(ANA).length === 2 && drops(BEA).length === 1, 'al día siguiente, otro; y Bea llegó a los 20 con la tanda de 999 (tope 15)',
      JSON.stringify({ ana: drops(ANA), bea: drops(BEA) }));
    ok(o.publico({ llave: 'x', tanda: 't', min: {} }).error === 'datos' && o.publico({ llave: L1, min: { [ANA]: 5 } }).error === 'datos',
      'sin llave o sin tanda, nada');
  }
}

// 🎨 EL DIBUJADOR DE RAILWAY PRIMERO, GITHUB DE RESPALDO (21/11/2026, Dlx: «combinar… que eso también se quede en
// cualquier caso de error»). `pedirDibujo()` le pide al servicio de Railway (`dibujador/servidor.py`); si no lo toma, o lo
// que espera ya pasó los `DIBUJADOR_PLAZO`, va la tarea de GitHub (`kit.yml`) como siempre
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    console.log('\n🎨 el dibujador de Railway primero, la tarea de GitHub de respaldo\n');
    const T = Date.parse('2026-11-21T20:00:00Z');
    const DIB = 'https://dibujador.prueba';
    const antesF = globalThis.fetch;
    const pedidos = [];
    let dibContesta = 202;
    globalThis.fetch = async (u, op = {}) => {
      const url = String(u);
      pedidos.push({ u: url, h: op.headers || {}, b: op.body && typeof op.body === 'string' ? JSON.parse(op.body) : null });
      if (url.startsWith(DIB)) return new Response('{}', { status: dibContesta });
      return new Response(null, { status: 204 });
    };
    const nuevo = async (extra = {}) => {
      const db = new DatabaseSync(':memory:');
      const sql = {
        exec(q, ...ps) {
          const t = String(q).trim();
          if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
          const st = db.prepare(t);
          if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
          st.run(...ps);
          return { toArray: () => [] };
        },
      };
      const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
        blockConcurrencyWhile: async (f) => f() }, Object.assign({ DISCORD_TOKEN: 'x', GH_TOKEN: 'g', GH_REPO: 'liga/repo',
        KV: { get: async () => null } }, extra));
      o.state = o.state || {};
      o.state.storage = o.state.storage || { transactionSync: (f) => f() };
      if (!o.state.storage.transactionSync) o.state.storage.transactionSync = (f) => f();
      await new Promise((r) => setTimeout(r, 5));
      return { o, sql };
    };
    const vs = { canal: '555000000000000021', msg: '', clave: 'L1:v:Cuartos:0', sv: 'FFA', ev: 'COPA', ronda: 'Cuartos',
      a: { n: 'Ana' }, b: { n: 'Bea' } };
    const aDib = () => pedidos.filter((p) => p.u.startsWith(DIB));
    const aGh = () => pedidos.filter((p) => /api\.github\.com/.test(p.u));

    // 1 · prendido y contesta: se lo lleva Railway, con la clave del ciclo, y GitHub no se entera
    {
      const { o } = await nuevo({ DIBUJADOR: DIB });
      pedidos.length = 0;
      dibContesta = 202;
      o.vsEncolar(vs, T);
      const n = await o.vsDespachar(T + 1000);
      const p = aDib()[0];
      ok(n === 1 && aDib().length === 1 && p.u === DIB + '/dibujar' && p.b.tipo === 'vs' && p.b.sv === 'FFA'
        && /^[0-9a-f]{24}$/.test(p.b.id) && p.h['x-lg-ciclo'] === await A.claveCiclo('x') && !aGh().length,
      'el vs que espera se le pide a Railway, con la clave del ciclo, y GitHub no se prende', JSON.stringify(pedidos));
      await o.vsDespachar(T + 5000);
      ok(aDib().length === 1, 'a los 4 s no se le vuelve a pedir (`DIBUJADOR_ENTRE`)');
      await o.vsDespachar(T + 12000);
      ok(aDib().length === 2 && !aGh().length, 'si sigue esperando, a los 10 s se le pide otra vez (él junta los pedidos)');
      await o.vsDespachar(T + A.DIBUJADOR_PLAZO + 2000);
      ok(aDib().length === 2 && aGh().length === 1 && aGh()[0].b.inputs.tipo === 'vs',
        'si a los 90 s sigue esperando, va la tarea de GitHub', JSON.stringify(pedidos.map((x) => x.u)));
    }

    // 2 · prendido pero no lo toma: en la misma vuelta, GitHub
    {
      const { o } = await nuevo({ DIBUJADOR: DIB });
      pedidos.length = 0;
      dibContesta = 503;
      o.vsEncolar(vs, T);
      const n = await o.vsDespachar(T + 1000);
      ok(n === 1 && aDib().length === 1 && aGh().length === 1, 'Railway no lo toma: GitHub en la misma vuelta',
        JSON.stringify(pedidos.map((x) => x.u)));
    }

    // 3 · apagado (sin dirección): GitHub, como siempre
    {
      const { o } = await nuevo();
      pedidos.length = 0;
      o.vsEncolar(vs, T);
      const n = await o.vsDespachar(T + 1000);
      ok(n === 1 && !aDib().length && aGh().length === 1, 'sin dibujador, sólo GitHub, como antes');
      ok(A.DIBUJADOR === '' || /^https:\/\/[\w.-]+$/.test(A.DIBUJADOR), 'la dirección del dibujador, vacía o https sin barra al final', A.DIBUJADOR);
    }

    // 4 · /perfil y /vitrina: lo mismo con la cola de las imágenes
    {
      const { o, sql } = await nuevo({ DIBUJADOR: DIB });
      pedidos.length = 0;
      dibContesta = 202;
      sql.exec("INSERT INTO img_cola (k, tipo, estado, pedido) VALUES ('ana', 'p', 'espera', ?)", T);
      const n1 = await o.imgDespachar(T + 1000);
      ok(n1 === 1 && aDib().length === 1 && aDib()[0].b.tipo === 'img' && aDib()[0].b.sv === 'UL' && !aGh().length,
        '/perfil: se le pide a Railway y GitHub no se prende', JSON.stringify(pedidos.map((x) => [x.u, x.b])));
      await o.imgDespachar(T + A.DIBUJADOR_PLAZO + 2000);
      ok(aGh().length === 1 && aGh()[0].b.inputs.tipo === 'img', 'y si a los 90 s sigue esperando, GitHub');
    }
    globalThis.fetch = antesF;
  }
}

// 🖼️ LA IMAGEN ES DEL CRUCE, NO DEL LUGAR (19/11/2026, CHOP COMPE NOCTURNA en Cypherhood): la llave se rehízo mientras el
// cruce esperaba su imagen, el primer lugar pasó a ser de otros, y «Lalox vs Flash» salió con la de «Julda vs LRS». La
// clave del cruce es su lugar (`v:<ronda>:<i>`); la imagen se busca por lugar Y por quiénes (`firmaVs()`, `vsEspera()`)
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    console.log('\n🖼️ la imagen del vs es de ese cruce, aunque la llave cambie mientras espera\n');
    const T = Date.parse('2026-11-20T02:50:00Z');
    const CANAL = '555000000000000019';
    const AB = '# COPA Z\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n';
    const CD = '# COPA Z\n`[ CUARTOS ]`\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n';
    const IMG_AB = R2_PRUEBA + '/vs/ffa-ab.jpg';
    const IMG_CD = R2_PRUEBA + '/vs/ffa-cd.jpg';
    const antesF = globalThis.fetch;
    const pedidos = [];
    globalThis.fetch = async (u, op = {}) => {
      pedidos.push({ u: String(u), m: op.method || 'GET', b: op.body && typeof op.body === 'string' ? vista(JSON.parse(op.body)) : null });
      return new Response(JSON.stringify({ id: 'm' + pedidos.length }), { status: 200 });
    };
    // un objeto nuevo por caso, con la base en memoria
    const nuevo = async () => {
      const db = new DatabaseSync(':memory:');
      const sql = {
        exec(q, ...ps) {
          const t = String(q).trim();
          if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
          const st = db.prepare(t);
          if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
          st.run(...ps);
          return { toArray: () => [] };
        },
      };
      const kv = new Map([['cfg:111', JSON.stringify({ vivo: CANAL, vivo_nivel: 'full' })],
        ['web:lobby', JSON.stringify({ tabla: [{ n: 'Ana', k: 'ana', ovr: 88 }, { n: 'Bea', k: 'bea', ovr: 60 },
          { n: 'Cami', k: 'cami', ovr: 70 }, { n: 'Dora', k: 'dora', ovr: 50 }] })]]);
      const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
        blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
      o.state = o.state || {};
      o.state.storage = o.state.storage || { transactionSync: (f) => f() };
      if (!o.state.storage.transactionSync) o.state.storage.transactionSync = (f) => f();
      await new Promise((r) => setTimeout(r, 5));
      const llave = (texto, ed) => sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
        "VALUES ('9', '2', 'FFA', '111', 'x', ?, ?, ?, ?, '[]') ON CONFLICT(id) DO UPDATE SET ed = excluded.ed, " +
        'texto = excluded.texto', T - 60000, ed, texto, ed);
      return { o, sql, llave };
    };
    const posts = () => pedidos.filter((p) => p.m === 'POST' && p.b);

    // 1 · lo de Cypherhood: la tarea ya se llevó la de Ana y Bea, la llave se rehace, y esa imagen llega tarde
    {
      const { o, sql, llave } = await nuevo();
      pedidos.length = 0;
      llave(AB, T);
      await o.chatVivo(T);
      const c1 = o.vsCola('FFA', T + 20000).vs;
      llave(CD, T + 30000);
      await o.chatVivo(T + 30000);
      const l1 = await o.vsListo({ id: c1[0] && c1[0].id, url: IMG_AB }, T + 40000);
      ok(c1.length === 1 && c1[0].a.n === 'Ana' && l1.espera && !posts().length,
        'la imagen de Ana y Bea llega cuando el primer lugar ya es de Cami y Dora: con ella no sale nada',
        JSON.stringify({ c1: c1.map((x) => [x.a.n, x.b.n]), l1, posts: posts().map((p) => [p.b.content, p.b.img]) }));
      const c2 = o.vsCola('FFA', T + 50000).vs;
      ok(c2.length === 1 && c2[0].a.n === 'Cami' && c2[0].b.n === 'Dora',
        'ese lugar pide la imagen de los que pelean ahora, y la tarea se la lleva', JSON.stringify(c2.map((x) => [x.a.n, x.b.n])));
      await o.vsListo({ id: c2[0] && c2[0].id, url: IMG_CD }, T + 60000);
      const m = posts()[0];
      ok(posts().length === 1 && m.b.img === IMG_CD && /⚔️ Cuartos: \*\*Cami 🇻🇪\*\* vs \*\*Dora 🇲🇽/.test(m.b.content)
        && !/\*\*Ana 🇦🇷\*\* vs/.test(m.b.content),
      'y el cruce de Cami y Dora sale con SU imagen', JSON.stringify(posts().map((p) => [p.b.img, p.b.content.slice(-260)])));
      const atadas = sql.exec("SELECT id FROM vs_cola WHERE msg != ''").toArray().map((x) => x.id);
      ok(atadas.length === 1 && c2[0] && atadas[0] === c2[0].id,
        'y queda atada a ese mensaje la imagen de Cami y Dora, no la de Ana y Bea', JSON.stringify(atadas));
    }

    // 2 · la llave cambia cerca del final de la espera: no vuelve a esperar `VS_ESPERA` entero, sale sin imagen y la de
    // ESE cruce se le agrega editándolo. La de Ana y Bea, que la tarea todavía no se había llevado, ya no se dibuja
    {
      const { o, sql, llave } = await nuevo();
      pedidos.length = 0;
      llave(AB, T);
      await o.chatVivo(T);
      // (con `VS_ESPERA`: eran 3 minutos y desde el 21/11/2026 son 6; la llave cambia 30 s antes de que se cumplan)
      const E = A.VS_ESPERA;
      llave(CD, T + E - 30000);
      await o.chatVivo(T + E - 30000);
      const antes = posts().length;
      await o.chatVivo(T + E + 10000);
      const m = posts()[0];
      const cola = o.vsCola('FFA', T + E + 20000).vs;
      ok(antes === 0 && m && !m.b.img && /Cami 🇻🇪\*\* vs \*\*Dora 🇲🇽/.test(m.b.content) && cola.length === 1 && cola[0].a.n === 'Cami'
        && sql.exec("SELECT COUNT(*) AS n FROM vs_cola WHERE estado = 'vencido'").toArray()[0].n === 1,
      'si la llave cambia 30 s antes de cumplirse la espera, el cruce sale al cumplirse, sin imagen, y la de Ana y Bea ya no se dibuja',
      JSON.stringify({ antes, m: m && [m.b.content, m.b.img], cola: cola.map((x) => [x.a.n, x.b.n]) }));
      pedidos.length = 0;
      const l2 = await o.vsListo({ id: cola[0] && cola[0].id, url: IMG_CD }, T + E + 50000);
      const ed = pedidos.find((p) => p.m === 'PATCH' && p.b);
      ok(l2.ok && ed && ed.b.img === IMG_CD, 'y cuando llega la imagen de Cami y Dora, se le agrega editándolo',
        JSON.stringify({ l2, ed: ed && [ed.b.content, ed.b.img] }));
    }
    // 3 · la firma: quiénes, en qué orden, la ronda y el título; no lo que cambia sola durante la noche
    const base = { ev: 'COPA Z', ronda: 'Cuartos', titulo: 'LA REVANCHA', sub: '', a: { n: 'Ana', k: 'ana', ovr: 80 }, b: { n: 'Bea', k: 'bea' } };
    ok(A.firmaVs(base) === A.firmaVs(Object.assign({}, base, { a: { n: 'Ana', k: 'ana', ovr: 81, forma: 'GGP' } }))
      && A.firmaVs(base) !== A.firmaVs(Object.assign({}, base, { a: base.b, b: base.a }))
      && A.firmaVs(base) !== A.firmaVs(Object.assign({}, base, { titulo: 'SANGRE NUEVA' }))
      && A.firmaVs({ grupos: [[{ k: 'a' }, { k: 'b' }], [{ k: 'c' }]] }) !== A.firmaVs({ grupos: [[{ k: 'a' }], [{ k: 'b' }, { k: 'c' }]] }),
    'la firma cambia con quién pelea, de qué lado y el título; no con el OVR ni la forma de la noche');
    globalThis.fetch = antesF;
  }
}

// 🖼️ UN RESULTADO NUNCA SALE SOLO EN UN RECUADRO DE TEXTO (21/11/2026, Dlx con una captura del chat de FFA: «el bot
// debería enviar todo junto la imagen y el texto, o sea no rushear y publicar únicamente el embed. Y también asegurarte que
// los botones respectivos estén»). «✅ Mito pasa…» salió sin imagen ni botones: su cruce esperaba la imagen y la batalla se
// definió antes. Ahora el resultado toma la imagen de su cruce y sale con ella; si no hay, con la carta del que pasó
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  // los botones de un resultado que sale solo: el perfil de quien pasó y la tarjeta si a alguno le falta
  const fr = A.filasResultado({ pasan: [{ n: 'Ana', k: 'ana', carta: true }], todos: [{ n: 'Ana', k: 'ana', carta: true }, { n: 'Bea', k: 'bea', carta: false }] });
  const fr2 = A.filasResultado({ pasan: [{ n: 'Ana', k: 'ana', carta: true }], todos: [{ n: 'Ana', k: 'ana', carta: true }] });
  ok(fr.length === 1 && fr[0].components.length === 2 && /\/freestyle-rap\/r\/ana$/.test(fr[0].components[0].url)
    && fr[0].components[1].label === 'Consigue tu tarjeta' && fr2[0].components.length === 1 && !A.filasResultado(null).length
    && !A.filasResultado({ pasan: [{ n: 'Ana', k: '', carta: false }], todos: [{ n: 'Ana', k: '', carta: true }] }).length,
  'los botones del resultado: el perfil de quien pasó, y «Consigue tu tarjeta» sólo si a alguno de esa batalla le falta',
  JSON.stringify([fr, fr2]));
  if (DatabaseSync) {
    console.log('\n🖼️ un resultado sale con la imagen de su cruce y con sus botones, nunca solo\n');
    const T = Date.parse('2026-11-21T19:40:00Z');
    const CANAL = '555000000000000021';
    const AB = '# COPA Y\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n';
    // Ana pasa: aparece en la ronda siguiente (así lo escribe el organizador)
    const GANA = AB + '`[ SEMIFINALES ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞⌝\n';
    const IMG = R2_PRUEBA + '/vs/ffa-ab2.jpg';
    const antesF = globalThis.fetch;
    const pedidos = [];
    globalThis.fetch = async (u, op = {}) => {
      pedidos.push({ u: String(u), m: op.method || 'GET', b: op.body && typeof op.body === 'string' ? vista(JSON.parse(op.body)) : null });
      return new Response(JSON.stringify({ id: 'm' + pedidos.length }), { status: 200 });
    };
    const nuevo = async (nivel = 'full') => {
      const db = new DatabaseSync(':memory:');
      const sql = {
        exec(q, ...ps) {
          const t = String(q).trim();
          if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
          const st = db.prepare(t);
          if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
          st.run(...ps);
          return { toArray: () => [] };
        },
      };
      // Ana tiene su tarjeta de Temporada; Bea, Cami y Dora no
      const kv = new Map([['cfg:111', JSON.stringify({ vivo: CANAL, vivo_nivel: nivel })],
        ['web:lobby', JSON.stringify({ r2: R2_PRUEBA, cartas: ['temporada'], tabla: [{ n: 'Ana', k: 'ana', ovr: 88, c: ['temporada'] },
          { n: 'Bea', k: 'bea', ovr: 60 }, { n: 'Cami', k: 'cami', ovr: 70 }, { n: 'Dora', k: 'dora', ovr: 50 }] })]]);
      const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
        blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
      o.state = o.state || {};
      o.state.storage = o.state.storage || { transactionSync: (f) => f() };
      if (!o.state.storage.transactionSync) o.state.storage.transactionSync = (f) => f();
      await new Promise((r) => setTimeout(r, 5));
      const llave = (texto, ed) => sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
        "VALUES ('9', '2', 'FFA', '111', 'x', ?, ?, ?, ?, '[]') ON CONFLICT(id) DO UPDATE SET ed = excluded.ed, " +
        'texto = excluded.texto', T - 60000, ed, texto, ed);
      return { o, sql, llave };
    };
    const posts = () => pedidos.filter((p) => p.m === 'POST' && p.b);
    const urls = (m) => (m.b.components || []).flatMap((f) => f.components || []).map((c) => c.label || '');

    // 1 · lo de FFA: el cruce de Ana y Bea espera su imagen, y la batalla se define antes de que llegue
    {
      const { o, sql, llave } = await nuevo();
      pedidos.length = 0;
      llave(AB, T);
      await o.chatVivo(T);
      const c1 = o.vsCola('FFA', T + 20000).vs;
      llave(GANA, T + 60000);
      await o.chatVivo(T + 60000);
      ok(c1.length === 1 && c1[0].a.n === 'Ana' && !posts().length,
        'el cruce espera su imagen, Ana gana mientras tanto, y su «pasa» no sale solo: espera esa imagen',
        JSON.stringify({ c1: c1.map((x) => [x.a.n, x.b.n]), posts: posts().map((p) => [p.b.content, p.b.img]) }));
      await o.vsListo({ id: c1[0] && c1[0].id, url: IMG }, T + 90000);
      const m = posts()[0];
      const anot = sql.exec("SELECT m, msg FROM chat_vivo WHERE m = 'v:Cuartos:0'").toArray()[0];
      ok(posts().length === 1 && m.b.img === IMG && /^🎤 Arrancó \*\*COPA Y\*\*/.test(m.b.content)
        && /✅ \*\*Ana 🇦🇷\*\* pasa · Cuartos/.test(m.b.content) && !/Cami 🇻🇪\*\* vs/.test(m.b.content)
        && ['Estadísticas', 'Perfiles', 'Consigue tu tarjeta'].every((l) => urls(m).includes(l)),
      'llega la imagen: «Arrancó» y el «pasa» de Ana salen juntos, con la imagen de su cruce y sus botones (estadísticas, perfiles, tarjeta)',
      JSON.stringify(posts().map((p) => [p.b.content.slice(-300), p.b.img, urls(p)])));
      ok(anot && anot.msg !== '',
        'y queda anotado también como ese cruce: lo que venga de esa batalla se le agrega a ese mensaje', JSON.stringify(anot));
      const atada = sql.exec("SELECT msg FROM vs_cola WHERE id = ?", c1[0].id).toArray()[0];
      ok(atada && atada.msg && atada.msg === anot.msg, 'y la imagen queda atada a ese mensaje', JSON.stringify(atada));
    }

    // 2 · en «cada batalla» no hay cruces: el «pasa» sale solo, con la tarjeta de quien pasó y sus botones
    {
      const { o, llave } = await nuevo('todo');
      pedidos.length = 0;
      llave(AB, T);
      await o.chatVivo(T);
      llave(GANA, T + 3 * 60000);
      await o.chatVivo(T + 3 * 60000);
      const m = posts().find((p) => /✅ \*\*Ana 🇦🇷\*\* pasa/.test(p.b.content || ''));
      ok(m && m.b.img === R2_PRUEBA + '/ana/temporada.webp' && urls(m).some((l) => /Ana/.test(l)) && urls(m).includes('Consigue tu tarjeta'),
        'en «cada batalla», el «pasa» sale con la tarjeta de Ana abajo y con los botones de su perfil y de la tarjeta',
        JSON.stringify(posts().map((p) => [p.b.content.slice(-300), p.b.img, urls(p)])));
    }
    globalThis.fetch = antesF;
  }
}

// 🖼️ «🔥 LA FINAL DE…» NUNCA SALE SOLA EN «CON DATOS» Y «A FULL» (21/11/2026, DESGRACIAS EN TOKYO VOL 32 de FFA, 3:50 PM:
// salió como recuadro de texto sin imagen ni botones). Su cruce esperaba los micrófonos o a alguien que no estaba en la
// llamada: la final espera a su cruce, y si se decide sin él, la cuenta el campeón
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    console.log('\n🖼️ la final no sale sola: espera a su cruce, o la cuenta el campeón\n');
    const T = Date.parse('2026-11-21T20:50:00Z');
    const G = '111222333555';
    const CANAL = '555000000000000031';
    const ID = { ana: '700000000000000011', bea: '700000000000000012', cami: '700000000000000013', dora: '700000000000000014' };
    const todos = Object.values(ID);
    const IMG = R2_PRUEBA + '/vs/ffa-final.jpg';
    // las semis decididas (los que pasan están en la final) y la final armada
    const FINAL = '# COPA W\n`[ SEMIFINALES ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n`[ FINAL ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Dora 🇲🇽⌝\n';
    const CAMPEON = FINAL + '\nCAMPEÓN: Ana 🇦🇷\n';
    const antesF = globalThis.fetch;
    const pedidos = [];
    globalThis.fetch = async (u, op = {}) => {
      pedidos.push({ u: String(u), m: op.method || 'GET', b: op.body && typeof op.body === 'string' ? vista(JSON.parse(op.body)) : null });
      return new Response(JSON.stringify({ id: 'm' + pedidos.length }), { status: 200 });
    };
    const nuevo = async () => {
      const db = new DatabaseSync(':memory:');
      const sql = {
        exec(q, ...ps) {
          const t = String(q).trim();
          if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
          const st = db.prepare(t);
          if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
          st.run(...ps);
          return { toArray: () => [] };
        },
      };
      const kv = new Map([['cfg:' + G, JSON.stringify({ vivo: CANAL, vivo_nivel: 'full' })],
        ['turnos:nombres', JSON.stringify({ v: 1, n: ID })],
        ['web:lobby', JSON.stringify({ tabla: Object.keys(ID).map((k, i) => ({ n: k[0].toUpperCase() + k.slice(1), k, ovr: 80 - i })) })]]);
      const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
        blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
      o.state = o.state || {};
      o.state.storage = o.state.storage || { transactionSync: (f) => f() };
      if (!o.state.storage.transactionSync) o.state.storage.transactionSync = (f) => f();
      await new Promise((r) => setTimeout(r, 5));
      const llave = (texto, ed) => sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
        "VALUES ('9', '2', 'FFA', ?, 'x', ?, ?, ?, ?, '[]') ON CONFLICT(id) DO UPDATE SET ed = excluded.ed, " +
        'texto = excluded.texto', G, T - 60000, ed, texto, ed);
      const mic = (ab, en, t) => o.vozVivo({ g: { [G]: { sv: 'FFA', ab, en } } }, t);
      return { o, sql, llave, mic };
    };
    const posts = () => pedidos.filter((p) => p.m === 'POST' && p.b);
    const laFinal = () => posts().filter((p) => /🔥 La final de/.test(p.b.content || ''));

    // 1 · Ana no está en la llamada: el cruce de la final no sale, y «La final de…» tampoco sale sola
    {
      const { o, llave, mic } = await nuevo();
      pedidos.length = 0;
      llave(FINAL, T);
      mic([], [ID.bea, ID.cami, ID.dora], T);
      await o.chatVivo(T);
      await o.chatVivo(T + 3 * 60000);
      ok(!laFinal().length, 'con Ana fuera de la llamada, el cruce de la final no sale y «🔥 La final de…» no sale sola',
        JSON.stringify(posts().map((p) => p.b.content.slice(-200))));
      // ya en la llamada y con los micrófonos abiertos: sale el cruce de la final, con su imagen, y la final sigue sin salir sola
      mic([ID.ana, ID.dora], todos, T + 4 * 60000);
      await o.chatVivo(T + 4 * 60000);
      const cola = o.vsCola('FFA', T + 4 * 60000 + 10000).vs;
      await o.vsListo({ id: cola[0] && cola[0].id, url: IMG }, T + 5 * 60000);
      const cr = posts().find((p) => /⚔️ Final: \*\*Ana 🇦🇷\*\* vs \*\*Dora 🇲🇽\*\*/.test(p.b.content || ''));
      ok(cr && cr.b.img === IMG && !laFinal().length && (cr.b.components || []).length,
        'cuando abre su micrófono, la final sale UNA vez: en su cruce, con la imagen y los botones',
        JSON.stringify(posts().map((p) => [p.b.content.slice(-160), p.b.img])));
    }

    // 2 · la final se decide sin que su cruce haya salido: la cuenta el campeón, y «La final de…» no sale nunca
    {
      const { o, llave, mic } = await nuevo();
      pedidos.length = 0;
      llave(FINAL, T);
      mic([], [ID.bea, ID.cami, ID.dora], T);
      await o.chatVivo(T);
      llave(CAMPEON, T + 3 * 60000);
      await o.chatVivo(T + 3 * 60000);
      await o.chatVivo(T + 6 * 60000);
      // 🤫 desde el 26/11/2026 el bot en vivo no manda el cierre del campeón (lo dice el aviso de ganadores del ciclo):
      // ni campeón ni «La final de…» sola, y queda pedida la vuelta del ciclo
      const camp = posts().find((p) => /es el campeón/.test(p.b.content || ''));
      ok(!camp && !laFinal().length && o.leer('ciclo_pedir'),
        'si la final se decide sin su cruce: no sale la final sola, el campeón tampoco (lo dice el aviso de ganadores) y se pide el ciclo',
        JSON.stringify(posts().map((p) => p.b.content.slice(-200))));
    }
    globalThis.fetch = antesF;
  }
}

// 🎙️ EL CRUCE QUE SE JUEGA DE VERDAD, POR LOS MICRÓFONOS (19/11/2026, Dlx: «arregla lo del orden de los cruces»). Esa noche
// 🪪🎙️ QUIÉN ES EL LADO DESCONOCIDO, POR SU MICRÓFONO (22/11/2026): `pistasMic()`
{
  console.log('\n🪪 el lado sin cuenta de una batalla, por el micrófono que sobra\n');
  const g = { 'Ana': [{ id: '700000000000000001' }], 'Bea': [{ id: '' }], 'Cami + Dora': [{ id: '' }, { id: '' }] };
  const gente = (l) => g[l] || [];
  const deb = (lados) => ({ porVoz: 'debil', r: 'Octavos', i: 0, lados });
  const voz = (ab) => ({ ab, en: ab });
  const P = A.pistasMic;
  const r1 = P(deb(['Ana', 'Bea']), voz(['700000000000000001', '700000000000000009']), gente);
  ok(r1.length === 1 && r1[0].lado === 'Bea' && r1[0].did === '700000000000000009', 'el micrófono que sobra es el del lado sin cuenta');
  ok(!P(deb(['Ana', 'Bea']), voz(['700000000000000001', '700000000000000009', '700000000000000008']), gente).length,
    'con dos que sobran (el host también habla), no se dice nada');
  ok(!P(deb(['Ana', 'Bea']), voz(['700000000000000001']), gente).length, 'sin ninguno que sobre, nada');
  ok(!P(deb(['Ana', 'Cami + Dora']), voz(['700000000000000001', '700000000000000009']), gente).length,
    'un equipo sin cuentas: no se sabe de cuál de los dos es');
  ok(!P(Object.assign(deb(['Ana', 'Bea']), { porVoz: 'fuerte' }), voz(['700000000000000001', '700000000000000009']), gente).length
    && !P(null, voz([]), gente).length, 'sólo con la batalla «débil» (un lado sin cuenta)');
}

// Cypherhood jugó los Octavos salteados: el bot anunció «Julda vs LRS» (LRS no estaba en la llamada) y «Dios vs Beneroo»
// salió sólo con su resultado. La conexión de la llamada manda quién tiene el micrófono abierto (`vozVivo()`) y el bot
// anuncia la batalla que se está jugando (`batallaVivo()`)
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    console.log('\n🎙️ el cruce que se juega de verdad, por los micrófonos de la llamada\n');
    const T = Date.parse('2026-11-20T03:10:00Z');
    const G = '111222333444';
    const CANAL = '555000000000000029';
    const ID = { ana: '700000000000000001', bea: '700000000000000002', cami: '700000000000000003', dora: '700000000000000004',
      eva: '700000000000000005', fio: '700000000000000006' };
    const todos = Object.values(ID);
    const IMG = R2_PRUEBA + '/vs/ffa-cd-mic.jpg';
    const CUARTOS = '# COPA V\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n⌞Eva 🇵🇪⌝ 🆚 ⌞Fio 🇺🇾⌝\n';
    const GANA_ANA = CUARTOS + '`[ SEMIFINALES ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞⌝\n';
    const antesF = globalThis.fetch;
    const pedidos = [];
    globalThis.fetch = async (u, op = {}) => {
      pedidos.push({ u: String(u), m: op.method || 'GET', b: op.body && typeof op.body === 'string' ? vista(JSON.parse(op.body)) : null });
      return new Response(JSON.stringify({ id: 'm' + pedidos.length }), { status: 200 });
    };
    const nuevo = async () => {
      const db = new DatabaseSync(':memory:');
      const sql = {
        exec(q, ...ps) {
          const t = String(q).trim();
          if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
          const st = db.prepare(t);
          if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
          st.run(...ps);
          return { toArray: () => [] };
        },
      };
      const kv = new Map([['cfg:' + G, JSON.stringify({ vivo: CANAL, vivo_nivel: 'full' })],
        ['turnos:nombres', JSON.stringify({ v: 1, n: ID })],
        ['web:lobby', JSON.stringify({ tabla: Object.keys(ID).map((k, i) => ({ n: k[0].toUpperCase() + k.slice(1), k, ovr: 80 - i })) })]]);
      const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
        blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
      o.state = o.state || {};
      o.state.storage = o.state.storage || { transactionSync: (f) => f() };
      if (!o.state.storage.transactionSync) o.state.storage.transactionSync = (f) => f();
      await new Promise((r) => setTimeout(r, 5));
      const llave = (texto, ed) => sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
        "VALUES ('9', '2', 'FFA', ?, 'x', ?, ?, ?, ?, '[]') ON CONFLICT(id) DO UPDATE SET ed = excluded.ed, " +
        'texto = excluded.texto', G, T - 60000, ed, texto, ed);
      const mic = (ab, en, t) => o.vozVivo({ g: { [G]: { sv: 'FFA', ab, en } } }, t);
      return { o, sql, llave, mic };
    };
    // los cruces que SALIERON (mensajes nuevos; las ediciones del mismo mensaje no cuentan)
    const cruces = () => pedidos.filter((p) => p.m === 'POST' && p.b && /⚔️ Cuartos: /.test(p.b.content || ''))
      .map((p) => [p.m, (p.b.content.match(/⚔️ Cuartos: [^\n]*/) || [''])[0], p.b.img || '']);

    // 0 · lo que manda la conexión de la llamada: vale 2 min 30 s y sólo de servidores de verdad
    {
      const { o } = await nuevo();
      o.vozVivo({ g: { [G]: { sv: 'FFA', ab: [ID.ana, 'x'], en: todos }, abc: { ab: [ID.bea] } } }, T);
      const v1 = o.vozDe(G, T + 60000);
      ok(v1 && v1.ab.join() === ID.ana && v1.en.length === 6 && !o.vozDe('abc', T) && o.vozDe(G, T + A.VOZ_FRESCA + 1) === null,
        'los micrófonos que manda la llamada valen 2 min 30 s; un ID que no es de Discord no entra', JSON.stringify(v1));
    }

    // 1 · salteada: la llave dice Cami vs Dora, y los que tienen el micrófono abierto son Eva y Fio
    {
      const { o, sql, llave, mic } = await nuevo();
      pedidos.length = 0;
      llave(GANA_ANA, T);
      mic([ID.eva, ID.fio], todos, T);
      await o.chatVivo(T);
      // ⏳ desde el 21/11/2026 la que se está jugando también ESPERA a su imagen (Dlx: «que se demore sí, pero que lleguen
      // juntas»): no sale nada y Eva vs Fio va a la cola sin mensaje
      const fila = sql.exec("SELECT msg, datos FROM vs_cola").toArray();
      ok(!cruces().length && fila.length === 1 && fila[0].msg === '' && JSON.parse(fila[0].datos).a.n === 'Eva'
        && sql.exec("SELECT 1 FROM chat_vivo WHERE m = 'voz'").toArray().length === 1,
      'la llave dice Cami vs Dora y los micrófonos abiertos son los de Eva y Fio: Eva vs Fio espera a su imagen, sin mandar nada',
      JSON.stringify({ cruces: cruces(), fila }));
      await o.chatVivo(T + 60000);
      ok(!cruces().length, 'un minuto después, sin imagen, sigue esperando aunque la batalla ya se esté jugando');
      const cola = o.vsCola('FFA', T + 70000).vs;
      await o.vsListo({ id: cola[0] && cola[0].id, url: IMG }, T + 90000);
      const cs = cruces();
      ok(cs.length === 1 && /\*\*Eva 🇵🇪\*\* vs \*\*Fio 🇺🇾\*\*/.test(cs[0][1]) && cs[0][2] === IMG,
        'llega la imagen: Eva vs Fio sale en ese momento, con ella', JSON.stringify(cs));
    }

    // 2 · alguien de la batalla de la llave no está en la llamada: no se puede estar jugando, no se anuncia
    {
      const { o, sql, llave, mic } = await nuevo();
      pedidos.length = 0;
      llave(GANA_ANA, T);
      mic([], todos.filter((x) => x !== ID.cami), T);
      await o.chatVivo(T);
      ok(!cruces().length && !sql.exec('SELECT 1 FROM vs_cola').toArray().length,
        'Cami no está en la llamada: Cami vs Dora no se anuncia', JSON.stringify(cruces()));
    }

    // 3 · en orden, con los micrófonos ya probados en esta llave: la que sigue espera sus micrófonos con la imagen lista
    {
      const { o, sql, llave, mic } = await nuevo();
      pedidos.length = 0;
      llave(CUARTOS, T);
      mic([ID.ana, ID.bea], todos, T);
      await o.chatVivo(T);
      // ⏳ Ana y Bea abren el micrófono: su cruce espera a su imagen (21/11/2026) y sale con ella
      const ab = o.vsCola('FFA', T + 30000).vs.find((x) => x.a && x.a.n === 'Ana');
      await o.vsListo({ id: ab && ab.id, url: R2_PRUEBA + '/vs/ffa-ab-mic.jpg' }, T + 60000);
      const c1 = cruces();
      llave(GANA_ANA, T + 4 * 60000);
      mic([], todos, T + 4 * 60000);
      const antes = pedidos.length;
      await o.chatVivo(T + 4 * 60000);
      const pre = sql.exec("SELECT id FROM vs_cola WHERE msg = '' AND clave LIKE '%:v:Cuartos:1'").toArray();
      const despues = pedidos.slice(antes).filter((p) => p.b);
      ok(c1.length === 1 && /Ana 🇦🇷\*\* vs \*\*Bea/.test(c1[0][1]) && /ffa-ab-mic/.test(c1[0][2]) && cruces().length === 1 && pre.length === 1
        && despues.some((p) => /✅/.test(p.b.content || '')),
      'Ana le ganó a Bea: el «✅» sale, y Cami vs Dora NO se anuncia todavía, pero su imagen ya se dibuja',
      JSON.stringify({ c1, cruces: cruces(), pre, despues: despues.map((p) => [p.m, String(p.b.content || '').slice(0, 80)]) }));
      const cola = o.vsCola('FFA', T + 5 * 60000).vs;
      const cd = cola.find((x) => x.a && x.a.n === 'Cami');
      const l1 = await o.vsListo({ id: cd && cd.id, url: IMG }, T + 6 * 60000);
      ok(!!cd && cd.b.n === 'Dora' && l1.espera && cruces().length === 1,
        'la imagen de Cami y Dora llega y el cruce sigue esperando: nadie abrió el micrófono',
        JSON.stringify({ l1, cola: cola.map((x) => [x.a.n, x.b.n]), cruces: cruces() }));
      mic([ID.cami, ID.dora], todos, T + 9 * 60000);
      await o.chatVivo(T + 9 * 60000);
      const c3 = cruces();
      ok(c3.length === 2 && /Cami 🇻🇪\*\* vs \*\*Dora 🇲🇽/.test(c3[1][1]) && c3[1][2] === IMG,
        'Cami y Dora abren el micrófono: el cruce sale en ese momento, con la imagen que ya estaba', JSON.stringify(c3));
    }

    // 4 · «¡Te toca!» con los micrófonos (`turnos()` con `turnosVivo()`): quién está en la llamada sale de los micrófonos,
    // sin preguntarle a Discord; y salteada, a los que la llave nombra no les suena
    {
      const { o, sql, llave, mic } = await nuevo();
      const sub = (k, n) => sql.exec('INSERT INTO subs (endpoint, p256dh, auth, alta, visto, quien) VALUES (?, ?, ?, ?, ?, ?)',
        'https://push.ejemplo/' + n, 'p', 'a', T, T, ID[k]);
      sub('cami', 1);
      sub('dora', 2);
      llave(GANA_ANA, T);
      pedidos.length = 0;
      mic([], todos.filter((x) => x !== ID.dora), T);
      await o.turnos(T);
      const t1 = o.leer('turnos') || {};
      const voz1 = sql.exec("SELECT id FROM hechos WHERE id LIKE 'turno:%:voz'").toArray().map((x) => x.id);
      ok(!pedidos.some((p) => /voice-states/.test(p.u)) && t1.en_llamada === 1 && t1.pedidos === 1
        && voz1.length === 1 && voz1[0].endsWith(':' + ID.cami + ':voz'),
      '«¡Te toca!»: Cami ya está en la llamada y se sabe por los micrófonos, sin preguntarle a Discord; a Dora se la llama',
      JSON.stringify({ t1, voz1, discord: pedidos.filter((p) => /voice-states/.test(p.u)).length }));
    }
    {
      const { o, sql, llave, mic } = await nuevo();
      const sub = (k, n) => sql.exec('INSERT INTO subs (endpoint, p256dh, auth, alta, visto, quien) VALUES (?, ?, ?, ?, ?, ?)',
        'https://push.ejemplo/' + n, 'p', 'a', T, T, ID[k]);
      sub('cami', 1);
      sub('dora', 2);
      llave(GANA_ANA, T);
      mic([ID.eva, ID.fio], todos, T);
      await o.turnos(T);
      const t2 = o.leer('turnos') || {};
      const nombrados = sql.exec('SELECT id FROM hechos WHERE id LIKE ? OR id LIKE ?', '%' + ID.cami + '%', '%' + ID.dora + '%').toArray();
      ok(t2.llamados === 2 && t2.sin_vinculo === 2 && !nombrados.length,
        'salteada (pelean Eva y Fio): a Cami y Dora, que la llave pone ahora, no les suena «¡Te toca!»',
        JSON.stringify({ t2, nombrados }));
    }

    // 6 · las batallas de una grabación (`batallasGrabacion()`, 21/11/2026): quién peleó con quién, con la cuenta de
    // cada uno, para que el grabador de Railway corte el audio por batalla
    {
      const { o, llave } = await nuevo();
      llave(GANA_ANA, T);
      const r = await o.batallasGrabacion({ g: G, desde: T - 60000, hasta: T + 60000 }, T + 60000);
      const L = r.llaves && r.llaves[0];
      const cu = L && L.rondas.find((R) => /cuartos/i.test(R.r));
      const b0 = cu && cu.b[0];
      ok(L && cu && cu.b.length === 3 && b0.lados.length === 2 && b0.lados[0][0].n === 'Ana' && b0.lados[0][0].id === ID.ana
        && b0.lados[1][0].id === ID.bea && b0.gano && /Ana/.test(b0.gano) && cu.b[2].lados[1][0].id === ID.fio,
      'las batallas de la llave, ronda por ronda, con la cuenta de Discord de cada lado y quién ganó', JSON.stringify(r).slice(0, 400));
      const nada = await o.batallasGrabacion({ g: G, desde: T + 5 * 3600000, hasta: T + 6 * 3600000 }, T + 6 * 3600000);
      ok(nada.llaves && !nada.llaves.length && (await o.batallasGrabacion({ g: 'x', desde: 1 })).error === 'datos',
        'una llave de otro rato no entra; sin servidor, nada');
    }
    // 👥 los equipos con guion (Cypherhood, 30/11: «TONY - DARNBLESS»): cada uno con su cuenta, no una persona sin cuenta
    {
      const { o, llave } = await nuevo();
      llave('# COPA V\n`[ CUARTOS ]`\n⌞Ana - Bea 🇦🇷⌝ 🆚 ⌞Cami 🇻🇪⌝\n⌞Dora 🇲🇽⌝ 🆚 ⌞Eva 🇵🇪⌝\n', T);
      const r = await o.batallasGrabacion({ g: G, desde: T - 60000, hasta: T + 60000 }, T + 60000);
      const b0 = r.llaves && r.llaves[0] && r.llaves[0].rondas[0].b[0];
      ok(b0 && b0.lados[0].length === 2 && b0.lados[0][0].id === ID.ana && b0.lados[0][1].id === ID.bea && b0.lados[1][0].id === ID.cami,
        '«Ana - Bea» es un equipo de dos, cada una con su cuenta', JSON.stringify(b0));
      ok(A.equiposConGuion('Park-Ji Sung + THO - LZZ') === 'Park-Ji Sung + THO + LZZ', '«Park-Ji Sung» sigue siendo un nombre');
    }

    // 5 · la final que espera sus micrófonos sale UNA vez (21/11/2026, DESGRACIAS EN TOKYO VOL 32 en FFA): el cruce
    // retenido no estaba en la cuenta de «la final ya va a salir», y el «🔥 La final de…» salía aparte
    {
      const { o, llave, mic } = await nuevo();
      pedidos.length = 0;
      const SEMIS = '# COPA V\n`[ SEMIFINALES ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Cami 🇻🇪⌝\n⌞Eva 🇵🇪⌝ 🆚 ⌞Bea 🇨🇱⌝\n';
      const FINAL = SEMIS + '`[ FINAL ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Eva 🇵🇪⌝\n';
      // los micrófonos aciertan una vez en esta llave (Ana y Cami): desde ahí, la de la llave espera los suyos
      llave(SEMIS, T);
      mic([ID.ana, ID.cami], todos, T);
      await o.chatVivo(T);
      const ac = o.vsCola('FFA', T + 20000).vs.find((x) => x.a && x.a.n === 'Ana');
      await o.vsListo({ id: ac && ac.id, url: R2_PRUEBA + '/vs/ffa-ac.jpg' }, T + 40000);
      // las dos semifinales jugadas y la final armada, con todos callados: el cruce de la final espera sus micrófonos
      llave(FINAL, T + 6 * 60000);
      mic([], todos, T + 6 * 60000);
      await o.chatVivo(T + 6 * 60000);
      await o.chatVivo(T + 9 * 60000);
      const sueltas = () => pedidos.filter((p) => p.m === 'POST' && p.b && /La final de/.test(p.b.content || ''));
      ok(!sueltas().length, 'el cruce de la final espera sus micrófonos: el «🔥 La final de…» no sale aparte',
        JSON.stringify(pedidos.filter((p) => p.m === 'POST' && p.b).map((p) => String(p.b.content || '').slice(0, 90))));
      const fin = o.vsCola('FFA', T + 9 * 60000 + 5000).vs.find((x) => x.ronda === 'Final' || /final/i.test(String(x.ronda)));
      if (fin) await o.vsListo({ id: fin.id, url: R2_PRUEBA + '/vs/ffa-final.jpg' }, T + 9 * 60000 + 10000);
      mic([ID.ana, ID.eva], todos, T + 10 * 60000);
      await o.chatVivo(T + 10 * 60000);
      const finales = pedidos.filter((p) => p.m === 'POST' && p.b && /Final: |La final de/.test(p.b.content || ''));
      ok(finales.length === 1 && /Final: /.test(finales[0].b.content) && !sueltas().length,
        'Ana y Eva abren el micrófono: la final sale una sola vez, con su cruce', JSON.stringify(finales.map((p) => p.b.content)));
    }
    globalThis.fetch = antesF;
  }
}

// 🎲 LAS APUESTAS SOBRE EL OBJETO DE VERDAD (07/10/2026, «A full»): se abre con botones, se apuesta con sus frenos, se
// cierra a los 3 minutos y se paga el pozo cuando la llave dice quién ganó
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    console.log('\n🎲 las apuestas, sobre el objeto\n');
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const CANAL = '555000000000000009';
    const kv = new Map([['cfg:111', JSON.stringify({ vivo: CANAL, vivo_nivel: 'full' })],
      ['web:lobby', JSON.stringify({ tabla: [{ n: 'Ana', k: 'ana', ovr: 88 }, { n: 'Bea', k: 'bea', ovr: 60 }] })],
      ['web:perfiles', JSON.stringify({ p: { ana: { du: [[1, 'Bea', 1]] }, bea: { du: [[1, 'Ana', 0]] } } })]]);
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
    o.state = o.state || {};
    o.state.storage = o.state.storage || { transactionSync: (f) => f() };
    if (!o.state.storage.transactionSync) o.state.storage.transactionSync = (f) => f();
    await new Promise((r) => setTimeout(r, 5));
    const antesF = globalThis.fetch;
    const pedidos = [];
    globalThis.fetch = async (u, op = {}) => {
      // 🖼️ el multipart de un adjunto (13/10/2026, `editarConAdjunto()`): se anota lo que manda
      const form = typeof FormData !== 'undefined' && op.body instanceof FormData;
      pedidos.push({ u: String(u), m: op.method || 'GET', form,
        b: form ? JSON.parse(op.body.get('payload_json')) : op.body ? vista(JSON.parse(op.body)) : null,
        f: form ? op.body.get('files[0]') : null });
      return new Response(JSON.stringify({ id: 'm' + pedidos.length }), { status: 200 });
    };
    const T = Date.parse('2026-10-07T23:00:00Z');
    const HORA_P = 3600000;
    const CU = '# COPA X\n`[ CUARTOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n';
    const llave = (texto, ed) => sql.exec('INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) ' +
      "VALUES ('9', '2', 'FFA', '111', 'x', ?, ?, ?, ?, '[]') ON CONFLICT(id) DO UPDATE SET ed = excluded.ed, " +
      'texto = excluded.texto', T - 60000, ed, texto, ed);
    llave(CU, T);
    await o.chatVivo(T);
    // ⏳ EL CRUCE ESPERA A SU IMAGEN (19/11/2026, Dlx: «que el mensaje se envíe cuando la imagen esté lista», `vsEspera()`):
    // no sale nada, no abre la apuesta y el vs va a la cola sin mensaje
    const espera0 = sql.exec('SELECT id, msg, clave FROM vs_cola').toArray();
    ok(pedidos.length === 0 && espera0.length === 1 && espera0[0].msg === '' && /:v:Cuartos:0$/.test(espera0[0].clave)
      && !sql.exec('SELECT * FROM apuestas').toArray().length,
    'A full: el cruce espera a su imagen: no sale nada, no abre la apuesta y el vs va a la cola sin mensaje', JSON.stringify(espera0));
    await o.chatVivo(T + 20000);
    ok(pedidos.length === 0 && sql.exec('SELECT COUNT(*) AS n FROM vs_cola').toArray()[0].n === 1,
      'mientras espera, la vuelta siguiente no lo manda ni lo encola otra vez');
    // 🖼️ la tarea se lo lleva y devuelve la imagen: el cruce sale EN ESE MOMENTO, con ella
    const cola = o.vsCola('FFA', T + 30000).vs;
    ok(cola.length === 1 && cola[0].a.n === 'Ana' && cola[0].b.n === 'Bea' && cola[0].ronda === 'Cuartos'
      && cola[0].titulo === 'LA REVANCHA' && o.vsCola('FFA', T + 31000).vs.length === 0,
    'el vs de dos va a la cola de las imágenes, y la tarea se lo lleva una sola vez', cola[0]);
    ok((await o.vsListo({ id: cola[0].id, url: 'https://otro.sitio/x.png' }, T + 35000)).error === 'url' && pedidos.length === 0,
      'la imagen tiene que ser nuestra (del bucket de las cartas), y sin ella no sale nada');
    const IMG = R2_PRUEBA + '/vs/ffa-abc.jpg';
    const vl = await o.vsListo({ id: cola[0].id, url: IMG }, T + 40000);
    const msg = pedidos[0] && pedidos[0].b;
    const ap = sql.exec('SELECT * FROM apuestas').toArray()[0];
    ok(vl.ok && vl.espera && pedidos.length === 1 && pedidos[0].m === 'POST' && !pedidos[0].form && msg.img === IMG
      && msg.orden.join() === '17,12,1,1' && sql.exec('SELECT msg FROM vs_cola WHERE id = ?', cola[0].id).toArray()[0].msg === 'm1'
      && ap && ap.abre === T + 40000,
    'la imagen llega y el cruce sale en ese momento: el recuadro, la imagen y debajo los botones; el vs queda atado al mensaje y la apuesta abre ahí',
    JSON.stringify({ vl, orden: msg && msg.orden, img: msg && msg.img, ap }));
    ok(pedidos.length === 1 && msg && /LA REVANCHA/.test(msg.content) && /Ana 🇦🇷\*\* vs \*\*Bea 🇨🇱/.test(msg.content)
      && /🎲 \*\*Apuestas abiertas/.test(msg.content) && msg.components && msg.components.length === 2 && ap && ap.estado === 'abierta'
      && /^ve:[0-9a-f]+:A:[0-9a-f]+$/.test(msg.components[0].components[0].custom_id) && /🗳️ /.test(msg.content)
      && msg.components.some((f) => f.components.some((x) => x.url === A.HUB_TARJETAS))
      // 📊 y «Ver estadísticas» en la misma fila, con su ficha ya guardada (02/11/2026)
      && msg.components.flatMap((f) => f.components).some((x) => /^vx:[0-9a-f]{12}$/.test(x.custom_id || '')
        && o.vsFicha(x.custom_id.slice(3)).ok && /Cara a cara/.test(JSON.stringify(o.vsFicha(x.custom_id.slice(3)).comps))),
    'A full: el cruce con su título, su apuesta y sus botones, en un solo mensaje; y como Ana y Bea no tienen tarjeta, debajo «Consigue tu tarjeta»',
    msg && msg.content);
    const ini = { inicial: 5000, desde: 0 };
    const pedir = async (d, t = T + 60000) => (await o.apostar(Object.assign({}, ini, d), t)).json();
    const U1 = '100000000000000001', U2 = '100000000000000002', U3 = '100000000000000003';
    const a1 = await pedir({ quien: U1, ap: ap.id, lado: 'A', monto: 100 });
    const a2 = await pedir({ quien: U1, ap: ap.id, lado: 'A', monto: 500 });
    const a3 = await pedir({ quien: U1, ap: ap.id, lado: 'B', monto: 50 });
    const a4 = await pedir({ quien: U2, ap: ap.id, lado: 'B', monto: 250 });
    const a5 = await pedir({ quien: U3, ap: ap.id, lado: 'A', monto: 50, clave: 'Ana' });
    const a6 = await pedir({ quien: U3, ap: ap.id, lado: 'A', monto: 75 });
    // 🎲 sin tope (11/11/2026): U1 suma 500 a sus 100 sin freno; el único freno es lo que tiene
    const a7 = await (o.apostar({ quien: U2, ap: ap.id, lado: 'B', monto: 999999, inicial: 5000, libre: true }, T + 60000)).json();
    ok(a1.ok && a1.saldo === 4900 && a2.ok && a2.total === 600 && a3.error === 'otro lado' && a4.ok && a4.pozo === 850
      && a5.error === 'propia' && a6.error === 'datos' && a7.error === 'saldo' && a7.saldo === 4750,
    'los frenos: sin tope (sólo el saldo), un solo lado, no en tu batalla, sólo los montos de los botones',
    JSON.stringify([a1, a2, a3, a4, a5, a6, a7]));
    // 🎲 el modal (04/11/2026): cualquier monto hasta lo que tenga (sin tope desde el 11/11), y lo que muestra antes de apostar
    const libre = (o.apostar({ quien: U3, ap: ap.id, lado: 'A', monto: 137, inicial: 5000, libre: true }, T + 2 * 60000), 0);
    const libreJ = await (o.apostar({ quien: U3, ap: ap.id, lado: 'A', monto: 13, inicial: 5000, libre: true }, T + 2 * 60000)).json();
    const sinLibre = await (o.apostar({ quien: U3, ap: ap.id, lado: 'A', monto: 13, inicial: 5000 }, T + 2 * 60000)).json();
    const cero = await (o.apostar({ quien: U3, ap: ap.id, lado: 'A', monto: 0, inicial: 5000, libre: true }, T + 2 * 60000)).json();
    const info = o.apuestaInfo({ quien: U3, ap: ap.id, inicial: 5000 }, T + 2 * 60000);
    ok(libre === 0 && libreJ.ok && libreJ.total === 150 && sinLibre.error === 'datos' && cero.error === 'datos' && info.abierta && info.saldo === 4850 && info.queda === 4850 && info.ya === 150
      && !('tope' in info) && !o.apuestaInfo({ quien: U3, ap: ap.id, inicial: 5000 }, T + 60 * 60000).abierta,
    'desde el modal vale cualquier monto de 1 a lo que tenga, y antes dice cuánto tiene', JSON.stringify([libreJ, sinLibre, cero, info]));
    // 🔒 quién no puede apostar (02/01/2027): la cuenta de menos de 30 días, quien pidió borrar lo suyo, y quien compite en esa
    // batalla aunque la llave lo escriba de otra manera (`gente` ya dice quién es). A los tres, el botón les deja el voto
    const ahoraAp = T + 2 * 60000, NUEVA = String((BigInt(ahoraAp - 3 * 24 * 3600000) - 1420070400000n) << 22n), SALIO = '100000000000000009';
    const gAntes = sql.exec('SELECT gente FROM apuestas WHERE id = ?', ap.id).toArray()[0].gente;
    sql.exec('UPDATE apuestas SET gente = ? WHERE id = ?', JSON.stringify([['Ana MC'], ['Bea']]), ap.id);
    o.bajasMem = new Set([SALIO]);
    const poner = async (x) => (await o.apostar(Object.assign({ ap: ap.id, lado: 'B', monto: 20, inicial: 5000, libre: true }, x), ahoraAp)).json();
    const noVan = [await poner({ quien: NUEVA }), await poner({ quien: SALIO }), await poner({ quien: U3, clave: 'ana-mc' })];
    const dicen = [{ quien: NUEVA }, { quien: SALIO }, { quien: U3, clave: 'ana-mc' }, { quien: U3, clave: 'otro' }]
      .map((x) => o.apuestaInfo(Object.assign({ ap: ap.id, inicial: 5000 }, x), ahoraAp));
    const precioBaja = await o.precio({ quien: SALIO, cabeza: 'ana', monto: 100, inicial: 5000, tope: 20000, fin: ahoraAp + 1e9 }).json();
    o.bajasMem = null;
    sql.exec('UPDATE apuestas SET gente = ? WHERE id = ?', gAntes, ap.id);
    ok(noVan.map((x) => x.error).join() === 'nueva,baja,propia' && dicen.map((x) => x.no).join() === 'nueva,baja,propia,' && dicen[2].propia && !dicen[3].propia
      && precioBaja.error === 'baja' && !sql.exec('SELECT 1 FROM apostado WHERE quien IN (?, ?)', NUEVA, SALIO).toArray().length,
    'no apuestan la cuenta nueva, quien pidió salir ni quien compite en esa batalla (aunque la llave lo escriba distinto), y quien salió no pone precios',
    JSON.stringify([noVan, dicen.map((x) => x.no), precioBaja]));
    await (o.apostar({ quien: U3, ap: ap.id, lado: 'A', monto: 150, inicial: 5000, libre: true }, T + 2 * 60000)).json();
    sql.exec("DELETE FROM apostado WHERE ap = ? AND quien = ?", ap.id, U3);
    sql.exec("DELETE FROM tienda WHERE quien = ? AND id LIKE 'ap:%'", U3);
    pedidos.length = 0;
    await o.chatVivo(T + 4 * 60000);
    const cierre = pedidos.find((p) => p.m === 'PATCH');
    ok(cierre && /🔒 Apuestas cerradas · pozo de \*\*850\*\* entre 2/.test(cierre.b.content) && cierre.b.components[0].components.every((c) => !c.disabled)
      && /🗳️ /.test(cierre.b.content) && cierre.b.components.length === 2 && /^qg:/.test(cierre.b.components[0].components[0].custom_id) && cierre.b.components.flatMap((f) => f.components).some((x) => x.url === A.HUB_TARJETAS)
      && cierre.b.components.flatMap((f) => f.components).some((x) => /^vx:/.test(x.custom_id || ''))
      && (await pedir({ quien: U3, ap: ap.id, lado: 'A', monto: 50 }, T + 4 * 60000)).error === 'cerrada', 'a los 3 minutos cierra la apuesta: dice el pozo, no se puede apostar y quedan los botones del voto, sin perder su renglón');
    pedidos.length = 0;
    llave(CU + '`[ SEMIFINALES ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞⌝\n', T + 6 * 60000);
    await o.chatVivo(T + 6 * 60000);
    const pago = pedidos.find((p) => p.m === 'PATCH' && /🏆 Ganó/.test(p.b.content));
    ok(pago && /Ganó \*\*Ana\*\*: el pozo de \*\*850\*\* se repartió entre 1 que acertó/.test(pago.b.content)
      && pago.b.components.flatMap((f) => f.components).some((x) => x.url === A.HUB_TARJETAS) && !pago.b.components.flatMap((f) => f.components).some((x) => /^(ve|qg|ap):/.test(x.custom_id || ''))
      && o.saldo(U1, 0, 5000) === 5250 && o.saldo(U2, 0, 5000) === 4750 && sql.exec('SELECT estado FROM apuestas WHERE id = ?', ap.id).toArray()[0].estado === 'pagada',
    'gana Ana: U1 se lleva el pozo entero (850, puso 600), U2 pierde sus 250, y el mensaje lo dice', JSON.stringify({ ped: pedidos.map((x) => [x.m, String((x.b && x.b.content) || '').slice(0, 90)]), est: sql.exec('SELECT estado, ganador, ronda, a, b FROM apuestas').toArray(), s1: o.saldo(U1, 0, 5000), s2: o.saldo(U2, 0, 5000) }));
    // 🏁 la imagen del resultado ya no se dibuja (Dlx, 11/11/2026: «si gasta mucho, sólo quítalo, es innecesario»): era la mitad
    // de los dibujos del VS. El «✅ Pasa Ana» sigue en el texto; el vs queda como salió
    ok(!sql.exec('SELECT datos FROM vs_cola').toArray().some((x) => JSON.parse(x.datos).gano),
      'cuando el chat dice «✅ Pasa Ana», no se dibuja otra imagen del vs');
    // 🏳️ dos que se llaman igual: decide la bandera, y sin bandera no se adivina (antes ganaba el último de la tabla)
    kv.set('web:lobby', JSON.stringify({ tabla: [{ n: 'Ana', k: 'ana', ovr: 88, cc: 'ar' }, { n: 'Volk', k: 'volk', cc: 'mx' },
      { n: 'Volk', k: 'volk-co', cc: 'co' }] }));
    o.cruceMem = null;
    const dcH = await o.datosCruce(T + 9 * 60000);
    ok(dcH.buscar('Volk', '🇨🇴') === 'volk-co' && dcH.buscar('Volk 🇲🇽') === 'volk' && dcH.buscar('Volk') === ''
      && dcH.buscar('Ana') === 'ana' && A.genteChat('Volk 🇨🇴', dcH.buscar, dcH.tabla)[0].k === 'volk-co',
    'dos que se llaman igual: decide la bandera de la llave; sin bandera no se adivina (queda la silueta, no la carta de otro)');
    o.cruceMem = null;
    // 👕 la carta del VS (04/11/2026): la de ESE servidor si es el suyo; si no, la de Temporada, y si no, la que tenga
    kv.set('web:lobby', JSON.stringify({ r2: 'https://r2', cartas: ['temporada', 'servidor'], tabla: [
      { n: 'Uno', k: 'uno', sv: 'FFA', c: ['temporada', 'servidor'], cv: '7.9' }, { n: 'Dos', k: 'dos', sv: 'DRA', c: ['servidor'], cv: '.4' }] }));
    const dcC = await o.datosCruce(T + 9 * 60000);
    ok(/uno\/servidor\.webp\?v=9$/.test(dcC.cartaDe('uno', 'FFA')) && /uno\/temporada\.webp\?v=7$/.test(dcC.cartaDe('uno', 'SR'))
      && /dos\/servidor\.webp/.test(dcC.cartaDe('dos', 'FFA')) && dcC.cartaDe('nadie', 'FFA') === '',
    'el VS usa la carta de ese servidor si es el suyo; en otro, la de Temporada, y si sólo tiene otra, ésa', JSON.stringify([dcC.cartaDe('uno', 'FFA'), dcC.cartaDe('uno', 'SR')]));
    o.cruceMem = null;
    // 🔴 quien no entra en los 200 del lobby también tiene carta: su fila viene en su perfil
    kv.set('web:perfiles', JSON.stringify({ p: { tres: { f: { n: 'Tres Ceros', k: 'tres', sv: 'FRZ', c: ['servidor'], cv: '.2', ovr: 40 } } } }));
    const dcF = await o.datosCruce(T + 9 * 60000);
    ok(dcF.buscar('Tres Ceros') === 'tres' && /tres\/servidor\.webp\?v=2$/.test(dcF.cartaDe('tres', 'FRZ')) && dcF.tabla.tres.ovr === 40 && dcF.tabla.uno,
      'alguien fuera de los 200 de la tabla sale con su carta y su OVR, sin perder a los de la tabla', JSON.stringify(Object.keys(dcF.tabla)));
    // 🃏 la carta de ESE servidor, si la tiene y puede tenerla: la misma de /card
    sql.exec('INSERT OR REPLACE INTO persona (k, v, t) VALUES (?, ?, ?)', 'p:uno', JSON.stringify({ cs: ['temporada', 'servidor'], sv: 'FFA', svc: ['FRZ', 'FFA'] }), 1);
    sql.exec('INSERT OR REPLACE INTO persona (k, v, t) VALUES (?, ?, ?)', 'p:dos', JSON.stringify({ cs: ['servidor'], sv: 'FFA', svc: ['FFA'] }), 1);
    sql.exec('INSERT OR REPLACE INTO persona (k, v, t) VALUES (?, ?, ?)', 'p:tres', JSON.stringify({ cs: [], svc: ['FRZ'] }), 1);
    ok(/uno\/sv-frz\.webp$/.test(dcF.cartaDe('uno', 'FRZ')) && /uno\/servidor\.webp/.test(dcF.cartaDe('uno', 'FFA'))
      && /uno\/temporada\.webp/.test(dcF.cartaDe('uno', 'SR')) && /tres\/servidor\.webp/.test(dcF.cartaDe('tres', 'FRZ'))
      && /uno\/temporada\.webp/.test(dcF.cartaDe('uno', 'FDS')),
    'en un servidor donde está, su carta de ese servidor; en el suyo, la suya; donde no está, la de Temporada', dcF.cartaDe('uno', 'FRZ'));
    sql.exec("DELETE FROM persona WHERE k IN ('p:uno', 'p:dos', 'p:tres')");
    kv.delete('web:perfiles');
    o.cruceMem = null;
    // 🏁 la imagen del resultado ya no se dibuja (11/11/2026): Dlx, «si gasta mucho, sólo quítalo, es innecesario»
    ok(typeof o.vsResultado === 'undefined', 'la imagen del resultado ya no existe');
    sql.exec("DELETE FROM vs_cola WHERE msg = 'MG'");
    // 📝 la fase de inscripciones: desde tres anotados de verdad, UN mensaje, que se edita cuando se suman más
    sql.exec('DELETE FROM vivo');
    const AN = '1557000000000000000';
    o.sql.exec('INSERT INTO avisos (id, sv, cuerpo, desde, hasta, creado, estado) VALUES (?, ?, ?, ?, ?, ?, 1)', AN, 'FFA',
      JSON.stringify({ tipo: 'evento', sv: 'FFA', t: 'COPA Y', ini: T + 3 * HORA_P, cup: '8', url: 'https://discord.com/channels/111/2/' + AN }),
      T, T + HORA_P, T + 10 * 60000);
    o.guardar('anotados', { ev: { [AN]: [['Ana 🇦🇷', 'ar', 'ana', 1], ['Bea 🇨🇱', 'cl', 'bea', 1], ['yo', '', '', 0], ['Dora 🇲🇽', 'mx', '', 1]] } });
    pedidos.length = 0;
    await o.inscriptosChat(T + 20 * 60000);
    const i1 = pedidos[0];
    o.guardar('anotados', { ev: { [AN]: [['Ana 🇦🇷', 'ar', 'ana', 1], ['Bea 🇨🇱', 'cl', 'bea', 1], ['Dora 🇲🇽', 'mx', '', 1], ['Eva 🇵🇪', 'pe', '', 1]] } });
    await o.inscriptosChat(T + 21 * 60000);
    const n21 = pedidos.length;
    await o.inscriptosChat(T + 23 * 60000);
    const i2 = pedidos[1];
    ok(i1 && i1.m === 'POST' && /📝 \*\*COPA Y\*\* · ya se anotaron \*\*3\*\* de 8: Ana, Bea, Dora/.test(i1.b.content) && !/yo/.test(i1.b.content.split('\n')[0])
      && n21 === 1 && i2 && i2.m === 'PATCH' && /\*\*4\*\* de 8/.test(i2.b.content),
    'inscripciones: tres anotados de verdad («yo» no cuenta), un mensaje, y se edita a los 2 minutos cuando se suman más',
    JSON.stringify(pedidos.map((x) => [x.m, (x.b && x.b.content) || ''])));
    globalThis.fetch = antesF;
  }
}

// 🎟️ EL PASE DE RAPERO SOBRE EL OBJETO DE VERDAD (05/10/2026; con XP desde el 06/10): las Tareas dan XP y la XP sube de
// nivel, cada nivel paga una vez, una cumplida no se pierde, sólo cuentan los miembros de DRA, y después del último
// sigue la cola. Con `node:sqlite`, como el bot en vivo, y con el reloj quieto: las diarias dependen del día del este
{
  // las cuentas puras: el día del este (con el cambio de hora), las diarias como en Python, el nivel y la cola
  const H = 3600000;
  ok(A.rangoDiaET('2026-10-07').join() === [Date.UTC(2026, 9, 7, 4), Date.UTC(2026, 9, 8, 4)].join()
    && A.rangoDiaET('2026-11-01').join() === [Date.UTC(2026, 10, 1, 4), Date.UTC(2026, 10, 2, 5)].join()
    && A.finDiaET(Date.UTC(2026, 10, 3, 4, 30)) === Date.UTC(2026, 10, 3, 5),
  'el día del este: de medianoche a medianoche, y el del cambio de hora dura 25 horas');
  const DIARIAS = [['entrar', 'Entra hoy', '', 'activo', 1, 150], ['felicitar1', 'Felicita a alguien', '', 'fel', 1, 150],
    ['vivo1', 'Mira una llave en vivo', '', 'vivo', 1, 150]];
  const d12 = A.paseDelDia({ diarias: DIARIAS, por_dia: 2 }, '2026-10-12').map((t) => t[0]);
  const d13 = A.paseDelDia({ diarias: DIARIAS, por_dia: 2 }, '2026-10-13').map((t) => t[0]);
  ok(d12.join() === 'entrar,felicitar1' && d13.join() === 'entrar,vivo1',
    'las diarias: «Entra hoy» siempre y la otra se turna, igual que `diarias_de()` de bot/pase.py', d12 + ' / ' + d13);
  const UMB = Array.from({ length: 30 }, (_, i) => (i < 3 ? 300 * (i + 1) : 900 + 1000 * (i - 2)));
  const C0 = { niveles: 30, umbrales: UMB, cola: [1000, 300] };
  ok(A.nivelDeXP(C0, 299) === 0 && A.nivelDeXP(C0, 300) === 1 && A.nivelDeXP(C0, 1899) === 3 && A.nivelDeXP(C0, 99999) === 30
    && A.paseCola(C0, 27899) === 0 && A.paseCola(C0, 27900) === 0 && A.paseCola(C0, 30650) === 2,
  'el nivel sale de la XP (300 el primero, 27.900 el 30) y la cola cuenta de a 1.000 después del último');

  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (!DatabaseSync) {
    console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el Pase no se prueba sobre el objeto');
  } else {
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
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    // ⏱️ el miércoles 07/10/2026 a las 2 PM del este; la semana arrancó el lunes a las 11 AM
    const relojReal = Date.now;
    const FIJO = Date.UTC(2026, 9, 7, 18, 0), DIA = 24 * H;
    Date.now = () => FIJO;
    const tienda = (q) => sql.exec('SELECT id, monto FROM tienda WHERE quien = ? ORDER BY id', q).toArray();
    try {
      const ini = Date.UTC(2026, 9, 5, 15, 0), fin = ini + 7 * DIA, SEM = '2026-10-05';
      const ANA = '111111111111111111', BEA = '222222222222222222', CAMI = '333333333333333333';
      const ESP = { 1: ['tarjeta', 'Temporada'], 5: ['insignia', 'Pase Bronce'], 10: ['titulo', 'De la casa'],
        15: ['insignia', 'Pase Plata'], 20: ['color', '#F5C542'], 25: ['titulo', 'Pilar de DRA'], 30: ['insignia', 'Pase Oro'] };
      const PREMIOS = Array.from({ length: 30 }, (_, i) => [i + 1, 150].concat(ESP[i + 1] || ['', '']));
      const SEMANALES = [['dias', 'Entra 3 días', '', 'activo', 3, 500], ['felicitar', 'Felicita a 3', '', 'fel', 3, 500],
        ['dra', 'Juega en DRA', '', 'dra', 1, 500], ['vivo', 'Mira 2 llaves', '', 'vivo', 2, 500],
        ['precio', 'Pon precio', '', 'precio', 1, 500]];
      const TEMPORADA = [['fel10', 'Felicita a 10', '', 'fel', 10, 1500], ['vivo5', 'Mira 5 llaves', '', 'vivo', 5, 1500],
        ['dra3', 'Juega 3 en DRA', '', 'dra', 3, 2000], ['fel20', 'Felicita a 20', '', 'fel', 20, 2000],
        ['vivo10', 'Mira 10 llaves', '', 'vivo', 10, 2000], ['caza', 'Caza a un buscado', '', 'caza', 1, 3000],
        ['dra5', 'Juega 5 en DRA', '', 'dra', 5, 3000], ['dias30', 'Entra 30 días', '', 'activo', 30, 3000]];
      const CFG = { temp: 'prueba', niveles: 30, umbrales: UMB, cola: [1000, 300], diarias: DIARIAS, por_dia: 2,
        semanales: SEMANALES, temporada: TEMPORADA, premios: PREMIOS, publicar: [10, 30], legado: { misiones: 500 } };
      const ciclo = (v, hechas) => o.paseCiclo({ v, cfg: CFG, sem: [[SEM, ini, fin]], miembros: [ANA, BEA], hechas });
      const xp = (q) => o.paseDe(q).xp;
      const tarea = (p, lista, id) => (lista === 'temporada' ? p.temporada : p[lista].tareas).find((t) => t.id === id);
      ok(o.paseCiclo({ v: 'x', cfg: Object.assign({}, CFG, { umbrales: UMB.slice(0, 29) }), sem: [], miembros: [], hechas: {} }).error
        && o.paseCiclo({ v: 'x', cfg: Object.assign({}, CFG, { temporada: TEMPORADA.concat([DIARIAS[0]]) }), sem: [], miembros: [],
          hechas: {} }).error && !o.leer('pase_v'),
      'el objeto no toma un Pase con umbrales que no alcanzan, ni con una Tarea repetida entre dos listas');
      let r = ciclo('v1', { [ANA]: { [SEM]: [1, 0] }, [CAMI]: { [SEM]: [1, 1] } });
      let p = o.paseDe(ANA);
      ok(r.cambio && r.niveles === 1 && p.miembro && p.xp === 500 && p.nivel === 1 && p.desde === 300 && p.hasta === 600
        && tarea(p, 'semana', 'dra').hecha && tienda(ANA).length === 1 && tienda(ANA)[0].id === 'pase:prueba:' + ANA + ':1'
        && tienda(ANA)[0].monto === 150,
      'el Pase: Ana jugó en DRA, una semanal son 500 XP, sube al nivel 1 y cobra sus 150 una vez', JSON.stringify(p).slice(0, 200));
      const pc = o.paseDe(CAMI);
      ok(ciclo('v1', {}).cambio === false && pc.miembro === false && pc.nivel === 0 && !tienda(CAMI).length
        && pc.semana.tareas.length === 5 && pc.hoy.tareas.length === 2 && pc.temporada.length === 8 && pc.hoy.dia === '2026-10-07'
        && pc.hoy.fin === Date.UTC(2026, 9, 8, 4),
      'lo mismo del ciclo no se vuelve a guardar; Cami no es miembro de DRA: ve las Tareas (2 de hoy, 5, 8), sin nivel ni Tienda');
      for (const dia of ['2026-10-05', '2026-10-06']) sql.exec('INSERT INTO activo (quien, dia) VALUES (?, ?)', ANA, dia);
      o.paseRevisar(ANA);
      p = o.paseDe(ANA);
      ok(xp(ANA) === 650 && p.nivel === 2 && tarea(p, 'semana', 'dias').lleva === 2 && !tarea(p, 'semana', 'dias').hecha
        && !tarea(p, 'hoy', 'entrar').hecha,
      'dos días de tres no cumplen la semanal; el de ayer sí es la diaria de ayer (+150): 650 XP, nivel 2');
      o.diaActivo(ANA, '2026-10-07');
      p = o.paseDe(ANA);
      ok(p.xp === 1300 && p.nivel === 3 && tarea(p, 'semana', 'dias').hecha && tarea(p, 'hoy', 'entrar').hecha,
        'entrar hoy: la diaria (+150) y el tercer día de la semana, cualquiera y no seguido (+500)');
      const hoy2 = A.paseDelDia(CFG, '2026-10-07')[1][0];
      for (const id of ['a1b2c3d4e5f6', 'a1b2c3d4e5f7']) o.aplaudir({ quien: ANA, pub: { id, tipo: 'campeon' } });
      p = o.paseDe(ANA);
      ok(tarea(p, 'semana', 'felicitar').lleva === 2 && !tarea(p, 'semana', 'felicitar').hecha
        && tarea(p, 'temporada', 'fel10').lleva === 2 && p.xp === 1300 + (hoy2 === 'felicitar1' ? 150 : 0),
      'dos aplausos de tres todavía no cumplen la semanal; cuentan para la de temporada (y para la diaria, si hoy es ésa)');
      o.aplaudir({ quien: ANA, pub: { id: 'a1b2c3d4e5f8', tipo: 'campeon' } });
      o.aplaudir({ quien: ANA, pub: { id: 'a1b2c3d4e5f8', tipo: 'campeon' } });
      ok(tarea(o.paseDe(ANA), 'semana', 'felicitar').hecha && tarea(o.paseDe(ANA), 'temporada', 'fel10').lleva === 3,
        'el tercer aplauso la cumple, y aplaudir dos veces lo mismo no suma');
      o.aplaudir({ quien: CAMI, pub: { id: 'a1b2c3d4e5f6', tipo: 'campeon' } });
      ok(!sql.exec('SELECT 1 FROM pase_log WHERE quien = ?', CAMI).toArray().length,
        'lo de quien no es miembro no se anota en el Pase');
      r = o.paseVivo({ quien: ANA, llave: '9' });
      ok(r.cuenta === false, 'sin nada en vivo, mirar no cuenta');
      for (const id of ['9', '10']) {
        sql.exec("INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto) VALUES (?, '2', 'DRA', '1', 'x', ?, ?, 'llave', ?)",
          id, FIJO - 60000, FIJO, FIJO);
      }
      const antesV = xp(ANA);
      r = o.paseVivo({ quien: ANA, llave: '9' });
      const rb = o.paseVivo({ quien: BEA, llave: '9' });
      p = o.paseDe(ANA);
      ok(r.cuenta && rb.cuenta && o.paseVivo({ quien: CAMI, llave: '9' }).cuenta === false
        && tarea(p, 'semana', 'vivo').lleva === 1 && p.xp === antesV + (hoy2 === 'vivo1' ? 150 : 0),
      'con una llave en vivo, mirarla cuenta (Ana y Bea); a Cami, que no es miembro, no');
      o.paseVivo({ quien: ANA, llave: '9' });
      ok(tarea(o.paseDe(ANA), 'semana', 'vivo').lleva === 1, 'la misma llave dos veces es una');
      o.paseVivo({ quien: ANA, llave: '10' });
      ok(tarea(o.paseDe(ANA), 'semana', 'vivo').hecha && o.paseVivo({ quien: BEA, llave: '77' }).cuenta === false
        && o.paseVivo({ quien: BEA, llave: 'ver:77' }).cuenta === false,
      'dos llaves distintas cumplen la semanal; una que no está en vivo no cuenta (revisión del 05/10)');
      const antesP = xp(ANA);
      o.precio({ quien: ANA, cabeza: 'Zoe', monto: 100, inicial: 5000, tope: 20000, fin: FIJO + DIA, desde: 0 });
      ok(tarea(o.paseDe(ANA), 'semana', 'precio').hecha && xp(ANA) === antesP + 500, 'poner un precio cumple la semanal');
      const antesC = xp(ANA);
      ciclo('v2', { [ANA]: { [SEM]: [3, 1] } });
      p = o.paseDe(ANA);
      ok(tarea(p, 'temporada', 'dra3').hecha && tarea(p, 'temporada', 'caza').hecha && !tarea(p, 'temporada', 'dra5').hecha
        && p.xp === antesC + 2000 + 3000,
      'el ciclo dice tres eventos en DRA y una caza: dos de temporada (+2.000 y +3.000)');
      const pagos = tienda(ANA).length, nivelA = p.nivel;
      ciclo('v3', {});
      p = o.paseDe(ANA);
      ok(tarea(p, 'semana', 'dra').hecha && tarea(p, 'temporada', 'caza').hecha && p.nivel === nivelA && tienda(ANA).length === pagos,
        'el ciclo corrige la llave y Ana ya no jugó: lo cumplido no se pierde, y nada se cobra dos veces');
      const bA = sql.exec("SELECT titulo, url FROM bandeja WHERE quien = ? AND clave = 'pase:prueba'", ANA).toArray();
      ok(bA.length === 1 && bA[0].titulo.includes('Nivel ' + nivelA) && /\/freestyle-rap\/pase$/.test(bA[0].url),
        'a la campana, uno solo que se pisa: «Nivel ' + nivelA + ' del Pase»', JSON.stringify(bA));
      const pr = o.pasePremios(o.paseDatos().cfg, 21);
      ok(pr.titulo === 'De la casa' && pr.color === '#F5C542' && pr.insignias.length === 2 && pr.insignias[1][1] === 'Pase Plata',
        'en el nivel 21: el título del 10, el color del 20 y dos insignias');
      // la semana de prueba tenía «Completá tus misiones»: lo cumplido sigue valiendo lo que una semanal (`legado`)
      sql.exec("INSERT INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, 'prueba', ?, 'misiones', 1)", BEA, SEM);
      ok(xp(BEA) === 500 + (hoy2 === 'vivo1' ? 150 : 0) && o.paseDe(BEA).nivel >= 1,
        'la Tarea vieja de la prueba («misiones») sigue valiendo: Bea no pierde su nivel 1 ni su tarjeta',
        xp(BEA) + ' ' + hoy2 + ' ' + JSON.stringify(sql.exec('SELECT sem, tarea FROM pase_hecho WHERE quien = ?', BEA).toArray()));
      // 🏛️ BEA LLEGA AL 30 Y SIGUE: el Salón, los hitos para Publicaciones y la cola. Lo de antes se le pone a mano;
      // lo último, con lo de verdad (el ciclo y un día), para que lo vea `paseRevisar()`
      const meter = (sem, ids) => {
        for (const id of ids) {
          sql.exec('INSERT OR IGNORE INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, ?, ?, ?, 1)', BEA, 'prueba', sem, id);
        }
      };
      meter('temp', TEMPORADA.map((t) => t[0]));
      for (const w of ['w1', 'w2', 'w3']) meter(w, SEMANALES.map((t) => t[0]));
      meter('w4', ['dias', 'felicitar', 'dra']);
      sql.exec("INSERT INTO idk (id, k, t) VALUES (?, 'bea', 1)", BEA);
      const x0 = xp(BEA);
      ok(x0 === 27650 && o.paseDe(BEA).nivel === 29, 'Bea, a 250 XP del final: nivel 29', x0);
      ciclo('v4', { [BEA]: { [SEM]: [1, 0] } });
      const pb = o.paseDe(BEA);
      const bandejaDe = (q) => sql.exec("SELECT titulo, cuerpo FROM bandeja WHERE quien = ? AND clave = 'pase:prueba'", q).toArray();
      let bB = bandejaDe(BEA);
      ok(pb.nivel === 30 && pb.xp === 28150 && pb.hasta === null && pb.cola === 0 && pb.salon === 1 && pb.completos.join() === 'prueba'
        && tienda(BEA).filter((x) => /:\d+$/.test(x.id)).length === 30 && bB.length === 1 && bB[0].titulo.includes('Nivel 30')
        && bB[0].cuerpo.includes('Pase Oro') && bB[0].cuerpo.includes('Salón del Pase'),
      'jugó en DRA y completa el Pase: los 30 niveles pagan una vez cada uno, entra primera al Salón y le llega a la campana',
      JSON.stringify({ xp: pb.xp, nivel: pb.nivel, cola: pb.cola, salon: pb.salon, completos: pb.completos, bandeja: bB }));
      meter('w5', SEMANALES.map((t) => t[0]));
      meter('w6', ['dias', 'felicitar']);
      meter('d:2026-10-01', ['entrar']);
      o.diaActivo(BEA, '2026-10-07');
      const pb2 = o.paseDe(BEA);
      bB = bandejaDe(BEA);
      ok(pb2.xp === 31950 && pb2.cola === 4 && tienda(BEA).filter((x) => /:c\d+$/.test(x.id)).length === 4
        && bB.length === 1 && bB[0].titulo.includes('Pase completo · +4') && bB[0].cuerpo.includes('+300'),
      'después del 30, la cola: cada 1.000 XP paga 300, una vez cada paso, y la campana lo dice',
      JSON.stringify({ xp: pb2.xp, cola: pb2.cola, bandeja: bB }));
      const niv = o.paseNiveles();
      ok(niv.niveles[BEA] === 30 && niv.niveles[ANA] === nivelA && nivelA === 10 && !niv.niveles[CAMI]
        && niv.hitos.map((h) => h[0] + ':' + h[1] + ':' + h[3]).sort().join() === [ANA + ':10:', BEA + ':10:bea', BEA + ':30:bea'].join(),
      'para el ciclo: los niveles y los hitos (Ana llegó al 10; Bea al 10 y al 30), con la clave del perfil si la tiene',
      JSON.stringify(niv.hitos) + ' Ana ' + nivelA);
      sql.exec("INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, 'prueba', 'ana', 3)", ANA);
      const ps = o.pases();
      ok(ps.n.ana && ps.n.ana[0] === nivelA && ps.n.bea && ps.n.bea[0] === 30 && ps.n.bea[2] === '#F5C542'
        && ps.salon.prueba.length === 1 && ps.salon.prueba[0][0] === 'bea' && ps.cfg.semanales.length === 5,
      'para los perfiles, por clave: Ana y Bea con su nivel; el Salón del Pase con Bea; y lo público del Pase');
      // ⚡ LA XP DE TODOS, SUMADA Y GUARDADA (10/11/2026, `paseXPs()`): tiene que dar siempre lo mismo que contarla de cero
      {
        const c = o.paseDatos().cfg;
        // (`meter()` escribe por debajo del objeto, sin el gancho de las escrituras: lo guardado hasta acá no cuenta)
        o.pxpOlvidar();
        const fresca = () => JSON.stringify(Object.entries(o.paseXPsArmar(c)).sort());
        const guardada = () => JSON.stringify(Object.entries(o.paseXPs(c)).sort());
        const g0 = guardada(), f0 = fresca();
        const hay0 = !!o.leer('pase_xps');
        // cobrar una Tarea la arregla, sin tirarla: como `anotar()` de `paseRevisar()` (con `pxpSuave`) y `pxpParche()`.
        // (A esta altura a Ana no le queda ninguna fácil de cumplir de verdad: se anota a mano, por el mismo camino)
        const xpA0 = o.paseXP(ANA, c);
        o.pxpSuave = true;
        try {
          o.sql.exec("INSERT OR IGNORE INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, ?, 'e:prueba', 'caza', ?)", ANA, c.temp, FIJO);
        } finally { o.pxpSuave = false; }
        o.pxpParche(ANA, c);
        const xpA1 = o.paseXP(ANA, c);
        ok(/pxpSuave = true/.test(String(o.paseRevisarYa)) && /pxpParche\(quien, cfg\)/.test(String(o.paseRevisarYa)),
          'paseRevisar() anota las Tareas sin tirar la XP guardada y después se la arregla a esa persona');
        const hay1 = !!o.leer('pase_xps');
        const g1 = guardada(), f1 = fresca();
        ok(hay0 && g0 === f0 && xpA1 > xpA0 && hay1 && g1 === f1 && JSON.parse(g1).find((x) => x[0] === ANA)[1] === xpA1,
          'la XP guardada de todos da lo mismo que contarla; cobrar una Tarea se la arregla a esa persona sin tirarla',
          JSON.stringify({ hay0, xpA0, xpA1, hay1, igual: g1 === f1 }));
        // cualquier otra escritura de sus tablas la tira: olvidar a alguien, y el premium que llega
        o.sql.exec('DELETE FROM pase_hecho WHERE quien = ?', BEA);
        const hay2 = !!o.leer('pase_xps');
        const sinBea = !JSON.parse(guardada()).some((x) => x[0] === BEA);
        o.sql.exec('INSERT INTO pase_premium (quien, temp, desde, hasta) VALUES (?, ?, 0, NULL)', ANA, c.temp);
        const hay3 = !!o.leer('pase_xps');
        const cb = Object.assign({}, c, { boost: 50 });
        ok(!hay2 && sinBea && !hay3 && guardada() === fresca()
          && o.paseXPs(cb)[ANA] === o.paseXP(ANA, cb) && o.paseXPs(cb)[ANA] > o.paseXPs(c)[ANA],
          'borrar las Tareas de alguien o darle el premium tira la XP guardada; y con otro premium (la firma) se arma de nuevo',
          JSON.stringify({ hay2, sinBea, hay3 }));
        // 👑 y el dueño, con todo desbloqueado como en su Pase
        o.sql.exec("INSERT INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, ?, 'temp', 'caza', ?)", A.DUENO, c.temp, FIJO);
        ok(o.paseXPs(cb)[A.DUENO] === o.paseXP(A.DUENO, cb) && o.paseXP(A.DUENO, cb) === 4500,
          'el dueño suma con el premium también en la XP de todos (su perfil y su Pase dicen el mismo nivel)',
          JSON.stringify({ todos: o.paseXPs(cb)[A.DUENO], suyo: o.paseXP(A.DUENO, cb) }));
        o.sql.exec('DELETE FROM pase_premium WHERE quien = ?', ANA);
        o.sql.exec('DELETE FROM pase_hecho WHERE quien = ?', A.DUENO);
      }
      ok(A.APLAUDIBLES.pase && A.motivoAplauso({ tipo: 'pase', completo: true }) === 'completar el Pase de rapero'
        && A.motivoAplauso({ tipo: 'pase', nivel: 10, premio: 'De la casa' }).includes('«De la casa»'),
      'llegar a un nivel del Pase que se publica se puede felicitar, con su motivo');
    } finally {
      Date.now = relojReal;
    }
    // 🔥 UNA RACHA QUE SE UNE CON UN DÍA QUE LLEGÓ TARDE NO COBRA DE MÁS (revisión del 05/10/2026): 7 días cobrados, un
    // hueco, 7 días cobrados; aparece el día del hueco y son 15 seguidos, que valen dos escalones: no se paga un tercero
    const DANI = '444444444444444444';
    // 🕐 días de CALENDARIO, no bloques de 24 h (02/11/2026): con el cambio de hora del 01/11, entre las 11 PM y la
    // medianoche ET dos bloques caían el mismo día y la tabla `activo` rechazaba el repetido (CI en rojo a esa hora)
    const hoyET = A.diaET(Date.now());
    const hace = (i) => { const d = new Date(hoyET + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - i); return d.toISOString().slice(0, 10); };
    for (const i of [14, 13, 12, 11, 10, 9, 8, 6, 5, 4, 3, 2, 1, 0]) sql.exec('INSERT INTO activo (quien, dia) VALUES (?, ?)', DANI, hace(i));
    sql.exec("INSERT INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, 500, 1)", 'racha:' + DANI + ':' + hace(14) + ':7', DANI);
    // 🔥 desde el 13/10/2026 la racha paga por día y por hito (14 y 30 días), no cada 7: con 15 seguidos, el de 14 una vez
    sql.exec('INSERT INTO activo (quien, dia) VALUES (?, ?)', DANI, hace(7));
    o.premiarRacha(DANI);
    o.premiarRacha(DANI);
    const hitos = tienda(DANI).filter((x) => String(x.id).startsWith('rhito:'));
    ok(o.rachaDe(DANI).racha.actual === 15 && hitos.length === 1 && hitos[0].monto === 500,
      'la racha de 15: el hito de 14 días paga 500, una sola vez', JSON.stringify(tienda(DANI)));
    // 🔥 el premio de hoy: se cobra una vez, y lo que paga es el del día de la semana
    const rd = o.rachaDe(DANI);
    const hoyP = rd.premios.find((x) => x[0] === rd.hoy);
    const EVA = '300000000000000091', g1 = o.cobrarDia(EVA, true, () => 5 / 12), g2 = o.cobrarDia(EVA), g3 = o.cobrarDia('300000000000000092', true, () => 0.999);
    ok(g1.gira === 5 && g1.cobrado === A.RULETA[5] && g2.error === 'ya' && A.RULETA.length === 12, 'la ruleta: cobra el día una sola vez, con lo que cayó');
    ok(g3.gira === 11 && g3.cobrado === 0 && o.sql.exec("SELECT 1 AS x FROM drops WHERE quien = '300000000000000092' AND origen LIKE 'ruleta:%'").toArray().length === 1 && o.cobrarDia('300000000000000092', true).error === 'ya', 'y la parte del Drop da un Drop, una vez');
    ok(JSON.stringify(A.RULETA) === JSON.stringify(RD_WEB), 'las doce partes de la página son las del servidor');
    const c1 = o.cobrarDia(DANI), c2 = o.cobrarDia(DANI);
    const dias = tienda(DANI).filter((x) => String(x.id).startsWith('rdia:'));
    ok(rd.premios.length === 7 && hoyP && hoyP[3] === 1 && c1.cobrado === hoyP[1] && c2.error === 'ya' && dias.length === 1
      && A.RACHA_DIA.includes(hoyP[1]),
    'el premio de hoy de la racha: se cobra una vez, y es el de ese día de la semana', JSON.stringify([hoyP, c1.cobrado, c2.error]));
    // 🔴 LO QUE VIAJA CON LA RACHA NO SE LA LLEVA (27/12/2026): con las tablas de los probadores rotas, todos recibían 500, y
    // quien cobraba leía «No se pudo» con los puntos ya sumados. Cada agregado va por su cuenta (`rachaMas()`)
    {
      const pide = async (quien, cobrar) => { const r = await o.fetch(new Request('https://avisos/racha', { method: 'POST', body: JSON.stringify({ quien, cobrar }) })); return { s: r.status, j: await r.json() }; };
      const LUZ = '555555555555555551', SOL = '555555555555555552', MAR = '555555555555555553', err = o.leer('ultimo_error');
      for (const x of [LUZ, SOL, MAR]) sql.exec('INSERT INTO activo (quien, dia) VALUES (?, ?)', x, hace(0));
      const suma = (x) => tienda(x).reduce((n, y) => n + y.monto, 0);
      const sana = await pide(LUZ);
      sql.exec('ALTER TABLE prob_gente RENAME TO prob_gente_rota');
      const rota = await pide(LUZ), dia = await pide(LUZ, 'dia'), bien = await pide(SOL, 'bienvenida'), rastro = o.leer('ultimo_error');
      sql.exec('ALTER TABLE prob_gente_rota RENAME TO prob_gente');
      ok(sana.s === 200 && rota.s === 200 && JSON.stringify(rota.j) === JSON.stringify(sana.j) && /^\/racha /.test(rastro && rastro.ruta),
        'con lo de los probadores roto, la racha sale igual que sana, y la falla queda anotada', JSON.stringify([rota.s, rota.j.error, rastro]));
      ok(dia.s === 200 && dia.j.cobrado > 0 && !dia.j.error && dia.j.racha && dia.j.cobrado === suma(LUZ) && bien.s === 200 && bien.j.cobrado === 200 && bien.j.racha && suma(SOL) === 200,
        '… y lo que se cobró se contesta cobrado, en el día y en la bienvenida', JSON.stringify([dia.s, dia.j.cobrado, suma(LUZ), bien.s, bien.j.cobrado, suma(SOL)]));
      // y si lo que falla es volver a leer la racha después de pagar
      const de = o.rachaDe.bind(o);
      let n = 0;
      o.rachaDe = (x) => { if (++n > 1) throw new Error('tropiezo'); return de(x); };
      const d2 = await pide(MAR, 'dia');
      n = 9;
      const b2 = await pide(MAR, 'bienvenida');
      delete o.rachaDe;
      const hoyM = (d2.j.premios || []).find((x) => x[0] === d2.j.hoy) || [];
      ok(d2.s === 200 && d2.j.cobrado > 0 && hoyM[2] === 1 && hoyM[3] === 0 && b2.s === 200 && b2.j.cobrado === 200 && suma(MAR) === d2.j.cobrado + 200
        && (await pide(MAR, 'dia')).j.error === 'ya', 'si después de pagar no se puede leer la racha, igual dice cobrado, y no se paga dos veces',
      JSON.stringify([d2.s, d2.j.cobrado, hoyM, b2.s, b2.j.cobrado, suma(MAR)]));
      o.guardar('ultimo_error', err);
    }
    // 🌱 la bienvenida: alguien que entró por primera vez hoy, un paso por día, y cada uno pide lo suyo
    const NUEVO = '555555555555555555';
    sql.exec('INSERT INTO activo (quien, dia) VALUES (?, ?)', NUEVO, hace(0));
    const b0 = await o.bienvenidaDe(NUEVO);
    const cb1 = await o.cobrarBienvenida(NUEVO);
    const cb2 = await o.cobrarBienvenida(NUEVO);
    const relojB = Date.now;
    Date.now = () => relojB() + 86400000;
    let cb3, cb4;
    try {
      cb3 = await o.cobrarBienvenida(NUEVO);
      sql.exec('INSERT INTO sigue (quien, a, t) VALUES (?, ?, ?)', NUEVO, 'snow', Date.now());
      cb4 = await o.cobrarBienvenida(NUEVO);
    } finally { Date.now = relojB; }
    const viejo = await o.bienvenidaDe(DANI);
    ok(b0 && b0.paso === 0 && b0.hecha && cb1.cobrado === 200 && cb2.error === 'manana' && cb3.error === 'falta'
      && cb3.pasos[1][1] === 'seguir' && cb4.cobrado === 200 && cb4.paso === 2 && viejo === null,
    'la bienvenida: el día 1 se cobra, uno por día, el 2 pide seguir a alguien, y quien no es nuevo no la tiene',
    JSON.stringify([b0, cb1.cobrado, cb2.error, cb3.error, cb4 && cb4.paso, viejo]));
    // ⭐ MÁS COSAS SUBEN EL NIVEL (14/10/2026, Dlx: «haz que otras y muchas cosas más te hagan subir de nivel… no me
    // refiero a nivel de pase»): cada cosa una vez, con tope, y lo de «una vez» no se pierde al sacarlo
    const xp0 = o.rachaDe(NUEVO).nivel.xp;
    const s1 = o.xpVio(NUEVO, 'sigue', 'snow'), s2 = o.xpVio(NUEVO, 'sigue', 'snow');
    o.xpVio(NUEVO, 'fel', 'aaaaaaaaaaaa');
    const r1 = o.rachaDe(NUEVO);
    ok(s1 && !s2 && r1.nivel.xp === xp0 + 3 && r1.xp_de.sigue.join() === '1,2' && r1.xp_de.fel.join() === '1,1'
      && r1.xp_de.ev && r1.xp_de.dia && r1.xp_fuentes.vivo[0] === 3 && !o.xpVio(NUEVO, 'inventada', 'x'),
    'seguir a alguien suma 2 una sola vez (seguirlo de nuevo no), felicitar 1, y el desglose dice de dónde sale',
    JSON.stringify([xp0, r1.nivel.xp, r1.xp_de]));
    for (let i = 0; i < 80; i++) o.xpVio(NUEVO, 'fel', 'f' + i);
    const r2 = o.rachaDe(NUEVO);
    ok(r2.xp_de.fel.join() === '60,60' && A.xpDeFuentes({ fel: 999, vivo: 2, nada: 5 }).xp === 60 + 6,
      'felicitar tiene tope: 81 felicitaciones son 60 de XP, no 81', JSON.stringify(r2.xp_de.fel));
    // 🏆 el Hincha del mes: la misma XP, por mes y con los mismos topes
    const hi = o.hinchas();
    const yo = ((hi.meses[A.diaET().slice(0, 7)] || []).find((x) => x[0] === NUEVO) || [])[1];
    ok(yo === 2 + 60, 'el Hincha del mes cuenta la XP de la página del mes, con sus topes (seguir 2 + felicitar 60)',
      JSON.stringify(hi));
    // 🙋 los pedidos de la gente y pasar todo de una cuenta a otra (17/10/2026: Lvel, «Todo»)
    const VIEJA = '1526612644642160721', NUEVA = '1241407042195816459';
    const p1 = await (await o.pedir({ quien: NUEVA, tipo: 'cuenta', k: 'lvel', texto: 'perdí mi cuenta vieja', prueba: { apodo_dra: '👤 | Lvel' } })).json();
    const p2 = await (await o.pedir({ quien: NUEVA, tipo: 'cuenta', k: 'lvel', texto: 'otra vez' })).json();
    const d1 = o.duenoPedido({ id: p1.id, si: true, por: '739338101603696681' });
    const pcl = o.pedidosCiclo().pedidos;
    ok(p1.ok && p2.ya && p2.id === p1.id && d1.estado === 'si' && pcl.length === 1 && pcl[0].quien === NUEVA && pcl[0].k === 'lvel'
      && o.duenoPedido({ id: p1.id, si: false }).error === 'ya',
    'un pedido de cuenta: el mismo dos veces es uno, se aprueba una vez y el ciclo lo ve para aplicarlo', JSON.stringify([p1, p2, d1, pcl]));
    sql.exec('INSERT INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, 777, ?)', 'x:viejo', VIEJA, Date.now());
    sql.exec('INSERT INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, 500, ?)', 'rhito:' + VIEJA + ':2026-10-01:7', VIEJA, Date.now());
    o.xpVio(VIEJA, 'sigue', 'konan');
    o.xpVio(NUEVA, 'sigue', 'konan');
    sql.exec('INSERT INTO sigue (quien, a, t) VALUES (?, ?, ?)', VIEJA, 'oasis', Date.now());
    sql.exec("INSERT INTO sesiones (h, quien, t, vence) VALUES ('hv', ?, ?, ?)", VIEJA, Date.now(), Date.now() + 864e5);
    // 🎁 lo que tenía sin abrir también viaja, y un premio que ya abrió no sale dos veces
    const drop = (q, or, ab) => o.sql.exec("INSERT INTO drops (quien, origen, min, t, abierto) VALUES (?, ?, 0, 1, ?)", q, or, ab);
    drop(VIEJA, 'dra:x1', 0); drop(VIEJA, 'dra:x2', 1); drop(NUEVA, 'dra:x2', 0);
    const mu = await o.mudarCuenta({ viejo: VIEJA, nuevo: NUEVA });
    const dm = o.sql.exec("SELECT origen, abierto FROM drops WHERE quien = ? AND origen LIKE 'dra:x%' ORDER BY origen", NUEVA).toArray().map((x) => x.origen + x.abierto).join();
    ok(dm === 'dra:x10,dra:x21', 'los Dragón Drops se mudan con la cuenta, sin repetir ninguno', dm);
    const de = (t, q) => sql.exec(`SELECT COUNT(*) AS n FROM ${t} WHERE quien = ?`, q).toArray()[0].n;
    ok(mu.ok && de('tienda', VIEJA) === 0 && de('tienda', NUEVA) >= 1 && de('xp_log', VIEJA) === 0 && de('xp_log', NUEVA) >= 1
      && de('sigue', NUEVA) >= 1 && de('sesiones', VIEJA) === 0 && o.pedidosEstados({ estados: { [p1.id]: { ok: true } } }).n === 1,
    'pasar la cuenta: la Tienda, la XP y a quién sigue van a la nueva (sin repetir lo que ya tenía), la vieja ya no entra',
    JSON.stringify(mu));
    ok(!!sql.exec('SELECT 1 AS x FROM tienda WHERE id = ? AND quien = ?', 'rhito:' + NUEVA + ':2026-10-01:7', NUEVA).toArray()[0]
      && !sql.exec("SELECT 1 AS x FROM tienda WHERE id LIKE '%' || ? || '%'", VIEJA).toArray()[0] && sql.exec("SELECT 1 FROM tienda WHERE id = 'x:viejo'").toArray().length === 1,
    'y las claves de la Tienda con el ID adentro pasan al nuevo: el hito de racha ya cobrado no se vuelve a pagar');
    const band = (q, c) => sql.exec('SELECT titulo FROM bandeja WHERE quien = ? AND clave = ?', q, c).toArray()[0];
    ok(/cuenta nueva ya es la de tu perfil/.test((band(NUEVA, 'pedido:' + p1.id) || {}).titulo || ''),
      'cuando el ciclo lo aplica, a quien pidió le llega a la campana', JSON.stringify(band(NUEVA, 'pedido:' + p1.id)));
    // 🔎 la cuenta VIEJA: el ciclo la mira y la deja como prueba, sólo en los sin contestar
    const OTRA = '1111111111111111111';
    const p3 = await (await o.pedir({ quien: OTRA, tipo: 'cuenta', k: 'konan', texto: 'soy konan, perdí la cuenta' })).json();
    const sv1 = o.pedidosCiclo().sin_vieja;
    const pp = o.pedidosPrueba({ pruebas: { [p3.id]: { usuario: 'konan_real', en_dra: true, miembro: true, raro: 'x' } } });
    const vista = o.pedidosDueno().find((x) => x.id === p3.id);
    ok(sv1.some((x) => x.id === p3.id && x.k === 'konan') && pp.n === 1 && !o.pedidosCiclo().sin_vieja.some((x) => x.id === p3.id)
      && vista.prueba.vieja.usuario === 'konan_real' && vista.prueba.vieja.en_dra === true && vista.prueba.vieja.raro === undefined,
    'perdí mi cuenta: el ciclo averigua la cuenta vieja una vez, y el Dashboard la ve (sólo los campos que se esperan)',
    JSON.stringify([sv1, pp, vista && vista.prueba]));
    const dn = o.duenoPedido({ id: p3.id, si: false, nota: 'la cuenta vieja sigue activa' });
    ok(dn.estado === 'no' && /no se aprobó/.test((band(OTRA, 'pedido:' + p3.id) || {}).titulo || ''),
      'un no también le llega a la campana', JSON.stringify(dn));
    // 🎬 un video que no es suyo, aprobado: se saca de verdad (la lista del «Quitar»)
    const p4 = await (await o.pedir({ quien: OTRA, tipo: 'video', k: 'konan', vid: 'abcdefghijk', texto: 'esa batalla no es mía' })).json();
    const p5 = await (await o.pedir({ quien: OTRA, tipo: 'video', k: 'konan', vid: 'zyxwvutsrqp', texto: 'esta tampoco' })).json();
    // 📻 dos temas para la radio son dos pedidos; el mismo dos veces, uno
    const tema = async (u) => (await o.pedir({ quien: '700000000000000909', tipo: 'cancion', url: 'https://youtu.be/' + u, texto: 'Mi tema', prueba: { url: 'https://youtu.be/' + u } })).json();
    const t1 = await tema('abcdefghijk'), t2 = await tema('zzzzzzzzzzz'), t3 = await tema('abcdefghijk');
    ok(t1.ok && t2.ok && !t2.ya && t2.id !== t1.id && t3.ya && t3.id === t1.id, 'otra canción no es el mismo pedido', JSON.stringify([t1, t2, t3]));
    o.sql.exec("DELETE FROM pedidos WHERE quien = '700000000000000909'");
    const dv = o.duenoPedido({ id: p4.id, si: true, por: '739338101603696681' });
    const quit = sql.exec("SELECT 1 AS x FROM videos_quitados WHERE clave = 'konan' AND vid = 'abcdefghijk'").toArray().length;
    ok(p5.id !== p4.id && !p5.ya && dv.estado === 'hecho' && quit === 1 && /Sacamos el video/.test((band(OTRA, 'pedido:' + p4.id) || {}).titulo || ''),
      'un video aprobado va a los quitados y se avisa; dos videos distintos son dos pedidos', JSON.stringify([p4, p5, dv, quit]));
    // 🔔 seguir una liga (17/10/2026): seguir y dejar, y el vigía avisa una vez a quien la seguía desde antes
    const SEG1 = '2222222222222222222', SEG2 = '3333333333333333333';
    const ls1 = o.ligaSeguir({ quien: SEG1, liga: 'fmh-espana', on: true });
    o.ligaSeguir({ quien: SEG1, liga: 'fzl', on: true });
    const ls2 = o.ligaSeguir({ quien: SEG1, liga: 'fzl', on: false });
    ok(ls1.ok && ls1.n === 1 && ls1.ligas.join() === 'fmh-espana' && ls2.ligas.join() === 'fmh-espana' && ls1.celular === false
      && o.ligaSeguir({ quien: SEG1, liga: 'Mal Id!', on: true }).error === 'faltan datos',
    'seguir una liga y dejarla: devuelve las que sigue, cuántos la siguen y si tiene el celular vinculado', JSON.stringify([ls1, ls2]));
    const tIt = Date.now() + 60000;
    const ahoraL = Math.ceil((tIt + 1) / 300000) * 300000;
    // el KV del objeto va envuelto (lo mide): otro objeto sobre la misma base, con lo nuevo de las ligas en su KV
    const oL = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { KV: { get: async (k) => (k === 'ligas:nov' ? JSON.stringify({ items: [{
        id: 'r:fmh-espana:9', liga: 'fmh-espana', t: new Date(tIt).toISOString(), titulo: '⚔️ FMH España: Ortiz le ganó a MTZ',
        cuerpo: 'Mira la tabla.', url: 'https://underlegends.pages.dev/freestyle-rap/ligas/fmh-espana' }] }) : null) } });
    await new Promise((r) => setTimeout(r, 5));
    sql.exec('INSERT INTO liga_sigue (quien, liga, t) VALUES (?, ?, ?)', SEG2, 'fmh-espana', tIt + 1000);
    const nb1 = await oL.ligasSeguidas(ahoraL);
    // ⚡ y la segunda vuelta no pregunta seguidor por seguidor: la novedad quedó marcada entera (10/11/2026)
    let porSeguidor = 0;
    const execL = sql.exec;
    sql.exec = (q, ...ps) => { if (/FROM hechos WHERE id = \?/.test(q) && String(ps[0]).startsWith('lg:')) porSeguidor++; return execL.call(sql, q, ...ps); };
    const nb2 = await oL.ligasSeguidas(ahoraL);
    sql.exec = execL;
    ok(sql.exec("SELECT 1 AS x FROM hechos WHERE id = 'lgc:r:fmh-espana:9'").toArray().length === 1 && porSeguidor === 0,
      'una novedad de liga ya avisada a todos queda marcada entera: la vuelta siguiente no pregunta por cada seguidor',
      JSON.stringify({ porSeguidor }));
    const bl = sql.exec("SELECT titulo, url FROM bandeja WHERE quien = ? AND clave = 'lg:r:fmh-espana:9'", SEG1).toArray()[0];
    const bl2 = sql.exec("SELECT 1 AS x FROM bandeja WHERE quien = ? AND clave LIKE 'lg:%'", SEG2).toArray().length;
    ok(nb1 === 1 && nb2 === 0 && bl && /Ortiz le ganó/.test(bl.titulo) && /ligas\/fmh-espana$/.test(bl.url) && bl2 === 0,
      'lo nuevo de una liga llega una vez a la campana de quien la seguía desde antes (quien la siguió después, no)',
      JSON.stringify([nb1, nb2, bl, bl2]));
    await o.olvidar({ quien: SEG1 });
    ok(!sql.exec('SELECT 1 AS x FROM liga_sigue WHERE quien = ?', SEG1).toArray().length,
      'borrar mis datos borra también las ligas que seguía');
    sql.exec("INSERT INTO subs (endpoint, p256dh, auth, alta, visto, quien) VALUES ('https://push/x', 'p', 'a', 1, 1, ?)", NUEVO);
    const r3 = o.rachaDe(NUEVO);
    sql.exec("UPDATE subs SET quien = '' WHERE endpoint = 'https://push/x'");
    const r4 = o.rachaDe(NUEVO);
    ok(r3.xp_de.campana.join() === '1,10' && r4.xp_de.campana.join() === '1,10',
      'la campana suma 10 una vez, y desvincularla después no baja el nivel', JSON.stringify([r3.xp_de.campana, r4.xp_de.campana]));
    // 🔴 la llave en vivo cuenta para el nivel de CUALQUIERA (el Pase, sólo de DRA), y es lo que cumple el paso de la
    // bienvenida, que miraba `pase_vivo`, una tabla que ya nadie escribe
    sql.exec("INSERT INTO vivo (id, canal, pub, ed, texto, visto) VALUES ('m111', 'c1', ?, ?, 'llave', ?)", Date.now(), Date.now(), Date.now());
    const pv = o.paseVivo({ quien: NUEVO, llave: 'm111' });
    const pvNo = o.paseVivo({ quien: NUEVO, llave: 'm999' });
    const bLl = sql.exec("SELECT 1 AS x FROM xp_log WHERE quien = ? AND que = 'vivo'", NUEVO).toArray().length;
    ok(pv.xp === true && pv.cuenta === false && pvNo.cuenta === false && !pvNo.xp && bLl === 1 && o.rachaDe(NUEVO).xp_de.vivo.join() === '1,3',
      'mirar una llave en vivo suma 3 al nivel aunque no sea de DRA; una llave que no está en vivo no suma',
      JSON.stringify([pv, pvNo]));
    // 🧠 LOS DATOS DE CADA PERSONA PARA /card, EN EL OBJETO (06/10/2026): se escribe sólo lo que cambió, se borra a
    // quien ya no está, y una lista que perdió más de la mitad no borra nada (es el ciclo, no la gente)
    const gente = Array.from({ length: 30 }, (_, i) => ['p:r' + i, JSON.stringify({ n: 'R' + i, ev: i })]);
    let pc = o.personasCiclo({ pares: gente, completo: true });
    ok(pc.ok && pc.escritas === 30 && pc.borradas === 0 && o.persona('p:r7') === gente[7][1] && o.persona('p:nadie') === null,
      'el ciclo manda las 30 personas: se escriben y se leen de a una', JSON.stringify(pc));
    const otra = gente.map((x, i) => (i === 3 ? [x[0], JSON.stringify({ n: 'R3', ev: 99 })] : x)).slice(0, 29);
    pc = o.personasCiclo({ pares: otra, completo: true });
    ok(pc.ok && pc.escritas === 1 && pc.borradas === 1 && JSON.parse(o.persona('p:r3')).ev === 99 && o.persona('p:r29') === null,
      'la corrida siguiente: una cambió (una fila) y una se fue (se borra); las otras 27, intactas', JSON.stringify(pc));
    pc = o.personasCiclo({ pares: otra.slice(0, 10), completo: true });
    ok(pc.error === 'freno' && o.persona('p:r20') !== null,
      'una lista con menos de la mitad no borra a nadie: es el ciclo, no gente que se fue', JSON.stringify(pc));
    // 🖼️ la subida de antes de dibujar no pisa qué imagen está vieja (31/12/2026)
    const S = (c) => c.repeat(10), fi = (im, ev) => JSON.stringify({ n: 'Ñ "x"', ev, im: im.map(S).join('.') });
    o.personasCiclo({ pares: [['p:im', fi(['a', 'b', 'c', 'c'], 1)]] });
    const im1 = o.personasCiclo({ pares: [['p:im', fi(['b', 'b', 'c', 'c'], 1)]], sin_hoy: true });
    ok(im1.escritas === 0 && o.persona('p:im') === fi(['a', 'b', 'c', 'c'], 1), 'sin los sellos de hoy no se escribe nada de nuevo', o.persona('p:im'));
    o.personasCiclo({ pares: [['p:im', fi(['d', 'd', 'c', 'c'], 2)]], sin_hoy: true });
    ok(o.persona('p:im') === fi(['d', 'd', 'c', 'c'], 2), 'si la imagen se rehízo, la de hoy es la nueva; y lo demás cambia igual', o.persona('p:im'));
    o.personasCiclo({ pares: [['p:im', fi(['b', 'd', 'c', 'c'], 2)]] });
    ok(o.persona('p:im') === fi(['b', 'd', 'c', 'c'], 2), 'y con los sellos de hoy manda lo que llega', o.persona('p:im'));
    ok(o.personasCiclo({ pares: [['p:nu', fi(['e', 'e', 'f', 'f'], 1)], ['p:sin', '{"n":"x"}']], sin_hoy: true }).escritas > 0, 'quien es nuevo o no tiene imagen entra igual');
    o.sql.exec("DELETE FROM persona WHERE k IN ('p:im', 'p:nu', 'p:sin')");
    ok(o.personasCiclo({ pares: [['d:1', 'x'], ['p:ok', '{}']] }).total === 1 && o.persona('p:ok') === '{}'
      && Object.keys(o.personasLeer(['p:r1', 'p:r2', 'p:nadie']).personas).join() === 'p:r1,p:r2',
      'sólo claves p: (una d: no entra), y varias a la vez para el ciclo');
    await o.olvidar({ quien: '555555555555555555', clave: 'r5' });
    ok(o.persona('p:r5') === null && o.persona('p:r6') !== null, 'olvidar a alguien borra también sus datos de /card');
  }
}

// ── 📢 lo que el organizador avisa después: cancelado, en pausa o atrasado (07/10/2026) ───────────────────────────
{
  console.log('\n📢 lo que el organizador avisa después del anuncio\n');
  const pub = Date.parse('2026-10-07T21:32:00Z');
  const E = (t) => A.estadoDeMensaje(t, pub);
  const tipo = (t) => (E(t) || {}).tipo || null;
  ok(tipo('<@&1> una disculpa se me fue la luz, podemos reanudar con la compe mañana siguiendo la llave <@2> y <@3> '
    + 'estarían clasificados a Semis y mañana batallarian los que falten') === 'pausado',
  'Snake Rap, 07/10: «se me fue la luz, podemos reanudar con la compe mañana» es EN PAUSA');
  ok(tipo('mañana seguimos con las semis') === 'pausado' && tipo('La compe se pospone, perdón') === 'pausado'
    && tipo('queda aplazada para el sábado') === 'pausado', '«mañana seguimos», «se pospone», «aplazada»: en pausa');
  ok(tipo('COMPE CANCELADA por falta de jueces') === 'cancelado' && tipo('se cancela la compe de hoy') === 'cancelado'
    && tipo('perdón gente, hoy no se va a hacer') === 'cancelado' && tipo('el torneo queda suspendido') === 'cancelado',
  '«cancelada», «se cancela», «no se va a hacer», «suspendido»: cancelado');
  // los de noviembre: DDS, DDF y FFA (cancelado) y ACAD (en pausa); y la persona que se baja no cancela nada
  ok(tipo('# SE CANCELA POR PETICIÓN DE RAIBLES') === 'cancelado' && tipo('CANCELO COMPE @everyone') === 'cancelado'
    && tipo('⛔ COMPETENCIA SUSPENDIDA · qcyo rapeen 14') === 'cancelado'
    && A.PISTA_ESTADO.test('la RBCW Latam se cambia de fecha') && tipo('la RBCW Latam se cambia de fecha') === 'pausado'
    && tipo('cancelo mi inscripción, perdón') === null,
  '«SE CANCELA», «CANCELO COMPE», «SUSPENDIDA»: cancelado · «se cambia de fecha»: en pausa · «cancelo mi inscripción»: nada');
  // 🥀 «pinchó» (25/12/2026): mensajes de verdad de FFA, SR, CH, DRA y FRZ, sin nombres
  const P = ['Pinchó la compe', 'pinchó compe', 're pincho la compe', 'bueno gente pincho compe JAJA', 'Pincho la compe del meteoro', 'igual la compe pincho'];
  const N = ['Pincho la compe?', 'pincho la compe¿¿', 'la compe pincho no? pregunto para hacer un evento', 'Pincho la compe o q', 'Busquen team sino pincha la compe',
    'Y la compe puede pinchar', 'activen compe ya que la de ayer se pincho', 'me llega al pincho', 'no te entiendo ni pincho', 'Hoy pincho el barca', 'pincho',
    'El Pincho 🇨🇱', 'CUARTOS\nAna 🇲🇽 VS PINCHA 🇦🇷', 'pincha el beat', 'Si pincho la compe'];
  ok(P.every(A.dicePincho), '«pinchó la compe» es que se canceló', P.filter((t) => !A.dicePincho(t)).join(' | '));
  ok(!N.some(A.dicePincho), 'la pregunta, la condición, la de ayer, «ni pincho» y el DJ: nada', N.filter(A.dicePincho).join(' | '));
  ok(P.every((t) => tipo(t) === null), 'y apagado (sin `PINCHO=1`) no cambia nada: `estadoDeMensaje()` lee lo mismo que antes');
  const a1 = E('se atrasa 30 minutos la compe');
  const a2 = E('empezamos más tarde, en 20 min arrancamos');
  const a3 = E('nuevo horario <t:1791420000:t>');
  ok(a1 && a1.tipo === 'atrasado' && a1.mas === 30 * 60000 && !a1.nueva, '«se atrasa 30 minutos»: atrasado, 30 min más', JSON.stringify(a1));
  ok(a2 && a2.tipo === 'atrasado' && a2.nueva === pub + 20 * 60000, '«en 20 min»: la hora nueva, desde el mensaje', JSON.stringify(a2));
  ok(a3 && a3.tipo === 'atrasado' && a3.nueva === 1791420000000, 'el sello `<t:…>` es la hora nueva', JSON.stringify(a3));
  ok(tipo('se pasa para mañana <t:1791500000:t>') === 'pausado', 'una hora nueva de otro día es en pausa');
  ok([
    'si no se llenan los cupos se cancela', 'tu cupo queda cancelado si no te presentás', 'no se cancela, seguimos en 5',
    'vamo empezando 5 mins', 'gracias a todos, mañana hay otra compe', 'empezamos en 10 minutos',
    '@everyone llaves listas, vayan a la llamada',
  ].every((t) => tipo(t) === null), 'lo condicional, lo negado, la regla del cupo y la charla de siempre: nada',
  ['si no se llenan los cupos se cancela', 'tu cupo queda cancelado si no te presentás', 'no se cancela, seguimos en 5',
    'vamo empezando 5 mins', 'gracias a todos, mañana hay otra compe', 'empezamos en 10 minutos'].map((t) => t + ' → ' + tipo(t)).join(' | '));
}

// ── 🔥🎲 «Con datos» y «A full»: el título, el dato, el pozo y quién ganó (07/10/2026) ───────────────────────────
{
  console.log('\n🔥🎲 los niveles nuevos del bot en vivo\n');
  ok(Object.keys(A.NIVELES_CHAT).join() === 'poco,normal,todo,datos,full' && A.porBatalla('full') && A.porBatalla('datos')
    && A.porBatalla('todo') && !A.porBatalla('normal'), 'cinco niveles, y los tres de arriba hablan batalla por batalla');
  // el pozo: 300 a A (100 + 200) y 200 a B; gana A → los de A se llevan los 500 según lo que puso cada uno
  const r1 = A.repartoPozo([['1', 'A', 100], ['2', 'A', 200], ['3', 'B', 200]], 'A');
  ok(r1.out['1'] === 166 && r1.out['2'] === 333 && !r1.out['3'] && !r1.devuelto && r1.total === 500,
    'pozo compartido: lo de los que pierden se reparte según lo que puso cada uno (sin crear puntos)', JSON.stringify(r1));
  const r2 = A.repartoPozo([['1', 'A', 100], ['2', 'A', 50]], 'B');
  ok(r2.devuelto && r2.out['1'] === 100 && r2.out['2'] === 50, 'nadie acertó: se devuelve todo', JSON.stringify(r2));
  const r3 = A.repartoPozo([['1', 'B', 250]], '');
  ok(r3.devuelto && r3.out['1'] === 250, 'sin resultado: se devuelve todo');
  // los títulos
  const tabla = { snow: { k: 'snow', n: 'Snow', ovr: 80, oro: 2, pos: 3, cc: 'co' }, oasis: { k: 'oasis', n: 'Oasis', ovr: 90, oro: 4, pos: 1, cc: 'cl' },
    nuevo: null, og: { k: 'og', n: 'OG', ovr: 55, oro: 0, pos: 40, cc: 'co' } };
  const perf = { snow: { du: [[400, 'Oasis', 0], [380, 'Oasis', 0], [366, 'OASIS 🇨🇱', 0], [350, 'OG', 1]], rd: [0, 3] },
    oasis: { du: [[400, 'Snow', 1]], rd: [5, 7] }, og: { du: [[350, 'Snow', 0]] } };
  const buscar = (n) => A.claveTurno(n);
  const x1 = A.infoCruce(['Snow 🇨🇴', 'Oasis 🇨🇱'], buscar, tabla, perf);
  const t1 = A.tituloCruce(x1);
  const t1c = A.tituloCruce(x1, ['LA BESTIA NEGRA']);
  ok(t1 && t1.t === 'LA BESTIA NEGRA' && /Oasis le ganó las 3 veces a Snow/.test(t1.sub) && t1c.t === 'EL CLÁSICO' && /3 veces: Oasis gana 3 a 0/.test(t1c.sub),
    'tres cruces y todos para uno: LA BESTIA NEGRA, y si ya salió esta noche, EL CLÁSICO con cómo van', JSON.stringify([t1, t1c]));
  const t2 = A.tituloCruce(A.infoCruce(['OG', 'Snow'], buscar, tabla, perf));
  ok(t2 && t2.t === 'LA REVANCHA' && /Snow le ganó la última vez y OG/.test(t2.sub), 'ya se cruzaron: LA REVANCHA', JSON.stringify(t2));
  const t3 = A.tituloCruce(A.infoCruce(['Nuevo', 'OG'], buscar, tabla, perf));
  ok(t3 && t3.t === 'DEBUT', 'quien no jugó nada esta temporada: DEBUT', JSON.stringify(t3));
  const t4 = A.tituloCruce(A.infoCruce(['Desconocido', 'OG'], () => '', tabla, perf));
  ok(!t4 || t4.t !== 'DEBUT', 'un nombre que la Liga no reconoce no es un debutante');
  // los títulos nuevos (19/10/2026, Dlx: «David vs Goliat está bien pero más cosas así»)
  const tb2 = { a: { k: 'a', n: 'Ale', ovr: 70, pos: 4, cc: 'ar', ev: 20, rg: 'SS', oro: 0, pts: 900 },
    b: { k: 'b', n: 'Beto', ovr: 72, pos: 8, cc: 'cl', ev: 12, rg: 'S', oro: 0, pts: 800 },
    c: { k: 'c', n: 'Ceci', ovr: 60, pos: 30, cc: 'mx', ev: 1, rg: '', oro: 0, pts: 50 },
    d: { k: 'd', n: 'Dani', ovr: 62, pos: 25, cc: 'pe', ev: 18, rg: 'A', oro: 0, pts: 300 } };
  const pf2 = { a: { du: [[1, 'x', 1]] }, b: { du: [[1, 'y', 1]] }, c: { du: [] }, d: { du: [[2, 'z', 1]], rd: [6, 6] } };
  // como en el bot: el nombre de la Liga reemplaza al de la llave (`x.a.n = ga[0].n`)
  const cx = (p, q, crews) => { const x = A.infoCruce([p, q], (n) => n, tb2, pf2); x.a.n = tb2[p].n; x.b.n = tb2[q].n; if (crews) [x.a.crew, x.b.crew] = crews; return x; };
  const T = (x) => (A.tituloCruce(x) || {}).t;
  ok(T(cx('a', 'b', [{ n: 'Follombia', tier: 'Oro' }, { n: 'Fontana', tier: 'Plata' }])) === 'DUELO DE CREWS'
    && /Follombia \(Oro\) contra Fontana \(Plata\)/.test(A.tituloCruce(cx('a', 'b', [{ n: 'Follombia', tier: 'Oro' }, { n: 'Fontana', tier: 'Plata' }])).sub)
    && T(cx('a', 'b', [{ n: 'KS' }, { n: 'KS' }])) === 'FUEGO AMIGO' && T(cx('a', 'b')) === 'DUELO DE TITANES'
    && T(cx('d', 'c')) === 'RACHA EN JUEGO' && T(cx('a', 'c')) === 'LA EXPERIENCIA CONTRA EL HAMBRE',
  'los títulos nuevos: crews, fuego amigo, titanes, racha y experiencia contra hambre');
  // 🔥 más títulos (04/11/2026, Dlx: «que haya más variación»), cada uno con su dato, y sin repetir en la misma noche
  const P = (t, x) => A.titulosCruce(x).some((o) => o.t === t);
  const ca = (fa, fb, ex = {}) => {
    const x = { a: Object.assign({ n: 'Ana', k: 'ana', hay: true, du: [], rd: null, hoy: [] }, ex.a, { f: fa }),
      b: Object.assign({ n: 'Bea', k: 'bea', hay: true, du: [], rd: null, hoy: [] }, ex.b, { f: fb }), h2h: ex.h2h || { ga: 0, gb: 0, ult: '' } };
    return Object.assign(x, { ronda: ex.ronda, sv: ex.sv });
  };
  const gana = (n) => Array.from({ length: n }, (_, i) => [1e9 + i, 'x', 1]);
  ok(P('EL DESEMPATE', ca({}, {}, { h2h: { ga: 1, gb: 1, ult: 'a' } })) && P('CUENTA PENDIENTE', ca({}, {}, { h2h: { ga: 2, gb: 0, ult: 'a' } }))
    && P('LA FINAL SOÑADA', ca({ pos: 3 }, { pos: 18 }, { ronda: 'Gran Final' })) && !P('LA FINAL SOÑADA', ca({ pos: 3 }, { pos: 18 }, { ronda: 'Semifinales' }))
    && P('INVICTOS ESTA NOCHE', ca({}, {}, { a: { hoy: gana(2) }, b: { hoy: gana(2) } })) && P('IMPARABLE ESTA NOCHE', ca({}, {}, { a: { hoy: gana(3) } }))
    && P('EL #1 EN JUEGO', ca({ pos: 1 }, { pos: 40 })) && P('EL CAZADOR Y LA PRESA', ca({ caz: 2 }, { sob: 1 }))
    && P('CABEZA CON PRECIO', ca({}, {}, { a: { precio: 1500 } })) && P('CHOQUE DE RACHAS', ca({}, {}, { a: { rd: [3, 3] }, b: { rd: [4, 4] } }))
    && P('TUMBAR AL CAMPEÓN', ca({ oro: 2 }, { oro: 0 })) && !P('TUMBAR AL CAMPEÓN', ca({ oro: 2 }, { oro: 1 }))
    && P('DOS QUE NO PERDONAN', ca({ wr: '75.0%', du: [9, 12] }, { wr: '71.4%', du: [5, 7] })) && !P('DOS QUE NO PERDONAN', ca({ wr: '100%', du: [1, 1] }, { wr: '90%', du: [9, 10] }))
    && P('PODIO CONTRA PODIO', ca({ pod: 5 }, { pod: 6 })) && P('MONEDA AL AIRE', ca({ ovr: 70 }, { ovr: 70 }))
    && P('LOS VETERANOS', ca({ ev: 25 }, { ev: 30 })) && P('SANGRE NUEVA', ca({ ev: 1 }, { ev: 2 }))
    && P('LOCAL CONTRA VISITANTE', ca({ sv: 'FRZ' }, { sv: 'FFA' }, { sv: 'FRZ' })) && !P('LOCAL CONTRA VISITANTE', ca({ sv: 'FRZ' }, { sv: 'FRZ' }, { sv: 'FRZ' }))
    && P('CHILE VS MÉXICO', ca({ cc: 'cl' }, { cc: 'mx' })) && !P('CHILE VS CHILE', ca({ cc: 'cl' }, { cc: 'cl' })),
  'cada título nuevo sale sólo con su dato');
  const bp = A.botonesPerfil({ n: 'Ana 🇦🇷', k: 'ana' }, { n: 'Sin perfil', k: '' });
  const fv = A.filasVs({ fid: 'abcdef012345', a: { n: 'A', k: 'a', carta: 'x' }, b: { n: 'B', k: 'b', carta: 'y' } });
  ok(bp.length === 1 && /r\/ana$/.test(bp[0].url) && bp[0].label === 'Ana' && fv.length === 1 && fv[0].components.length === 2
    && fv[0].components[0].label === 'Estadísticas' && fv[0].components[1].custom_id === 'vp:abcdef012345'
    && fv[0].components[1].label === 'Perfiles' && !JSON.stringify(fv).includes('\u2800')
    && A.filasVs({ a: { n: 'A', k: 'a', carta: 'x' }, b: { n: 'B', k: 'b', carta: 'y' } })[0].components.every((x) => x.style === 5),
  'en UNA fila (18/11/2026): las estadísticas y los dos perfiles juntos; quien no tiene perfil no lleva botón');
  // 👤 los perfiles: una caja por persona, con su cara si la tiene, y su botón
  const fp = { sv: 'FRZ', a: { n: 'PUBLICENEMYNUMEROUNO', fl: '🇨🇱', k: 'ana' }, b: { n: 'Beto', fl: '', k: '' },
    perfil: [{ av: '123456/abc', pos: 4, rg: 'B', ev: 66, oro: 9, pod: 18, wr: 56, crew: 'Follombia', sv: 'FFA' }, null] };
  const cp = A.perfilesComponentes(fp);
  const cpT = JSON.stringify(cp);
  ok(cp.length === 2 && cp[0].type === 17 && cp[0].components[0].type === 9 && /avatars\/123456\/abc\.webp/.test(cp[0].components[0].accessory.media.url)
    && /PUBLICENEMYNUMEROUNO/.test(cpT) && /\*\*#4\*\* de la temporada · Rango \*\*B\*\*/.test(cpT) && /66 eventos · 9 títulos · 18 podios/.test(cpT) && /Gana el 56 %/.test(cpT) && /Crew Follombia/.test(cpT)
    && cp[1].components[0].type === 10 && cp[1].components.length === 1 && /Todavía no tiene perfil/.test(cpT) && /freestyle-rap\/r\/ana/.test(cpT)
    && A.perfilesComponentes(Object.assign({}, fp, { perfil: [{ av: '', pos: 4 }, null] }))[0].components[0].type === 10
    && A.perfilesComponentes(Object.assign({}, fp, { perfil: [{ pos: 4, rg: '' }, null] }))[0].components[0].content.includes('Sin rango todavía') && A.perfilesComponentes(null) === null
    && !/Todavía no tiene/.test(JSON.stringify(A.perfilesComponentes({ a: { n: 'Ana', k: 'ana' }, b: { n: 'Beto', k: 'beto' } }))),
  'los perfiles: el nombre completo, su cara si la tiene (si la ocultó, sin imagen), sus números y su botón; sin perfil, lo dice');
  const [pa, pb] = A.parejos('Ana 🇦🇷', 'PUBLICENEMYNUMEROUNO');
  ok(pa === 'Ana' && pb.length <= 11 && pb.endsWith('…') && A.parejos('A', 'B')[0] === 'A' && typeof A.anchoFila === 'undefined',
  '📱 los botones, cortos y sin relleno invisible (Dlx, 11/11/2026)');
  const be = A.botonesElegir({ id: 'q1', a: 'Ana 🇦🇷', b: 'Bea' }, 'ap1');
  ok(be[0].components[0].custom_id === 've:q1:A:ap1' && be[0].components[1].custom_id === 've:q1:B:ap1' && be[0].components[0].label === 'Ana', 'elegir: un botón por lado, que lleva el voto y la apuesta');
  ok(JSON.stringify(A.statsVs({ ev: 12, pod: 2, du: [3, 5] })) === '{"ev":12,"pod":2,"dg":3,"dt":5}' && A.statsVs(null).ev === 0,
    'las stats de la carta de quien no tiene carta salen de su fila, y sin fila son cero');
  const lleno = ca({ pos: 1, oro: 3, cc: 'cl' }, { pos: 5, oro: 1, cc: 'mx' });
  const u1 = A.tituloCruce(lleno, []).t, u2 = A.tituloCruce(lleno, [u1]).t;
  ok(u1 === 'EL #1 EN JUEGO' && u2 === 'DUELO DE TITANES' && A.tituloCruce(lleno, A.titulosCruce(lleno).map((o) => o.t)).t === u1,
    'no se repite en la misma noche si hay otro, y si ya salieron todos vuelve el más especial', [u1, u2].join(' / '));
  ok(JSON.stringify(A.titulosUsados({ 'v:1:1': { texto: '🔥 **LA REVANCHA** · algo' }, 'v:1:2': { texto: 'sin título' }, c: {} })) === '["LA REVANCHA"]',
    'los títulos usados salen de lo que el bot ya dijo');
  ok(A.tituloGrupos([{ n: 'Ana' }], [{}, {}, {}]).t === 'UNO CONTRA TODOS' && /Ana se enfrenta solo a 3/.test(A.tituloGrupos([{ n: 'Ana' }], [{}, {}, {}]).sub)
    && A.tituloGrupos([{}, {}], [{}, {}]).t === 'PAREJA CONTRA PAREJA' && A.tituloGrupos([{}, {}, {}], [{}, {}, {}]).t === 'TRÍO CONTRA TRÍO'
    && A.tituloGrupos([{}, {}], [{}, {}, {}]).t === 'EN DESVENTAJA', 'con equipos, un título según cómo está parado el cruce');
  const xe = cx('a', 'b');
  xe.a.pp = 1;
  const datos = new Set(Array.from({ length: 40 }, (_, i) => A.datoCurioso(Object.assign(xe, { a: Object.assign(xe.a, { crew: { n: 'Follombia', tier: 'Oro' } }) }), 's' + i, () => 0)));
  ok([...datos].some((d) => /mejor argentino de la temporada/.test(d)) && [...datos].some((d) => /es de la crew Follombia, que está en Oro/.test(d))
    && [...datos].some((d) => /letra SS en el Competitivo/.test(d)) && [...datos].some((d) => /primera vez que Ale y Beto se cruzan/.test(d)),
  'los datos nuevos: su país, su crew, su letra y la primera vez', [...datos].join(' | '));
  const d1 = A.datoCurioso(x1, 'semilla', () => 0);
  ok(/^¿Sabías que .+\?$/.test(d1) && A.datoCurioso(x1, 'semilla', () => 0) === d1, 'el dato es de verdad y no cambia para el mismo cruce', d1);
  ok(A.datoCurioso(x1, 'x', () => 0) !== '' && A.datoCurioso(A.infoCruce(['A', 'B'], () => '', {}, {}), 's', () => 0) === '',
    'sin nada que contar, no se inventa un dato');
  // los botones y la línea
  const bt = A.botonesApuesta('abc', 'Snow 🇨🇴', 'Oasis 🇨🇱', false);
  ok(bt.length === 2 && bt[0].components.length === 4 && bt[0].components[0].custom_id === 'ap:abc:A:50'
    && bt[1].components[3].custom_id === 'ap:abc:B:500' && /^Snow · 50$/.test(bt[0].components[0].label)
    && A.botonesApuesta('abc', 'a', 'b', true)[0].components.every((c) => c.disabled), 'dos filas de cuatro montos, y grises al cerrar');
  ok(['abierta', 'cerrada', 'pagada', 'devuelta'].every((e) => A.lineaApuesta(e, { pozo: 1500, cuantos: 3, ganador: 'Snow' }).startsWith('🎲')),
    'la línea de la apuesta empieza siempre con 🎲 (se reemplaza por eso)');
  // quién ganó: por el ganador escrito, o por quién aparece en la ronda siguiente
  const L = { rondas: [{ r: 'Cuartos', b: [[['Snow 🇨🇴', 'Oasis 🇨🇱'], '', ''], [['OG', 'Ana'], 'OG', '']] },
    { r: 'Semifinales', b: [[['Oasis 🇨🇱', 'OG'], '', '']] }] };
  ok(A.ladoGanador(L, 'Cuartos', 'Snow 🇨🇴', 'Oasis 🇨🇱') === 'B' && A.ladoGanador(L, 'Cuartos', 'OG', 'Ana') === 'A'
    && A.ladoGanador(L, 'Semifinales', 'Oasis 🇨🇱', 'OG') === '', 'quién ganó: el de la ronda siguiente o el escrito; si no, todavía no');
  // 🎲 el ganador «disputado» (auditoría de los lectores, punto 32): RED BULL BATALLA (CEU, 11/11/2026), «TEITO» pasa por
  // su nombre y «Teito rap», de la otra batalla, por parecido al mismo «TEITO». La llave lo muestra; la apuesta no se paga
  {
    const LD = { rondas: [{ r: 'Cuartos', b: [[['TEITO', 'KRIGAY'], 'TEITO', '', []], [['MARCOS', 'Teito rap'], 'Teito rap', '', [], 'disputado']] },
      { r: 'Semifinales', b: [[['TEITO', 'BABIPH'], '', '', []]] }] };
    ok(A.ladoGanador(LD, 'Cuartos', 'MARCOS', 'Teito rap') === 'B' && A.ladoGanador(LD, 'Cuartos', 'MARCOS', 'Teito rap', [], true) === ''
      && A.ladoGanador(LD, 'Cuartos', 'TEITO', 'KRIGAY', [], true) === 'A',
    'el ganador disputado se ve, pero la apuesta (con «único») no se paga; el de su nombre exacto sí');
  }
  // 🌙 los duelos de esta noche (04/11/2026): entran a la forma y al cara a cara, y no se cuentan dos veces
  {
    const genteH = (l) => (l === 'Trio' ? [{ k: 'a', n: 'A' }, { k: 'b', n: 'B' }] : [{ k: l.toLowerCase(), n: l }]);
    const pubH = Date.parse('2026-11-04T01:00:00Z');
    const LH = { pub: pubH, rondas: [{ r: 'Octavos', b: [[['Ana', 'Caro'], 'Ana', ''], [['Beto', 'Dani'], 'Dani', ''], [['Eva', 'Fer'], '', ''], [['Trio', 'Gus'], 'Gus', '']] }] };
    const dcH2 = { perf: { ana: { du: [[7, 'Vieja', 0]] } }, evs: {}, buscar: (n) => String(n).toLowerCase() };
    const hoyD = A.duelosDeLlave(LH, genteH, dcH2);
    const pv = A.personaVs({ n: 'Ana', k: 'ana' }, { tabla: {}, perf: dcH2.perf }, { noche: hoyD });
    const xH = A.infoCruce(['Ana', 'Caro'], dcH2.buscar, {}, dcH2.perf, hoyD);
    ok(hoyD.get('ana')[0][1] === 'Caro' && hoyD.get('ana')[0][2] === 1 && hoyD.get('caro')[0][2] === 0 && hoyD.get('dani')[0][2] === 1
      && !hoyD.has('eva') && !hoyD.has('gus') && pv.forma === 'PG' && xH.h2h.ga === 1 && xH.h2h.gb === 0 && xH.a.hoy.length === 1,
    'los duelos de esta noche: sólo los jugados mano a mano, y suman a los últimos 5 y al cara a cara', JSON.stringify([...hoyD]));
    const dcH3 = { perf: { ana: { du: [[7, 'Caro', 1]] } }, evs: { 7: ['x', 'y', '2026-11-04T02:00:00Z'] }, buscar: (n) => String(n).toLowerCase() };
    const hoyD2 = A.duelosDeLlave(LH, genteH, dcH3);
    ok(!hoyD2.has('ana') && hoyD2.has('caro'), 'si el perfil ya trae ese duelo de esa noche, no se cuenta dos veces', JSON.stringify([...hoyD2]));
  }
  const bc = A.batallaChat({ rondas: [{ r: 'Octavos', b: [[['A', 'B'], '', ''], [['C', 'D'], '', '']] }] });
  ok(bc && bc.lados.join() === 'A,B', 'sin nada jugado, se habla de la primera batalla');
}

// ── 🧩 la llave que el lector no sabe leer (07/10/2026) ──────────────────────────────────────────────────────────
{
  console.log('\n🧩 la llave que no se sabe leer\n');
  await import('./paginas/llave_vivo.js');
  const LV = globalThis.LlaveVivo;
  const bats = (t) => LV.rondasDe(LV.traducir(LV.plano(t))).reduce((n, R) => n + R[1].length, 0);
  const rara = 'CUARTOS\nAna ~~ Beto\nCaro ~~ Dani\nEva ~~ Fer\nGus ~~ Hugo\nSEMIS\nAna ~~ Caro\nFINAL\nAna ~~ Eva';
  ok(A.intentoDeLlave(rara) && bats(rara) < 2, 'un formato que nadie usó todavía: quiso ser una llave y no se lee → aviso',
    `intento ${A.intentoDeLlave(rara)} · batallas ${bats(rara)}`);
  const buena = '# CUARTOS\n[Ana] 🆚 [Beto]\n[Caro] 🆚 [Dani]\n[Eva] 🆚 [Fer]\n[Gus] 🆚 [Hugo]\n# FINAL\n[Ana] 🆚 [Eva]';
  ok(A.intentoDeLlave(buena) && bats(buena) >= 2, 'la que se lee no avisa (tiene batallas)');
  ok(!A.intentoDeLlave('@everyone arrancan los cuartos, la final a las 9, vayan a la llamada'),
    'la charla del canal no es un intento de llave');
  ok(!A.intentoDeLlave('## 4️⃣ Cuartos 4️⃣\n** (< >) ⚔️ (< >)**\n** (< >) ⚔️ (< >)**\n## 🧨 Semifinal 🧨\n** (< >) ⚔️ (< >)**'),
    'la plantilla vacía tampoco: no tiene nombres');
  ok(A.CANAL_LOGS === '1504110449535483924', 'el canal de Logs es el de siempre (`avisar.CANAL`)');
  // 🌲 EL BOSQUE DE ARTEMISA (12/10/2026): rondas en cheroqui; y la forma, aunque ningún título se lea
  const bosque = '☁️ ─ **ᎾᏟᎢᎪᏙᎾᏚ** ─ ☁️\n❰ VERC ❱ <:VS8:1> ❰ ZIGNOS ❱\n❰ GUESS ❱ <:VS8:1> ❰ SCRITURA ❱\n' +
    '🌩️ ─ **ᏟᏌᎪᎡᎢᎾᏚ** ─ 🌩️\n❰ ZIGNOS ❱ <:VS8:1> ❰ SCRITURA ❱';
  ok(A.pareceLlave(bosque) && bats(bosque) === 3, 'las rondas en cheroqui se guardan y se leen', `batallas ${bats(bosque)}`);
  ok(A.latino('ᎾᏟᎢᎪᏙᎾᏚ ᴄᴜᴀʀᴛᴏꜱ 🅵🅸🅽🅰🅻') === 'OCTAVOS CUARTOS FINAL', 'las letras parecidas, en latinas', A.latino('ᎾᏟᎢᎪᏙᎾᏚ ᴄᴜᴀʀᴛᴏꜱ 🅵🅸🅽🅰🅻'));
}

// ── 🎬 tus batallas en video, sobre el objeto (12/10/2026) ───────────────────────────────────────────────────────
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (!DatabaseSync) {
    console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): los videos no se prueban sobre el objeto');
  } else {
    console.log('\n🎬 tus batallas en video\n');
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    const pedir = async (url, quien = '700000000000000001', de = 'ana') =>
      (await o.misVideos({ quien, de, accion: 'pedir', url })).json();
    const r1 = await pedir('https://www.youtube.com/watch?v=kiyYaiFqTzw');
    const r2 = await pedir('https://www.youtube.com/@FalconMusic33/videos');
    const r3 = await pedir('https://example.com/video');
    const r4 = await pedir('https://www.youtube.com/watch?v=kiyYaiFqTzw');
    ok(r1.ok && r2.ok && r2.pedidos.length === 2 && r2.pedidos[0].tipo === 'canal' && r3.error === 'link' && r4.error === 'ya',
      'un video y un canal entran a la cola; otro sitio no; el mismo dos veces no', JSON.stringify([r3, r4]));
    for (const v of ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc']) await pedir('https://youtu.be/' + v);
    ok((await pedir('https://youtu.be/ddddddddddd')).error === 'muchos', 'cinco por día, y no más');
    ok((await (await o.videoReportar({ quien: '700000000000000002', de: 'bea', clave: 'ana', vid: 'kiyYaiFqTzw' })).json()).ok
      && (await (await o.videoReportar({ quien: '700000000000000001', de: 'ana', clave: 'ana', vid: 'kiyYaiFqTzw' })).json()).error === 'tuyo',
    'reportar el de otro sí; el tuyo no');
    const c = o.videosCiclo();
    ok(c.pedidos.length === 5 && c.reportes.kiyYaiFqTzw === 1, 'el ciclo recibe los cinco que esperan y el reporte');
    o.videosEstados({ estados: { [c.pedidos[0].id]: ['ok', 'sumado a tu perfil'], [c.pedidos[1].id]: ['revisar', 'canal grande'] },
      revisar: [[c.pedidos[1].id, 'Ana', 'Falcon', 'https://www.youtube.com/@FalconMusic33', 'canal grande']] });
    ok(o.videosCiclo().pedidos.length === 3 && o.panelDueno().videos.length === 1, 'lo decidido sale de la cola; lo raro, al Dashboard');
    o.duenoVideo({ id: c.pedidos[1].id, si: true });
    ok(o.panelDueno().videos.length === 0 && o.videosCiclo().decididos[c.pedidos[1].id] === true,
      'Dlx lo aprueba: sale del Dashboard y el ciclo lo recibe');
    // 🎬 «contanos cómo aparecés» (16/10/2026): sólo sobre un pedido tuyo que el ciclo dejó en `preguntar`, con las
    // tres cosas; vuelve a la cola con lo que contestaste
    const pq = o.videosCiclo().pedidos[0].id;
    o.videosEstados({ estados: { [pq]: ['preguntar', 'tu nombre no está en el título: cuéntanos cómo apareces'] } });
    const resp = (x) => o.misVideos(Object.assign({ quien: '700000000000000001', de: 'ana', accion: 'responder', id: pq }, x));
    const mal1 = await (await resp({ nombre: 'SEBA', como: 'lentes', minuto: 'ayer' })).json();
    const ajeno = await (await o.misVideos({ quien: '700000000000000002', de: 'bea', accion: 'responder', id: pq,
      nombre: 'SEBA', como: 'lentes', minuto: '4:35' })).json();
    const bien = await (await resp({ nombre: 'SEBA', como: 'lentes, buzo negro', minuto: '4:35' })).json();
    const vuelve = o.videosCiclo().pedidos.find((p) => p.id === pq);
    ok(mal1.error === 'respuestas' && ajeno.error === 'pedido' && bien.ok && vuelve && JSON.parse(vuelve.resp).minuto === '4:35',
      'contestar: sin las tres cosas no; el pedido de otro no; con todo, vuelve a la cola con lo que contó',
      JSON.stringify([mal1, ajeno, bien]));
    // 📣 seguir a un organizador: el anuncio nuevo va a su bandeja y a la cola del push
    const so = o.seguirOrg({ quien: '700000000000000003', nombre: '@Kravitz', si: true });
    ok(so.ok && so.orgs[0].org === 'kravitz' && A.claveOrg('𝐊𝐫𝐚𝐯𝐢𝐭𝐳') === 'kravitz', 'seguir a «@Kravitz»: su clave, también con letras de fantasía');
    const n = o.colaOrg('Kravitz', 'DESGRACIAS EN TOKYO VOL 30', null, 'https://discord.com/x', 'FFA', '999', Date.now());
    const ban = (await (await o.bandeja({ quien: '700000000000000003' })).json());
    ok(n === 1 && JSON.stringify(ban).includes('Kravitz organiza DESGRACIAS'), 'su anuncio llega a la bandeja de quien lo sigue');
    ok(o.seguirOrg({ quien: '700000000000000003', nombre: 'Kravitz', si: false }).orgs.length === 0, 'y se deja de seguir');
    // 👥 los organizadores de a uno (14/10/2026): los mismos casos que `anuncios.organizadores()` de Python
    const _au = { id: '77', global_name: 'HERY' };
    const og = [
      A.organizadoresDe({ content: '- **ORGANIZADOR** FLENNZS <a:MEXICO:1> + LEWITO <a:ARGENTINA:2> + AX <a:VE:3> ', author: _au }),
      A.organizadoresDe({ content: '💻  __`ORGANIZADOR:`__ <@55>🇨🇱', author: _au, mentions: [{ id: '55', global_name: 'Velatz' }] }),
      A.organizadoresDe({ content: '💻  __`ORGANIZADOR:`__ Yo ', author: _au }),
      A.organizadoresDe({ content: '# ➤ 𝐎𝐑𝐆𝐀𝐍𝐈𝐙𝐀𝐃𝐎𝐑 :\n# 𐬺 yo\n', author: _au }),
      A.organizadoresDe({ content: '3.▫️ 🎙️ Entra cuando los organizadores hagan el anuncio', author: _au }),
      A.organizadoresDe({ content: '**ORGANIZADOR**: Kravitz y nachonc_', author: _au })];
    ok(JSON.stringify(og) === JSON.stringify([['FLENNZS', 'LEWITO', 'AX'], ['Velatz'], ['HERY'], ['HERY'], [], ['Kravitz', 'nachonc_']]),
      'los organizadores de a uno: «+» y banderas, la mención, «yo», FVS, y una regla que dice «organizadores» no es el campo',
      JSON.stringify(og));
    // y quien sigue a dos de ellos recibe UN aviso por anuncio
    o.seguirOrg({ quien: '700000000000000004', nombre: 'Flennzs', si: true });
    o.seguirOrg({ quien: '700000000000000004', nombre: 'Lewito', si: true });
    const ya = new Set();
    const n2 = o.colaOrg('FLENNZS', 'LA BELLA ARTE VOL 7', null, 'https://discord.com/y', 'FFA', '1001', Date.now(), ya)
      + o.colaOrg('LEWITO', 'LA BELLA ARTE VOL 7', null, 'https://discord.com/y', 'FFA', '1001', Date.now(), ya);
    const cola2 = o.sql.exec("SELECT COUNT(*) AS n FROM org_cola WHERE quien = '700000000000000004'").toArray()[0].n;
    ok(n2 === 2 && cola2 === 1, 'seguir a Flennzs y a Lewito: su anuncio juntos llega una sola vez', JSON.stringify([n2, cola2]));
    // 📅 /agendar: hasta 20 por servidor, el mismo nombre lo corrige, y se borra
    const ini = Date.now() + 3 * 864e5;
    ok(o.agendar({ sv: 'SR', g: '1', quien: '700000000000000001', nombre: 'Copa X', ini, formato: '1vs1' }).ok
      && o.agendar({ sv: 'SR', g: '1', quien: '700000000000000001', nombre: 'copa x', ini: ini + 3600000 }).ok
      && o.agendaCiclo().agenda.length === 1 && o.agendaCiclo().agenda[0].ini === ini + 3600000,
    'agendar: el mismo nombre otra vez lo corrige, no lo duplica');
    ok(o.agendar({ sv: 'SR', nombre: 'Copa X', borrar: true }).ok && o.agendaCiclo().agenda.length === 0
      && o.agendar({ sv: 'SR', nombre: 'Copa X', borrar: true }).error === 'no_esta', 'y se borra');
    // 🧭 el tutorial: sólo lo de la lista, sumado por día; y el Dashboard lo recibe
    const tu = async (ev) => (await o.tutorial({ ev })).status;
    const tu0 = JSON.stringify(o.panelDueno().tutorial);
    ok(await tu('tour') === 200 && await tu('tour') === 200 && await tu('salta2') === 200 && await tu('otra') === 400
      && await tu('') === 400, 'tutorial: lo de la lista suma, lo demás no');
    const tuGuardado = JSON.stringify(o.panelDueno().tutorial);
    ok(tuGuardado === tu0, 'el resumen del Dashboard queda guardado: lo recién anotado no lo cambia hasta que vence la copia');
    sinCopia(o);
    const tr = o.panelDueno().tutorial;
    ok(tr.n.tour === 2 && tr.n.salta2 === 1 && !tr.n.otra && !!tr.desde, 'y el Dashboard lo ve sumado', JSON.stringify(tr));
    // 📊 las secciones: igual que el tutorial, y la lista de la página es la misma que la de acá
    const se = async (ev) => (await o.seccion({ ev })).status;
    ok(await se('ranking') === 200 && await se('ranking') === 200 && await se('guia') === 200 && await se('dashboard') === 400
      && await se('') === 400, 'secciones: lo de la lista suma, lo demás no');
    sinCopia(o);
    const sr = o.panelDueno().secciones;
    ok(sr.n.ranking && sr.n.ranking[0] === 2 && sr.n.ranking[1] === 0 && sr.n.guia[0] === 1 && !sr.n.dashboard && !!sr.desde,
      'y el Dashboard las ve, esta semana contra la anterior', JSON.stringify(sr));
    // 🔴 y por `fetch()`, como llega de verdad: el cuerpo se lee una sola vez arriba, y el tutorial lo leía de nuevo
    const porFetch = async (r, ev) => (await o.fetch(new Request('https://avisos' + r, { method: 'POST',
      body: JSON.stringify({ ev }), headers: { 'content-type': 'application/json' } }))).status;
    ok(await porFetch('/tutorial', 'franja') === 200 && await porFetch('/seccion', 'pase') === 200
      && await porFetch('/seccion', 'zzz') === 400 && (sinCopia(o), o.panelDueno().tutorial.n.franja === 1)
      && o.panelDueno().secciones.n.pase[0] === 1, 'tutorial y secciones también entrando por fetch()');
    // 📊 el uso con la clave del ciclo: las mismas cuentas del Dashboard, y ningún ID
    o.sql.exec("INSERT OR IGNORE INTO uso (dia, quien, por) VALUES (?, '700000000000000099', 'web')", A.diaET());
    o.sql.exec('INSERT INTO visitas (dia, n) VALUES (?, 3) ON CONFLICT(dia) DO UPDATE SET n = n + 3', A.diaET());
    o.medir('filas', 'SELECT de prueba', 7);
    o.medT = 0;
    o.medidasGuardar(Date.now());
    sinCopia(o);
    const uc = o.usoCiclo();
    ok(uc.dias.length === A.USO_DIAS && uc.dias[uc.dias.length - 1].web >= 1 && uc.dias[uc.dias.length - 1].visitas >= 3
      && uc.semanas.length >= 1 && !!uc.secciones && !JSON.stringify(uc).includes('700000000000000099')
      && uc.filas.hoy.filas['SELECT de prueba'] === 7 && uc.filas.hoy.dia === new Date().toISOString().slice(0, 10),
    'el uso con la clave del ciclo: las cuentas por día y por semana, y lo que leyó cada consulta hoy; ningún ID');
    // 🧯 un resumen vale 3 horas (rehacerlos era lo que más leía, 30/12/2026); los errores de la página, al momento
    {
      const D0 = Date.now, T0 = D0(); let r = 0, e = 0;
      const pide = (min) => { Date.now = () => T0 + min * 60000; o.delMinuto('resumen:probando', 600, () => { r += 1; return r; }); o.delMinuto('resumen:errores', 300, () => { e += 1; return e; }); };
      try { sinCopia(o); [0, 11, 60, 179].forEach(pide); const antes = r; pide(185); ok(antes === 1 && r === 2 && e === 5, 'los resúmenes duran 3 horas y los errores no', [antes, r, e]); }
      finally { Date.now = D0; sinCopia(o); }
    }
    // ✍️ y lo que escribe (30/12/2026): por tabla, y en `estado` por clave; nunca de quién
    const esc = uc.filas.hoy.escritas || {};
    ok(esc['INSERT visitas'] >= 1 && Object.keys(esc).some((k) => k.startsWith('INSERT estado · medidas')) && !/\d{5}/.test(JSON.stringify(Object.keys(esc)))
      && A.queEscribe('INSERT INTO estado (k, v) VALUES (?, ?)', 'estado', ['cola:ana', '{}']) === 'INSERT estado · cola'
      && A.queEscribe("UPDATE estado SET v = ? WHERE k = 'x'", 'estado', ['{"de":"ana"}']) === 'UPDATE estado'
      && A.queEscribe('DELETE FROM estado WHERE k = ?', 'estado', ['w700000000000000099']) === 'DELETE estado · w#', 'lo que escribe cada cosa hoy, sin de quién');
    // 📏 cuando cambia el día de Cloudflare, lo de hoy pasa a ser lo de ayer
    o.medir('filas', 'SELECT de prueba', 1);
    o.medT = 0;
    o.medidasGuardar(Date.now() + 864e5);
    ok(o.leer('medidas_ayer').filas['SELECT de prueba'] === 7 && o.leer('medidas_hoy').filas['SELECT de prueba'] === 1,
      'lo de hoy pasa a ayer al cambiar el día de Cloudflare');
    const envUso = { DISCORD_TOKEN: 't', AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async () => new Response('{"ok":true}') }) } };
    const usoCon = async (k) => (await A.rutaAvisos(new Request('https://x/avisos/uso-ciclo', { headers: { 'x-lg-ciclo': k } }), envUso,
      '/avisos/uso-ciclo')).status;
    ok(await usoCon('otra') === 404 && await usoCon(await A.claveCiclo('t')) === 200, 'el uso se lee sólo con la clave del ciclo');
    // ⚡ lo público se cuenta una vez mientras valga: lo mismo que ya prometen sus respuestas
    let cuentas = 0;
    const dm1 = o.delMinuto('prueba', 60, () => { cuentas += 1; return { n: cuentas }; });
    const dm2 = o.delMinuto('prueba', 60, () => { cuentas += 1; return { n: cuentas }; });
    // 💤 y un objeto que se despertó de cero (09/11/2026: se duerme a los ~10 s) usa la guardada en `estado`, sin contar
    o.rutaMem = {};
    const dm2b = o.delMinuto('prueba', 60, () => { cuentas += 1; return { n: cuentas }; });
    // al vencer —la de memoria y la guardada— se cuenta de nuevo
    o.rutaMem.prueba.t -= 61000;
    const gu = o.leer('ruta:prueba'); gu.t -= 61000; o.guardar('ruta:prueba', gu);
    const dm3 = o.delMinuto('prueba', 60, () => { cuentas += 1; return { n: cuentas }; });
    // y las de menos de un minuto no se guardan: escribirlas costaría más que lo que ahorran
    o.delMinuto('corta', 20, () => ({ n: 1 }));
    ok(dm1.n === 1 && dm2.n === 1 && dm2b.n === 1 && dm3.n === 2 && cuentas === 2 && o.leer('ruta:corta') === null,
      'lo público se cuenta una vez mientras valga, también después de dormirse, y al vencer se cuenta de nuevo');
    // ⚡ lo leído de `estado` se recuerda como texto: tocar lo que devuelve no cambia lo guardado, y guardar lo pisa
    o.guardar('prueba_mem', { a: 1 });
    const pm1 = o.leer('prueba_mem');
    pm1.a = 2;
    const pm2 = o.leer('prueba_mem').a;
    o.guardar('prueba_mem', { a: 3 });
    ok(pm2 === 1 && o.leer('prueba_mem').a === 3 && o.leer('prueba_no_esta') === null
      && o.sql.exec("SELECT v FROM estado WHERE k = 'prueba_mem'").toArray()[0].v === '{"a":3}',
    'lo leído de estado: tocar lo que devuelve no lo cambia, y guardar lo actualiza');
    // ⚡ yaHecho: lo que no está se vuelve a preguntar (un envío que falla se reintenta) y lo que está queda sabido
    const hNo = o.yaHecho('prueba:h1');
    o.sql.exec("INSERT INTO hechos (id, t) VALUES ('prueba:h1', 1)");
    const hSi = o.yaHecho('prueba:h1');
    o.sql.exec("DELETE FROM hechos WHERE id = 'prueba:h2'");
    ok(!hNo && hSi && !o.yaHecho('prueba:h2') && o.hechosMem.has('prueba:h1') && !o.hechosMem.has('prueba:h2'),
      'yaHecho recuerda sólo lo que ya está hecho');
    // 🔴 un envío que falló se reintenta aunque otra vuelta ya lo haya visto hecho
    o.hechoDeshacer('prueba:h1');
    ok(!o.yaHecho('prueba:h1') && !o.hechosMem.has('prueba:h1'), 'lo que se deshace deja de estar hecho, también en lo recordado');
    const enApp = /const SECC = new Set\(\[([^\]]+)\]/.exec(readFileSync(join(aqui, '..', 'web', 'src', 'App.jsx'), 'utf8'));
    const deApp = enApp ? enApp[1].match(/'([a-z-]+)'/g).map((x) => x.slice(1, -1)).sort() : [];
    ok(JSON.stringify(deApp) === JSON.stringify([...A.SECC_EV].filter((x) => !A.SECC_NUEVAS.includes(x)).sort()) && A.SECC_NUEVAS.every((x) => A.SECC_EV.has(x)), 'la lista de App.jsx es SECC_EV, sin las de la versión aparte', deApp.join(','));
    // 🔴 y la otra versión, contra sus propias rutas: 28/12/2026, «avisos» y «votar» se mandaban y la puerta los frenaba con un 400
    { const med = readFileSync(join(aqui, '..', 'web', 'src', 'nueva', 'medir.js'), 'utf8');
      const lista = (re) => (re.exec(med) || ['', ''])[1];
      const suyas = lista(/const SECC = new Set\(\[([^\]]+)\]/).match(/'[a-z-]+'/g).map((x) => x.slice(1, -1));
      const palabra = Object.fromEntries([...lista(/const PALABRA = \{([^}]+)\}/).matchAll(/(?:'([^']*)'|(\w+)): '([a-z]+)'/g)].map((m) => [m[1] || m[2] || '', m[3]]));
      const rutas = Object.keys(JSON.parse(readFileSync(join(aqui, '..', 'web', 'src', 'nueva', 'rutas.json'), 'utf8')).paginas).filter((x) => x !== 'dashboard') // el Dashboard es sólo del staff: tampoco se cuenta en la de hoy
        .map((x) => palabra[x] || x);
      const faltan = [...suyas.filter((x) => !A.SECC_EV.has(x)), ...rutas.filter((x) => !suyas.includes(x))];
      ok(suyas.length > 20 && !faltan.length, 'cada página de la otra versión se cuenta, y el Worker la conoce', faltan.join(',')); }
    // 🔴 y la PUERTA (`rutaAvisos()`), que es por donde llega de verdad: la página de un servidor (`sv-FFA`) pasa y la
    // decide el objeto. Del 19/10 al 02/11/2026 la puerta la frenaba con la lista cerrada y el objeto nunca la vio
    const alObjeto = [];
    const envSecc = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
      alObjeto.push(JSON.parse(op.body).ev); return new Response('{"ok":true}'); } }) } };
    const puerta = async (ev) => (await A.rutaAvisos(new Request('https://x/avisos/seccion',
      { method: 'POST', body: JSON.stringify({ ev }) }), envSecc, '/avisos/seccion')).status;
    ok(await puerta('sv-FFA') === 200 && await puerta('ranking') === 200 && await puerta('sv-ffa') === 400
      && await puerta('sv-') === 400 && await puerta('zzz') === 400 && alObjeto.join() === 'sv-FFA,ranking',
      'la puerta deja pasar la página de un servidor; lo que no es ni eso ni de la lista no llega al objeto', alObjeto.join());
    // 🔗 la visita con su canal POR LA PUERTA (21/11/2026): la 7.63 mandaba `{}` fijo al objeto y no contaba nada; la
    // prueba llamaba a `visita()` directo. Ahora pasa sólo `de`, validado, y nada más del cuerpo
    const aVisita = [];
    const envVis = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
      aVisita.push(op.body); return new Response('{"ok":true}'); } }) } };
    for (const cuerpo of ['{"de":"urbanstreet","otro":1}', '{"de":"<b>"}', '{}', 'no es json', '{"de":"' + 'x'.repeat(300) + '"}',
      '{"sem":1}', '{"sem":1,"ya":1}', '{"ya":1}', '{"sem":"1","de":"redgol"}']) {
      await A.rutaAvisos(new Request('https://x/avisos/visita', { method: 'POST', body: cuerpo }), envVis, '/avisos/visita');
    }
    ok(aVisita.join('|') === '{"de":"urbanstreet"}|{}|{}|{}|{}|{"sem":1}|{"sem":1,"ya":1}|{}|{"de":"redgol"}',
      'la visita por la puerta: pasa sólo el canal válido y las marcas `sem`/`ya` (23/11: `ya` sólo con `sem`, y sólo el número 1); lo demás llega como {}',
      aVisita.join('|'));
    // 👀 «estoy en la página» por la puerta (23/11/2026): pasa el código, la sección y la sesión del pedido, nada más; y lo
    // que ve Dlx, sin sesión, no contesta
    const aAqui = [];
    const envAqui = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
      aAqui.push(op.body); return new Response('{"ok":true}'); } }) } };
    const ses40 = 'a'.repeat(40);
    const pAqui = async (cuerpo, h) => (await A.rutaAvisos(new Request('https://x/avisos/aqui', { method: 'POST', body: cuerpo, headers: h || {} }),
      envAqui, '/avisos/aqui')).status;
    ok(await pAqui('{"k":"abcdefghij12","s":"ranking","quien":"1"}', { 'x-lg-ses': ses40 }) === 200 && await pAqui('{"k":"x"}') === 400
      && await pAqui('no es json') === 400 && aAqui.length === 1 && aAqui[0] === JSON.stringify({ k: 'abcdefghij12', s: 'ranking', ses: ses40 }),
    'el aviso por la puerta: sólo código, sección y la sesión del pedido (un «quien» del cuerpo no pasa)', aAqui.join('|'));
    // 🔁 y la visita con hace cuántos días fue la anterior: sólo un entero de -1 a 400
    const aVu = [];
    const envVu = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => { aVu.push(op.body); return new Response('{"ok":true}'); } }) } };
    for (const cuerpo of ['{"vu":3}', '{"vu":"3"}', '{"vu":999}', '{"vu":-1,"sem":1}', '{"vu":2.5}']) {
      await A.rutaAvisos(new Request('https://x/avisos/visita', { method: 'POST', body: cuerpo }), envVu, '/avisos/visita');
    }
    ok(aVu.join('|') === '{"vu":3}|{}|{}|{"sem":1,"vu":-1}|{}', 'la visita deja pasar `vu` sólo si es un entero de -1 a 400', aVu.join('|'));
    const dAhora = await A.rutaAvisos(new Request('https://x/avisos/dueno-ahora', { method: 'POST', body: '{}' }), envAqui, '/avisos/dueno-ahora');
    ok(dAhora.status === 401 && aAqui.length === 1, 'lo que ve Dlx: sin sesión no contesta ni le pregunta al objeto', String(dAhora.status));
    // 📚 los más activos de la temporada y desde siempre (28/12/2026)
    const qA = '700000000000000071', qB = '700000000000000072', diaG = (n) => A.diaET(Date.now() - n * 86400000);
    for (const n of [1, 9, 20]) o.sql.exec("INSERT OR IGNORE INTO uso (dia, quien, por) VALUES (?, ?, 'web')", diaG(n), qA);
    o.sql.exec("INSERT OR IGNORE INTO uso (dia, quien, por) VALUES (?, ?, 'web')", diaG(1), qB);
    o.sql.exec("INSERT OR IGNORE INTO acciones (dia, que, por, quien) VALUES (?, 'web:x', 'web', ?)", diaG(9), qA);
    o.sql.exec("INSERT INTO aqui_dia (dia, k, quien, ini, t, ns) VALUES (?, 'genteprueba1', ?, 1000, 601000, 1)", diaG(9), qA);
    for (const n of [1, 9, 20, 80]) o.sql.exec('INSERT OR IGNORE INTO activo (quien, dia) VALUES (?, ?)', qB, diaG(n));
    const temp = () => { return o._genteEntre(String((o.leer('pasos_temp') || {}).corte || ''), diaG(0), 'temp'); };
    const gT = temp(), gH = o._genteHist(), sale = (g, q) => g.gente.find((x) => x.quien === q) || {};
    ok(sale(gT, qA).dias === 3 && sale(gT, qA).acc === 1 && sale(gT, qA).min === 10 && sale(gT, qB).dias === 1
      && sale(gH, qB).dias === 4 && sale(gH, qB).pri === diaG(80) && !gT.gente.some((x) => x.quien === A.DUENO) && !!gT.desde.dias,
    'los más activos: la temporada suma más que 7 días, el histórico sale de los días activos y Dlx no cuenta', JSON.stringify([sale(gT, qA), sale(gH, qB)]));
    const pasG = o.leer('pasos_temp');
    o.guardar('pasos_temp', { temp: 't2', corte: diaG(5) });
    ok(sale(temp(), qA).dias === 1 && temp().a === diaG(5), 'al cambiar la temporada se cuenta desde el corte');
    o.guardar('pasos_temp', pasG || { temp: 't1' });
    const gF = o.genteDe({ rango: 'fechas', desde: diaG(20), hasta: diaG(9) }), g7 = o._genteEntre(diaG(6), diaG(0), '7d');
    ok(sale(gF, qA).dias === 2 && sale(gF, qA).min === 10 && !sale(gF, qB).dias && gF.a === diaG(20) && gF.b === diaG(9) && sale(g7, qA).dias === 1 && sale(g7, qA).acc === 0,
      'de una fecha a otra, con los dos días incluidos, y los últimos 7', JSON.stringify([sale(gF, qA), sale(g7, qA)]));
    const porF = async (c) => (await o.fetch(new Request('https://avisos/dueno-ahora', { method: 'POST', body: JSON.stringify(c), headers: { 'content-type': 'application/json' } }))).json();
    const pF = await porF({ rango: 'fechas', desde: diaG(20), hasta: diaG(9) }), p0 = await porF({});
    ok(pF.rango === 'fechas' && sale(pF, qA).dias === 2 && !p0.rango && Array.isArray(p0.entraron), 'y por la puerta del objeto: con rango llega el rango, sin él lo de siempre', JSON.stringify([pF.rango, Object.keys(p0).length]));
    for (const t of ['uso', 'acciones', 'aqui_dia', 'activo']) o.sql.exec('DELETE FROM ' + t + ' WHERE quien IN (?, ?)', qA, qB);
    // 📊 el panel de los socios (19/10/2026): las visitas de cada servidor, y quién ve qué
    o.guardar('tiers', { t: '2026-10-19T23:00:00Z', semanas: 4, servidores: [
      { sv: 'FFA', nombre: 'Freestyle For All', tier: 1, dueno: '400000000000000001', puntos: 81, antes: 40, rec: 'bien', porque: 'x',
        partes: { actividad: 35 }, m: { eventos: 10 }, panel: { sugerencias: ['a'] } },
      { sv: 'SR', nombre: 'Snake Rap', tier: 1, dueno: '400000000000000002', puntos: 50 },
      { sv: 'TRS', nombre: 'Tres', tier: 3, dueno: '400000000000000001', puntos: 10 }] });
    ok(await se('sv-FFA') === 200 && await se('sv-FFA') === 200 && await se('sv-ZZZ') === 400 && await se('sv-ffa') === 400,
      'visitas de cada servidor: sólo de los que mide el ciclo');
    const ps = async (quien) => (await o.panelSocio({ quien })).json();
    const p1 = await ps('400000000000000001');
    ok(p1.ok && p1.servidores.length === 2 && p1.servidores[0].sv === 'FFA' && p1.servidores[0].visitas[0][1] === 2
      && p1.servidores[1].sv === 'TRS' && p1.servidores[1].tier === 3
      && !('rec' in p1.servidores[0]) && !('dueno' in p1.servidores[0]) && !p1.todos,
    'el dueño ve sus dos (el Tier 1 y el Tier 3: los tres tiers desde el 20/10/2026), con sus visitas, sin la recomendación ni el ID del dueño');
    ok((await ps('400000000000000009')).servidores.length === 0 && (await ps(A.DUENO)).servidores.length === 3 && (await ps(A.DUENO)).todos,
      'quien no es dueño no ve nada; Dlx ve todos');
    const aj0 = o.leer('ajustes_dueno') || {};
    o.guardar('ajustes_dueno', Object.assign({}, aj0, { socios_duenos: { SR: ['400000000000000009'] } }));
    ok((await ps('400000000000000009')).servidores[0].sv === 'SR' && (await ps('400000000000000002')).servidores.length === 0,
      'lo que corrige Dlx en el Dashboard manda sobre el dueño de Discord');
    o.guardar('ajustes_dueno', aj0);
    // 🏁 lo que espera respuesta del organizador, en el panel del socio (Dlx, 11/11/2026: «Panel del socio»)
    o.guardar('socio_equipo', { FFA: [{ id: '400000000000000005', n: 'Admin Uno', por: '400000000000000001', t: 1 }] });
    const fp = await o.finalesPend({ pend: {
      FFA: [{ k: '1561867654464012369:0', evento: 'FATS', fecha: '19/10', ronda: 'CUARTOS', lados: ['A + B', 'C + D'],
        link: 'https://discord.com/channels/1/2/3', autor: '400000000000000003', vence: 5, nadie: true },
      { k: '1561867654464012369:1', evento: 'FATS', fecha: '19/10', ronda: 'FINAL', lados: ['E', 'F'], link: 'javascript:x', nadie: false },
      { k: 'mal', lados: ['a', 'b'] }],
      ffa: [{ k: '1:0', lados: ['a', 'b'] }] } });
    o.finalesPend({ pend: {}, org: { sv: [{ sv: 'LKR', llaves: 11, batallas: 12, contestadas: 2, sin_permiso: 9, tarda_min: null },
      { sv: '<x>', llaves: 1 }], org: [{ n: 'Calíz 🇲🇽', sv: 'LKR', llaves: 2, batallas: 2, contestadas: 0 }, { llaves: 3 }] } });
    const ogz = o.leer('finales_org');
    ok(ogz.sv.length === 1 && ogz.sv[0].sin_permiso === 9 && ogz.sv[0].tarda_min === null && ogz.org.length === 1 && ogz.org[0].n === 'Calíz 🇲🇽'
      && o.panelDueno({}).organizadores.sv[0].sv === 'LKR',
    'Organizadores: el resumen del ciclo se guarda limpio (sin siglas raras ni filas sin nombre) y lo ve el Dashboard', JSON.stringify(ogz));
    o.finalesPend({ pend: {
      FFA: [{ k: '1561867654464012369:0', evento: 'FATS', fecha: '19/10', ronda: 'CUARTOS', lados: ['A + B', 'C + D'],
        link: 'https://discord.com/channels/1/2/3', autor: '400000000000000003', vence: 5, nadie: true },
      { k: '1561867654464012369:1', evento: 'FATS', fecha: '19/10', ronda: 'FINAL', lados: ['E', 'F'], link: 'javascript:x', nadie: false },
      { k: 'mal', lados: ['a', 'b'] }],
      ffa: [{ k: '1:0', lados: ['a', 'b'] }] } });
    const pf = (await ps('400000000000000001')).servidores[0].preguntas;
    ok(fp.ok && fp.n === 2 && pf.length === 2 && pf[1].link === '' && !(await ps('400000000000000002')).servidores.some((x) => x.preguntas.length),
      'el ciclo deja lo que espera respuesta; el panel de FFA lo ve, sin links raros ni claves mal formadas, y el de SR no');
    const sf1 = o.socioFinal({ quien: '400000000000000002', sv: 'FFA', k: '1561867654464012369:0', v: 'b' });
    const sf2 = o.socioFinal({ quien: '400000000000000001', sv: 'FFA', k: '1561867654464012369:1', v: 'z' });
    const sf3 = o.socioFinal({ quien: '400000000000000001', sv: 'FFA', k: '1561867654464012369:0', v: 'b' });
    const sf4 = o.socioFinal({ quien: '400000000000000001', sv: 'FFA', k: '1561867654464012369:0', v: 'a' });
    ok(sf1.error === 'no' && sf2.error === 'datos' && sf3.ok && sf3.preguntas.length === 1 && sf4.error === 'ya no está'
      && (o.leer('finales') || {})['1561867654464012369:0'].nombre === 'C + D'
      && (o.leer('finales') || {})['1561867654464012369:0'].quien === '400000000000000001',
    'contestar desde el panel: sólo el dueño de ese servidor, «Nadie siguió» no va en la final, queda como un clic en Discord y sale de la lista');
    // 📲 cada batalla que espera le llega al teléfono del equipo de ESE servidor (el dueño y sus admins), una vez
    const enBandeja = (q) => o.sql.exec("SELECT clave FROM bandeja WHERE quien = ? AND tipo = 'socio'", q).toArray().map((r) => r.clave);
    const fp2 = await o.finalesPend({ pend: { FFA: [{ k: '1561867654464012369:1', evento: 'FATS', ronda: 'FINAL', lados: ['E', 'F'] }] } });
    ok(fp.avisos === 4 && fp2.avisos === 0 && enBandeja('400000000000000001').length === 2 && enBandeja('400000000000000005').length === 2
      && !enBandeja('400000000000000002').length,
    'la batalla que espera quién ganó va a la campana del dueño y de su admin, una sola vez, y no a la de otro servidor', JSON.stringify([fp.avisos, fp2.avisos]));
    // 👥 EL EQUIPO (Dlx, 11/11/2026): el admin que sumó el dueño entra con su cuenta, como admin; el equipo lo maneja el dueño
    const pAdm = await ps('400000000000000005');
    ok(pAdm.servidores.length === 1 && pAdm.servidores[0].sv === 'FFA' && pAdm.servidores[0].rol === 'admin'
      && (await ps('400000000000000001')).servidores[0].rol === 'dueno' && (await ps(A.DUENO)).servidores[0].rol === 'dlx',
    'el admin del equipo ve el panel de ese servidor y nada más; cada uno sabe si es dueño, admin o Dlx');
    o.guardar('guilds', { FFA: '111111111111111111' });
    // 🎙️🚫 ULAYA NO PUEDE GRABAR (25/11/2026): el robot lo manda con la clave del ciclo y el staff de ESE servidor lo ve en su
    // panel, con qué hacer; se va solo (el timeout a su hora, el permiso a los 7 días) o con un `ok`
    {
      const G = '111111111111111111', T0 = Date.now();
      const grab = async (q) => (await ps(q)).servidores.find((y) => y.sv === 'FFA').grabador;
      ok(!(await grab('400000000000000001')), 'sin aviso de ULAYA, el panel no trae `grabador`');
      const r1 = await o.grabadorFalla({ g: G, tipo: 'aislada', hasta: T0 + 3 * 3600000 }, T0);
      const g1 = await grab('400000000000000001');
      ok(r1.ok && r1.sv === 'FFA' && r1.avisos >= 1 && g1 && g1.tipo === 'aislada' && g1.hasta === T0 + 3 * 3600000 && g1.g === G
        && enBandeja('400000000000000001').some((k) => k === 'se:grab:a:' + G + ':' + (T0 + 3 * 3600000))
        && (await grab('400000000000000005')).tipo === 'aislada',
      'aislada: se guarda, sale en el panel del dueño y de su admin con hasta cuándo, y una vez a su campana', JSON.stringify([r1, g1]));
      const r1b = await o.grabadorFalla({ g: G, tipo: 'aislada', hasta: T0 + 3 * 3600000 }, T0 + 60000);
      ok(r1b.ok && r1b.avisos === 0, 'el mismo timeout otra vez no vuelve a sonar en la campana', JSON.stringify(r1b));
      ok(o.grabadorDe(G, T0 + 3 * 3600000 + 1) === null, 'aislada: pasada la hora del timeout, el aviso ya no se muestra');
      ok(!(await ps('400000000000000002')).servidores.some((y) => y.grabador), 'el aviso de FFA no le sale al panel de otro servidor');
      const r2 = await o.grabadorFalla({ g: G, tipo: 'permiso', canal: '222222222222222222', n: 'Escenario <b>`' }, T0);
      const g2 = await grab('400000000000000001');
      ok(r2.ok && g2 && g2.tipo === 'permiso' && g2.canal === '222222222222222222' && g2.n === 'Escenario b' && !('hasta' in g2)
        && o.grabadorDe(G, T0 + 6 * 86400000) && o.grabadorDe(G, T0 + 7 * 86400000 + 1) === null,
      'permiso: reemplaza al de antes (una fila por servidor), con el canal y su nombre limpio, y se va solo a los 7 días', JSON.stringify(g2));
      const r3 = await o.grabadorFalla({ g: G, tipo: 'ok' }, T0);
      ok(r3.ok && r3.borrado && !(await grab('400000000000000001')), 'ok: entró bien y el aviso se borra');
      const r4 = await o.grabadorFalla({ g: G, tipo: 'aislada', hasta: T0 - 1000 }, T0);
      ok(r4.ok && r4.vencido && !o.grabadorDe(G, T0), 'un timeout que ya terminó no deja aviso');
      const malos = [{}, { g: G }, { g: '123', tipo: 'ok' }, { g: G + 'x', tipo: 'ok' }, { g: G, tipo: 'otro' },
        { g: G, tipo: 'aislada' }, { g: G, tipo: 'aislada', hasta: 'mañana' }, { g: G, tipo: 'aislada', hasta: T0 + 40 * 86400000 },
        { g: G, tipo: 'permiso' }, { g: G, tipo: 'permiso', canal: '12' }, { g: G, tipo: 'permiso', canal: '<#222222222222222222>' },
        { g: [G], tipo: 'ok' }, null];
      const rs = [];
      for (const m of malos) rs.push((await o.grabadorFalla(m, T0)).error);
      ok(rs.every((e) => e === 'datos') && !o.grabadorDe(G, T0), 'lo que no es un guild, un tipo o un canal de verdad se rechaza sin guardar nada', rs.join());
      // 🚪 por la puerta del Worker: sin la clave del ciclo no llega al objeto, con ella pasa el cuerpo tal cual
      const aGrab = [];
      const envGrab = { DISCORD_TOKEN: 'tk', AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
        aGrab.push([String(u), op.body]); return new Response('{"ok":true}'); } }) } };
      const pGrab = async (cuerpo, h, metodo = 'POST') => (await A.rutaAvisos(new Request('https://x/avisos/grabador-falla',
        { method: metodo, body: metodo === 'POST' ? cuerpo : undefined, headers: h || {} }), envGrab, '/avisos/grabador-falla')).status;
      const kG = await A.claveCiclo('tk');
      const cG = JSON.stringify({ g: G, tipo: 'ok' });
      ok(await pGrab(cG) === 404 && await pGrab(cG, { 'x-lg-ciclo': 'otra' }) === 404 && await pGrab('', { 'x-lg-ciclo': kG }, 'GET') === 405
        && await pGrab('x'.repeat(2000), { 'x-lg-ciclo': kG }) === 413 && !aGrab.length
        && await pGrab(cG, { 'x-lg-ciclo': kG }) === 200 && aGrab.length === 1 && aGrab[0][0] === 'https://avisos/grabador-falla' && aGrab[0][1] === cG,
      'la ruta del robot: sólo POST, sólo con la clave del ciclo, chica, y el cuerpo llega al objeto sin tocar', JSON.stringify(aGrab));
    }
    const fetch0 = globalThis.fetch;
    const env0 = o.env;
    const kvMem = new Map();
    const kvMock = { get: async (k) => (kvMem.has(k) ? kvMem.get(k) : null), put: async (k, v) => { kvMem.set(k, v); } };
    o.env = new Proxy(env0, { get: (t, p) => (p === 'KV' ? kvMock : t[p]) });
    const pedidos = [];
    globalThis.fetch = async (u) => {
      const url = String(u);
      pedidos.push(url);
      const js = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json' } });
      if (/\/guilds\/111111111111111111\/members\/search/.test(url)) return js([{ user: { id: '400000000000000007', username: 'carla' }, nick: 'Carla' }, { user: { id: '400000000000000001', username: 'dueno' } }]);
      if (/\/guilds\/111111111111111111\/members\?limit/.test(url)) {
        return js([{ user: { id: '400000000000000006', username: 'beto' }, roles: ['222'] }, { user: { id: '400000000000000001', username: 'dueno' }, roles: ['222'] },
          { user: { id: '400000000000000008', username: 'bot', bot: true }, roles: ['222'] }, { user: { id: '400000000000000009', username: 'nadie' }, roles: [] }]);
      }
      if (/\/guilds\/111111111111111111\/members\/400000000000000006$/.test(url)) return js({ user: { id: '400000000000000006', username: 'beto' }, nick: 'Beto' });
      if (/\/guilds\/111111111111111111\/members\//.test(url)) return js({ message: 'Unknown Member' }, 404);
      if (/\/channels\/777777\/messages/.test(url)) return js({ message: 'Missing Access' }, 403);
      if (/\/guilds\/111111111111111111\/channels$/.test(url)) return js([{ id: '555', type: 0, name: 'batallas', position: 1 }, { id: '444', type: 0, name: 'general', position: 0 }]);
      if (/\/guilds\/111111111111111111$/.test(url)) return js({ owner_id: '400000000000000001', roles: [{ id: '111111111111111111', permissions: '8' }, { id: '222', permissions: '32' }, { id: '333', permissions: '0' }] });
      return js({}, 404);
    };
    try {
      const eq = async (quien, accion, extra) => (await o.socioEquipo(Object.assign({ quien, sv: 'FFA', accion }, extra || {}))).json();
      const e0 = await eq('400000000000000005', 'ver');
      const e1 = await eq('400000000000000001', 'ver');
      const e2 = await eq('400000000000000001', 'sumar', { id: '400000000000000006' });
      const e3 = await eq('400000000000000001', 'sumar', { id: '400000000000000004' });
      const e4 = await eq('400000000000000001', 'buscar', { q: 'car' });
      const e5 = await eq('400000000000000001', 'sacar', { id: '400000000000000005' });
      const e6 = await eq('400000000000000001', 'sumar', { id: '400000000000000001' });
      ok(e0.error === 'solo_dueno' && e1.ok && e1.equipo.length === 1 && e1.sugeridos.map((x) => x.id).join() === '400000000000000006'
        && e2.ok && e2.equipo.map((x) => x.n).join() === 'Admin Uno,Beto' && e2.sugeridos.length === 0
        && e3.error === 'no_esta' && e4.hallados.map((x) => x.n).join() === 'Carla' && e5.ok && e5.equipo.length === 1 && e6.error === 'datos',
      'el equipo: sólo el dueño; sugiere a quien tiene Administrador o Gestionar servidor (sin el dueño, sin bots); suma sólo a quien está en el servidor; busca y saca', JSON.stringify([e0, e1, e2, e3, e4, e5, e6]).slice(0, 600));
      const adm1 = pedidos.filter((u) => /members\?limit/.test(u)).length;
      await eq('400000000000000001', 'ver');
      ok(adm1 === 1 && pedidos.filter((u) => /members\?limit/.test(u)).length === adm1, 'quién tiene permiso de admin se le pregunta a Discord una vez por día, no cada vez');
      // 🏟️ el canal de las ligas: el de todas, el de una liga suya, y al registro
      kvMem.set('ligas:vigia', JSON.stringify({ lista: [{ id: 'fmh-x', n: 'FMH X', sv: 'FFA', g: '111111111111111111' }] }));
      const aj = async (quien, cual, valor) => (await o.socioAjustes({ quien, sv: 'FFA', cambio: { cual, valor } })).json();
      o.lgCfg = null;
      const a1 = await aj('400000000000000006', 'ligas', '555');
      o._cfgT = new Map();
      const a2 = await aj('400000000000000006', 'liga:fmh-x', 'no');
      o._cfgT = new Map();
      const a3 = await aj('400000000000000006', 'liga:otra', '555');
      ok(a1.ok && a1.cfg.ligas === '555' && a1.ligas[0].id === 'fmh-x' && a1.rol === 'admin' && a2.ok && a2.cfg.ligas_por['fmh-x'] === 'no' && a3.error === 'valor',
        'el canal de las ligas: el admin lo cambia, el de una liga suya también, y una liga que no es de ese servidor no vale', JSON.stringify([a1.error, a2.error, a3]));
      const L = { id: 'fmh-x', sv: 'FFA', g: '111111111111111111' };
      o.cfgChat = null;
      const donde0 = await o.ligaCanal(L, {}, Date.now());
      o.cfgChat = null;
      kvMem.set('cfg:111111111111111111', JSON.stringify({ vivo: '444444', ligas: '555555', ligas_por: {} }));
      const donde1 = await o.ligaCanal(L, {}, Date.now());
      o.cfgChat = null;
      kvMem.set('cfg:111111111111111111', JSON.stringify({ vivo: '444444', ligas: '', ligas_por: {} }));
      const donde2 = await o.ligaCanal(L, {}, Date.now());
      ok(donde0 === null && donde1.canal === '555555' && donde2.canal === '444444', 'la batalla de liga va a su canal; apagada, a ninguno; sin elegir, donde habla en vivo',
        JSON.stringify([donde0, donde1, donde2]));
      // 🗂️ el registro: todo lo de arriba, con quién y su rol
      const reg = o.socioRegistro();
      ok(reg.ok && reg.xs.some((x) => /suma a Beto/.test(x.que) && x.rol === 'dueno') && reg.xs.some((x) => x.que === 'liga:fmh-x' && x.rol === 'admin' && x.n === 'Beto')
        && reg.xs.some((x) => /saca a Admin Uno/.test(x.que)) && reg.canales['555'] === 'batallas',
      'el registro de los socios anota quién (dueño o admin, con su nombre), qué y lo de antes y después', JSON.stringify(reg.xs.map((x) => x.que)));
      // 🛡️ EL STAFF DE CADA SERVIDOR (16/11/2026): el dueño le da un rol a Beto; moderador corrige sus llaves y su liga,
      // asistente sólo sugiere; nada de otro servidor; y Dlx se entera por la campana
      const rolEq = await eq('400000000000000001', 'rol', { id: '400000000000000006', rol: 'moderador' });
      const rolMal = await eq('400000000000000006', 'rol', { id: '400000000000000006', rol: 'admin' });
      o._cfgT = new Map();
      const ajMod = await aj('400000000000000006', 'ligas', '555');
      kvMem.set('llaves_sv', JSON.stringify({ 600: 'FFA', 601: 'SR' }));
      o._llSv = null;
      const sl = (quien, accion, extra) => o.socioLlave(Object.assign({ quien, sv: 'FFA', accion }, extra || {}));
      const l1 = await sl('400000000000000006', 'corregir', { fix: { accion: 'no_cuenta', n: '600' } });
      const l2 = await sl('400000000000000006', 'corregir', { fix: { accion: 'no_cuenta', n: '601' } });
      await eq('400000000000000001', 'rol', { id: '400000000000000006', rol: 'asistente' });
      const l3 = await sl('400000000000000006', 'corregir', { fix: { accion: 'no_cuenta', n: '600' } });
      const l4 = await sl('400000000000000006', 'sugerir', { fix: { accion: 'ganador', n: '600', ronda: 'FINAL', lados: ['ANA', 'BETO'], ganador: 'ANA' } });
      const l5 = await sl('400000000000000009', 'ver');
      ok(rolEq.ok && rolEq.equipo.find((x) => x.id === '400000000000000006').rol === 'moderador' && rolMal.error === 'solo_dueno'
        && ajMod.error === 'no_rol' && l1.ok && l1.reportes.some((r) => r.llave === '600' && r.estado === 'corregir' && r.fix.tipo === 'no_cuenta')
        && l2.error === 'no_es_tuya' && l3.error === 'no_rol' && l4.ok && l4.reportes.some((r) => r.sug && r.sug.ganador === 'ANA')
        && l5.error === 'no' && enBandeja(A.DUENO).some((k) => /^socio-llave:/.test(k)),
      'el staff de un servidor: el dueño da los roles; el moderador corrige las llaves de su servidor (y no los ajustes ni otra llave); el asistente sólo sugiere; y Dlx se entera',
        JSON.stringify([rolEq.error, rolMal.error, ajMod.error, l1.error, l2.error, l3.error, l4.error, l5.error]));
      const sg = (quien, accion, extra) => o.socioLiga(Object.assign({ quien, sv: 'FFA', liga: 'fmh-x', accion }, extra || {}));
      const lg1 = await sg('400000000000000006', 'cambiar', { cambio: { tipo: 'campeon', c: 'ANA' } });
      await eq('400000000000000001', 'rol', { id: '400000000000000006', rol: 'moderador' });
      const lg2 = await sg('400000000000000006', 'cambiar', { cambio: { tipo: 'cargar', a: 'ANA', b: 'BETO', gana: 'ANA', dia: '2026-11-16' } });
      const lg3 = await o.socioLiga({ quien: '400000000000000006', sv: 'FFA', liga: 'otra', accion: 'cambiar', cambio: { tipo: 'campeon', c: 'ANA' } });
      const enCiclo = o.ligaCambiosCiclo().length;
      const lg4 = await sg('400000000000000006', 'deshacer', { id: lg2.cambios[0].id });
      ok(lg1.error === 'no_rol' && lg2.ok && lg2.cambios[0].dato.gana === 'ANA' && lg2.cambios[0].de === 'Beto' && lg3.error === 'no_es_tuya'
        && enCiclo === 1 && lg4.ok && lg4.cambios[0].estado === 'deshecho' && o.ligaCambiosCiclo().length === 0,
      'la liga de un servidor: el moderador carga una batalla (el asistente no), nada en una liga de otro, el ciclo la ve, y deshacerla la saca',
        JSON.stringify([lg1.error, lg2.error, lg3.error, enCiclo, lg4.error]));
      await eq('400000000000000001', 'rol', { id: '400000000000000006', rol: 'admin' });
      // 🛡️ lo demás del staff (16/11/2026): ¿quién es?, nombres, fondo del VS, agenda y publicaciones
      const st = (quien, que, accion, extra) => o.socioStaff(Object.assign({ quien, sv: 'FFA', que, accion }, extra || {}));
      o.guardar('decidir_preguntas', { t: 1, preguntas: [
        { id: 'q1', tipo: 'Nombre desconocido', libre: true, sec: 'COPA · FFA · 01/11 · #600', que: '¿Quién es «ANITA»?', opciones: ['Es alguien nuevo'] },
        { id: 'q2', tipo: 'Nombre desconocido', libre: true, sec: 'OTRA · SR · 01/11 · #601', que: '¿Quién es «X»?', opciones: [] }] });
      const q1 = await st('400000000000000001', 'quien', 'ver');
      const q2 = await st('400000000000000001', 'quien', 'contestar', { id: 'q1', r: 'Es Ana' });
      const q3 = await st('400000000000000001', 'quien', 'contestar', { id: 'q2', r: 'Es Ana' });
      await eq('400000000000000001', 'rol', { id: '400000000000000006', rol: 'asistente' });
      const q4 = await st('400000000000000006', 'quien', 'contestar', { id: 'q1', r: 'Es Beto' });
      const n1 = await st('400000000000000001', 'nombres', 'poner', { nombre: 'ANITA', es: 'Ana' });
      const v1 = await st('400000000000000001', 'vs', 'elegir', { fondo: 'ev:ffa' });
      const v2 = await st('400000000000000001', 'vs', 'elegir', { fondo: '../x' });
      const ag1 = await st('400000000000000001', 'agenda', 'agregar', { nombre: 'COPA DEL STAFF', ini: Date.now() + 86400000, formato: '1v1' });
      const ag2 = await st('400000000000000006', 'agenda', 'agregar', { nombre: 'OTRA', ini: Date.now() + 86400000 });
      kvMem.set('web:muro', JSON.stringify({ items: [{ id: 'abc123abc123', sv: 'FFA', tipo: 'anuncio' }, { id: 'def456def456', sv: 'SR', tipo: 'anuncio' }] }));
      o.guardar('murono_t', 0); o.guardar('murono_pend', 0);
      const m1 = await st('400000000000000001', 'muro', 'ocultar', { pub: 'abc123abc123' });
      const m2 = await st('400000000000000001', 'muro', 'ocultar', { pub: 'def456def456' });
      const mkv = JSON.parse(kvMem.get('muro:no') || '{}');
      await eq('400000000000000001', 'rol', { id: '400000000000000006', rol: 'admin' });
      ok(q1.preguntas.length === 1 && q1.preguntas[0].id === 'q1' && q2.ok && q2.respuestas.q1.r === 'Es Ana' && q3.error === 'esa pregunta ya no está'
        && q4.error === 'no_rol' && n1.ok && n1.nombres[0].es === 'Ana' && o.sql.exec('SELECT COUNT(*) AS n FROM sv_nombres').toArray()[0].n === 1
        && v1.ok && o.leer('vs_elegido').FFA === 'ev:ffa' && v2.error === 'valor' && ag1.ok && ag1.agenda[0].nombre === 'COPA DEL STAFF' && ag2.error === 'no_rol'
        && m1.ok && m1.ocultos[0].id === 'abc123abc123' && m2.error === 'no_es_tuya' && (mkv.ocultos || []).includes('abc123abc123'),
      'lo demás del staff: contesta «¿quién es?» sólo de sus eventos (el asistente no), dice quién es un nombre, elige un fondo aprobado, anuncia un evento y oculta una publicación SUYA (que viaja en muro:no)',
        JSON.stringify([q1.error, q2.error, q3.error, q4.error, n1.error, v1.error, v2.error, ag1.error, ag2.error, m1.error, m2.error, mkv]).slice(0, 500));
      // 🏟️ LA QUE DLX NO VE Y EL STAFF SÍ (punto 29 de la auditoría de los lectores, 19/11/2026): «ALTER 🇨🇱» (#414, FFA,
      // 06/10) tiene una sola cuenta con ese nombre, y no está en FFA. El ciclo la publica con `staff`
      // (`decidir.solo_staff()`); el Dashboard de Dlx no la muestra y el panel «¿quién es?» del staff de FFA sí
      o.decidirEstados({ preguntas: [
        { id: 'q5', tipo: 'Nombre desconocido', libre: true, staff: true, sec: 'FFA 1V1 · FFA · 06/10 · #414', que: '¿Quién es «ALTER 🇨🇱»?', opciones: ['Es alguien nuevo'] },
        { id: 'q6', tipo: 'Nombre desconocido', libre: true, staff: 'sí', sec: 'FFA 1V1 · FFA · 06/10 · #414', que: '¿Quién es «Oni 🇦🇷»?', opciones: [] }] });
      const pq = (o.leer('decidir_preguntas') || {}).preguntas || [];
      const dq = o.decidirDueno().preguntas.map((p) => p.id);
      const q5 = await st('400000000000000001', 'quien', 'ver');
      const q6 = await st('400000000000000001', 'quien', 'contestar', { id: 'q5', r: 'Es Ana' });
      ok(pq.length === 2 && pq[0].staff === true && pq[1].staff === false && dq.join() === 'q6' && q5.preguntas.map((p) => p.id).join() === 'q5,q6'
        && q6.ok && q6.respuestas.q5.r === 'Es Ana' && o.decidirCiclo().respuestas.q5.r === 'Es Ana',
      'la «¿quién es?» del staff: el objeto la guarda con su marca (sólo con `true`), el Dashboard de Dlx no la muestra, el panel del staff de FFA sí, y lo que contesta le llega al ciclo',
        JSON.stringify([pq.map((p) => p.staff), dq, q5.error, q6.error]));
      // 🏟️ y en el panel van PRIMERO (revisión del punto 29, 20/11/2026): el ciclo las manda al final y el panel corta en 40
      o.decidirEstados({ preguntas: [
        { id: 'q7', tipo: 'Nombre desconocido', libre: true, sec: 'FFA 1V1 · FFA · 06/10 · #414', que: '¿Quién es «Oni 🇦🇷»?', opciones: [] },
        { id: 'q8', tipo: 'Nombre desconocido', libre: true, staff: true, sec: 'FFA 1V1 · FFA · 06/10 · #414', que: '¿Quién es «ALTER 🇨🇱»?', opciones: [] }] });
      const q7 = await st('400000000000000001', 'quien', 'ver');
      ok(q7.preguntas.map((p) => p.id).join() === 'q8,q7',
      'en el panel del staff, la que sólo ve el staff va primero (si no, con más de 40 se cortaba justo ésa)', JSON.stringify(q7.preguntas.map((p) => p.id)));
      // 🌙 las horas sin bot y 🧪 probar el canal (16/11/2026)
      o._cfgT = new Map();
      const hs1 = await aj('400000000000000001', 'silencio', { desde: '01:00', hasta: '09:00' });
      o._cfgT = new Map();
      const hs2 = await aj('400000000000000001', 'silencio', { desde: '25:00', hasta: '09:00' });
      kvMem.set('cfg:111111111111111111', JSON.stringify(Object.assign(JSON.parse(kvMem.get('cfg:111111111111111111') || '{}'), { vivo: '555' })));
      const pr1 = await (await o.socioAjustes({ quien: '400000000000000001', sv: 'FFA', probar: 'vivo' })).json();
      const pr2 = await (await o.socioAjustes({ quien: '400000000000000001', sv: 'FFA', probar: 'vivo' })).json();
      const pr3 = await (await o.socioAjustes({ quien: '400000000000000001', sv: 'FFA', probar: 'resumen' })).json();
      ok(hs1.ok && hs1.cfg.silencio.desde === '01:00' && hs2.error === 'valor' && pr1.probado === 'vivo' && pr1.estado === 404 && !pr1.ok
        && pr2.error === 'espera' && pr3.error === 'sin_canal' && pedidos.some((u) => /channels\/555\/messages$/.test(u))
        && A.enSilencio({ silencio: { desde: '00:00', hasta: '23:59' } }, Date.UTC(2026, 10, 16, 18)) && !A.enSilencio({ silencio: '' }),
      'las horas sin bot de un servidor se guardan (y una hora que no existe no); «Probar» manda un mensaje al canal elegido, uno por minuto, y sin canal no',
        JSON.stringify([hs1.error, hs2.error, pr1, pr2.error, pr3.error]));
      // 📲 Discord no deja escribir: al equipo, una vez por día y canal
      await o.chatSinPermiso('FFA', '555', 403);
      await o.chatSinPermiso('FFA', '555', 403);
      ok(enBandeja('400000000000000006').filter((k) => /^se:canal:555/.test(k)).length === 1, 'si el bot no puede escribir en el canal elegido, el equipo se entera una vez');
      // 🏠 SU PÁGINA, A SU GUSTO: el texto sin links, las redes de su dominio, y lo publicado para el ciclo
      const pg = async (quien, c) => o.socioPagina(Object.assign({ quien, sv: 'FFA' }, c || {}));
      const g0 = await pg('400000000000000009', { desc: 'hola' });
      const g1 = await pg('400000000000000006', { desc: 'El mejor servidor de batallas. Eventos los viernes.' });
      const g2 = await pg('400000000000000006', { desc: 'entra a discord.gg/abc' });
      const g3 = await pg('400000000000000001', { redes: { instagram: 'https://instagram.com/ffa', tiktok: '' } });
      const g4 = await pg('400000000000000001', { redes: { instagram: 'https://evil.com/ffa' } });
      const g5 = await pg('400000000000000001', { img: btoa('esto no es una imagen') });
      ok(g0.error === 'no' && g1.ok && g1.desc.startsWith('El mejor') && g2.error === 'desc' && g3.ok && g3.redes.length === 1 && g4.error === 'redes'
        && g5.error === 'no es una imagen' && o.paginasPublicas().paginas.FFA.desc === g1.desc && o.paginasPublicas().paginas.FFA.redes[0][0] === 'instagram'
        && !('pend' in o.paginasPublicas().paginas.FFA),
      'su página: sólo su equipo; el texto sin links; las redes con su dominio; una imagen de verdad; lo publicado, sin lo que espera', JSON.stringify([g0, g1, g2, g3, g4, g5]).slice(0, 400));
      // 🎯 «Ideal para…»: un renglón de 80 letras, con las reglas del texto
      const i0 = await pg('400000000000000009', { ideal: 'hola' });
      const i1 = await pg('400000000000000006', { ideal: '  Quien recién empieza\n y quiere competir ' });
      const i2 = await pg('400000000000000006', { ideal: 'x'.repeat(81) });
      const i3 = await pg('400000000000000006', { ideal: 'entra a discord.gg/abc' });
      const i4 = await pg('400000000000000006', { ideal: '@everyone vengan' });
      const iPub = o.paginasPublicas().paginas.FFA;
      ok(i0.error === 'no' && i1.ok && i1.ideal === 'Quien recién empieza y quiere competir' && i1.desc === g1.desc && [i2, i3, i4].every((x) => x.error === 'ideal')
        && iPub.ideal === i1.ideal && (await pg('400000000000000006', { ideal: 'x'.repeat(80) })).ideal.length === 80,
      '«Ideal para…»: sólo su equipo, en un renglón, hasta 80 letras, sin links ni menciones', JSON.stringify([i0, i1, i2, i3, i4]).slice(0, 400));
      await o.socioPaginaDlx({ accion: 'quitar_ideal', sv: 'FFA', quien: A.DUENO });
      const iQ = o.paginasPublicas().paginas.FFA;
      await pg('400000000000000006', { ideal: 'Quien quiere competir' });
      const iV = await pg('400000000000000006', { ideal: '' });
      ok(!('ideal' in iQ) && iQ.desc === g1.desc && iV.ideal === '' && !('ideal' in o.paginasPublicas().paginas.FFA),
        'se saca desde el Dashboard o dejándolo vacío, y sin texto no viaja el campo');
      // 🛠️ lo que espera revisión lo aprueba Dlx desde el Dashboard, y su equipo se entera
      const P0 = o.leer('socio_paginas');
      P0.FFA.pend = R2_PRUEBA + '/bannersv/x.webp';
      o.guardar('socio_paginas', P0);
      o.env = new Proxy(env0, { get: (t, p) => (p === 'KV' ? kvMock : p === 'CARTAS' ? { delete: async () => {} } : t[p]) });
      await o.socioPaginaDlx({ accion: 'aprobar', sv: 'FFA', quien: A.DUENO });
      await o.socioPaginaDlx({ accion: 'quitar_desc', sv: 'FFA', quien: A.DUENO });
      const P1 = o.leer('socio_paginas').FFA;
      ok(P1.banner === R2_PRUEBA + '/bannersv/x.webp' && !P1.pend && !P1.desc && enBandeja('400000000000000001').some((k) => /^se:banner:aprobar/.test(k))
        && o.socioRegistro().xs.some((x) => x.rol === 'dlx' && x.que === 'página: quitar desc'),
      'Dlx aprueba un banner o saca un texto desde el registro; su equipo se entera y queda anotado');
      // 📅 EL RESUMEN DE LA SEMANA: los lunes desde las 12 PM ET, en el canal elegido, una vez
      const T0 = o.leer('tiers');
      T0.servidores[0].panel = { semanas: [['2026-11-02', 2, 30, 4], ['2026-11-09', 3, 41, 6], ['2026-11-16', 0, 0, 0]],
        raperos: [['Ana', 'ana', 3, 120, 1], ['Beto', 'beto', 2, 80, 0]], vuelven: { n: 10, v: 4 } };
      o.guardar('tiers', T0);
      const tx = A.resumenTexto(T0.servidores[0], '2026-11-16');
      ok(/\*\*3\*\* eventos ▲/.test(tx) && /\*\*41\*\* participaciones ▲/.test(tx) && /6\*\* debutaron/.test(tx) && /1\. Ana \(120\)/.test(tx)
        && /40 %/.test(tx) && !/<@/.test(tx) && A.resumenTexto({ sv: 'X', panel: {} }, '2026-11-16') === '',
      'el texto del resumen: la semana que cerró contra la anterior, los que más puntos hicieron, cuántos vuelven; vacío, nada', tx);
      kvMem.set('cfg:111111111111111111', JSON.stringify({ resumen: '777777' }));
      const lunes13 = Date.parse('2026-11-16T18:00:00Z'), lunes11 = Date.parse('2026-11-16T16:00:00Z'), martes = Date.parse('2026-11-17T18:00:00Z');
      const mandadosA = pedidos.filter((u) => /channels\/777777\/messages/.test(u)).length;
      const r11 = await o.resumenesSemana(lunes11);
      const r13 = await o.resumenesSemana(lunes13);
      const r13b = await o.resumenesSemana(lunes13 + 3600000);
      const rMa = await o.resumenesSemana(martes);
      // 🚫 apagado desde el 21/12/2026 (Dlx: «se ve feo… no hagas eso»): con el canal elegido, igual no sale nada
      ok(A.RESUMEN_APAGADO && r11 === 0 && r13 === 0 && r13b === 0 && rMa === 0 && pedidos.filter((u) => /channels\/777777\/messages/.test(u)).length === mandadosA,
        'el resumen de la semana está apagado: aunque el socio haya elegido un canal, no se manda', JSON.stringify([r11, r13, r13b, rMa]));
    } finally { globalThis.fetch = fetch0; o.env = env0; }
    ok(A.socioAjusteValido('ligas', 'no', []) === 'no' && A.socioAjusteValido('liga:fmh-x', '', [], ['fmh-x']) === ''
      && A.socioAjusteValido('liga:fmh-y', '', [], ['fmh-x']) === undefined && A.socioAjusteValido('resumen', '9', [{ id: '9' }]) === '9',
    'los ajustes nuevos del panel: el canal de las ligas, el de una liga suya y el del resumen');
    ok(A.ajusteValido('socios_duenos', { SR: ['400000000000000009'] }).SR.length === 1 && A.ajusteValido('socios_duenos', { SR: ['x'] }) === undefined
      && A.ajusteValido('socios_duenos', null) === null && A.ajusteValido('socios_duenos', { sr: [] }) === undefined,
    'el dueño a mano: siglas en mayúscula e IDs de Discord');
  }
}

// 🔥 «TU RACHA SE CORTA HOY», sobre el objeto (13/10/2026, «hacer todo»): a la noche, sólo a quien la pierde si no
// entra, sólo a su teléfono vinculado, y una vez por día
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    console.log('\n🔥 tu racha se corta hoy\n');
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
    const pub = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', KV: { get: async () => null }, VAPID_PUBLICA: A.b64u.enc(pub), VAPID_PRIVADA: jwk.d });
    await new Promise((r) => setTimeout(r, 5));
    const tel = async (quien, n) => {
      const k = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
      const p256 = A.b64u.enc(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)));
      const auth = A.b64u.enc(crypto.getRandomValues(new Uint8Array(16)));
      sql.exec('INSERT INTO subs (endpoint, p256dh, auth, alta, visto, quien) VALUES (?, ?, ?, ?, ?, ?)',
        'https://push.example/' + n, p256, auth, 1, 1, quien);
    };
    const dias = (quien, ds) => ds.forEach((d) => sql.exec('INSERT INTO activo (quien, dia) VALUES (?, ?)', quien, d));
    const ANA = '700000000000000001', BEA = '700000000000000002', CID = '700000000000000003';
    dias(ANA, ['2026-09-30', '2026-10-02', '2026-10-03', '2026-10-04']);   // el perdón ya usado: hoy se corta
    dias(BEA, ['2026-10-02', '2026-10-03', '2026-10-04']);                 // el perdón sin usar: hoy no se corta
    dias(CID, ['2026-09-30', '2026-10-02', '2026-10-03', '2026-10-04']);   // se corta, pero sin teléfono vinculado
    await tel(ANA, 'ana');
    await tel(BEA, 'bea');
    const antesF = globalThis.fetch;
    const fue = [];
    globalThis.fetch = async (u) => { fue.push(String(u)); return new Response('', { status: 201 }); };
    const tarde = Date.parse('2026-10-05T22:00:00Z');   // 6 PM del este: todavía no
    const noche = Date.parse('2026-10-06T01:30:00Z');   // 9:30 PM del este del 05/10
    await o.recordarRacha(tarde);
    const aLaTarde = fue.length;
    await o.recordarRacha(noche);
    const n1 = fue.slice();
    await o.recordarRacha(noche + 60000);
    globalThis.fetch = antesF;
    ok(aLaTarde === 0, 'a la tarde todavía no (desde las ' + A.RACHA_AVISO_HORA + ' del este)');
    ok(n1.length === 1 && n1[0].endsWith('/ana'), 'a la noche, sólo a quien la pierde si no entra y tiene el teléfono vinculado',
      JSON.stringify(n1));
    ok(fue.length === 1, 'y una sola vez por día');
  }
}

// ✍️ EL WRITING CHALLENGE DE FFA PAGA TIENDA, sobre el objeto (14/10/2026, Dlx: «cuenta para la Liga»): una clave por
// fecha y persona, lo del ciclo se REEMPLAZA entero (releer no paga dos veces) y no toca lo que pagan los demás
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    console.log('\n✍️ el Writing Challenge en la Tienda\n');
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    let kv = null;
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', KV: { get: async (k) => (k === 'precios:resolucion' ? kv : null) } });
    await new Promise((r) => setTimeout(r, 5));
    const LVEL = '800000000000000001', MELO = '800000000000000002', KRISH = '800000000000000003';
    const t1 = Date.parse('2026-10-03T00:46:44Z'), t2 = Date.parse('2026-10-08T16:25:42Z');
    const wr = {
      ['prueba:f1:' + LVEL]: [LVEL, 500, t1], ['prueba:f1:' + KRISH]: [KRISH, 50, t1],
      ['prueba:f2:' + MELO]: [MELO, 500, t2], ['prueba:f2:' + LVEL]: [LVEL, 300, t2], ['prueba:f2:' + KRISH]: [KRISH, 50, t2],
      'prueba:f2:mal': ['no-es-un-id', 50, t2], ['prueba:f2:cero']: [KRISH, 0, t2],
    };
    const cobrado = (q) => sql.exec('SELECT COALESCE(SUM(monto), 0) AS n FROM tienda WHERE quien = ?', q).toArray()[0].n;
    const filas = () => sql.exec("SELECT id FROM tienda WHERE id LIKE 'wr:%' ORDER BY id").toArray().map((x) => x.id);
    sql.exec("INSERT INTO tienda (id, ref, quien, monto, t) VALUES ('deb:2026-10-01:' || ?, 0, ?, 1000, 1)", LVEL, LVEL);
    kv = JSON.stringify({ v: 'a1', r: {}, wr });
    await o.resolverPrecios(t2);
    const f1 = filas();
    ok(f1.length === 5 && cobrado(LVEL) === 500 + 300 + 1000 && cobrado(MELO) === 500 && cobrado(KRISH) === 100,
      'cada fecha paga una vez a cada uno (Lvel 500 + 300, más su debut, que no se toca); sin Discord o en 0, nada', JSON.stringify(f1));
    // 🏷️ (pasada del 19/10/2026) igualar escribe sólo la diferencia: lo mismo otra vez, cero filas; una que cambia, una
    const igual = o.tiendaIgualar('wr:', wr, t2);
    const cambia = o.tiendaIgualar('wr:', { ...wr, ['prueba:f1:' + KRISH]: [KRISH, 60, t1] }, t2);
    const saca = o.tiendaIgualar('wr:', Object.fromEntries(Object.entries(wr).filter(([id]) => id !== 'prueba:f2:' + MELO)), t2);
    ok(igual === 0 && cambia === 1 && saca === 2 && filas().length === 4 && cobrado(LVEL) === 500 + 300 + 1000,
      'la Tienda escribe sólo lo que cambió (antes, todo dos veces por corrida) y no toca otro prefijo', JSON.stringify([igual, cambia, saca]));
    o.tiendaIgualar('wr:', wr, t2);
    // la misma corrida otra vez (misma huella) y la relectura del canal (otra huella, lo mismo adentro): igual
    await o.resolverPrecios(t2 + 1);
    kv = JSON.stringify({ v: 'a2', r: {}, wr });
    await o.resolverPrecios(t2 + 2);
    ok(filas().length === 5 && cobrado(LVEL) === 1800 && cobrado(KRISH) === 100,
      'releer el canal (otra huella, lo mismo adentro) no paga dos veces', JSON.stringify(filas()));
    // un resultado corregido: Krish pasa a 3.º en la fecha 2 y Lvel queda fuera de la 1; se reemplaza entero
    const wr2 = { ['prueba:f1:' + KRISH]: [KRISH, 50, t1], ['prueba:f2:' + MELO]: [MELO, 500, t2],
      ['prueba:f2:' + LVEL]: [LVEL, 300, t2], ['prueba:f2:' + KRISH]: [KRISH, 200, t2] };
    kv = JSON.stringify({ v: 'a3', r: {}, wr: wr2 });
    await o.resolverPrecios(t2 + 3);
    ok(filas().length === 4 && cobrado(LVEL) === 300 + 1000 && cobrado(KRISH) === 250,
      'un resultado corregido reemplaza lo pagado (no se suma encima)', JSON.stringify([cobrado(LVEL), cobrado(KRISH)]));
    // sin `wr` (sin archivo) no se toca; vacío (otra temporada) se borra
    kv = JSON.stringify({ v: 'a4', r: {} });
    await o.resolverPrecios(t2 + 4);
    const sigue = filas().length;
    kv = JSON.stringify({ v: 'a5', r: {}, wr: {} });
    await o.resolverPrecios(t2 + 5);
    ok(sigue === 4 && filas().length === 0 && cobrado(LVEL) === 1000,
      'sin `wr` queda lo que había; vacío se borra, y el debut sigue', JSON.stringify([sigue, filas()]));
    // 💰 LA TEMPORADA NUEVA NO SE LLEVA LO DE LA ANTERIOR (Dlx, 01/01/2027: «que conserve lo suyo»). El ciclo manda `piso`, el
    // arranque de la T2, y sólo los premios de la T2: lo de la T1 sigue en la billetera, y lo de la T2 se sigue corrigiendo
    const piso = Date.parse('2027-02-01T05:00:00Z'), t3 = piso + 86400000;
    const mw = { ['2026-10-05:Bea:Lvel']: [LVEL, 950, t2] }, div = { ['2026-10-05:Lvel']: [LVEL, 400, t2] };
    kv = JSON.stringify({ v: 'b1', r: {}, wr, mw, div });
    await o.resolverPrecios(t3);
    const deT1 = o.saldo(LVEL, 0, 5000);
    kv = JSON.stringify({ v: 'b2', r: {}, piso, wr: { ['t2:f1:' + LVEL]: [LVEL, 50, t3] }, mw: {}, div: {}, deb: {}, mes: {}, comp: {} });
    await o.resolverPrecios(t3);
    const conT2 = o.saldo(LVEL, 0, 5000);
    kv = JSON.stringify({ v: 'b3', r: {}, piso, wr: {}, mw: {}, div: {}, deb: {}, mes: {}, comp: {} });
    await o.resolverPrecios(t3);
    ok(deT1 === 5000 + 1000 + 800 + 950 + 400 && conT2 === deT1 + 50 && o.saldo(LVEL, 0, 5000) === deT1,
      '💰 al arrancar la T2 cada uno conserva lo que juntó en la T1, y un premio de la T2 que se corrige sí se saca',
      JSON.stringify([deT1, conT2, o.saldo(LVEL, 0, 5000)]));
  }
}

// ── 📣 abrir una promo paga (16/10/2026): sólo una promo del muro, nunca la propia, y no una cuenta recién hecha ──
{
  const items = [{ id: 'aaaaaaaaaaa1', tipo: 'promo', pid: '9-0', ks: ['ana'] }, { id: 'bbbbbbbbbbb2', tipo: 'campeon', ks: ['bea'] }];
  const vieja = '100000000000000000';  // un Discord ID de 2015: la cuenta tiene años
  const r = A.validarPromo(items, { id: 'aaaaaaaaaaa1' }, vieja, ['cid'], Date.now());
  ok(r.pid === '9-0' && !r.error, 'una promo del muro vale', JSON.stringify(r));
  ok(A.validarPromo(items, { id: 'bbbbbbbbbbb2' }, vieja, [], Date.now()).error === 'no_existe',
    'lo que no es una promo no paga');
  ok(A.validarPromo(items, { id: 'aaaaaaaaaaa1' }, vieja, ['ana'], Date.now()).error === 'tú', 'la promo propia no paga');
  ok(A.PROMO_PAGA === 50 && A.PROMO_TOPE_DIA === 3 && A.PASE_MIDE.includes('promo') && A.XP_FUENTES.promo,
    '50 Puntos por promo, hasta 3 por día, y cuenta para el Pase y el nivel');
  // 📣 una semana más, desde la Tienda: sólo la tuya y mientras está en la página
  const ahora = Date.parse('2026-10-16T12:00:00Z');
  const ps = [{ id: 'aaaaaaaaaaa1', tipo: 'promo', pid: '9-0', ks: ['ana'], t: '2026-10-14T00:00:00Z', hasta: '2026-10-21T00:00:00Z' },
    { id: 'ccccccccccc3', tipo: 'promo', pid: '8-0', ks: ['ana'], t: '2026-10-01T00:00:00Z', hasta: '2026-10-08T00:00:00Z' }];
  const e = A.validarExtender(ps, { id: 'aaaaaaaaaaa1' }, ['ana'], ahora);
  ok(e.pid === '9-0' && e.base === Date.parse('2026-10-21T00:00:00Z'), 'tu promo se alarga desde cuando vence', JSON.stringify(e));
  ok(A.validarExtender(ps, { id: 'aaaaaaaaaaa1' }, ['bea'], ahora).error === 'no_es_tuya', 'la de otro no');
  ok(A.validarExtender(ps, { id: 'ccccccccccc3' }, ['ana'], ahora).error === 'vencida', 'la vencida no');
  ok(A.PROMO_SEMANA_PAGA === 2500 && A.PROMO_SEMANA_MS === 7 * 864e5, 'una semana, 2.500 Puntos de Tienda');
  // 🔴 Logs en el Dashboard: los rojos y amarillos de los últimos días, con su primer renglón de título
  const lg = A.logsRojos([
    { id: '1', timestamp: '2026-10-17T11:58:00Z', content: '**🔴 `nicks` se freno: iba a cambiar 182 apodos.**\nNo escribio nada.' },
    { id: '2', timestamp: '2026-10-17T11:57:00Z', content: '**⚠️ 1 con rol de rango**\n👤 | Samuel' },
    { id: '3', timestamp: '2026-10-17T11:56:00Z', content: '✅ todo bien' },
    { id: '4', timestamp: '2026-10-01T11:56:00Z', content: '🔴 viejo' },
    { id: '5', timestamp: '2026-10-17T10:00:00Z', content: '', embeds: [{ title: 'Auditoría', description: '🔴 Alias rotos — 2' }] },
  ], Date.parse('2026-10-17T20:00:00Z'));
  ok(lg.map((x) => x.id + x.nivel).join() === '1rojo,2amarillo,5rojo' && lg[0].tit === '🔴 nicks se freno: iba a cambiar 182 apodos.'
    && lg[0].mas[0] === 'No escribio nada.' && lg[2].tit === 'Auditoría',
    'Logs en el Dashboard: sólo rojos y amarillos de los últimos 3 días, sin el formato de Discord', JSON.stringify(lg));
  // 🙋 un pedido vale con su tipo, el perfil donde hace falta, un texto, el país o el video
  ok(A.validarPedido({ tipo: 'cuenta', k: 'lvel', texto: 'perdí la cuenta' }).tipo === 'cuenta'
    && A.validarPedido({ tipo: 'cuenta', texto: 'sin perfil' }).error === 'perfil'
    && A.validarPedido({ tipo: 'pais', cc: 'CL' }).cc === 'cl' && A.validarPedido({ tipo: 'pais', cc: 'chile' }).error === 'pais'
    && A.validarPedido({ tipo: 'video', vid: 'abcdefghijk', texto: 'no soy yo' }).vid === 'abcdefghijk'
    && A.validarPedido({ tipo: 'inventado', texto: 'xyz' }).error === 'tipo'
    && A.validarPedido({ tipo: 'colabora', que: 'Una plaza', via: 'ig', con: '@plaza', texto: 'somos 40' }).con === '@plaza'
    && A.validarPedido({ tipo: 'colabora', que: 'Una plaza', via: 'ig', texto: 'somos 40' }).error === 'contacto'
    && A.validarPedido({ tipo: 'colabora', via: 'dc', texto: 'somos 40' }).error === 'que'
    && A.validarPedido({ tipo: 'cancion', url: 'https://youtu.be/abcdefghijk', texto: 'Mi tema' }).url === 'https://youtu.be/abcdefghijk'
    && ['https://malo.com/x.mp3', 'javascript:alert(1)', 'https://youtube.com.malo.co/abc', ''].every((url) => A.validarPedido({ tipo: 'cancion', url, texto: 'Mi tema' }).error === 'enlace')
    && !('con' in A.validarPedido({ tipo: 'otro', con: 'x@y.z', texto: 'hola a todos' }))
    && A.validarPedido({ tipo: 'hackeo', texto: 'me hackearon' }).error === 'perfil' && A.validarPedido({ tipo: 'hackeo', k: 'nc', texto: 'me hackearon' }).tipo === 'hackeo'
    && A.validarPedido({ tipo: 'premio', texto: 'no me llegaron los puntos' }).tipo === 'premio' && A.validarPedido({ tipo: 'otro', texto: 'x' }).error === 'texto'
    && A.PEDIDO_CICLO.includes('hackeo') && !A.PEDIDO_CICLO.includes('premio'),
  'los pedidos: tipo conocido, perfil para cuenta, hackeo e identidad, país de dos letras, video de YouTube; los nuevos (23/11) sin perfil');
  // 🤝 los tiers: {sigla: 1|2|3|4} y nada más (el 4, sólo reconocido: bot/tier4_prueba.mjs)
  ok(JSON.stringify(A.ajusteValido('tiers', { FFA: 1, FVS: 2, NUEVO: 3 })) === '{"FFA":1,"FVS":2,"NUEVO":3}'
    && A.ajusteValido('tiers', { FFA: 5 }) === undefined && A.ajusteValido('tiers', { FFA: 4 }).FFA === 4 && A.ajusteValido('tiers', { ffa: 1 }) === undefined
    && A.ajusteValido('tiers', null) === null, 'el nivel de cada servidor: siglas en mayúscula y del 1 al 4');
  // 🏆 MES AWARDS: Dlx saca nominados de las veintitrés —también del staff por rol—, y de nada más
  const ms = A.ajusteValido('mes_sacar', { mes: '2026-10', quitar: ['rapero:Ana', 'organizador:Velatz', 'liga:fmsperu', 'jurado:Flennzs'] });
  ok(ms && ms.quitar.length === 4 && A.ajusteValido('mes_sacar', { mes: '2026-10', quitar: ['otra:x'] }) === undefined
    && Object.keys(A.MES_CAT).length === 26 && A.ajusteValido('mes_sacar', { mes: '2026-10', quitar: ['momento:9:Ana vs Bea'] })
    && A.ajusteValido('mes_sacar', { mes: '2026-10', quitar: ['FFA/rapero:Ana', 'SR/staff:GP'] }).quitar.length === 2
    && A.ajusteValido('mes_sacar', { mes: '2026-10', quitar: ['ffa/rapero:Ana'] }) === undefined
    && A.ajusteValido('mes_sacar', { mes: '2026-10', quitar: ['FFA/otra:Ana'] }) === undefined,
  'sacar un nominado vale en las veintiséis categorías (Jurado, Host, DJ, Villano, Showman y Momento también), y en otra no');
  // ⚙️ los ajustes del bot desde el panel del socio (19/10/2026): los de /settings, y un canal sólo de ESE servidor
  const cs = [{ id: '11', n: 'general', cat: '' }, { id: '22', n: 'torneos', cat: 'EVENTOS' }];
  ok(A.socioAjusteValido('nick', false, cs) === false && A.socioAjusteValido('nick', 'no', cs) === undefined
    && A.socioAjusteValido('vivo', '22', cs) === '22' && A.socioAjusteValido('vivo', '', cs) === '' && A.socioAjusteValido('vivo', null, cs) === ''
    && A.socioAjusteValido('vivo', '99', cs) === undefined && A.socioAjusteValido('vivo_nivel', 'full', cs) === 'full'
    && A.socioAjusteValido('vivo_nivel', 'mucho', cs) === undefined
    && JSON.stringify(A.socioAjusteValido('canales', ['11', '22', '11'], cs)) === '["11","22"]'
    && A.socioAjusteValido('canales', ['11', '99'], cs) === undefined && A.socioAjusteValido('eventos_discord', true, cs) === true
    && A.socioAjusteValido('aviso_evento', 'chat', cs) === 'chat' && A.socioAjusteValido('aviso_evento', null, cs) === ''
    && A.socioAjusteValido('aviso_evento', 'si', cs) === undefined
    && A.socioAjusteValido('ganadores', false, cs) === false && A.socioAjusteValido('ganadores', 'no', cs) === undefined
    && A.socioAjusteValido('multiplicador', 2, cs) === undefined && JSON.stringify(A.CFG_BASE) === '{"nick":true,"mencion":true,"canales":[],"avisos":"","vivo":"","vivo_nivel":"normal","ascenso":"","aviso_evento":"","ligas":"","ligas_por":{},"resumen":"","leer_chat":true,"ganadores":true,"bienvenida":"","redes":"","rimas":"","postulaciones":"","buzon":true}' && A.socioAjusteValido('buzon', false, cs) === false
    && A.socioAjusteValido('bienvenida', '22', cs) === '22' && A.socioAjusteValido('bienvenida', '', cs) === '' && A.socioAjusteValido('bienvenida', '99', cs) === undefined
    && A.socioAjusteValido('rimas', '22', cs) === '22' && A.socioAjusteValido('rimas', '', cs) === '' && A.socioAjusteValido('rimas', '99', cs) === undefined
    && A.socioAjusteValido('postulaciones', '22', cs) === '22' && A.socioAjusteValido('postulaciones', 'no', cs) === 'no'
    && A.socioAjusteValido('postulaciones', '', cs) === '' && A.socioAjusteValido('postulaciones', '99', cs) === undefined,
  'el panel del socio: el #N, los canales (sin repetir, sólo los del servidor), el nivel, los eventos de Discord, el aviso de cada evento, el canal de las ligas, el del resumen (11/11/2026), el de la bienvenida (20/11/2026) el de las mejores rimas (25/11/2026) y el de las postulaciones (29/11/2026); nada más');
  // 🛡️ el staff de cada servidor (16/11/2026): qué puede cada rol, y qué cambio de liga vale
  ok(A.socioPuede('dueno', 'equipo') && A.socioPuede('dlx', 'ajustes') && !A.socioPuede('admin', 'equipo') && A.socioPuede('admin', 'ajustes')
    && A.socioPuede('moderador', 'llaves') && A.socioPuede('moderador', 'ligas') && A.socioPuede('moderador', 'final')
    && !A.socioPuede('moderador', 'ajustes') && !A.socioPuede('moderador', 'pagina')
    && A.socioPuede('asistente', 'sugerir') && !A.socioPuede('asistente', 'llaves') && !A.socioPuede('asistente', 'final')
    && !A.socioPuede('', 'ver') && !A.socioPuede('otro', 'ver') && A.SOCIO_ROLES.join() === 'admin,moderador,asistente',
  'los roles del equipo de un socio: el dueño todo, el admin todo menos el equipo, el moderador llaves, ligas y quién ganó, el asistente sólo sugiere');
  // 🛠️ «la Liga» (20/11/2026, Mods): Admin y Moderador de la página corrigen llaves y ligas de cualquier servidor, y nada más
  ok(A.socioPuede('liga', 'llaves') && A.socioPuede('liga', 'ligas') && A.socioPuede('liga', 'final') && A.socioPuede('liga', 'sugerir')
    && A.socioPuede('liga', 'muro') && !A.socioPuede('liga', 'ajustes') && !A.socioPuede('liga', 'equipo') && !A.socioPuede('liga', 'pagina')
    && !A.socioPuede('liga', 'eventos')
    && !A.SOCIO_ROLES.includes('liga'),
  'los lápices de Mods para Admin y Moderador de la página: llaves, ligas y ocultar publicaciones de cualquier servidor, sin el panel ni el equipo de nadie');
  const cl = A.validarCambioLiga;
  ok(cl({ tipo: 'ganador', bat: '155', gana: 'ANA', como: 'replica' }).dato.como === 'replica'
    && cl({ tipo: 'ganador', bat: '155', gana: 'ANA', como: 'df' }).error && cl({ tipo: 'no_cuenta', bat: '15 5' }).error
    && cl({ tipo: 'cargar', a: 'ANA', b: 'BETO', gana: 'BETO', dia: '2026-11-16' }).dato.como === 'directa'
    && cl({ tipo: 'cargar', a: 'ANA', b: 'BETO', gana: 'CARLA', dia: '2026-11-16' }).error
    && cl({ tipo: 'cargar', a: 'ANA', b: 'ana', gana: 'ANA', dia: '2026-11-16' }).error
    && cl({ tipo: 'cargar', a: 'ANA', b: 'BETO', gana: 'ANA', dia: '16/11' }).error
    && cl({ tipo: 'df', nombre: 'ANA', pts: 3, dia: '2026-11-16' }).dato.pts === 3 && cl({ tipo: 'df', nombre: 'ANA', pts: 2, dia: '2026-11-16' }).error
    && cl({ tipo: 'nombre', nombre: 'ZIARKI', es: 'IVAN' }).dato.es === 'IVAN' && cl({ tipo: 'nombre', nombre: 'IVAN', es: 'ivan' }).error
    && cl({ tipo: 'campeon', c: 'TROT' }).dato.c === 'TROT' && cl({ tipo: 'campeon', c: '<@1>' }).error && cl({ tipo: 'tabla' }).error
    && cl({ tipo: 'nombre', nombre: '@everyone', es: 'ANA' }).error,
  'un cambio de liga del staff: ganador (directa o réplica), no cuenta, cargar (con los dos, quién de ellos ganó y el día), DF (3 o 1), un nombre y el campeón; la tabla no, y nada de menciones');
  // 🎮 el invitado y el porqué de «no cuenta» (18/11/2026, FMH España: OG de invitado sin el 🎮 y dos exhibiciones)
  ok(cl({ tipo: 'invitado', quien: 'OG' }).dato.quien === 'OG' && !('bat' in cl({ tipo: 'invitado', quien: 'OG' }).dato)
    && cl({ tipo: 'invitado', bat: '1548373684987625524', a: 'CARLOSMO', b: 'OG', quien: 'og' }).dato.bat === '1548373684987625524'
    && cl({ tipo: 'invitado', bat: '155', a: 'CARLOSMO', b: 'OG', quien: 'TROT' }).error && cl({ tipo: 'invitado' }).error
    && cl({ tipo: 'invitado', quien: '<@1>' }).error
    && cl({ tipo: 'no_cuenta', bat: '155', por: 'exhibicion' }).dato.por === 'exhibicion'
    && !('por' in cl({ tipo: 'no_cuenta', bat: '155' }).dato) && cl({ tipo: 'no_cuenta', bat: '155', por: 'porque si' }).error
    && A.POR_NO_CUENTA.length === 5,
  'el invitado (en una batalla, que sea uno de los dos, o en todas las suyas) y el motivo de «no cuenta», de una lista');
  ok(cl({ tipo: 'lado', bat: '155', a: 'KUSOH', b: 'SNX', de: 'SNX', es: 'ISMEL' }).dato.es === 'ISMEL'
    && cl({ tipo: 'lado', bat: '155', a: 'KUSOH', b: 'SNX', de: 'TROT', es: 'ISMEL' }).error
    && cl({ tipo: 'lado', bat: '155', de: 'SNX', es: 'snx' }).error && cl({ tipo: 'lado', de: 'SNX', es: 'ISMEL' }).error
    && cl({ tipo: 'puntos', nombre: 'UNDER', pts: 1, dia: '2026-10-10', por: 'falta' }).dato.pts === 1
    && cl({ tipo: 'puntos', nombre: 'ANDY MC', pts: -3, dia: '2026-11-10', por: 'penalizacion' }).dato.pts === -3
    && cl({ tipo: 'puntos', nombre: 'UNDER', pts: 0, dia: '2026-10-10', por: 'bono' }).error
    && cl({ tipo: 'puntos', nombre: 'UNDER', pts: 12, dia: '2026-10-10', por: 'bono' }).error
    && cl({ tipo: 'puntos', nombre: 'UNDER', pts: 1, dia: '2026-10-10', por: 'regalo' }).error
    && cl({ tipo: 'puntos', nombre: 'UNDER', pts: 1, dia: '10/10', por: 'bono' }).error,
  'un nombre en UNA batalla (uno de los dos) y los puntos sueltos (de −9 a 9, no 0, con motivo y día)');
  // 🏟️ y un reporte de liga corregido con cualquiera de esos cambios
  const VR = A.validarDecisionReporte;
  const rc = VR({ id: 9, accion: 'cambio', liga: 'fmh-espana', sv: 'urbf', cambio: { tipo: 'invitado', quien: 'OG' } });
  ok(rc.fix && rc.fix.tipo === 'liga_cambio' && rc.fix.sv === 'URBF' && rc.fix.cambio.tipo === 'invitado' && rc.causa === ''
    && VR({ id: 9, accion: 'cambio', liga: 'fmh-espana', cambio: { tipo: 'invitado', quien: 'OG' } }).error
    && VR({ id: 9, accion: 'cambio', liga: 'fmh-espana', sv: 'URBF', cambio: { tipo: 'tabla' } }).error
    && VR({ id: 9, accion: 'cambio', liga: 'FMH ESPAÑA', sv: 'URBF', cambio: { tipo: 'invitado', quien: 'OG' } }).error
    && VR({ id: 9, accion: 'cambio', liga: 'fmh-espana', sv: 'URBF', causa: 'organizador', cambio: { tipo: 'no_cuenta', bat: '1', por: 'exhibicion' } }).causa === 'organizador'
    && VR({ id: 9, accion: 'nombre', liga: 'fmh-espana', nombre: 'OG', es: 'TheOg' }).fix.es === 'TheOg',
  'un reporte de liga se corrige con un cambio de liga (con su servidor), y el «es otro de la Lista» de siempre sigue');
  // 📣 y desde la página de la liga se puede decir qué pasó: un nombre, alguien que no es de la liga, una batalla u otra cosa
  const vr = (que, texto, batalla) => A.validarReporte({ llave: 'liga:fmh-espana', que, texto, batalla }, '425356695309516810', Date.now());
  ok(!vr('gente', 'no esta en la liga', 'OG').error && !vr('ganador', 'ORTIZ vs ERIAN era exhibición', '').error
    && !vr('nombre', 'es Trot', 'TROT').error && !vr('otro', 'la tabla dice 9', '').error
    && vr('perfil', 'x', '').error === 'que' && vr('otro', '', '').error === 'texto',
  'el reporte de una liga: un nombre, alguien que sobra o falta, una batalla u otra cosa (con texto); un perfil, no');
}

{
  // 🖼️ el vigía y los afiches (09/11/2026): imagen y poco texto, la misma regla que `anuncios.pide_ocr()`
  const img = [{ content_type: 'image/png', width: 800 }];
  ok(A.esAfiche({ content: '@everyone', attachments: img }) && A.esAfiche({ content: '<@&123> hoy', attachments: img })
    && !A.esAfiche({ content: 'x', attachments: [] }) && !A.esAfiche({ content: 'x'.repeat(200), attachments: img })
    && !A.esAfiche({ content: '', attachments: [{ content_type: 'video/mp4', width: 800 }] }) && A.AFICHE_TEXTO_MAX === 160,
  'un afiche es una imagen con poco texto (sin contar las menciones); un video o un texto largo, no');
  // 🔴 LOS QUE MANDAN 95 (FFA, novedades, 15/10/2026, msg 1560102246736470056): la captura que subió Dlx no es un
  // afiche, ni lo que sube el bot; la de un organizador, sí (auditoría de los lectores, 19/11/2026)
  ok(!A.esAfiche({ content: '@everyone', attachments: img, author: { id: A.DUENO } })
    && !A.esAfiche({ content: '', attachments: img, author: { id: A.APP_ID } })
    && A.esAfiche({ content: '@everyone', attachments: img, author: { id: '1100000000000000001' } }),
  'la imagen que sube la Liga (Dlx o su bot) no es un afiche; la de un organizador, sí');
}

{
  // ⚡ lo que se arma leyendo una tabla entera, una vez (09/11/2026: el objeto se pasó de las 5 millones de filas)
  ok(A.tablaQueEscribe('INSERT OR REPLACE INTO jugo_temp (a) VALUES (1)') === 'jugo_temp'
    && A.tablaQueEscribe('  UPDATE OR IGNORE idk SET id = ? WHERE id = ?') === 'idk'
    && A.tablaQueEscribe('DELETE FROM carta_principal WHERE quien = ?') === 'carta_principal'
    && A.tablaQueEscribe('INSERT INTO redibujo (k) VALUES (?) ON CONFLICT(k) DO UPDATE SET n = 1') === 'redibujo'
    && A.tablaQueEscribe('SELECT quien FROM marcos') === '' && A.tablaQueEscribe('CREATE TABLE IF NOT EXISTS marcos (x)') === '',
  'qué tabla escribe una consulta: INSERT [OR …] INTO, UPDATE [OR …], DELETE FROM; un SELECT o un CREATE, ninguna');
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x' });
    await new Promise((r) => setTimeout(r, 5));
    o.sql.exec("INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES ('1', 't1', 'ana', 1)");
    o.sql.exec("INSERT INTO carta_principal (quien, carta, t) VALUES ('1', 'pais', 1)");
    const a = o.cartasPrincipales();
    let lecturas = 0;
    const exec0 = sql.exec;
    sql.exec = (q, ...ps) => { if (/^\s*SELECT[\s\S]*carta_principal/i.test(q)) lecturas++; return exec0.call(sql, q, ...ps); };
    const b = o.cartasPrincipales();
    o.sql.exec("INSERT INTO carta_principal (quien, carta, t) VALUES ('1', 'servidor', 2) "
      + 'ON CONFLICT(quien) DO UPDATE SET carta = excluded.carta, t = excluded.t');
    const c = o.cartasPrincipales();
    sql.exec = exec0;
    ok(a.ana === 'pais' && b === a && lecturas === 1 && c.ana === 'servidor',
      'la carta principal de todos se arma una vez: la segunda no lee, y escribir la tabla la tira y la vuelve a armar',
      JSON.stringify({ a, c, lecturas }));
  }
}

{
  // ⚡ /card lee las filas de UNA persona (09/11/2026): tiene que dar EXACTAMENTE lo que los mapas de todos le daban a esa
  // clave. Con datos armados para que se noten las diferencias: cuentas que cambian de clave entre temporadas, dos cuentas
  // con la misma clave, la clave que sale de `idk`, el dueño (con y sin marcos propios), «ninguno», un marco elegido que
  // ya no tiene, una foto con marco de otra firma y redibujos sin hacer
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x' });
    await new Promise((r) => setTimeout(r, 5));
    // con un Pase cargado: así el dueño tiene sus tres marcos de la temporada (`marcosDueno()`)
    o.guardar('pase_v', 'x');
    o.guardar('pase', { cfg: { temp: 't1', umbrales: [0], niveles: 30 } });
    let semilla = 7;
    // (Park-Miller: 16807 por menos de 2^31 entra entero en un double; con el 1103515245 de C los bits de abajo se perdían)
    const azar = (n) => { semilla = (semilla * 16807) % 2147483647; return Math.floor((semilla / 2147483647) * n); };
    const ids = Array.from({ length: 70 }, (_, i) => String(100000 + i));
    const claves = ['ana', 'beto', 'caro', 'dani', 'eli', 'fer', 'gus', 'hugo', 'ines', 'juan', 'kai', 'luz', A.DUENO_K];
    const cartas = ['temporada', 'competitiva', 'pais', 'servidor'];
    const marcos = ['t1:premium', 't1:plata', 't1:oro', 'prueba:oro', 'prueba:plata'];
    // los casos que deciden, armados a mano (con azar casi nunca caen justo en el lugar que decide):
    // · 'zeta': X jugó la prueba como zeta y la T1 como omega (ya no es zeta), con su carta principal DESPUÉS de la de Y
    // · 'nn': P y Q comparten clave; Q, el último por su primer marco, eligió «ninguno»: queda el de P
    // · 'dd': el dueño sin marcos propios (los de la temporada, por ser el dueño) va último y decide
    const fijo = (q, ...a) => o.sql.exec(q, ...a);
    fijo("INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES ('900001', 't1', 'zeta', 1)");
    fijo("INSERT INTO carta_principal (quien, carta, t) VALUES ('900001', 'servidor', 1)");
    fijo("INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES ('900002', 'prueba', 'zeta', 1)");
    fijo("INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES ('900002', 't1', 'omega', 1)");
    fijo("INSERT INTO carta_principal (quien, carta, t) VALUES ('900002', 'pais', 2)");
    fijo("INSERT INTO idk (id, k, t) VALUES ('900003', 'nn', 1)");
    fijo("INSERT INTO marcos (quien, marco, t) VALUES ('900003', 't1:plata', 10)");
    fijo("INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES ('900004', 't1', 'nn', 1)");
    fijo("INSERT INTO marcos (quien, marco, t) VALUES ('900004', 't1:oro', 20)");
    fijo("INSERT INTO marco_elige (quien, marco, estilo, t) VALUES ('900004', 'ninguno', 'camiseta', 1)");
    fijo("INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES ('900005', 't1', 'dd', 1)");
    fijo("INSERT INTO marcos (quien, marco, t) VALUES ('900005', 't1:premium', 30)");
    fijo("INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, 't1', 'dd', 1)", A.DUENO);
    fijo("INSERT INTO marco_elige (quien, marco, estilo, t) VALUES (?, '', 'liso', 1)", A.DUENO);
    let t = 1000;
    for (const q of ids) {
      // la clave de la temporada más nueva manda; a veces sólo `idk`, a veces nada
      const r = azar(10);
      if (r < 6) o.sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, 1)', q, 'prueba', claves[azar(claves.length)]);
      if (r < 4) o.sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, 1)', q, 't1', claves[azar(claves.length)]);
      if (r >= 6 && r < 9) o.sql.exec('INSERT INTO idk (id, k, t) VALUES (?, ?, ?)', q, claves[azar(claves.length)], t++);
      if (azar(3) === 0) o.sql.exec('INSERT INTO carta_principal (quien, carta, t) VALUES (?, ?, ?)', q, cartas[azar(4)], t++);
      for (const m of marcos) if (azar(4) === 0) o.sql.exec('INSERT INTO marcos (quien, marco, t) VALUES (?, ?, ?)', q, m, t++);
      const e = azar(5);
      if (e === 0) o.sql.exec('INSERT INTO marco_elige (quien, marco, estilo, t) VALUES (?, ?, ?, ?)', q, 'ninguno', 'camiseta', t++);
      if (e === 1) o.sql.exec('INSERT INTO marco_elige (quien, marco, estilo, t) VALUES (?, ?, ?, ?)', q, marcos[azar(5)], 'liso', t++);
    }
    for (const k of claves) {
      if (azar(2)) o.sql.exec('INSERT INTO redibujo (k, n, pedido, hecho) VALUES (?, ?, ?, ?)', k, k, t++, azar(2) ? t++ : 0);
      if (azar(3)) {
        const m = marcos[azar(5)];
        const firma = azar(2) ? m + '|' + ['camiseta', 'liso'][azar(2)] : 'otra|cosa';
        o.sql.exec('INSERT INTO marco_img (k, firma, cartas, t) VALUES (?, ?, ?, ?)', k, firma, JSON.stringify([cartas[azar(4)]]), t++);
      }
    }
    // a la firma de algunos se le pone la de su marco de verdad, así también hay fotos con marco que SÍ valen
    const pub = o.marcosPublicos();
    for (const k of claves.slice(0, 6)) {
      if (pub[k]) o.sql.exec('INSERT INTO marco_img (k, firma, cartas, t) VALUES (?, ?, ?, ?) ON CONFLICT(k) DO UPDATE SET '
        + 'firma = excluded.firma', k, pub[k][0] + '|' + pub[k][1], '["temporada"]', t++);
    }
    const cp = o.cartasPrincipales(), vr = o.versionesRedibujo(), mp = o.marcosPublicos(), mi = o.marcosEnImagen();
    const distintas = [];
    let conDato = 0;
    const esperado = { zeta: 'servidor', nn: 't1:plata', dd: 't1:oro' };
    const fijosBien = o.cartaPrincipalDe('zeta') === 'servidor' && JSON.stringify(o.marcoPublicoDe('nn')) === '["t1:plata","camiseta"]'
      && JSON.stringify(o.marcoPublicoDe('dd')) === '["t1:oro","liso"]' && cp.zeta === esperado.zeta && mp.nn[0] === esperado.nn && mp.dd[0] === esperado.dd;
    for (const k of claves.concat(['nadie', 'zeta', 'omega', 'nn', 'dd'])) {
      const q = o.quienesDeClave(k);
      const a = [cp[k], vr[k], mp[k] ? mp[k].slice(0, 2) : undefined, mi[k]];
      const b = [o.cartaPrincipalDe(k, q), o.versionRedibujoDe(k), o.marcoPublicoDe(k, q), o.marcoEnImagenDe(k, q)];
      if (JSON.stringify(a) !== JSON.stringify(b)) distintas.push({ k, mapas: a, una: b });
      if (a.some((x) => x !== undefined)) conDato++;
    }
    const conFoto = claves.filter((k) => mi[k]).length;
    ok(!distintas.length && fijosBien && conDato >= 8 && conFoto >= 1,
      `/card de una persona da lo mismo que los mapas de todos (carta principal, redibujo, marco y foto con marco; ${conDato} claves con algo, ${conFoto} con foto)`,
      JSON.stringify(distintas.slice(0, 3)));
    // y lo que /card le pone a la persona, igual que antes
    o.sql.exec("INSERT INTO persona (k, v, t) VALUES ('p:ana', '{\"n\":\"Ana\"}', 1)");
    const antes = (() => {
      const k = 'ana';
      const x = Object.assign({ n: 'Ana' }, cp[k] ? { cp: cp[k] } : {}, vr[k] ? { vr: vr[k] } : {}, mi[k] ? { mi: mi[k] } : {});
      return JSON.stringify(x);
    })();
    ok(o.persona('p:ana') === antes || (antes === '{"n":"Ana"}' && o.persona('p:ana') === '{"n":"Ana"}'),
      'persona() arma lo mismo que con los mapas', o.persona('p:ana') + ' vs ' + antes);
    // 🗂️ y la copia guardada de /pases se tira cuando alguien elige algo que ella muestra (09/11/2026): con la copia en
    // `estado` sobrevive a la siesta del objeto, y sin esto «la carta se revertía» (26/10) por cinco minutos
    let armadas = 0;
    o.delMinuto('/pases', 300, () => ({ n: ++armadas }));
    o.rutaMem = {};
    const pz1 = o.delMinuto('/pases', 300, () => ({ n: ++armadas }));
    o.sql.exec("INSERT INTO marco_elige (quien, marco, estilo, t) VALUES ('555555', 't1:oro', 'liso', 1)");
    const pz2 = o.delMinuto('/pases', 300, () => ({ n: ++armadas }));
    o.rutaMem = {};
    const pz3 = o.delMinuto('/pases', 300, () => ({ n: ++armadas }));
    o.sql.exec("INSERT INTO pase_hecho (quien, temp, sem, tarea, t) VALUES ('555555', 't1', 's1', 'x', 1)");
    const pz4 = o.delMinuto('/pases', 300, () => ({ n: ++armadas }));
    ok(pz1.n === 1 && pz2.n === 2 && pz3.n === 2 && pz4.n === 2 && armadas === 2,
      'la copia de /pases se tira al elegir un marco (y vuelve a guardarse), y no por lo que cambia solo, como una Tarea',
      JSON.stringify({ pz1, pz2, pz3, pz4, armadas }));
    // 📏 y lo medido se guarda solo cuando el objeto queda quieto (`medPronto()`), con cuántas veces se despertó y cuántos
    // pedidos atendió: antes lo guardaba el vigía cada 10 minutos, y el objeto se dormía antes (09/11/2026)
    // (el reloj de esa espera va 100 veces más rápido: son 8 segundos)
    const relojDeVerdad = globalThis.setTimeout;
    globalThis.setTimeout = (f, ms, ...r) => relojDeVerdad(f, ms === A.MED_QUIETO ? ms / 100 : ms, ...r);
    if (o.medTimer) { clearTimeout(o.medTimer); o.medTimer = null; }
    o.medir('filas', 'SELECT de la siesta', 5);
    await o.fetch(new Request('https://avisos/ajustes'));
    await o.fetch(new Request('https://avisos/ajustes'));
    // 💤 y los toques y los errores de la página, en el mismo timer (10/11/2026): esperaban al vigía y se perdían en la siesta
    const posta = (ruta, d) => o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d),
      headers: { 'content-type': 'application/json' } }));
    await posta('clics', { c: { 'inicio:la siesta': 2 } });
    await posta('error-pagina', { d: 'global', m: 'se rompio la siesta' });
    const filasClic = () => o.sql.exec("SELECT n FROM clics WHERE k = 'inicio:la siesta'").toArray();
    const filasErr = () => o.sql.exec("SELECT n FROM errores_pag WHERE msg = 'se rompio la siesta'").toArray();
    const enSeguida = ((o.leer('medidas_hoy') || {}).filas || {})['SELECT de la siesta'];
    const clicEnSeguida = filasClic().length + filasErr().length;
    await new Promise((r) => setTimeout(r, 400));
    globalThis.setTimeout = relojDeVerdad;
    ok(A.MED_QUIETO >= 5000 && A.MED_QUIETO < 10000, 'se guarda antes de que el objeto se duerma (~10 s), y no en cada visita', A.MED_QUIETO);
    const mh = o.leer('medidas_hoy') || {};
    ok(!enSeguida && (mh.filas || {})['SELECT de la siesta'] === 5 && mh.despertares === 1 && mh.pedidos === 4,
      'lo medido se guarda al quedar quieto el objeto (una vez por tanda), con los despertares y los pedidos', JSON.stringify({ enSeguida, d: mh.despertares, p: mh.pedidos }));
    ok(clicEnSeguida === 0 && (filasClic()[0] || {}).n === 2 && (filasErr()[0] || {}).n === 1,
      'los toques y los errores van a la base al quedar quieto, sin esperar al vigía', JSON.stringify({ clicEnSeguida, c: filasClic(), e: filasErr() }));
    // ⚡ y el tope de etiquetas distintas sigue: lo que ya está se suma aunque el día esté lleno, lo nuevo no entra
    {
      const dia = A.diaET ? A.diaET() : null;
      if (dia) {
        for (let i = 0; i < A.CLICS_MAX_K; i += 1) o.sql.exec('INSERT OR IGNORE INTO clics (dia, k, n) VALUES (?, ?, 1)', dia, 'relleno:' + i);
        // ⚡ y el conteo del día, como lo deja `clicsVolcar()` al llenarse (desde el 25/11/2026 vive en `estado`)
        o.guardar('clicsk:' + dia, A.CLICS_MAX_K + 1);
        o.clics({ c: { 'inicio:la siesta': 3, 'inicio:no entra': 1 } });
        o.clicsVolcar();
        ok((filasClic()[0] || {}).n === 5 && !o.sql.exec("SELECT n FROM clics WHERE k = 'inicio:no entra'").toArray().length,
          'con el día lleno se sigue sumando lo que ya estaba y lo nuevo no entra (el conteo del día, en una fila de estado)',
          JSON.stringify(filasClic()));
      }
    }
  }
}

// 💬 LOS COMENTARIOS DE PUBLICACIONES (12/11/2026): el texto, quién puede y a qué publicación
{
  console.log('\n💬 los comentarios');
  ok(A.limpiarComentario('  hola\n\n crack ').tx === 'hola crack', 'una sola línea y sin espacios de más');
  ok(A.limpiarComentario('mira https://x.com').error === 'link' && A.limpiarComentario('entra a discord.gg/abc').error === 'link',
    'sin links');
  ok(A.limpiarComentario('@everyone vengan').error === 'mencion', 'sin @everyone');
  ok(A.limpiarComentario('x'.repeat(201)).error === 'largo' && A.limpiarComentario('   ').error === 'vacio', 'ni largo ni vacío');
  const muro = [{ id: 'abcdefabcdef', tipo: 'campeon', quien: ['Tam'], ks: ['tam'] }];
  const viejo = '100000000000000000';                  // una cuenta de 2015: pasa la edad
  ok(A.validarComentario(muro, { id: 'abcdefabcdef', tx: 'grande' }, viejo, '', Date.now()).error === 'sin_verificar',
    'sin perfil verificado no se comenta');
  ok(A.validarComentario(muro, { id: '000000000000', tx: 'grande' }, viejo, 'six', Date.now()).error === 'no_existe',
    'sólo a una publicación del muro');
  const v = A.validarComentario(muro, { id: 'abcdefabcdef', tx: 'grande', resp: 's1' }, viejo, 'six', Date.now());
  ok(!v.error && v.tx === 'grande' && v.resp === 's1' && v.pub.ks[0] === 'tam', 'el que vale, con a quién contesta', JSON.stringify(v));
  ok(A.validarComentario(muro, { id: 'abcdefabcdef', tx: 'x', resp: 'zz' }, viejo, 'six', Date.now()).error === 'resp',
    'una respuesta a algo que no es un comentario no entra');
  const av = A.avisoComentario(3, 'Six', 'grande');
  ok(/3 comentarios/.test(av.titulo) && av.cuerpo === 'Six: «grande»', 'la campana del dueño dice cuántos y el último');
}

// 🐉 LOS DRAGÓN DROPS (12/11/2026): la rareza, la garantía, el premio, la barra del día y abrir, sobre el objeto de verdad
{
  console.log('\n🐉 los Dragón Drops');
  ok(A.rarezaDrop(0) === 0 && A.rarezaDrop(0.5299) === 0 && A.rarezaDrop(0.53) === 1 && A.rarezaDrop(0.9919) === 3
    && A.rarezaDrop(0.992) === 4 && A.rarezaDrop(0.9999) === 4,
    'las rarezas salen de su peso (53 % Maqueta … 0,8 % Micrófono de Oro)');
  ok(A.rarezaDrop(0, 2) === 2 && A.rarezaDrop(0, 0, A.DROP_GARANTIA - 1) === 4 && A.rarezaDrop(0, 0, A.DROP_GARANTIA - 2) === 0,
    'una caja manda la rareza mínima, y el drop ' + A.DROP_GARANTIA + ' sin legendario es legendario');
  const pr0 = A.premioDrop(0, 0.5, []), pr4 = A.premioDrop(4, 0.1, []), pr4b = A.premioDrop(4, 0.1, ['Corona de Escamas']);
  ok(pr0.puntos >= 100 && pr0.puntos <= 300 && pr0.puntos % 50 === 0 && pr4.puntos === 10000 && pr4.titulo === 'Corona de Escamas'
    && pr4b.titulo === '', 'el premio crece con la rareza y un título que ya tienes no se repite', JSON.stringify([pr0, pr4, pr4b]));
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (!DatabaseSync) {
    console.log('  ⓘ sin node:sqlite: los drops no se prueban sobre el objeto');
  } else {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    const Q = '300000000000000001';
    o.pasoDia(Q, 'cm'); o.pasoDia(Q, 'cm'); o.pasoDia(Q, 'fel'); o.pasoDia(Q, 'voto');
    let d = o.dropsDe(Q);
    ok(d.dia.pasos === 3 && d.cerrados.length === 2, 'la barra del día: cada cosa una vez, y drop en el paso 1 y el 3',
      JSON.stringify(d.dia) + ' ' + d.cerrados.length);
    o.pasoDia(Q, 'nada');
    ok(o.dropsDe(Q).dia.pasos === 3, 'lo que no es un paso no suma');
    ok(!o.dropDar(Q, 'dia:' + A.diaET() + ':1'), 'el mismo drop no se da dos veces');
    const id = d.cerrados[0].id;
    const a1 = o.dropAbrir(Q, id), a2 = o.dropAbrir(Q, id);
    ok(a1.ok && a1.rareza >= 0 && a1.rareza <= 4 && a2.ya && a2.rareza === a1.rareza && a2.puntos === a1.puntos,
      'abrirlo da una rareza y un premio, y abrirlo de nuevo devuelve lo mismo', JSON.stringify([a1, a2]));
    ok(o.dropAbrir('300000000000000002', d.cerrados[1].id).error === 'no_existe', 'nadie abre un drop ajeno');
    const pago = o.sql.exec("SELECT monto FROM tienda WHERE id = ?", 'drop:' + id).toArray()[0];
    ok(!a1.puntos || (pago && pago.monto === a1.puntos), 'los Puntos van a la billetera, una vez');
    // la garantía: los abiertos sin legendario, y el de la garantía lo es. Se leen de la tabla y no de `dropsDe()`, que
    // devuelve 60 cerrados y la garantía pide más
    for (let i = 0; i < A.DROP_GARANTIA + 2; i++) o.dropDar(Q, 'prueba:' + i);
    o.sql.exec("UPDATE drops SET rareza = 0 WHERE quien = ? AND abierto = 1", Q);
    let leg = -1;
    for (const c of o.sql.exec('SELECT id FROM drops WHERE quien = ? AND abierto = 0 ORDER BY id', Q).toArray()) {
      const r = o.dropAbrir(Q, c.id);
      if (r.rareza === 4) { leg = o.sql.exec('SELECT COUNT(*) AS n FROM drops WHERE quien = ? AND abierto = 1', Q).toArray()[0].n; break; }
      o.sql.exec('UPDATE drops SET rareza = 0 WHERE id = ?', c.id);
    }
    ok(leg > 0 && leg <= A.DROP_GARANTIA, 'en ' + A.DROP_GARANTIA + ' drops sale un legendario sí o sí', leg);
    // 🧢 el tope suave: la semana de Q ya lleva más de 10.000 (los ~120 de arriba), así que uno nuevo paga la mitad.
    // Otra persona, con la semana justo en 10.000, cobra la mitad de cualquier premio (con 9.900, uno de 100 no se tocaría)
    ok(A.conTope(500, 0) === 500 && A.conTope(500, 9800) === 350 && A.conTope(10000, 10000) === 5000
      && A.conTope(10000, 9000) === 5500 && A.conTope(0, 20000) === 0 && A.conTope(250, 12000) === 100,
      'el tope suave: completo hasta 10.000 por semana y la mitad de lo que pasa, en múltiplos de 50');
    const T = '300000000000000003';
    o.sql.exec("INSERT INTO tienda (id, ref, quien, monto, t) VALUES ('drop:x1', 0, ?, 10000, ?)", T, Date.now());
    o.sql.exec("INSERT INTO tienda (id, ref, quien, monto, t) VALUES ('pase:x1', 0, ?, 50000, ?)", T, Date.now());
    o.sql.exec("INSERT INTO tienda (id, ref, quien, monto, t) VALUES ('drop:x2', 0, ?, 50000, ?)", T, Date.now() - 8 * 86400000);
    ok(o.dropSemana(T) === 10000 && o.dropsDe(T).semana.cobrado === 10000 && o.dropsDe(T).semana.de === A.DROP_TOPE,
      'la semana cuenta sólo los drops de esta semana (ni el Pase ni la semana pasada)', o.dropSemana(T));
    let conPuntos = null;
    for (let i = 0; i < 40 && !conPuntos; i++) {
      o.dropDar(T, 'tope:' + i);
      const c = o.sql.exec('SELECT id FROM drops WHERE quien = ? AND abierto = 0 ORDER BY id', T).toArray()[0];
      const r = o.dropAbrir(T, c.id);
      if (r.puntos > 0) conPuntos = r;
    }
    ok(conPuntos && conPuntos.sin_tope > conPuntos.puntos && conPuntos.puntos === A.conTope(conPuntos.sin_tope, 10000)
      && conPuntos.semana.cobrado === 10000 + conPuntos.puntos,
      'abrir un drop con la semana casi llena paga con el tope, y dice lo que habría pagado', JSON.stringify(conPuntos));
    const otra = o.dropAbrir(T, conPuntos.id);
    ok(otra.ya && otra.puntos === conPuntos.puntos && otra.sin_tope === conPuntos.sin_tope, 'abrirlo de nuevo devuelve lo mismo, con el tope');
    const pagoT = o.sql.exec('SELECT monto FROM tienda WHERE id = ?', 'drop:' + conPuntos.id).toArray()[0];
    ok(pagoT && pagoT.monto === conPuntos.puntos, 'a la billetera va lo pagado con el tope, no lo de antes');

    // 🏷️ LO QUE SALE DE UN DROP ESTÁ EN TU INVENTARIO, Y SI YA LO TENÍAS SE DICE (27/11/2026). Drako: «abrí drops, me
    // salieron TAGs… y en Inventario no aparece ninguno»; Dlx: «a mí siempre me salen monedas»
    ok(A.repeDrop(4, 0.9, ['Corona de Escamas']) === 'Corona de Escamas' && A.repeDrop(4, 0.9, []) === ''
      && A.repeDrop(2, 0.1, ['Lengua de Fuego', 'Garra Dorada']) === 'Lengua de Fuego' && A.repeDrop(2, 0.7, ['Lengua de Fuego', 'Garra Dorada']) === ''
      && A.repeDrop(2, 0.1, ['Lengua de Fuego']) === '' && A.repeDrop(0, 0.1, ['Lengua de Fuego', 'Garra Dorada']) === ''
      && A.repeDrop(3, 0.2, ['Aliento de Dragón']) === 'Aliento de Dragón' && A.repeDrop(3, 0.6, ['Aliento de Dragón']) === '',
      'repeDrop: el título que te habría tocado sólo si ya tienes todos los de esa rareza y el azar caía en el título');
    {
      const TT = '300000000000000077';
      o.dropDar(TT, 'tit:1', 4);
      const c1 = o.sql.exec('SELECT id FROM drops WHERE quien = ? AND abierto = 0', TT).toArray()[0];
      const r1 = o.dropAbrir(TT, c1.id);
      const tm = o.tagsMios(TT);
      ok(r1.titulo === 'Corona de Escamas' && tm.titulos.includes('Corona de Escamas') && tm.titulo_carta['Corona de Escamas'] === 'competitivo'
        && tm.titulo_de['Corona de Escamas'] === 'drop',
        'el título de un drop sale al toque en tus TAGs del Inventario (también sin el Pase guardado), con su carta', JSON.stringify([r1.titulo, tm.titulos]));
      o.dropDar(TT, 'tit:2', 4);
      const c2 = o.sql.exec('SELECT id FROM drops WHERE quien = ? AND abierto = 0', TT).toArray()[0];
      const r2 = o.dropAbrir(TT, c2.id), r2b = o.dropAbrir(TT, c2.id);
      ok(r2.titulo === '' && r2.repe === 'Corona de Escamas' && r2.puntos > 0 && r2b.ya && r2b.repe === 'Corona de Escamas',
        'un Micrófono de Oro con su título ya tuyo paga Puntos y DICE cuál era (también al volver a pedirlo)', JSON.stringify(r2));
      const dd = o.dropsDe(TT);
      ok(dd.titulos && dd.titulos[4][0] === 'Corona de Escamas' && dd.tus_titulos.includes('Corona de Escamas'),
        '/drops trae los títulos de cada rareza y cuáles ya tienes (el drop de prueba de Mods los usa)');
    }

    // 🥚🎁 LA TANDA 1 DEL REWORK (17/11/2026): el Nido, los cofres y lo que se gana compitiendo
    ok(A.tipoDrop('star:x') === 'star' && A.tipoDrop('nido:x') === 'nido' && A.tipoDrop('cofre5:3:x') === 'cofre' && A.tipoDrop('cofre:x:1') === 'drop'
      && A.tipoDrop('dia:x') === 'drop' && A.cofreDe('cofre5:4:x') === 4 && A.cofreDe('nido:x') === -1,
      'el tipo sale del origen (el cofre de las encuestas de antes sigue siendo un drop)');
    ok(A.esMerito('nido:merito:camp:1') && A.esMerito('de:9:1:merito') && !A.esMerito('dia:2026-11-17:1') && !A.esMerito('meritorio'),
      'lo que se gana compitiendo se reconoce por el origen');
    ok(A.rarezaNido(0) === 1 && A.rarezaNido(0.9999) === 5 && A.rarezaNido(0, 3) === 3 && A.parteNido(0) === 1 && A.parteNido(0.71) === 2
      && A.parteNido(0.95) === 4 && A.parteNido(0.995) === 8, 'el Nido: desde Mixtape, llega al Diamante, y se parte 70/20/8/2');
    ok(JSON.stringify(A.subeCofre(0, [0, 0, 0])) === '{"cofre":3,"sube":[true,true,true]}' && A.subeCofre(3, [0, 0, 0]).cofre === 3
      && A.subeCofre(4, [0, 0, 0]).cofre === 4 && A.subeCofre(1, [0.5, 0.05, 0.5]).cofre === 2,
      'un toque sube el cofre un escalón con 10 %, y nunca al Tesoro');
    const N = '300000000000000004';
    o.dropDar(N, 'nido:prueba', A.NIDO_MIN);
    const nid = o.sql.exec("SELECT id FROM drops WHERE quien = ? AND origen = 'nido:prueba'", N).toArray()[0].id;
    const n1 = o.dropAbrir(N, nid), n2 = o.dropAbrir(N, nid);
    // con un Nido muy alto (un Micrófono ×2, un Diamante) el total pasa los 10.000 y el tope de la semana lo recorta
    const sumaN = n1.premios.reduce((s, p) => s + p.puntos, 0);
    ok(n1.ok && n1.tipo === 'nido' && n1.rareza >= 1 && n1.rareza <= 5 && [1, 2, 4, 8].includes(n1.n) && n1.premios.length === n1.n
      && (n1.sin_tope ? n1.sin_tope === sumaN && n1.puntos === A.conTope(sumaN, 0) : n1.puntos === sumaN)
      && n2.ya && n2.n === n1.n && n2.puntos === n1.puntos,
      'abrir un Nido: su rareza, en cuántos se partió y un premio por huevo; abrirlo de nuevo devuelve lo mismo', JSON.stringify(n1));
    const sinAntes = o.dropSin(N);
    o.dropDar(N, 'cofre5:0:prueba', 0);
    const cid = o.sql.exec("SELECT id FROM drops WHERE quien = ? AND origen = 'cofre5:0:prueba'", N).toArray()[0].id;
    const c1 = o.dropAbrir(N, cid), c2 = o.dropAbrir(N, cid);
    const C = A.COFRES[c1.cofre];
    ok(c1.ok && c1.tipo === 'cofre' && c1.desde === 0 && c1.cofre >= 0 && c1.cofre <= 3 && c1.sube.length === 3
      && c1.nuevos.length === C.drops.length && c1.nuevos.every((x, i) => x.min === C.drops[i] && x.tipo === 'drop' && !x.abierto)
      && c2.ya && c2.cofre === c1.cofre && c2.nuevos.length === c1.nuevos.length,
      'abrir un cofre: sube o no, y deja creados los drops de adentro con su rareza mínima', JSON.stringify(c1));
    const pc = o.sql.exec('SELECT monto FROM tienda WHERE id = ?', 'cofre5:' + cid).toArray()[0];
    ok((C.puntos ? pc && pc.monto === C.puntos : !pc) && o.dropSin(N) === sinAntes, 'sus Puntos van a la billetera, y un cofre no cuenta para la garantía');
    o.dropDar(N, 'cofre5:4:prueba:merito', 0);
    const tid = o.sql.exec("SELECT id FROM drops WHERE quien = ? AND origen = 'cofre5:4:prueba:merito'", N).toArray()[0].id;
    const t1 = o.dropAbrir(N, tid);
    ok(t1.cofre === 4 && t1.nuevos.length === 4 && t1.nuevos[0].tipo === 'nido' && t1.nuevos[0].min === 3 && t1.nuevos.every((x) => A.esMerito(x.origen)),
      'el Tesoro trae un Nido desde Disco de Oro, y lo de un cofre por ganar sigue siendo por ganar', JSON.stringify(t1.nuevos));
    // 🐉 varios en un pedido, y el cofre con lo suyo ya abierto (30/12/2026, «abrir todos»)
    const V = '300000000000000014';
    o.dropDar(V, 'cofre5:1:varios', 0); o.dropDar(V, 'dia:varios:1', 0); o.dropDar(V, 'nido:varios', A.NIDO_MIN);
    const vids = o.sql.exec('SELECT id FROM drops WHERE quien = ? ORDER BY id', V).toArray().map((x) => x.id);
    const vs = o.dropVarios(V, [...vids, vids[0], 999999999]);
    ok(vs.ok && vs.v.length === 4 && vs.v[0].tipo === 'cofre' && vs.v[0].dentro.length === vs.v[0].nuevos.length && vs.v[0].dentro.every((x, i) => x.ok && x.id === vs.v[0].nuevos[i].id)
      && vs.v[1].tipo === 'drop' && vs.v[2].tipo === 'nido' && vs.v[3].error === 'no_existe'
      && o.sql.exec('SELECT COUNT(*) AS n FROM drops WHERE quien = ? AND abierto = 0', V).toArray()[0].n === 0,
      'varios de una: cada uno con lo suyo en su orden, el cofre abre lo que trae, los repetidos van una vez y el ajeno no se abre', JSON.stringify(vs).slice(0, 400));
    const vPts = o.sql.exec("SELECT COALESCE(SUM(monto), 0) AS n FROM tienda WHERE quien = ?", V).toArray()[0].n;
    const vs2 = o.dropVarios(V, vids);
    ok(vs2.v.every((x) => x.ya) && o.sql.exec("SELECT COALESCE(SUM(monto), 0) AS n FROM tienda WHERE quien = ?", V).toArray()[0].n === vPts, 'pedirlos otra vez no paga dos veces');
    ok(o.dropVarios(V, []).error && o.dropVarios('x', [1]).error, 'sin ids o sin persona no abre nada');
    // lo que se gana compitiendo no pasa por el tope ni cuenta para él: con la semana llena (T, 10.000+), paga entero
    const sem0 = o.dropSemana(T);
    let m1 = null;
    for (let i = 0; i < 40 && !m1; i++) {
      o.dropDar(T, 'merito:prueba:' + i, 0);
      const c = o.sql.exec("SELECT id FROM drops WHERE quien = ? AND abierto = 0 AND origen LIKE 'merito:prueba:%' ORDER BY id", T).toArray()[0];
      const r = o.dropAbrir(T, c.id);
      if (r.puntos > 0) m1 = r;
    }
    const pm = m1 && o.sql.exec('SELECT monto FROM tienda WHERE id = ?', 'dropm:' + m1.id).toArray()[0];
    ok(m1 && !m1.sin_tope && pm && pm.monto === m1.puntos && o.dropSemana(T) === sem0,
      'un drop por ganar paga entero aunque la semana pasó el tope, y no suma a la semana', JSON.stringify(m1));
  }
}

// 🔒🎁⚔️ EL VOTO FIJO, EL COFRE DE LAS ENCUESTAS Y LAS BATALLAS LIBRES (12/11/2026): sobre el objeto de verdad
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    const Q = '300000000000000011', S = '300000000000000012';
    const sem = ['x2-a', 'el-a'];
    const v1 = await (o.votar({ enc: 'x2-a', op: 'FFA', quien: Q, fijo: true, semana: sem, hasta: '2026-11-16' })).json();
    const v2 = await (o.votar({ enc: 'x2-a', op: 'DDF', quien: Q, fijo: true, semana: sem, hasta: '2026-11-16' }));
    const v2j = await v2.json();
    ok(v1.ok && !v1.cofre && v2.status === 409 && v2j.error === 'ya_votaste' && v2j.op === 'FFA',
      'el ×2 se vota una vez: el segundo voto no cambia nada y dice cuál quedó', JSON.stringify([v1, v2j]));
    const v3 = await (o.votar({ enc: 'el-a', op: 'Ana', quien: Q, fijo: true, semana: sem, hasta: '2026-11-16' })).json();
    const cof = o.dropsDe(Q).cerrados.filter((c) => /^cofre:/.test(c.origen));
    ok(v3.ok && v3.cofre === true && cof.length === A.COFRE_ENC && cof.filter((c) => c.min >= A.COFRE_ENC_MIN).length === 1,
      'votar las dos de la semana da el cofre: ' + A.COFRE_ENC + ' drops, uno desde Vinilo', JSON.stringify([v3, cof]));
    o.sql.exec('DELETE FROM votos WHERE quien = ? AND enc = ?', Q, 'el-a');
    const v4 = await (o.votar({ enc: 'el-a', op: 'Ana', quien: Q, fijo: true, semana: sem, hasta: '2026-11-16' })).json();
    ok(!v4.cofre && o.dropsDe(Q).cerrados.filter((c) => /^cofre:/.test(c.origen)).length === A.COFRE_ENC, 'el cofre es uno por semana');
    const m1 = await (o.votar({ enc: 'mes-a', op: 'B', quien: Q, fijo: false })).json();
    const m2 = await (o.votar({ enc: 'mes-a', op: 'C', quien: Q, fijo: false })).json();
    ok(m1.ok && m2.ok && m2.cuenta.C === 1 && !m2.cuenta.B, 'los MES AWARDS se siguen cambiando hasta que cierran', JSON.stringify(m2));
    // 📱 (23/11/2026) Dlx: «hice la encuesta semanal en mi PC y en mi celular me pide hacerla»: `sigo()`, que la página pide al
    // abrirse con tu cuenta, trae lo tuyo (`misCosas()`): tus votos, los de las ligas y lo que felicitaste, y nada de otro
    const ahM = Date.now();
    o.sql.exec('INSERT INTO aplausos (id, quien, t, e) VALUES (?, ?, ?, ?)', 'aaaaaaaaaaaa', Q, ahM, '🔥');
    o.sql.exec('INSERT INTO aplausos (id, quien, t, e) VALUES (?, ?, ?, ?)', 'bbbbbbbbbbbb', Q, ahM - 1000, '👏');
    o.sql.exec('INSERT INTO liga_voto (liga, quien, op, t, cierra) VALUES (?, ?, ?, ?, ?)', 'fmh-espana', Q, 'ORTIZ', ahM, ahM + 86400000);
    o.sql.exec('INSERT INTO liga_voto (liga, quien, op, t, cierra) VALUES (?, ?, ?, ?, ?)', 'vieja', Q, 'X', ahM - 40 * 86400000, ahM - 30 * 86400000);
    o.sql.exec('INSERT INTO votos (enc, quien, op, t) VALUES (?, ?, ?, ?)', 'x2-viejo', Q, 'FFA', ahM - 60 * 86400000);
    const mq = (await (o.sigo({ quien: Q })).json()).mios || {};
    const ms = (await (o.sigo({ quien: S })).json()).mios || {};
    ok(mq.votos && mq.votos['x2-a'] === 'FFA' && mq.votos['el-a'] === 'Ana' && mq.votos['mes-a'] === 'C' && !mq.votos['x2-viejo']
      && mq.ligas['fmh-espana'] === 'ORTIZ' && !mq.ligas.vieja
      && mq.aplausos.aaaaaaaaaaaa === ahM && mq.aplausos.bbbbbbbbbbbb && mq.aplausos_e.aaaaaaaaaaaa === '🔥' && !mq.aplausos_e.bbbbbbbbbbbb
      && !Object.keys(ms.votos || {}).length && !Object.keys(ms.aplausos || {}).length,
    '📱 lo que votaste y felicitaste viaja con tu cuenta: `sigo` lo trae (sin lo de hace 45 días ni las ligas cerradas, y nada de otro)', JSON.stringify([mq, ms]));
    // 📱 y «¿quién gana?» y lo visto o hecho en la página (`cuenta_ui`): lo que guarda un dispositivo lo trae el otro
    o.sql.exec('INSERT INTO qg_voto (id, quien, lado, t) VALUES (?, ?, ?, ?)', 'qg1', Q, 'a', ahM);
    const uiPc = { 'lg:tuto': JSON.stringify({ t: 1, nuevo: false, tour: 'fin' }), 'lg:pub-visto': '250' };
    const g1 = o.uiGuardar({ quien: Q, ui: uiPc });
    const g2 = o.uiGuardar({ quien: Q, ui: uiPc });
    const g3 = o.uiGuardar({ quien: Q, ui: { 'lg:dc': 'x' } });
    const g4 = o.uiGuardar({ quien: Q, ui: { 'lg:db-logs': 'x'.repeat(A.UI_MAX) } });
    const mu = (await (o.sigo({ quien: Q })).json()).mios || {};
    const mu2 = (await (o.sigo({ quien: S })).json()).mios || {};
    ok(g1.ok && !g1.igual && g2.igual && g3.error && g4.error && mu.qg.qg1 === 'a' && mu.ui['lg:pub-visto'] === '250'
      && JSON.parse(mu.ui['lg:tuto']).tour === 'fin' && mu2.ui === null && !Object.keys(mu2.qg || {}).length,
    '📱 lo visto o hecho en la página se guarda por cuenta (sin reescribir si no cambió, sólo claves conocidas, con tope) y vuelve con `sigo`',
    JSON.stringify([g1, g2, g3, g4, mu.ui, mu2.ui]));
    // las reglas de cada marca (web/src/sync_cuenta.js) y la lista, la misma en los dos lados
    const SC = await import('../web/src/sync_cuenta.js');
    // ⚠️ LO QUE PROTEGE ES QUE LA PÁGINA NO MANDE UNA CLAVE QUE EL OBJETO NO ACEPTA (`validarUi()` rechaza el envío ENTERO).
    // Por eso una clave nueva entra primero al objeto (`UI_CLAVES`, con su despliegue) y recién después a la página: mientras
    // tanto espera en `ESPERAN` (25/11/2026: `lg:tuvideo-visto`, hasta que se despliegue el Worker)
    const ESPERAN = [];
    const TODAS = Object.assign({}, SC.REGLAS, SC.ELIGE);
    ok(Object.keys(TODAS).every((k) => A.UI_CLAVES.includes(k)) && !Object.keys(SC.ELIGE).some((k) => k in SC.REGLAS)
      && A.UI_CLAVES.filter((k) => !(k in TODAS)).every((k) => ESPERAN.includes(k)),
      '📱 las claves que se juntan en la página (`REGLAS`) son las que acepta el objeto (`UI_CLAVES`), salvo las que esperan su despliegue',
      JSON.stringify([Object.keys(SC.REGLAS), A.UI_CLAVES]));
    const jt = SC.juntar({ 'lg:tuto': JSON.stringify({ t: 9e12, nuevo: true, tour: '', c: { a: 1 } }), 'lg:pub-visto': '100',
      'lg:pase-visto': JSON.stringify({ temp: 'T1', n: 9 }) },
    { 'lg:tuto': JSON.stringify({ t: 5, nuevo: false, tour: 'fin', caps: { x: 1 }, c: { b: 1 } }), 'lg:pub-visto': '250',
      'lg:pase-visto': JSON.stringify({ temp: 'T1', n: 7 }), 'lg:inv-visto': '["k"]' });
    const jT = JSON.parse(jt['lg:tuto']);
    ok(jT.nuevo === false && jT.t === 5 && jT.tour === 'fin' && jT.caps.x && jT.c.a && !jT.c.b && jt['lg:pub-visto'] === '250'
      && JSON.parse(jt['lg:pase-visto']).n === 9 && jt['lg:inv-visto'] === '["k"]',
    '📱 juntar dos dispositivos no des-ve nada: el tutorial más avanzado y su primera visita más vieja, lo visto de los dos', JSON.stringify(jt));
    // 🎛️ lo que eliges (31/12/2026): gana el último cambio, en el dispositivo que sea. Dos navegadores y una cuenta, de mentira
    {
      let nube = {};
      const abre = (m) => { const E = SC.elegir(m.ls, nube, m.base); m.ls = Object.fromEntries(Object.entries(E.aqui).filter((x) => x[1])); m.base = E.base; nube = Object.assign({}, nube, E.sube); return m; };
      const J = (x) => JSON.parse(x || '{}');
      const pc = abre({ ls: { 'lg:lang': 'en', 'lg:ajustes': '{"letra":1,"mudo":true}', 'lg:ajx': '{"m":40,"datos":true}', 'lg:reels-guardados': '["a","b"]' }, base: {} });
      const cel = abre({ ls: { 'lg:reels-guardados': '["c"]' }, base: {} });
      const nuevo = cel.ls['lg:lang'] === 'en' && J(cel.ls['lg:ajustes']).letra === 1 && J(cel.ls['lg:ajx']).m === 40 && !('datos' in J(cel.ls['lg:ajx']));
      const guard = J(cel.ls['lg:reels-guardados']).join() === 'a,b,c';
      // en el celular vuelve al español, prende el sonido y saca un guardado; en la PC, sin haberse enterado, sube la letra
      cel.ls['lg:lang'] = 'es'; cel.ls['lg:ajustes'] = '{"letra":1}'; cel.ls['lg:reels-guardados'] = '["b","c"]'; abre(cel);
      pc.ls['lg:ajustes'] = '{"letra":2,"mudo":true}'; abre(pc); abre(cel);
      ok(nuevo && guard && pc.ls['lg:lang'] === 'es' && J(pc.ls['lg:ajustes']).letra === 2 && !J(pc.ls['lg:ajustes']).mudo && J(cel.ls['lg:ajustes']).letra === 2
        && J(pc.ls['lg:reels-guardados']).join() === 'b,c' && J(pc.ls['lg:ajx']).datos === true,
      '🎛️ lo que eliges sigue a tu cuenta: el idioma, los ajustes uno por uno, lo que sacas también; y lo del aparato (los datos) se queda ahí', JSON.stringify([pc.ls, cel.ls, nube]));
      // una pestaña vieja que no conoce las claves nuevas no borra nada: ni en la cuenta ni acá
      const q9 = '900000000000000099';
      o.uiGuardar({ quien: q9, ui: { 'lg:lang': 'en', 'lg:pub-visto': '5' } }); o.uiGuardar({ quien: q9, ui: { 'lg:pub-visto': '9' } });
      const f9 = JSON.parse(o.sql.exec('SELECT v FROM cuenta_ui WHERE quien = ?', q9).toArray()[0].v);
      const sin = SC.elegir({ 'lg:lang': 'en' }, {}, { 'lg:lang': ['en', 'en'] });
      ok(f9['lg:lang'] === 'en' && f9['lg:pub-visto'] === '9' && sin.aqui['lg:lang'] === 'en' && sin.sube['lg:lang'] === 'en',
        '🎛️ una pestaña vieja no pisa lo que elegiste', JSON.stringify([f9, sin]));
      const jc = SC.juntar({ 'lg:lobby-sola': '{"dia":"2026-12-31","que":"promo"}', 'lg:cerradas': '{"premium":1}', 'lg:cambios': '"9.82"' },
        { 'lg:lobby-sola': '{"dia":"2026-12-31","que":"promo","cerrada":1}', 'lg:cerradas': '{"promo:x":2}', 'lg:cambios': '"9.9"' });
      ok(JSON.parse(jc['lg:lobby-sola']).cerrada === 1 && JSON.parse(jc['lg:cerradas']).premium && JSON.parse(jc['lg:cerradas'])['promo:x'] && jc['lg:cambios'] === '"9.82"',
        '🪟 la ventana que cerraste en un dispositivo no vuelve en el otro', JSON.stringify(jc));
      // 🔎 TODA MARCA QUE LA PÁGINA NUEVA GUARDA EN EL NAVEGADOR dice si sigue a la cuenta o es de este aparato, y por qué
      const AQUI = { 'lg:opc': 'qué partes ya contó este navegador qué opciones tienen (medir.js)', 'lg:dc': 'quién eres: la sesión', 'lg:yo': 'quién eres', 'lg:nueva': 'qué página', 'lg:borrador': 'lo que ibas escribiendo', 'lg:hv-subido': 'cañería de las historias',
        'lg:historias2': 'las historias vistas tienen su propia ruta (`/api/avisos/historias`)', 'lg:de': 'de dónde llegó: medir', 'lg:secc': 'medir', 'lg:visita': 'medir', 'lg:visita_sem': 'medir',
        'lg:ses-no': 'con la sesión cerrada no hay cuenta donde guardarlo', 'lg:ex-enc': 'lo que ibas contestando', 'lg:busco-t': 'una búsqueda abierta en este aparato', 'lg:ligavotos': 'el voto lo guarda el servidor',
        'lg:plazas-gps': 'dónde está este aparato: nunca sale de acá', 'lg:ap-nivel': 'con cuánto detalle se dibujan las aperturas de los Drops en este aparato', 'lg:mapas': 'qué aplicación de mapas tiene este teléfono', 'lg:oir-ibas': 'por dónde ibas oyendo', 'lg:db-errores': 'Dashboard',
        'lg:tuto-s': 'medir', 'lg:pend-liga': 'el voto que ibas a dar antes de entrar', 'lg:pend-video': 'el voto que ibas a dar antes de entrar', 'lg:crew-enlace': 'el enlace de invitación que abrió este aparato: casi siempre, antes de tener cuenta', 'lg:ui-base': 'la de sync_cuenta.js' };
      const fsx = await import('node:fs'), dirx = new URL('../web/src/nueva/', import.meta.url), sinDecir = {};
      for (const f of fsx.readdirSync(dirx, { recursive: true })) {
        if (!/\.jsx?$/.test(String(f))) continue;
        const t = fsx.readFileSync(new URL(String(f).replace(/\\/g, '/'), dirx), 'utf8');
        const cte = Object.fromEntries([...t.matchAll(/\b([A-Z][A-Z_a-z0-9]*) = '((?:lg|ra|ul):[a-z0-9_-]+)'/g)].map((m) => [m[1], m[2]]));
        for (const m of t.matchAll(/localStorage\.setItem\((?:'([^']+)'|([A-Z][A-Z_a-z0-9]*))/g)) {
          const k = m[1] || cte[m[2]];
          if (k && /^(lg|ra|ul):./.test(k) && k !== 'lg:' && !(k in TODAS) && !(k in AQUI)) sinDecir[k] = String(f);
        }
      }
      ok(!Object.keys(sinDecir).length, '🔎 toda marca nueva dice si sigue a tu cuenta (sync_cuenta.js) o es de este aparato (`AQUI`, con el porqué)', JSON.stringify(sinDecir));
    }
    // 🎁 el Cajón de discos por votar todas las de un servidor en el mes (17/11/2026)
    const hastaM = new Date(Date.now() + 86400000).toISOString();
    const defsM = { lista: [
      { id: 'mes:2026-11:FFA:rapero', tipo: 'mes', sv: 'FFA', hasta: hastaM, op: ['A', 'B'] },
      { id: 'mes:2026-11:FFA:staff', tipo: 'mes', sv: 'FFA', hasta: hastaM, op: ['C', 'D'] },
      { id: 'mes:2026-11:SR:rapero', tipo: 'mes', sv: 'SR', hasta: hastaM, op: ['E', 'F'] },
      { id: 'mes:2026-10:FFA:rapero', tipo: 'mes', sv: 'FFA', hasta: '2026-10-04T22:00:00Z', op: ['A', 'B'] },
      { id: 'x2-b', tipo: 'x2', hasta: hastaM, op: ['FFA'] }] };
    const eM = A.encuestasMesSv(defsM, 'mes:2026-11:FFA:rapero', Date.now());
    ok(eM.clave === 'vota:2026-11:FFA' && eM.ids.join() === 'mes:2026-11:FFA:rapero,mes:2026-11:FFA:staff' &&
      A.encuestasMesSv(defsM, 'x2-b', Date.now()).clave === '' && A.encuestasMesSv(defsM, 'mes:2026-11:XX:rapero', Date.now()).ids.length === 0,
    'las del cofre: las abiertas de ese servidor ese mes, no otro servidor, no el mes cerrado, no el ×2', JSON.stringify(eM));
    const cajon = () => o.dropsDe(S).cerrados.filter((c) => /^cofre5:0:vota:/.test(c.origen));
    const k1 = await (o.votar({ enc: 'mes:2026-11:FFA:rapero', op: 'A', quien: S, fijo: false, mes_sv: eM.ids, mes_clave: eM.clave })).json();
    const k2 = await (o.votar({ enc: 'mes:2026-11:FFA:staff', op: 'C', quien: S, fijo: false, mes_sv: eM.ids, mes_clave: eM.clave })).json();
    const k3 = await (o.votar({ enc: 'mes:2026-11:FFA:staff', op: 'D', quien: S, fijo: false, mes_sv: eM.ids, mes_clave: eM.clave })).json();
    const k4 = await (o.votar({ enc: 'mes:2026-11:FFA:rapero', op: 'A', quien: S, fijo: false, mes_sv: ['mes:x'], mes_clave: 'vota:2026-11:FFA:../x' })).json();
    ok(!k1.cofre && k2.cofre === true && !k3.cofre && !k4.cofre && cajon().length === 1 && cajon()[0].tipo === 'cofre' && cajon()[0].cofre === 0,
      'votar las 2 de FFA da UN Cajón de discos; cambiar el voto no da otro, y una llave rara no da nada', JSON.stringify([k1, k2, k3, cajon()]));
    // 🏆 el Flight case por votar las 4 principales de la gala
    const defsG = { lista: ['rapero', 'revelacion', 'batalla', 'servidor', 'duelista'].map((c) =>
      ({ id: 'mes:t1:' + c, tipo: 'mes', cat: c, gala: 't1', hasta: hastaM, op: ['A', 'B'] })) };
    const eG = A.encuestasMesSv(defsG, 'mes:t1:rapero', Date.now());
    ok(eG.clave === 'vota:t1:gala' && eG.ids.length === 4 && !eG.ids.includes('mes:t1:duelista') &&
      A.encuestasMesSv(defsG, 'mes:t1:duelista', Date.now()).clave === '',
    'el cofre de la gala: las 4 principales, no las demás', JSON.stringify(eG));
    const fc = () => o.dropsDe(S).cerrados.filter((c) => /^cofre5:1:vota:t1/.test(c.origen));
    let gUlt = null;
    for (const c of ['rapero', 'revelacion', 'batalla', 'servidor']) {
      gUlt = await (o.votar({ enc: 'mes:t1:' + c, op: 'A', quien: S, fijo: false, mes_sv: eG.ids, mes_clave: eG.clave })).json();
    }
    ok(gUlt.cofre === true && fc().length === 1 && fc()[0].cofre === 1, 'votar las 4 principales de la gala da UN Flight case', JSON.stringify(fc()));
    // 🔔 los avisos de los MES AWARDS (17/11/2026, «5: A»): a quien jugó ahí y a quien lo eligió, uno por persona
    const T0 = Date.UTC(2026, 11, 1, 23), H = 3600000, E = '300000000000000013';
    o.guardar('mes_votan', { mes: '2026-12', nombre: 'diciembre', abre: new Date(T0).toISOString(), cierra: new Date(T0 + 72 * H).toISOString(),
      sv: { FFA: [Q], SR: [S, Q] }, siglas: { SR: 'SNK' } });
    o.sql.exec('INSERT INTO servidor (quien, temporada, sv, de, t, fijo) VALUES (?, ?, ?, ?, ?, ?)', E, 't1', 'SR', '', 1, 0);
    const avs = () => o.sql.exec("SELECT quien, clave, titulo, cuerpo FROM bandeja WHERE clave LIKE 'mesav:2026-12:%' ORDER BY quien, clave").toArray();
    await o.avisosMes(T0 - H);
    const a0 = avs().length;
    for (const x of [Q, '300000000000000077']) o.sql.exec("INSERT OR IGNORE INTO quiere (quien, que, t) VALUES (?, 'mes', 1)", x);
    await o.avisosMes(T0 + H);
    const pid = o.sql.exec("SELECT quien FROM bandeja WHERE clave = 'qr:mes'").toArray();
    ok(pid.length === 1 && pid[0].quien === '300000000000000077' && !o.sql.exec("SELECT 1 AS x FROM quiere WHERE que = 'mes'").toArray().length, '«Avísame cuando abra»: al que lo pidió, y no dos veces a quien ya le llegó', JSON.stringify(pid));
    const a1 = avs();
    await o.avisosMes(T0 + 2 * H);
    const a2 = avs().length;
    await o.avisosMes(T0 + 20 * H);
    ok(a0 === 0 && a1.length === 3 && a2 === 3 && avs().length === 3 &&
      a1.find((x) => x.quien === Q).cuerpo.startsWith('En FFA y SNK.') && a1.find((x) => x.quien === E).titulo === '🏆 Se votan los MES AWARDS de diciembre',
    'al abrir: un aviso por persona con todos sus servidores (también a quien eligió SNK sin jugar), una sola vez, y no antes ni a la tarde siguiente', JSON.stringify(a1));
    o.sql.exec('INSERT INTO votos (enc, quien, op, t) VALUES (?, ?, ?, ?)', 'mes:2026-12:SR:rapero', S, 'X', T0 + 5 * H);
    o.sql.exec('INSERT INTO votos (enc, quien, op, t) VALUES (?, ?, ?, ?)', 'mes:2026-12:FFA:rapero', Q, 'X', T0 + 5 * H);
    await o.avisosMes(T0 + 66 * H);
    const ult = avs().filter((x) => /:ultimo:/.test(x.clave));
    ok(ult.length === 2 && !ult.find((x) => x.quien === S) && ult.find((x) => x.quien === Q).cuerpo.includes(' en SNK y ') &&
      ult[0].titulo === '⏰ Último día para votar los MES AWARDS',
    'el último día, sólo a quien no votó, y con los servidores donde todavía no votó', JSON.stringify(ult));
    ok(A.textoAvisoMes({ nombre: 'noviembre', siglas: {} }, ['ACAD'], 'abre', 'x').url === 'https://underlegends.pages.dev/freestyle-rap/salon/awards/votar'
      && A.textoAvisoGala({ temp: 't1' }, 'abre', 'x').url.endsWith('/salon/awards/gala') && A.textoAvisoGala({ temp: 't1' }, 'abre', 'x').titulo === '🏆 La gala de la Temporada 1 está abierta',
      'el aviso lleva a la boleta, no al Salón');
    // 🏆 la gala: a quien jugó en la temporada; el último día, a quien no votó ninguna
    const G0 = Date.UTC(2027, 0, 1, 23);
    o.guardar('mes_votan', { gala: { temp: 't9', abre: new Date(G0).toISOString(), cierra: new Date(G0 + 72 * H).toISOString(), ids: [Q, S] } });
    const gav = () => o.sql.exec("SELECT quien, clave, titulo FROM bandeja WHERE clave LIKE 'galav:t9:%' ORDER BY quien, clave").toArray();
    await o.avisosMes(G0 + H);
    const ga1 = gav();
    o.sql.exec("INSERT OR IGNORE INTO quiere (quien, que, t) VALUES (?, 'gala', 1)", S);
    await o.avisosMes(G0 + 1.1 * H);
    const gn0 = o.sql.exec("SELECT 1 AS x FROM bandeja WHERE clave = 'qr:gala'").toArray().length;
    o.guardar('mes_votan', { ...o.leer('mes_votan'), gala_nom: 't9' });
    await o.avisosMes(G0 + 1.2 * H);
    ok(gn0 === 0 && o.sql.exec("SELECT 1 AS x FROM bandeja WHERE clave = 'qr:gala' AND quien = ?", S).toArray().length === 1, '«Avísame cuando salgan»: recién con los nominados');
    o.sql.exec('INSERT INTO votos (enc, quien, op, t) VALUES (?, ?, ?, ?)', 'mes:t9:rapero', Q, 'X', G0 + 2 * H);
    await o.avisosMes(G0 + 66 * H);
    const gu = gav().filter((x) => /:ultimo:/.test(x.clave));
    ok(ga1.length === 2 && ga1[0].titulo === '🏆 La gala de la Temporada 9 está abierta' && gu.length === 1 && gu[0].quien === S,
      'la gala: un aviso al abrir a quien jugó en la temporada, y el último día sólo a quien no votó', JSON.stringify([ga1, gu]));
    // ⚔️ las libres: Q es «ana», S es «beto»
    o.sql.exec('INSERT INTO idk (id, k, t) VALUES (?, ?, ?), (?, ?, ?)', Q, 'ana', 1, S, 'beto', 1);
    const ya = Date.now();
    const c1 = o.libreCrear({ quien: Q, rival: 'beto', t: new Date(ya + 3600000).toISOString() });
    const c2 = o.libreCrear({ quien: S, rival: 'ana', t: new Date(ya + 7200000).toISOString() });
    const c3 = o.libreCrear({ quien: Q, rival: 'ana', t: new Date(ya + 3600000).toISOString() });
    const c4 = o.libreCrear({ quien: Q, rival: 'carla', t: new Date(ya - 86400000).toISOString() });
    ok(c1.ok && c2.error === 'ya' && c3.error === 'rival' && c4.error === 'hora', 'retar: una pendiente por pareja, no a uno mismo, no al pasado',
      JSON.stringify([c1, c2, c3, c4]));
    const deB = o.libresDe(S).libres;
    const banB = o.sql.exec("SELECT titulo FROM bandeja WHERE quien = ? AND clave = ?", S, 'libre:' + c1.id).toArray()[0];
    ok(deB.length === 1 && deB[0].a === 'ana' && deB[0].b === 'beto' && banB, 'a quien retaron la ve en su Inicio y le llega a su campana',
      JSON.stringify([deB, banB]));
    ok(o.libreResultado({ quien: Q, id: c1.id, gane: true }).error === 'todavia', 'antes de la hora no se dice quién ganó');
    o.sql.exec('UPDATE libres SET t = ? WHERE id = ?', ya - 60000, c1.id);
    const r1 = o.libreResultado({ quien: Q, id: c1.id, gane: true });
    ok(r1.ok && r1.estado === 'pend' && o.libreCancelar({ quien: S, id: c1.id }).error === 'cerrada',
      'con uno que ya dijo quién ganó, sigue esperando al otro y ya no se cancela', JSON.stringify(r1));
    const r2 = o.libreResultado({ quien: S, id: c1.id, gane: false });
    const fin = o.libresDe(Q).libres.find((x) => x.id === c1.id);
    ok(r2.ok && r2.estado === 'hecha' && fin.ganador === 'ana', 'si los dos dicen lo mismo, queda: ganó ana', JSON.stringify([r2, fin]));
    const c5 = o.libreCrear({ quien: S, rival: 'ana', t: new Date(ya + 3600000).toISOString() });
    o.sql.exec('UPDATE libres SET t = ? WHERE id = ?', ya - 60000, c5.id);
    o.libreResultado({ quien: S, id: c5.id, gane: true });
    const r3 = o.libreResultado({ quien: Q, id: c5.id, gane: true });
    ok(r3.estado === 'sin_acuerdo' && o.libreResultado({ quien: '300000000000000099', id: c5.id, gane: true }).error === 'no_existe',
      'si cada uno dice que ganó, queda sin acuerdo; y alguien de afuera no puede decir nada', JSON.stringify(r3));
    // ⏳ y una 'pend' pasados 7 días de su hora vence (`LIBRE_VENCE_MS`, 18/11/2026): sale como 'vencida' y ya no
    // traba a esa pareja con «ya»
    const c6 = o.libreCrear({ quien: Q, rival: 'beto', t: new Date(ya + 3600000).toISOString() });
    o.sql.exec('UPDATE libres SET t = ? WHERE id = ?', ya - 8 * 86400000, c6.id);
    const v6 = o.libresDe(Q).libres.find((x) => x.id === c6.id);
    const c7 = o.libreCrear({ quien: Q, rival: 'beto', t: new Date(ya + 3600000).toISOString() });
    ok(c6.ok && v6 && v6.estado === 'vencida' && c7.ok, 'una libre sin contestar vence a los 7 días: sale «vencida» y se puede retar de nuevo',
      JSON.stringify([c6, v6, c7]));
  }
}

// 🐉 EL PASE DA DROPS (12/11/2026): el del 35, las tres de la caja del 40 (Vinilo o más) con sus Puntos, y uno cada
// `drop_cola` XP pasado el 50. Sobre el objeto de verdad, con el Pase de 50 armado acá
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    const Q = '300000000000000009';
    const ESP = { 35: ['drop', 'Dragón Drop'], 40: ['caja', '40'], 45: ['drop', 'Dragón Drop'], 50: ['caja', '50'] };
    const premios = Array.from({ length: 50 }, (_, i) => [i + 1, 150].concat(ESP[i + 1] || ['', '']));
    const umbrales = Array.from({ length: 50 }, (_, i) => 1000 * (i + 1));
    const cfg = { temp: 't1', niveles: 50, umbrales, premios, cola: [1000, 300], drop_cola: 3000, premium: [] };
    o.paseDatos = () => ({ cfg, miembros: new Set([Q]), sem: [], hechas: {} });
    o.pasePremium = () => null;
    let xp = 41000;
    o.paseXP = () => xp;
    o.premiarPase(Q);
    const origenes = () => o.sql.exec('SELECT origen, min FROM drops WHERE quien = ? ORDER BY origen', Q).toArray();
    const a = origenes();
    const caja = o.sql.exec("SELECT monto FROM tienda WHERE id = ?", 'pase:t1:' + Q + ':caja40').toArray()[0];
    ok(a.length === 4 && a.some((x) => x.origen === 'pase:t1:35') && a.filter((x) => /:40:/.test(x.origen)).every((x) => x.min === 2)
      && caja && caja.monto === 2000, 'en el 41: el drop del 35 y la caja del 40 (tres de Vinilo o más, y 2.000 Puntos)', JSON.stringify(a));
    o.premiarPase(Q);
    ok(origenes().length === 4, 'cobrar de nuevo no da más drops');
    xp = 50000 + 7000;
    o.premiarPase(Q);
    const b = origenes();
    ok(b.some((x) => x.origen === 'pase:t1:45') && b.some((x) => x.origen === 'pase:t1:50:1' && x.min === 4)
      && b.filter((x) => /:dc\d+$/.test(x.origen)).length === 2,
    'en el 50: el del 45, el Micrófono de Oro de la caja, y pasado el 50 uno cada 3.000 XP', JSON.stringify(b));
  }
}

// 💬 COMENTAR, RESPONDER Y REPORTAR SOBRE EL OBJETO (12/11/2026): la respuesta le avisa a quien le respondieron, y con tres
// reportes de personas distintas el comentario se esconde
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    // 🔑 `cuentaDe()` estuvo tapada por otra del mismo nombre del 15/11 al 27/12/2026: que corra la que comprueba de quién es el perfil
    {
      const C = { ana: '400000000000000011', vieja: '400000000000000012', bea: '400000000000000013', caro: '400000000000000014' };
      const env0 = o.env, dKV = { ['d:' + C.ana]: 'ana', ['d:' + C.vieja]: 'otra', ['d:' + C.caro]: 'caro' };
      o.env = { KV: { get: async (k) => dKV[k] || null } };
      const jugo = (q, k) => o.sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, ?)', q, 't1', k, 1);
      jugo(C.vieja, 'ana'); jugo(C.bea, 'bea'); jugo(C.vieja + '9', 'nadie'); dKV['d:' + C.vieja + '9'] = 'otra2';
      const t0 = Date.now(), idx = { [A.claveTurno('Ana')]: C.ana, [A.claveTurno('Caro')]: C.caro };
      ok(await o.cuentaDe('ana', t0, idx, 'Ana') === C.ana, 'la cuenta de un perfil: la que lo tiene, y no la que jugó antes con esa clave');
      ok(await o.cuentaDe('caro', t0, idx, 'Caro') === C.caro, 'y quien está verificado y todavía no compitió también recibe lo suyo');
      ok(await o.cuentaDe('bea', t0, idx, 'Bea') === C.bea, 'quien compitió y no está verificado, por la cuenta con la que compitió');
      ok(await o.cuentaDe('nadie', t0, idx, 'Nadie') === '' && await o.cuentaDe('fantasma', t0, idx) === '', 'si esa cuenta es de otro perfil, a nadie');
      ok(o.cuentaQueJugo('bea') === C.bea, 'y el premio de los campeones sigue encontrando a quien compitió');
      o.env = env0;
      o.sql.exec("DELETE FROM jugo_temp WHERE temp = 't1'"); o.sql.exec('DELETE FROM idk');
    }
    o.indiceNombres = async () => ({});
    o.cuentaDe = async () => '';
    const pub = { id: 'abcdefabcdef', ks: ['tam'], quien: ['Tam'] };
    const U1 = '400000000000000001', U2 = '400000000000000002';
    const r1 = await (await o.comentar({ quien: U1, k: 'six', pub, tx: 'grande Tam' })).json();
    const r2 = await (await o.comentar({ quien: U2, k: 'oasis', pub, tx: 'ni lo sueñes', resp: 'c' + r1.c })).json();
    const av = o.sql.exec("SELECT titulo, url FROM bandeja WHERE quien = ? AND clave = ?", U1, 'cmr:abcdefabcdef').toArray()[0];
    ok(r1.ok && r2.ok && av && /Te respondieron/.test(av.titulo) && /publicaciones\/abcdefabcdef$/.test(av.url),
      'responder un comentario le avisa a su autor, con el link a la publicación', JSON.stringify(av));
    ok(o.comentarioReportar({ quien: U1, c: r1.c }).error === 'tuyo', 'el propio no se reporta');
    o.comentarioReportar({ quien: U2, c: r1.c });
    o.comentarioReportar({ quien: U2, c: r1.c });
    ok(!o.comentarios().por.abcdefabcdef.every((x) => x[0] !== r1.c), 'una persona reportando dos veces no lo esconde');
    o.comentarioReportar({ quien: '400000000000000003', c: r1.c });
    const z = o.comentarioReportar({ quien: '400000000000000004', c: r1.c });
    ok(z.oculto && o.comentarios().por.abcdefabcdef.every((x) => x[0] !== r1.c), 'con tres personas distintas se esconde solo');
  }
}

// 🗳️ «¿QUIÉN GANA LA FINAL?» PARA LA PÁGINA Y LA TAREA DE COMENTAR (12/11/2026): la final de una llave en vivo abre un voto
// una sola vez, la página lo ve con el nombre del evento, se cierra con el lado que ganó; y un comentario cuenta para el Pase
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    const U1 = '400000000000000011', U2 = '400000000000000012';
    const ahora = Date.now();
    const L = { id: 'v:prueba', sv: 'FFA', ed: ahora, rondas: [{ r: 'Semifinal', b: [[['Ana', 'Caro'], 'Ana'], [['Beto', 'Dani'], 'Beto']] },
      { r: 'Final', b: [[['Ana', 'Beto'], '']] }] };
    const llaves = new Map([[L.id, L]]);
    const n1 = o.qgFinales(ahora, llaves, () => 'COPA DE PRUEBA');
    const n2 = o.qgFinales(ahora + 60000, llaves, () => 'COPA DE PRUEBA');
    const l1 = o.qgFinalesLista(ahora).f;
    ok(n1 === 1 && n2 === 0 && l1.length === 1 && l1[0].ev === 'COPA DE PRUEBA' && l1[0].abierta && l1[0].a === 'Ana',
      'la final armada abre UN voto para la página, con el nombre del evento', JSON.stringify(l1));
    const v = o.qgVotar({ quien: U1, id: l1[0].id, lado: 'A' });
    o.qgVotar({ quien: U2, id: l1[0].id, lado: 'B' });
    o.qgVotar({ quien: U2, id: l1[0].id, lado: 'A' });
    ok(v.ok && o.qgFinalesLista(ahora).f[0].na === 2 && o.qgFinalesLista(ahora).f[0].nb === 0,
      'un voto por persona, que se puede cambiar', JSON.stringify(o.qgFinalesLista(ahora).f[0]));
    L.rondas[1].b[0][1] = 'Ana';
    await o.qgRevisar(ahora + 120000, llaves);
    const l2 = o.qgFinalesLista(ahora).f[0];
    ok(!l2.abierta && l2.g === 'A', 'cuando la llave dice quién ganó, se cierra con el lado ganador (sin tocar Discord)', JSON.stringify(l2));
    const sinFinal = { id: 'v:otra', sv: 'DRA', ed: ahora, rondas: [{ r: 'Final', b: [[['Eva'], '']] }] };
    ok(o.qgFinales(ahora, new Map([[sinFinal.id, sinFinal]]), () => '') === 0, 'sin los dos finalistas no hay voto');
    // 💬 la Tarea de comentar: un comentario por publicación queda en `pase_log`
    o.indiceNombres = async () => ({});
    o.cuentaDe = async () => '';
    o.paseDatos = () => ({ v: 'x', cfg: { temp: 't1', umbrales: [300] }, sem: [], miembros: new Set([U1]), hechas: {} });
    o.paseRevisar = () => 0;
    const pub = { id: 'aaaaaaaaaaaa', ks: ['tam'], quien: ['Tam'] };
    await o.comentar({ quien: U1, k: 'six', pub, tx: 'qué final' });
    await o.comentar({ quien: U1, k: 'six', pub, tx: 'otra vez acá' });
    const P = o.paseDatos();
    ok(o.paseCuenta(U1, 'cm', ahora - 1000, ahora + 3600000, P) === 1 && A.PASE_MIDE.includes('cm'),
      'comentar cuenta para la Tarea del Pase: uno por publicación');
  }
}

// 🐣 LAS MISIONES PARA NUEVOS Y LAS REDES (13/11/2026): sobre el objeto de verdad
{
  console.log('\n🐣 misiones para nuevos');
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (!DatabaseSync) {
    console.log('  ⓘ sin node:sqlite: la pista no se prueba sobre el objeto');
  } else {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    o.paseDatos = () => ({ cfg: null, miembros: new Set(), sem: [] });
    const N = '300000000000000031', V = '300000000000000032';
    const ahora = Date.now();
    // quien ya venía no recibe la pista aunque su navegador diga que es nuevo
    o.sql.exec("INSERT INTO xp_log (quien, que, ref, t) VALUES (?, 'fel', 'x', ?)", V, ahora - 10 * 86400000);
    const viejo = o.nuevoDe({ quien: V, nuevo: true, desde: ahora });
    ok(viejo.ok && viejo.pista === null, 'quien ya venía no recibe la pista', JSON.stringify(viejo));
    const sinPedir = o.nuevoDe({ quien: N, nuevo: false });
    ok(sinPedir.pista === null && !o.sql.exec('SELECT 1 AS x FROM nuevo WHERE quien = ?', N).toArray()[0],
      'sin que el navegador diga que es nuevo, no arranca');
    // 🐣 el orden nuevo (17/11/2026, «Tus elecciones»): verificarse va el día 1, detrás de entrar
    ok(JSON.stringify(A.NUEVO_PISTA[0][2].map((m) => m[0])) === '["corto","entrar","verif","campana"]'
      && JSON.stringify(A.NUEVO_PISTA[1][2].map((m) => m[0])) === '["perfil","redes"]'
      && A.NUEVO_PISTA.flatMap((x) => x[2]).length === 16,
      'el día 1 es corto, entrar, verificarse y la campana; el día 2, perfil y redes; siguen siendo 16 misiones');
    // 🔒 la lista de las que piden verificarse: una sola, de misiones que existen, y verificarse no está (es lo que abre)
    const ids = A.NUEVO_PISTA.flatMap((x) => x[2].map((m) => m[0]));
    ok(JSON.stringify(A.NUEVO_VERIF) === '["perfil","sigue3","nivel1","tareas2","crew","cm"]'
      && A.NUEVO_VERIF.every((x) => ids.includes(x)) && !A.NUEVO_VERIF.includes('verif'),
      'las misiones que piden verificarse son seis, todas de la pista, y verificarse no es una', JSON.stringify(A.NUEVO_VERIF));
    // 🎁 entrar da un Flight case y el tutorial completo un Cajón de discos (los dos, cofres de `COFRES`)
    ok(A.NUEVO_PISTA[0][2][1][2][0] === 'cofre' && A.COFRES[A.NUEVO_PISTA[0][2][1][2][1]].n === 'Flight case'
      && A.NUEVO_PISTA[6][2][0][2][0] === 'cofre' && A.COFRES[A.NUEVO_PISTA[6][2][0][2][1]].n === 'Cajón de discos'
      && JSON.stringify(A.COFRES[0].drops) === JSON.stringify([A.COFRE_ENC_MIN].concat(Array(A.COFRE_ENC - 1).fill(0))),
      'entrar da un Flight case, el tutorial completo un Cajón de discos, y el Cajón trae lo mismo que los tres drops de antes');
    // día 1: el tutorial corto, entrar (siempre); la verificación y la campana todavía no
    let r = o.nuevoDe({ quien: N, nuevo: true, desde: ahora, hechos: ['corto', 'red:instagram', 'red:nada', 'trampa'] });
    const d1 = r.pista && r.pista.dias[0];
    ok(r.pista && r.pista.dia === 1 && d1.abierto && !r.pista.dias[1].abierto && d1.mis.find((m) => m.id === 'corto').ok
      && d1.mis.find((m) => m.id === 'entrar').ok && !d1.mis.find((m) => m.id === 'verif').ok && !d1.mis.find((m) => m.id === 'campana').ok,
      'el día 1 abre, el 2 no; el corto y entrar cuentan, verificarse y la campana todavía no', JSON.stringify(r.pista && r.pista.dias[0]));
    ok(JSON.stringify(r.verif) === JSON.stringify(A.NUEVO_VERIF) && r.pista.v === false,
      'la pista trae la lista de las que piden verificarse y si está verificado', JSON.stringify([r.verif, r.pista.v]));
    ok(JSON.stringify(r.pista.recien.mis) === '["corto","entrar"]' && !r.pista.recien.dias.length,
      'lo que se pagó en este pedido: el corto y entrar, y ningún día', JSON.stringify(r.pista.recien));
    ok(r.redes.length === 1 && r.redes[0] === 'instagram', 'las redes: una válida da su Star Dragon y lo inventado no', JSON.stringify(r.redes));
    const drops = () => o.dropsDe(N).cerrados;
    ok(drops().filter((c) => /^nuevo:m:corto:/.test(c.origen)).length === 3, 'el tutorial corto da 3 Dragón Drops');
    const star = drops().find((c) => c.origen === 'star:red:instagram');
    ok(star && star.min === A.STAR_MIN, 'el Star Dragon sale de Vinilo para arriba', JSON.stringify(star));
    const pdt = (k) => (o.sql.exec('SELECT monto FROM tienda WHERE id = ?', 'nuevo:' + N + ':' + k).toArray()[0] || {}).monto || 0;
    const fc = drops().find((c) => c.origen === 'cofre5:1:nuevo:m:entrar');
    ok(fc && fc.tipo === 'cofre' && fc.cofre === 1 && pdt('m:entrar') === 0 && pdt('m:campana') === 0,
      'entrar da un Flight case de verdad (un cofre, no Puntos) y la campana todavía no', JSON.stringify(fc));
    r = o.nuevoDe({ quien: N, hechos: ['corto', 'red:instagram'] });
    ok(drops().filter((c) => /^nuevo:m:corto:/.test(c.origen)).length === 3 && o.dropsDe(N).cerrados.filter((c) => /^star:/.test(c.origen)).length === 1
      && drops().filter((c) => /^cofre5:/.test(c.origen)).length === 1 && !r.pista.recien.mis.length,
      'pedirla otra vez no paga dos veces, y no dice que pagó');
    // la campana sola ya no completa el día 1: falta verificarse
    o.sql.exec("INSERT INTO subs (endpoint, p256dh, auth, alta, visto, quien) VALUES ('https://x', 'p', 'a', 1, 1, ?)", N);
    r = o.nuevoDe({ quien: N });
    ok(!r.pista.dias[0].hecho && !o.titulosNuevo(N).includes('Recién llegado') && pdt('m:campana') === 200 && !r.pista.recien.dias.length,
      'con la campana y sin verificarse el día 1 sigue abierto: la campana paga, el título todavía no', JSON.stringify(r.pista.dias[0]));
    // verificado, el día 1 queda hecho: su título, sus 1.000 Puntos y UN aviso en la campana
    r = o.nuevoDe({ quien: N, v: true });
    const band = () => o.sql.exec("SELECT clave, titulo, cuerpo, visto FROM bandeja WHERE quien = ? AND clave LIKE 'nuevo:%'", N).toArray();
    ok(r.pista.dias[0].hecho && o.titulosNuevo(N).includes('Recién llegado') && pdt('m:verif') === 1000
      && JSON.stringify(r.pista.recien.dias) === '[1]' && band().length === 1 && band()[0].clave === 'nuevo:dia:1'
      && /Día 1 de 7 · completo/.test(band()[0].titulo) && /Recién llegado/.test(band()[0].cuerpo) && /Mañana se abre el día 2/.test(band()[0].cuerpo),
      'verificado, el día 1 queda hecho y da su título; la campana dice qué ganó y qué abre mañana', JSON.stringify([r.pista.recien, band()]));
    o.sql.exec('UPDATE bandeja SET visto = 1 WHERE quien = ?', N);
    r = o.nuevoDe({ quien: N, v: true });
    ok(!r.pista.recien.dias.length && band().length === 1 && band()[0].visto === 1,
      'pedirla otra vez no vuelve a anotar el día en la campana (ni lo marca como nuevo)', JSON.stringify(band()));
    // un día después se abre el 2: una red ya seguida cuenta sola; el perfil, no
    o.sql.exec('UPDATE nuevo SET desde = ? WHERE quien = ?', ahora - 86400000 - 1000, N);
    r = o.nuevoDe({ quien: N, v: true });
    const d2 = r.pista.dias[1];
    ok(r.pista.dia === 2 && d2.abierto && d2.mis.find((m) => m.id === 'redes').ok
      && !d2.mis.find((m) => m.id === 'perfil').ok && !r.pista.dias[2].abierto, 'el día 2: la red cuenta sola, el perfil todavía no', JSON.stringify(d2));
    // 🎁 el tutorial completo, el día 7: un Cajón de discos de verdad, que se abre como cofre y trae lo de `COFRES[0]`
    const N2 = '300000000000000033', N3 = '300000000000000034';
    o.nuevoDe({ quien: N2, nuevo: true, desde: ahora - 6 * 86400000 });
    r = o.nuevoDe({ quien: N2, hechos: ['completo'] });
    const caj = o.dropsDe(N2).cerrados.find((c) => c.origen === 'cofre5:0:nuevo:m:completo');
    ok(r.pista.dia === 7 && caj && caj.tipo === 'cofre' && caj.cofre === 0 && r.pista.recien.mis.includes('completo')
      && !o.dropsDe(N2).cerrados.some((c) => /^cofre:nuevo:/.test(c.origen)),
      'el tutorial completo da un Cajón de discos (cofre5:0), no tres drops sueltos', JSON.stringify(caj));
    const ab = o.dropAbrir(N2, caj.id);
    ok(ab.ok && ab.tipo === 'cofre' && ab.desde === 0 && ab.nuevos.length === A.COFRES[ab.cofre].drops.length
      && ab.nuevos.every((x, i) => x.min === A.COFRES[ab.cofre].drops[i]),
      'el Cajón se abre como cofre y trae sus drops (el primero desde Vinilo)', JSON.stringify(ab));
    // ⚠️ a quien ya cobró lo de antes no se le da también lo nuevo: los 500 de entrar y los tres drops del completo
    o.nuevoDe({ quien: N3, nuevo: true, desde: ahora - 6 * 86400000 });
    o.sql.exec("DELETE FROM drops WHERE quien = ? AND origen LIKE 'cofre5:%'", N3);
    o.sql.exec('INSERT INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, 500, ?)', 'nuevo:' + N3 + ':m:entrar', N3, ahora);
    for (let i = 1; i <= 3; i++) o.dropDar(N3, 'cofre:nuevo:' + i, i === 1 ? 2 : 0);
    r = o.nuevoDe({ quien: N3, hechos: ['completo'] });
    ok(!o.dropsDe(N3).cerrados.some((c) => /^cofre5:/.test(c.origen)) && !r.pista.recien.mis.includes('entrar') && !r.pista.recien.mis.includes('completo')
      && r.pista.dias[0].mis.find((m) => m.id === 'entrar').ok,
      'quien ya cobró los 500 de entrar o los drops del completo no recibe además el cofre', JSON.stringify(o.dropsDe(N3).cerrados.map((c) => c.origen)));
    // 🔔 el aviso de cada día, en palabras
    const av3 = A.nuevoDiaAviso(3, 5, false), av7 = A.nuevoDiaAviso(7, 7, true), av7n = A.nuevoDiaAviso(7, 7, false);
    ok(A.nuevoPremioTexto(['cofre', 1]) === 'un Flight case' && A.nuevoPremioTexto(['drop', 1]) === 'un Dragón Drop'
      && /Ya tienes abierto el día 4: Tu Pase/.test(av3.cuerpo) && /Buena Gente/.test(av3.cuerpo)
      && /Caja del Nuevo/.test(av7.cuerpo) && /Novato de Oro/.test(av7.cuerpo) && /te faltan/i.test(av7n.cuerpo) && A.nuevoDiaAviso(8, 8, false) === null,
      'el aviso de un día: qué ganó y qué abre (mañana, o ya abierto si se pone al día); el 7, la Caja', JSON.stringify([av3, av7, av7n]));
    // pasada la semana, no paga nada más
    o.sql.exec('UPDATE nuevo SET desde = ? WHERE quien = ?', ahora - 9 * 86400000, N);
    const antes = o.sql.exec('SELECT COUNT(*) AS n FROM tienda').toArray()[0].n;
    r = o.nuevoDe({ quien: N, v: true });
    ok(r.pista.fin && o.sql.exec('SELECT COUNT(*) AS n FROM tienda').toArray()[0].n === antes, 'pasados los siete días, ya no paga');
    ok(A.NUEVO_PISTA.length === 7 && A.NUEVO_PISTA[6][1][0] === 'caja', 'son siete días y el último da la Caja del Nuevo');
  }
}

// ── 🎁 LOS REFERIDOS (17/11/2026): quién cuenta, qué se paga, el tope de 10 y el cambio de temporada ──────────────
{
  const P = A.refPuede;
  const base = { quien: '555555555555555555', de: 'ana', activo: true, nuevo: true, edad: 400 };
  ok(P(base) === '' && P(Object.assign({}, base, { de: 'A NA' })) === 'faltan_datos' && P(Object.assign({}, base, { activo: false })) === 'link_vencido'
    && P(Object.assign({}, base, { propio: true })) === 'propio' && P(Object.assign({}, base, { ya: true })) === 'ya'
    && P(Object.assign({}, base, { v: true })) === 'no_nuevo' && P(Object.assign({}, base, { nuevo: false })) === 'no_nuevo'
    && P(Object.assign({}, base, { edad: 3 })) === 'cuenta_nueva' && P(Object.assign({}, base, { lleno: true })) === 'lleno',
  'refPuede: link abierto, no es uno mismo, no estaba, es nuevo de verdad, cuenta de 30 días y el tope sin llenar');
  ok(A.REF_MAX === 10 && A.REF_TRACK[A.REF_TRACK.length - 1][0] === A.REF_MAX && A.REF_TRACK.at(-1)[1][0][0] === 'marco'
    && A.MARCOS.includes(A.REF_TRACK.at(-1)[1][0][1]) && A.refPremioTexto(['drop', 2]) === '2 Dragón Drops',
  'el track termina en el tope (10) con el marco, y el marco existe en MARCOS');
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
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
    const env = { KV: { get: async () => null }, TEMPORADA: 't1' };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() }, env);
    await new Promise((r) => setTimeout(r, 5));
    const ANA = '444444444444444444', NUEVO = '555555555555555555', BEA = '666666666666666666';
    const JOVEN = ((BigInt(Date.now() - 1420070400000 - 86400000)) << 22n).toString();
    const otros = Array.from({ length: 11 }, (_, i) => String(600000000000000000n + BigInt(i) * 1000n));
    const pase = (miembros) => {
      o.guardar('pase', { cfg: { temp: 't1', niveles: 3, umbrales: [300, 600, 900], diarias: [], semanales: [['dra', 'Juega', '', 'dra', 1, 500]],
        temporada: [], premios: [] }, sem: [['s1', 0, 9e12]], miembros, hechas: {} });
      o.guardar('pase_v', 'v' + miembros.length);
    };
    pase([ANA, NUEVO].concat(otros));
    const tienda = (q) => sql.exec('SELECT id, monto FROM tienda WHERE quien = ? ORDER BY id', q).toArray();
    const cumplir = (q) => { sql.exec('INSERT OR IGNORE INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, ?, ?, ?, ?)', q, 't1', 's1', 'dra', Date.now()); o.pxpOlvidar(); o.refRevisar(q); };
    ok(o.refMio({ quien: ANA, k: '', accion: 'activar' }).error === 'sin_verificar' && !o.refLinkPublico('ana').activo,
      'sin verificar no hay link');
    const m = o.refMio({ quien: ANA, k: 'ana', accion: 'activar' });
    ok(m.ok && m.activo && m.k === 'ana' && m.hechos === 0 && o.refLinkPublico('ana').activo, 'Ana activa su link de esta temporada');
    ok(o.refLlegue({ quien: ANA, de: 'ana' }).error === 'propio' && o.refLlegue({ quien: JOVEN, de: 'ana' }).error === 'cuenta_nueva'
      && o.refLlegue({ quien: NUEVO, de: 'ana', v: true }).error === 'no_nuevo' && o.refLlegue({ quien: NUEVO, de: 'nadie' }).error === 'link_vencido',
    'no cuenta: su propio link, una cuenta de Discord de ayer, alguien ya verificado ni un link cerrado');
    ok(o.refLlegue({ quien: NUEVO, de: 'ana' }).ok && o.refLlegue({ quien: NUEVO, de: 'ana' }).ya
      && o.refMio({ quien: ANA, accion: 'ver' }).lista.length === 1 && !tienda(NUEVO).length,
    'el nuevo queda anotado una vez y todavía no paga nada');
    // 🔎 QUÉ LE FALTA A CADA UNO, POR SEPARADO (19/11/2026, Dlx: «la persona que invité me dice que ya se verificó»)
    const p0 = o.refMio({ quien: ANA, accion: 'ver' }).lista[0];
    ok(p0 && !p0.cumple && p0.v === true && p0.xp === 0 && p0.meta === 300,
      'todavía no cuenta y se ve por qué: ya es miembro (v) y lleva 0 de 300 XP para el nivel 1', JSON.stringify(p0));
    const SINV = '777777777777777777';
    o.refLlegue({ quien: SINV, de: 'ana' });
    const ps = o.refMio({ quien: ANA, accion: 'ver' }).lista.find((x) => !x.cumple && !x.v);
    ok(ps && ps.v === false && ps.xp === undefined && ps.k === undefined,
      'quien todavía no se verificó: sin XP y sin decir quién es (todavía no es de la Liga)', JSON.stringify(ps));
    // 🔁 cumplió y nadie lo revisó (el aviso de la Tarea se perdió): mirar la página lo cuenta
    sql.exec('INSERT OR IGNORE INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, ?, ?, ?, ?)', NUEVO, 't1', 's1', 'dra', Date.now());
    o.pxpOlvidar();
    const ya = o.refMio({ quien: ANA, accion: 'ver' });
    ok(ya.hechos === 1 && tienda(NUEVO).some((t) => t.id === 'refb:' + NUEVO && t.monto === 500)
      && tienda(ANA).some((t) => t.id === 'ref:' + ANA + ':' + NUEVO && t.monto === 250)
      && o.paseXP(ANA, o.paseDatos().cfg) === 150 && sql.exec('SELECT COUNT(*) AS n FROM drops WHERE quien = ?', ANA).toArray()[0].n === 1,
    'con el nivel 1 cuenta: 500 al nuevo; a Ana 250, 150 XP del Pase y el Dragón Drop de la primera meta', JSON.stringify(ya));
    cumplir(NUEVO);
    ok(tienda(ANA).filter((t) => t.id.startsWith('ref:')).length === 1, 'cumplir de nuevo no paga dos veces');
    for (const q of otros.slice(0, 9)) { o.refLlegue({ quien: q, de: 'ana' }); cumplir(q); }
    const diez = o.refMio({ quien: ANA, accion: 'ver' });
    ok(diez.hechos === 10 && sql.exec('SELECT marco FROM marcos WHERE quien = ?', ANA).toArray().map((r) => r.marco).join() === 't1:embajador'
      && o.titulosNuevo(ANA).includes('Reclutador') && tienda(ANA).some((t) => t.id === 'refm:' + ANA + ':5' && t.monto === 1500)
      && sql.exec('SELECT COUNT(*) AS n FROM drops WHERE quien = ?', ANA).toArray()[0].n === 3
      && o.paseXP(ANA, o.paseDatos().cfg) === 1500 && o.refLlegue({ quien: otros[9], de: 'ana' }).error === 'lleno',
    'a los 10: el marco Embajador, el título Reclutador, los 1.500 de la meta 5, tres drops, 1.500 XP; el 11 ya no entra', JSON.stringify(diez).slice(0, 300));
    // 🔟 con el talonario lleno, quien llegó antes sigue en la lista sin contar, y `hechos` llega al tope: la página lo dice
    // en vez de prometer «cuenta en un momento» (la revisión del 19/11/2026)
    const pl = diez.lista.find((x) => !x.cumple);
    ok(diez.hechos === diez.max && pl && pl.cumple === false && !tienda(SINV).some((t) => t.id === 'refb:' + SINV),
      'con los 10 completos, el que llegó antes queda en la lista sin contar y sin la bienvenida, y `hechos` llega al tope', JSON.stringify(pl));
    // ✨ y los títulos que no son del Pase se ponen, cada uno en su carta (Dlx: «arregla lo de los títulos de novato»)
    sql.exec('INSERT INTO nuevo_titulo (quien, titulo, t) VALUES (?, ?, ?)', ANA, 'Novato de Oro', Date.now());
    const tm = o.tagsMios(ANA);
    ok(o.tagElige({ quien: ANA, carta: 'temporada', tag: 'pase:Reclutador' }).ok && o.tagElige({ quien: ANA, carta: 'temporada', tag: 'pase:Novato de Oro' }).ok
      && o.tagElige({ quien: ANA, carta: 'competitivo', tag: 'pase:Novato de Oro' }).error === 'ese título va en otra carta'
      && o.tagElige({ quien: ANA, carta: 'temporada', tag: 'pase:Garra Dorada' }).error === 'no lo tienes'
      && tm.titulo_carta['Garra Dorada'] === 'competitivo' && tm.titulo_de['Novato de Oro'] === 'nuevo' && tm.titulo_de.Reclutador === 'ref',
    'los títulos de nuevos, de drops y de referidos dicen su carta: Reclutador y Novato de Oro van en la Temporada, no en otra');
    o.refMio({ quien: BEA, k: 'bea', accion: 'activar' });
    env.TEMPORADA = 't2';
    ok(!o.refLinkPublico('ana').activo && sql.exec('SELECT quien FROM ref_link ORDER BY quien').toArray().map((r) => r.quien).join() === ANA,
      'en la T2 el link de la T1 se cierra; el de Bea, que no trajo a nadie, se borra; el de Ana queda (trajo gente)');
  } else console.log('  ⓘ sin node:sqlite: los referidos no se prueban sobre el objeto');
}

// ── 🛍️ LA TIENDA (17/11/2026, bot/tienda.js): cerrada salvo para el dueño, comprar, deshacer una vez, ponerse, Premium,
// la vitrina, las colecciones con su premio, las ediciones de 10, lo gratis, regalar (tope, aceptar, rechazar, vencer),
// la lista, los precios que nunca suben y la diferencia cuando bajan, y el drop del día. Con un catálogo de MUESTRA: el de
// verdad no vive en el repo
{
  console.log('\n🛍️ la Tienda');
  const TI = await import('./tienda.js');
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (!DatabaseSync) {
    console.log('  ⓘ sin node:sqlite: la Tienda no se prueba sobre el objeto');
  } else {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    const H = { DUENO: A.DUENO, diaET: A.diaET, rangoDiaET: A.rangoDiaET, semanaDeDia: A.semanaDeDia, claveValida: A.claveValida };
    const ANA = '400000000000000001', BEA = '400000000000000002', CAR = '400000000000000003';
    const INI = 200000;
    for (const [q, k, ev] of [[ANA, 'ana', 4], [BEA, 'bea', 0], [CAR, 'car', 2]]) {
      sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, ?)', q, 'T1', k, ev);
    }
    const ahora = Date.now();
    const cat = {
      abierta: false, temp: 'T1', precios: [1000, 2000, 5000, 10000, 20000, 50000],
      desc: { prem: 0.5, col: 0.5, col_prem: 0.4 }, regalos_semana: 3, regalo_dias: 14, deshacer_h: 24, baja_dias: 14,
      piezas: {
        X1: { c: 'aro', r: 1 }, X2: { c: 'aro', r: 3, t: ['prem'] }, X3: { c: 'deco', r: 1, t: ['rot'] },
        X4: { c: 'deco', r: 1, t: ['rot'] }, F1: { c: 'fp', r: 1 }, F2: { c: 'fv', r: 1 }, F3: { c: 'fe', r: 1 },
        P1: { c: 'aro', r: 2, t: ['col'] }, N1: { c: 'carta', r: 5, t: ['num'] }, G1: { c: 'deco', r: 1, t: ['gratis'] },
        S1: { c: 'serv', r: 2 },
      },
      vitrina: { ids: ['X3', 'X1'], hasta: ahora + 7 * 86400000 },
      colecciones: { C1: { n: 'Calle', piezas: ['F1', 'F2', 'F3'], premio: 'P1' } },
      ediciones: { N1: { venta: ahora - 1000, cierra: ahora + 86400000, copias: 3 } },
      gratis: { G1: { desde: ahora - 1000, hasta: ahora + 86400000 } },
    };
    const acc = (q, k, d) => TI.tiendaAccion(o, Object.assign({ quien: q, de: k, inicial: INI, desde: 0 }, d), H);
    const mia = (q, k) => TI.tiendaMia(o, { quien: q, de: k, inicial: INI, desde: 0 }, H);
    const saldo = (q) => o.saldo(q, 0, INI);

    ok(!mia(ANA, 'ana').abierta && acc(ANA, 'ana', { accion: 'comprar', pieza: 'X1' }).error === 'cerrada',
      'sin catálogo no hay Tienda');
    ok(TI.catalogoGuardar(o, { catalogo: Object.assign({}, cat, { piezas: { BAD: { c: 'aro', r: 9 } } }) }).error === 'pieza',
      'un catálogo con una pieza rota no se guarda');
    ok(TI.catalogoGuardar(o, { catalogo: cat }).ok, 'el catálogo se guarda');
    // 🌎 las variantes (`g`): la cabeza tiene que existir, ser de la misma ranura y no ser variante de otra
    {
      const conG = (g, c = 'aro') => TI.catalogoValido(Object.assign({}, cat, { piezas: Object.assign({}, cat.piezas, { XP1: { c, r: 1, n: 'X', g } }) }));
      const v = conG('X1');
      ok(v && !v.error && v.piezas.XP1.g === 'X1' && !v.piezas.X1.g, 'una variante guarda de qué pieza es', JSON.stringify(v && v.piezas.XP1));
      ok(conG('ZZ9').error === 'pieza' && conG('X3').error === 'pieza' && conG('x-1').error === 'pieza',
        'y no se guarda si su cabeza no existe, es de otra ranura o no es un id');
      const inc = (g) => TI.catalogoValido(Object.assign({}, cat, { piezas: Object.assign({}, cat.piezas, { XV1: { c: 'aro', r: 3, n: 'X', t: ['inc'], g } }) }));
      // 🎚️ desde el 28/11/2026 de cualquier pieza, no sólo de una Premium o una edición (Dlx: «otras calidades pueden tener
      // lo mismo»); sin cabeza, no
      const sinG = TI.catalogoValido(Object.assign({}, cat, { piezas: Object.assign({}, cat.piezas, { XV1: { c: 'aro', r: 3, n: 'X', t: ['inc'] } }) }));
      ok(!inc('X2').error && !inc('X1').error && sinG.error === 'pieza' && TI.vendible(inc('X2'), 'XV1') === 'incluida' && TI.vendible(inc('X1'), 'XV1') === 'incluida',
        'una versión incluida es de cualquier pieza (también de una común de rareza baja), pide su cabeza y no se vende sola');
    }
    const ens = mia(A.DUENO, 'dlx');
    ok(!mia(ANA, 'ana').abierta && ens.ensayo && ens.cat && ens.cat.piezas.X1,
      'cerrada: la gente no la ve y el dueño la ensaya', JSON.stringify(mia(ANA, 'ana')));
    TI.catalogoGuardar(o, { catalogo: Object.assign({}, cat, { abierta: true }) });
    ok(mia(ANA, 'ana').abierta && acc(ANA, '', { accion: 'comprar', pieza: 'X1' }).error === 'verificate',
      'abierta: sin perfil verificado no se compra');
    // 🔔 con la vitrina que rota cada día, volver a subir el mismo catálogo no avisa a nadie ni reinicia la pelea
    {
      const rota = Object.assign({}, cat, { abierta: true, vitrina: Object.assign({}, cat.vitrina, { rota: 'dia' }) });
      o.sql.exec('INSERT OR IGNORE INTO tienda_deseo (quien, pieza, t) VALUES (?, ?, ?)', ANA, cat.vitrina.ids[0], ahora);
      TI.catalogoGuardar(o, { catalogo: rota });
      o.guardar('tienda_vit_desde', 5);
      const otra = TI.catalogoGuardar(o, { catalogo: rota });
      ok(otra.ok && !otra.avisos && Number(o.leer('tienda_vit_desde')) === 5, 'subir el mismo catálogo no avisa ni reinicia la vitrina', JSON.stringify(otra));
      o.sql.exec('DELETE FROM tienda_deseo WHERE quien = ?', ANA);
      TI.catalogoGuardar(o, { catalogo: Object.assign({}, cat, { abierta: true }) });
    }

    // comprar y deshacer
    let r = acc(ANA, 'ana', { accion: 'comprar', pieza: 'X1' });
    ok(r.ok && r.total === 2000 && saldo(ANA) === INI - 2000, 'comprar cobra el precio de su rareza', JSON.stringify(r));
    ok(acc(ANA, 'ana', { accion: 'comprar', pieza: 'X1' }).error === 'ya_la_tienes', 'no se compra dos veces');
    ok(mia(ANA, 'ana').yo.inv.find((x) => x.p === 'X1').deshacer, 'recién comprada, se puede deshacer');
    r = acc(ANA, 'ana', { accion: 'deshacer', pieza: 'X1' });
    ok(r.ok && r.vuelve === 2000 && saldo(ANA) === INI, 'deshacer devuelve lo que pagaste', JSON.stringify(r));
    acc(ANA, 'ana', { accion: 'comprar', pieza: 'X1' });
    ok(acc(ANA, 'ana', { accion: 'deshacer', pieza: 'X1' }).error === 'ya_deshecha', 'una vez por pieza: la segunda compra es definitiva');
    ok(acc(ANA, 'ana', { accion: 'poner', ranura: 'aro', pieza: 'X1' }).ok && mia(ANA, 'ana').yo.puesto.aro === 'X1'
      && acc(ANA, 'ana', { accion: 'poner', ranura: 'deco', pieza: 'X1' }).error === 'ranura', 'ponerse va en su ranura');

    // Premium, vitrina, gratis
    ok(acc(ANA, 'ana', { accion: 'comprar', pieza: 'X2' }).error === 'premium', 'lo sólo-Premium pide Premium');
    sql.exec('INSERT INTO pase_premium (quien, temp, desde, hasta) VALUES (?, ?, ?, NULL)', ANA, 'T1', ahora - 1000);
    let s0 = saldo(ANA);
    r = acc(ANA, 'ana', { accion: 'comprar', pieza: 'X2' });
    ok(r.ok && r.total === 5000 && saldo(ANA) === s0 - 5000, 'con Premium, su descuento (10.000 → 5.000 en la muestra)', JSON.stringify(r));
    // 🔴 el premium y los eventos se buscan con la temporada del Pase y de la racha, no con la del catálogo (26/11/2026:
    // el catálogo dice `t1` y en la T1 las tablas dicen «prueba», así que nadie era Premium para la Tienda y pagaba 10.000)
    {
      const DAN = '400000000000000009';
      const guardado = ['pase_v', 'pase', 'racha_cfg'].map((x) => [x, o.leer(x)]);
      o.guardar('pase_v', 'tienda-prueba');
      o.guardar('pase', { cfg: { temp: 'prueba', umbrales: [100], niveles: 1 }, sem: [], miembros: [], hechas: {} });
      o.guardar('racha_cfg', { temp: 'prueba' });
      sql.exec('INSERT INTO pase_premium (quien, temp, desde, hasta) VALUES (?, ?, ?, NULL)', DAN, 'prueba', ahora - 1000);
      sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, ?)', DAN, 'prueba', 'dan', 2);
      const yoD = mia(DAN, 'dan').yo, sD = saldo(DAN);
      const rD = acc(DAN, 'dan', { accion: 'comprar', pieza: 'X1' });
      ok(yoD.prem && yoD.jugo && rD.ok && rD.total === 1000 && saldo(DAN) === sD - 1000,
        'el Premium y lo jugado se leen con la temporada del Pase («prueba»), no con la del catálogo: la página y el cobro dicen 1.000',
        JSON.stringify([yoD.prem, yoD.jugo, rD]));
      // 💸 y lo que pagó de más un Premium antes del arreglo vuelve UNA vez (`sobrepagoPremium()`, 27/11/2026)
      const EVA = '400000000000000010';
      sql.exec('INSERT INTO pase_premium (quien, temp, desde, hasta) VALUES (?, ?, ?, NULL)', EVA, 'prueba', ahora - 5000);
      sql.exec("INSERT INTO tienda_inv (quien, pieza, origen, pagado, t, grupo) VALUES (?, 'X1', 'compra', 2000, ?, '')", EVA, ahora - 2000);
      const sE = saldo(EVA);
      const ver = TI.sobrepagoPremium(o, false, ahora), dev = TI.sobrepagoPremium(o, true, ahora), otra = TI.sobrepagoPremium(o, true, ahora);
      ok(ver.compras === 1 && ver.puntos === 1000 && saldo(EVA) === sE + 1000 && dev.devueltas === 1 && otra.devueltas === 0 && otra.ya === 1,
        'lo que pagó de más un Premium (2.000 en vez de 1.000) vuelve una sola vez, y la compra bien cobrada no cuenta',
        JSON.stringify([ver, dev, otra, saldo(EVA) - sE]));
      for (const [x, v] of guardado) { if (v === null) o.sql.exec('DELETE FROM estado WHERE k = ?', x); else o.guardar(x, v); if (o.estadoMem) o.estadoMem.delete(x); }
      o._pase = null;
    }
    ok(acc(ANA, 'ana', { accion: 'comprar', pieza: 'X4' }).error === 'no_esta' && acc(ANA, 'ana', { accion: 'comprar', pieza: 'X3' }).ok,
      'lo de rotación se vende sólo mientras está en la vitrina');
    s0 = saldo(ANA);
    ok(acc(ANA, 'ana', { accion: 'comprar', pieza: 'G1' }).ok && saldo(ANA) === s0 && acc(ANA, 'ana', { accion: 'deshacer', pieza: 'G1' }).error === 'no_se_puede',
      'lo gratis no cobra y no se deshace');
    ok(acc(ANA, 'ana', { accion: 'comprar', pieza: 'P1' }).error === 'premio', 'el premio de una colección no se vende');

    // colecciones: con descuento sobre lo que falta (otro con Premium), el premio al completarla, y deshacer la compra junta entera
    s0 = saldo(BEA);
    r = acc(BEA, 'bea', { accion: 'comprar', pieza: 'F1' });
    r = acc(BEA, 'bea', { accion: 'comprar-col', col: 'C1' });
    ok(r.ok && r.total === 2000 && r.colecciones.includes('C1') && saldo(BEA) === s0 - 2000 - 2000,
      'la colección cobra con descuento lo que falta (2 × 2.000 → 2.000 en la muestra) y da su premio', JSON.stringify(r));
    let yo = mia(BEA, 'bea').yo;
    ok(yo.inv.some((x) => x.p === 'P1' && x.o === 'coleccion') && yo.colecciones.C1.completa, 'el premio queda en el Inventario');
    r = acc(BEA, 'bea', { accion: 'deshacer', pieza: 'F2' });
    yo = mia(BEA, 'bea').yo;
    ok(r.ok && r.vuelve === 2000 && r.piezas.length === 2 && !yo.inv.some((x) => x.p === 'P1') && !yo.colecciones.C1.completa,
      'deshacer una pieza de la colección deshace la compra junta y se lleva el premio', JSON.stringify(r));
    s0 = saldo(ANA);
    r = acc(ANA, 'ana', { accion: 'comprar-puesto', piezas: ['F1', 'F2', 'F3'] });
    ok(r.ok && r.total === 2400 && saldo(ANA) === s0 - 2400 && mia(ANA, 'ana').yo.puesto.fp === 'F1',
      'comprar lo puesto: si completa una colección, se cobra como colección (con Premium: 6.000 → 2.400) y queda puesto', JSON.stringify(r));
    ok(acc(ANA, 'ana', { accion: 'deshacer', pieza: 'F1' }).error === 'usada', 'lo que te pusiste ya no se deshace');

    // ediciones de 10
    ok(acc(BEA, 'bea', { accion: 'comprar', pieza: 'N1' }).error === 'no_jugaste', 'una edición es para quien jugó en la temporada');
    r = acc(ANA, 'ana', { accion: 'comprar', pieza: 'N1' });
    ok(r.ok && r.numero === 2 && r.total === 50000, 'la primera que se vende es la #2 (la #1 es del campeón), sin descuento Premium', JSON.stringify(r));
    ok(acc(ANA, 'ana', { accion: 'deshacer', pieza: 'N1' }).error === 'no_se_puede', 'una numerada no se deshace');
    ok(acc(CAR, 'car', { accion: 'comprar', pieza: 'N1' }).numero === 3, 'la siguiente, la #3');
    sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, ?)', '400000000000000004', 'T1', 'dia', 1);
    ok(acc('400000000000000004', 'dia', { accion: 'comprar', pieza: 'N1' }).error === 'agotada', 'con todas vendidas, agotada');
    ok(acc(ANA, 'ana', { accion: 'num-campeon', pieza: 'N1', para: CAR }).error === 'no'
      && acc(A.DUENO, 'dlx', { accion: 'num-campeon', pieza: 'N1', para: BEA }).ok
      && mia(BEA, 'bea').cat.ediciones.N1.duenos[0][0] === 1, 'la #1 la da el dueño, al campeón');

    // regalar
    ok(acc(BEA, 'bea', { accion: 'regalar', pieza: 'X1', para: 'ana' }).error === 'no_jugaste', 'para regalar hay que haber jugado');
    ok(acc(ANA, 'ana', { accion: 'regalar', pieza: 'N1', para: 'car' }).error === 'no_se_regala'
      && acc(ANA, 'ana', { accion: 'regalar', pieza: 'X2', para: 'car' }).error === 'no_se_regala', 'las numeradas y lo Premium no se regalan');
    ok(acc(ANA, 'ana', { accion: 'regalar', pieza: 'X1', para: 'nadie' }).error === 'no_verificado', 'sólo a un perfil que existe');
    s0 = saldo(ANA);
    r = acc(ANA, 'ana', { accion: 'regalar', pieza: 'X1', para: 'car', msg: 1 });
    ok(r.ok && saldo(ANA) === s0 - 1000, 'regalar cobra al que regala (con su Premium: 2.000 → 1.000)', JSON.stringify(r));
    const reg = mia(CAR, 'car').yo.regalos[0];
    ok(reg && reg.de === 'ana' && reg.msg === '¡Felicitaciones!', 'le llega a quien lo recibe, con quién y el mensaje', JSON.stringify(reg));
    ok(acc(CAR, 'car', { accion: 'regalo', id: reg.id, si: false }).ok && saldo(ANA) === s0, 'si lo rechaza, vuelven los Puntos');
    r = acc(ANA, 'ana', { accion: 'regalar', pieza: 'X1', para: 'car' });
    ok(acc(CAR, 'car', { accion: 'regalo', id: r.id, si: true }).ok && mia(CAR, 'car').yo.inv.some((x) => x.p === 'X1' && x.o === 'regalo'),
      'si lo acepta, es suyo');
    ok(acc(ANA, 'ana', { accion: 'regalar', pieza: 'X1', para: 'car' }).error === 'ya_lo_tiene', 'lo que ya tiene no se regala');
    s0 = saldo(ANA);
    r = acc(ANA, 'ana', { accion: 'regalar', pieza: 'X3', para: 'car' });
    sql.exec('UPDATE tienda_regalo SET fin = ? WHERE id = ?', ahora - 1, r.id);
    ok(TI.vencerRegalos(o) === 1 && saldo(ANA) === s0, 'a los 14 días sin respuesta, vuelve solo');
    ok(acc(ANA, 'ana', { accion: 'regalar', pieza: 'X3', para: 'car' }).error === 'tope', 'tres por semana');
    sql.exec('DELETE FROM tienda_regalo');
    sql.exec('DELETE FROM tienda_inv WHERE quien = ? AND pieza = ?', CAR, 'F1');
    s0 = saldo(ANA);
    r = acc(ANA, 'ana', { accion: 'regalar', col: 'C1', para: 'car' });
    ok(r.ok && saldo(ANA) === s0 - 2400, 'una colección regalada cobra lo que le falta a quien la recibe (con el Premium de quien regala)', JSON.stringify(r));

    // la lista
    ok(acc(BEA, 'bea', { accion: 'deseo', pieza: 'X4' }).ok && acc(BEA, 'bea', { accion: 'deseo-publico', si: true }).ok
      && mia(BEA, 'bea').yo.deseos.includes('X4') && mia(BEA, 'bea').yo.deseo_publico, 'la lista, y mostrarla en el perfil');

    // los precios nunca suben; si bajan, vuelve la diferencia
    const sube = JSON.parse(JSON.stringify(Object.assign({}, cat, { abierta: true })));
    sube.piezas.X1.r = 2;
    ok(TI.catalogoGuardar(o, { catalogo: sube }).error === 'sube', 'un catálogo que sube un precio no se guarda');
    const baja = JSON.parse(JSON.stringify(Object.assign({}, cat, { abierta: true })));
    baja.piezas.X3.r = 0;
    baja.vitrina.ids = ['X3', 'X4'];
    s0 = saldo(ANA);
    r = TI.catalogoGuardar(o, { catalogo: baja });
    ok(r.ok && r.devueltos >= 1 && saldo(ANA) === s0 + Math.round(1000 * (2000 - 1000) / 2000),
      'si una pieza baja, quien la compró hace poco recibe la diferencia (en proporción a lo que pagó)', JSON.stringify(r));
    ok(r.avisos >= 1, 'y la lista avisa lo que entra en la vitrina');

    // ⚔️ la pelea de la vitrina (21/11/2026): las dos que rotan, con sus ♡ y compras de verdad, sin voto
    const pe = TI.tiendaMia(o, { quien: '' }, H).cat.pelea;
    ok(pe && pe.ids.join() === 'X4,X3' && pe.cuenta.X4[0] >= 1 && pe.gana === 'X4',
      'la pelea: las dos que rotan, la de rareza más alta primero, y gana la de más ♡ y compras', JSON.stringify(pe));
    const cp = { precios: [1, 2, 3], piezas: { A: { c: 'aro', r: 2, n: 'Eq', t: ['rot'] }, B: { c: 'carta', r: 2, n: 'Eq', t: ['rot'] },
      C: { c: 'deco', r: 1, n: 'Spray', t: ['rot'] }, D: { c: 'aro', r: 1, n: 'Cinta', t: ['rot'] } } };
    ok(TI.rivales(cp, ['A', 'B', 'C', 'D']).join() === 'A,D' && !TI.rivales(cp, ['A']) && TI.rivales(cp, ['A', 'B']) === null,
      'su rival: de la misma ranura si se puede, y nunca una que se llama igual');
    ok(TI.ganaPelea(cp, ['A', 'D'], { A: [1, 0], D: [0, 1] }) === 'D' && TI.ganaPelea(cp, ['A', 'D'], { A: [0, 0], D: [0, 0] }) === 'A',
      'empatadas, gana la de más compras; si no, la más fuerte');

    // el drop del día
    ok(acc(BEA, 'bea', { accion: 'drop' }).error === 'no_miembro', 'el drop del día es de los Miembros de DRA');
    r = acc(A.DUENO, 'dlx', { accion: 'drop' });
    ok(r.ok && acc(A.DUENO, 'dlx', { accion: 'drop' }).error === 'ya', 'uno por día', JSON.stringify(r));

    // 🎁 los regalos de la vitrina (25/11/2026): uno por pieza, se abren gratis, lo que sale queda guardado y se compra
    {
      // 🚪 lo que la Tienda lee de cada pedido tiene que pasar por la puerta del Worker (8.38: `i` y `dia` no pasaban, y
      // abrir un regalo de verdad contestaba «ya no está» aunque estas pruebas, que llaman a la Tienda directo, dieran bien)
      {
        const fs = await import('node:fs');
        const src = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
        const lee = new Set([...src('./tienda.js').matchAll(/\bd\.([a-z_]+)/g)].map((m) => m[1]));
        // los que llegan por otra puerta (el catálogo, el arte y la persona de soporte —`k` de `tiendaDe()`—, con la clave
        // del ciclo) o los pone el Worker mismo
        for (const x of ['catalogo', 'arte', 'forzar', 'prem', 'col_prem', 'quien', 'de', 'inicial', 'desde', 'k']) lee.delete(x);
        const m = /const c = \{ (accion: d\.accion[^}]*)\};/.exec(src('./avisos.js'));
        const pasa = new Set(m ? [...m[1].matchAll(/([a-z_]+): d\./g)].map((x) => x[1]) : []);
        const faltan = [...lee].filter((x) => !pasa.has(x));
        ok(m && !faltan.length, 'todo lo que la Tienda lee de un pedido pasa por la puerta del Worker', faltan.join(', '));
      }
      const cv = TI.catalogoValido(Object.assign({}, baja, { abierta: true }));
      const dia = A.diaET(Date.now());
      const tirar = (q, i, miembro) => TI.tiradaRegalo(cv, 'fija', q, dia, i, new Set(), false, miembro);
      const N = 6000, cuenta = { gratis: 0, drop: 0, pdt: 0, pieza: 0 };
      let precioMal = 0, descMal = 0, otra = 0;
      for (let n = 0; n < N; n++) {
        const t = tirar('q' + n, n % 2, true);
        cuenta[t.k]++;
        if (t.k === 'pieza') {
          if (t.precio % 50 || t.precio >= t.base || t.precio < 50) precioMal++;
          if (t.desc < 10 || t.desc > 50 || t.desc % 5) descMal++;
          if (t.p !== cv.vitrina.ids[n % 2]) otra++;
        }
      }
      ok(cuenta.gratis / N > 0.012 && cuenta.gratis / N < 0.03 && cuenta.drop / N > 0.03 && cuenta.drop / N < 0.05
        && cuenta.pdt / N > 0.045 && cuenta.pdt / N < 0.075 && cuenta.pieza / N > 0.85,
        'las chances: gratis ~2 %, Drop ~4 %, Puntos ~6 %, el resto la pieza con descuento', JSON.stringify(cuenta));
      ok(!precioMal && !descMal && otra / cuenta.pieza > 0.4 && otra / cuenta.pieza < 0.6,
        'con descuento: de 10 a 50 %, de a 50 Puntos y más barata; la mitad de las veces la de ese lugar (28/11/2026: REGALO_OTRA 0.5)', JSON.stringify({ precioMal, descMal, otra }));
      let dropSin = 0;
      for (let n = 0; n < 3000; n++) if (tirar('q' + n, 0, false).k === 'drop') dropSin++;
      ok(!dropSin, 'quien no es Miembro de DRA nunca recibe un Drop (le salen Puntos)');
      ok(JSON.stringify(tirar('igual', 1, true)) === JSON.stringify(tirar('igual', 1, true))
        && TI.tiradaRegalo(cv, 'otra', 'igual', dia, 1, new Set(), false, true).k !== undefined, 'la misma tirada da lo mismo');

      o.guardar('tienda_sal', 'fija');
      const busca = (k, i) => { for (let n = 0; n < 4000; n++) { const q = '5000000000000' + String(n).padStart(5, '0'); if (tirar(q, i, false).k === k) return q; } return ''; };
      const QP = busca('pieza', 0), QG = busca('gratis', 1), QT = busca('pdt', 0);
      const yo = TI.tiendaMia(o, { quien: QP, de: 'qp', inicial: INI, desde: 0 }, H).yo;
      ok(yo && yo.regalos_dia && yo.regalos_dia.n === 2 && !Object.keys(yo.regalos_dia.ab).length,
        'dos piezas en la vitrina, dos regalos cerrados (lo que tienen adentro no sale)', JSON.stringify(yo && yo.regalos_dia));
      ok(acc(QP, 'qp', { accion: 'regalo-abrir', i: 2 }).error === 'regalo' && acc(QP, '', { accion: 'regalo-abrir', i: 0 }).error === 'verificate',
        'sólo los regalos que hay, y con perfil verificado');
      // ✅ un Miembro de DRA SIN perfil en la Lista (sin `d:`) también está verificado (27/11/2026): la vitrina le decía
      // «Primero verifícate» y el drop del día, en la misma página, se le abría. Es la regla de `paseDatos().miembros`
      {
        const QM = '500000000000088888', pd0 = o.paseDatos;
        const pdM = pd0.call(o);
        o.paseDatos = () => Object.assign({}, pdM, { miembros: new Set([...pdM.miembros, QM]) });
        try {
          const rm = acc(QM, '', { accion: 'regalo-abrir', i: 0 });
          const ym = TI.tiendaMia(o, { quien: QM, de: '', inicial: INI, desde: 0 }, H).yo;
          ok(rm.ok && rm.oferta && ym.verificado && !TI.tiendaMia(o, { quien: '500000000000077777', de: '', inicial: INI, desde: 0 }, H).yo.verificado,
            'un Miembro de DRA sin perfil abre los regalos de la vitrina (y la Tienda lo ve verificado); quien no es Miembro, no', JSON.stringify(rm));
        } finally { o.paseDatos = pd0; }
      }
      const s0 = saldo(QP);
      r = acc(QP, 'qp', { accion: 'regalo-abrir', i: 0 });
      const r2 = acc(QP, 'qp', { accion: 'regalo-abrir', i: 0 });
      ok(r.ok && r.oferta.k === 'pieza' && r2.ya && JSON.stringify(r2.oferta) === JSON.stringify(r.oferta) && saldo(QP) === s0,
        'abrir es gratis y abrir de nuevo no vuelve a tirar', JSON.stringify([r, r2]));
      const of = r.oferta;
      ok(acc(QP, 'qp', { accion: 'regalo-comprar', i: 0, dia: '2020-01-01' }).error === 'vencido', 'la oferta de otro día ya no vale');
      r = acc(QP, 'qp', { accion: 'regalo-comprar', i: 0, dia });
      const inv = sql.exec('SELECT origen, pagado FROM tienda_inv WHERE quien = ? AND pieza = ?', QP, of.p).toArray()[0];
      ok(r.ok && r.total === of.precio && saldo(QP) === s0 - of.precio && inv && inv.origen === 'compra' && inv.pagado === of.precio
        && acc(QP, 'qp', { accion: 'regalo-comprar', i: 0 }).error === 'ya_la_tienes',
        'comprar la oferta cobra el precio con descuento, una sola vez', JSON.stringify([r, of, inv]));
      const ab = TI.tiendaMia(o, { quien: QP, de: 'qp', inicial: INI, desde: 0 }, H).yo.regalos_dia.ab;
      ok(ab[0] && ab[0].usado && !ab[1], 'y queda abierto y usado; el otro, cerrado');
      r = acc(QP, 'qp', { accion: 'deshacer', pieza: of.p });
      ok(r.ok && saldo(QP) === s0, 'se deshace como cualquier compra y vuelve lo que pagaste', JSON.stringify(r));

      r = acc(QG, 'qg', { accion: 'regalo-abrir', i: 1 });
      const ig = r.oferta && sql.exec('SELECT origen, pagado FROM tienda_inv WHERE quien = ? AND pieza = ?', QG, r.oferta.p).toArray()[0];
      ok(QG && r.ok && r.oferta.k === 'gratis' && r.oferta.usado && ig && ig.origen === 'regalo-dia' && ig.pagado === 0
        && acc(QG, 'qg', { accion: 'deshacer', pieza: r.oferta.p }).error === 'no_se_puede',
        'la gratis queda tuya al abrir, sin cobrar y sin deshacer', JSON.stringify([QG, r, ig]));
      const t0 = saldo(QT);
      r = acc(QT, 'qt', { accion: 'regalo-abrir', i: 0 });
      ok(QT && r.ok && r.oferta.k === 'pdt' && saldo(QT) === t0 + r.oferta.n && acc(QT, 'qt', { accion: 'regalo-abrir', i: 0 }).ya
        && saldo(QT) === t0 + r.oferta.n, 'los Puntos se suman al abrir, una vez', JSON.stringify(r));
      // 👑 una versión incluida (25/11/2026): se la pone quien tiene su pieza, y sola no se compra
      const conV = JSON.parse(JSON.stringify(Object.assign({}, baja, { abierta: true })));
      conV.piezas.XV1 = { c: 'aro', r: 3, n: 'X · versión', t: ['inc'], g: 'X2' };
      ok(TI.catalogoGuardar(o, { catalogo: conV }).ok, 'un catálogo con una versión incluida se guarda');
      const QV = '500000000000099999';
      const sin = acc(QV, 'qv', { accion: 'poner', ranura: 'aro', pieza: 'XV1' });
      sql.exec("INSERT INTO tienda_inv (quien, pieza, origen, pagado, t, grupo) VALUES (?, 'X2', 'compra', 1, ?, '')", QV, Date.now());
      const con = acc(QV, 'qv', { accion: 'poner', ranura: 'aro', pieza: 'XV1' });
      ok(sin.error === 'no_la_tienes' && con.ok && acc(QV, 'qv', { accion: 'comprar', pieza: 'XV1' }).error === 'incluida',
        'la versión se la pone quien tiene la pieza, y sola no se vende', JSON.stringify([sin, con]));
      const invV = TI.tiendaMia(o, { quien: QV, de: 'qv', inicial: INI, desde: 0 }, H).yo.inv.find((x) => x.p === 'XV1');
      ok(invV && invV.o === 'incluida' && !invV.deshacer && invV.pagado === 0, 'y en su inventario aparece como incluida', JSON.stringify(invV));
      TI.catalogoGuardar(o, { catalogo: Object.assign({}, baja, { abierta: true }) });
      // 🎨 los fondos del día con la IA, APAGADOS (22/12/2026, Dlx: «la idea era simplemente generar unos, no generar como 100»):
      // a la hora de siempre no pide ni guarda nada
      {
        const pedidos = [], puestos = [];
        o.env.AI = { run: async (m) => { pedidos.push(m); return new Blob([new Uint8Array([1])]).stream(); } };
        o.env.CARTAS = { put: async (k) => { puestos.push(k); } };
        o.guardar('fondos_ia', null);
        const r = await o.fondosIA(Date.UTC(2026, 11, 22, 23, 30));
        ok(A.FIA_POR_DIA === 0 && r === null && !pedidos.length && !puestos.length && !o.leer('fondos_ia'),
          'los fondos del día están apagados: ni pide, ni guarda, ni marca el día', JSON.stringify({ r, pedidos, puestos }));
        delete o.env.AI; delete o.env.CARTAS;
      }
    }

    // el arte: cerrada, sólo el dueño; con la misma versión no se manda de nuevo
    TI.catalogoGuardar(o, { catalogo: Object.assign({}, baja, { abierta: false }) });
    ok(TI.arteGuardar(o, { arte: { v: 'abc123', css: '.ta-raiz{}', p: { X1: { v: '<span class="ta-x"></span>' } } } }).ok
      && TI.arteGuardar(o, { arte: { v: 'zz', css: '', p: {} } }).error === 'arte', 'el arte se guarda con su versión');
    ok(TI.arteMio(o, { quien: ANA }, H).error === 'cerrada' && TI.arteMio(o, { quien: A.DUENO }, H).p.X1
      && TI.arteMio(o, { quien: A.DUENO, v: 'abc123' }, H).igual && mia(A.DUENO, 'dlx').arte_v === 'abc123',
      'cerrada, el arte sólo lo recibe el dueño; con la misma versión, no se manda de nuevo');
    TI.catalogoGuardar(o, { catalogo: Object.assign({}, baja, { abierta: true }) });
    ok(!!TI.arteMio(o, { quien: ANA }, H).p, 'abierta, lo recibe cualquiera');

    // sin cuenta (la página pide `anon`): el catálogo sin nada de nadie, el arte también; cerrada, nada
    r = TI.tiendaMia(o, { quien: '' }, H);
    ok(r.ok && r.abierta && r.cat && r.cat.piezas.X1 && !r.yo && !!TI.arteMio(o, { quien: '' }, H).p,
      'abierta, sin cuenta se ve el catálogo y el arte, sin billetera ni nada de nadie');
    TI.catalogoGuardar(o, { catalogo: Object.assign({}, baja, { abierta: false }) });
    ok(!TI.tiendaMia(o, { quien: '' }, H).cat && TI.arteMio(o, { quien: '' }, H).error === 'cerrada', 'cerrada, sin cuenta no sale nada');

    // lo que sale «pronto»: se ve y no se vende; cuando se le saca la marca, la lista avisa
    const pr = JSON.parse(JSON.stringify(Object.assign({}, baja, { abierta: true })));
    pr.piezas.X2.t = ['pronto'];
    ok(TI.catalogoGuardar(o, { catalogo: pr }).ok && TI.vendible(TI.catalogoValido(pr), 'X2') === 'pronto'
      && acc(BEA, 'bea', { accion: 'comprar', pieza: 'X2' }).error === 'pronto', 'lo marcado «pronto» se ve y no se vende');
    acc(BEA, 'bea', { accion: 'deseo', pieza: 'X2', si: true });
    pr.piezas.X2.t = [];
    r = TI.catalogoGuardar(o, { catalogo: pr });
    ok(r.ok && r.avisos >= 1 && sql.exec("SELECT 1 AS x FROM bandeja WHERE clave LIKE 'tdeseo:X2:sale%'").toArray().length >= 1,
      'cuando deja de ser «pronto», la campana le avisa a quien la tenía en su lista', JSON.stringify(r));

    // 👀 la tanda 3: lo que cada uno tiene puesto viaja por clave (nunca por cuenta) y el arte liviano, sin las vistas previas
    sql.exec("INSERT OR REPLACE INTO tienda_puesto (quien, ranura, pieza, t) VALUES (?, 'aro', 'X1', ?)", ANA, ahora);
    sql.exec("INSERT OR REPLACE INTO tienda_puesto (quien, ranura, pieza, t) VALUES (?, 'aro', 'X1', ?)", '400000000000000099', ahora);
    const tp = TI.puestosPublicos(o);
    ok(tp.ana && tp.ana.aro === 'X1' && Object.keys(tp).length === 1 && !JSON.stringify(tp).includes('4000000000'),
      'lo puesto sale por clave de perfil, sin Discord IDs, y quien no tiene perfil no sale', JSON.stringify(tp));
    ok(o.pases().tp && o.pases().tp.ana && typeof o.pases().ta === 'string', 'y viaja en /pases, con la versión del arte');
    TI.arteGuardar(o, { arte: { v: 'abc124', css: '.ta-raiz{}', p: { X1: { v: '<i>vista</i>', aro: '<svg></svg>' }, F1: { v: 'x', lugar: 'y', fondo: '<div></div>' } } } });
    const uso = TI.arteUso(o);
    ok(uso.ok && uso.v === 'abc124' && uso.p.X1.aro && !uso.p.X1.v && uso.p.F1.fondo && !uso.p.F1.lugar,
      'el arte liviano: sólo lo que se dibuja fuera de la Tienda', JSON.stringify(uso.p));
    ok(TI.RANURAS.includes('perfil'), 'lo del perfil se puede poner (antes se compraba y no había ranura)');

    // 🃏 CADA EFECTO ES DE UNA CARTA (28/11/2026, Dlx: «1. dale 2. dale 3. dale»): sin decirlo, Temporada; se pone sólo
    // en la suya; la firma de /card dice de qué carta es cada uno; y la mudanza de lo puesto es idempotente y no aplica sola
    {
      const antesCat = o.leer('tienda_cat');
      const conFx = (pz) => Object.assign({}, cat, { abierta: true, piezas: Object.assign({}, cat.piezas, pz) });
      const v = TI.catalogoValido(conFx({ E1: { c: 'carta', r: 1 }, E2: { c: 'carta', r: 1, carta: 'competitivo' } }));
      ok(v.piezas.E1.carta === 'temporada' && v.piezas.E2.carta === 'competitivo' && v.piezas.N1.carta === 'temporada' && !('carta' in v.piezas.X1),
        'un efecto sin carta es de Temporada, y el que la dice es de ésa', JSON.stringify([v.piezas.E1, v.piezas.E2]));
      ok(TI.catalogoValido(conFx({ E3: { c: 'carta', r: 1, carta: 'liga' } })).error === 'pieza'
        && TI.catalogoValido(conFx({ E4: { c: 'carta', r: 5, t: ['inc'], g: 'N1', carta: 'pais' } })).error === 'pieza'
        && !TI.catalogoValido(conFx({ E4: { c: 'carta', r: 5, t: ['inc'], g: 'N1' } })).error,
        'una carta que no existe no se guarda, y una versión es de la misma carta que su pieza');
      ok(TI.ranuraDe(v.piezas.E1) === 'carta' && TI.ranuraDe(v.piezas.E2) === 'carta-comp' && TI.ranuraDe(v.piezas.X1) === 'aro'
        && TI.RANURAS.includes('carta-pais') && TI.firmaEfectos({ carta: 'C1', 'carta-sv': 'C9', aro: 'X1' }) === 't:C1,s:C9' && TI.firmaEfectos({}) === '',
        'la ranura de cada efecto es la de su carta, y la firma la nombra');
      // sobre el catálogo que está guardado (las pruebas de arriba bajaron precios, y un precio no sube)
      const g = TI.catalogoGuardar(o, { catalogo: Object.assign({}, antesCat, { piezas: Object.assign({}, antesCat.piezas, { E1: { c: 'carta', r: 1 }, E2: { c: 'carta', r: 1, carta: 'competitivo' } }) }) });
      ok(g.ok, 'el catálogo con efectos de dos cartas se guarda', JSON.stringify(g));
      sql.exec("INSERT OR REPLACE INTO tienda_inv (quien, pieza, origen, pagado, t) VALUES (?, 'E1', 'compra', 1, ?), (?, 'E2', 'compra', 1, ?)", CAR, ahora, CAR, ahora);
      const pon = (r, pz) => acc(CAR, 'car', { accion: 'poner', ranura: r, pieza: pz });
      ok(pon('carta', 'E1').ok && pon('carta', 'E2').error === 'ranura' && pon('carta-comp', 'E1').error === 'ranura' && pon('carta-comp', 'E2').ok
        && mia(CAR, 'car').yo.puesto.carta === 'E1' && mia(CAR, 'car').yo.puesto['carta-comp'] === 'E2',
        'un efecto se pone sólo en su carta: uno en cada una');
      ok(TI.cartaPuestaDe(o, [CAR]) === 't:E1,c:E2' && TI.puestosPublicos(o).car.carta === 'E1' && TI.puestosPublicos(o).car['carta-comp'] === 'E2',
        'la foto de /card y la página saben qué efecto lleva cada carta');
      // un efecto que quedó en la ranura de otra carta (el catálogo lo cambió): no se dibuja, y la mudanza lo saca
      sql.exec("INSERT OR REPLACE INTO tienda_puesto (quien, ranura, pieza, t) VALUES (?, 'carta-pais', 'E1', ?)", CAR, ahora);
      const sim = TI.efectosAcomodar(o);
      ok(!TI.puestosPublicos(o).car['carta-pais'] && sim.sacar.length === 1 && sim.sacar[0].va === 'carta' && !sim.aplicado
        && sql.exec("SELECT 1 AS x FROM tienda_puesto WHERE quien = ? AND ranura = 'carta-pais'", CAR).toArray().length === 1,
        'la mudanza sin aplicar sólo dice qué haría', JSON.stringify(sim));
      const hecho = TI.efectosAcomodar(o, true);
      ok(hecho.aplicado && hecho.sacar.length === 1 && !sql.exec("SELECT 1 AS x FROM tienda_puesto WHERE quien = ? AND ranura = 'carta-pais'", CAR).toArray().length
        && TI.efectosAcomodar(o, true).sacar.length === 0 && mia(CAR, 'car').yo.puesto.carta === 'E1',
        'aplicada saca sólo lo de la otra carta, y la segunda vez no hace nada');
      const cu = TI.efectosConteo(o, false);
      ok(cu.ok && cu.efectos.E1.tienen === 1 && cu.efectos.E2.carta === 'competitivo' && cu.efectos.E2.puesto === 1 && cu.por_carta.competitivo === 1
        && !cu.duenos && TI.efectosConteo(o, true).duenos.E1[0].k === 'car' && !JSON.stringify(TI.efectosConteo(o, true)).includes(CAR),
        'el conteo de los efectos: cuántos y en qué carta, y quiénes sólo si se pide (por clave, sin Discord IDs)');
      sql.exec("DELETE FROM tienda_puesto WHERE quien = ?", CAR);
      sql.exec("DELETE FROM tienda_inv WHERE quien = ? AND pieza IN ('E1', 'E2')", CAR);
      o.guardar('tienda_cat', antesCat);
    }

    // 🔎 LO DE UNA PERSONA, PARA SOPORTE (02/12/2026, «compró algo en la tienda y no le funciona»): `tiendaDe()` y su ruta
    // `/avisos/tienda-de-ciclo`. Sólo con la clave del ciclo, sólo lee, sólo lo de esa persona (ni el Discord ID ni la clave
    // de quien le regaló o a quien regaló, ni los IDs que viajan dentro de una referencia de la billetera), con topes
    {
      const FEL = '400000000000000020';
      sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, ?)', FEL, 'T1', 'fel', 1);
      sql.exec("INSERT INTO tienda_inv (quien, pieza, origen, pagado, t, usada, grupo) VALUES (?, 'X1', 'compra', 2000, ?, 1, ''), (?, 'F1', 'compra', 900, ?, 0, ?)",
        FEL, ahora - 5000, FEL, ahora - 4000, 'tcol:C1:' + ahora);
      sql.exec("INSERT INTO tienda_puesto (quien, ranura, pieza, t) VALUES (?, 'aro', 'X1', ?)", FEL, ahora - 3000);
      sql.exec("INSERT INTO tienda_deshecha (quien, pieza, t) VALUES (?, 'X3', ?)", FEL, ahora - 6000);
      sql.exec("INSERT INTO tienda_regalo (id, de, para, para_k, que, piezas, pagado, t, fin) VALUES ('rprueba1', ?, ?, 'fel', 'X4', '[\"X4\"]', 2000, ?, ?)",
        ANA, FEL, ahora - 2000, ahora + 86400000);
      sql.exec("INSERT INTO tienda_regalo (id, de, para, para_k, que, piezas, pagado, t, fin) VALUES ('rprueba2', ?, ?, 'bea', 'F2', '[\"F2\"]', 2000, ?, ?)",
        FEL, BEA, ahora - 1000, ahora + 86400000);
      sql.exec('INSERT INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, -2000, ?)', 'tcompra:' + FEL + ':X1:' + (ahora - 5000), FEL, ahora - 5000);
      sql.exec('INSERT INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, 500, ?)', 'refj:' + ANA + ':' + FEL, FEL, ahora - 100);
      for (let i = 0; i < 25; i++) sql.exec('INSERT INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, 10, ?)', 'prueba:' + i, FEL, ahora - 900000 - i);
      const cuenta = () => ['tienda_inv', 'tienda_puesto', 'tienda_deshecha', 'tienda_regalo', 'tienda']
        .map((t) => sql.exec('SELECT COUNT(*) AS n FROM ' + t).toArray()[0].n).join(',');
      const antes = cuenta();
      const td = TI.tiendaDe(o, { k: 'fel', inicial: INI, desde: 0 }, ahora);
      const c = td.cuentas && td.cuentas[0];
      const x1 = c && c.inv.find((x) => x.p === 'X1');
      ok(td.ok && td.k === 'fel' && td.cuentas.length === 1 && c.id === FEL && c.inv.length === 2 && x1 && x1.pagado === 2000 && x1.t === ahora - 5000
        && x1.origen === 'compra' && x1.usada && x1.c === 'aro' && c.puesto.aro.p === 'X1' && c.puesto.aro.dibuja && c.deshechas[0].p === 'X3'
        && c.saldo === o.saldo(FEL, 0, INI),
        'lo de una persona: lo que tiene (cuándo y cuánto pagó), lo puesto, lo deshecho y su saldo', JSON.stringify(td).slice(0, 600));
      ok(c.regalos.recibidos.length === 1 && c.regalos.recibidos[0].piezas[0] === 'X4' && c.regalos.enviados.length === 1 && c.regalos.enviados[0].que === 'F2'
        && c.mov.length === TI.TIENDA_DE_MAX.mov && c.mov[0].ref === 'refj:…:…' && c.mov.some((m) => m.ref.startsWith('tcompra:…:X1:')),
        'los regalos pendientes de las dos puntas y los últimos 20 movimientos, sin los Discord IDs de adentro', JSON.stringify([c.regalos, c.mov.slice(0, 3)]));
      const txt = JSON.stringify(td);
      ok(!txt.includes(ANA) && !txt.includes(BEA) && !/"(ana|bea)"/.test(txt) && !/"(de|para|para_k)"/.test(txt),
        'sin nada de las otras personas: ni sus IDs ni sus claves');
      const porId = TI.tiendaDe(o, { id: FEL }, ahora);
      ok(porId.ok && porId.k === 'fel' && porId.cuentas[0].inv.length === 2 && porId.cuentas[0].saldo === null
        && TI.tiendaDe(o, { k: 'nadie' }, ahora).cuentas.length === 0 && TI.tiendaDe(o, {}).error === 'faltan datos'
        && TI.tiendaDe(o, { id: 'abc' }).error === 'faltan datos' && TI.tiendaDe(o, { k: "x' OR 1=1" }).error === 'faltan datos',
        'por Discord ID también; una clave sin cuentas da vacío; y lo mal formado, «faltan datos»');
      ok(cuenta() === antes, 'y no escribe nada', antes + ' → ' + cuenta());
      // la ruta: sólo con la clave del ciclo, GET, y le pasa al objeto la clave o el ID y la billetera de la temporada
      const vistos = [];
      const envTd = { DISCORD_TOKEN: 't', KV: { get: async (kk) => (kk === 'precios' ? JSON.stringify({ inicial: 5000, desde: '2026-09-22T00:00:00Z' }) : null) },
        AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u) => { vistos.push(String(u)); return new Response('{"ok":true}'); } }) } };
      const kTd = await A.claveCiclo('t');
      const pTd = async (qs, kk, m = 'GET') => (await A.rutaAvisos(new Request('https://x/avisos/tienda-de-ciclo' + qs, { method: m, headers: kk ? { 'x-lg-ciclo': kk } : {} }),
        envTd, '/avisos/tienda-de-ciclo')).status;
      ok(await pTd('?k=fel', '') === 404 && await pTd('?k=fel', 'otra') === 404 && await pTd('?k=fel', kTd, 'POST') === 405 && !vistos.length
        && await pTd('', kTd) === 400 && await pTd('?id=12ab', kTd) === 400 && !vistos.length
        && await pTd('?k=Fel', kTd) === 200 && vistos[0] === 'https://avisos/tienda-de-ciclo?k=fel&inicial=5000&desde=' + Date.parse('2026-09-22T00:00:00Z')
        && await pTd('?id=' + FEL, kTd) === 200 && vistos[1].startsWith('https://avisos/tienda-de-ciclo?id=' + FEL + '&'),
        'la ruta: sólo con la clave del ciclo y por GET; al objeto le llega la clave (o el ID) y la billetera', JSON.stringify(vistos));
      // y el objeto la contesta por su ruta interna
      const rI = await o.fetch(new Request('https://avisos/tienda-de-ciclo?k=fel&inicial=' + INI + '&desde=0'));
      const jI = await rI.json();
      ok(rI.status === 200 && jI.ok && jI.cuentas[0].id === FEL && jI.cuentas[0].saldo === o.saldo(FEL, 0, INI),
        'el objeto contesta /tienda-de-ciclo con lo mismo', JSON.stringify(jI).slice(0, 200));
      sql.exec("DELETE FROM tienda_regalo WHERE id IN ('rprueba1', 'rprueba2')");
      for (const t of ['tienda_inv', 'tienda_puesto', 'tienda_deshecha', 'tienda']) sql.exec('DELETE FROM ' + t + ' WHERE quien = ?', FEL);
      sql.exec('DELETE FROM jugo_temp WHERE quien = ?', FEL);
    }

    // 🎟️ LAS EDICIONES Y LAS VERSIONES, DE CUALQUIER RAREZA (28/11/2026, Dlx: «no sólo limitarnos a que la rareza más
    // grande tenga diferentes ediciones, otras calidades pueden tener lo mismo»): una edición de rareza baja y una de rareza
    // media, con su numeración (la #1 del campeón), su stock, agotada, cerrada y todavía no; una versión de una pieza común,
    // que al ponérsela deja la pieza sin deshacer; y «Comprar todo» con una versión puesta compra su pieza
    {
      const antesCat = o.leer('tienda_cat');
      const DIA = '400000000000000004', EMA = '400000000000000011';
      sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, ?)', EMA, 'T1', 'ema', 1);
      const pzs = Object.assign({}, antesCat.piezas, {
        NB1: { c: 'aro', r: 1, t: ['num'], n: 'Baja' }, NM1: { c: 'deco', r: 3, t: ['num'], n: 'Media' },
        NV1: { c: 'deco', r: 3, t: ['inc'], g: 'NM1', n: 'Media · Fuego' }, LV1: { c: 'aro', r: 1, t: ['inc'], g: 'X1', n: 'X · Otra' },
        X5: { c: 'aro', r: 2, n: 'Cinco' }, XV5: { c: 'aro', r: 4, t: ['inc'], g: 'X5', n: 'Cinco · Oro' },
      });
      const eds = Object.assign({}, antesCat.ediciones, {
        NB1: { venta: ahora - 1000, cierra: ahora + 86400000, copias: 2, nombre: 'Baja' },
        NM1: { venta: ahora - 1000, cierra: ahora + 86400000, copias: 4, nombre: 'Media' },
      });
      const nuevo = TI.catalogoValido(Object.assign({}, antesCat, { piezas: pzs, ediciones: eds }));
      ok(nuevo && !nuevo.error && nuevo.piezas.NB1.r === 1 && nuevo.ediciones.NB1.copias === 2 && nuevo.piezas.NM1.r === 3 && nuevo.piezas.LV1.g === 'X1',
        'una edición de rareza baja y otra de rareza media se guardan, y una versión de una pieza común también', JSON.stringify(nuevo && nuevo.error ? nuevo : ''));
      o.guardar('tienda_cat', nuevo);
      const P = antesCat.precios;
      // la baja: 2 copias, o sea la #1 del campeón y UNA a la venta; sin descuento Premium (Ana tiene Premium)
      const rb = acc(ANA, 'ana', { accion: 'comprar', pieza: 'NB1' });
      ok(rb.ok && rb.numero === 2 && rb.total === P[1], 'la edición de rareza baja: la primera que se vende es la #2, al precio de su rareza y sin descuento Premium', JSON.stringify(rb));
      ok(acc(CAR, 'car', { accion: 'comprar', pieza: 'NB1' }).error === 'agotada', 'con sus copias vendidas (la #1 no se vende), agotada');
      ok(acc(A.DUENO, 'dlx', { accion: 'num-campeon', pieza: 'NB1', para: CAR }).ok
        && JSON.stringify(mia(CAR, 'car').cat.ediciones.NB1.duenos) === JSON.stringify([[1, 'car'], [2, 'ana']]),
        'y la #1 la da el dueño, también en una edición de rareza baja', JSON.stringify(mia(CAR, 'car').cat.ediciones.NB1));
      // la media: 4 copias, con su versión incluida
      ok(acc(BEA, 'bea', { accion: 'comprar', pieza: 'NM1' }).error === 'no_jugaste', 'la de rareza media también es para quien jugó');
      const rm = acc(CAR, 'car', { accion: 'comprar', pieza: 'NM1' }), rm2 = acc(DIA, 'dia', { accion: 'comprar', pieza: 'NM1' });
      ok(rm.ok && rm.numero === 2 && rm.total === P[3] && rm2.numero === 3 && acc(DIA, 'dia', { accion: 'comprar', pieza: 'NM1' }).error === 'ya_la_tienes',
        'la de rareza media numera igual (#2, #3) y es una por persona', JSON.stringify([rm, rm2]));
      ok(mia(CAR, 'car').yo.inv.some((x) => x.p === 'NV1' && x.o === 'incluida') && acc(CAR, 'car', { accion: 'poner', ranura: 'deco', pieza: 'NV1' }).ok
        && acc(CAR, 'car', { accion: 'deshacer', pieza: 'NM1' }).error === 'no_se_puede',
        'su versión viene incluida y se pone; la numerada sigue sin deshacerse');
      const cierra = Object.assign({}, nuevo, { ediciones: Object.assign({}, nuevo.ediciones, { NM1: Object.assign({}, nuevo.ediciones.NM1, { cierra: ahora - 1 }) }) });
      const antes = Object.assign({}, nuevo, { ediciones: Object.assign({}, nuevo.ediciones, { NB1: Object.assign({}, nuevo.ediciones.NB1, { venta: ahora + 86400000 }) }) });
      ok(TI.vendible(cierra, 'NM1', ahora) === 'cerrada' && TI.vendible(antes, 'NB1', ahora) === 'todavia_no' && TI.vendible(nuevo, 'NM1', ahora) === '',
        'cerrada y todavía no, igual en cualquier rareza');
      // una versión de una pieza común: ponérsela usa la pieza (antes la pieza se deshacía con la versión puesta)
      ok(acc(DIA, 'dia', { accion: 'comprar', pieza: 'X1' }).ok && mia(DIA, 'dia').yo.inv.some((x) => x.p === 'LV1' && x.o === 'incluida')
        && acc(DIA, 'dia', { accion: 'poner', ranura: 'aro', pieza: 'LV1' }).ok && acc(DIA, 'dia', { accion: 'deshacer', pieza: 'X1' }).error === 'usada',
        'la versión de una pieza común viene con ella, y ponérsela deja la pieza sin deshacer');
      // «Comprar todo» con una versión puesta: compra su pieza, al precio de la pieza, y te pone la versión
      const sE = saldo(EMA), rp = acc(EMA, 'ema', { accion: 'comprar-puesto', piezas: ['XV5'] });
      ok(rp.ok && JSON.stringify(rp.piezas) === '["X5"]' && rp.total === P[2] && saldo(EMA) === sE - P[2] && mia(EMA, 'ema').yo.puesto.aro === 'XV5'
        && acc(EMA, 'ema', { accion: 'deshacer', pieza: 'X5' }).error === 'usada',
        'probarte una versión y comprar todo compra su pieza y te pone la versión', JSON.stringify(rp));
      ok(acc(EMA, 'ema', { accion: 'comprar-puesto', piezas: ['NV1'] }).error === 'numerada', 'y la versión de una edición no se compra junta: la edición, sola');
      sql.exec("DELETE FROM tienda_num WHERE pieza IN ('NB1', 'NM1')");
      sql.exec("DELETE FROM tienda_inv WHERE pieza IN ('NB1', 'NM1', 'X5') OR (quien = ? AND pieza = 'X1')", DIA);
      sql.exec("DELETE FROM tienda_puesto WHERE pieza IN ('NV1', 'LV1', 'XV5')");
      o.guardar('tienda_cat', antesCat);
    }

    // 🃏 la tanda 3b: la foto de /card lleva el efecto de carta en su firma, y el VS en vivo recibe el fondo y el efecto
    ok(o.firmaImagen('ana', [ANA], null, '') === '' && o.firmaImagen('ana', [ANA], null, 'C1') === '-|-|C1'
      && o.firmaImagen('ana', [ANA], ['plata', 'camiseta'], '') === 'plata|camiseta' && o.firmaImagen('ana', [ANA], ['plata', 'camiseta'], 'C1') === 'plata|camiseta|C1',
      'la firma de la foto de /card: igual que antes sin efecto, y con el efecto al final');
    sql.exec("INSERT OR REPLACE INTO tienda_puesto (quien, ranura, pieza, t) VALUES (?, 'carta', 'N1', ?)", ANA, ahora);
    const vsr = o.vsEncolar({ canal: '123456789', msg: 'm1', a: { k: 'ana', n: 'Ana' }, b: { k: 'nadie', n: 'Otro' } });
    const vsd = JSON.parse(sql.exec('SELECT datos FROM vs_cola WHERE id = ?', vsr.id).toArray()[0].datos);
    // 🃏 desde el 28/11/2026 cada efecto es de una carta: la firma dice de cuál (`t:` Temporada), y el VS trae `tx` vacío
    ok(vsr.ok && vsd.a.tc === 'N1' && vsd.a.tfd === '' && vsd.b.tc === '' && JSON.stringify(vsd.a.tx) === '{}' && TI.cartaPuestaDe(o, [ANA]) === 't:N1',
      'el VS en vivo lleva el efecto de carta de cada lado (sólo el id de la pieza)', JSON.stringify(vsd.a));

    // 🔒 Discord, tanda 1: los drops que se ganan compitiendo se dan a todos y se abren siendo Miembro de DRA
    o.guardar('pase_v', 'prueba-miembros'); o.guardar('pase', { miembros: [ANA] }); o._pase = null;
    o.dropDar(BEA, 'merito:camp:999', 0); o.dropDar(ANA, 'merito:camp:999', 0); o.dropDar(BEA, 'dia:2026-11-17:1', 0);
    const dropDe = (q, orig) => (sql.exec('SELECT id FROM drops WHERE quien = ? AND origen = ?', q, orig).toArray()[0] || {}).id;
    ok(o.dropAbrir(BEA, dropDe(BEA, 'merito:camp:999')).error === 'vincula' && o.dropsDe(BEA).miembro === false,
      'un drop ganado compitiendo no se abre sin ser Miembro de DRA (queda guardado)');
    ok(!o.dropAbrir(BEA, dropDe(BEA, 'dia:2026-11-17:1')).error && o.dropAbrir(ANA, dropDe(ANA, 'merito:camp:999')).ok && o.dropsDe(ANA).miembro === true,
      'los demás drops siguen como estaban, y el miembro abre el suyo');
    o.guardar('pase', { miembros: [] }); o.guardar('pase_v', 'prueba-miembros-2'); o._pase = null;
    ok(o.dropsDe(BEA).miembro === true, 'sin la lista de miembros todavía, no se traba a nadie');

    // olvidarme
    TI.tiendaOlvidar(o, CAR);
    ok(!mia(CAR, 'car').yo.inv.length && !sql.exec('SELECT 1 AS x FROM tienda_num WHERE quien = ?', CAR).toArray().length,
      '«olvidarme» borra lo suyo de la Tienda');
  }
}

// 🌙 «LA NOCHE DE…» EN EL CIERRE (19/11/2026): con el campeón se pide una vuelta del ciclo, salvo que la de :22 o :52
// esté a `CIERRE_CICLO_MIN` minutos o menos (ver `minutosAlCiclo()`)
{
  const en = (h, m) => Date.UTC(2026, 10, 19, h, m, 30);
  ok(A.minutosAlCiclo(en(22, 39)) === 13 && A.minutosAlCiclo(en(22, 39)) > A.CIERRE_CICLO_MIN,
    'una final a las :39 pide una vuelta ya (la de :52 está a 13 minutos)');
  ok(A.minutosAlCiclo(en(22, 45)) === 7 && !(A.minutosAlCiclo(en(22, 45)) > A.CIERRE_CICLO_MIN),
    'una final a las :45 espera la vuelta de :52');
  ok(A.minutosAlCiclo(en(22, 53)) === 29, 'a las :53 la próxima es la de :22: faltan 29');
  ok(A.minutosAlCiclo(en(22, 22)) === 0, 'justo a las :22, cero');
}

// 🔑 las llaves que mira el vigía cada minuto (21/11/2026): ninguna se queda sin mirar, por larga que sea la lista
{
  const L = Array.from({ length: 27 }, (_, k) => ({ id: 'c' + k }));
  const vistos = new Set();
  for (let m = 0; m < 10; m += 1) for (const c of A.llavesDelMinuto(L, new Set(), m)) vistos.add(c.id);
  const vivo = A.llavesDelMinuto(L, new Set(['c25', 'c26']), 3);
  ok(vistos.size === 27 && A.llavesDelMinuto(L, new Set(), 0).length === A.VIVO_TOPE
     && vivo.length === A.VIVO_TOPE && vivo[0].id === 'c25' && vivo[1].id === 'c26'
     && A.llavesDelMinuto(L, new Set(L.slice(0, 6).map((c) => c.id)), 5).every((c) => Number(c.id.slice(1)) < 6)
     && A.llavesDelMinuto([], new Set(), 4).length === 0,
  'las llaves del vigía: con 27 canales, en 7 minutos se miran todos (con el %5 de antes, del 20 en adelante nunca); las en vivo van primero',
  [...vistos].length);
}

// 🎟️ EL SORTEO DEL PREMIUM SOBRE EL OBJETO (21/11/2026): el ganador salía «(sin perfil)» porque la tabla de paso (`idk`)
// se borraba a las 24 horas, y Dlx pidió poder arreglarlo él (volver a sortear, darle el premio a otro, el rol)
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: Number(r.changes) || 0 };
      },
    };
    const kv = new Map([['d:100000001', 'ana'], ['d:100000002', 'bea']]);
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
    await new Promise((r) => setTimeout(r, 5));
    const pedidos = [];
    const antesFs = globalThis.fetch;
    globalThis.fetch = async (u, op = {}) => {
      pedidos.push((op.method || 'GET') + ' ' + String(u));
      if (/\/members\/100000003$/.test(String(u))) return new Response(JSON.stringify({ nick: null, user: { global_name: 'Cami Dc', username: 'cami' } }), { status: 200 });
      if (/\/members\/\d+$/.test(String(u))) return new Response('{}', { status: 404 });
      return new Response(null, { status: 204 });
    };
    const T = Date.now();
    o.guardar('ajustes_dueno', { pase_sorteo: { id: 's1', cierra: new Date(T - 7200000).toISOString(), sorteo: new Date(T - 3600000).toISOString() } });
    o.guardar('pase_v', '1');
    o.guardar('pase', { cfg: { temp: 't1', umbrales: [0, 100], niveles: 1, rol_regalo: '900000000000000001' }, sem: [], miembros: ['100000001', '100000002', '100000003'], hechas: {} });
    for (const [q, b] of [['100000001', 1], ['100000002', 3], ['100000003', 2]]) {
      sql.exec('INSERT INTO sorteo_part (sorteo, quien, boletos, t) VALUES (?, ?, ?, ?)', 's1', q, b, T - 9000000 + Number(q.slice(-1)));
    }
    const g = await o.sortear(T);
    ok(!!g, 'se sortea');
    // el bug: la tabla de paso borrada a las 24 h
    sql.exec('DELETE FROM idk');
    ok(o.claveDe('100000001') === '' && o.claveDe('100000002') === '', 'sin la tabla de paso, nadie tiene perfil (el bug)');
    await o.sorteoCalentar(['100000001', '100000002', '100000003']);
    ok(o.claveDe('100000001') === 'ana' && o.claveDe('100000002') === 'bea' && o.claveDe('100000003') === '', 'calentar: el perfil vuelve desde d:');
    sql.exec("UPDATE idk SET t = ? WHERE k != ''", T - 3 * 24 * 3600000);
    sql.exec("DELETE FROM idk WHERE (k = '' AND t < ?) OR t < ?", T - 24 * 3600000, T - 180 * 24 * 3600000);
    ok(o.claveDe('100000001') === 'ana', 'lo que tiene perfil no se borra a las 24 horas');
    const v = await o.sorteoDueno({ accion: 'ver' });
    ok(v.ok && v.partes.length === 3 && v.partes.find((p) => p.k === '').dn === 'Cami Dc' && v.partes.every((p) => p.ref) && v.ganador,
      'ver: cada uno con su fila, y quien no tiene perfil con su nombre de DRA ' + JSON.stringify(v.partes.map((p) => [p.k, p.dn, p.gana])));
    const g1 = v.ganador;
    const r1 = await o.sorteoDueno({ accion: 'rehacer' });
    ok(r1.ok && r1.rehecho && !r1.ganador && r1.partes.length === 2 && r1.rehechos.length === 1, 'volver a sortear: el de antes sale sin su boleto');
    await o.sortear(Date.now());
    const v2 = await o.sorteoDueno({ accion: 'ver' });
    ok(v2.ganador && JSON.stringify(v2.ganador) !== JSON.stringify(g1), 'el vigía sortea entre los demás');
    const otro = v2.partes.find((p) => !p.gana);
    const e1 = await o.sorteoDueno({ accion: 'elegir', ref: otro.ref });
    ok(e1.ok && e1.hecho === 'elegido' && e1.ganador.mano && e1.partes.find((p) => p.gana).ref === otro.ref && e1.rehechos.length === 2,
      'darle el premio a otro: gana el elegido, a mano, y el anterior queda en la lista');
    ok((await o.sorteoDueno({ accion: 'elegir', ref: 999 })).error, 'una fila que no es del sorteo, no');
    sql.exec('UPDATE sorteo_res SET rol = 1');
    const s1 = await o.sorteoDueno({ accion: 'sacar_rol', cual: 'ganador' });
    ok(s1.ok && pedidos.some((p) => /^DELETE .*\/roles\/900000000000000001$/.test(p)) && sql.exec('SELECT rol FROM sorteo_res').toArray()[0].rol === 2,
      'sacarle el rol al ganador: Discord DELETE y queda marcado');
    const re = s1.rehechos[0];
    sql.exec('UPDATE sorteo_hist SET rol = 1 WHERE rowid = ?', re.ref);
    const s2 = await o.sorteoDueno({ accion: 'sacar_rol', cual: re.ref });
    ok(s2.ok && s2.rehechos.find((h) => h.ref === re.ref).rol === 2, 'sacarle el rol a uno de antes');
    const p1 = await o.sorteoDueno({ accion: 'reintentar_rol' });
    ok(p1.ok && sql.exec('SELECT rol FROM sorteo_res').toArray()[0].rol === 0, 'ponerle el rol: el vigía lo vuelve a intentar');
    const pub = o.sorteoDe('');
    ok(pub.resultado && pub.resultado.semilla === 'a-mano' && typeof pub.resultado.k === 'string', 'la página pública ve el elegido a mano');
    globalThis.fetch = antesFs;
  }
}

// 🤖 EL PERFIL DEL BOT EN CADA SERVIDOR (23/11/2026): qué vale, «FFA Bot» por defecto, y que se aplica sólo cuando cambia
{
  console.log('\n🤖 el perfil del bot en cada servidor\n');
  ok(A.perfilBotValido('nick', '  FFA   Oficial ') === 'FFA Oficial' && A.perfilBotValido('nick', '') === '' && A.perfilBotValido('nick', 'x'.repeat(33)) === undefined
    && A.perfilBotValido('nick', '@everyone') === undefined && A.perfilBotValido('nick', 5) === undefined,
  'el nombre: hasta 32, sin menciones; vacío es el de siempre');
  ok(A.perfilBotValido('bio', 'Eventos los viernes.\n\n\n\nVen.') === 'Eventos los viernes.\n\nVen.' && A.perfilBotValido('bio', 'x'.repeat(A.PERFIL_BOT_BIO + 1)) === undefined
    && A.perfilBotValido('bio', 'entra a discord.gg/abc') === undefined && A.perfilBotValido('bio', 'https://underlegends.pages.dev') === 'https://underlegends.pages.dev',
  'la bio: hasta 190, sin invitaciones a otro Discord, con links a la web');
  ok(A.perfilBotValido('img', 'servidor') === 'servidor' && A.perfilBotValido('img', 'liga') === 'liga' && A.perfilBotValido('img', 'ulaya') === 'ulaya'
    && A.perfilBotValido('img', 'https://x') === undefined,
  'la foto y el banner: la del servidor, la de Under Legends o la de ULAYA (una propia entra subiéndola)');
  const d0 = A.perfilBotDefecto('FFA', 'Freestyle Fight Arena', { tier: 1, m: { eventos: 9, por_evento: 11.6, ligas: 1 } });
  ok(d0.nick === 'FFA Bot' && d0.bio.startsWith('Freestyle Fight Arena · Tier 1 de la Liga Global. 9 eventos en 4 semanas, 12 raperos por evento, 1 liga en juego.')
    && d0.bio.endsWith('/freestyle-rap/sv/FFA') && d0.bio.length <= A.PERFIL_BOT_BIO,
  'por defecto, «FFA Bot» y la bio armada con sus números y su página', JSON.stringify(d0));
  const b1 = A.perfilBotBio({ sv: 'FFA', nombre: 'Freestyle Fight Arena', tier: 1, m: { eventos: 9, por_evento: 11.6 },
    desc: 'La arena de batallas de los viernes: 2vs2, minutos y torneos mensuales. Entra en discord.gg/xyz y en https://x.com/ffa. ' + 'Mucho más texto. '.repeat(10) });
  ok(b1.length <= A.PERFIL_BOT_BIO && b1.startsWith('La arena de batallas de los viernes') && b1.includes('…') && !/discord\.gg|x\.com/.test(b1) && b1.includes('Tier 1'),
    'con descripción larga: se acorta en una palabra, sin links ni invitaciones, y siguen el nombre, el tier y la página', b1);
  ok(A.perfilBotBio({ sv: 'CH', nombre: 'Club', tier: 1, m: {} }) === 'Club · Tier 1 de la Liga Global.\nRanking y batallas: https://underlegends.pages.dev/freestyle-rap/sv/CH',
    'sin eventos ni descripción, sólo el nombre, el tier y la página');
  const HX = 'abcdef0123456789abcdef0123456789';
  const q0 = A.perfilBotQuiere('FFA', '42', { name: 'FFA', icon: HX, banner: '' }, {});
  ok(q0.avatar === 'https://cdn.discordapp.com/icons/42/' + HX + '.png?size=512' && q0.banner === null,
    'la foto de su Discord; sin banner en su Discord ni portada generada, el bot va sin portada', JSON.stringify(q0));
  const POR = 'https://underlegends.pages.dev/banners/bot/ffa.jpg?v=abc';
  ok(A.perfilBotQuiere('FFA', '42', { name: 'FFA', icon: HX, banner: '' }, {}, { portada: POR }).banner === POR
    && A.perfilBotQuiere('FFA', '42', { name: 'FFA', icon: HX, banner: HX }, {}, { portada: POR }).banner === 'https://cdn.discordapp.com/banners/42/' + HX + '.png?size=1024'
    && A.perfilBotQuiere('FFA', '42', { name: 'FFA', icon: HX }, { banner: 'ulaya' }, { portada: POR }).banner === null,
  'la portada: la de su Discord si tiene; si no, la generada de su escena; ULAYA, ninguna');
  const q1 = A.perfilBotQuiere('FFA', '42', { name: 'FFA', icon: HX }, { nick: 'Arena', avatar: 'ulaya', banner: 'https://pub-x.r2.dev/botsv/a.png' });
  ok(q1.nick === 'Arena' && q1.avatar === null && q1.banner === 'https://pub-x.r2.dev/botsv/a.png', 'lo que eligió su equipo manda; ULAYA es la de siempre del bot (null)');
  const q2 = A.perfilBotQuiere('FFA', '42', { name: 'FFA', icon: HX, description: 'Batallas cada viernes' }, { avatar: 'liga', banner: 'liga' }, { tier: 1 });
  ok(q2.avatar === A.PERFIL_LIGA.avatar && q2.banner === A.PERFIL_LIGA.banner && q2.bio.startsWith('Batallas cada viernes\n'),
    'Under Legends: el logo y el cartel; sin página en Socios, la descripción de su Discord', JSON.stringify(q2));

  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    o.state = o.state || {};
    o.state.storage = o.state.storage || { transactionSync: (f) => f() };
    if (!o.state.storage.transactionSync) o.state.storage.transactionSync = (f) => f();
    await new Promise((r) => setTimeout(r, 5));
    const DUE = '700000000000000201';
    o.guardar('tiers', { servidores: [{ sv: 'FFA', nombre: 'Freestyle Fight Arena', tier: 1, dueno: DUE, m: { eventos: 3, por_evento: 8 } },
      { sv: 'CEU', nombre: 'Ceuta', tier: 3, dueno: DUE }, { sv: 'DRA', nombre: 'Discord Rap Español', tier: 1, dueno: DUE }] });
    o.guardar('guilds', { FFA: '42', CEU: '43', DRA: '44' });
    const antes = globalThis.fetch;
    const pedidos = [];
    const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    let estadoPatch = 200;
    globalThis.fetch = async (url, op = {}) => {
      const m = (op.method || 'GET') + ' ' + String(url);
      pedidos.push({ m, body: op.body ? JSON.parse(op.body) : null });
      if (/\/guilds\/42$/.test(url)) return new Response(JSON.stringify({ name: 'Freestyle Fight Arena', icon: HX, banner: null }), { status: 200 });
      if (/cdn\.discordapp\.com\/icons\//.test(url)) return new Response(PNG, { status: 200 });
      if (/members\/@me$/.test(url)) return new Response(estadoPatch === 200 ? '{}' : JSON.stringify({ message: 'Rate limited', retry_after: 30 }), { status: estadoPatch });
      if (/\/banners\/bot\/ffa\.jpg$/.test(url)) return new Response(null, { status: 200, headers: { 'content-type': 'image/jpeg', etag: '"abc123"' } });
      if (/\/banners\/bot\/ffa\.jpg\?v=/.test(url)) return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]), { status: 200 });
      return new Response('{}', { status: 404 });
    };
    const patches = () => pedidos.filter((p) => p.m.startsWith('PATCH'));
    const n1 = await o.perfilesBot(Date.now());
    const p1 = patches()[0];
    // (desde el 27/11/2026 DRA también lo toma, como ULAYA: acá su guild no contesta y no se le manda nada)
    ok(n1 >= 1 && patches().length === 1 && /\/guilds\/42\/members\/@me$/.test(p1.m) && p1.body.nick === 'FFA Bot'
      && p1.body.avatar.startsWith('data:image/png;base64,') && p1.body.banner.startsWith('data:image/jpeg;base64,') && /3 eventos en 4 semanas/.test(p1.body.bio),
    'el vigía: el Tier 1 sale «FFA Bot» con la foto de su Discord, la portada de su escena y su bio; el Tier 3 y DRA (la casa de ULAYA), nada', JSON.stringify({ n1, p: patches().map((p) => p.m) }));
    await o.perfilesBot(Date.now());
    ok(patches().length === 1, 'la vuelta siguiente, sin cambios, no le pide nada a Discord');
    const v0 = await o.socioPerfil({ quien: DUE, sv: 'FFA' });
    ok(v0.ok && v0.on && v0.def.nick === 'FFA Bot' && v0.nick === '' && v0.avatar === 'servidor' && v0.t > 0, 'el panel lo ve', JSON.stringify(v0));
    const v1 = await o.socioPerfil({ quien: DUE, sv: 'FFA', nick: 'Arena Bot', banner: 'ulaya' });
    const p2 = patches()[1];
    ok(v1.ok && v1.nick === 'Arena Bot' && v1.aplicado && v1.aplicado.ok && p2 && p2.body.nick === 'Arena Bot' && !('avatar' in p2.body),
      'cambiar el nombre lo aplica en el momento y no vuelve a mandar la foto', JSON.stringify({ v1, p2 }));
    ok((await o.socioPerfil({ quien: '700000000000000999', sv: 'FFA', nick: 'x' })).error === 'no', 'alguien de afuera no puede');
    ok((await o.socioPerfil({ quien: DUE, sv: 'CEU', nick: 'x' })).error === 'apagado', 'un Tier 3 no lo tiene');
    estadoPatch = 429;
    const v2 = await o.socioPerfil({ quien: DUE, sv: 'FFA', bio: 'Los viernes, batallas.' });
    ok(v2.aplicado && v2.aplicado.error === 'discord' && /esperar/.test(v2.err) && v2.reintento > Date.now(), 'si Discord pide esperar, queda dicho y se reintenta solo',
      JSON.stringify(v2));
    estadoPatch = 200;
    o.guardar('ajustes_dueno', { beneficios: { FFA: { perfil: false } } });
    await o.perfilesBot(Date.now() + 2 * 3600000);
    const p3 = patches()[patches().length - 1];
    ok(p3.body.nick === null && p3.body.avatar === null && p3.body.bio === null && !(o.leer('bot_perfil_hecho') || {}).FFA,
      'apagado desde el Dashboard: el bot vuelve a su perfil de siempre', JSON.stringify(p3));
    globalThis.fetch = antes;
  }
}

// 🐣 PARA LOS NUEVOS (28/11/2026, bot/nuevos.js): cuatro actividades con su grupo, anotarse con 2 eventos o menos (tocar
// alterna), el panel que se EDITA, los 21 días y el aviso al staff UNA vez por múltiplo del grupo de cada una. Sobre el
// objeto de verdad, con Discord falso
{
  const NU = await import('./nuevos.js');
  console.log('\n🐣 PARA LOS NUEVOS\n');
  ok(NU.ACTIVIDADES.map((a) => a.id + a.grupo).join(' ') === 'comp8 cypher4 din6 entr3', 'las cuatro, con su grupo, en una tabla');
  const p0 = NU.panelMsg({ comp: 3, cypher: 4 });
  const tx0 = JSON.stringify(p0);
  // 14/12/2026: el panel es de control (una sección por actividad y un menú con «Ya no puedo»), ya no «3 de 8»
  ok((p0.flags & 32768) && !(p0.flags & 64) && /Para los nuevos/.test(tx0) && /Competencia\\n[^\"]*?👥 3 anotados\*\* · Faltan 5 para el grupo/.test(tx0)
    && /Cypher\\n[^\"]*?👥 4 anotados\*\* · ✅ ¡Hay grupo!/.test(tx0) && /Entrenar\\n[^\"]*?👥 0 anotados\*\* · Faltan 3/.test(tx0)
    && ['evn:comp', 'evn:cypher', 'evn:din', 'evn:entr', 'evn:menu'].every((c) => tx0.includes('"' + c + '"')) && /"value":"no"/.test(tx0),
  'el panel: V2, público, un contador y un botón por actividad, y «Ya no puedo» en el menú', tx0.slice(0, 300));
  ok(/Competencia\\n[^\"]*?👥 9 anotados\*\* · ✅ ¡Hay grupo!/.test(JSON.stringify(NU.panelMsg({ comp: 9 }))), 'pasado el primer grupo, dice que hay grupo');
  {
    const VV = await import('./vista.js');
    const largos = Array.from({ length: 60 }, (_, k) => ({ quien: '7000000000000' + String(k).padStart(5, '0'), nombre: 'Un_nombre*largo de verdad ' + k }));
    const mp = VV.medir(NU.panelMsg({ comp: 120, cypher: 99, din: 54, entr: 33 }), { filasAdentro: true }), ms = VV.medir(NU.staffMsg(largos, 56, 'comp'));
    ok(!mp.problemas.length && !ms.problemas.length && /y 20 más/.test(VV.textoV2(NU.staffMsg(largos, 56, 'comp')))
      && /Un\\_nombre\\\*largo/.test(VV.textoV2(NU.staffMsg(largos, 56, 'comp'))),
    'el panel y el aviso al staff entran en los topes de Discord, aun con 60 nombres raros', JSON.stringify([mp.problemas, ms.problemas]));
  }
  ok(/<#1500690475089399858>/.test(NU.respuestaTxt({ estado: 'jugo', eventos: 3 })) && /Ya jugaste 3 eventos/.test(NU.respuestaTxt({ estado: 'jugo', eventos: 3 })),
    'quien ya jugó más de 2: se lo manda a eventos-hoy');
  ok(/Ahora estás en: ⚔️ Competencia · 🎤 Cypher/.test(NU.respuestaTxt({ estado: 'anotado', act: 'cypher', mias: ['comp', 'cypher'] })),
    'la respuesta dice en cuáles está ahora');
  ok(NU.actividad('si').id === 'comp' && NU.accionValida('no') && !NU.accionValida('otra'), '`evn:si` (el primer panel) sigue siendo la Competencia');
  ok(NU.nombreDe({ member: { nick: null, user: { id: '1', username: 'ana_1', global_name: 'Ana  B' } } }) === 'Ana B', 'el nombre que se ve: el global si no hay apodo');

  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (!DatabaseSync) {
    console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): «Para los nuevos» no se prueba sobre el objeto');
  } else {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    // 🔁 la tabla de la primera versión (una fila por persona): el objeto la pasa a una por actividad, en la competencia
    db.exec('CREATE TABLE nuevos_anot (quien TEXT PRIMARY KEY, nombre TEXT NOT NULL, t INTEGER NOT NULL) WITHOUT ROWID');
    db.exec("INSERT INTO nuevos_anot VALUES ('800000000000009999', 'De Antes', " + Date.now() + ')');
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    const mig = sql.exec('SELECT quien, act, nombre FROM nuevos_anot').toArray();
    ok(mig.length === 1 && mig[0].act === 'comp' && mig[0].nombre === 'De Antes', 'la tabla vieja se migra: lo que había queda en la Competencia', JSON.stringify(mig));
    sql.exec('DELETE FROM nuevos_anot');
    const antes = globalThis.fetch;
    const pedidos = [];
    let estadoPatch = 200;
    globalThis.fetch = async (url, op = {}) => {
      const m = (op.method || 'GET') + ' ' + String(url).replace('https://discord.com/api/v10', '');
      pedidos.push({ m, body: op.body ? JSON.parse(op.body) : null });
      if (op.method === 'PATCH') return new Response('{}', { status: estadoPatch });
      if (op.method === 'POST') return new Response(JSON.stringify({ id: '9' + String(pedidos.length).padStart(17, '0') }), { status: 200 });
      return new Response('{}', { status: 404 });
    };
    const CANAL = '516285712805265519', STAFF = '516285712805265520';
    const id = (n) => '80000000000000' + String(n).padStart(4, '0');
    const clic = async (n, accion, ahora) => (ahora
      ? NU.anotar(o, { quien: id(n), nombre: 'Nuevo ' + n, accion }, ahora, A.DUENO)
      : (await o.fetch(new Request('https://avisos/nuevos-anotar', { method: 'POST',
        body: JSON.stringify({ quien: id(n), nombre: 'Nuevo ' + n, accion }) }))).json());
    o.guardar('racha_cfg', { temp: 'prueba' });
    sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, ?)', id(1), 'prueba', 'nuevo1', 2);
    sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, ?)', id(2), 'prueba', 'nuevo2', 3);
    // otra temporada no cuenta: lo que manda es la de `racha_cfg`
    sql.exec('INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, ?, ?, ?)', id(3), 'pre', 'nuevo3', 9);

    // 📌 publicar el panel: uno solo, y la segunda vez lo edita
    const pub = await (await o.fetch(new Request('https://avisos/nuevos-panel', { method: 'POST',
      body: JSON.stringify({ canal: CANAL, staff: STAFF, publicar: true }) }))).json();
    const post0 = pedidos.filter((x) => x.m === 'POST /channels/' + CANAL + '/messages');
    ok(pub.ok && pub.nuevo && post0.length === 1 && /Competencia\\n[^\"]*?👥 0 anotados\*\*/.test(JSON.stringify(post0[0].body)), 'publicar: un panel nuevo, en 0', JSON.stringify(pub));
    const pub2 = await NU.panel(o, { canal: CANAL, staff: STAFF, publicar: true });
    ok(pub2.ok && pub2.editado && pedidos.filter((x) => x.m.startsWith('POST /channels/' + CANAL)).length === 1,
      'publicar otra vez: edita el que está, no deja dos', JSON.stringify(pub2));

    pedidos.length = 0;
    let r = await clic(1, 'cypher');
    const patch = pedidos.filter((x) => x.m === 'PATCH /channels/' + CANAL + '/messages/' + pub.msg);
    ok(r.ok && r.estado === 'anotado' && r.act === 'cypher' && r.cuentas.cypher === 1 && patch.length === 1
      && /Cypher\\n[^\"]*?👥 1 anotado\*\*/.test(JSON.stringify(patch[0].body)), 'con 2 eventos se anota, y el contador del panel se EDITA', JSON.stringify(r));
    r = await clic(1, 'si');
    ok(r.estado === 'anotado' && r.act === 'comp' && r.mias.join() === 'comp,cypher', 'en varias a la vez (y `evn:si` es la Competencia)', JSON.stringify(r));
    r = await clic(1, 'cypher');
    ok(r.estado === 'quitado' && r.act === 'cypher' && r.mias.join() === 'comp' && r.cuentas.cypher === 0, 'tocar otra vez la misma: sale de esa y sigue en las otras', JSON.stringify(r));
    r = await clic(2, 'comp');
    ok(r.estado === 'jugo' && r.eventos === 3 && r.cuentas.comp === 1, 'con 3 eventos no: es para los que empiezan', JSON.stringify(r));
    r = await clic(3, 'din');
    ok(r.estado === 'anotado' && r.cuentas.din === 1, 'sin fila en la temporada de hoy cuenta 0 (y no hace falta estar verificado)', JSON.stringify(r));
    await clic(3, 'entr');
    r = await clic(3, 'no');
    ok(r.estado === 'todo_quitado' && !r.mias.length && r.cuentas.din === 0 && r.cuentas.entr === 0, '«Ya no puedo» lo saca de todas', JSON.stringify(r));
    r = await clic(3, 'no');
    ok(r.estado === 'no_estaba', 'y si no estaba en ninguna, lo dice');

    // 📣 cada actividad avisa al llegar a su grupo: un mensaje al staff y a la campana de Dlx, una sola vez por múltiplo
    pedidos.length = 0;
    const alStaff = () => pedidos.filter((x) => x.m === 'POST /channels/' + STAFF + '/messages');
    for (let n = 30; n < 32; n++) await clic(n, 'entr');
    ok(!alStaff().length, 'con 2 del Entrenamiento (grupo de 3), nada');
    await clic(32, 'entr');
    const se = JSON.stringify(alStaff()[0] && alStaff()[0].body);
    ok(alStaff().length === 1 && /Ya hay 3 anotados para 🧠 Entrenamiento/.test(se) && /Nuevo 32/.test(se), 'el 3 del Entrenamiento avisa, con su lista', se.slice(0, 200));
    for (let n = 10; n < 17; n++) await clic(n, 'comp');
    const s8 = alStaff().filter((x) => /Competencia/.test(JSON.stringify(x.body)));
    const st8 = JSON.stringify(s8[0] && s8[0].body);
    ok(s8.length === 1 && /Ya hay 8 anotados para ⚔️ Competencia/.test(st8) && st8.includes('<@' + id(1) + '>')
      && /Nuevo 16/.test(st8) && /Agéndenlo en el \*\*📋 tablero de nuevos\*\*/.test(st8) && JSON.stringify(s8[0].body.allowed_mentions) === '{"parse":[]}',
    'al llegar a 8 la Competencia: el staff recibe la lista con las menciones, sin que suene nadie', String(st8).slice(0, 300));
    const camp = sql.exec("SELECT titulo, url FROM bandeja WHERE quien = ? AND clave = 'nuevos:comp:8'", A.DUENO).toArray()[0];
    ok(camp && /Ya hay 8 anotados para ⚔️ Competencia/.test(camp.titulo) && /discord\.com\/channels\//.test(camp.url), 'y a la campana de Dlx, con el link al mensaje', JSON.stringify(camp));
    const n0 = alStaff().length;
    await clic(16, 'comp');
    await clic(16, 'comp');
    ok(alStaff().length === n0, 'salir y volver a entrar en el 8 (la misma gente) no avisa de nuevo');
    await clic(16, 'comp');
    await clic(17, 'comp');
    ok(alStaff().length === n0 + 1 && /Nuevo 17/.test(JSON.stringify(alStaff()[n0].body)), 'si el grupo cambió, sí: con la lista nueva');
    for (let n = 20; n < 27; n++) await clic(n, 'comp');
    ok(alStaff().length === n0 + 1, 'del 9 al 15, nada');
    await clic(27, 'comp');
    ok(alStaff().length === n0 + 2 && /Ya hay 16 anotados para ⚔️ Competencia/.test(JSON.stringify(alStaff()[n0 + 1].body)), 'en el 16, otra vez (una)');

    // 📋 la lista para el Dashboard, por la ruta de verdad
    const ls = await (await o.fetch(new Request('https://avisos/nuevos-lista'))).json();
    const lc = (ls.actividades || []).find((a) => a.id === 'comp') || {};
    ok(ls.ok && lc.n === 16 && lc.grupo === 8 && lc.lista[0].nombre === 'Nuevo 1' && lc.lista[0].ev === 2 && lc.lista[0].dias === 0
      && lc.hito === 16 && ls.panel.msg === pub.msg, 'la lista: por actividad, nombres, días y eventos, y dónde está el panel', JSON.stringify(ls).slice(0, 240));

    // ⏰ los 21 días: el vigía los saca y edita el panel; con eso, el múltiplo baja
    pedidos.length = 0;
    const luego = Date.now() + 22 * 24 * 3600 * 1000;
    ok((await NU.vencerYEditar(o, luego, A.DUENO)) >= 1 && NU.lista(o, luego).n === 0
      && pedidos.some((x) => x.m.startsWith('PATCH') && /Competencia\\n[^\"]*?👥 0 anotados\*\*/.test(JSON.stringify(x.body))), 'a los 21 días se van solas, y el panel vuelve a 0');
    ok((await NU.vencerYEditar(o, luego, A.DUENO)) === 0, 'y si no venció nada, no toca a Discord');
    for (let n = 40; n < 48; n++) await clic(n, 'comp', luego);
    ok(alStaff().length === 1, 'un grupo nuevo de 8, otro aviso');

    // 404: el panel se borró a mano. Publicar deja uno nuevo
    estadoPatch = 404;
    const pub3 = await NU.panel(o, { canal: CANAL, staff: STAFF, publicar: true });
    ok(pub3.ok && pub3.nuevo && pub3.msg !== pub.msg, 'si el panel ya no está, publicar deja otro', JSON.stringify(pub3));
    estadoPatch = 200;
    ok((await NU.anotar(o, { quien: 'x', accion: 'comp' })).error === 'faltan datos' && (await NU.anotar(o, { quien: id(1), accion: 'otra' })).error === 'faltan datos'
      && (await NU.panel(o, { canal: 'x' })).error === 'faltan datos', 'lo que no es un ID ni una actividad no entra');
    // olvidarme también lo saca
    await o.olvidar({ quien: id(40) });
    ok(!sql.exec('SELECT 1 AS x FROM nuevos_anot WHERE quien = ?', id(40)).toArray().length, '«olvidarme» borra sus anotaciones');

    // 🔁 «DE REGRESO» (28/11/2026): el segundo panel, para los inactivos que manda el ciclo (bot/inactivos.py)
    console.log('\n🔁 «De regreso», el panel de los inactivos');
    const CANAL_V = '516285712805265521', STAFF_V = '516285712805265522';
    const vclic = (n, accion) => o.fetch(new Request('https://avisos/nuevos-anotar', { method: 'POST',
      body: JSON.stringify({ quien: id(n), nombre: 'Vuelve ' + n, accion }) })).then((x) => x.json());
    let rv = await vclic(60, 'v-comp');
    ok(rv.estado === 'sin_dato' && rv.tipo === 'vuelve' && /prueba de nuevo/.test(NU.respuestaTxt(rv)),
      'sin la lista del ciclo todavía, no se sabe quién es inactivo: no se anota', JSON.stringify(rv));
    const hoyDia = (d) => new Date(Date.now() - d * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const inact = [[id(60), 46, hoyDia(46)], [id(61), 90, hoyDia(90)], [id(62), 45, hoyDia(45)]];
    const prim = (lista) => o.fetch(new Request('https://avisos/primerizos-ciclo', { method: 'POST',
      body: JSON.stringify({ una: [], frio: [], inact: lista }) })).then((x) => x.json());
    let pc = await prim(inact);
    const avisosV = sql.exec("SELECT quien, titulo, tipo, url FROM bandeja WHERE clave LIKE 'regreso:%' ORDER BY quien").toArray();
    ok(pc.ok && pc.inact.n === 3 && pc.inact.entran === 3 && avisosV.length === 2 && avisosV.every((x) => x.tipo === 'personal')
      && avisosV.map((x) => x.quien).join() === id(60) + ',' + id(62),
    'el ciclo manda los inactivos: entran 3, y se le avisa en la campana sólo a los que cruzaron los 45 hace poco (no al de 90)', JSON.stringify(pc));
    // 🪪 los que se inscriben y no están verificados (`bot/sin_verificar.py`): se guarda en limpio, reemplaza a la de antes, y
    // quien pide salir se va
    {
      const mandaSV = (filas) => o.fetch(new Request('https://avisos/sin-verificar-ciclo', { method: 'POST', body: JSON.stringify({ filas, n: 9, dias: 90, cuando: 'x' }) })).then((x) => x.json());
      const D1 = '700000000000000061', D2 = '700000000000000062';
      let rs = await mandaSV([['Uno', ['FFA', '<b>'], 5, 3, '2026-12-25', D1, 1, 'uno'], ['Dos', ['WOF'], 1, 0, '2026-12-20', 'no-es', 0, ''], 'roto']);
      const S = o.leer('sin_verificar');
      ok(rs.ok && rs.n === 2 && S.n === 9 && S.filas[0][1].join() === 'FFA' && S.filas[0][5] === D1 && S.filas[1][5] === '', '🪪 sin verificar: la lista del ciclo, en limpio', JSON.stringify(S));
      ok((await mandaSV('x')).error === 'datos' && o.leer('sin_verificar').filas.length === 2, 'y algo que no es la lista no la pisa');
      rs = await mandaSV([['Dos', ['WOF'], 1, 0, '2026-12-20', D2, 0, '']]);
      ok(o.leer('sin_verificar').filas.length === 1 && !JSON.stringify(o.leer('sin_verificar')).includes(D1), 'quien se verificó sale con la próxima');
    }
    // 👑 quién tiene Premium, para el sello de las inscripciones
    {
      const pr = (ids) => o.fetch(new Request('https://avisos/premium-ciclo', { method: 'POST', body: JSON.stringify({ ids }) })).then((x) => x.json());
      const T = String(((o.paseDatos() || {}).cfg || {}).temp || ''), PA = '700000000000000071', PB = '700000000000000072', PC = '700000000000000073';
      sql.exec('INSERT INTO pase_premium (quien, temp, desde, hasta) VALUES (?, ?, ?, NULL)', PA, T, Date.now() - 1000);
      sql.exec('INSERT INTO pase_premium (quien, temp, desde, hasta) VALUES (?, ?, ?, ?)', PB, T, Date.now() - 9000, Date.now() - 1000);
      const rp = await pr([PA, PB, PC, PA, 'x']);
      ok(JSON.stringify(rp) === JSON.stringify({ premium: [PA] }), '👑 premium-ciclo: sólo el que lo tiene ahora (ni el vencido, ni quien no)', JSON.stringify(rp));
      ok((await pr([])).error === 'datos' && (await pr(Array(11).fill(PA))).error === 'datos', 'y de a diez como mucho');
      const llega = [], envP = { DISCORD_TOKEN: 'tk-prem', AVISOS: { idFromName: () => 1, get: () => ({ fetch: async (u, op) => { llega.push([String(u), op.body]); return new Response('{"premium":[]}'); } }) } };
      const porRuta = async (k, body = '{"ids":[]}') => (await A.rutaAvisos(new Request('https://x/avisos/premium-ciclo', { method: 'POST', headers: k ? { 'x-lg-ciclo': k } : {}, body }), envP, '/avisos/premium-ciclo')).status;
      const kP = await A.claveCiclo('tk-prem');
      ok(await porRuta('') === 404 && await porRuta('otra') === 404 && await porRuta(kP, 'x'.repeat(1001)) === 413 && !llega.length && await porRuta(kP) === 200 && llega.length === 1,
        'sin la clave, como si no existiera; con ella, al objeto', JSON.stringify(llega));
      sql.exec('DELETE FROM pase_premium WHERE quien IN (?, ?)', PA, PB);
    }
    ok(!JSON.stringify(o.leer('primerizos')).includes(id(61)), 'la lista no queda en el estado de los primerizos: va a su tabla');
    pc = await prim(inact);
    ok(pc.inact.entran === 0 && pc.inact.salen === 0 && pc.inact.avisos === 0
      && sql.exec("SELECT COUNT(*) AS n FROM bandeja WHERE clave LIKE 'regreso:%'").toArray()[0].n === 2,
    'la misma lista otra vez: no escribe nada ni vuelve a avisar', JSON.stringify(pc));
    rv = await vclic(63, 'v-cypher');
    ok(rv.estado === 'activo' && /jugaste hace/.test(NU.respuestaTxt(rv)), 'quien no es inactivo no se anota: «jugaste hace poco»');
    const pubV = await NU.panel(o, { canal: CANAL_V, staff: STAFF_V, publicar: true, tipo: 'vuelve' });
    const postV = pedidos.filter((x) => x.m === 'POST /channels/' + CANAL_V + '/messages');
    ok(pubV.ok && pubV.nuevo && postV.length === 1 && /De regreso/.test(JSON.stringify(postV[0].body))
      && /evn:v-comp/.test(JSON.stringify(postV[0].body)) && /evn:v-no/.test(JSON.stringify(postV[0].body))
      && o.leer('nuevos_panel').canal === CANAL, 'el panel «De regreso», en su canal, con botones `evn:v-…`, sin tocar el de los nuevos', JSON.stringify(pubV));
    pedidos.length = 0;
    rv = await vclic(60, 'v-entr');
    ok(rv.estado === 'anotado' && rv.cuentas.entr === 1 && pedidos.some((x) => x.m === 'PATCH /channels/' + CANAL_V + '/messages/' + pubV.msg)
      && !pedidos.some((x) => x.m.startsWith('PATCH /channels/' + CANAL + '/')) && NU.cuentas(o).entr === 0,
    'un inactivo se anota: se edita SU panel y no el de los nuevos (tablas aparte)', JSON.stringify(rv));
    await vclic(61, 'v-entr');
    await vclic(62, 'v-entr');
    const stV = pedidos.filter((x) => x.m === 'POST /channels/' + STAFF_V + '/messages');
    ok(stV.length === 1 && /🔁 Ya hay 3 anotados para 🧠 Entrenamiento/.test(JSON.stringify(stV[0].body))
      && /De regreso · grupos de 3/.test(JSON.stringify(stV[0].body)), 'al llegar al grupo, el aviso al staff de «De regreso»');
    rv = await vclic(60, 'v-no');
    ok(rv.estado === 'todo_quitado' && rv.cuentas.entr === 2, '«Ya no puedo» de este panel sale de las suyas');
    const lsV = NU.lista(o);
    ok(lsV.vuelve.inactivos === 3 && lsV.vuelve.actividades.find((a) => a.id === 'entr').n === 2 && lsV.vuelve.panel.canal === CANAL_V,
      'la lista del Dashboard trae «De regreso» aparte, con cuántos inactivos hay');
    pc = await prim([[id(60), 46, hoyDia(46)], [id(62), 45, hoyDia(45)]]);
    ok(pc.inact.salen === 1 && !NU.inactivoDe(o, id(61)).estado.startsWith('si'), 'quien volvió a jugar sale de la lista (y ya no puede anotarse)');
    await o.olvidar({ quien: id(62) });
    ok(!sql.exec('SELECT 1 AS x FROM regreso_anot WHERE quien = ?', id(62)).toArray().length
      && !sql.exec('SELECT 1 AS x FROM regreso_inact WHERE quien = ?', id(62)).toArray().length, '«olvidarme» borra lo de «De regreso» también');
    ok((await NU.anotar(o, { quien: id(60), accion: 'v-otra' })).error === 'faltan datos', 'una actividad que no es de «De regreso» no entra');
    globalThis.fetch = antes;
  }
}

// ✅ VERIFICARSE EN DISCORD (28/11/2026), en el objeto de verdad: las tablas salen con el objeto, los pasos llegan por
// `/vdc-<paso>` y «olvidarme» se lleva lo suyo (el camino entero, con el Worker, está en probar_local.mjs)
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = { exec(q, ...ps) {
      const t = String(q).trim();
      if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
      const st = db.prepare(t);
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
      const r = st.run(...ps);
      return { toArray: () => [], rowsWritten: Number(r.changes) };
    } };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', TEMPORADA: 't1', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    const al = async (ruta, d) => (await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d) }))).json();
    const Q = '720000000000000001', I = '720000000000000002';
    ok(['vdc_borr', 'vdc_aka', 'vdc_hist', 'vdc_inv', 'vdc_hola'].every((t) => sql.exec('SELECT name FROM sqlite_master WHERE name = ?', t).toArray().length),
      'verificarse en Discord: sus cinco tablas salen con el objeto');
    let r = await al('vdc-borrador', { quien: Q, nuevo: true, aka: 'Nyl', cc: 'ar' });
    ok(r.ok && r.b.aka === 'Nyl', 'el formulario llega por /vdc-borrador', JSON.stringify(r));
    await al('vdc-borrador', { quien: Q, comp: 'activo' });
    await al('vdc-borrador', { quien: Q, inv: I });
    r = await al('vdc-reservar', { quien: Q });
    ok(r.ok && r.temp === 't1', 'reservar: el AKA queda a su nombre', JSON.stringify(r));
    r = await al('vdc-borrador', { quien: I, nuevo: true, aka: 'NYL', cc: 'cl' });
    ok(r.error === 'en_uso', 'otro con el mismo AKA (en mayúsculas): ya está en uso', JSON.stringify(r));
    r = await al('vdc-listo', { quien: Q, ya: false });
    ok(r.ok && r.entra && r.credito && r.credito.temp === 1, 'listo: entra, y la invitación cuenta', JSON.stringify(r));
    ok((await al('vdc-nada', { quien: Q })).error === 'no existe', 'un paso que no existe: no existe');
    await o.olvidar({ quien: Q });
    ok(!sql.exec('SELECT 1 FROM vdc_aka WHERE quien = ?', Q).toArray().length && !sql.exec('SELECT 1 FROM vdc_hist WHERE quien = ?', Q).toArray().length,
      '«olvidarme» borra su AKA y su historia');
  }
}

// 🎭 LOS ESTILOS DE JUEGO, TRES LUGARES QUE SE ABREN CON EVENTOS (28/11/2026), en el objeto de verdad: el ciclo manda los
// eventos y los umbrales (`juegosCiclo()`), cada lugar se llena si está abierto, un estilo va en un solo lugar y cada lugar
// tiene su cambio por temporada
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = { exec(q, ...ps) {
      const t = String(q).trim();
      if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
      const st = db.prepare(t);
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
      const r = st.run(...ps);
      return { toArray: () => [], rowsWritten: Number(r.changes) };
    } };
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', TEMPORADA: 't1', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    const NUE = '730000000000000001', VET = '730000000000000002', MED = '730000000000000003';
    const claves = { [NUE]: 'nue', [VET]: 'vet', [MED]: 'med' };
    o.claveDe = (q) => claves[q] || '';
    // un ciclo de antes (sin umbrales): la regla de antes, el 1.º libre y nada más
    ok(o.juegoAbre(NUE, 'nue') === 1 && o.juegoElige({ quien: NUE, juego: 'flow', temp: 't1', lugar: 2 }).error === 'cerrado',
      'estilos: sin los umbrales del ciclo, el 1.º libre como antes y el 2.º cerrado');
    o.juegosCiclo({ lugares: {}, niveles: { vet: { flow: 3, burla: 1 } }, exp: { nue: 4, vet: 47, med: 23, raro: 'x' }, um: [10, 20, 40] });
    ok(o.juegoAbre(NUE, 'nue') === 0 && o.juegoAbre(MED, 'med') === 2 && o.juegoAbre(VET, 'vet') === 3 && o.juegoAbre(A.DUENO, 'dlx') === 3,
      'estilos: con 4 eventos ningún lugar, con 23 dos, con 47 tres; el dueño los tres');
    ok(o.juegoElige({ quien: NUE, juego: 'flow', temp: 't1' }).error === 'cerrado', 'estilos: con 4 eventos todavía no elige (el 1.º se abre a los 10, con la Competitiva)');
    let r = o.juegoElige({ quien: MED, juego: 'flow', temp: 't1', lugar: 1 });
    r = o.juegoElige({ quien: MED, juego: 'burla', temp: 't1', lugar: 2 });
    ok(r.ok && r.elegidos.join() === 'flow,burla,' && r.abre === 2 && r.exp === 23 && r.um.join() === '10,20,40'
      && o.juegoElige({ quien: MED, juego: 'frio', temp: 't1', lugar: 3 }).error === 'cerrado',
      'estilos: con 23 llena el 1.º y el 2.º; el 3.º, cerrado hasta los 40', JSON.stringify(r).slice(0, 300));
    ok(o.juegoElige({ quien: MED, juego: 'flow', temp: 't1', lugar: 2 }).error === 'repetido', 'estilos: un estilo va en un solo lugar');
    r = o.juegoElige({ quien: MED, juego: 'metrica', temp: 't1', lugar: 2 });
    ok(r.ok && r.elegidos[1] === 'metrica' && r.viejos.includes('burla') && r.puedeL.join() === 'true,false,true'
      && o.juegoElige({ quien: MED, juego: 'poeta', temp: 't1', lugar: 2 }).error === 'ya'
      && o.juegoElige({ quien: MED, juego: 'poeta', temp: 't1', lugar: 1 }).ok,
      'estilos: cada lugar tiene su cambio por temporada (el 2.º lo usó; el 1.º todavía puede)', JSON.stringify(r.puedeL));
    o.juegoElige({ quien: VET, juego: 'flow', temp: 't1', lugar: 3 });
    const c = o.juegosCiclo({});
    ok(c.elegidos.med.lugares.join() === 'poeta,metrica,' && c.elegidos.med.juego === 'poeta' && c.elegidos.vet.lugares.join() === ',,flow',
      'estilos: el ciclo recibe los tres lugares de cada uno (y `juego`, el 1.º, para un ciclo viejo)', JSON.stringify(c.elegidos));
    const cu = o.juegoMio(VET, 't1').cuantos;
    ok(cu.flow === 1 && cu.metrica === 1 && cu.poeta === 1 && !cu.burla, 'estilos: «cuántos lo llevan» cuenta los tres lugares', JSON.stringify(cu));
    // 🎟️ quien ya había elegido antes de la regla (Dlx, 28/11/2026) conserva su 1.º lugar con pocos eventos; sólo el 1.º
    const HER = '730000000000000004';
    claves[HER] = 'her';
    o.juegosCiclo({ lugares: {}, niveles: {}, exp: { nue: 4, vet: 47, med: 23, her: 3 }, um: [10, 20, 40], her: ['her', 7] });
    ok(o.juegoAbre(HER, 'her') === 1 && o.juegoAbre(NUE, 'nue') === 0 && o.juegoElige({ quien: HER, juego: 'frio', temp: 't1' }).ok
      && o.juegoElige({ quien: HER, juego: 'flow', temp: 't1', lugar: 2 }).error === 'cerrado' && o.juegoMio(HER, 't1').abre === 1,
      'estilos: quien ya había elegido (la lista del ciclo) conserva su 1.º con 3 eventos; el 2.º sigue cerrado; los demás, la regla');
    await o.olvidar({ quien: MED });
    ok(!sql.exec('SELECT 1 FROM juego_elige WHERE quien = ?', MED).toArray().length && !sql.exec('SELECT 1 FROM juego_lugar WHERE quien = ?', MED).toArray().length,
      'estilos: «olvidarme» se lleva los tres lugares');
  }
}

// 👀 «¿LO LEÍ BIEN?» EN EL OBJETO (01/12/2026, `llaveConf()`): la primera respuesta de cada versión vale, la de otra versión es
// otra, lo raro no se anota, el ciclo lo lee por `/llaves-conf`; y «Algo está mal» entra a la cola de reportes como
// `organizador`, para ✅ Decidir (`/reportar`, el mismo de la página). Y /llave lleva «📋 Plantilla» (`kitListo()`)
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    console.log('\n👀 «¿lo leí bien?» en el objeto\n');
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        const r = st.run(...ps);
        return { toArray: () => [], rowsWritten: r.changes };
      },
    };
    const kv = new Map();
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
      { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) || null, put: async (k, v) => { kv.set(k, v); } } });
    await new Promise((r) => setTimeout(r, 5));
    const ORG = '832733202769641554', STF = '555666777888999000';
    const a = o.llaveConf({ k: '740:1', que: 'ok', quien: ORG });
    const b = o.llaveConf({ k: '740:1', que: 'mal', quien: STF });
    const c = o.llaveConf({ k: '740:2', que: 'mal', quien: STF });
    ok(a.ok && b.ya && b.que === 'ok' && b.quien === ORG && c.ok, '¿lo leí bien?: vale la primera respuesta de cada versión; otra versión es otra pregunta',
      JSON.stringify([a, b, c]));
    const malos = [{ k: '740', que: 'ok', quien: ORG }, { k: '740:1', que: 'quizas', quien: ORG }, { k: '740:3', que: 'ok', quien: 'nadie' }];
    ok(malos.every((d) => o.llaveConf(d).error === 'datos'), '¿lo leí bien?: sin versión, otra respuesta o sin cuenta, no se anota');
    const g = await (await o.fetch(new Request('https://avisos/llaves-conf'))).json();
    ok(g['740:1']?.que === 'ok' && g['740:2']?.que === 'mal' && Object.keys(g).length === 2, '¿lo leí bien?: el ciclo lo lee entero', JSON.stringify(g));
    // 🚫 «no vino» (22/12/2026): aparte de la respuesta, vale lo último, y vacío es «no faltó nadie»
    const f1 = o.llaveConf({ k: '740:1', que: 'falta', quien: ORG, nombres: ['Eze', 'Eze', '', 'Vandu'] });
    const g1 = await (await o.fetch(new Request('https://avisos/llaves-conf'))).json();
    o.llaveConf({ k: '740:1', que: 'falta', quien: ORG, nombres: [] });
    const g2 = await (await o.fetch(new Request('https://avisos/llaves-conf'))).json();
    ok(f1.ok && JSON.stringify(g1['740:1:f']?.nombres) === '["Eze","Vandu"]' && g1['740:1']?.que === 'ok' && g2['740:1:f']?.nombres.length === 0
      && o.llaveConf({ k: '740', que: 'falta', quien: ORG, nombres: ['Eze'] }).error === 'datos',
    'no vino: se guarda aparte de la respuesta, sin repetidos, y se puede corregir', JSON.stringify([g1, g2]));
    const r = await (await o.fetch(new Request('https://avisos/reportar', { method: 'POST',
      body: JSON.stringify({ quien: STF, llave: '740', que: 'organizador', texto: 'en cuartos ganó Mito', batalla: 'Cuartos' }) }))).json();
    const cola = JSON.parse(kv.get('reportes') || '[]');
    ok(r.ok && cola.some((x) => x.llave === '740' && x.que === 'organizador' && x.texto === 'en cuartos ganó Mito'),
      '«Algo está mal»: entra a la cola de reportes (✅ Decidir) como «organizador»', JSON.stringify(cola).slice(0, 200));
  }
}

// 🕵️ LAS PISTAS EN VIVO (01/12/2026): lo que no cuadra entre la llamada y la llave, sin IA ni transcripción. Cada tipo de
// pista, y que una batalla normal —los dos rapean, el público con el micrófono abierto, el beat sonando— no dé ninguna
{
  console.log('\n🕵️ las pistas en vivo: la llamada contra la llave\n');
  const ID = { ana: '710000000000000001', bea: '710000000000000002', cami: '710000000000000003', dora: '710000000000000004',
    eva: '710000000000000005', fio: '710000000000000006', juan: '710000000000000009', pub: '710000000000000099' };
  const L = { id: '9', rondas: [{ r: 'Octavos', b: [[['Ana', 'Bea'], '', ''], [['Cami', 'Dora'], '', ''], [['Eva', 'Fio'], '', '']] }] };
  const gente = (l) => String(l).split(/\s*[,+&]\s*/).map((n) => ({ n, id: ID[A.claveTurno(n)] || '' }));
  const idsDe = (l) => gente(l).map((y) => y.id).filter(Boolean);
  const ids = { ana: ID.ana, bea: ID.bea, cami: ID.cami, dora: ID.dora, eva: ID.eva, fio: ID.fio };
  const todos = Object.values(ID);
  const voz = (ha, x = {}) => Object.assign({ ab: Object.keys(ha).map((k) => ID[k]).concat([ID.pub]), en: todos,
    ha: Object.fromEntries(Object.entries(ha).map(([k, s]) => [ID[k], s])), mu: 60, mv: true, nk: {} }, x);
  const anotados = new Set([ID.ana, ID.bea]);
  const P = (v, o = {}) => {
    const sel = A.batallaVivo(L, v, idsDe, false);
    return { sel, ps: A.pistasVivo(L, v, sel, gente, Object.assign({ ids, insc: (id) => anotados.has(id) }, o)) };
  };
  const tipos = (ps) => ps.map((p) => p.tipo + (p.did ? ':' + Object.keys(ID).find((k) => ID[k] === p.did) : '')).join(',');

  // 0 · normal: Ana y Bea rapean (la de la llave), el público con el micrófono abierto, el beat suena y los apodos cuadran
  const n0 = P(voz({ ana: 40, bea: 35 }, { nk: { [ID.ana]: 'Ana', [ID.bea]: '#3 | UL | Bea' } }));
  ok(n0.sel && n0.sel.lados.join() === 'Ana,Bea' && n0.sel.porRap && !n0.ps.length,
    'una batalla normal (los dos rapean, el público con el micrófono abierto, el beat, «#3 | UL | Bea»): ninguna pista', tipos(n0.ps));
  // 1 · suplente: la llave dice Ana vs Bea, rapean Ana y Juan (no se anotó); Bea está y no rapea
  const n1 = P(voz({ ana: 40, juan: 38 }));
  const s1 = n1.ps[0] || {};
  ok(n1.sel.lados.join() === 'Ana,Bea' && n1.ps.length === 1 && s1.tipo === 'suplente' && s1.did === ID.juan && s1.bat === 'Octavos:0'
    && s1.dato.por.join() === 'Bea' && s1.dato.ins === 0 && s1.dato.llave === 0,
  'suplente: rapearon Ana y una cuenta que no es de la llave ni se anotó; Bea no rapeó', JSON.stringify(n1.ps));
  // 2 · tres en un 1 contra 1 (un «Pokémon»): Ana, Bea y Juan
  const n2 = P(voz({ ana: 30, bea: 30, juan: 25 }));
  ok(n2.sel.porRap && tipos(n2.ps) === 'tres:juan', 'tres cuentas rapean en un 1 contra 1: pista «tres» de la tercera', tipos(n2.ps));
  // 3 · el orden: rapean Eva y Fio y la llave dice Ana vs Bea
  const n3 = P(voz({ eva: 40, fio: 40 }));
  ok(n3.sel.lados.join() === 'Eva,Fio' && n3.sel.porRap && tipos(n3.ps) === 'orden' && n3.ps[0].dato.llave === 'Octavos:0'
    && n3.ps[0].dato.llaveLados.join() === 'Ana,Bea', 'la jugaron salteada: se anuncia la que rapean y queda la pista «orden»', tipos(n3.ps));
  // 4 · todavía rapeó uno solo de otra batalla (Cami): la de la llave no se anuncia —espera— y no se acusa a nadie
  const n4 = P(voz({ cami: 40 }));
  ok(n4.sel && n4.sel.esperaMic && n4.sel.otraRapea && n4.sel.lados.join() === 'Ana,Bea' && !n4.ps.length,
    'rapea Cami (de otra batalla de la ronda) y nadie de Ana vs Bea: la de la llave espera y no hay pista', JSON.stringify(n4.sel));
  const n4b = P(voz({ ana: 40 }));
  ok(!n4b.sel.esperaMic && n4b.sel.lados.join() === 'Ana,Bea' && !n4b.ps.length, 'si rapea alguien de la de la llave, ésa sale, sin pistas');
  // 5 · el apodo: Bea se llama «Cami» en la llamada (el nombre de OTRA cuenta) y Ana «xX troll Xx»
  const n5 = P(voz({ ana: 40, bea: 40 }, { nk: { [ID.ana]: 'xX troll Xx', [ID.bea]: 'Cami 🇨🇱' } }));
  const ap = Object.fromEntries(n5.ps.filter((p) => p.tipo === 'apodo').map((p) => [p.did, p.dato]));
  ok(n5.ps.length === 2 && ap[ID.bea] && ap[ID.bea].fuerte === 1 && ap[ID.bea].otro === ID.cami && ap[ID.ana] && ap[ID.ana].fuerte === 0,
    'apodos: el de Bea es el nombre de otra cuenta (fuerte); el de Ana no es de nadie (débil). Se compara por la cuenta', JSON.stringify(n5.ps));
  // 6 · rap sin beat, en una grabación donde ya sonó el bot de música; sin bot de música en la noche, nada
  const n6 = P(voz({ ana: 40, bea: 35 }, { mu: 0 }));
  ok(tipos(n6.ps) === 'sin_beat' && n6.ps[0].dato.rap === 75 && n6.ps[0].bat === 'Octavos:0', 'rap sin beat: 75 s en «Ana vs Bea»', tipos(n6.ps));
  ok(!P(voz({ ana: 40, bea: 35 }, { mu: 0, mv: false })).ps.length, 'si en la noche nunca sonó un bot de música, no se dice «sin beat»');
  // 7 · sin grabación (sólo micrófonos): batallaVivo como antes y ninguna pista de quién rapea (un micrófono abierto puede ser del público)
  const v7 = { ab: [ID.ana, ID.juan, ID.pub], en: todos };
  const n7 = P(v7);
  ok(JSON.stringify(n7.sel) === JSON.stringify(A.batallaVivo(L, v7, idsDe, false)) && n7.sel.lados.join() === 'Ana,Bea' && !n7.ps.length,
    'sin lo que se rapea, sólo micrófonos: la de la llave como antes y ninguna pista', tipos(n7.ps));
  ok(A.rapeando(v7) === null && A.rapeando(voz({ ana: 3 })).size === 1, '`rapeando()`: sin `ha` no se sabe (null)');
  // 8 · lo que se lleva el ciclo: sin las de un minuto, y sin el presentador (ajeno en 4 batallas de la misma llave)
  const fila = (bat, tipo, did, n) => ({ sv: 'FFA', llave: '9', bat, tipo, did, lados: '["Ana","Bea"]', dato: '{"rap":30}', n, t: 1 });
  const pc = A.pistasCiclo([fila('O:0', 'suplente', ID.juan, 3), fila('O:1', 'suplente', ID.eva, 1),
    ...[0, 1, 2, 3].map((i) => fila('O:' + i, i % 2 ? 'tres' : 'suplente', ID.pub, 5)), fila('', 'apodo', ID.pub, 4)]);
  ok(pc.length === 2 && pc[0][3] === 'suplente' && pc[0][4] === ID.juan && pc[0][5].join() === 'Ana,Bea' && pc[0][6].rap === 30
    && pc[1][3] === 'apodo', 'al ciclo: una de un minuto no va, el que habla en 4 batallas es el presentador; su apodo sí', JSON.stringify(pc));
  // 9 · `vozVivo()` guarda lo que se rapea de Railway y lo conserva si la foto siguiente viene de GitHub (sin `ha`)
  const est = {};
  const yo = { leer: (k) => est[k], guardar: (k, v) => { est[k] = v; } };
  const G = '111222333444';
  A.Avisos.prototype.vozVivo.call(yo, { g: { [G]: { ab: [ID.ana], en: todos, ha: { [ID.ana]: 40, x: 9 }, mu: 12, mv: 1, nk: { [ID.ana]: 'Ana\n' } } } }, 1000);
  A.Avisos.prototype.vozVivo.call(yo, { g: { [G]: { ab: [ID.ana, ID.bea], en: todos } } }, 61000);
  const g9 = est.voz_vivo.g[G];
  ok(g9.ab.length === 2 && g9.ha[ID.ana] === 40 && !('x' in g9.ha) && g9.mu === 12 && g9.mv === true && g9.th === 1000,
    'vozVivo: lo que se rapea queda de la foto de Railway aunque la siguiente venga de GitHub', JSON.stringify(g9));
  A.Avisos.prototype.vozVivo.call(yo, { g: { [G]: { ab: [], en: todos } } }, 1000 + A.VOZ_FRESCA + 1);
  ok(!est.voz_vivo.g[G].ha, 'y vence con `VOZ_FRESCA`, como los micrófonos');

  // 10 · el objeto de verdad (node:sqlite, sólo en esta PC): dos vueltas del vigía, y la ruta del ciclo
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (DatabaseSync) {
    const db = new DatabaseSync(':memory:');
    const sql = {
      exec(q, ...ps) {
        const t = String(q).trim();
        if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
        const st = db.prepare(t);
        if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
        st.run(...ps);
        return { toArray: () => [] };
      },
    };
    const kv = new Map([['turnos:nombres', JSON.stringify({ v: 1, n: ids })],
      ['web:lobby', JSON.stringify({ tabla: Object.keys(ids).map((k, i) => ({ n: k[0].toUpperCase() + k.slice(1), k, ovr: 80 - i })) })]]);
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async (k) => kv.get(k) ?? null } });
    await new Promise((r) => setTimeout(r, 5));
    const T = Date.parse('2026-12-01T23:00:00Z');
    sql.exec("INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) VALUES ('9', '2', 'FFA', ?, 'x', ?, ?, ?, ?, '[]')",
      G, T - 60000, T, '# COPA\n`[ OCTAVOS ]`\n⌞Ana 🇦🇷⌝ 🆚 ⌞Bea 🇨🇱⌝\n⌞Cami 🇻🇪⌝ 🆚 ⌞Dora 🇲🇽⌝\n', T);
    const foto = (t) => o.vozVivo({ g: { [G]: { sv: 'FFA', ab: [ID.ana, ID.juan], en: todos, ha: { [ID.ana]: 40, [ID.juan]: 38 }, mu: 50, mv: true } } }, t);
    foto(T);
    const n1v = await o.pistasVivoRonda(T);
    foto(T + 60000);
    await o.pistasVivoRonda(T + 60000);
    foto(T + 70000);
    await o.pistasVivoRonda(T + 70000);   // una vuelta de más en el mismo minuto no suma
    const filas = sql.exec('SELECT tipo, did, bat, n FROM vivo_pista').toArray();
    ok(n1v === 1 && filas.length === 1 && filas[0].tipo === 'suplente' && filas[0].did === ID.juan && filas[0].n === 2,
      'el objeto: la misma pista en dos minutos es UNA fila con n = 2 (una vuelta de más en el mismo minuto no suma)', JSON.stringify(filas));
    const r = await (await o.fetch(new Request('https://avisos/mic-ciclo'))).json();
    ok(Array.isArray(r.filas) && r.pistas.length === 1 && r.pistas[0][3] === 'suplente' && r.pistas[0][0] === 'FFA' && r.pistas[0][7] === 2,
      'y el ciclo la lee por la ruta de siempre (`/avisos/mic-ciclo`, `pistas`)', JSON.stringify(r.pistas));
    ok(!JSON.stringify(o.leer('pistas_vivo')).includes(ID.juan), '🔒 el estado dice cuántas, nunca quién', JSON.stringify(o.leer('pistas_vivo')));
    ok(await o.pistasVivoRonda(T + 10 * 60000) === 0, 'sin la llamada al día no hace nada');
  } else console.log('  (sin node:sqlite: la parte del objeto no corre acá)');
}

// ── ✏️ EL CAMBIO DE AKA COMPRADO (02/12/2026, bot/tienda.js `pedirAka()` + la cola de «A mano»): qué nombre vale, que se
// cobra al pedirlo y una sola vez, que el ciclo lo lee, y que los Puntos vuelven solos si el ciclo lo rechaza o la Liga lo
// cancela —y se vuelven a cobrar si el ciclo lo aplicó igual—. El nombre lo revisa también el ciclo (bot/a_mano.py --auto)
{
  console.log('\n✏️ el cambio de AKA');
  const TI = await import('./tienda.js');
  const v = (n, ctx) => TI.validarAka(n, ctx);
  const OC = { oasis: 'oasis', parkjisunk: 'oasis', tigrito: 'tigrito' };
  const FAM = ['chuty', 'aczino'];
  ok(v('El Tigre').nuevo === 'El Tigre' && v('  Ana   María 🇦🇷 ').nuevo === 'Ana María' && v('Ржунимагу').nuevo && v('Lázaro').nuevo,
    'el AKA: un nombre común, sin bandera ni espacios de más, de cualquier alfabeto');
  ok(v('x').error === 'aka_corto' && v('!!').error === 'aka_corto' && v('a'.repeat(21)).error === 'aka_largo' && v('a'.repeat(20)).nuevo,
    'el AKA: de 2 a 20, con al menos 2 letras o números');
  ok(v('<@123>').error === 'aka_signos' && v('#canal').error === 'aka_signos' && v('A | B').error === 'aka_signos' && v('Fuego 🔥').error === 'aka_signos'
    && v('miweb.com').error === 'aka_link' && v('discord.gg/x').error,
  'el AKA: sin menciones, canales, barras, emojis ni links');
  ok(v('Put0').error === 'aka_feo' && v('El Hijodeputa').error === 'aka_feo' && v('Conchita').nuevo && v('Penelope').nuevo,
    'el AKA: el filtro de palabras, también con números en vez de letras (y lo que sólo se parece pasa)');
  ok(v('Tigrito', { actual: 'Tigrito 🇨🇴' }).error === 'aka_mismo' && v('Oasis', { ocupados: OC, yo: 'makmah' }).error === 'aka_ocupado'
    && v('Park Ji Sunk', { ocupados: OC, yo: 'oasis', actual: 'Oasis' }).nuevo && v('Chutyy', { famosos: FAM }).error === 'aka_famoso'
    && v('MC Aczino2', { famosos: FAM }).error === 'aka_famoso' && v('Trueno Jr', { famosos: FAM }).nuevo,
  'el AKA: no el suyo de hoy, no el nombre ni el alias de otro (su propio alias sí), no un famoso con sus adornos');
  ok(TI.claveAka('Lázaro 🇦🇷') === 'lazaro' && TI.claveAka('Ржунимагу') === 'ржунимагу' && TI.claveAka('Park-Ji Sunk') === 'parkjisunk',
    'la clave del AKA es la de comun/claves.py');

  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (!DatabaseSync) {
    console.log('  ⓘ sin node:sqlite: el cambio de AKA no se prueba sobre el objeto');
  } else {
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
    const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
      blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    const H = { DUENO: A.DUENO, diaET: A.diaET, rangoDiaET: A.rangoDiaET, semanaDeDia: A.semanaDeDia, claveValida: A.claveValida };
    const TIGRE = '410000000000000001', OASIS = '410000000000000002', POBRE = '410000000000000003', NADIE = '410000000000000004';
    const INI = 30000;
    const cat = {
      abierta: true, temp: 'T1', precios: [1000, 2000, 10000, 20000, 50000, 100000], desc: { prem: 0.8, col: 0.5, col_prem: 0.4 },
      regalos_semana: 3, regalo_dias: 14, deshacer_h: 24, baja_dias: 14,
      piezas: { X1: { c: 'aro', r: 1 }, S1: { c: 'serv', r: 2, t: ['pronto'], n: 'Cambio de nombre' } },
      vitrina: { ids: ['X1'], hasta: Date.now() + 7 * 86400000 }, colecciones: {}, ediciones: {}, gratis: {},
    };
    ok(TI.catalogoGuardar(o, { catalogo: cat }).ok, 'el catálogo de muestra, con el cambio de AKA «pronto»');
    const acc = (q, k, d, ini = INI) => TI.tiendaAccion(o, Object.assign({ quien: q, de: k, inicial: ini, desde: 0 }, d), H);
    const mia = (q, k) => TI.tiendaMia(o, { quien: q, de: k, inicial: INI, desde: 0 }, H);
    const saldo = (q, ini = INI) => o.saldo(q, 0, ini);
    const fila = (id) => sql.exec('SELECT * FROM a_mano WHERE id = ?', id).toArray()[0];
    const camp = (q, id) => sql.exec('SELECT titulo, cuerpo, url FROM bandeja WHERE quien = ? AND clave = ?', q, 'taka:' + id).toArray()[0];
    ok(acc(TIGRE, 'tigrito', { accion: 'aka', nuevo: 'El Tigre' }).error === 'pronto', 'con «pronto» en el catálogo no se vende');
    cat.piezas.S1.t = [];
    TI.catalogoGuardar(o, { catalogo: cat });
    ok(acc(TIGRE, 'tigrito', { accion: 'comprar', pieza: 'S1' }).error === 'aka_con_nombre' && saldo(TIGRE) === INI,
      'el cambio de AKA no se compra como una pieza (una página vieja lo cobraría sin cambiar nada)');
    ok(acc(TIGRE, 'tigrito', { accion: 'aka', nuevo: 'El Tigre' }).error === 'aka_sin_lista', 'sin el directorio del ciclo, nadie está en la Lista');
    o.rolesEstados({ dir: [{ id: TIGRE, k: 'tigrito', n: 'Tigrito 🇨🇴' }, { id: OASIS, k: 'oasis', n: 'Oasis' }, { id: POBRE, k: 'pobre', n: 'Pobre' }] });
    o.aManoEstados({ estados: {}, opciones: { insignias: [], paises: [], mes: [], eventos: [], aka: { ocupados: OC, famosos: FAM } } });
    ok((o.leer('a_mano_opc') || {}).aka && o.leer('a_mano_opc').aka.ocupados.parkjisunk === 'oasis', 'el ciclo le manda al objeto los nombres ocupados y los famosos');
    ok(acc(NADIE, 'nadie', { accion: 'aka', nuevo: 'Alguien' }).error === 'aka_sin_lista' && acc(TIGRE, 'tigrito', { accion: 'aka', nuevo: 'Oasis' }).error === 'aka_ocupado'
      && acc(TIGRE, 'tigrito', { accion: 'aka', nuevo: 'Chuty' }).error === 'aka_famoso' && acc(TIGRE, 'tigrito', { accion: 'aka', nuevo: 'x' }).error === 'aka_corto'
      && acc(POBRE, 'pobre', { accion: 'aka', nuevo: 'Rico' }, 5000).error === 'saldo' && saldo(TIGRE) === INI,
    'no se cobra: fuera de la Lista, un nombre de otro, un famoso, uno corto, o sin los Puntos');
    // 💸 se cobra al pedirlo, y una vez
    let r = acc(TIGRE, 'tigrito', { accion: 'aka', nuevo: '  El Tigre ', clave: 'akatigre01' });
    const f1 = fila('am-akatigre01');
    ok(r.ok && r.precio === 10000 && saldo(TIGRE) === INI - 10000 && f1 && f1.tipo === 'aka' && f1.estado === 'pendiente' && f1.quien === 'tienda:' + TIGRE
      && JSON.parse(f1.datos).nuevo === 'El Tigre' && JSON.parse(f1.datos).n === 'Tigrito 🇨🇴' && r.aka.estado === 'pendiente',
    'pedido: se cobran 10.000 al pedirlo y queda en la cola de «A mano», con el nombre de hoy y el nuevo', JSON.stringify([r, f1]));
    ok(acc(TIGRE, 'tigrito', { accion: 'aka', nuevo: 'El Tigre', clave: 'akatigre01' }).ya && saldo(TIGRE) === INI - 10000
      && acc(TIGRE, 'tigrito', { accion: 'aka', nuevo: 'Otro Tigre', clave: 'akatigre02' }).error === 'aka_pendiente' && saldo(TIGRE) === INI - 10000,
    'el mismo toque dos veces no cobra dos veces, y con uno esperando no se pide otro');
    const ci = o.aManoCiclo().pedidos.find((x) => x.id === 'am-akatigre01');
    ok(ci && ci.tipo === 'aka' && ci.datos.id === TIGRE && ci.datos.nuevo === 'El Tigre' && mia(TIGRE, 'tigrito').yo.aka.estado === 'pendiente',
      'el ciclo lo lee, y la Tienda lo muestra pendiente', JSON.stringify(ci));
    // ↩️ el ciclo lo rechaza: vuelven los Puntos, una vez
    o.aManoEstados({ estados: { 'am-akatigre01': { estado: 'error', error: 'Ese nombre ya es de otra persona de la Liga', t: Date.now() } } });
    o.aManoEstados({ estados: { 'am-akatigre01': { estado: 'error', error: 'otra vez', t: Date.now() } } });
    const c1 = camp(TIGRE, 'am-akatigre01');
    const y1 = mia(TIGRE, 'tigrito').yo.aka;
    ok(saldo(TIGRE) === INI && y1.estado === 'error' && /otra persona/.test(y1.error) && c1 && /no se hizo/.test(c1.titulo) && /10\.000 Puntos/.test(c1.cuerpo),
      'el ciclo lo rechaza: los Puntos vuelven una sola vez, con el motivo en la campana', JSON.stringify([saldo(TIGRE), y1, c1]));
    // ✅ el ciclo lo aplica: no se devuelve nada y avisa
    r = acc(TIGRE, 'tigrito', { accion: 'aka', nuevo: 'El Tigre', clave: 'akatigre03' });
    o.aManoEstados({ estados: { 'am-akatigre03': { estado: 'aplicado', error: '', t: Date.now() } } });
    const c3 = camp(TIGRE, 'am-akatigre03');
    ok(r.ok && saldo(TIGRE) === INI - 10000 && mia(TIGRE, 'tigrito').yo.aka.estado === 'aplicado' && c3 && c3.titulo === '✏️ Ya te llamas El Tigre'
      && /Tigrito/.test(c3.cuerpo), 'el ciclo lo aplica: queda cobrado y le avisa con su nombre nuevo', JSON.stringify(c3));
    // 🛑 la Liga lo cancela desde el Dashboard: vuelven los Puntos; si el ciclo igual lo aplicó, se cobran de nuevo
    acc(OASIS, 'oasis', { accion: 'aka', nuevo: 'Oasis Rey', clave: 'akaoasis01' });
    ok(saldo(OASIS) === INI - 10000 && o.duenoAMano({ op: 'cancelar', cual: 'am-akaoasis01' }).ok && saldo(OASIS) === INI
      && /canceló la Liga/.test(camp(OASIS, 'am-akaoasis01').cuerpo), 'cancelado desde el Dashboard: vuelven los Puntos');
    o.aManoEstados({ estados: { 'am-akaoasis01': { estado: 'aplicado', error: '', t: Date.now() } } });
    ok(saldo(OASIS) === INI - 10000 && fila('am-akaoasis01').estado === 'aplicado',
      'y si el ciclo ya lo estaba aplicando, el nombre cambió: la devolución se saca (se cobró por algo que pasó)');
    // ✋ lo de la Tienda no come los topes del Dashboard
    const dia = sql.exec("SELECT COUNT(*) AS n FROM a_mano WHERE tipo = 'aka'").toArray()[0].n;
    ok(dia >= 3 && A.A_MANO_TIENDA.includes('aka') && !A.A_MANO_TIPOS.includes('aka')
      && A.validarAMano({ tipo: 'aka', id: TIGRE, motivo: 'xxx', nuevo: 'Gratis' }, [{ id: TIGRE, k: 'tigrito', n: 'Tigrito' }], {}).error === 'no sé hacer eso',
    'el cambio de AKA no se pide desde el Dashboard (Dlx renombra gratis con `renombrar`), y lo de la Tienda va aparte');
  }
}

// 👯 LA LLAVE EN IMAGEN CON DUPLAS (DUO STYLE, DDS, 06/11/2026): el pedido de la llave le dice a la IA que una dupla va
// unida con « + » y el «vs» sólo entre los que se enfrentan (`OCR_PEDIDO_LLAVE`); el del afiche no cambia
{
  const pedidos = [];
  const env = { AI: { run: async (_m, q) => {
    pedidos.push(q.messages[0].content[0].text);
    return { response: 'LSD + JEIXDER vs REPLISAN + FECHA' };
  } } };
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70]);
  const r = await A.textoDeImagen(env, jpg, 'llave');
  await A.textoDeImagen(env, jpg, 'afiche');
  ok(pedidos[0] === A.OCR_PEDIDO_LLAVE && /«A \+ B vs C \+ D»/.test(pedidos[0]) && /MARK X SEÑOR G/.test(pedidos[0]),
    'la llave en imagen pide las duplas unidas: «A + B vs C + D» (no «MARK vs SEÑOR G»)');
  ok(r.texto === 'LSD + JEIXDER vs REPLISAN + FECHA', 'y lo que copia la IA vuelve tal cual');
  ok(pedidos[1] === A.OCR_PEDIDO && !/A \+ B vs/.test(pedidos[1]), 'el afiche se sigue pidiendo como antes');
}

if (fallas) {
  console.log(`\n❌ ${fallas} prueba(s) fallaron`);
  process.exit(1);
}
console.log('\n✅ los avisos cifran como el RFC y leen como Python');
