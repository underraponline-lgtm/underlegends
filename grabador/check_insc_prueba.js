// 🧪 El check de las inscripciones (check_insc.js), sin red y sin Discord: qué es una inscripción, de quién es, qué sello lleva,
// que sea uno solo, los topes, el paso de quieto a animado y que apagado no haga nada. Los nombres son inventados.
//
//     node grabador/check_insc_prueba.js
import * as C from './check_insc.js';
import { Menciones } from './mencion.js';

let mal = 0;
const ok = (c, que, det = '') => { console.log((c ? '  ✅ ' : '  ❌ ') + que + (c || det === '' ? '' : '   ' + det)); if (!c) mal++; };
const ANA = '700000000000000001', BETO = '700000000000000002', CARO = '700000000000000003', DARIO = '700000000000000004', NUEVO = '700000000000000009';
const G = '900000000000000001', CANAL = '910000000000000001', ROL = '920000000000000001', BOT = '930000000000000001';
const PADRON = [
  { raw: 'Rayana 🇦🇷', pais: 'Argentina', discord_id: ANA }, { raw: 'Betov', pais: 'México', discord_id: BETO },
  { raw: 'Karontte', pais: 'Chile', discord_id: CARO }, { raw: 'Sincuenta', pais: 'Perú', discord_id: '' },
  { raw: 'Gemelo', pais: 'Chile', discord_id: ANA }, { raw: 'Gemelo', pais: 'Perú', discord_id: BETO }];
const AKAS = { alias: { betito: 'Betov' } };
const HIST = { filas: [['1', 'FFA', DARIO, 'zorrillo', ''], ['2', 'FFA', DARIO, 'compartido', ''], ['3', 'FFA', NUEVO, 'compartido', '']] };
const VER = { rol: ROL, ids: [ANA, CARO] };
const ix = C.indices(PADRON, AKAS, HIST, VER);
const conoce = (n) => ix.porNombre.has(n);
const L = (t, r = false) => { const x = C.leer(t, conoce, r); return x && x.map((y) => y.id || y.n).join('+'); };

console.log('\nqué es una inscripción\n');
for (const [t, r] of [['Rayana 🇦🇷', 'rayana'], ['rayana', 'rayana'], ['Pepito 🇵🇪', 'pepito'], ['🇺🇸 Pepito', 'pepito'], ['O.E.P 🇨🇴', 'oep'],
  ['Rayana 🇦🇷 + Betov 🇲🇽', 'rayana+betov'], ['Rayana 🇦🇷 x Pepito 🇨🇱', 'rayana+pepito'], ['Rayana 🇦🇷\nBetov 🇲🇽', 'rayana+betov'], ['27 🇺🇸 Piyi 🇲🇽', '27+piyi'],
  ['Rayana y Betov', 'rayana+betov'], ['Suplente Pepito🇺🇾', 'pepito'], ['1. Pepito 🇺🇾', 'pepito'], ['Betov 🇲🇽 (me pidió)', 'betov'], ['Pepito 🇵🇪💛', 'pepito'],
  [`<@${BETO}> 🇲🇽`, BETO], ['yo 🇺🇾', 'yo'], ['MC Pepito 🇨🇴 <:a:1477410461040377927>', 'mcpepito']]) ok(L(t) === r, JSON.stringify(t) + ' → ' + r, String(L(t)));
for (const t of ['', 'Pepito', 'vamos 🇦🇷', 'suerte 🇨🇱', '🇦🇷', '¿Rayana 🇦🇷?', 'hola', 'yo', `<@${BETO}>`, 'CUPOS LLENOS, SUPLENTES ABAJO DE RAYANA 🇲🇽', '# INSCRIPCIONES ABIERTAS 🇦🇷',
  '@everyone Rayana 🇦🇷', 'Rayana 🇦🇷 vs quien?', 'https://x.com 🇦🇷', 'el que se anote de último pierde el lugar 🇦🇷', 'falta uno 🇦🇷', 'quien falta', 'ya cerró 🇨🇱',
  'Rayana 🇦🇷\nBetov 🇲🇽\nKarontte 🇨🇱\nPepito 🇵🇪\nOtro 🇺🇾', 'jajaja 🇦🇷']) ok(L(t) === null, JSON.stringify(t) + ' → no se toca', String(L(t)));
ok(L('rayana', true) === null && L('rayana 🇦🇷', true) === 'rayana', 'contestándole a otro: sólo con bandera');
ok(C.esCanal('📝・inscripciones') && C.esCanal('𝐈𝐧𝐬𝐜𝐫𝐢𝐩𝐜𝐢𝐨𝐧𝐞𝐬') && !C.esCanal('inscripciones-staff') && !C.esCanal('inscripciones', 'STAFF') && !C.esCanal('general'),
  'los canales: los de inscripciones, nunca los del staff');

console.log('\nde quién se mira\n');
const P = (t, id, nombres = []) => C.personas(C.leer(t, conoce), { id, nombres }, ix).join('+');
ok(P('Rayana 🇦🇷', ANA) === ANA, 'su nombre de la Lista: quien escribe');
ok(P('Rayana 🇦🇷', BETO) === ANA && P('betito', ANA) === BETO, 'el nombre (o el apodo) de otro: ese otro, no quien lo anota');
ok(P('Rayana 🇨🇱', DARIO) === '', 'con otra bandera no es esa persona: no se sabe');
ok(P('Gemelo 🇨🇱', NUEVO) === ANA && P('Gemelo 🇵🇪', NUEVO) === BETO && P('gemelo', NUEVO) === '', 'homónimos: los separa la bandera; sin ella no se adivina');
ok(P('Kazuki 🇵🇪', NUEVO, ['kazuki_99']) === NUEVO && P('Kasuki 🇵🇪', NUEVO, ['kazuki']) === NUEVO, 'fuera de la Lista, pero es su usuario (o casi): quien escribe');
ok(P('Kazuki 🇵🇪 (me pidió)', NUEVO, ['kazuki']) === '', '«(me pidió)»: es de otro');
ok(P('Zorrillo 🇵🇪', DARIO) === DARIO && P('Compartido 🇵🇪', DARIO) === '', 'ya se anotó así antes: suyo, salvo que otra cuenta también lo use');
ok(P('Desconocido 🇵🇪', ANA) === '' && P('Sincuenta 🇵🇪', ANA) === '', 'nadie sabe quién es: vacío, aunque quien escribe esté verificado');
ok(P(`Rayana + <@${CARO}>`, BETO) === ANA + '+' + CARO, 'una mención: esa cuenta');

console.log('\nel interruptor\n');
const E = { verificado: 'ul_verificado:940000000000000001', anotado: 'ul_anotado:940000000000000002' };
const SI = { prendida: true, servidores: { [G]: 'PRU' }, emojis: E };
ok(!C.ajustes(null).prendida && !C.ajustes({ ...SI, prendida: 'true' }).prendida && !C.ajustes({ ...SI, emojis: {} }).prendida
  && !C.ajustes({ ...SI, servidores: {} }).prendida && C.ajustes(SI).prendida, 'sólo `true`, con los dos emojis y algún servidor');

console.log('\nel camino entero, con un Discord de mentira\n');
let reloj = Date.UTC(2026, 11, 25, 20), pedidos = [], cfg = SI, falla = 0, historial = [];
const miembros = new Set();
let puestas = [], VISTOS = { vistos: { zorrillo: ['2026-10-01', 'FFA'] } }, ULTIMA = { cuentas: { [ANA]: '2026-12-20', [CARO]: '2026-10-01' } };
let premium = [], worker = 'bien', preguntas = [];
const pedir = async (url, op = {}) => {
  const u = String(url), metodo = op.method || 'GET';
  const J = (x, status = 200) => new Response(JSON.stringify(x), { status });
  if (u.includes('/datos/')) return J({ 'check_insc.json': cfg, 'padron.json': PADRON, 'akas.json': AKAS, 'inscritos_hist.json': HIST, 'verificados.json': VER, 'vistos.json': VISTOS, 'ultima_vez.json': ULTIMA }[u.split('/').pop()]);
  if (u.endsWith('/avisos/premium-ciclo')) {
    preguntas.push({ clave: op.headers['x-lg-ciclo'], ids: JSON.parse(op.body).ids });
    if (worker === 'caido') throw new Error('sin red');
    return worker === '404' ? J({ error: 'no existe' }, 404) : J({ premium: JSON.parse(op.body).ids.filter((x) => premium.includes(x)) });
  }
  pedidos.push(metodo + ' ' + decodeURIComponent(u.replace(/^.*\/v10/, '')));
  if (u.includes('/members/')) { const id = u.split('/').pop(); return miembros.has(id) ? J({ roles: [ROL] }) : id === BETO ? J({ roles: [] }) : J({ code: 10007 }, 404); }
  if (u.includes('/reactions/')) return falla ? J({ code: falla }, falla === 10008 ? 404 : 403) : new Response(null, { status: 204 });
  if (u.includes('/messages?')) return J(historial);
  if (/\/messages\/\d+$/.test(u)) return J({ reactions: puestas });
  return J({});
};
const canal = { id: CANAL, name: 'inscripciones', type: 0, permissionsFor: () => ({ has: () => true }) };
const guild = { id: G, members: { me: {} }, channels: { cache: new Map([[CANAL, canal]]) } };
let nMsj = 0;
const msj = (content, id, x = {}) => ({ id: '95000000000000' + String(1000 + nMsj++), content, type: 0, webhookId: null, guild, channel: canal,
  author: { id, bot: false, username: 'usuario', globalName: null }, member: { nickname: null }, ...x });
const nueva = async () => { const c = new C.CheckInscripciones({ client: { user: { id: BOT }, guilds: { cache: new Map([[G, guild]]) } }, token: 't', pedir, ahora: () => reloj, vigia: 'https://w', clave: 'k' }); await c.tic(); pedidos = []; return c; };
const reac = () => pedidos.filter((p) => p.includes('/reactions/'));

let K = await nueva();
let m = msj('Rayana 🇦🇷', ANA);
ok(await K.recibir(m) === 'animado' && reac().length === 1 && reac()[0] === `PUT /channels/${CANAL}/messages/${m.id}/reactions/${E.verificado}/@me`, 'verificada: UNA reacción, la animada', reac().join());
pedidos = []; m = msj('Betov 🇲🇽', BETO);
ok(await K.recibir(m) === 'simple' && reac().length === 1 && reac()[0].includes(E.anotado), 'sin verificar: UNA reacción, la quieta');
pedidos = [];
ok(await K.recibir(msj('Rayana 🇦🇷 + Betov 🇲🇽', ANA)) === 'simple' && await K.recibir(msj('Rayana 🇦🇷 + Karontte 🇨🇱', BETO)) === 'animado', 'en equipo: animada sólo si están verificados todos');
pedidos = [];
for (const x of [msj('vamos 🇦🇷', ANA), msj('Rayana 🇦🇷', ANA, { author: { id: ANA, bot: true } }), msj('Rayana 🇦🇷', ANA, { webhookId: '1' }), msj('Rayana 🇦🇷', ANA, { type: 6 }),
  msj('Rayana 🇦🇷', ANA, { guild: { ...guild, id: '900000000000000002' } }), msj('Rayana 🇦🇷', ANA, { channel: { ...canal, name: 'general' } }),
  msj('Rayana 🇦🇷', ANA, { channel: { ...canal, permissionsFor: () => ({ has: () => false }) } })]) await K.recibir(x);
ok(!pedidos.length, 'charla, bots, webhooks, avisos del sistema, otro servidor, otro canal o sin permiso: nada', pedidos.join());

{
  const K2 = await nueva(), web = (tx) => msj(tx, C.BOT_UL, { author: { id: C.BOT_UL, bot: true } });
  const r1 = await K2.recibir(web('Rayana 🇦🇷 <@' + ANA + '>')), r2 = await K2.recibir(web('Betov 🇲🇽 <@' + BETO + '>'));
  ok(r1 === 'animado' && r2 === 'simple' && reac().length === 2, 'la que puso el bot desde la página lleva el check de esa persona', [r1, r2].join());
  pedidos = [];
  await K2.recibir(web('Inscripciones abiertas')); await K2.recibir(msj('Rayana 🇦🇷 <@' + ANA + '>', '900000000000000009', { author: { id: '900000000000000009', bot: true } }));
  ok(!pedidos.length, 'y ningún otro mensaje de un bot');
}

pedidos = []; await K.tic();
ok(!reac().length, 'a los 5 minutos y sin verificarse: sigue igual');
miembros.add(BETO); reloj += 6 * 60000; pedidos = []; await K.tic();
ok(reac().length === 4 && reac().filter((p) => p.startsWith('PUT') && p.includes(E.verificado)).length === 2 && reac().filter((p) => p.startsWith('DELETE') && p.includes(E.anotado)).length === 2
  && !K.pend.size, 'se verificó: la animada y afuera la quieta, en sus dos inscripciones', reac().join(' · '));
pedidos = []; reloj += 6 * 60000; await K.tic();
ok(!reac().length, 'y no se vuelve a tocar');

const staff = { member: { nickname: null, permissions: { has: () => true } } };
await K.recibir(msj('INSCRIPCIONES CERRADAS', BETO));
ok(await K.recibir(msj('Karontte 🇨🇱', CARO)) === 'animado', 'uno cualquiera escribiendo «cerradas» no apaga el canal');
await K.recibir(msj('INSCRIPCIONES CERRADAS', CARO, staff)); pedidos = [];
ok(await K.recibir(msj('Rayana 🇦🇷', ANA)) === '' && !pedidos.length, 'con las inscripciones cerradas por el staff no se pone nada');
await K.recibir(msj('INSCRIPCIONES ABIERTAS', CARO, staff));
ok(await K.recibir(msj('Rayana 🇦🇷', ANA)) === 'animado', 'y al reabrir, sí');

K = await nueva(); let n = 0;
for (let i = 0; i < 12; i++) if (await K.recibir(msj('Rayana 🇦🇷', ANA))) n++;
ok(n === C.POR_PERSONA, 'una persona sola: hasta ' + C.POR_PERSONA + ' por hora', n);
K = await nueva(); n = 0;
for (let i = 0; i < 60; i++) if (await K.recibir(msj('Rayana 🇦🇷', '71000000000000' + String(1000 + i)))) n++;
ok(n === C.POR_MINUTO, 'si algo se dispara: hasta ' + C.POR_MINUTO + ' por minuto en todo el bot', n);
K = await nueva(); falla = 50013; pedidos = [];
for (let i = 0; i < 8; i++) await K.recibir(msj('Rayana 🇦🇷', '72000000000000' + String(1000 + i)));
ok(reac().length === 3, 'si Discord no deja, a la tercera ese canal descansa una hora', reac().length);
falla = 0;

const viejo = (texto, id, mio, min = 30) => ({ id: '96000000000000' + String(1000 + nMsj++), content: texto, type: 0, timestamp: new Date(reloj - min * 60000).toISOString(), author: { id, username: 'u' },
  reactions: mio ? [{ me: true, emoji: { id: E.anotado.split(':')[1] } }] : [] });
miembros.clear(); historial = [viejo('Betov 🇲🇽', BETO, true), viejo('Rayana 🇦🇷', ANA, false), viejo('Betov 🇲🇽', BETO, true, 60 * 72)];
K = new C.CheckInscripciones({ client: { user: { id: BOT }, guilds: { cache: new Map([[G, guild]]) } }, token: 't', pedir, ahora: () => reloj });
pedidos = []; await K.tic();
ok(K.pend.size === 1 && !reac().length, 'al reiniciar: recuerda los que ya tienen el sello quieto, y a lo viejo sin sello no le pone nada', K.pend.size + ' ' + reac().join());
miembros.add(BETO); reloj += 6 * 60000; await K.tic();
ok(reac().length === 2, 'y si se verificó, pasa a la animada también después de un reinicio');

console.log('\nel de la corona (Pase Premium)\n');
const CP = { ...SI, emojis: { ...E, premium: 'ul_premium:940000000000000003' } }, PR = CP.emojis.premium;
miembros.clear(); historial = []; premium = [ANA]; preguntas = [];
K = await nueva();
ok(await K.recibir(msj('Rayana 🇦🇷', ANA)) === 'animado' && !preguntas.length && !JSON.stringify(await K.contestar(msj('mi check?', ANA))).includes('corona'),
  'sin ese emoji en el interruptor: todo como antes, ni se pregunta ni se nombra');
ok(C.ajustes({ ...SI, emojis: { ...E, premium: 'roto' } }).prendida && !C.ajustes({ ...SI, emojis: { ...E, premium: 'roto' } }).premium, 'y uno mal escrito no apaga los otros dos');
cfg = CP; K = await nueva(); m = msj('Rayana 🇦🇷', ANA);
ok(await K.recibir(m) === 'premium' && reac().length === 1 && reac()[0].includes(PR) && preguntas[0].clave === 'k', 'verificada y con Premium: UNA reacción, la de la corona', reac().join());
ok(await K.recibir(msj('Karontte 🇨🇱', CARO)) === 'animado', 'verificada sin Premium: el de siempre');
n = preguntas.length; await K.recibir(msj('Rayana 🇦🇷', ANA));
ok(preguntas.length === n, 'y no se vuelve a preguntar por la misma cuenta enseguida');
premium = [ANA, BETO]; K = await nueva(); n = preguntas.length;
ok(await K.recibir(msj('Betov 🇲🇽', BETO)) === 'simple' && preguntas.length === n, 'con Premium pero sin verificar: el quieto, y ni se pregunta');
ok(await K.recibir(msj('Rayana 🇦🇷 + Betov 🇲🇽', ANA)) === 'simple', 'en equipo con alguien sin verificar: el quieto, aunque haya Premium');
premium = [ANA]; K = await nueva();
ok(await K.recibir(msj('Rayana 🇦🇷 + Karontte 🇨🇱', CARO)) === 'premium', 'en equipo, todos verificados: basta uno con Premium, lo anote quien lo anote');
ok(await K.recibir(msj('Karontte 🇨🇱', ANA)) === 'animado', 'quien tiene Premium y anota a otro: no le presta su corona');
miembros.add(BETO); premium = [BETO]; K = await nueva(); miembros.clear();
await K.recibir(msj('Betov 🇲🇽', BETO)); miembros.add(BETO); reloj += 6 * 60000; pedidos = []; await K.tic();
ok(reac().length === 2 && reac()[0].startsWith('PUT') && reac()[0].includes(PR) && reac()[1].startsWith('DELETE') && reac()[1].includes(E.anotado), 'se verificó después y tiene Premium: del quieto a la corona', reac().join(' · '));
for (const w of ['caido', '404']) {
  worker = w; premium = [ANA]; preguntas = []; K = await nueva();
  ok(await K.recibir(msj('Rayana 🇦🇷', ANA)) === 'animado' && await K.recibir(msj('Karontte 🇨🇱', CARO)) === 'animado' && preguntas.length === 1, 'el Worker ' + w + ': el de verificado, y no se insiste en cada mensaje', preguntas.length);
}
worker = 'bien';
historial = [{ ...viejo('Betov 🇲🇽', BETO, true) }]; historial[0].reactions.push({ me: true, emoji: { id: PR.split(':')[1] } });
K = await nueva();
ok(K.pend.size === 0, 'al reiniciar: el que ya tiene la corona no espera nada');
ok(JSON.stringify(await K.contestar(msj('mi check?', ANA))).includes('Pase Premium') && [C.TXT_CHECK, C.TXT_CHECK_VERIFICADO].every((t) => t.includes(C.TXT_PREMIUM) && !/compra|consíguelo|suscr/i.test(t)),
  'y ULAYA lo explica en una frase, sin vender');
miembros.clear(); historial = [];

console.log('\nla marca extra: nuevo, regresa, suplente\n');
const MA = { nuevo: 'ul_nuevo:940000000000000005', regresa: 'ul_regresa:940000000000000006', suplente: 'ul_suplente:940000000000000007' };
const OTRO = '700000000000000010', que = () => Object.keys(MA).filter((k) => reac().some((x) => x.startsWith('PUT') && x.includes(MA[k]))).join('+') + '/' + reac().length;
const mando = { member: { permissions: { has: () => true } } };
premium = []; cfg = SI; K = await nueva();
await K.recibir(msj('Fulano 🇵🇪', OTRO));
ok(que() === '/1' && !JSON.stringify(await K.contestar(msj('mi check?', ANA))).includes('otras marcas'), 'sin esos emojis en el interruptor: todo como antes');
cfg = { ...SI, emojis: { ...E, ...MA } }; K = await nueva();
await K.recibir(msj('Fulano 🇵🇪', OTRO)); ok(que() === 'nuevo/2' && reac()[0].includes(E.anotado), 'nunca se anotó ni compitió: el sello y la estrella', que());
pedidos = []; await K.recibir(msj('Fulano 🇵🇪', OTRO)); ok(que() === '/1', 'y la segunda vez ya no es nuevo', que());
pedidos = []; await K.recibir(msj('Rayana 🇦🇷', ANA)); ok(que() === '/1', 'compitió hace seis días aunque no se anotara: ni nuevo ni regresa', que());
pedidos = []; await K.recibir(msj('Karontte 🇨🇱', CARO)); ok(que() === 'regresa/2', 'más de 45 días sin aparecer: regresa', que());
pedidos = []; await K.recibir(msj('Mengano 🇵🇪', DARIO)); ok(que() === '/1', 'quien escribe ya se anotó antes y el nombre no se conoce: no se adivina', que());
pedidos = []; await K.recibir(msj('Zorrillo7 🇵🇪', OTRO)); ok(que() === '/1', 'un nombre que ya compitió, de una cuenta que no se conoce: tampoco', que());
pedidos = []; await K.recibir(msj('Perengano 🇵🇪 (me pidió)', OTRO)); ok(que() === '/1', 'anota a un amigo: no se marca', que());
pedidos = []; m = msj('Suplente Karontte 🇨🇱', CARO); await K.recibir(m); ok(que() === 'suplente/2', 'escribe «suplente»: el boleto, y no otra', que());
pedidos = []; puestas = [{ me: true, count: 1, emoji: { id: '940000000000000007', name: 'ul_suplente' } }]; await K.suplentes(); ok(!reac().length && K.sup.size === 1, 'sin el ✅ del organizador, el boleto se queda');
puestas.push({ me: false, count: 1, emoji: { id: null, name: '✅' } }); await K.suplentes();
ok(reac().length === 1 && reac()[0].startsWith('DELETE') && reac()[0].includes(MA.suplente) && !K.sup.size, 'le dieron su cupo: el boleto se va', reac().join());
pedidos = []; await K.recibir(msj('CUPOS LLENOS, SUPLENTES ABAJO', BETO)); await K.recibir(msj('Rayana 🇦🇷', ANA)); ok(que() === '/1', '«cupos llenos» de cualquiera no cuenta', que());
pedidos = []; await K.recibir(msj('CUPOS LLENOS, SUPLENTES ABAJO', BETO, mando)); await K.recibir(msj('Rayana 🇦🇷', ANA)); ok(que() === 'suplente/2', 'el staff avisa que se llenaron: los que siguen, suplentes', que());
pedidos = []; await K.recibir(msj('INSCRIPCIONES ABIERTAS', BETO, mando)); await K.recibir(msj('Rayana 🇦🇷', ANA)); ok(que() === '/1', 'y con el evento siguiente se acaba', que());
ok(/primera vez.*vuelve.*suplente/.test(JSON.stringify(await K.contestar(msj('mi check?', ANA)))), 'ULAYA explica las tres');
VISTOS = null; K = await nueva(); await K.recibir(msj('Fulano 🇵🇪', OTRO)); ok(que() === '/1', 'si falta uno de los archivos: el sello sigue, y no se marca a nadie de nuevo', que());
VISTOS = { vistos: {} }; cfg = SI; pedidos = [];

console.log('\nlo que faltaba en Cypherhood, el 26/12\n');
ok(C.leer('SEYOO! 🇨🇴') && C.leer('SEYOO! 🇨🇴')[0].n === 'seyoo' && C.leer('SEYOO!🇨🇴'), 'un AKA que termina en «!», con su bandera');
ok(['Grande! 🇦🇷', 'VAMOS! 🇦🇷', 'SEYOO!', 'ARRIBA CHILE! 🇨🇱', '¡Hola! 🇨🇴'].every((t) => !C.leer(t)), 'y un grito con bandera no es alguien anotándose');
K = await nueva(); pedidos = [];
{
  const hace = (ms, x = {}) => msj('Rayana 🇦🇷', ANA, { createdTimestamp: K.ahora() - ms, ...x }), viejo = { content: 'rayana' };
  const con = (r) => ({ reactions: { cache: new Map([['x', r]]) } });
  ok(await K.editado(viejo, hace(60000)) === 'animado', 'se anotó mal y lo corrigió: el sello sale igual');
  pedidos = [];
  const no = [await K.editado({ content: 'Rayana 🇦🇷' }, hace(60000)), await K.editado(viejo, hace(7 * 3600000)),
    await K.editado(viejo, hace(60000, con({ me: true, emoji: { name: 'ul_verificado' } }))), await K.editado(viejo, hace(60000, con({ me: false, emoji: { name: '❌' } })))];
  ok(no.every((x) => x === '') && !pedidos.length, 'sin cambio de texto, muy viejo, ya sellado o con la ❌ del staff: nada', no.join());
}

cfg = { ...SI, prendida: false }; K = await nueva();
ok(await K.recibir(msj('Rayana 🇦🇷', ANA)) === '' && !pedidos.length && await K.contestar(msj('mi check', ANA)) === null, 'apagado: ni una llamada a Discord, ni una respuesta');
cfg = SI;

console.log('\n«@ULAYA ¿por qué mi check no brilla?»\n');
K = await nueva();
ok(JSON.stringify(await K.contestar(msj('¿por qué mi check no se mueve?', NUEVO))).includes('/cuenta/verificar'), 'a quien no está verificado: cómo verificarse, con el botón a la página');
ok(JSON.stringify(await K.contestar(msj('y mi check?', ANA))).includes('ya estás verificado'), 'a quien ya lo está: por qué pudo salir quieto');
ok(await K.contestar(msj('hola, cómo va', ANA)) === null, 'otra charla: nada');
ok([C.TXT_CHECK, C.TXT_CHECK_VERIFICADO].every((t) => t.length < 500 && /no es tu cupo/.test(t) && !/[—–]|\b(vos|tenés|podés|anotate|sos)\b/.test(t)), 'corto, de «tú», y aclara que no es el cupo');
{
  const salidas = [], antes = globalThis.fetch;
  globalThis.fetch = async (u, op) => { salidas.push([String(u), op.body ? JSON.parse(op.body) : null]); return new Response('{}', { status: 200 }); };
  const M = new Menciones({ client: { user: { id: BOT } }, token: 't', vigia: 'https://w', clave: 'k', check: K });
  const x = msj(`<@${BOT}> por qué el check de él se mueve y el mío no`, NUEVO);
  x.guild = { ...guild, roles: {} }; x.mentions = { users: new Map([[BOT, {}]]), roles: new Map(), members: new Map() };
  await M.recibir(x);
  globalThis.fetch = antes;
  ok(salidas.length === 1 && salidas[0][0].endsWith('/messages') && salidas[0][1].allowed_mentions.parse.length === 0, 'por mención: contesta una vez, sin llamar al Worker y sin que suene nadie', salidas.length);
}
ok(['mcode', 'chequera del banco', 'sellos'].every((t) => !C.preguntaCheck(t)), 'y no confunde otras palabras');

console.log(mal ? `\n${mal} fallo(s)\n` : '\n  todo bien\n');
process.exit(mal ? 1 : 0);
