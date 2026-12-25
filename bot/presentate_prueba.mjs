// 🙋 La prueba de «preséntate» en DRA (28/11/2026), sin Discord, sin Cloudflare y sin red:
//   1. el detector de calidad: campos de la plantilla (con faltas, sin tildes, con markdown, en un renglón), lo dicho suelto,
//      las 25 palabras, los emojis, «hola soy nuevo», la plantilla sin llenar y lo que busca
//   2. los mensajes: los topes de Discord, sin rayas largas ni voseo, la carta o «verifícate», el drop o el pendiente
//   3. el grabador con un Discord y un Worker de mentira: qué manda, qué publica, los frenos, la charla y el aviso de a tandas
//   4. el objeto de verdad (SQLite de Node): una vez por cuenta, verificado o pendiente, cobrar, la vuelta de cada hora, los
//      frenos, «Lo recibo yo», olvidarme y mudarCuenta
//   5. la ruta del Worker y el botón «Cobrar mi drop», contra el objeto de verdad
//   6. la segunda manera: «Presentarme» y el formulario (los topes, leerlo, la regla de 3, las copias del grabador, y de punta
//      a punta: la presentación, la respuesta, el aviso, el drop una vez, ya presentado, pendiente, la hora y la madrugada)
//   🔽 y la plantilla sencilla (Dlx, 28/11/2026, tarde): AKA, País, ¿Qué buscas? y «Algo más de ti» opcional; 2 de 3 o 15 palabras
//
//     node bot/presentate_prueba.mjs
import * as P from './presentate.js';
import * as G from '../grabador/presentate.js';
import * as RC from './recibidor.js';
import * as VD from './verificar_dc.js';
import * as V from './vista.js';
import * as BZ from './buzon.js';
import * as BV from './buzon_vista.js';
V.MARCA.si = false;   // 👣 las direcciones, sin su `?de=dc-…`: la marca la mira pasos_prueba.mjs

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
REALES.push(['dos de los tres (la regla sencilla, Dlx 28/11)', 'AKA: Pepe\nPaís: Chile'],
  ['la plantilla nueva llena', P.PLANTILLA.campos.map((c, i) => c[1] + ' ' + ['Nube', 'México', 'competir', 'rapeo hace 2 años'][i]).join('\n')],
  ['15 palabras', 'me encanta el freestyle desde chiquito y quiero mejorar mucho con ustedes en todas las batallas']);
for (const [que, t] of REALES) ok(P.calidad(t).real, 'de verdad: ' + que, JSON.stringify(P.calidad(t)));
ok(!P.calidad('jaja jaja jaja jaja jaja jaja jaja jaja jaja jaja jaja jaja jaja jaja jaja jaja').real
  && !P.calidad('ab cd ef gh ij ab cd ef gh ij ab cd ef gh ij ab').real, '15 palabras repetidas no son 15 palabras (hacen falta 10 distintas)');
ok(P.PLANTILLA.campos.map((c) => c[0]).join() === 'aka,pais,busca,mas' && P.CUENTAN.join() === 'aka,pais,busca' && P.CAMPOS_MIN === 2,
  'la plantilla sencilla: AKA, País, ¿Qué buscas? y «Algo más de ti» opcional; cuentan 2 de los 3');
const NO = [
  ['«hola soy nuevo»', 'hola soy nuevo', true], ['«ola soi nuevo 🙂🔥»', 'Ola soi nuevo 🙂🔥', true],
  ['la plantilla sin llenar', P.PLANTILLA.campos.map((c) => c[1]).join('\n'), true],
  ['la plantilla con markdown y sin llenar', '**AKA:**\n**País:**\n**¿Desde cuándo rapeas?**\n**Tu estilo:**\n**Un referente:**\n**¿Qué buscas acá?** (competir, aprender, cypher, comunidad)', true],
  ['«jaja» 30 veces', 'jaja '.repeat(30), false], ['un saludo a otro', 'bienvenido bro!!', false],
  ['sólo emojis', '🔥🔥🔥 <:dragon:123456789012345678> 🐉', false], ['un link', 'https://youtube.com/watch?v=xyz', false],
  ['un dato que cuenta y uno opcional', 'AKA: Pepe\nTu estilo: técnico', true],
  ['la plantilla nueva sin llenar, con el opcional', 'Algo más de ti (opcional):\nAKA:\nPaís:', true],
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
  // 🙋 lo suyo, sólo para él (el efímero del formulario): la carta, el drop, los pasos
  const m = P.listoMsg({ quien: QUIEN, canal: CANAL, msg: '900000000000000777', carta: CARTA, verificado: true, pago: 'nuevo', busca: ['competir'], links: LINKS, ev: 0 });
  topes(m, '«¡Listo!» (con carta y drop)');
  const bs = todos(m).filter((c) => c.type === 2);
  ok((m.flags & 64) && JSON.stringify(m.allowed_mentions) === '{"parse":[]}' && !textos(m).includes('<@'),
    '«¡Listo!» es efímero y sin menciones (no hay a quién avisar)');
  ok(todos(m).some((c) => c.type === 12 && c.items[0].media.url === CARTA.media.url), 'con carta: la imagen de su /card arriba');
  ok(bs.some((b) => b.url && b.url.endsWith('/' + CANAL + '/900000000000000777')) && bs.some((b) => b.custom_id === 'dd:drop:x:' + QUIEN)
    && !bs.some((b) => /^prs:|^rsal:/.test(b.custom_id || '')) && !bs.some((b) => b.label === 'Verificarme'),
  'verificado y cobrado: «Ver mi presentación», «Abrir mi drop» (el dd:drop de siempre), sin saludarse a sí mismo ni verificarse');
  ok(textos(m).includes('<#' + LINKS.eventos + '>') && textos(m).includes('<#' + LINKS.nuevos + '>')
    && bs.some((b) => b.label === 'Eventos de hoy') && bs.some((b) => b.label === 'Para los nuevos'),
  'busca competir con 0 eventos: los eventos de hoy y «Para los nuevos»');
  const m2 = P.listoMsg({ quien: QUIEN, canal: CANAL, msg: '900000000000000777', carta: null, verificado: false, pago: 'pendiente', busca: ['competir'], links: LINKS, ev: 5 });
  topes(m2, '«¡Listo!» (sin carta, pendiente)');
  const bs2 = todos(m2).filter((c) => c.type === 2);
  ok(!todos(m2).some((c) => c.type === 12) && textos(m2).includes('Verifícate en <#' + LINKS.verificar + '>') && textos(m2).includes('cobrar tu premio')
    && bs2.some((b) => b.custom_id === 'prs:cobrar:' + QUIEN + ':' + LINKS.verificar) && bs2.some((b) => b.label === 'Verificarme')
    && !bs2.some((b) => /^dd:/.test(b.custom_id || '')), 'sin verificar: «verifícate y te sale tu tarjeta», «verifícate para cobrar», «Cobrar mi drop»');
  ok(!bs2.some((b) => b.label === 'Para los nuevos') && !textos(m2).includes('primera vez'), 'con 5 eventos: «Para los nuevos» no va');
  const m3 = P.listoMsg({ quien: QUIEN, canal: CANAL, verificado: true, pago: 'nuevo', busca: ['aprender', 'cypher'], links: LINKS, ev: 1 });
  ok(textos(m3).includes('<#' + LINKS.primeros + '>') && (textos(m3).match(/cypher de voz/g) || []).length === 1
    && todos(m3).some((c) => c.label === 'Boombap 24/7'), 'aprender o cypher: el cypher de boombap, una sola vez aunque digan los dos');
  const m4 = P.listoMsg({ quien: QUIEN, canal: CANAL, verificado: true, pago: 'nuevo', busca: ['comunidad'], links: LINKS, ev: 9 });
  ok(textos(m4).includes('<#' + LINKS.conversacion + '>') && textos(m4).includes('<#' + LINKS.crews + '>') && todos(m4).some((c) => c.label === 'Las crews'),
    'comunidad: #conversacion y las crews');
  const m5 = P.listoMsg({ quien: QUIEN, canal: CANAL, verificado: true, pago: 'nuevo', busca: [], links: {}, ev: 0 });
  topes(m5, '«¡Listo!» sin canales encontrados');
  ok(textos(m5).includes('#eventos-hoy') && !todos(m5).some((c) => c.type === 2 && c.style === 5 && /channels\/\d+\/$/.test(c.url || '')),
    'sin los canales: el nombre escrito y sin links rotos');
  for (const e of ['cobrado', 'ya', 'verificate', 'sin_presentacion', 'red']) topes(P.cobrarMsg({ estado: e }, QUIEN, LINKS.verificar), 'cobrar: ' + e);
  ok((P.cobrarMsg({ estado: 'cobrado' }, QUIEN).flags & 64) && JSON.stringify(P.cobrarMsg({ estado: 'cobrado' }, QUIEN)).includes('dd:drop:x:' + QUIEN),
    'cobrado: sólo él lo ve, con «Abrir mi drop»');
  const sw = P.conAbrir(m2, QUIEN);
  ok(!JSON.stringify(sw).includes('prs:cobrar') && JSON.stringify(sw).includes('dd:drop:x:' + QUIEN) && JSON.stringify(sw.allowed_mentions) === '{"parse":[]}',
    'después de cobrar: el botón pasa a «Abrir mi drop», sin que suene nadie');
  ok(P.ROL_MIEMBRO === G.ROL_MIEMBRO && P.ROL_MIEMBRO === VD.ROL_MIEMBRO && P.MAX_TEXTO === G.MAX_TEXTO,
    'el rol de Miembro y el tope de letras: iguales en el Worker, el grabador y la verificación');
  ok(P.REACCION.real === '👋' && P.REACCION.plantilla === '📌' && [P.REACCION.real, P.REACCION.plantilla].every((x) => G.REACCIONES.includes(x)),
    'las reacciones del Worker son las que el grabador acepta');

  // 📬 el aviso a su buzón (escribiendo en el chat): lo que dice, y cómo se ve en su hilo privado y en la campana
  const a1 = P.avisoBuzon('nuevo', ['competir'], 0), a2 = P.avisoBuzon('pendiente', ['comunidad'], 9);
  ok(a1.titulo.length <= 120 && a1.cuerpo.length <= 240 && a2.cuerpo.length <= 240 && /ya es tuyo/.test(a1.cuerpo) && /Evento de Nuevos/.test(a1.cuerpo)
    && /^Verifícate para cobrar/.test(a2.cuerpo) && a2.url === V.URL_VINCULAR && /crew/.test(a2.cuerpo) && !/[—]/.test(a1.cuerpo + a2.cuerpo)
    && !VOS.test(a1.cuerpo + a2.cuerpo), 'el aviso del buzón: cabe en la campana (120 y 240), cobrado o «verifícate para cobrar», con su paso');
  ok(BZ.TIPOS[P.BANDEJA_TIPO] && !BZ.NO_PASA.includes(P.BANDEJA_TIPO) && BV.ICONOS[P.BANDEJA_TIPO], 'el tipo `presento` va a su hilo privado, con su ícono');
  const it1 = { quien: QUIEN, clave: P.BANDEJA_CLAVE, tipo: P.BANDEJA_TIPO, t: AHORA, titulo: a1.titulo, cuerpo: a1.cuerpo, url: a1.url };
  const it2 = Object.assign({}, it1, { titulo: a2.titulo, cuerpo: a2.cuerpo, url: a2.url });
  const ctxB = { clave: 'nube', cs: ['servidor'], ahora: AHORA };
  ok(BV.imagenDe(it1, ctxB).includes('/nube/servidor.webp') && BV.imagenDe(it1, {}).includes('/discord/buzon/tarjeta.png'),
    'su imagen es SU carta (la de /card); sin carta, el ícono de la tarjeta');
  ok(BV.accionDe(it1).custom_id === 'dd:drop:x:' + QUIEN && BV.accionDe(it2).url === V.URL_VINCULAR,
    'su botón: «Abrir mi drop» (cobrado) o «Verificarme» (pendiente)');
  const hilo = BV.mensajeHilo(QUIEN, [it1], ctxB);
  ok(JSON.stringify(hilo).includes('/nube/servidor.webp') && JSON.stringify(hilo).includes('dd:drop:x:' + QUIEN) && textos(hilo).includes('Te presentaste'),
    'y así llega a su hilo privado del buzón: el aviso, su carta y «Abrir mi drop»');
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
    pedidos.push({ url: String(url), metodo: op.method || 'GET', cuerpo: op.body ? JSON.parse(op.body) : null, h: op.headers || {} });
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
  contesta = { ok: true, estado: 'nuevo', pago: 'nuevo', reaccion: P.REACCION.real,
    aviso: { nuevo: '700000000000000001', msg: '80000000000000' + '0001', canal: '222222222222222001', aka: 'Fulanito', pais: 'Chile', busca: ['competir'],
      saludo: '222222222222222007' } };
  await R.recibir(msj(SECRETO, { roles: [G.ROL_MIEMBRO] }));
  const alW = pedidos.find((p) => p.url === 'https://w/presentate');
  const reac = pedidos.find((p) => p.metodo === 'PUT' && /\/channels\/222222222222222001\/messages\/\d+\/reactions\//.test(p.url));
  ok(alW && alW.h['x-lg-ciclo'] === 'k' && alW.cuerpo.texto === SECRETO && alW.cuerpo.autor === '700000000000000001' && alW.cuerpo.g === G.GUILD_DRA
    && alW.cuerpo.miembro === true && alW.cuerpo.links.primeros === '222222222222222006' && alW.cuerpo.links.crews === '222222222222222008',
  'al Worker: con la clave del ciclo, el texto, quién, si tiene el Miembro y los canales de los links');
  ok(reac && reac.url.endsWith('/' + alW.cuerpo.msg + '/reactions/' + encodeURIComponent('👋') + '/@me') && reac.h.Authorization === 'Bot t'
    && !pedidos.some((p) => p.metodo === 'POST' && p.url.endsWith('/channels/222222222222222001/messages')),
  '📬 en el canal NO se publica nada: sólo la reacción 👋 a su presentación (lo suyo va a su buzón)');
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
    && JSON.stringify(avs[0].cuerpo).includes('rsal:700000000000000001:222222222222222007')
    && (JSON.stringify(avs[0].cuerpo).match(/"rcb:/g) || []).length === 3 && (JSON.stringify(avs[0].cuerpo).match(/"rsal:/g) || []).length === 3,
  'el aviso de a tandas: uno con los tres, «Lo recibo yo» y «Saludar» de cada uno (que saluda en #conversacion), sin que suene nadie');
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
  ok(R.porAvisar.length === nAv && pedidos.filter((p) => p.metodo === 'PUT' && p.url.includes('/reactions/')).length >= 4, 'de madrugada: la reacción sí, el aviso a los recibidores no');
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
  contesta = { ok: true, estado: 'plantilla', reaccion: P.REACCION.plantilla };
  await R.recibir(msj('hola soy nuevo', { autor: '7000000000000000e2' }));
  ok(pedidos.slice(-1)[0].metodo === 'PUT' && pedidos.slice(-1)[0].url.includes(encodeURIComponent('📌')), '«hola soy nuevo»: sólo 📌 (el panel fijado ya explica cómo)');
  contesta = { ok: true, estado: 'nuevo', reaccion: '🔥' };
  const n1 = pedidos.length;
  await R.recibir(msj('AKA: x\nPaís: y', { autor: '7000000000000000e3' }));
  ok(pedidos.length === n1 + 1, 'una reacción que no es de las dos: nada');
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
  ok(f && Object.keys(f).sort().join() === 'busca,canal,msg,pago,quien,real,t,t_pago,t_resp' && /^(,[a-z]+)*,?$/.test(f.busca),
    'y se guardan sólo IDs, horas y la categoría de lo que busca (nunca el texto)', JSON.stringify(f));
  {
    // 👥 «N personas buscan lo mismo que tú» (28/11/2026): un número de verdad, no aleatorio; con menos de 3, nada
    for (let k = 0; k < 4; k++) {
      sql.exec("INSERT OR REPLACE INTO presentate (quien, real, msg, canal, t, pago, t_resp, busca) VALUES (?, 1, '1', '1', 1, 1, 1, ?)",
        '7000000000000000' + String(10 + k), k < 3 ? ',competir,' : ',cypher,');
    }
    ok(P.parecidos(o, VER, ['competir']) === 3 && P.parecidos(o, VER, ['competir', 'cypher']) === 4 && P.parecidos(o, VER, ['aprender']) === 0
      && P.parecidos(o, VER, []) === 0, 'parecidos: los que buscan algo de lo mismo (sin contarte a ti)');
    ok(P.lineaParecidos(3, ['competir']).includes('3 personas') && P.lineaParecidos(2, ['competir']) === '' && P.lineaParecidos(9, []) === '',
      'la línea sale desde 3, y sin lo que busca no sale');
    ok(P.buscaFila(['cypher', 'x', 'competir']) === ',competir,cypher,' && P.buscaFila('competir') === '', 'la categoría: sólo las cuatro, en su orden');
    const lm = V.textoV2(P.listoMsg({ quien: VER, canal: C1, msg: MSG(1), pago: 'nuevo', busca: ['competir'], parecidos: 5 }));
    ok(lm.includes('5 personas') && lm.includes('(competir)'), 'el «¡Listo!» del formulario lo dice', lm);
    ok(P.avisoBuzon('nuevo', ['competir'], 0, 5).cuerpo.includes('5 personas de DRA buscan lo mismo que tú')
      && !P.avisoBuzon('nuevo', ['competir'], 0, 1).cuerpo.includes('personas'), 'y tu aviso del buzón también (desde 3)');
    sql.exec("DELETE FROM presentate WHERE quien LIKE '70000000000000%'");
  }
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
  const pedirR = async (d) => (await P.ruta(new Request('https://w/presentate', { method: 'POST', body: JSON.stringify(d) }), env)).json();
  const buzonDe = (q) => sql.exec("SELECT tipo, titulo, cuerpo, url, visto FROM bandeja WHERE quien = ? AND clave = 'presentate'", q).toArray()[0];
  const W1 = '600000000000000101';
  let w = await pedirR({ g: P.GUILD_DRA, canal: C1, autor: W1, msg: MSG(101), texto: 'AKA: Nube\nPaís: México\n¿Qué buscas acá? aprender', links: LINKS,
    miembro: true });
  ok(w.ok && w.estado === 'nuevo' && w.pago === 'nuevo' && w.reaccion === '👋' && !w.responder && w.aviso && w.aviso.aka === 'Nube'
    && w.aviso.busca.join() === 'aprender' && w.aviso.saludo === LINKS.conversacion && drops(W1).length === 1,
  'la ruta del chat: 👋 y nada más para el canal, el drop, y el aviso a los recibidores (Saludar, en #conversacion)', JSON.stringify(w).slice(0, 300));
  const b1 = buzonDe(W1);
  ok(b1 && b1.tipo === 'presento' && b1.visto === 0 && /ya es tuyo/.test(b1.cuerpo) && /aprender/i.test(b1.cuerpo),
    '📬 y lo suyo a su buzón: «tu drop ya es tuyo» y su paso (aprender), sin ver', JSON.stringify(b1));
  w = await pedirR({ g: P.GUILD_DRA, canal: C1, autor: '600000000000000102', msg: MSG(102), texto: 'hola soy nuevo', links: LINKS });
  ok(w.ok && w.estado === 'plantilla' && w.reaccion === '📌' && !w.responder && !w.aviso && !buzonDe('600000000000000102'),
    '«hola soy nuevo» por la ruta: sólo 📌, sin aviso ni buzón');
  w = await pedirR({ g: P.GUILD_DRA, canal: C1, autor: '600000000000000103', msg: MSG(103), texto: 'jajaja' });
  ok(w.ok && w.nada, 'la charla: nada (ni el objeto)');
  w = await pedirR({ g: '900000000000000001', canal: C1, autor: '600000000000000104', msg: MSG(104), texto: 'AKA: a\nPaís: b\nEstilo: c' });
  ok(w.ok === false, 'de otro servidor: no');
  w = await pedirR({ g: P.GUILD_DRA, canal: C1, autor: '600000000000000105', msg: MSG(105), texto: 'x'.repeat(P.MAX_TEXTO + 1) });
  ok(w.ok === false, 'más de 2.000 letras: no');
  w = await pedirR({ g: P.GUILD_DRA, canal: C1, autor: '600000000000000106', msg: MSG(106), texto: 'AKA: Rayo\nPaís: Chile\nEstilo: flow' });
  ok(w.ok && w.pago === 'pendiente' && /^Verifícate para cobrar/.test(buzonDe('600000000000000106').cuerpo),
    'sin verificar: el drop pendiente, y su buzón dice «verifícate para cobrar»');

  // el botón
  const pedidos = [];
  globalThis.fetch = async (url, op = {}) => { pedidos.push({ url: String(url), metodo: op.method, cuerpo: op.body ? JSON.parse(op.body) : null }); return new Response('{}'); };
  const pub = P.listoMsg({ quien: '600000000000000106', canal: C1, msg: MSG(106), verificado: false, pago: 'pendiente', links: LINKS });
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
  'con el Miembro: cobra, el botón de su efímero pasa a «Abrir mi drop» y le dice «¡Listo!»');
  // la vuelta de cada hora: el pendiente que el ciclo trae como Miembro cobra, y su buzón se pisa (la misma fila, nueva otra vez)
  const W9 = '600000000000000109';
  await pedirR({ g: P.GUILD_DRA, canal: C1, autor: W9, msg: MSG(109), texto: 'AKA: Lento\nPaís: Perú' });
  sql.exec("UPDATE bandeja SET visto = 1 WHERE quien = ? AND clave = 'presentate'", W9);
  miembros(VER, NOV, W9);
  P.revisar(o, AHORA, A.DUENO);
  const b9 = buzonDe(W9);
  ok(drops(W9).length === 1 && b9 && b9.visto === 0 && /es tuyo/.test(b9.cuerpo) && sql.exec("SELECT COUNT(*) AS n FROM bandeja WHERE quien = ? AND clave = 'presentate'", W9).toArray()[0].n === 1,
    'se verifica: cobra solo, y su aviso del buzón pasa a «es tuyo» (la misma fila, sin ver otra vez)');
  resp = await (P.boton(clic('600000000000000106', [P.ROL_MIEMBRO]), env, ctx, A.DUENO)).json();
  await Promise.all(esperas.splice(0));
  ok(drops('600000000000000106').length === 1, 'tocarlo otra vez no da otro');
  resp = await (P.boton(clic('600000000000000106', [], 'prs:otra:600000000000000106'), env, ctx, A.DUENO)).json();
  ok(resp.type === 4, 'un botón que no se entiende: «ya no anda»');
  globalThis.fetch = fetchReal;

  // ── 6. 📝 la segunda manera: «Presentarme» y el formulario (Dlx: «q hayan esas 2 maneras») ─────────────────────────
  {
    // el formulario, contra los topes de Discord
    const md = P.modalMsg({ aka: 'Nube', pais: 'México' });
    const cs = md.data.components;
    ok(md.type === 9 && md.data.custom_id === P.ID_MODAL && md.data.title.length <= 45 && cs.length === 4
      && cs.map((c) => c.component.custom_id).join() === 'aka,pais,busca,mas',
      'el formulario: tipo 9, título de 45 o menos, y las cuatro de la plantilla (AKA, País, Qué buscas, Algo más de ti)');
    ok(cs.every((c) => c.type === 18 && c.label.length <= 45 && (!c.description || c.description.length <= 100) && c.component
      && (!c.component.placeholder || c.component.placeholder.length <= 100) && String(c.component.custom_id).length <= 100
      && !('label' in c.component)), 'cada pregunta en un Label (tipo 18): etiqueta, descripción y placeholder dentro de los topes');
    const sel = cs.find((c) => c.component.type === 3).component;
    ok(sel.custom_id === 'busca' && sel.min_values === 1 && sel.required === true && sel.max_values === 4 && sel.options.length === 4
      && sel.options.every((o2) => o2.label.length <= 100), '«¿Qué buscas?» es un menú de varias opciones (competir, aprender, cypher, comunidad), obligatorio');
    const tis = cs.filter((c) => c.component.type === 4).map((c) => c.component);
    ok(tis.length === 3 && tis.find((t) => t.custom_id === 'mas').style === 2 && tis.every((t) => t.max_length <= 4000 && t.min_length <= t.max_length && (!t.value || t.value.length <= t.max_length))
      && tis.find((t) => t.custom_id === 'aka').value === 'Nube' && tis.find((t) => t.custom_id === 'pais').value === 'México'
      && tis.filter((t) => t.required).map((t) => t.custom_id).join() === 'aka,pais',
    'el AKA y el país vienen llenos del padrón (un verificado sólo elige qué busca y manda); «Algo más de ti» es opcional');
    ok(!('value' in P.modalMsg({}).data.components[0].component), 'sin padrón, sin nada escrito');
    const viejo = P.modalMsg({}, false);
    ok(viejo.data.components.length === 4 && viejo.data.components.every((c) => c.type === 1 && c.components[0].type === 4 && c.components[0].label.length <= 45),
      'con `MODAL_LABEL = false`, las filas de texto de siempre (como la verificación)');
    // leerlo: el Label y las filas de siempre
    const envio = (vals, label = true) => ({ data: { custom_id: P.ID_MODAL, components: Object.entries(vals).map(([k, v]) => (label
      ? { type: 18, component: Array.isArray(v) ? { type: 3, custom_id: k, values: v } : { type: 4, custom_id: k, value: v } }
      : { type: 1, components: [{ type: 4, custom_id: k, value: v }] })) } });
    const f1 = P.leerModal(envio({ aka: 'Nube', pais: 'México', busca: ['competir', 'aprender'], mas: 'técnico, Aczino' }));
    ok(f1.aka === 'Nube' && f1.busca.join() === 'competir,aprender' && f1.mas === 'técnico, Aczino', 'se lee el Label (texto y menú)');
    const f2 = P.leerModal(envio({ aka: 'Nube', pais: 'Perú', busca: 'quiero batallar y hacer amigos' }, false));
    ok(P.deModal(f2).busca.join() === 'competir,comunidad' && P.deModal(f2).real, 'y las filas de siempre, con «qué buscas» escrito');
    ok(P.deModal(f1).real && P.deModal(f1).campos.join() === 'aka,pais,busca,mas' && P.deModal({ aka: 'Nube', pais: 'México', busca: ['cypher'] }).real,
      'cuenta con AKA, país y qué busca (lo de «Algo más» es opcional)');
    ok(!P.deModal({ aka: 'Nube', pais: 'México', busca: [], mas: 'mucho texto acá' }).real && !P.deModal({ aka: 'Nube', pais: 'x', busca: ['competir'] }).real,
      'sin qué busca, o con un dato de una letra, no cuenta');
    ok(P.seguro('<@123456789012345678> @everyone **hola** # titulo') === '@​everyone \\*\\*hola\\*\\* \\# titulo',
      'lo que escribió va sin menciones, sin @everyone y sin markdown que rompa el mensaje');
    const pm = P.presentacionMsg({ quien: QUIEN, f: P.deModal(f1), saludo: LINKS.conversacion });
    topes(pm, 'la presentación del formulario');
    const caja = pm.components.find((c) => c.type === 17);
    ok(JSON.stringify(pm.allowed_mentions) === '{"parse":[]}' && textos(pm).includes('Presentación de <@' + QUIEN + '>') && textos(pm).includes('Algo más')
      && !todos(pm).some((c) => c.type === 12) && JSON.stringify(caja).includes('<@' + QUIEN + '>')
      && !pm.components.some((c) => c.type === 10 && /<@/.test(c.content)),
    'la presentación: sus datos, y la mención ADENTRO del recuadro (ahí no avisa: no tiene que sonarle a nadie), sin carta');
    ok(todos(pm).some((c) => c.custom_id === 'rsal:' + QUIEN + ':' + LINKS.conversacion) && todos(pm).filter((c) => c.type === 2).length === 2
      && todos(pm).some((c) => c.type === 2 && c.custom_id === P.ID_BOTON && c.label === 'Preséntate tú'),
      'dos botones: «👋 Saludar» (en #conversacion) y al costado «🙋 Preséntate tú», el mismo formulario del panel');
    const FOTO = 'https://cdn.discordapp.com/avatars/' + QUIEN + '/abc.png?size=256';
    const pmf = P.presentacionMsg({ quien: QUIEN, f: P.deModal(f1), saludo: LINKS.conversacion, foto: FOTO });
    topes(pmf, 'la presentación con foto');
    ok(todos(pmf).some((c) => c.type === 9 && c.accessory && c.accessory.type === 11 && c.accessory.media.url === FOTO) && textos(pmf).includes('Presentación de <@' + QUIEN + '>'),
      'con su foto: una sección con la foto al costado de sus datos');
    ok(!todos(P.presentacionMsg({ quien: QUIEN, f: P.deModal(f1), foto: 'javascript:x' })).some((c) => c.type === 9), 'una foto que no es https no entra');
    const pp = P.presentacionPropia({ quien: QUIEN, f: P.deModal(f1), saludo: LINKS.conversacion });
    topes(pp, 'la presentación propia (por webhook)');
    const tp = textos(pp);
    ok(!pp.components.some((c) => c.type === 17) && (pp.flags & 32768) && !(pp.flags & 64) && JSON.stringify(pp.allowed_mentions) === '{"parse":[]}'
      && tp.startsWith('¡Hola! Soy <@' + QUIEN + '> (**Nube**), de ') && tp.includes('Vengo a competir y aprender.') && tp.includes('> ') && tp.includes('-# Se presentó con'),
      'la propia: sin recuadro, en primera persona («¡Hola! Soy @Nube (Nube)… Vengo a competir y aprender»), lo suyo citado, sin sonar', tp);
    ok(todos(pp).filter((c) => c.type === 2).length === 2 && !todos(pp).some((c) => c.type === 11),
      'y los dos botones abajo; su foto no va adentro (ya está al lado de su nombre)');
    ok(textos(P.presentacionPropia({ quien: QUIEN, f: { valores: { aka: 'Zurdo', pais: 'Chile' }, busca: ['competir', 'cypher', 'comunidad'] } }))
      .includes('Vengo a competir, hacer cyphers y conocer gente.'), 'lo que busca, dicho como lo diría la persona');
    const I1 = { member: { nick: 'Nube DRA', avatar: 'gg1', user: { id: QUIEN, username: 'nube', global_name: 'Nubecita', avatar: 'uu1' } } };
    ok(P.nombreDe(I1) === 'Nube DRA' && P.nombreDe({ member: { user: { id: QUIEN, username: 'nube', global_name: 'Nubecita' } } }) === 'Nubecita'
      && P.nombreDe({ user: { id: QUIEN, username: 'discordero' } }) === 'ero' && P.nombreDe({ user: { username: 'clyde' } }) === 'Rapero',
      'el nombre: su apodo en DRA, su nombre de Discord o su usuario (sin «discord» ni «clyde», que Discord no deja)');
    ok(P.fotoDe(I1).includes('/guilds/' + P.GUILD_DRA + '/users/' + QUIEN + '/avatars/gg1.png')
      && P.fotoDe({ member: { user: { id: QUIEN, avatar: 'uu1' } } }) === 'https://cdn.discordapp.com/avatars/' + QUIEN + '/uu1.png?size=256'
      && /^https:\/\/cdn\.discordapp\.com\/embed\/avatars\/[0-5]\.png$/.test(P.fotoDe({ member: { user: { id: QUIEN } } })),
      'la foto: la suya de DRA, la de su cuenta, o la de Discord por defecto');
    for (const [que, m] of [['ya te presentaste', P.yaMsg({ canal: CANAL, msg: '900000000000000777' })], ['faltan datos', P.faltanMsg({ campos: ['aka', 'pais'] })]]) {
      topes(m, que);
      ok(m.flags & 64, que + ': sólo lo ve quien lo mandó');
    }
    // las copias del grabador: los canales y el aviso de los recibidores, iguales
    const CSg = [{ id: '222222222222222001', name: '•「🙋」preséntate', type: 0 }, { id: '222222222222222002', name: '•「🚪」recibidor', type: 0 },
      { id: '222222222222222003', name: '•「✅」verificate-aqui', type: 0 }, { id: '222222222222222006', name: '【🌱】cypher primeros pasos', type: 2 },
      { id: '222222222222222008', name: '🛡️˚┊crews', type: 15 }, { id: '222222222222222009', name: '📢・eventos', type: 5 }];
    const avIn = [{ nuevo: QUIEN, msg: '900000000000000001', canal: CANAL, aka: 'Nube*', pais: 'México', busca: ['competir'] },
      { nuevo: '700000000000000002', msg: '900000000000000002', canal: CANAL, aka: '', pais: '', busca: [] }];
    ok(JSON.stringify(P.resolverCanales(CSg)) === JSON.stringify(G.resolver(CSg)) && JSON.stringify(P.avisoRecibidores(avIn)) === JSON.stringify(G.avisoMsg(avIn))
      && JSON.stringify(P.avisoRecibidores(avIn.slice(0, 1))) === JSON.stringify(G.avisoMsg(avIn.slice(0, 1))),
    'las copias del Worker y del grabador dicen lo mismo: los canales y el aviso de los recibidores');
    const B = await import('../grabador/bienvenida.js');
    ok(JSON.stringify(P.HORAS) === JSON.stringify(B.HORAS), 'y las horas de los recibidores, las mismas que la bienvenida');

    // de punta a punta, contra el objeto de verdad y un Discord de mentira
    const dc = [];
    let nMsg = 0;
    const CANALES = [{ id: '1574673466144202873', name: '•「🙋」preséntate', type: 0 }, { id: '1575818748399714375', name: '•「🚪」recibidor', type: 0 },
      { id: '1506094409438199988', name: '•「✅」verificate-aqui', type: 0 }, { id: '1500690475089399858', name: '〢🔥〉eventos-hoy', type: 5 },
      { id: '1516285712805265519', name: '✦🐣・evento-nuevos', type: 0 }, { id: '1575818733174136842', name: '【🌱】boombap 24/7', type: 2 },
      { id: '882088482284122212', name: '💬˚┊conversacion', type: 0 }, { id: '1576284627239182387', name: '🛡️˚┊crews', type: 15 }];
    globalThis.fetch = async (url, op = {}) => {
      const u = String(url), metodo = op.method || 'GET';
      dc.push({ url: u, metodo, cuerpo: op.body ? JSON.parse(op.body) : null, h: op.headers || {} });
      if (u.endsWith('/channels') && metodo === 'GET') return new Response(JSON.stringify(CANALES));
      if (/\/channels\/\d+\/messages$/.test(u) && metodo === 'POST') return new Response(JSON.stringify({ id: '95000000000000' + String(++nMsg).padStart(4, '0') }));
      return new Response('{}');
    };
    P.olvidarCanales();
    const envD = Object.assign({}, env, { DISCORD_TOKEN: 'tk' });
    const PC = '1574673466144202873';
    const Hh = { carta: async (id) => (id === '600000000000000201' ? CARTA : null), persona: async () => ({ aka: 'Nube', pais: 'México' }) };
    const esperas = [];
    const ctx = { waitUntil: (p) => esperas.push(p) };
    const quieto = async () => { while (esperas.length) await Promise.all(esperas.splice(0)); };
    const abrir = (quien, roles = []) => ({ type: 3, application_id: 'app', token: 'tok', guild_id: P.GUILD_DRA, channel_id: PC,
      member: { user: { id: quien }, roles }, data: { custom_id: P.ID_BOTON } });
    const mandar = (quien, vals, roles = []) => Object.assign(envio(vals), { type: 5, application_id: 'app', token: 'tok', guild_id: P.GUILD_DRA,
      channel_id: PC, member: { user: { id: quien }, roles } });
    const posts = (c) => dc.filter((x) => x.metodo === 'POST' && x.url.endsWith('/channels/' + c + '/messages'));
    const editado = () => [...dc].reverse().find((x) => x.metodo === 'PATCH' && x.url.endsWith('/messages/@original'));
    AHORA = Date.UTC(2026, 10, 30, 18, 0);
    const M1 = '600000000000000201';
    let rr = await (await P.botonModal(abrir(M1), envD, ctx, Hh)).json();
    ok(rr.type === 9 && JSON.stringify(rr).includes('"value":"Nube"'), '«Presentarme»: el formulario, con el AKA del padrón');
    const VALS = { aka: 'Nube', pais: 'México', busca: ['competir', 'aprender'], mas: 'rapeo hace 2 años, técnico, me inspira Aczino' };
    rr = await (P.enviarModal(mandar(M1, VALS, [P.ROL_MIEMBRO]), envD, ctx, Hh, AHORA)).json();
    await quieto();
    const pubs = posts(PC), avs = posts('1575818748399714375');
    ok(rr.type === 4 && (rr.data.flags & 64) && pubs.length === 1 && avs.length === 1,
      'mandarlo: «publicando…» sólo para él, la presentación (SÓLO ella) en el canal, y el aviso a los recibidores', JSON.stringify(dc.map((x) => x.metodo + ' ' + x.url)));
    ok(JSON.stringify(pubs[0].cuerpo).includes('Presentación de <@' + M1 + '>') && !JSON.stringify(pubs[0].cuerpo).includes(CARTA.media.url)
      && JSON.stringify(pubs[0].cuerpo.allowed_mentions) === '{"parse":[]}' && pubs[0].h.Authorization === 'Bot tk'
      && JSON.stringify(pubs[0].cuerpo).includes('rsal:' + M1 + ':882088482284122212') && !JSON.stringify(pubs[0].cuerpo).includes('dd:drop'),
    'la presentación: sus datos y «Saludar» (en #conversacion), sin que suene nadie y sin nada suyo (ni carta ni drop)');
    ok(!sql.exec("SELECT 1 FROM bandeja WHERE quien = ? AND clave = 'presentate'", M1).toArray().length,
      'con el formulario no va nada a su buzón: ya lo vio todo en el efímero');
    ok(drops(M1).length === 1 && JSON.stringify(avs[0].cuerpo).includes('rcb:950000000000000001') && JSON.stringify(avs[0].cuerpo.allowed_mentions) === '{"parse":[]}',
      'el drop (una vez) y «Lo recibo yo» con la presentación');
    const rec = await al('recibidor-reclamar', { msg: '950000000000000001', quien: '500000000000000003' });
    ok(rec.estado === 'tuyo' && rec.nuevo === M1, '«Lo recibo yo» de una presentación del formulario funciona');
    const ed = editado();
    ok(ed && JSON.stringify(ed.cuerpo).includes('¡Listo!') && JSON.stringify(ed.cuerpo).includes('/' + PC + '/950000000000000001') && (ed.cuerpo.flags & 64)
      && JSON.stringify(ed.cuerpo).includes(CARTA.media.url) && JSON.stringify(ed.cuerpo).includes('dd:drop:x:' + M1)
      && JSON.stringify(ed.cuerpo).includes('<#1575818733174136842>') && JSON.stringify(ed.cuerpo.allowed_mentions) === '{"parse":[]}',
    'y a él, sólo para él, TODO lo suyo: «¡Listo!», su carta, «Abrir mi drop», sus pasos y el link a su presentación');
    topes(ed.cuerpo, 'el efímero de «¡Listo!»');
    // otra vez: ni el formulario ni una segunda presentación
    const antes = posts(PC).length;
    rr = await (await P.botonModal(abrir(M1), envD, ctx, Hh)).json();
    ok(rr.type === 4 && (rr.data.flags & 64) && JSON.stringify(rr).includes('Ya te presentaste') && JSON.stringify(rr).includes('950000000000000001'),
      '«Presentarme» otra vez: «ya te presentaste», con el link a su mensaje (sin formulario)');
    AHORA += 2 * DIA;
    rr = await (P.enviarModal(mandar(M1, VALS, [P.ROL_MIEMBRO]), envD, ctx, Hh, AHORA)).json();
    await quieto();
    ok(posts(PC).length === antes && drops(M1).length === 1 && JSON.stringify(editado().cuerpo).includes('Ya te presentaste'),
      'y si manda el formulario igual (otro día): ni otra presentación ni otro drop');
    // sin verificar: pendiente
    const M2 = '600000000000000202';
    rr = await (P.enviarModal(mandar(M2, { aka: 'Zurdo', pais: 'Chile', busca: ['comunidad'] }), envD, ctx, Hh, AHORA)).json();
    await quieto();
    const r2 = editado().cuerpo;
    ok(!drops(M2).length && JSON.stringify(r2).includes('prs:cobrar:' + M2) && JSON.stringify(r2).includes('Verifícate en <#1506094409438199988>')
      && !JSON.stringify(posts(PC).slice(-1)[0].cuerpo).includes('prs:cobrar'),
    'sin verificar: se presenta igual, y en su efímero el drop pendiente («Cobrar mi drop»), no en el canal');
    ok((await al('presentate-cobrar', { quien: M2, rol: true })).estado === 'cobrado' && drops(M2).length === 1, 'y lo cobra al verificarse, una vez');
    // el escrito en el canal y después el formulario: es la misma presentación
    const M3 = '600000000000000203';
    await al('presentate-pedir', { quien: M3, msg: '900000000000000303', canal: PC, real: true });
    const n3 = posts(PC).length;
    rr = await (P.enviarModal(mandar(M3, VALS), envD, ctx, Hh, AHORA)).json();
    await quieto();
    ok(posts(PC).length === n3 && JSON.stringify(editado().cuerpo).includes('/900000000000000303'),
      'se presentó escribiendo la plantilla: el formulario dice «ya te presentaste» con el link a ESE mensaje');
    // con menos de 3 datos: se dice ya, sin red
    const n4 = dc.length;
    rr = await (P.enviarModal(mandar('600000000000000204', { aka: 'Solo', pais: 'Perú' }), envD, ctx, Hh, AHORA)).json();
    ok(rr.type === 4 && JSON.stringify(rr).includes('te faltó qué buscas') && JSON.stringify(rr).includes(P.ID_BOTON) && dc.length === n4 && !esperas.length,
      'sin qué busca: «te faltó qué buscas», con el botón para volver a intentar, sin publicar nada');
    // el tope de la hora: ni presentación sin respuesta
    o.guardar('prs_hora', { h: Math.floor(AHORA / H), n: P.HORA_MAX });
    const n5 = posts(PC).length;
    await (P.enviarModal(mandar('600000000000000205', VALS), envD, ctx, Hh, AHORA)).json();
    await quieto();
    ok(posts(PC).length === n5 && JSON.stringify(editado().cuerpo).includes('muchas presentaciones'), 'con 30 en la hora: no se publica, y se le dice que pruebe en un rato');
    o.guardar('prs_hora', {});
    // la reserva del lugar cuenta UNA vez: el formulario no gasta dos
    const M6 = '600000000000000206';
    await (P.enviarModal(mandar(M6, VALS, [P.ROL_MIEMBRO]), envD, ctx, Hh, AHORA)).json();
    await quieto();
    ok((o.leer('prs_hora') || {}).n === 1 && drops(M6).length === 1, 'una presentación del formulario cuenta una sola vez en el tope de la hora');
    // de madrugada: la presentación sí, el aviso a los recibidores no
    const M7 = '600000000000000207';
    const nAv = posts('1575818748399714375').length;
    const madrugada = Date.UTC(2026, 11, 3, 8, 0);
    await (P.enviarModal(mandar(M7, VALS), envD, ctx, Hh, madrugada)).json();
    await quieto();
    ok(posts('1575818748399714375').length === nAv && JSON.stringify(posts(PC).slice(-1)[0].cuerpo).includes('Presentación de <@' + M7 + '>'),
      'de madrugada (ET): la presentación sí, el aviso a los recibidores no');
    // otro servidor
    rr = await (P.enviarModal(Object.assign(mandar('600000000000000208', VALS), { guild_id: '900000000000000001' }), envD, ctx, Hh, AHORA)).json();
    ok(rr.type === 4 && !esperas.length, 'desde otro servidor: no');
    // 🪪 con webhook: sale con su nombre y su foto; el webhook se crea una vez y se guarda en KV
    const kv = new Map();
    const envW = Object.assign({}, envD, { KV: { get: async (k) => (kv.has(k) ? kv.get(k) : null), put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } } });
    let hooks = [];
    const muertos = new Set();
    let nHook = 0;
    const fetchSin = globalThis.fetch;
    globalThis.fetch = async (url, op = {}) => {
      const u = String(url), metodo = op.method || 'GET';
      if (/\/channels\/\d+\/webhooks$/.test(u)) {
        dc.push({ url: u, metodo, cuerpo: op.body ? JSON.parse(op.body) : null, h: op.headers || {} });
        if (metodo === 'GET') return new Response(JSON.stringify(hooks));
        nHook += 1;
        const w = { id: '880000000000000' + nHook, token: 'secreto' + nHook, name: JSON.parse(op.body).name, application_id: 'app' };
        hooks.push(w); return new Response(JSON.stringify(w));
      }
      if (/\/webhooks\/\d+\/[^/?]+\?/.test(u)) {
        dc.push({ url: u, metodo, cuerpo: JSON.parse(op.body), h: op.headers || {} });
        if (muertos.has(u.split('/webhooks/')[1].split('/')[0])) return new Response('{"message":"Unknown Webhook"}', { status: 404 });
        return new Response(JSON.stringify({ id: '96000000000000' + String(++nMsg).padStart(4, '0') }));
      }
      return fetchSin(url, op);
    };
    const porHook = () => dc.filter((x) => /\/webhooks\/\d+\//.test(x.url));
    const M9 = '600000000000000209';
    const nP = posts(PC).length;
    const mW = Object.assign(mandar(M9, VALS, [P.ROL_MIEMBRO]), { member: { nick: 'Nube Real', avatar: null, user: { id: M9, username: 'nube', avatar: 'hash9' } } });
    await (P.enviarModal(mW, envW, ctx, Hh, AHORA)).json();
    await quieto();
    const h1 = porHook().slice(-1)[0];
    ok(h1 && h1.url.endsWith('?wait=true&with_components=true') && h1.cuerpo.username === 'Nube Real'
      && h1.cuerpo.avatar_url === 'https://cdn.discordapp.com/avatars/' + M9 + '/hash9.png?size=256' && !h1.h.Authorization
      && JSON.stringify(h1.cuerpo).includes('Soy <@' + M9 + '>') && !h1.cuerpo.components.some((c) => c.type === 17) && posts(PC).length === nP,
    'con webhook: la presentación sale con SU nombre y SU foto (no la de ULAYA), sin recuadro y sin el token del bot', JSON.stringify(h1 && h1.cuerpo).slice(0, 300));
    ok(hooks.length === 1 && hooks[0].name === P.WEBHOOK_NOMBRE && JSON.parse(kv.get('prs:webhook:' + PC)).token === 'secreto1',
      'el webhook del canal se crea una vez y queda guardado');
    ok(JSON.stringify(editado().cuerpo).includes('/' + PC + '/96000000000000'), 'y su «¡Listo!» lleva el link al mensaje del webhook');
    const M10 = '600000000000000210';
    const nGet = dc.filter((x) => /\/webhooks$/.test(x.url) && x.metodo === 'GET').length;
    await (P.enviarModal(Object.assign(mandar(M10, VALS), { member: { user: { id: M10, username: 'otro' } } }), envW, ctx, Hh, AHORA)).json();
    await quieto();
    ok(hooks.length === 1 && porHook().slice(-1)[0].cuerpo.username === 'otro' && dc.filter((x) => /\/webhooks$/.test(x.url) && x.metodo === 'GET').length === nGet,
      'el siguiente usa el guardado: ni lo busca ni crea otro');
    // lo borraron en Discord: se olvida y se crea otro
    muertos.add(hooks[0].id); hooks = [];
    const M11 = '600000000000000211';
    await (P.enviarModal(Object.assign(mandar(M11, VALS), { member: { user: { id: M11, username: 'tercero' } } }), envW, ctx, Hh, AHORA)).json();
    await quieto();
    ok(hooks.length === 1 && JSON.parse(kv.get('prs:webhook:' + PC)).id === hooks[0].id && porHook().slice(-1)[0].cuerpo.username === 'tercero'
      && porHook().slice(-1)[0].url.includes('/' + hooks[0].id + '/'), 'si borraron el webhook: se olvida y sale por uno nuevo');
    // y si no se puede ninguno: la publica ULAYA como antes
    muertos.add(hooks[0].id);
    const nP2 = posts(PC).length;
    const M12 = '600000000000000212';
    await (P.enviarModal(Object.assign(mandar(M12, VALS), { member: { user: { id: M12, username: 'cuarto' } } }), envW, ctx, Hh, AHORA)).json();
    await quieto();
    ok(posts(PC).length === nP2 + 1 && JSON.stringify(posts(PC).slice(-1)[0].cuerpo).includes('Presentación de <@' + M12 + '>') && posts(PC).slice(-1)[0].h.Authorization === 'Bot tk',
      'si el webhook no anda: la presentación sale igual, la publica ULAYA');
    globalThis.fetch = fetchReal;
  }
}

// ── 📌 el panel siempre abajo (grabador/presentate.js `PanelAbajo`, Dlx 28/11/2026: «que sea un sticky message») ──────
{
  const YO = '1550026808404217926', CANAL = '1574673466144202873';
  const panel = (id, extra = {}) => Object.assign({ id, author: { id: YO }, pinned: false, components: [{ type: 1, components: [{ type: 2, custom_id: 'prs:modal' }] }] }, extra);
  ok(G.esPanelAbajo(panel('1'), YO) && !G.esPanelAbajo(panel('1', { pinned: true }), YO) && !G.esPanelAbajo(panel('1', { author: { id: '9' } }), YO)
    && !G.esPanelAbajo({ id: '1', author: { id: YO }, components: [] }, YO), 'el panel de abajo: suyo, con «Presentarme» y NO el fijado');
  const cu = G.cuerpoAbajo();
  ok(cu && JSON.stringify(cu).includes('prs:modal') && cu.allowed_mentions && !cu.allowed_mentions.parse.length, 'el cuerpo del MODO elegido, con «Presentarme» y sin que suene nadie');
  ok(G.cuerpoAbajo({ MODO: 'sin_texto', VERSIONES: { sin_imagen: { a: 1 } } }).a === 1, 'si falta la versión elegida, la de texto');
  const tareas = [];
  let historial = [];
  const pedidos = [];
  globalThis.fetch = async (u, op = {}) => {
    pedidos.push([op.method || 'GET', String(u).replace('https://discord.com/api/v10', '')]);
    if ((op.method || 'GET') === 'GET') return new Response(JSON.stringify(historial));
    if (op.method === 'POST') return new Response(JSON.stringify({ id: '80000000000000000999' }));
    return new Response(null, { status: 204 });
  };
  const ch = { id: CANAL, name: '•「🙋」preséntate', type: 0, permissionsFor: () => ({ has: () => true }) };
  const g = { id: G.GUILD_DRA, channels: { cache: new Map([[CANAL, ch]]) }, members: { me: {} } };
  let t = 1000000;
  const pa = new G.PanelAbajo({ client: { user: { id: YO }, guilds: { cache: new Map([[G.GUILD_DRA, g]]) } }, token: 'x',
    programar: (fn, ms) => { tareas.push([fn, ms]); return tareas.length; }, ahora: () => t });
  ok(pa.canales() === CANAL, 'el canal, por cómo termina el nombre');
  const msj = (id, autor = '600000000000000001') => ({ id, guild: g, channel: ch, author: { id: autor } });
  pa.recibir(panel('80000000000000000005', { guild: g, channel: ch }));
  ok(!tareas.length, 'su propio panel no lo vuelve a bajar');
  pa.recibir(msj('80000000000000000010'));
  ok(tareas.length === 1 && tareas[0][1] === G.ABAJO_ESPERA_MS, 'un mensaje del canal: baja el panel después de un rato sin mensajes');
  historial = [msj('80000000000000000010'), panel('80000000000000000007'), msj('80000000000000000006'), panel('80000000000000000005', { pinned: true })];
  tareas[0][0]();
  await new Promise((r) => setTimeout(r, 200));
  const hechos = pedidos.map((x) => x.join(' '));
  ok(hechos.includes('POST /channels/' + CANAL + '/messages') && hechos.includes('DELETE /channels/' + CANAL + '/messages/80000000000000000007')
    && !hechos.some((x) => x.endsWith('/messages/80000000000000000005') || x.endsWith('/messages/80000000000000000010') || x.endsWith('/messages/80000000000000000006')),
  'publica el panel abajo y borra SÓLO su panel de antes (ni el fijado ni lo de la gente)', hechos.join(' · '));
  pedidos.length = 0;
  historial = [panel('80000000000000000999'), msj('80000000000000000010')];
  await pa.bajar();
  ok(!pedidos.some((x) => x[0] === 'POST'), 'si lo último ya es su panel, no publica otro');
  pa.recibir(msj('80000000000000000011'));
  ok(tareas[tareas.length - 1][1] >= G.ABAJO_ENTRE_MS - 1, 'y como mucho uno por minuto');
  globalThis.fetch = fetchReal;
}

Date.now = relojReal;
console.log(fallas ? `\n  🔴 ${fallas} fallo(s), ${bien} bien\n` : `\n  ✅ preséntate: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
