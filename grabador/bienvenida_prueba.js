// 🧪 La bienvenida de DRA (bienvenida.js), sin red y sin Discord: el texto de Dlx palabra por palabra, los mensajes contra
// los topes de Discord, a quién suena cada uno, los IDs de los botones, los frenos (sueltas, la de varios, la oleada), el
// aviso a los Recibidores de día, y la memoria de discord.js (el filtro de paquetes y los topes de la caché).
//
//     node bienvenida_prueba.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client, Options } from 'discord.js';
import * as B from './bienvenida.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
let mal = 0;
const ok = (c, que, det = '') => { console.log((c ? '  ✅ ' : '  ❌ ') + que + (c || !det ? '' : '   ' + det)); if (!c) mal++; };
const DRA = B.GUILD_DRA;
// los canales de DRA como se llaman hoy (28/11/2026, GET /guilds/{id}/channels)
const CANALES = [
  { id: '882088482284122212', type: 0, name: '💬˚┊conversacion' }, { id: '1498326090169712812', type: 0, name: '•「📮」empieza-aqui' },
  { id: '1506094409438199988', type: 0, name: '•「✅」verificate-aqui' }, { id: '1506094465691947038', type: 0, name: '•「🧭」tutorial-guia' },
  { id: '1516285712805265519', type: 0, name: '✦🐣・evento-nuevos' }, { id: '1575818681055846420', type: 0, name: '💡˚┊dudas' },
  { id: '1575818727922999296', type: 2, name: '【🌱】cypher primeros pasos' }, { id: '1575818748399714375', type: 0, name: '•「🚪」recibidor' },
  { id: '1575818700000000000', type: 0, name: 'primeros-pasos-texto' }, { id: '1501046162025611285', type: 0, name: '💼˚┊postulaciones' },
  { id: '1575826038351593573', type: 15, name: '〢🏟️〉ligas' }, { id: '1500690475089399858', type: 5, name: '〢🔥〉eventos-hoy' },
  { id: '1498326749748924416', type: 5, name: '〢📣〉liga-global' },
];
const C = B.resolver(CANALES);
const NUEVO = '700000000000000001';
const comps = (m) => { const out = []; const ver = (c) => { if (!c) return; out.push(c); for (const x of c.components || []) ver(x); for (const x of c.items || []) ver(x); }; for (const c of m.components) ver(c); return out; };
const textos = (m) => comps(m).filter((c) => c.type === 10).map((c) => c.content).join('\n');
const botonesDe = (m) => comps(m).filter((c) => c.type === 2);

console.log('\nlos canales y el texto\n');
ok(C.bienvenida === '1498326090169712812' && C.aviso === '1575818748399714375' && C.verificar === '1506094409438199988'
  && C.nuevos === '1516285712805265519' && C.guia === '1506094465691947038' && C.dudas === '1575818681055846420'
  && C.primeros === '1575818727922999296' && C.postulaciones === '1501046162025611285' && C.ligas === '1575826038351593573'
  && C.eventos === '1500690475089399858', 'cada canal por cómo termina su nombre (el de primeros pasos sólo de voz, el de ligas sólo foro)', JSON.stringify(C));
const APROBADO = 'Bienvenido a DRA 🐉\nAquí se rapea en serio pero sin malas vibras, y no importa si llevas tres días o tres años improvisando, '
  + 'todos empezamos alguna vez y pues, nadie se va a burlar de ti.\n\nPrimero verifícate en #verificate-aqui, eliges tu país y tu AKA y el '
  + 'bot te pone el apodo solo. Con eso ya tienes tu tarjeta de Servidor y puedes guardar todo lo que vas ganando.\n\nSi es tu primera vez, '
  + 'anótate en #evento-nuevos, que es sólo para los que jugaron 2 eventos o menos. Puedes elegir competencia, cypher, dinámica o '
  + 'entrenamiento, y se arma solo cuando se junta el grupo. Y si sólo quieres soltarte un rato, entra a los cyphers de voz, hay uno de '
  + 'primeros pasos.\n\nCualquier duda la escribes en #dudas y alguien del equipo te contesta. Nos vemos en la llamada.';
ok(B.texto({}).replace(/^## /, '') === APROBADO, 'sin canales: el texto de Dlx, palabra por palabra (con sus saltos de línea)');
const tx = B.texto(C);
ok(tx.includes('verifícate en <#1506094409438199988>,') && tx.includes('anótate en <#1516285712805265519>,')
  && tx.includes('hay uno de <#1575818727922999296>.') && tx.includes('en <#1575818681055846420> y alguien'),
  'con los canales: cada #canal es una mención de verdad, también el de voz de primeros pasos');
ok(!/[—–]/.test(JSON.stringify([B.texto(C), B.mensajeUno({ id: NUEVO, n: 2942 }, C), B.mensajeTanda([{ id: NUEVO, n: 1 }, { id: '700000000000000002', n: 2 }], C),
  B.avisoRecibidores([{ id: NUEVO, n: 1 }], C, true)])), 'ni una raya larga en nada de lo que se publica');
ok(!/\b(vos|tenés|podés|querés|sabés|anotate|fijate|mirá|entrá|sos|verificate)\b/i.test(B.texto({}).replace('#verificate-aqui', '')), 'en «tú», nunca «vos»');

console.log('\nla bienvenida de una persona\n');
const m1 = B.mensajeUno({ id: NUEVO, n: 2942 }, C);
const ids = botonesDe(m1).map((b) => b.custom_id || b.url);
ok(m1.flags === 32768 && !('content' in m1) && JSON.stringify(m1.allowed_mentions) === `{"parse":[],"users":["${NUEVO}"]}`,
  'Components V2, sin `content`, y suena SÓLO quien entró (ni @everyone ni roles)');
ok(textos(m1).startsWith(`👋 <@${NUEVO}> · Eres el **#2942**`) && textos(m1).includes(B.tituloDeco()) && /Bienvenido a DRA__ 🐉|🐉$/m.test(textos(m1)),
  'la mención y «Eres el #N» arriba, y el título');
// 🎀 la decoración va ALREDEDOR del texto de Dlx: sacándola, quedan sus palabras una por una
const sinDeco = (t) => t.replace(/<a?:\w+:\d+>/g, '').replace(/\*\*__|__\*\*|\*__|__\*/g, '').split('\n')
  .filter((l) => l.startsWith('> ')).map((l) => l.slice(2).replace(/^\s*(?:[^\p{L}\p{N}¡¿«(#<\s]+\s+)?/u, '').trim()).join('\n\n');
ok(sinDeco(B.textoDeco({})) === B.PARRAFOS.map((p) => p.replace(/\{(\w+)\}/g, (_, k) => ({ verificar: '#verificate-aqui', nuevos: '#evento-nuevos',
  dudas: '#dudas', primeros: 'primeros pasos' })[k])).join('\n\n'), 'decorada: sacando los emojis, los puntos y el énfasis, es el texto de Dlx palabra por palabra', sinDeco(B.textoDeco({})));
const td = B.textoDeco(C);
ok(td.includes('<:D_PuntoBlanco_UL:991475664358219857>') && td.includes('▬▬▬') && td.includes('**__sin malas vibras__**') && td.includes('*__nadie se va a burlar de ti__*')
  && td.split('\n').filter((l) => l.startsWith('> <:D_PuntoBlanco_UL:')).length === B.PARRAFOS.length,
'🎀 con el estilo de la bienvenida de DRA: un punto blanco por párrafo, la línea y el énfasis (**__negrita subrayada__**, *__cursiva subrayada__*)');
// (los cuadraditos del título, `t_…` de herramientas/emojis_deco.py, son el título: no cuentan como decoración)
ok(td.length < 3900 && (td.match(/<a?:(?!t_)\w+:\d+>/g) || []).length <= 12, 'y entra con aire: menos de 3.900 letras y no más de 12 emojis propios (sin el título)', td.length + ' letras');
if (fs.existsSync(path.join(AQUI, '..', 'bot', 'deco.js'))) {
  ok(fs.readFileSync(path.join(AQUI, 'deco.js'), 'utf8').replace(/\r\n/g, '\n') === fs.readFileSync(path.join(AQUI, '..', 'bot', 'deco.js'), 'utf8').replace(/\r\n/g, '\n'),
    'grabador/deco.js es la MISMA que bot/deco.js (el grabador se despliega sin bot/)');
}
ok(JSON.stringify(ids) === JSON.stringify([`https://discord.com/channels/${DRA}/1506094409438199988`, `https://discord.com/channels/${DRA}/1516285712805265519`,
  `https://discord.com/channels/${DRA}/1506094465691947038`, `rsal:${NUEVO}:1498326090169712812`, 'bvp:1506094409438199988', B.PAGINA]),
'los seis botones en orden: Verificarme, Para los nuevos, Cómo funciona, Saludar (el `rsal:` del recibidor), Reclamar premio (`bvp:`) y La página', JSON.stringify(ids));
ok(botonesDe(m1).map((b) => b.emoji.name + ' ' + b.label).join(' | ') === '✅ Verificarme | 🐣 Para los nuevos | 📖 Cómo funciona | 👋 Saludar | 🎁 Reclamar premio | 🌐 La página',
  'con sus nombres y emojis');
ok(botonesDe(m1).filter((b) => b.custom_id).map((b) => b.custom_id.split(':')[0]).join() === 'rsal,bvp',
  'los únicos que no son links: Saludar y Reclamar premio (los contesta el Worker)');
const menu = comps(m1).find((c) => c.type === 3);
ok(menu && menu.custom_id === 'bvd:faq' && menu.placeholder === '¿Tienes una duda?' && menu.options.length === 7
  && menu.options.every((o) => o.value.length <= 100 && o.label.length <= 100) && new Set(menu.options.map((o) => o.value)).size === 7
  && m1.components[m1.components.length - 1].components[0] === menu,
'«¿Tienes una duda?»: un menú abajo de todo, 7 opciones, valores únicos y dentro de los topes (100 letras)');
ok(menu.options.map((o) => o.label).join(' · ') === 'Cómo compito en un evento · Cuándo hay eventos · Cuándo son los cyphers · Cómo funcionan las ligas y cómo asciendo · Cómo me verifico · Cómo me postulo al staff · Qué es la Liga',
  'con las siete preguntas');
ok(menu.options.find((o) => o.value.startsWith('staff:')).value.endsWith(':1501046162025611285')
  && menu.options.find((o) => o.value.startsWith('cyphers:')).value.endsWith(':1575818727922999296')
  && menu.options.find((o) => o.value.startsWith('ligas:')).value.endsWith(':1575826038351593573')
  && menu.options.find((o) => o.value.startsWith('competir:')).value === 'competir:1500690475089399858:1516285712805265519:1506094409438199988:',
'cada valor lleva los canales de su respuesta (eventos-hoy, nuevos, verificar y el suyo: postulaciones, el cypher, el foro de ligas)');
const topes = (m) => comps(m).length <= 40 && m.components.filter((c) => c.type === 1).every((f) => f.components.length <= 5)
  && textos(m).length <= 4000 && botonesDe(m).every((b) => (b.custom_id || '').length <= 100 && b.label.length <= 80);
ok(topes(m1), 'dentro de los topes de Discord (40 piezas, 5 por fila, 4000 letras, IDs de 100)');
ok(comps(m1).some((c) => c.type === 12 && c.items[0].media.url === B.BANNER) && !comps(B.mensajeUno({ id: NUEVO, n: 1 }, C, { banner: '' })).some((c) => c.type === 12),
  'el cartel arriba (y sin él si `banner` va vacío)');
ok(fs.existsSync(path.join(AQUI, '..', 'bot', 'paginas', 'discord', 'bienvenida-dra.png')) || !fs.existsSync(path.join(AQUI, '..', 'bot')),
  'el cartel está en bot/paginas/discord/ (lo sirve Pages)');
const sinC = B.mensajeUno({ id: NUEVO, n: 5 }, {});
ok(botonesDe(sinC).map((b) => b.custom_id || b.label).join() === 'bvp:,La página' && comps(sinC).some((c) => c.type === 3),
  'sin canales: sin los links que no se encuentran ni Saludar (no hay dónde); el premio y el menú siguen');

console.log('\nla de varios y el aviso a los Recibidores\n');
const muchos = Array.from({ length: 25 }, (_, i) => ({ id: '7000000000000001' + String(i).padStart(2, '0'), n: 3000 + i }));
const mt = B.mensajeTanda(muchos, C);
ok(mt.allowed_mentions.users.length === B.TANDA_MAX && mt.allowed_mentions.parse.length === 0 && textos(mt).includes('y 5 más')
  && textos(mt).includes('Son del **#3000** al **#3024**') && textos(mt).startsWith('👋 Bienvenidos <@'),
'25 juntos: un mensaje, 20 menciones que suenan y «y 5 más», del #3000 al #3024');
ok(!botonesDe(mt).some((b) => /^rsal:/.test(b.custom_id || '')) && topes(mt), 'sin «Saludar» (es de una persona) y dentro de los topes');
const a1 = B.avisoRecibidores([{ id: NUEVO, n: 2942, msg: '900000000000000001' }], C, true);
ok(JSON.stringify(a1.allowed_mentions) === '{"parse":[]}' && textos(a1).includes(`🚪 Entró <@${NUEVO}> (#2942)`)
  && botonesDe(a1).map((b) => b.custom_id || b.label).join() === `rcb:${NUEVO},rsal:${NUEVO}:1498326090169712812,Ver la bienvenida`,
'el aviso de uno: no suena nadie, «Lo recibo yo» (`rcb:<id>`), Saludar y el link a su bienvenida', JSON.stringify(botonesDe(a1)));
ok(!botonesDe(B.avisoRecibidores([{ id: NUEVO, n: 1 }], C, false)).some((b) => /^rcb:/.test(b.custom_id || '')),
  'si el Worker no lo anotó, sin «Lo recibo yo» (sería «vencida»)');
const a6 = B.avisoRecibidores(muchos.slice(0, 6), C, true);
ok(a6.components.filter((c) => c.type === 1).length === B.AVISO_FILAS && textos(a6).includes('Entraron 6 personas') && topes(a6)
  && botonesDe(a6).filter((b) => /^rcb:/.test(b.custom_id || '')).every((b) => /^Recibo al #\d+$/.test(b.label)),
'el de seis: la lista entera y una fila para los primeros 4, «Recibo al #N»');
const RCP = path.join(AQUI, '..', 'bot', 'recibidor.js');
if (fs.existsSync(RCP)) {
  const RC = await import('../bot/recibidor.js');
  const t1 = RC.avisoRecibido(a6, '500000000000000001', 'rcb:' + muchos[1].id, muchos[1].id);
  const apagados = botonesDe(t1).filter((b) => b.disabled).map((b) => b.custom_id);
  ok(JSON.stringify(apagados) === JSON.stringify(['rcb:' + muchos[1].id]) && textos(t1).includes(`✋ <@500000000000000001> recibe a <@${muchos[1].id}>`),
    'el Worker, con varios: apaga SÓLO el tocado y dice a quién recibe (los otros tres siguen libres)', JSON.stringify(apagados));
  const t2 = RC.avisoRecibido(a1, '500000000000000001', 'rcb:' + NUEVO, NUEVO);
  ok(textos(t2).includes('✋ Lo recibe <@500000000000000001>') && botonesDe(t2).find((b) => /^rcb:/.test(b.custom_id)).disabled,
    'y con uno, como siempre: «✋ Lo recibe <@id>»');
  // las respuestas del menú, con el Worker de verdad
  const voseo = /\b(vos|tenés|podés|querés|sabés|anotate|fijate|mirá|entrá|sos)\b/i;
  const resp = menu.options.map((o) => [o.value.split(':')[0], RC.dudaMsg(o.value)]);
  ok(resp.every(([, r]) => r.flags === (32768 | 64) && JSON.stringify(r.allowed_mentions) === '{"parse":[]}' && textos(r).length > 40 && textos(r).length < 500
    && !/[—–]/.test(textos(r)) && !voseo.test(textos(r))), 'las siete respuestas: sólo las ve quien pregunta, cortas, sin rayas largas, en «tú», sin que suene nadie');
  const urls = (k) => botonesDe(resp.find(([x]) => x === k)[1]).map((b) => b.url);
  const txt = (k) => textos(resp.find(([x]) => x === k)[1]);
  ok(txt('competir') === RC.textoDeco('inscribirse') && txt('liga') === RC.textoDeco('como_funciona')
    && txt('verificar') === RC.textoDeco('verificarse') && txt('cuando') === RC.textoDeco('cuando'),
  'las cuatro que ya tenía el recibidor son las MISMAS (`RESPUESTAS`, decoradas igual)');
  ok(urls('competir').includes(`https://discord.com/channels/${DRA}/1500690475089399858`) && urls('competir').includes(`https://discord.com/channels/${DRA}/1516285712805265519`)
    && urls('staff').join() === `https://discord.com/channels/${DRA}/1501046162025611285`
    && urls('cyphers').join() === `https://discord.com/channels/${DRA}/1575818727922999296,https://discord.com/channels/${DRA}/1516285712805265519`
    && urls('ligas').join() === `https://underlegends.pages.dev/freestyle-rap/ligas,https://underlegends.pages.dev/freestyle-rap/ranking/ascensos,https://discord.com/channels/${DRA}/1575826038351593573`,
  'y sus links: eventos-hoy y nuevos, postulaciones, el cypher de primeros pasos, las ligas y el ascenso de la página y el foro', JSON.stringify(urls('ligas')));
  ok((RC.dudaMsg('nada:1:2:3:4').flags & 64) && textos(RC.dudaMsg('x')).includes('No pude'), 'una opción que no existe: el aviso de siempre, sólo para quien tocó');
  const fin = Date.UTC(2026, 11, 12, 18);
  const P = (j) => textos(RC.premioMsg(j, '1506094409438199988'));
  ok(P({ ok: true, dias: 14, hasta: fin }).includes('14 días de Pase Premium**, hasta el 12 de diciembre') && RC.premioMsg({ ok: true }).flags === (32768 | 64),
    '🎁 reclamado: 14 días, hasta qué día (hora del este), sólo para quien tocó', P({ ok: true, dias: 14, hasta: fin }));
  ok(P({ por: 'verificar', dias: 14 }).includes('verifícate en <#1506094409438199988>') && botonesDe(RC.premioMsg({ por: 'verificar' }, '1506094409438199988'))[0].url.endsWith('/1506094409438199988'),
    'sin verificarse: primero verificarse, con el link a #verificate-aqui');
  ok(P({ por: 'usada', activa: true, hasta: fin }).includes('te dura hasta el 12 de diciembre') && P({ por: 'usada', activa: false }).includes('una por cuenta')
    && P({ por: 'ya_premium' }).includes('Ya tienes el Pase Premium') && P({ por: 'ya_tuviste' }).includes('Ya tuviste')
    && P({ por: 'sin_temporada' }).includes('todavía no arrancó') && P({ error: 'red' }).includes('No pude'), 'y cada otro caso con su frase (ya la usó, ya es Premium, sin temporada, sin red)');
  // el botón por el Worker, con un objeto de mentira: «ya va» y la respuesta aparte, PARA QUIEN TOCÓ
  const pedidosW = [];
  const fReal = globalThis.fetch;
  globalThis.fetch = async (url, op = {}) => { pedidosW.push({ url: String(url), cuerpo: op.body ? JSON.parse(op.body) : null }); return new Response('{}'); };
  const espera = [];
  const envF = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => { pedidosW.push({ url: String(u), cuerpo: JSON.parse(op.body) });
    return new Response(JSON.stringify({ ok: true, dias: 14, hasta: fin })); } }) } };
  const rb = await RC.premioBoton({ guild_id: DRA, application_id: 'app', token: 'tk', member: { user: { id: '500000000000000009' } },
    data: { custom_id: 'bvp:1506094409438199988' } }, envF, { waitUntil: (p) => espera.push(p) });
  await Promise.all(espera);
  globalThis.fetch = fReal;
  ok((await rb.json()).type === 6 && pedidosW[0].url.endsWith('/premium-prueba') && JSON.stringify(pedidosW[0].cuerpo) === '{"quien":"500000000000000009","si":true}'
    && pedidosW[1].url.endsWith('/webhooks/app/tk') && pedidosW[1].cuerpo.flags === (32768 | 64),
  '«Reclamar premio» por el Worker: reclama la prueba de QUIEN TOCÓ (`/premium-prueba` del objeto) y le contesta sólo a él', JSON.stringify(pedidosW).slice(0, 200));
  const AR = await import('../bot/antiraid.js');
  ok(AR.OLEADA_MIN === B.OLEADA_MIN && /0\.02\)/.test(String(AR.oleada)), 'la regla de la oleada es la del anti-raid (bot/antiraid.js), copiada igual');
}

console.log('\nqué paquetes pasan a discord.js\n');
const YO = '1550026808404217926';
ok(!B.pasa({ t: 'GUILD_MEMBER_UPDATE', d: { guild_id: DRA, user: { id: NUEVO } } }, YO) && B.pasa({ t: 'GUILD_MEMBER_UPDATE', d: { guild_id: '1', user: { id: YO } } }, YO),
  'un cambio de rol o apodo: sólo pasa el del propio bot');
ok(B.pasa({ t: 'GUILD_MEMBER_ADD', d: { guild_id: DRA } }, YO) && !B.pasa({ t: 'GUILD_MEMBER_ADD', d: { guild_id: '1468472442925092958' } }, YO)
  && B.pasa({ t: 'GUILD_MEMBER_REMOVE', d: { guild_id: DRA } }, YO) && !B.pasa({ t: 'GUILD_MEMBER_REMOVE', d: { guild_id: '1' } }, YO),
'entradas y salidas: sólo las de DRA');
ok(!B.pasa({ t: 'GUILD_MEMBERS_CHUNK', d: {} }, YO) && B.pasa({ t: 'MESSAGE_CREATE', d: {} }, YO) && B.pasa({ t: 'VOICE_STATE_UPDATE', d: {} }, YO) && B.pasa(null, YO),
  'nada de listas de miembros; lo demás pasa como siempre');

console.log('\nla memoria de discord.js, con el discord.js de verdad (sin conectarse)\n');
const recordados = new Set();
const cli = new Client({ intents: [], makeCache: Options.cacheWithLimits({ ...Options.DefaultMakeCacheSettings, MessageManager: 0,
  ...B.cacheMiembros(() => YO, (g, id) => recordados.has(id)) }) });
const tirados = { n: 0 };
ok(B.filtrarPaquetes(cli, tirados), 'el filtro se engancha en esta versión de discord.js (`client.ws.handlePacket`)');
cli.ws.status = 0;
const u = (id) => ({ id, username: 'u' + id.slice(-4), discriminator: '0', avatar: null });
const g = cli.guilds._add({ id: DRA, name: 'DRA', member_count: 2941, members: [{ user: u(YO), roles: [], joined_at: new Date().toISOString() }],
  channels: [{ id: '1498326090169712812', type: 0, name: 'empieza-aqui' }, { id: '999000000000000001', type: 2, name: 'voz' }], roles: [], voice_states: [] });
const otro = cli.guilds._add({ id: '1468472442925092958', name: 'FFA', member_count: 500, members: [], channels: [], roles: [] });
cli.user = cli.users._add({ ...u(YO), bot: true });
const H = (t, d) => cli.ws.handlePacket({ t, d }, { status: 0, id: 0 });
const vistos = [];
cli.on('guildMemberAdd', (m) => vistos.push(m.guild.id));
// uno en la llamada (entra por su estado de voz, como en Discord), uno que habló en una grabación, y 300 que entran
H('VOICE_STATE_UPDATE', { guild_id: DRA, channel_id: '999000000000000001', user_id: '800000000000000001', session_id: 's',
  member: { user: u('800000000000000001'), roles: [], joined_at: new Date().toISOString() } });
recordados.add('800000000000000002');
H('GUILD_MEMBER_ADD', { guild_id: DRA, user: u('800000000000000002'), roles: [], joined_at: new Date().toISOString() });
for (let i = 0; i < 300; i++) H('GUILD_MEMBER_ADD', { guild_id: DRA, user: u('81000000000000' + String(i).padStart(4, '0')), roles: [], joined_at: new Date().toISOString() });
for (let i = 0; i < 300; i++) H('GUILD_MEMBER_ADD', { guild_id: otro.id, user: u('82000000000000' + String(i).padStart(4, '0')), roles: [], joined_at: new Date().toISOString() });
for (let i = 0; i < 1000; i++) H('GUILD_MEMBER_UPDATE', { guild_id: otro.id, user: u('83000000000000' + String(i).padStart(4, '0')), roles: [], joined_at: new Date().toISOString() });
ok(g.members.cache.size <= B.MIEMBROS_MAX && g.members.cache.has(YO) && g.members.cache.has('800000000000000001') && g.members.cache.has('800000000000000002'),
  `DRA guarda ${g.members.cache.size} miembros de 303: el tope, y siempre el bot, quien está en la llamada y quien habló en la grabación`);
ok(g.members.me && g.members.me.id === YO && cli.channels.cache.get('999000000000000001').members.has('800000000000000001'),
  '`guild.members.me` y los de la llamada (`canal.members`, lo que usa el grabador para entrar) siguen ahí');
ok(otro.members.cache.size === 0 && tirados.n === 1300 && cli.users.cache.size === 1 && cli.users.cache.has(YO),
  `de otro servidor no queda nada (${tirados.n} paquetes tirados) y de usuarios, sólo el bot`, `${otro.members.cache.size} · ${tirados.n} · ${cli.users.cache.size}`);
ok(vistos.length === 301 && vistos.every((x) => x === DRA) && g.memberCount === 2941 + 301, 'llegan las 301 entradas de DRA y el #N (memberCount) sube con cada una',
  `${vistos.length} · ${g.memberCount}`);

console.log('\nlos frenos, con un Discord y un Worker de mentira\n');
const pedidos = [];
let workerOk = true;
globalThis.fetch = async (url, op = {}) => {
  const b = op.body ? JSON.parse(op.body) : null;
  pedidos.push({ url: String(url), cuerpo: b, h: op.headers || {} });
  if (String(url).endsWith('/recibidor-entro')) return new Response(JSON.stringify(workerOk ? { ok: true, n: b.nuevos.length } : { ok: false }), { status: workerOk ? 200 : 502 });
  return new Response(JSON.stringify({ id: String(900000000000000000 + pedidos.length) }), { status: 200 });
};
function mundo(miembros, hora) {
  let T = Date.UTC(2026, 10, 28, hora + 5, 0);   // la hora del este (EST, UTC-5)
  const timers = [];
  const chs = new Map(CANALES.map((c) => [c.id, { ...c, permissionsFor: () => ({ has: () => true }) }]));
  const guild = { id: DRA, memberCount: miembros, channels: { cache: chs }, members: { me: { id: YO } } };
  const client = { guilds: { cache: new Map([[DRA, guild]]) } };
  const log = [];
  const b = new B.Bienvenida({ client, token: 't', vigia: 'https://w', clave: 'k', anotar: (...x) => log.push(x.join(' ')),
    programar: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, ahora: () => T });
  b.canales();
  const entra = (id, otroG = false, bot = false) => {
    guild.memberCount++;
    b.entro({ id, guild: otroG ? { ...guild, id: '1' } : guild, user: { id, bot } });
  };
  const correr = async () => { const ts = timers.splice(0); for (const t of ts) await t.fn(); await new Promise((r) => setTimeout(r, 5)); };
  return { b, entra, correr, avanzar: (ms) => { T += ms; }, log, timers, guild };
}
const posts = () => pedidos.filter((p) => /\/channels\/\d+\/messages$/.test(p.url));
const en = (canal) => posts().filter((p) => p.url.includes('/channels/' + canal + '/'));

// una persona, de día
let w = mundo(2941, 15);
w.entra(NUEVO);
await new Promise((r) => setTimeout(r, 5));
ok(en(C.bienvenida).length === 1 && en(C.aviso).length === 0, 'entra una (3 PM ET): su bienvenida al momento; el aviso espera el minuto');
await w.correr();
const avi = en(C.aviso)[0];
const anot = pedidos.find((p) => p.url.endsWith('/recibidor-entro'));
ok(anot && anot.h['x-lg-ciclo'] === 'k' && JSON.stringify(anot.cuerpo) === `{"g":"${DRA}","canal":"1498326090169712812","nuevos":["${NUEVO}"]}`
  && avi && botonesDe(avi.cuerpo).some((b) => b.custom_id === 'rcb:' + NUEVO) && botonesDe(avi.cuerpo).some((b) => /\/1498326090169712812\/9\d+$/.test(b.url || '')),
'al minuto: el Worker lo anota (con la clave del ciclo) y el aviso trae «Lo recibo yo» y el link a SU bienvenida');
ok(en(C.bienvenida)[0].cuerpo.components[0].content.includes('#2942') && w.log.every((l) => !l.includes(NUEVO)), 'su #N es el del servidor al entrar, y el log no dice quién es');

// otro servidor, un bot
pedidos.length = 0;
w = mundo(2941, 15);
w.entra('700000000000000009', true); w.entra('700000000000000010', false, true);
await w.correr();
ok(posts().length === 0, 'alguien que entra a OTRO servidor, o un bot: nada');

// 50 de golpe en DRA (2941 miembros: la oleada es 59 en 3 min)
pedidos.length = 0;
w = mundo(2941, 15);
for (let i = 0; i < 50; i++) w.entra('71000000000000' + String(i).padStart(4, '0'));
await new Promise((r) => setTimeout(r, 5));
ok(en(C.bienvenida).length === B.SUELTAS_MIN, `50 de golpe: sólo ${B.SUELTAS_MIN} sueltas al momento`);
w.avanzar(60000);
await w.correr();
const bs = en(C.bienvenida);
ok(bs.length === B.SUELTAS_MIN + 1 && textos(bs[bs.length - 1].cuerpo).includes('y 27 más') && bs[bs.length - 1].cuerpo.allowed_mentions.users.length === 20,
  'y al minuto UNA con las otras 47 (20 que suenan y «y 27 más»): 4 mensajes en vez de 50', bs.length);
ok(en(C.aviso).length === 1 && textos(en(C.aviso)[0].cuerpo).includes('Entraron 25 personas'), 'a los Recibidores, un aviso por minuto (de a 25 por vez)');
w.avanzar(60000); await w.correr();
ok(en(C.aviso).length === 2 && textos(en(C.aviso)[1].cuerpo).includes('Entraron 25 personas'), 'y los otros 25, en el del minuto siguiente');

// una oleada: con ~3.000 miembros son 60 en 3 minutos (el 2 %)
pedidos.length = 0;
w = mundo(2941, 15);
for (let i = 0; i < 70; i++) { w.entra('72000000000000' + String(i).padStart(4, '0')); if (i % 20 === 19) w.avanzar(50000); }
await w.correr();
ok(en(C.bienvenida).length === B.SUELTAS_MIN && en(C.aviso).length === 0 && w.log.some((l) => l.includes('oleada')) && w.b.cuenta.oleada >= 1,
  'una oleada (la regla del anti-raid: el 2 % de DRA en 3 min): se corta todo, ni la de varios ni el aviso', JSON.stringify(w.b.cuenta));
w.avanzar(5 * 60000); w.entra('720000000000009999'); await w.correr();
ok(en(C.bienvenida).length === B.SUELTAS_MIN, 'y sigue cortado durante la calma (10 min)');
w.avanzar(11 * 60000); pedidos.length = 0; w.entra('720000000000009998'); await new Promise((r) => setTimeout(r, 5));
ok(en(C.bienvenida).length === 1, 'pasada la calma, vuelve');
// un servidor chico: la oleada es 10
pedidos.length = 0;
w = mundo(300, 15);
for (let i = 0; i < 12; i++) w.entra('73000000000000' + String(i).padStart(4, '0'));
await w.correr();
ok(posts().length === B.SUELTAS_MIN, 'con 300 miembros la oleada es 10 (el mínimo del anti-raid)');

// de madrugada y con el Worker caído
pedidos.length = 0;
w = mundo(2941, 4);
w.entra(NUEVO); await w.correr();
ok(en(C.bienvenida).length === 1 && en(C.aviso).length === 0, 'a las 4 AM ET: la bienvenida sí, el aviso a los Recibidores no');
pedidos.length = 0; workerOk = false;
w = mundo(2941, 20);
w.entra(NUEVO); await w.correr();
ok(en(C.aviso).length === 1 && !botonesDe(en(C.aviso)[0].cuerpo).some((b) => /^rcb:/.test(b.custom_id || '')),
  'con el Worker sin desplegar (o caído): el aviso sale igual, sin «Lo recibo yo»');
{
  const wb = new B.Bienvenida({ client: { guilds: { cache: new Map() } }, anotar: () => {} });
  globalThis.fetch = async () => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
  ok(!(await wb.revisarBanner()) && wb.banner === '', 'si el cartel todavía no está en Pages (200 con el HTML): sin imagen, no una rota');
  const wb2 = new B.Bienvenida({ client: { guilds: { cache: new Map() } }, anotar: () => {} });
  globalThis.fetch = async () => new Response('', { status: 200, headers: { 'content-type': 'image/png' } });
  ok((await wb2.revisarBanner()) && wb2.banner === B.BANNER, 'y si está, con el cartel');
}
ok(B.horaET(Date.UTC(2026, 6, 1, 14)) === 10 && B.horaET(Date.UTC(2026, 11, 1, 15)) === 10, 'la hora del este con y sin horario de verano');

console.log(mal ? `\n  🔴 ${mal} fallo(s)\n` : '\n  ✅ la bienvenida, todo bien\n');
process.exit(mal ? 1 : 0);
