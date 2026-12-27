// 🐉 La prueba de /drops, /billetera, /inventario y /equipar en el estilo del dragón (bot/comandos_dragon_tuyo.js, 27/12/2026): que
// no se pierda ningún botón de antes, los estados sin vincular y vacíos, y los topes de Discord.   node bot/comandos_dragon_tuyo_prueba.mjs
import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as V from './vista.js';
import * as TU from './comandos_dragon_tuyo.js';
import { RANURAS, ranuraDe } from './tienda.js';
import { IMG, EMO } from './dragon_piezas.js';
V.MARCA.si = false;
if (!globalThis.crypto) globalThis.crypto = webcrypto;

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 500) : '')); }
};
// ── las piezas ──
const imgs = ['drops', 'billetera', 'inventario'].flatMap((k) => ['p_' + k, 't_' + k, 'c_' + k]).concat('t_drops_vacio', 't_drops_espera', 't_inventario_vacio');
const emos = [...new Set(Object.values(TU.LUGARES).map((x) => x[0]).concat('huevo_m', 'estrella_b', 'casa_a', 'copa_d', 'moneda_a', 'mira_m', 'huevo_p', 'org'))];
const faltan = imgs.filter((k) => !IMG[k]).concat(emos.filter((k) => !EMO[k]).map((k) => 'k_' + k));
ok(!faltan.length, 'cada imagen y cada ícono está subido', faltan);
// para medir como va a salir, también antes de subirlas
for (const k of imgs) IMG[k] = IMG[k] || 'https://example.com/' + k + '.webp';
for (const k of emos) EMO[k] = EMO[k] || '1500000000000000000';

const YO = '700000000000000001';
const TX = V.textoV2, bots = (m) => V.piezas(m, 2), ids = (m) => V.piezas(m, [2, 3]).map((b) => b.custom_id).filter(Boolean);
const links = (m) => bots(m).filter((b) => b.style === 5).map((b) => b.url);
const TODOS = [];
/** entra en Discord, sólo lo ve quien lo pidió, no menciona a nadie y habla de tú */
const sano = (m) => {
  TODOS.push(m);
  const p = V.medir(m, { filasAdentro: true }).problemas;
  if ((m.flags & (V.V2 | V.EFIMERO)) !== (V.V2 | V.EFIMERO)) p.push('no es efímero');
  if (JSON.stringify(m.allowed_mentions) !== '{"parse":[]}') p.push('menciona');
  if (/undefined|null|\bNaN\b|\[object/.test(TX(m)) || /\b(vos|tenés|jug(ar|ando|aste)|cartas?|acá)\b/i.test(TX(m))) p.push('texto: ' + TX(m));
  for (const t of V.piezas(m, 9)) {
    const h = /^## (?:<:\w+:\d+> )?(.*)$/m.exec(t.components[0].content);
    if (h && [...h[1]].length > 15) p.push('título largo: ' + h[1]);
  }
  return p;
};
const verVinc = (m) => links(m).filter((u) => u === V.URL_VINCULAR).length;

// ── /drops ──
const D = (t, k, merito) => Array.from({ length: k }, () => ({ t, origen: merito ? 'merito:x' : 'dia:x' }));
let m = TU.dropsMsg({ cerrados: [...D('drop', 2), ...D('star', 1), ...D('nido', 1), ...D('cofre', 3)], miembro: true, did: YO });
ok(!sano(m).length && /Tienes \*\*7\*\* para abrir/.test(TX(m)) && ids(m).join() === `dd:drop:x:${YO},dd:star:x:${YO}` && links(m).filter((u) => /drops=1$/.test(u)).length === 3,
  '/drops: el Drop y el Star se abren aquí; el Nido, los cofres y «Abrir en la página», con link', [sano(m), ids(m), links(m)]);
ok(bots(m).map((b) => b.label).join() === 'Abrir uno,Abrir,Abrir,Abrir,Abrir en la página', 'con dos dice «Abrir uno»; con uno, «Abrir»');
m = TU.dropsMsg({ cerrados: [], miembro: true, did: YO });
ok(!sano(m).length && /No tienes drops/.test(TX(m)) && !ids(m).length && links(m).length === 1, '/drops sin drops: lo dice, cuenta cómo se ganan y no hay nada que abrir', sano(m));
m = TU.dropsMsg({ cerrados: D('drop', 2, true), miembro: false, did: YO });
ok(!sano(m).length && !ids(m).length && links(m).join() === V.URL_VINCULAR && /2 drops\*\* esperándote/.test(TX(m)) && /Los ganaste compitiendo: se abren/.test(TX(m)),
  '/drops sin ser de DRA y todos ganados compitiendo: ningún «Abrir», sólo vincularse', [sano(m), links(m), TX(m)]);
m = TU.dropsMsg({ cerrados: [...D('drop', 1, true), ...D('drop', 1), ...D('star', 1, true)], miembro: false, did: YO });
ok(!sano(m).length && ids(m).join() === 'dd:drop:x:' + YO && /Tienes \*\*1\*\* para abrir/.test(TX(m)) && /2 los ganaste/.test(TX(m)) && verVinc(m) === 1,
  '/drops mezclado: abre el que puede, el Star trabado sale sin botón, y dice cuántos esperan', [ids(m), TX(m)]);
m = TU.dropsMsg({ cerrados: D('drop', 1, true), miembro: true, did: YO });
ok(ids(m).length === 1 && !verVinc(m) && !/🔒/.test(TX(m)), 'siendo de DRA, lo ganado compitiendo se abre como cualquiera');

// ── /billetera ──
m = TU.billeteraMsg({ saldo: 6250, cobrado: 1500, enJuego: 300, cabezas: 2, drops: 4, nombre: 'Ra*pe`ro', did: YO });
ok(!sano(m).length && /# 6\.250 Puntos/.test(TX(m)) && /1\.500/.test(TX(m)) && /\*\*300\*\* en 2 cabezas/.test(TX(m)) && /Tienes \*\*4\*\* sin abrir/.test(TX(m)) && /\*\*Rapero\*\*/.test(TX(m))
  && ids(m).join() === `mw:yo,dd:mis:x:${YO}` && /\/tienda$/.test(links(m)[0]), '/billetera: el saldo, lo cazado, lo que está en juego, los drops y sus tres botones', [sano(m), TX(m)]);
m = TU.billeteraMsg({ saldo: 0, cobrado: undefined, enJuego: 0, cabezas: 0, drops: null, nombre: '', did: YO });
ok(!sano(m).length && /# 0 Puntos/.test(TX(m)) && !/En juego/.test(TX(m)) && /Ábrelos aquí/.test(TX(m)), '/billetera en cero y sin poder leer los drops: no inventa un número', TX(m));

// ── /inventario ──
const P = {}, inv = [];
for (const r of RANURAS) for (let k = 0; k < 2; k++) {
  const fx = { carta: 'temporada', 'carta-comp': 'competitivo', 'carta-sv': 'servidor', 'carta-pais': 'pais' }[r];
  P[r + k] = Object.assign({ n: 'Pieza ' + r + ' ' + k, c: fx ? 'carta' : r }, fx ? { carta: fx } : {});
  inv.push({ p: r + k });
}
const datos = (i, o) => Object.assign(TU.porLugar(i, P, ranuraDe), { puesto: { aro: 'aro1' }, saldo: 6250, vinculado: true, titulos: [], did: YO }, o || {});
ok(Object.keys(TU.LUGARES).sort().join() === [...RANURAS].sort().join() && Object.values(TU.LUGARES).every((x) => x[1].length <= 15), 'cada lugar de la Tienda tiene su fila, con un título que entra');
{
  const reg = readFileSync(new URL('./registrar.mjs', import.meta.url), 'utf8'), h = reg.slice(reg.indexOf("name: 'equipar'"), reg.indexOf("name: 'vincular'"));
  const vs = [...h.matchAll(/value: '([\w-]+)'/g)].map((x) => x[1]);
  ok(vs.length === RANURAS.length && vs.every((v) => TU.LUGARES[v]), 'cada opción de /equipar tiene su lugar', vs);
}
m = TU.inventarioMsg(datos(inv, { titulos: ['Uno', 'Dos', 'Tres', 'Cu<@1>atro'] }));
ok(!sano(m).length && ids(m).length === TU.FILAS && new Set(ids(m)).size === TU.FILAS && /Y también: .*Fondo: ranking \(2\).*\/equipar/.test(TX(m)) && /TAG · 4/.test(TX(m)) && /y 1 más/.test(TX(m)),
  '/inventario con los 14 lugares y con TAG: nueve filas, el resto en un renglón, y entra en Discord', [sano(m), V.medir(m, { filasAdentro: true })]);
ok(/Puesto: \*\*Pieza aro 1\*\*/.test(TX(m)) && bots(m)[0].label === 'Cambiar' && bots(m)[0].custom_id === 'eq:aro:ver:' + YO && bots(m)[1].label === 'Poner', 'lo puesto dice «Cambiar»; lo que no, «Poner»');
m = TU.inventarioMsg(datos([]));
ok(!sano(m).length && !ids(m).length && /Todavía no tienes nada/.test(TX(m)) && links(m).some((u) => /\/tienda$/.test(u)), '/inventario vacío: el saldo y la Tienda', sano(m));
m = TU.inventarioMsg(datos([], { vinculado: false, titulos: ['Uno'] }));
ok(!sano(m).length && verVinc(m) === 1 && !links(m).some((u) => /\/tienda$/.test(u)) && links(m).some((u) => /\/inventario$/.test(u)), '/inventario sin vincular: vincularse en vez de la Tienda, y sus TAG igual', [sano(m), links(m)]);
P.raro = { n: 'Cosa', c: 'nuevo' };
m = TU.inventarioMsg(datos([{ p: 'raro' }, { p: 'no-existe' }, { p: 'aro0' }, { p: 'aro0' }]));
ok(!sano(m).length && ids(m).length === 1 && /nuevo \(1\)/.test(TX(m)) && /2 piezas/.test(TX(m)), 'un lugar que no conoce va escrito y sin botón; una pieza que ya no está o repetida no cuenta', TX(m));

// ── /equipar ──
m = TU.equiparMsg(datos(inv), 'aro', '✅ **Listo, te lo pusiste.**');
let menu = V.piezas(m, 3)[0];
ok(!sano(m).length && menu.custom_id === 'eq:aro:x:' + YO && menu.options.map((o) => o.value).join() === 'aro0,aro1,-' && menu.options[1].default && !menu.options[0].default && /te lo pusiste/.test(TX(m)),
  '/equipar: su menú con lo puesto marcado, «Quitar» y lo que acaba de pasar', [sano(m), menu]);
ok(!ids(m).includes('eq:aro:ver:' + YO) && ids(m).includes('eq:deco:ver:' + YO), 'abajo, los otros lugares: el elegido no se repite');
for (const r of RANURAS) { const x = sano(TU.equiparMsg(datos(inv), r)); if (x.length) ok(false, '/equipar en ' + r, x); }
const muchas = Array.from({ length: 40 }, (_, k) => { P['m' + k] = { n: 'N'.repeat(140) + k, c: 'aro' }; return { p: 'm' + k }; });
m = TU.equiparMsg(datos(muchas, { puesto: { aro: 'm39' } }), 'aro');
menu = V.piezas(m, 3)[0];
ok(!sano(m).length && menu.options.length === 25 && menu.options[0].value === 'm39' && menu.options[0].default && menu.options[24].value === '-' && menu.options.every((o) => o.label.length <= 100) && /Aquí entran 24/.test(TX(m)),
  'con 40 piezas: 25 opciones justas, la puesta adentro aunque sea la última, y dice dónde está el resto', sano(m));
m = TU.equiparMsg(datos(muchas.slice(0, 25), { puesto: {} }), 'aro');
ok(V.piezas(m, 3)[0].options.length === 24, 'sin nada puesto no ofrece «Quitar»');
m = TU.equiparMsg(datos([{ p: 'deco0' }]), 'fp');
ok(!sano(m).length && !V.piezas(m, 3).length && /Todavía no tienes nada/.test(TX(m)) && links(m).some((u) => /\/tienda$/.test(u)) && ids(m).join() === 'eq:deco:ver:' + YO, '/equipar un lugar vacío: lo dice, sin un menú vacío (Discord lo rechaza)', sano(m));
m = TU.equiparMsg(datos([], { vinculado: false }), 'fp');
ok(!sano(m).length && verVinc(m) === 1 && links(m).length === 1, '/equipar vacío y sin vincular: sólo vincularse', [sano(m), links(m)]);

// ── los botones, por el Worker de verdad ──
const { default: worker } = await import('./worker.js');
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const par = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const pub = hex(await crypto.subtle.exportKey('raw', par.publicKey));
const KV = { precios: { inicial: 5000, desde: '2026-09-22' } };
const S = { ok: true, abierta: true, cat: { piezas: P }, yo: { inv: inv.slice(0, 6), puesto: { aro: 'aro1' }, saldo: 6250 } };
let abiertos = 0;
const OBJ = { drops: () => ({ ok: true, miembro: true, cerrados: [{ id: 77, origen: 'dia:x', min: 0, tipo: 'drop' }, { id: 78, origen: 'star:x', min: 2, tipo: 'star' }] }),
  'drop-abrir': (d) => { abiertos += 1; return { ok: true, id: d.id, rareza: 3, puntos: 100, nombre: 'Disco de Oro' }; },
  billetera: () => ({ ok: true, saldo: 6250, cobrado: 1500, mios: [] }), tienda: () => S, 'tienda-accion': () => ({ ok: true }), 'tags-mios': () => ({ titulos: ['Uno'] }) };
const env = { DISCORD_PUBLIC_KEY: pub, KV: { get: async (k, o) => { const v = KV[k]; return v === undefined ? null : (o === 'json' || (o && o.type === 'json')) ? v : JSON.stringify(v); }, put: async () => {} },
  AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, o) => { const f = OBJ[new URL(String(u)).pathname.slice(1)]; return new Response(JSON.stringify(f ? f(JSON.parse((o && o.body) || '{}')) : {})); } }) } };
const red = [];
globalThis.fetch = async (u, o = {}) => { red.push({ u: String(u), cuerpo: o.body ? JSON.parse(o.body) : null }); return new Response('{}'); };
let quien = 700000000000000100n;
/** lo que se ve al final: la respuesta, o la edición de «un momento» */
async function pedir(arma) {
  const yo = String(++quien), espera = [];
  red.length = 0;
  const cuerpo = JSON.stringify(Object.assign({ id: '900000000000000001', application_id: '1', token: 'tk', guild_id: '841017460341604382',
    member: { user: { id: yo }, roles: [], permissions: '0' } }, arma(yo)));
  const t = '1700000000', f = hex(await crypto.subtle.sign('Ed25519', par.privateKey, new TextEncoder().encode(t + cuerpo)));
  const res = await worker.fetch(new Request('https://x/', { method: 'POST', body: cuerpo, headers: { 'x-signature-ed25519': f, 'x-signature-timestamp': t } }), env,
    { waitUntil: (p) => espera.push(p), passThroughOnException() {} });
  const j = await res.json();
  await Promise.all(espera);
  const ed = [...red].reverse().find((x) => /@original/.test(x.u));
  return { yo, tipo: j.type, m: ed ? ed.cuerpo : j.data || {} };
}
const clic = (cid, valores) => (yo) => ({ type: 3, message: { id: '5', flags: V.V2 | V.EFIMERO },
  data: Object.assign({ custom_id: cid.replace(YO, yo), component_type: valores ? 3 : 2 }, valores ? { values: valores } : {}) });
for (const tipo of ['drop', 'star']) {
  let r = await pedir(clic('dd:' + tipo + ':x:' + YO));
  const b = bots(r.m)[0] || {};
  ok(r.tipo === 6 && b.label === 'Tap' && new RegExp('^dt:' + tipo[0] + ':7[78]:1\\.').test(b.custom_id), 'el botón «Abrir» del ' + tipo + ' lo abre en ese mismo mensaje, con su primer toque', r);
  let cid = b.custom_id;
  for (let k = 1; k <= 4; k++) { r = await pedir(clic(cid)); cid = (bots(r.m)[0] || {}).custom_id || ''; }
  ok(r.tipo === 7 && bots(r.m)[0].label === 'Abrir' && /:5\./.test(cid), 'cuatro toques, y queda «Abrir»', r.m);
  r = await pedir(clic(cid));
  ok(r.tipo === 6 && /abierto: Disco de Oro/.test(TX(r.m)) && ids(r.m).some((x) => x === 'dd:' + tipo + ':x:' + r.yo) && ids(r.m).some((x) => /^dm:/.test(x)), 'y «Abrir» muestra el premio, con «Abrir otro» y «Mostrarlo en el canal»', r.m);
}
ok(abiertos === 4, 'el objeto abrió cada uno al empezar y lo repitió al final', abiertos);
for (const c of ['dd:mis:x:' + YO, 'eq:aro:ver:' + YO, 'mw:yo']) { const r = await pedir(clic(c)); ok(TX(r.m) && !/ya no anda|otra persona|No pude/.test(TX(r.m)), 'el botón ' + c.split(':').slice(0, 2).join(':') + ' contesta', r); }
{
  const r = await pedir(clic('eq:aro:x:' + YO, ['aro0']));
  ok(r.tipo === 6 && /te lo pusiste/.test(TX(r.m)) && V.piezas(r.m, 3).length === 1, 'elegir en el menú de /equipar lo pone y deja el menú a mano', r.m);
}
// los cuatro comandos: con el dibujo nuevo cuando worker.js ya usa estas funciones
for (const [n, txt] of [['drops', /para abrir/], ['billetera', /6\.250/], ['inventario', /Aro/], ['equipar', /Aro/]]) {
  const r = await pedir(() => ({ type: 2, data: Object.assign({ name: n }, n === 'equipar' ? { options: [{ name: 'que', type: 3, value: 'aro' }] } : {}) }));
  const nuevo = V.piezas(r.m, 12).some((g) => /p_(drops|billetera|inventario)/.test(g.items[0].media.url));
  ok(r.tipo === 4 && txt.test(TX(r.m)) && nuevo, '/' + n + ' por el Worker sale con su dibujo', TX(r.m).slice(0, 200));
}
if (process.argv[2] === '--json') (await import('node:fs')).writeFileSync(process.argv[3], JSON.stringify([...new Set(TODOS)]));
console.log(`\n${bien} bien, ${fallas} mal`);
process.exit(fallas ? 1 : 0);
