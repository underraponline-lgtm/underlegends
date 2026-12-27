// 🐉 La prueba de los comandos del staff en el estilo del dragón (bot/comandos_dragon_staff.js, 27/12/2026): que no se pierda ningún
// botón ni ningún estado de antes, que lo apagado siga apagado, y los topes de Discord.   node bot/comandos_dragon_staff_prueba.mjs
import { webcrypto } from 'node:crypto';
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const V = await import('./vista.js');
const ST = await import('./comandos_dragon_staff.js');
const { IMG, EMO } = await import('./dragon_piezas.js');
const { NIVELES_CHAT, CFG_BASE } = await import('./avisos.js');
const AR = await import('./antiraid.js');
const SU = await import('./setup.js');
V.MARCA.si = false;

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 700) : '')); }
};
const todos = [];
const ver = (n, m) => { todos.push([n, m]); return m; };
const TX = (m) => V.textoV2(m);
const B = (m) => V.piezas(m, 2);
const ids = (m) => V.piezas(m, [2, 8]).map((b) => b.custom_id).filter(Boolean).sort().join();
const de = (m, id) => B(m).find((b) => b.custom_id === id) || {};
const CAN = '100000000000000001', T0 = Date.UTC(2026, 11, 27, 20, 0);
const LARGO = 'LA BATALLA MÁS LARGA DEL MUNDO '.repeat(3).slice(0, 80);

// ── /agendar ──
let m = ver('agendado', ST.agendadoMsg({ nombre: LARGO, sv: 'FFA', icono: 'https://cdn.discordapp.com/icons/1/a.png', ini: T0, conTiempo: true }));
ok(TX(m).includes('<t:' + T0 / 1000 + ':F>') && TX(m).includes('<t:' + T0 / 1000 + ':R>') && /\+10 %/.test(TX(m)) && TX(m).includes(LARGO) && V.piezas(m, 11).length === 1,
  'agendado: el nombre, la hora de Discord, el +10 % y el ícono del servidor');
m = ver('agendado sin tiempo', ST.agendadoMsg({ nombre: 'PRUEBA', sv: 'FFA', icono: '', ini: T0, conTiempo: false }));
ok(!/10 %/.test(TX(m)) && !V.piezas(m, 11).length && !B(m).length, 'con menos de 12 horas no promete el +10 %; sin ícono no hay pieza; y ningún botón inventado');
m = ver('sacado', ST.desagendadoMsg({ nombre: 'PRUEBA' }));
ok(/PRUEBA/.test(TX(m)) && !JSON.stringify(m).includes('p_agenda'), 'al sacarlo no dice «Ya está en la agenda»');

// ── /ping ──
const idDe = (t) => String((BigInt(t) - 1420070400000n) << 22n);
ok(ST.msDe(idDe(T0), T0 + 84) === 84 && ST.msDe(idDe(T0), T0 - 5) === 0 && ST.msDe('x', T0) === 0 && ST.msDe(undefined, T0) === 0 && ST.msDe(idDe(T0), T0 + 99999) === 0,
  'ping: los ms salen del id del comando; si no se puede saber, 0');
m = ver('ping', ST.pingMsg({ ms: 84, guild: CAN }));
ok(/\*\*84 ms\*\*/.test(TX(m)) && TX(m).includes(CAN), 'ping dice los ms y el servidor');
m = ver('ping sin ms', ST.pingMsg({ ms: 0, guild: '' }));
ok(!/ ms\b/.test(TX(m)) && /Fuera de un servidor/.test(TX(m)), 'sin el dato no inventa ms');

// ── /dashboard ──
m = ver('dashboard', ST.dashboardMsg({ sv: 'FFA', dueno: false, panel: 'https://x.test/socio?sv=FFA', todo: 'https://x.test/dashboard' }));
ok(B(m).length === 1 && B(m)[0].url === 'https://x.test/socio?sv=FFA' && /equipo que suma/.test(TX(m)), 'dashboard: a un socio, un solo link: el de su servidor');
m = ver('dashboard afuera', ST.dashboardMsg({ sv: '', dueno: false, panel: 'https://x.test/socio' }));
ok(B(m).length === 1 && /Tu servidor/.test(TX(m)), 'fuera de un servidor de la Liga, el panel donde elige el suyo');
m = ver('dashboard del dueño', ST.dashboardMsg({ sv: 'DRA', dueno: true, panel: 'https://x.test/socio?sv=DRA', todo: 'https://x.test/dashboard' }));
ok(B(m).map((b) => b.url).join() === 'https://x.test/socio?sv=DRA,https://x.test/dashboard', 'a Dlx, los dos');

// ── /settings ──
const AJ = ['cfg:asc', 'cfg:elegir:avisos', 'cfg:elegir:canales', 'cfg:elegir:vivo', 'cfg:mas', 'cfg:mencion', 'cfg:nick'].join();
m = ver('ajustes de fábrica', ST.ajustesMsg('FFA', { ...CFG_BASE }, NIVELES_CHAT));
ok(ids(m) === AJ, 'ajustes: los siete botones de hoy, con sus mismos ids', ids(m));
ok(de(m, 'cfg:nick').label === (CFG_BASE.nick ? 'Apagar' : 'Prender') && de(m, 'cfg:mencion').label === 'Apagar' && de(m, 'cfg:elegir:vivo').label === 'Prender'
  && /En \*\*todos\*\* los canales/.test(TX(m)), 'de fábrica: lo que venía prendido o apagado sigue igual');
m = ver('ajustes sin nada', ST.ajustesMsg('FFA', {}, NIVELES_CHAT));
ok(ids(m) === AJ && de(m, 'cfg:mencion').label === 'Apagar' && de(m, 'cfg:nick').label === 'Prender', 'con la config vacía no se rompe, y contestar menciones cuenta como prendido');
m = ver('ajustes con todo', ST.ajustesMsg('este servidor', { nick: true, canales: Array.from({ length: 10 }, (_, k) => '10000000000000001' + k), avisos: CAN, vivo: CAN,
  vivo_nivel: 'todo', mencion: false, ascenso: CAN }, NIVELES_CHAT));
ok(ids(m) === AJ && (TX(m).match(/<#/g) || []).length === 13 && /cada batalla/.test(TX(m)) && de(m, 'cfg:mencion').label === 'Prender' && de(m, 'cfg:elegir:vivo').label === 'Cambiar',
  'con todo elegido: los diez canales, los tres avisos y cuánto habla');
ok(/\*\*normal\*\*/.test(TX(ST.ajustesMsg('FFA', { vivo: CAN, vivo_nivel: 'raro' }, NIVELES_CHAT))), 'un nivel que no existe es «normal», como hoy');

// ── /antiraid: contra el panel de antiraid.js, que es quien hace las cuentas ──
const MIN = 60000;
const cuentas = (cfg, perms, notas, link) => {
  const c = { ...AR.AR_BASE, ...cfg }, sinCanal = !c.canal, falta = AR.faltan(perms);
  const cerrado = !!(c.cerrado && c.cerrado.hasta);
  const sinServidor = !AR.tieneP(perms, AR.P.ADMIN) && !AR.tieneP(perms, AR.P.SERVIDOR);
  const prendido = { escudo: !!(c.escudo && c.escudo.length), oleada: !!c.oleada, staff: !!c.staff, auto: !!c.auto };
  const apagado = { escudo: sinServidor && !prendido.escudo, oleada: sinCanal && !c.oleada, staff: sinCanal && !c.staff, auto: !c.auto && (sinCanal || !(c.oleada || c.staff)) };
  return { nombre: 'LA PRUEBA', c, cerrado, vencido: cerrado && Date.parse(c.cerrado.hasta) <= Date.now(), falta, sinServidor, prendido, apagado, notas, link,
    horas: AR.PANICO_H, minutos: AR.ESPERA_AUTO_MS / MIN };
};
const en = (min) => new Date(Date.now() + min * MIN).toISOString();
const CASOS = {
  'de fábrica': [{}, '8'],
  'sin permisos': [{}, '0', null, 'https://discord.com/oauth2/authorize?x=1'],
  'con canal': [{ canal: CAN }, '8'],
  'todo prendido': [{ canal: CAN, escudo: ['1'], oleada: true, staff: true, auto: true, por: 'dlx' }, '8', ['Listo.', 'Otra nota.']],
  'cerrado': [{ canal: CAN, cerrado: { hasta: en(60), nivel: 1 } }, '8'],
  'cierre vencido y canal roto': [{ canal: CAN, cerrado: { hasta: en(-5), nivel: 1 }, canalMal: { t: T0 } }, '0', ['x'], 'https://x.test'],
};
for (const [n, [cfg, perms, notas, link]] of Object.entries(CASOS)) {
  const hoy = AR.panel('LA PRUEBA', cfg, perms, notas, link), mio = ver('antiraid ' + n, ST.antiraidMsg(cuentas(cfg, perms, notas, link)));
  const est = (x) => B(x).map((b) => (b.custom_id || b.url) + (b.disabled ? ' apagado' : '')).sort().join();
  ok(ids(mio) === ids(hoy) && est(mio) === est(hoy), 'antiraid, ' + n + ': los mismos botones que hoy, y los mismos sin poder tocarse', [est(mio), est(hoy)]);
}
const ant = (n) => todos.find((x) => x[0] === 'antiraid ' + n)[1];
ok(/el dueño del servidor y Dlx/.test(TX(ant('de fábrica'))) && /elige uno/.test(TX(ant('de fábrica'))) && (TX(ant('de fábrica')).match(/\*\*Apagad[oa]\*\*/g) || []).length === 4,
  'de fábrica, las cuatro apagadas, quién lo maneja y que falta el canal');
ok(/Gestionar servidor/.test(TX(ant('sin permisos'))) && B(ant('sin permisos')).some((b) => b.label === 'Darle los permisos'), 'sin permisos: cuáles faltan y el link para darlos');
ok(/lo prendió \*\*Dlx\*\*/.test(TX(ant('todo prendido'))) && /> Listo\.\n> Otra nota\./.test(TX(ant('todo prendido'))) && /Nunca expulsa ni banea/.test(TX(ant('todo prendido'))),
  'prendido por Dlx lo dice, y las notas del último botón salen');
ok(/<t:\d+:t>/.test(TX(ant('cerrado'))) && /no lo pude abrir/.test(TX(ant('cierre vencido y canal roto'))) && /No puedo escribir ahí/.test(TX(ant('cierre vencido y canal roto'))),
  'cerrado dice hasta cuándo; vencido, que no se pudo abrir; y el canal roto se dice');
ok(TX(ant('con canal')).includes('**' + AR.PANICO_H + ' horas**'), 'el cierre dice las horas de verdad (' + AR.PANICO_H + ')');

// ── /setup: contra las pantallas de setup.js ──
const HUB = V.PAGINAS, GUIA = HUB + '/freestyle-rap/guia', SOCIO = HUB + '/freestyle-rap/socio', KIT = HUB + '/freestyle-rap/kit/0123456789abcdef0123';
const NOM = '🔥 La Hermandad de Prueba del Freestyle Latinoamericano 🔥';
const ini = (o) => ({ nombre: NOM, icono: '', socio: false, medias: 0, nuevo: SU.idSu('nuevo'), retomar: SU.idSu('retomar'), guia: GUIA, ...o });
const links = (x) => B(x).map((b) => b.url).filter(Boolean).sort().join();
let hoy = SU.paso0({ nombre: NOM, icono: '', borr: null, estado: { es: 'nuevo' } });
m = ver('setup nuevo', ST.setupInicioMsg(ini({ icono: 'https://cdn.discordapp.com/icons/1/a.png' })));
ok(ids(m) === ids(hoy) && links(m) === links(hoy) && /hasta el paso 5/.test(TX(m)) && /2 minutos/.test(TX(m)), 'setup nuevo: «Empezar» y la Guía, y que nada cambia hasta el paso 5', [ids(m), ids(hoy)]);
hoy = SU.paso0({ nombre: NOM, icono: '', borr: { paso: 4 }, estado: { es: 'socio' } });
m = ver('setup a medias', ST.setupInicioMsg(ini({ socio: true, medias: 4 })));
ok(ids(m) === ids(hoy) && links(m) === links(hoy) && /\*\*paso 4\*\*/.test(TX(m)) && /ya es de la Liga/.test(TX(m)), 'setup a medias: «Retomar» y «Empezar de cero», y en qué paso quedó', [ids(m), ids(hoy)]);
const fin = (o) => ({ nombre: NOM, icono: '', cabeza: V.T('-# **PASO 6 DE 6 · LISTO**\n🟩🟩🟩🟩🟩🟩'), fuera: false, configurado: false, chips: '`✅ Eventos y llaves` `⏳ Puntos de Temporada: en revisión`', nota: '',
  comp: [], mal: 0, panel: SOCIO, kit: '', cambiar: SU.idSu('ir', 7), comprobar: SU.idSu('comprobar'), ...o });
const v6 = { nombre: NOM, icono: '', cfg: { ...CFG_BASE }, estado: { es: 'nuevo' }, aviso: CAN, dec: null, hecho: { alta: { t: 1 } } };
hoy = SU.paso6({ ...v6, kit: KIT });
m = ver('setup listo', ST.setupListoMsg(fin({ kit: KIT, nota: '-# Los puntos de Temporada se prenden cuando el equipo de la Liga revise tu servidor.' })));
ok(ids(m) === ids(hoy) && links(m) === links(hoy) && /ya está en la Liga Global/.test(TX(m)) && /antiraid/.test(TX(m)) && /en revisión/.test(TX(m)), 'listo: el dashboard, el kit, «Cambiar algo», el anti-raid y los chips', [ids(m), ids(hoy)]);
const COMP = Array.from({ length: 14 }, (_, k) => ({ t: 'Leo tus anuncios en <#' + CAN + '> ' + k, sub: 'el bot no puede leer ahí: dale «Ver canal» y «Leer el historial de mensajes» ahí', est: 'no' }));
const REN = COMP.map((x) => '❌ **' + x.t + '**\n-# ' + x.sub);
hoy = SU.paso6({ ...v6, comp: COMP });
m = ver('setup con fallas', ST.setupListoMsg(fin({ comp: REN, mal: 14 })));
ok(ids(m) === ids(hoy) && /14 cosas para arreglar/.test(TX(m)) && /Lo aplicado ya quedó/.test(TX(m)), 'con algo mal: qué arreglar y «Comprobar de nuevo»', [ids(m), ids(hoy)]);
m = ver('setup afuera', ST.setupListoMsg(fin({ fuera: true })));
ok(/le llegó a la Liga/.test(TX(m)) && !/ya está en la Liga/.test(TX(m)), 'uno de afuera: el pedido llegó, no que ya entró');
m = ver('setup de un socio', ST.setupListoMsg(fin({ configurado: true })));
ok(/quedó configurado/.test(TX(m)), 'un socio: sus ajustes ya valen');
const comp = (o) => ({ nombre: NOM, comp: REN, mal: 0, ojo: 0, panel: SOCIO, comprobar: SU.idSu('comprobar'), volver: SU.idSu('ir', 7), ...o });
hoy = SU.pasoComprobado({ nombre: NOM, items: COMP });
m = ver('comprobado mal', ST.setupComprobadoMsg(comp({ mal: 1 })));
ok(ids(m) === ids(hoy) && links(m) === links(hoy) && /1 cosa para arreglar/.test(TX(m)), 'comprobado mal: los tres botones de hoy');
ok(/1 cosa para mirar|2 cosas para mirar/.test(TX(ver('comprobado ojo', ST.setupComprobadoMsg(comp({ ojo: 2 })))))
  && /todo anda/.test(TX(ver('comprobado bien', ST.setupComprobadoMsg(comp({ comp: [] })))))
  && /No encontré nada/.test(TX(todos[todos.length - 1][1])), 'comprobado con algo para mirar, bien y vacío');

// ── todos ──
const mal = (f) => todos.filter(([, x]) => f(x)).map(([n]) => n);
// las piezas que todavía no se subieron no están en el mensaje: se cuentan igual (portada, título, cola y los íconos)
const med = (x) => V.medir(x, { filasAdentro: true });
ok(!mal((x) => med(x).problemas.length || med(x).componentes + 3 > 40 || med(x).letras > 3600).length, 'los ' + todos.length + ' mensajes entran en los topes, con las tres imágenes contadas',
  todos.map(([n, x]) => [n, med(x)]).filter((x) => x[1].problemas.length || x[1].componentes > 37 || x[1].letras > 3600));
const flag = ([n, x]) => x.flags === (/^(setup|comprobado)/.test(n) ? V.V2 : V.V2 | V.EFIMERO);
ok(todos.every(flag), 'todos son privados (los de /setup editan uno que ya lo es, y van sin ese bit, como hoy)', todos.filter((x) => !flag(x)).map((x) => x[0]));
ok(!mal((x) => JSON.stringify(x.allowed_mentions) !== '{"parse":[]}').length, 'ninguno menciona a nadie');
ok(!mal((x) => B(x).filter((b) => b.style === 1).length > 1).length, 'un solo botón azul como mucho');
const VOS = /\bvos\b|\b(ten|pod|quer|sab)és\b|(eleg|escrib)í(?![a-záéíóú])|\b(toc|mir|us|prob|apag|entr)á(?![a-záéíóú])|\bacá\b/i;
ok(!mal((x) => VOS.test(TX(x))).length, 'de tú, sin «vos» ni «acá»', mal((x) => VOS.test(TX(x))));
ok(!mal((x) => /\bcartas?\b|\bjug(ar|ó|ado|adores|ador|as|a|an)\b/i.test(TX(x))).length, 'dice tarjeta y competir, nunca carta ni jugar', mal((x) => /\bcartas?\b|\bjug/i.test(TX(x))));
// los títulos de las filas CON BOTÓN: hasta 15 letras (los nombres de servidor o de evento y la hora van sin botón)
const largos = todos.flatMap(([n, x]) => V.piezas(x, 9).filter((s) => s.accessory.type === 2)
  .map((s) => [n, s.components[0].content.split('\n')[0].replace('## ', '').replace(/<:\w+:\d+> /, '')])).filter((x) => x[1].length > 15);
ok(!largos.length, 'los títulos de las filas con botón entran en 15 letras', largos);

// ── por el Worker de verdad: quién puede, y que siga siendo privado ──
const { default: worker } = await import('./worker.js');
const { DUENO } = await import('./avisos.js');
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const par = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const pedidos = [];
let borrado = true;
const env = { DISCORD_PUBLIC_KEY: hex(await crypto.subtle.exportKey('raw', par.publicKey)), KV: { get: async () => null, put: async () => {} },
  AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, o = {}) => {
    if (/\/agendar$/.test(String(u))) { pedidos.push(JSON.parse(o.body)); return new Response(JSON.stringify({ ok: borrado })); }
    return new Response('{}');
  } }) } };
globalThis.fetch = async () => new Response('{}');
let quien = 700000000000000000n;
async function pedir(data, o = {}) {
  const cuerpo = JSON.stringify({ type: 2, id: String((BigInt(Date.now() - 50) - 1420070400000n) << 22n), application_id: '1', token: 'tk', guild_id: '841017460341604382', data,
    member: { user: { id: o.uid || String(++quien) }, roles: [], permissions: o.perms || '0' } });
  const f = hex(await crypto.subtle.sign('Ed25519', par.privateKey, new TextEncoder().encode('1700000000' + cuerpo)));
  const res = await worker.fetch(new Request('https://x/', { method: 'POST', body: cuerpo, headers: { 'x-signature-ed25519': f, 'x-signature-timestamp': '1700000000' } }), env,
    { waitUntil() {}, passThroughOnException() {} });
  return (await res.json()).data;
}
const man = new Date(Date.now() + 40 * 3600000), dm = man.getUTCDate() + '/' + (man.getUTCMonth() + 1);
const op = (o) => Object.entries(o).map(([name, value]) => ({ name, value }));
const AG = { name: 'agendar', options: op({ nombre: 'COPA PRUEBA', dia: dm, hora: '20:00', pais: 'AR' }) };
const privado = (d) => !!d && (d.flags & 64) === 64 && !med(d).problemas.length;
let d = await pedir(AG);
ok(privado(d) && /staff y los organizadores/.test(TX(d)) && !pedidos.length, 'por el Worker: /agendar a quien no es staff le dice que no, y no guarda nada', d);
d = await pedir(AG, { perms: '32' });
ok(privado(d) && /COPA PRUEBA/.test(TX(d)) && /<t:\d+:F>/.test(TX(d)) && /\+10 %/.test(TX(d)) && pedidos.length === 1, 'al staff se lo agenda y se lo muestra', d);
const BO = { name: 'agendar', options: op({ nombre: 'COPA PRUEBA', borrar: true }) };
d = await pedir(BO, { perms: '32' });
ok(privado(d) && /COPA PRUEBA/.test(TX(d)) && /Ya no sale|ya no sale/.test(TX(d)) && pedidos[1].borrar === true, 'y con `borrar` lo saca', d);
borrado = false;
d = await pedir(BO, { perms: '32' });
ok(privado(d) && /No encontré/.test(TX(d)), 'si no estaba agendado, lo dice', d);
d = await pedir({ name: 'settings' });
ok(privado(d) && /admins/.test(TX(d)) && !B(d).length, '/settings a quien no es admin: ni un botón', d);
d = await pedir({ name: 'settings' }, { perms: '8' });
ok(privado(d) && ids(d) === AJ, 'y al admin, los siete botones', d);
const alDash = (x) => B(x).some((b) => /\/dashboard/.test(b.url || ''));
d = await pedir({ name: 'dashboard' }, { perms: '8' });
ok(privado(d) && B(d).length === 1 && !alDash(d), '/dashboard a un admin: un link, nunca el Dashboard de la página', d);
d = await pedir({ name: 'dashboard' }, { uid: DUENO });
ok(privado(d) && B(d).length === 2 && alDash(d), 'a Dlx, los dos', d);
d = await pedir({ name: 'ping' });
ok(privado(d) && TX(d).includes('841017460341604382'), '/ping contesta', d);

// ── las piezas ──
const PZ = { IMG: ['p_agenda', 'c_agenda', 't_agenda', 't_agendafuera', 'p_servidor', 'c_servidor', 't_settings', 't_setup', 't_setuplisto', 't_setuppedido', 't_setuprevisa', 'p_antiraid',
  'c_antiraid', 't_antiraid', 'p_dash', 'c_dash', 't_dash', 't_ping'],
EMO: ['reloj', 'mega_o', 'estrella_p', 'basura', 'tilde_v', 'web', 'brujula_a', 'org', 'cartas_m', 'micro_v', 'copa_d', 'moneda_v', 'n1', 'n2', 'n3', 'candado', 'campana_a', 'mira_m', 'rep'] };
const falta = PZ.IMG.filter((k) => !IMG[k]).concat(PZ.EMO.filter((k) => !EMO[k]));
ok(!falta.length, 'cada imagen y cada ícono está subido', falta);

console.log(`\n${bien} bien, ${fallas} mal`);
process.exit(fallas ? 1 : 0);
