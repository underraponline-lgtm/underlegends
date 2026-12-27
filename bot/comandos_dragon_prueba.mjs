// 🐉 La prueba de /help y /hoy en el estilo del dragón (bot/comandos_dragon.js, 27/12/2026): qué eventos salen, en qué orden, sin
// repetir ni inventar; los topes de Discord; y los botones de /help por el Worker de verdad.   node bot/comandos_dragon_prueba.mjs
import { webcrypto } from 'node:crypto';
import * as V from './vista.js';
import * as CD from './comandos_dragon.js';
import { IMG, EMO } from './dragon_piezas.js';
V.MARCA.si = false;
if (!globalThis.crypto) globalThis.crypto = webcrypto;

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 500) : '')); }
};
const entra = (m) => V.medir(m, { filasAdentro: true }).problemas;
const H = 3600000, T0 = Date.UTC(2026, 11, 27, 20, 0);
const url = (n) => 'https://discord.com/channels/100000000000000001/100000000000000002/' + (200000000000000000n + BigInt(n));
const id = (n) => String(200000000000000000n + BigInt(n));
const cal = (n, h, o) => Object.assign({ t: new Date(T0 + h * H).toISOString(), n: 'EVENTO ' + n, sv: 'FFA', link: url(n), ll: 0, jugado: 0 }, o || {});
const an = (n, h, o) => Object.assign({ id: id(n), sv: 'DDF', n: 'ANUNCIO ' + n, ini: T0 + h * H, url: url(n), cx: 0, mod: '' }, o || {});
const SIG = { FFA: 'FFA', DDF: 'DDF', SR: 'SNK' };
const botones = (m) => V.piezas(m, 2);

// ── qué eventos salen ──
let r = CD.eventos([cal(1, 5), cal(2, 1), cal(3, -1), cal(4, -2), cal(5, 30)], null, T0);
ok(r.hoy && r.lista.map((e) => e.n).join() === 'EVENTO 3,EVENTO 2,EVENTO 1', 'las próximas 24 h y lo que arrancó hace menos de 90 min, por hora', r);
r = CD.eventos([cal(1, 2, { jugado: 1 }), cal(2, -0.5, { ll: 847 }), cal(3, 3)], { cancelados: [{ id: id(3) }], anuncios: [an(1, 2)] }, T0);
ok(!r.lista.length, 'ni lo jugado, ni lo que ya tiene llave, ni lo cancelado, aunque el vigía todavía lo tenga', r);
r = CD.eventos([cal(1, 2)], { anuncios: [an(1, 3, { n: 'CORREGIDO' }), an(2, 1), an(3, 4, { ini: null }), an(4, 4, { cx: 1 })] }, T0);
ok(r.lista.map((e) => e.n).join() === 'ANUNCIO 2,CORREGIDO', 'el del vigía gana sobre el del ciclo; sin hora o cancelado, no sale', r);
r = CD.eventos([cal(1, 2, { n: 'RAP LIBRE' }), cal(2, 2.5, { n: 'Rap libre' }), cal(3, 9, { n: 'RAP LIBRE' })], null, T0);
ok(r.lista.length === 2 && r.lista[0].url === url(2), 'el mismo anunciado dos veces es uno, el último; el de 7 h después es otro', r);
r = CD.eventos([cal(1, 50), cal(2, 400)], null, T0);
ok(!r.hoy && r.lista.length === 1, 'sin nada hoy, lo de los próximos 7 días y no más allá', r);
r = CD.eventos([cal(1, 2, { link: 'https://malo.example/x/200000000000000001' }), cal(2, 2, { t: 'mañana' })], null, T0);
ok(!r.lista.length, 'un link que no es de Discord o una hora que no se entiende, afuera', r);
ok(!CD.eventos(null, null, T0).lista.length && !CD.eventos({}, {}, T0).lista.length, 'sin datos, lista vacía y no un error');
ok(CD.nombreEv('PARTICIPANTES/CUPOS : INFINITOS', 'DRA') === 'Evento de DRA' && CD.nombreEv('NOMBRE COMPETENCIA', 'DRA') === 'Evento de DRA'
  && CD.nombreEv('**HADES** <:x:123456>', 'FFA') === 'HADES' && CD.nombreEv('', 'FFA') === 'Evento de FFA' && CD.nombreEv('a'.repeat(90), 'FFA').length <= 42,
'la plantilla sin llenar no es un nombre; sin negritas ni emojis ajenos');
ok(CD.formato('1v1') === '1 contra 1' && CD.formato('2 vs 2 a sangre') === '2 contra 2' && CD.formato('Duelo') === 'Duelo' && CD.formato('raro') === '', 'el formato en palabras');

// ── el mensaje ──
const muchos = CD.eventos([], { anuncios: [1, 2, 3, 4, 5, 6].map((n) => an(n, n, { n: 'X'.repeat(80) + n, mod: '4v4' })) }, T0);
let m = CD.hoyMsg(muchos, SIG, T0);
ok(!entra(m).length && muchos.lista.length === CD.MAX && muchos.mas === 2 && /Y 2 más/.test(V.textoV2(m)), 'con seis eventos salen cuatro, dice cuántos faltan y entra en Discord', entra(m));
ok(botones(m).filter((b) => b.custom_id === 'inv:av:DDF').length === 1, '«Avísame» una sola vez por servidor: Discord rechaza dos botones con el mismo id');
m = CD.hoyMsg(CD.eventos([cal(1, 5, { sv: 'SR', mod: 'Duelo' })], { anuncios: [an(2, -0.5), an(3, 0.2)] }, T0), SIG, T0);
const eti = botones(m).map((b) => b.label);
ok(eti.includes('Entrar') && eti.includes('Anotarme') && eti.includes('Ver evento') && !eti.includes('Avísame') && /Empezó/.test(V.textoV2(m)) && /SNK/.test(V.textoV2(m)),
  'el que empezó dice Entrar; el que falta poco, Anotarme; el programado, Ver evento; y SR se lee SNK', eti);
m = CD.hoyMsg(CD.eventos([], { anuncios: [an(1, 0.3), an(2, 4)] }, T0), SIG, T0);
ok(!botones(m).some((b) => b.label === 'Avísame') && !/Avísame/.test(V.textoV2(m)), 'si el primero de un servidor ya casi empieza, el segundo no lleva «Avísame»: anotaría para el primero');
m = CD.hoyMsg(CD.eventos([], null, T0), SIG, T0);
ok(!entra(m).length && /Todavía no hay eventos/.test(V.textoV2(m)) && botones(m).every((b) => b.style === 5), 'sin eventos lo dice y ofrece prender los avisos', entra(m));
ok(JSON.stringify(m.allowed_mentions) === '{"parse":[]}', 'no menciona a nadie');
ok(['p_hoy', 't_hoy', 'c_hoy', 'p_ayuda', 't_ayuda', 'c_ayuda'].every((k) => IMG[k]) && CD.AYUDA_FILAS.every((f) => EMO[f[1]] && f[2].length <= 15) && EMO.choque_m && EMO.micro_m,
  'cada imagen y cada ícono está subido, y los títulos de las filas entran (15 letras)');

// ── por el Worker de verdad ──
const { default: worker } = await import('./worker.js');
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const par = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const pub = hex(await crypto.subtle.exportKey('raw', par.publicKey));
const KV = { 'web:calendario': { calendario: [{ t: new Date(Date.now() + 2 * H).toISOString(), n: 'LA PRUEBA', sv: 'SR', link: url(9), ll: 0, jugado: 0, mod: 'Duelo' }] } };
const env = { DISCORD_PUBLIC_KEY: pub, KV: { get: async (k, o) => { const v = KV[k]; return v === undefined ? null : (o === 'json' || (o && o.type === 'json')) ? v : JSON.stringify(v); }, put: async () => {} },
  AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u) => new Response(/\/vivo$/.test(String(u)) ? JSON.stringify({ anuncios: [Object.assign(an(8, 0), { ini: Date.now() + 3 * H })], cancelados: [] }) : '{}') }) } };
const red = [];
globalThis.fetch = async (u, o = {}) => { red.push({ u: String(u), cuerpo: o.body ? JSON.parse(o.body) : null }); return new Response('{}'); };
let quien = 700000000000000000n;
async function pedir(i) {
  const espera = [];
  const cuerpo = JSON.stringify(Object.assign({ id: '900000000000000001', application_id: '1', token: 'tk', guild_id: '841017460341604382',
    member: { user: { id: String(++quien) }, roles: [], permissions: '0' } }, i));
  const t = '1700000000';
  const f = hex(await crypto.subtle.sign('Ed25519', par.privateKey, new TextEncoder().encode(t + cuerpo)));
  const res = await worker.fetch(new Request('https://x/', { method: 'POST', body: cuerpo, headers: { 'x-signature-ed25519': f, 'x-signature-timestamp': t } }), env,
    { waitUntil: (p) => espera.push(p), passThroughOnException() {} });
  const j = await res.json();
  await Promise.all(espera);
  return j;
}
const clic = (cid) => ({ type: 3, message: { id: '5', flags: V.V2 | V.EFIMERO }, data: { custom_id: cid, component_type: 2 } });
let j = await pedir({ type: 2, data: { name: 'help' } });
ok(j.type === 4 && (j.data.flags & V.EFIMERO) && (j.data.flags & V.V2) && !entra(j.data).length, '/help: sólo lo ve quien lo pide y entra en Discord', entra(j.data || {}));
const menu = V.piezas(j.data, 3)[0];
ok(menu && menu.options.length <= 25 && ['hoy', 'crew', 'website', 'antiraid', 'borrar-mis-datos'].every((k) => menu.options.some((o) => o.value === k)), 'el menú tiene todos los comandos y no pasa de 25', menu && menu.options.length);
const ult = () => [...red].reverse().find((x) => /@original/.test(x.u));
for (const [nom, p] of [['/hoy', { type: 2, data: { name: 'hoy' } }], ['el botón «Rapear hoy»', clic('cd:hoy')]]) {
  red.length = 0;
  j = await pedir(p);
  const x = ult();
  ok(j.type === 4 && x && /LA PRUEBA/.test(JSON.stringify(x.cuerpo)) && /ANUNCIO 8/.test(JSON.stringify(x.cuerpo)) && /inv:av:DDF/.test(JSON.stringify(x.cuerpo)),
    nom + ': el del calendario y el que vio el vigía, con «Avísame»', { t: j.type, x: x && x.cuerpo });
}
for (const f of CD.AYUDA_FILAS) { j = await pedir(clic('cd:' + f[0])); ok(j && (j.type === 4 || j.type === 5) && !/no anda|No conozco/.test(JSON.stringify(j)), 'el botón «' + f[2] + '» contesta', j); }
j = await pedir(clic('cd:owner'));
ok(/ya no anda/.test(JSON.stringify(j)), 'un botón armado a mano con otro comando no lo corre', j);
j = await pedir({ type: 3, message: { id: '5', flags: V.V2 | V.EFIMERO }, data: { custom_id: 'hp:ver', component_type: 3, values: ['hoy'] } });
ok(j.type === 7 && /`\/hoy`/.test(JSON.stringify(j)), 'elegir /hoy en el menú muestra su página', j);
console.log(`\n${bien} bien, ${fallas} mal`);
process.exit(fallas ? 1 : 0);
