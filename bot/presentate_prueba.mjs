// 🙋 La prueba de «preséntate» en DRA (28/11/2026), sin Discord, sin Cloudflare y sin red:
//   1. el detector de calidad: campos de la plantilla (con faltas, sin tildes, con markdown, en un renglón), lo dicho suelto,
//      las 25 palabras, los emojis, «hola soy nuevo», la plantilla sin llenar y lo que busca
//   2. los mensajes: los topes de Discord, sin rayas largas ni voseo, la carta o «verifícate», el drop o el pendiente
//   3. el grabador con un Discord y un Worker de mentira: qué manda, qué publica, los frenos, la charla y el aviso de a tandas
//   4. el objeto de verdad (SQLite de Node): una vez por cuenta, verificado o pendiente, cobrar, la vuelta de cada hora, los
//      frenos, «Lo recibo yo», olvidarme y mudarCuenta
//   5. la ruta del Worker y el botón «Cobrar mi drop», contra el objeto de verdad
//
//     node bot/presentate_prueba.mjs
import * as P from './presentate.js';
import * as G from '../grabador/presentate.js';
import * as RC from './recibidor.js';
import * as VD from './verificar_dc.js';
import * as V from './vista.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + extra : '')); }
};
const H = 3600000, DIA = 24 * H;
const relojReal = Date.now;
let AHORA = Date.UTC(2026, 10, 28, 18, 0);   // 1 PM ET: de día
Date.now = () => AHORA;
const fetchReal = globalThis.fetch;

// ── 1. el detector ──────────────────────────────────────────────────────────────────────────────────────────────────
const REALES = [
  ['la plantilla llena', 'AKA: El Tigre\nPaís: Chile 🇨🇱\n¿Desde cuándo rapeas? 2 años\nTu estilo: técnico\nUn referente: Aczino\n'
    + '¿Qué buscas acá? (competir, aprender, cypher, comunidad) competir y aprender'],
  ['con markdown y emojis propios', '**AKA:** <:fuego:123456789012345678> Fulano 🔥\n**País:** 🇦🇷\n**Tu estilo:** punch'],
  ['todo en un renglón, sin tildes', 'aka: ElZurdo pais: mexico estilo: flow'],
  ['con faltas', 'aka - el pibe\npaiz: uruguay\nestilo = metrico\nrefentes: chuty y aczino'],
  ['contado suelto', 'Holaa me llamo juan, soy de colombia y rapeo hace 3 años, busco competir'],
  ['con mayúsculas y signos raros', 'NOMBRE >> KRATOS\nNACIONALIDAD :: Perú\nDESDE CUÁNDO RAPEAS?: desde 2019'],
  ['25 palabras sin plantilla', 'buenas gente! les cuento que soy un chico que viene del norte, me encanta el freestyle desde chiquito, '
    + 'escucho mucho rap y quiero mejorar con ustedes en las batallas y en los cyphers de la casa'],
  ['con viñetas', '• AKA: Nova\n• País: España\n• Un referente: Skone\n• ¿Qué buscas acá? comunidad'],
];
for (const [que, t] of REALES) ok(P.calidad(t).real, 'de verdad: ' + que, JSON.stringify(P.calidad(t)));
const NO = [
  ['«hola soy nuevo»', 'hola soy nuevo', true], ['«ola soi nuevo 🙂🔥»', 'Ola soi nuevo 🙂🔥', true],
  ['la plantilla sin llenar', P.PLANTILLA.campos.map((c) => c[1]).join('\n'), true],
  ['la plantilla con markdown y sin llenar', '**AKA:**\n**País:**\n**¿Desde cuándo rapeas?**\n**Tu estilo:**\n**Un referente:**\n**¿Qué buscas acá?** (competir, aprender, cypher, comunidad)', true],
  ['«jaja» 30 veces', 'jaja '.repeat(30), false], ['un saludo a otro', 'bienvenido bro!!', false],
  ['sólo emojis', '🔥🔥🔥 <:dragon:123456789012345678> 🐉', false], ['un link', 'https://youtube.com/watch?v=xyz', false],
  ['dos campos nada más', 'AKA: Pepe\nPaís: Chile', true],
];
for (const [que, t, intento] of NO) {
  const c = P.calidad(t);
  ok(!c.real && c.intento === intento, 'no cuenta: ' + que + (intento ? ' (se le manda la plantilla)' : ' (ni la plantilla)'), JSON.stringify(c));
}
{
  const c = P.calidad(REALES[0][1]);
  ok(c.campos.length === 6 && c.aka === 'El Tigre' && c.pais === 'Chile' && c.busca.join() === 'competir,aprender',
    'la plantilla llena: los seis campos, el AKA y el país como los escribió, y lo que busca', JSON.stringify(c));
  ok(P.calidad(REALES[2][1]).aka === 'ElZurdo' && P.calidad(REALES[2][1]).pais === 'mexico', 'en un renglón: cada campo con lo suyo');
  ok(P.calidad(REALES[4][1]).aka === 'juan' && P.calidad(REALES[4][1]).pais === 'Colombia', 'contado suelto: «me llamo juan», «soy de colombia»');
  ok(P.calidad(REALES[1][1]).pais === '🇦🇷' && P.calidad(REALES[1][1]).campos.includes('pais'), 'la bandera sola es el país');
  ok(P.calidad('¿Qué buscas acá? (competir, aprender, cypher, comunidad)\nAKA: x').busca.length === 0,
    'el paréntesis de la plantilla no es lo que busca, y una letra suelta no es una respuesta');
  const b = (t) => P.calidad('AKA: x\nPaís: Chile\n¿Qué buscas acá? ' + t).busca.join();
  ok(b('batallar') === 'competir' && b('aprender a improvisar') === 'aprender' && b('hacer cyphers') === 'cypher'
    && b('conocer gente y amigos') === 'comunidad' && b('saifer y amigos') === 'cypher,comunidad' && b('nada') === '',
  'lo que busca, con jerga y faltas: batallar, aprender, cyphers/saifer, amigos');
  ok(P.calidad('x'.repeat(5000) + '\nAKA: a\nPaís: b\nEstilo: c').real === false, 'lo de más de 2.000 letras no se mira (se corta)');
  const ak = P.calidad('AKA: ' + 'Muy'.repeat(30) + '\nPaís: ' + 'Argentina'.repeat(10) + '\nEstilo: x');
  ok(ak.aka.length <= 32 && ak.pais.length <= 24, 'el AKA y el país del aviso, cortos');
}

// ── 2. los mensajes ─────────────────────────────────────────────────────────────────────────────────────────────────
const LINKS = { verificar: '111111111111111101', eventos: '111111111111111102', nuevos: '111111111111111103', primeros: '111111111111111104',
  conversacion: '111111111111111105', crews: '111111111111111106' };
const QUIEN = '700000000000000001', CANAL = '111111111111111100';
/** Todos los componentes de un mensaje, en el árbol */
const todos = (m) => { const out = []; const ir = (c) => { if (!c || typeof c !== 'object') return; out.push(c); (c.components || []).forEach(ir); if (c.accessory) ir(c.accessory); }; (m.components || []).forEach(ir); return out; };
const textos = (m) => todos(m).filter((c) => c.type === 10).map((c) => c.content).join('\n');
//: el voseo (como `re_vos()` de bot/paneles_dra.py); «verificate-aqui» es el nombre de un canal, no un verbo
const VOS = /\b(tenés|podés|querés|sabés|entrá|mirá|anotate|verificate|jugá|elegí|sumate|vos)\b(?!-)/i;
function topes(m, que) {
  const cs = todos(m);
  const filas = cs.filter((c) => c.type === 1);
  const bots = cs.filter((c) => c.type === 2);
  ok(cs.length <= V.TOPES.componentes && textos(m).length <= V.TOPES.letras && filas.every((f) => f.components.length <= 5)
    && bots.every((b) => String(b.label || '').length <= 80 && (b.style === 5 ? /^https:\/\//.test(b.url) : String(b.custom_id || '').length <= 100)),
  que + ': dentro de los topes de Discord (componentes, letras, botones por fila, etiquetas, custom_id)');
  ok(!/[—]/.test(textos(m)) && !VOS.test(textos(m)), que + ': sin rayas largas y en «tú»', textos(m));
}
const CARTA = { media: { url: 'https://pub.r2.dev/fulano/servidor.webp' }, description: 'Carta servidor de Fulano' };
{
  const m = P.respuestaMsg({ quien: QUIEN, canal: CANAL, carta: CARTA, verificado: true, pago: 'nuevo', busca: ['competir'], links: LINKS, ev: 0 });
  topes(m, 'la respuesta (con carta y drop)');
  const bs = todos(m).filter((c) => c.type === 2);
  ok(todos(m).some((c) => c.type === 12 && c.items[0].media.url === CARTA.media.url), 'con carta: la imagen de su /card arriba');
  ok(bs.some((b) => b.custom_id === 'rsal:' + QUIEN + ':' + CANAL) && bs.some((b) => b.custom_id === 'dd:drop:x:' + QUIEN)
    && !bs.some((b) => /^prs:/.test(b.custom_id || '')) && !bs.some((b) => b.label === 'Verificarme'),
  'verificado y cobrado: «Saludar», «Abrir mi drop» (el dd:drop de siempre) y nada de verificarse');
  ok(textos(m).includes('<#' + LINKS.eventos + '>') && textos(m).includes('<#' + LINKS.nuevos + '>')
    && bs.some((b) => b.label === 'Eventos de hoy') && bs.some((b) => b.label === 'Para los nuevos'),
  'busca competir con 0 eventos: los eventos de hoy y «Para los nuevos»');
  const m2 = P.respuestaMsg({ quien: QUIEN, canal: CANAL, carta: null, verificado: false, pago: 'pendiente', busca: ['competir'], links: LINKS, ev: 5 });
  topes(m2, 'la respuesta (sin carta, pendiente)');
  const bs2 = todos(m2).filter((c) => c.type === 2);
  ok(!todos(m2).some((c) => c.type === 12) && textos(m2).includes('Verifícate en <#' + LINKS.verificar + '>') && textos(m2).includes('cobrar tu premio')
    && bs2.some((b) => b.custom_id === 'prs:cobrar:' + QUIEN + ':' + LINKS.verificar) && bs2.some((b) => b.label === 'Verificarme')
    && !bs2.some((b) => /^dd:/.test(b.custom_id || '')), 'sin verificar: «verifícate y te sale tu tarjeta», «verifícate para cobrar», «Cobrar mi drop»');
  ok(!bs2.some((b) => b.label === 'Para los nuevos') && !textos(m2).includes('primera vez'), 'con 5 eventos: «Para los nuevos» no va');
  const m3 = P.respuestaMsg({ quien: QUIEN, canal: CANAL, verificado: true, pago: 'nuevo', busca: ['aprender', 'cypher'], links: LINKS, ev: 1 });
  ok(textos(m3).includes('<#' + LINKS.primeros + '>') && (textos(m3).match(/cypher de voz/g) || []).length === 1
    && todos(m3).some((c) => c.label === 'Cypher primeros pasos'), 'aprender o cypher: el cypher «primeros pasos», una sola vez aunque digan los dos');
  const m4 = P.respuestaMsg({ quien: QUIEN, canal: CANAL, verificado: true, pago: 'nuevo', busca: ['comunidad'], links: LINKS, ev: 9 });
  ok(textos(m4).includes('<#' + LINKS.conversacion + '>') && textos(m4).includes('<#' + LINKS.crews + '>') && todos(m4).some((c) => c.label === 'Las crews'),
    'comunidad: #conversacion y las crews');
  const m5 = P.respuestaMsg({ quien: QUIEN, canal: CANAL, verificado: true, pago: 'nuevo', busca: [], links: {}, ev: 0 });
  topes(m5, 'la respuesta sin canales encontrados');
  ok(textos(m5).includes('#eventos-hoy') && !todos(m5).some((c) => c.type === 2 && c.style === 5 && /channels\/\d+\/$/.test(c.url || '')),
    'sin los canales: el nombre escrito y sin links rotos');
  const m6 = P.respuestaMsg({ quien: QUIEN, canal: CANAL, verificado: true, pago: 'ya', otra: true, busca: ['competir'], links: LINKS, ev: 0 });
  ok(textos(m6).includes('uno por cuenta') && !todos(m6).some((c) => /^dd:|^prs:/.test(c.custom_id || '')), 'otra vez y ya cobrado: sin botón de drop');
  const pl = P.plantillaMsg(QUIEN, LINKS);
  topes(pl, 'la plantilla');
  ok(textos(pl).includes(P.plantillaTexto()) && P.PLANTILLA.campos.every((c) => textos(pl).includes(c[1])), 'la plantilla, entera y para copiar');
  for (const e of ['cobrado', 'ya', 'verificate', 'sin_presentacion', 'red']) topes(P.cobrarMsg({ estado: e }, QUIEN, LINKS.verificar), 'cobrar: ' + e);
  ok((P.cobrarMsg({ estado: 'cobrado' }, QUIEN).flags & 64) && JSON.stringify(P.cobrarMsg({ estado: 'cobrado' }, QUIEN)).includes('dd:drop:x:' + QUIEN),
    'cobrado: sólo él lo ve, con «Abrir mi drop»');
  const sw = P.conAbrir(m2, QUIEN);
  ok(!JSON.stringify(sw).includes('prs:cobrar') && JSON.stringify(sw).includes('dd:drop:x:' + QUIEN) && JSON.stringify(sw.allowed_mentions) === '{"parse":[]}',
    'después de cobrar: el botón pasa a «Abrir mi drop», sin que suene nadie');
  ok(P.ROL_MIEMBRO === G.ROL_MIEMBRO && P.ROL_MIEMBRO === VD.ROL_MIEMBRO && P.MAX_TEXTO === G.MAX_TEXTO,
    'el rol de Miembro y el tope de letras: iguales en el Worker, el grabador y la verificación');
}

// ── 3. el grabador ──────────────────────────────────────────────────────────────────────────────────────────────────
{
  const CS = [{ id: '222222222222222001', name: '•「🙋」preséntate', type: 0 }, { id: '222222222222222002', name: '•「🚪」recibidor', type: 0 },
    { id: '222222222222222003', name: '•「✅」verificate-aqui', type: 0 }, { id: '222222222222222004', name: '〢🔥〉eventos-hoy', type: 5 }, { id: '222222222222222005', name: '✦🐣・evento-nuevos', type: 0 },
    { id: '222222222222222006', name: '【🌱】cypher primeros pasos', type: 2 }, { id: '222222222222222007', name: '💬˚┊conversacion', type: 0 }, { id: '222222222222222008', name: '🛡️˚┊crews', type: 15 },
    { id: '222222222222222009', name: '📢・eventos', type: 5 }, { id: '222222222222222010', name: 'presentate-viejo', type: 2 }];
  const C = G.resolver(CS);
  ok(C.escucha === '222222222222222001' && C.aviso === '222222222222222002' && C.verificar === '222222222222222003' && C.eventos === '222222222222222004' && C.nuevos === '222222222222222005' && C.primeros === '222222222222222006'
    && C.conversacion === '222222222222222007' && C.crews === '222222222222222008', 'los canales por nombre, con los nombres de hoy (el cypher de voz y el foro de crews)', JSON.stringify(C));
  ok(G.limpio('**x**_<@1>@everyone`') === '\\*\\*x\\*\\*\\_1everyone\\`', 'lo que escribió va sin menciones ni markdown', G.limpio('**x**_<@1>@everyone`'));

  const pedidos = [];
  let contesta = null;
  globalThis.fetch = async (url, op = {}) => {
    pedidos.push({ url: String(url), cuerpo: op.body ? JSON.parse(op.body) : null, h: op.headers || {} });
    if (String(url).endsWith('/presentate')) return new Response(JSON.stringify(contesta), { status: 200 });
    return new Response('{"id":"1"}', { status: 200 });
  };
  const log = [];
  const BOT = '1550026808404217926';
  const canales = new Map(CS.map((c) => [c.id, Object.assign({}, c, { permissionsFor: () => ({ has: () => true }) })]));
  const guild = { id: G.GUILD_DRA, members: { me: {} }, channels: { cache: { get: (id) => canales.get(id), values: () => CS.values() } } };
  const cliente = { user: { id: BOT }, guilds: { cache: new Map([[G.GUILD_DRA, guild]]) } };
  const timers = [];
  let reloj = AHORA;
  const R = new G.Presentate({ client: cliente, token: 't', vigia: 'https://w', clave: 'k', anotar: (...x) => log.push(x.join(' ')),
    programar: (fn, ms) => { timers.push(fn); return timers.length; }, ahora: () => reloj });
  R.canales();
  let k = 0;
  const msj = (texto, o = {}) => ({ id: '80000000000000' + String(++k).padStart(4, '0'), content: texto, webhookId: null, system: false,
    author: { id: o.autor || '700000000000000001', bot: !!o.bot }, guild: o.guild || guild,
    member: { roles: { cache: new Set(o.roles || []) } },
    channel: { id: o.canal || '222222222222222001', permissionsFor: () => ({ has: () => o.permisos !== false }) },
    mentions: { users: new Map((o.menciones || []).map((x) => [x, { id: x }])), repliedUser: o.respondeA ? { id: o.respondeA } : null } });
  const SECRETO = 'AKA: Fulanito\nPaís: Chile\nTu estilo: técnico';
  contesta = { ok: true, estado: 'nuevo', pago: 'nuevo', responder: P.respuestaMsg({ quien: '700000000000000001', canal: '222222222222222001', verificado: true, pago: 'nuevo', links: LINKS }),
    aviso: { nuevo: '700000000000000001', msg: '80000000000000' + '0001', canal: '222222222222222001', aka: 'Fulanito', pais: 'Chile', busca: ['competir'] } };
  await R.recibir(msj(SECRETO, { roles: [G.ROL_MIEMBRO] }));
  const alW = pedidos.find((p) => p.url === 'https://w/presentate');
  const resp = pedidos.find((p) => p.url.endsWith('/channels/222222222222222001/messages'));
  ok(alW && alW.h['x-lg-ciclo'] === 'k' && alW.cuerpo.texto === SECRETO && alW.cuerpo.autor === '700000000000000001' && alW.cuerpo.g === G.GUILD_DRA
    && alW.cuerpo.miembro === true && alW.cuerpo.links.primeros === '222222222222222006' && alW.cuerpo.links.crews === '222222222222222008',
  'al Worker: con la clave del ciclo, el texto, quién, si tiene el Miembro y los canales de los links');
  ok(resp && resp.cuerpo.message_reference.message_id === alW.cuerpo.msg && JSON.stringify(resp.cuerpo.allowed_mentions) === '{"parse":[],"replied_user":true}'
    && resp.cuerpo.flags === 32768, 'la respuesta: contestando al mensaje, sólo le suena a quien se presentó');
  ok(!pedidos.some((p) => p.url.endsWith('/channels/222222222222222002/messages')) && timers.length === 1 && R.porAvisar.length === 1,
    'el aviso a los recibidores no sale enseguida: espera el minuto, como la bienvenida');
  // dos más en el mismo minuto (otras personas) y se cierra el minuto: UN aviso con los tres
  for (const a of ['700000000000000002', '700000000000000003']) {
    contesta = Object.assign({}, contesta, { aviso: { nuevo: a, msg: '8' + a.slice(1), canal: '222222222222222001', aka: 'Otro', pais: '', busca: [] } });
    await R.recibir(msj('AKA: Otro\nPaís: Perú\nEstilo: flow', { autor: a }));
  }
  ok(timers.length === 1, 'un solo temporizador para los tres');
  await timers.shift()();
  const avs = pedidos.filter((p) => p.url.endsWith('/channels/222222222222222002/messages'));
  ok(avs.length === 1 && JSON.stringify(avs[0].cuerpo).includes('Se presentaron 3 personas') && JSON.stringify(avs[0].cuerpo.allowed_mentions) === '{"parse":[]}'
    && (JSON.stringify(avs[0].cuerpo).match(/"rcb:/g) || []).length === 3 && (JSON.stringify(avs[0].cuerpo).match(/"rsal:/g) || []).length === 3,
  'el aviso de a tandas: uno con los tres, «Lo recibo yo» y «Saludar» de cada uno, sin que suene nadie');
  topes(avs[0].cuerpo, 'el aviso de los recibidores');
  ok(log.length && log.every((l) => !l.includes('Fulanito') && !l.includes('técnico') && !l.includes('700000000000000001')),
    'el log: ni el texto, ni el nombre, ni el ID', log.join(' | '));
  const cuantos = () => pedidos.filter((p) => p.url === 'https://w/presentate').length;
  let antes = cuantos();
  await R.recibir(msj('AKA: Fulanito otra vez\nPaís: Chile\nEstilo: x'));
  ok(cuantos() === antes, 'la misma persona en 10 minutos: nada');
  reloj += 11 * 60000;
  for (const [t, o, que] of [['AKA: x\nPaís: y\nEstilo: z', { bot: true, autor: '7000000000000000a1' }, 'un bot'],
    ['AKA: x\nPaís: y\nEstilo: z', { canal: '222222222222222007', autor: '7000000000000000a2' }, 'otro canal'],
    ['AKA: x\nPaís: y\nEstilo: z', { guild: { id: '900000000000000001' }, autor: '7000000000000000a3' }, 'otro servidor'],
    ['AKA: x\nPaís: y\nEstilo: z', { permisos: false, autor: '7000000000000000a4' }, 'un canal donde no puede escribir'],
    ['¡bienvenido! AKA: x País: y Estilo: z', { respondeA: '700000000000000009', autor: '7000000000000000a5' }, 'una respuesta a otra persona'],
    ['bienvenido <@700000000000000009>', { menciones: ['700000000000000009'], autor: '7000000000000000a6' }, 'un saludo que menciona a otro'],
    ['x'.repeat(2001), { autor: '7000000000000000a7' }, 'más de 2.000 letras'], ['   ', { autor: '7000000000000000a8' }, 'vacío']]) {
    antes = cuantos();
    await R.recibir(msj(t, o));
    ok(cuantos() === antes, 'no se le pregunta al Worker: ' + que);
  }
  antes = cuantos();
  await R.recibir(msj('AKA: x\nPaís: y\nEstilo: z', { respondeA: BOT, autor: '7000000000000000b1' }));
  ok(cuantos() === antes + 1, 'una respuesta AL PANEL del bot sí es una presentación');
  // fuera de hora (3 AM ET): la respuesta sale, el aviso no
  reloj = Date.UTC(2026, 10, 29, 8, 0);
  contesta = Object.assign({}, contesta, { aviso: { nuevo: '7000000000000000c1', msg: '80000000000000c1', canal: '222222222222222001' } });
  const nAv = R.porAvisar.length;
  await R.recibir(msj('AKA: x\nPaís: y\nEstilo: z', { autor: '7000000000000000c1' }));
  ok(R.porAvisar.length === nAv && pedidos.filter((p) => p.url.endsWith('/channels/222222222222222001/messages')).length >= 4, 'de madrugada: la respuesta sí, el aviso a los recibidores no');
  // el tope del canal: 30 por hora
  R.horas = Array.from({ length: G.CANAL_HORA }, () => reloj - 1000);
  antes = cuantos();
  await R.recibir(msj('AKA: x\nPaís: y\nEstilo: z', { autor: '7000000000000000d1' }));
  ok(cuantos() === antes, 'con 30 en la última hora en el canal: nada');
  contesta = { ok: true, nada: true };
  R.horas = [];
  const n0 = pedidos.length;
  await R.recibir(msj('jajaja', { autor: '7000000000000000e1' }));
  ok(pedidos.length === n0 + 1, 'si el Worker dice «nada», no se publica nada');
  // varios en un aviso: hasta 4 con botones y el resto en la lista
  const muchos = Array.from({ length: 7 }, (_, i) => ({ nuevo: '70000000000000010' + i, msg: '80000000000000010' + i, canal: '222222222222222001', aka: 'A' + i }));
  const am = G.avisoMsg(muchos);
  ok(am.components.filter((c) => c.type === 1).length === G.AVISO_FILAS && (JSON.stringify(am).match(/<@70000000000000010/g) || []).length === 7,
    'siete juntos: cuatro con botones y los siete en la lista');
  topes(am, 'el aviso de siete');
  globalThis.fetch = fetchReal;
}

// ── 4. el objeto de verdad ──────────────────────────────────────────────────────────────────────────────────────────
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
} else {
  const A = await import('./avisos.js');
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
  const al = async (ruta, d) => (await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d) }))).json();
  let pv = 0;
  const miembros = (...ids) => { o.guardar('pase_v', 'v' + (++pv)); o.guardar('pase', { miembros: ids }); };
  const VER = '600000000000000001', NOV = '600000000000000002', ROLV = '600000000000000003', MSG = (x) => '9000000000000000' + String(x).padStart(3, '0');
  const C1 = '100000000000000001';
  const drops = (q) => sql.exec("SELECT origen FROM drops WHERE quien = ? AND origen LIKE 'presentate:%'", q).toArray().map((r) => r.origen);
  miembros(VER);

  let r = await al('presentate-pedir', { quien: VER, msg: MSG(1), canal: C1, real: true });
  ok(r.estado === 'nuevo' && r.pago === 'nuevo' && r.verificado && drops(VER).join() === 'presentate:' + VER,
    'verificado, primera presentación: el drop (`presentate:<id>`) y el aviso', JSON.stringify(r));
  const f = sql.exec('SELECT * FROM presentate WHERE quien = ?', VER).toArray()[0];
  ok(f && Object.keys(f).sort().join() === 'canal,msg,pago,quien,real,t,t_pago,t_resp', 'y se guardan sólo IDs y horas (nunca el texto)', JSON.stringify(f));
  const rp = sql.exec('SELECT * FROM rcb_pregunta WHERE msg = ?', MSG(1)).toArray()[0];
  ok(rp && rp.nuevo === VER && rp.etiqueta === 'presento', 'y su fila para «Lo recibo yo» del recibidor (etiqueta presento)');
  const rr = await al('recibidor-reclamar', { msg: MSG(1), quien: '500000000000000001' });
  ok(rr.estado === 'tuyo' && rr.nuevo === VER, '«Lo recibo yo» del aviso de la presentación funciona', JSON.stringify(rr));
  const pq = await al('recibidor-pedir', { msg: MSG(2), nuevo: VER, canal: C1, etiqueta: 'inscribirse' });
  ok(pq.estado === 'anotado', 'y presentarse no le frena al recibidor la respuesta a su primera pregunta', JSON.stringify(pq));
  r = await al('presentate-pedir', { quien: VER, msg: MSG(3), canal: C1, real: true });
  ok(r.estado === 'espera' && drops(VER).length === 1, 'otra presentación el mismo día: espera, sin otro drop');
  AHORA += DIA + 1;
  r = await al('presentate-pedir', { quien: VER, msg: MSG(4), canal: C1, real: true });
  ok(r.estado === 'otra' && r.pago === 'ya' && drops(VER).length === 1, 'al otro día: se le contesta, pero el drop es uno por cuenta', JSON.stringify(r));
  r = await al('presentate-pedir', { quien: VER, msg: MSG(5), canal: C1, real: false, intento: true });
  ok(r.estado === 'nada', 'ya presentado y escribe «hola»: nada (es charla)');

  // sin verificar: pendiente, cobrar, la vuelta de cada hora
  r = await al('presentate-pedir', { quien: NOV, msg: MSG(10), canal: C1, real: true });
  ok(r.estado === 'nuevo' && r.pago === 'pendiente' && !r.verificado && !drops(NOV).length, 'sin verificar: la respuesta sale, el drop queda pendiente');
  r = await al('presentate-cobrar', { quien: NOV });
  ok(r.estado === 'verificate' && !drops(NOV).length, '«Cobrar mi drop» sin verificarse: «verifícate»');
  miembros(VER, NOV);
  const n = P.revisar(o, AHORA, A.DUENO);
  const band = sql.exec("SELECT titulo, url FROM bandeja WHERE quien = ? AND clave = 'presentate'", NOV).toArray()[0];
  ok(n === 1 && drops(NOV).length === 1 && band && band.url === P.URL_DROPS, 'la vuelta de cada hora: ya es Miembro, cobra solo, con aviso a su campana');
  ok(P.revisar(o, AHORA, A.DUENO) === 0 && drops(NOV).length === 1, 'y la vuelta siguiente no le da otro');
  r = await al('presentate-cobrar', { quien: NOV });
  ok(r.estado === 'ya' && drops(NOV).length === 1, 'tocar «Cobrar mi drop» después: «ya lo cobraste»');
  r = await al('presentate-pedir', { quien: ROLV, msg: MSG(20), canal: C1, real: true });
  ok(r.pago === 'pendiente', 'otro sin verificar (la lista del ciclo todavía no lo trae)');
  r = await al('presentate-cobrar', { quien: ROLV, rol: true });
  ok(r.estado === 'cobrado' && drops(ROLV).length === 1, 'con el rol de Miembro en el clic (firmado por Discord): cobra ya, sin esperar al ciclo');
  r = await al('presentate-cobrar', { quien: '600000000000000099', rol: true });
  ok(r.error === 'sin_presentacion', 'quien nunca se presentó no cobra nada');
  r = await al('presentate-pedir', { quien: '600000000000000098', msg: MSG(21), canal: C1, real: true, miembro: true });
  ok(r.pago === 'nuevo' && drops('600000000000000098').length === 1, 'el grabador vio el rol de Miembro: cobra al presentarse');

  // la plantilla
  const PL = '600000000000000050';
  r = await al('presentate-pedir', { quien: PL, msg: MSG(30), canal: C1, real: false, intento: true });
  ok(r.estado === 'plantilla', '«hola soy nuevo»: la plantilla');
  r = await al('presentate-pedir', { quien: PL, msg: MSG(31), canal: C1, real: false, intento: true });
  ok(r.estado === 'espera', 'y otra vez en el día: no se la repite');
  r = await al('presentate-pedir', { quien: PL, msg: MSG(32), canal: C1, real: false, intento: false });
  ok(r.estado === 'nada', 'lo que no es nada: nada');
  r = await al('presentate-pedir', { quien: PL, msg: MSG(33), canal: C1, real: true });
  ok(r.estado === 'nuevo' && r.pago === 'pendiente', 'y si después se presenta de verdad, cuenta como su primera');

  // el tope de la hora entre todos
  o.guardar('prs_hora', { h: Math.floor(AHORA / H), n: P.HORA_MAX });
  r = await al('presentate-pedir', { quien: '600000000000000060', msg: MSG(40), canal: C1, real: true });
  ok(r.estado === 'nada' && r.por === 'hora' && !sql.exec('SELECT 1 FROM presentate WHERE quien = ?', '600000000000000060').toArray().length,
    'con 30 respuestas en la hora: nada, y no queda anotado (cuando vuelva a escribir, cuenta)');
  o.guardar('prs_hora', {});
  r = await al('presentate-pedir', { quien: 'x', msg: MSG(41), canal: C1, real: true });
  ok(r.error === 'faltan datos', 'sin un ID de verdad: faltan datos');

  // mudarCuenta y olvidarme
  const NUEVA = '600000000000000077';
  const m0 = await o.mudarCuenta({ viejo: VER, nuevo: NUEVA });
  ok(m0.ok && !m0.fallas.length && !sql.exec('SELECT 1 FROM presentate WHERE quien = ?', VER).toArray().length, 'mudar: la fila pasa a la cuenta nueva', JSON.stringify(m0));
  AHORA += DIA + 1;
  r = await al('presentate-pedir', { quien: NUEVA, msg: MSG(50), canal: C1, real: true });
  ok(r.estado === 'otra' && r.pago === 'ya' && !drops(NUEVA).filter((x) => x === 'presentate:' + NUEVA).length,
    'y la cuenta nueva no cobra un segundo drop por presentarse', JSON.stringify(r));
  // las dos con fila: queda lo mejor de las dos
  const DOS = '600000000000000080';
  await al('presentate-pedir', { quien: DOS, msg: MSG(60), canal: C1, real: false, intento: true });
  P.mudar(o, NOV, DOS);
  const fd = sql.exec('SELECT real, pago FROM presentate WHERE quien = ?', DOS).toArray()[0];
  ok(fd && fd.real === 1 && fd.pago === 1 && !sql.exec('SELECT 1 FROM presentate WHERE quien = ?', NOV).toArray().length,
    'las dos cuentas con fila: si una cobró, la nueva también figura cobrada');
  await o.olvidar({ quien: ROLV });
  ok(!sql.exec('SELECT 1 FROM presentate WHERE quien = ?', ROLV).toArray().length, 'olvidarme: su fila se va');

  // ── 5. la ruta del Worker y el botón, contra el objeto de verdad ───────────────────────────────────────────────
  const env = { AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: (url, op) => o.fetch(new Request(url, op)) }) } };
  const pedirR = async (d, Hh) => (await P.ruta(new Request('https://w/presentate', { method: 'POST', body: JSON.stringify(d) }), env, Hh)).json();
  const W1 = '600000000000000101';
  let w = await pedirR({ g: P.GUILD_DRA, canal: C1, autor: W1, msg: MSG(101), texto: 'AKA: Nube\nPaís: México\n¿Qué buscas acá? aprender', links: LINKS,
    miembro: true }, { carta: async () => CARTA });
  ok(w.ok && w.estado === 'nuevo' && w.pago === 'nuevo' && w.responder && w.aviso && w.aviso.aka === 'Nube' && w.aviso.busca.join() === 'aprender'
    && JSON.stringify(w.responder).includes(CARTA.media.url) && JSON.stringify(w.responder).includes('dd:drop:x:' + W1),
  'la ruta: presentación de verdad con el Miembro, la carta, el drop y el aviso', JSON.stringify(w).slice(0, 300));
  w = await pedirR({ g: P.GUILD_DRA, canal: C1, autor: '600000000000000102', msg: MSG(102), texto: 'hola soy nuevo', links: LINKS });
  ok(w.ok && w.estado === 'plantilla' && JSON.stringify(w.responder).includes('AKA:') && !w.aviso, '«hola soy nuevo» por la ruta: la plantilla, sin aviso');
  w = await pedirR({ g: P.GUILD_DRA, canal: C1, autor: '600000000000000103', msg: MSG(103), texto: 'jajaja' });
  ok(w.ok && w.nada, 'la charla: nada (ni el objeto)');
  w = await pedirR({ g: '900000000000000001', canal: C1, autor: '600000000000000104', msg: MSG(104), texto: 'AKA: a\nPaís: b\nEstilo: c' });
  ok(w.ok === false, 'de otro servidor: no');
  w = await pedirR({ g: P.GUILD_DRA, canal: C1, autor: '600000000000000105', msg: MSG(105), texto: 'x'.repeat(P.MAX_TEXTO + 1) });
  ok(w.ok === false, 'más de 2.000 letras: no');
  w = await pedirR({ g: P.GUILD_DRA, canal: C1, autor: '600000000000000106', msg: MSG(106), texto: 'AKA: Rayo\nPaís: Chile\nEstilo: flow' },
    { carta: async () => { throw new Error('sin KV'); } });
  ok(w.ok && w.responder && !JSON.stringify(w.responder).includes('"type":12') && JSON.stringify(w.responder).includes('prs:cobrar:600000000000000106'),
    'sin carta (o si falla buscarla): «verifícate y te sale tu tarjeta» y el pendiente');

  // el botón
  const pedidos = [];
  globalThis.fetch = async (url, op = {}) => { pedidos.push({ url: String(url), metodo: op.method, cuerpo: op.body ? JSON.parse(op.body) : null }); return new Response('{}'); };
  const pub = w.responder;
  const clic = (quien, roles, cid = 'prs:cobrar:600000000000000106:' + LINKS.verificar) => ({ type: 3, application_id: 'app', token: 'tok',
    guild_id: P.GUILD_DRA, message: pub, member: { user: { id: quien }, roles }, data: { custom_id: cid } });
  const esperas = [];
  const ctx = { waitUntil: (p) => esperas.push(p) };
  let resp = await (P.boton(clic('600000000000000999', [P.ROL_MIEMBRO]), env, ctx, A.DUENO)).json();
  ok(resp.type === 4 && (resp.data.flags & 64) && !esperas.length, 'otra persona toca «Cobrar mi drop»: un aviso sólo para ella, y no se toca nada');
  resp = await (P.boton(clic('600000000000000106', []), env, ctx, A.DUENO)).json();
  await Promise.all(esperas.splice(0));
  ok(resp.type === 6 && pedidos.some((p) => p.metodo === 'POST' && JSON.stringify(p.cuerpo).includes('Primero verifícate'))
    && !pedidos.some((p) => p.metodo === 'PATCH') && !drops('600000000000000106').length, 'sin el Miembro: «primero verifícate», sólo para él');
  pedidos.length = 0;
  resp = await (P.boton(clic('600000000000000106', [P.ROL_MIEMBRO]), env, ctx, A.DUENO)).json();
  await Promise.all(esperas.splice(0));
  const patch = pedidos.find((p) => p.metodo === 'PATCH' && p.url.endsWith('/messages/@original'));
  ok(resp.type === 6 && drops('600000000000000106').length === 1 && patch && !JSON.stringify(patch.cuerpo).includes('prs:cobrar')
    && JSON.stringify(patch.cuerpo).includes('dd:drop:x:600000000000000106') && pedidos.some((p) => p.metodo === 'POST' && JSON.stringify(p.cuerpo).includes('¡Listo!')),
  'con el Miembro: cobra, el botón de la respuesta pasa a «Abrir mi drop» y le dice «¡Listo!»');
  resp = await (P.boton(clic('600000000000000106', [P.ROL_MIEMBRO]), env, ctx, A.DUENO)).json();
  await Promise.all(esperas.splice(0));
  ok(drops('600000000000000106').length === 1, 'tocarlo otra vez no da otro');
  resp = await (P.boton(clic('600000000000000106', [], 'prs:otra:600000000000000106'), env, ctx, A.DUENO)).json();
  ok(resp.type === 4, 'un botón que no se entiende: «ya no anda»');
  globalThis.fetch = fetchReal;
}

Date.now = relojReal;
console.log(fallas ? `\n  🔴 ${fallas} fallo(s), ${bien} bien\n` : `\n  ✅ preséntate: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
