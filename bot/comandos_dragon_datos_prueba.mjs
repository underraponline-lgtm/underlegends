// 🐉 La prueba de los comandos con datos o imagen propia (bot/comandos_dragon_datos.js, 27/12/2026): las tres tablas de /ranking y tu
// lugar en cada caso, el mensaje de /perfil, /vitrina, /versus, /llave y /afiche, los topes de Discord, y /ranking por el Worker de
// verdad.   node bot/comandos_dragon_datos_prueba.mjs [--json salida.json]
import { webcrypto } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const V = await import('./vista.js');
const DT = await import('./comandos_dragon_datos.js');
const { IMG, EMO } = await import('./dragon_piezas.js');
V.MARCA.si = false;

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 700) : '')); }
};
// las piezas nuevas pueden no estar subidas todavía: se mide como si estuvieran, que es cuando el mensaje pesa más
const faltan = DT.PIEZAS.filter((p) => !IMG[p]);
for (const p of faltan) IMG[p] = 'https://x.test/dragon/' + p + '-0.webp';
const todos = [];
const ver = (n, m) => { todos.push([n, m]); return m; };
const TX = (m) => V.textoV2(m), B = (m) => V.piezas(m, 2), F1 = (m) => V.piezas(m, 12)[0].items[0].media.url;
const sano = (m) => V.medir(m, { filasAdentro: true }).problemas;

// ── un lobby de mentira, con la forma del de verdad ──
const LARGO = 'NOMBRE LARGUÍSIMO DE VERDAD MUY LARGO';
const fila = (n, k) => ({ n, k: 'k' + k, o: k, pos: k, cc: 'ar', pts: 900000 - k * 1000, ev: 30, ovr: 95 - k, sc: 90 - k * 1.5, rg: 'A' });
const G = Array.from({ length: 14 }, (_, i) => fila(i === 1 ? LARGO : 'Rapero ' + (i + 1), i + 1));
G[2].fc = 1; G[2].pos = null;                                  // fuera de concurso: el número lo salta
for (let i = 3; i < 14; i++) G[i].pos = i;
G[4].evc = 9;                                                  // 30 eventos, pero 9 competitivos: no entra en el Competitivo
G[5].sc = 0; G[5].rg = '';                                     // sin Score
G[6].cc = '';
const DIV = { sem: 1, fin: 'x', n: ['Mítico', 'Diamante', 'Rubí'], m: 'elo', t: [1150, 1100], pv: 5, d: [
  [[['Rapero 4', 1300, 40, 0], ['Rapero 1', 1200, 40, 0]]], [[[LARGO, 1250, 40, 0], ['Rapero 7', 1190, 3, 0]]], [[['Afuera', 1000, 9, 2]]]] };
const LOBBY = JSON.stringify({ temporada: 'T1', tabla: G, caras_v: 1, llaves: [], div: DIV, mis: {}, r2: 'x' });
const T = DT.tablas(LOBBY);

console.log('\n📊 /ranking: las tablas\n');
ok(T && T.t.length === 14 && T.t[0].v === 94 && T.t[2].pos === 0 && T.t[3].pos === 3, 'Temporada: el orden y el puesto que ya trae la página; quien está fuera de concurso, sin número', T && T.t.slice(0, 4));
ok(T.c.length === 12 && !T.c.some((f) => ['k5', 'k6'].includes(f.k)), 'Competitivo: con 9 eventos competitivos no entra aunque tenga 30 en total, y sin Score tampoco', T.c.map((f) => f.k));
ok(T.c.every((f, i) => !i || T.c[i - 1].v >= f.v) && T.c.filter((f) => f.pos).map((f) => f.pos).join() === '1,2,3,4,5,6,7,8,9,10,11', '… ordenado por Score, y el número salta a quien está fuera de concurso');
ok(T.e.map((f) => f.n + f.pos).join('|') === `Rapero 41|${LARGO}2|Rapero 13|Rapero 70|Afuera4`, 'ELO: por ELO entre todas las divisiones; con menos de 5 batallas es provisional y no lleva puesto', T.e);
const otro = DT.tablas(JSON.stringify({ div: DIV, tabla: G }));
ok(JSON.stringify(otro) === JSON.stringify(T), 'si el lobby cambia el orden de sus campos, se lee entero y da lo mismo');
ok(DT.tablas('') === null && DT.tablas('{"x":1}') === null && DT.tablas(null) === null && DT.tablas('no es json') === null, 'sin lobby, o roto: nada, sin caerse');
const vacio = DT.tablas(JSON.stringify({ tabla: [], caras_v: 1, div: { sem: 1, m: 'elo', d: [] }, mis: {} }));
ok(vacio && !vacio.t.length && !vacio.c.length && !vacio.e.length, 'temporada recién arrancada: tres tablas vacías');
ok(DT.num(1159734) === '1.159.734' && DT.num(81.8) === '81,8' && DT.num(72) === '72' && DT.num(999) === '999' && DT.bandera('ar') === '🇦🇷' && DT.bandera('') === '', 'los números y las banderas');
const req = readFileSync(new URL('../comun/requisitos.py', import.meta.url), 'utf8');
ok(new RegExp("'competitivo':[^]{0,200}?\\b" + DT.MIN_COMP + '\\b').test(req.slice(req.indexOf('\nREQUISITOS'))), 'los 10 eventos son los de comun/requisitos.py');

console.log('\n📊 /ranking: el mensaje y tu lugar\n');
const DID = '100000000000000009', yo = (k, n, vs) => ({ k, g: { n, vs } });
const rk = (cual, y, t = T) => DT.rankingMsg({ T: t, cual, yo: y, did: DID });
let m;
for (const c of ['t', 'c', 'e']) {
  m = ver('ranking_' + c, rk(c, yo('k4', 'Rapero 4', {})));
  const tabs = B(m).filter((b) => /^rk:/.test(b.custom_id || ''));
  ok(tabs.map((b) => b.custom_id).join() === ['t', 'c', 'e'].map((x) => 'rk:' + x + ':x:' + DID).join() && tabs.filter((b) => b.disabled).map((b) => b.custom_id[3]).join() === c
    && tabs.every((b) => b.style === (b.disabled ? 1 : 2)) && B(m).some((b) => b.url === DT.urlTabla(c)), DT.TABLAS[c].et + ': las tres tablas, la que miras apagada, y el link a la suya');
}
ok(/🥇 Rapero 4\b/.test(TX(m)) && /Vas 1\.º/.test(TX(m)) && TX(m).includes('<@' + DID + '>') && !m.allowed_mentions.parse.length && !(m.flags & V.EFIMERO), 'público, con tu lugar y tu mención, que no suena', TX(m));
m = rk('t', yo('k14', 'Rapero 14', {}));
ok(/Vas 13\.º/.test(TX(m)) && !TX(m).includes('Rapero 14') && (TX(m).match(/🥇|🥈|🥉/g) || []).length === 3 && /\*\*10\.\*\*/.test(TX(m)) && !/\*\*11\.\*\*/.test(TX(m)), 'fuera de los 10, tu lugar igual sale abajo', TX(m));
ok(!TX(m).includes('Rapero 3 '), 'quien está fuera de concurso no ocupa un lugar de los 10');
const L = (cual, y, t = T) => DT.tuLugar(t, cual, y).txt;
ok(/fuera de concurso/.test(L('t', yo('k3', 'Rapero 3', {}))) && /fuera de concurso/.test(L('c', yo('k3', 'Rapero 3', {}))), 'si eres tú el que está fuera de concurso, te dice cómo tener puesto');
ok(/Te falta \*\*1 evento\*\*/.test(L('c', yo('k5', 'Rapero 5', {}))), 'Competitivo: cuántos te faltan', L('c', yo('k5', 'Rapero 5', {})));
ok(/\*\*14 primeros\*\*/.test(L('t', yo('kx', 'Nuevo', { t: { pts: 1500 } }))) && /1\.500 puntos/.test(L('t', yo('kx', 'Nuevo', { t: { pts: 1500 } }))), 'fuera de la tabla: tus puntos, sin inventar un puesto');
ok(/primer evento/.test(L('t', yo('kx', 'Nuevo', {}))) && /pide \*\*10 eventos\*\*/.test(L('c', yo('kx', 'Nuevo', {}))) && /primera batalla/.test(L('e', yo('kx', 'Nuevo', {}))), 'sin haber competido, lo dice en las tres');
ok(/Vas 131\.º/.test(L('c', yo('kx', 'Nuevo', { c: { sc: 12.3, n: 131 } }))) && /12,3/.test(L('c', yo('kx', 'Nuevo', { c: { sc: 12.3, n: 131 } }))), 'Competitivo fuera de la tabla: el puesto oficial de tu ficha');
ok(/provisional: con \*\*2 batallas\*\*/.test(L('e', yo('k7', 'Rapero 7', {}))), 'ELO provisional: cuántas batallas le faltan', L('e', yo('k7', 'Rapero 7', {})));
ok(/Vas 1\.º/.test(L('e', yo('k4', 'RAPERO 4', {}))), 'ELO: tu fila se encuentra aunque el nombre venga con otras mayúsculas');
ok(['t', 'c', 'e'].every((c) => /\/verificar/.test(L(c, null))), 'sin estar en la Liga: cómo entrar');
m = ver('ranking_nadie', rk('t', null));
ok(!TX(m).includes(DID), '… sin mencionar a nadie');
m = ver('ranking_vacio', rk('c', yo('k1', 'Rapero 1', {}), vacio));
ok(/Todavía no hay nadie/.test(TX(m)), 'una tabla vacía lo dice');
ok(DT.rankingMsg({ T, cual: 'nada', yo: null, did: '' }).components.length === 1 && (DT.rankingNoMsg().flags & V.EFIMERO), 'una tabla que no existe abre la Temporada; sin datos, un aviso que sólo ve quien lo pidió');

console.log('\n🖼️ /perfil y /vitrina\n');
const base = { k: 'rapero', n: 'Rapero 1', dueno: DID, cartas: true, url: 'https://x.test/perfil/rapero.webp?v=1' };
const pi = (x) => B(x).filter((b) => /^pi:/.test(b.custom_id || ''));
for (const tipo of ['perfil', 'vitrina']) {
  m = ver(tipo, DT.imagenMsg(Object.assign({ tipo }, base)));
  ok(F1(m) === base.url && m.components.length === 1 && !(m.flags & V.EFIMERO), tipo + ': la imagen va primero, y es público');
  ok(pi(m).map((b) => b.custom_id).join() === `pi:c:rapero:${DID},pi:${tipo === 'perfil' ? 'v' : 'p'}:rapero:${DID}` && B(m).some((b) => b.url === V.urlPerfilWeb('rapero')), '… con sus tarjetas, la otra imagen y la página, con los mismos ids');
  ok(DT.vistaDeImg(m) === tipo, '… y el mensaje dice cuál se está mirando');
}
m = ver('armando', DT.imagenMsg(Object.assign({}, base, { tipo: 'vitrina', url: '' })));
ok(/Armando la vitrina de \*\*Rapero 1\*\*/.test(TX(m)) && pi(m).length === 2 && DT.vistaDeImg(m) === 'vitrina', 'sin imagen: «Armando…», con los mismos botones');
m = ver('freno', DT.imagenMsg(Object.assign({}, base, { tipo: 'perfil', url: '', texto: 'El perfil ya se armó muchas veces hoy: prueba mañana.' })));
ok(/prueba mañana/.test(TX(m)) && !/Armando/.test(TX(m)) && !JSON.stringify(m).includes('t_armando'), 'con un motivo dice el motivo, y no promete que ya casi está');
m = DT.imagenMsg(Object.assign({}, base, { tipo: 'perfil', cartas: false, apagado: true }));
ok(pi(m).length === 1 && pi(m).every((b) => b.disabled) && DT.vistaDeImg(m) === 'perfil', 'sin tarjetas no hay botón de tarjetas; vencido, todo apagado');
const viejo = (cual) => ({ components: [V.filaImg('rapero', DID, cual, { cartas: true })] });
ok(['perfil', 'vitrina', 'cartas'].every((c) => DT.vistaDeImg(viejo(c)) === c) && DT.vistaDeImg({ components: [] }) === '' && DT.vistaDeImg(null) === '', 'los mensajes de antes del cambio se siguen entendiendo');

console.log('\n⚔️ /versus, 🧰 /llave y /afiche\n');
const tabs = ['temporada', 'competitivo', 'servidor'].map((c) => V.boton(c, `v:${'a'.repeat(28)}:${c}:${DID}:${'b'.repeat(28)}`, c === 'competitivo' ? 2 : 1, { disabled: c === 'competitivo' }));
const tv = { na: 'Rapero 1', nb: 'Rapero 2', et: 'Competitiva', lineas: ['                Rapero 1   Rapero 2', 'Score            ▸  81.8      59.8'], veredicto: '', ganador: 'a', marcador: '-# Rapero 1 4 · Rapero 2 1', nota: '' };
const imgs = ['a', 'b'].map((x) => ({ media: { url: 'https://x.test/' + x + '.webp' }, description: x }));
m = ver('versus', DT.versusMsg({ t: tv, imgs, color: 0xFF6B7A, tabs }));
ok(V.piezas(m, 12)[0].items.length === 2 && /Gana Rapero 1/.test(TX(m)) && TX(m).includes('Rapero 1 4 · Rapero 2 1') && m.components[0].accent_color === 0xFF6B7A, 'versus: las dos tarjetas arriba, quién gana, la tabla y el color de quien gana');
ok(B(m).map((b) => b.custom_id).join() === tabs.map((b) => b.custom_id).join() && B(m).filter((b) => b.style === 1).length === 1 && B(m).find((b) => b.style === 1).disabled, '… las categorías con sus ids, y un solo azul: la que miras');
ok(/Empatan/.test(TX(ver('versus_empate', DT.versusMsg({ t: Object.assign({}, tv, { ganador: null }), imgs, color: null, tabs })))), 'empate: lo dice');
m = ver('versus_sin', DT.versusMsg({ t: { na: 'Rapero 1', nb: 'Rapero 2', et: 'Servidor', sinNumeros: true, quien: 'Rapero 2' }, imgs, color: null, tabs: [] }));
ok(/No tengo números de \*\*Rapero 2\*\*/.test(TX(m)) && !/Gana|Empatan|```/.test(TX(m)), 'sin números: no inventa un ganador ni un empate');
for (const tipo of ['llave', 'afiche']) {
  m = ver('kit_armando_' + tipo, DT.kitArmandoMsg(tipo, 'FFA', 0x5A24B8));
  ok(TX(m).includes(tipo === 'llave' ? 'la última llave' : 'el afiche del último anuncio') && m.components[0].accent_color === 0x5A24B8 && !B(m).length, tipo + ': «ya casi está», con el color del servidor');
  m = ver('kit_' + tipo, DT.kitListoMsg(tipo, 'attachment://' + tipo + '.png', '🧰 La imagen.', 0x5A24B8));
  ok(F1(m) === 'attachment://' + tipo + '.png' && B(m).map((b) => b.custom_id || b.url).join() === (tipo === 'llave' ? V.PAGINAS + '/freestyle-rap/eventos,pl:ver' : ''), '… y con la imagen arriba' + (tipo === 'llave' ? ', la página y la plantilla' : ', sin botones inventados'));
}
ver('kit_no', DT.kitNoMsg(0x5A24B8));

console.log('\n🧱 La forma de todos\n');
const malos = todos.filter(([, x]) => sano(x).length);
ok(!malos.length, 'los ' + todos.length + ' mensajes entran en los topes de Discord, con un solo azul', malos.map(([n, x]) => [n, sano(x)]));
const tits = todos.flatMap(([, x]) => V.piezas(x, 9).map((s) => (/## (?:<:[^>]+> )?([^\n]+)/.exec(s.components[0].content) || [])[1])).filter(Boolean);
ok(tits.length && tits.every((t) => [...t].length <= 15), 'los títulos de fila, hasta 15 letras', tits.filter((t) => [...t].length > 15));
const txt = todos.map(([, x]) => TX(x) + B(x).map((b) => b.label).join(' ')).join('\n');
ok(!/\b(jug[aáoóue]\w*|carta|cartas|vos|tenés|podés|acá)\b/i.test(txt), 'en español de tú, con «competir» y «tarjeta»', (txt.match(/\b(jug[aáoóue]\w*|cartas?|vos|tenés|podés|acá)\b/i) || [])[0]);
const fuente = readFileSync(new URL('./comandos_dragon_datos.js', import.meta.url), 'utf8');
const usa = [...fuente.matchAll(/DR\.(?:ico|fila)\('(\w+)'/g)].map((x) => x[1]);
ok(usa.length && usa.every((n) => EMO[n]), 'los íconos que usa ya están en el bot', usa.filter((n) => !EMO[n]));
if (faltan.length) console.log('  ⏳ por subir con carteles_dragon.py: ' + faltan.join(', '));

// ── /ranking por el Worker de verdad ──
console.log('\n📊 /ranking, por el Worker\n');
const reg = readFileSync(new URL('./registrar.mjs', import.meta.url), 'utf8'), en = reg.indexOf("name: 'ranking'");
const val = [...reg.slice(en, reg.indexOf("name: 'website'", en)).matchAll(/value: '(\w)'/g)].map((x) => x[1]).join();
ok(en > 0 && val === Object.keys(DT.TABLAS).join(), 'registrar.mjs ofrece las mismas tres tablas', val);
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const par = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const { default: worker } = await import('./worker.js');
let lecturas = 0, escrituras = 0, lobby = null;
const P = { k4: { n: 'Rapero 4', sv: 'FFA', vs: {} } };
const env = { DISCORD_PUBLIC_KEY: hex(await crypto.subtle.exportKey('raw', par.publicKey)),
  KV: { get: async (k) => { if (k === 'web:lobby') { lecturas += 1; return lobby; } return k === 'd:' + DID ? 'k4' : k === 'meta' ? '{}' : null; }, put: async () => { escrituras += 1; }, delete: async () => {} },
  AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: async (u) => { const k = (new URL(String(u)).searchParams.get('k') || '').replace(/^p:/, '');
    return P[k] ? new Response(JSON.stringify(P[k])) : new Response('{}', { status: /persona/.test(String(u)) ? 404 : 200 }); } }) } };
globalThis.fetch = async () => new Response('{}');
let reloj = Date.UTC(2026, 11, 27, 20, 0);
Date.now = () => reloj;
async function pedir(o, yoId = DID) {
  reloj += 20000;
  const cuerpo = JSON.stringify(Object.assign({ id: '1', application_id: '1', token: 't', user: { id: yoId, username: 'x' } }, o)), ts = String(Math.floor(reloj / 1000));
  const sig = hex(await crypto.subtle.sign('Ed25519', par.privateKey, new TextEncoder().encode(ts + cuerpo))), esp = [];
  const r = await worker.fetch(new Request('https://x/', { method: 'POST', headers: { 'x-signature-ed25519': sig, 'x-signature-timestamp': ts }, body: cuerpo }), env, { waitUntil: (p) => esp.push(p) });
  const j = await r.json(); await Promise.all(esp); return j;
}
const clic = (cid) => ({ type: 3, message: { id: '5', flags: V.V2 }, data: { custom_id: cid, component_type: 2 } });
let j = await pedir({ type: 2, data: { name: 'ranking' } });
ok(j.type === 4 && (j.data.flags & V.EFIMERO) && /Ahora no puedo abrir/.test(TX(j.data)), 'sin el lobby: un aviso, no un error', j);
lobby = LOBBY; lecturas = 0;
j = await pedir({ type: 2, data: { name: 'ranking', options: [{ name: 'tabla', type: 3, value: 'c' }] } });
ok(j.type === 4 && !(j.data.flags & V.EFIMERO) && /Score/.test(TX(j.data)) && /Vas 3\.º/.test(TX(j.data)) && !sano(j.data).length, '/ranking tabla:Competitivo, público y con tu lugar', TX(j.data || {}));
j = await pedir(clic('rk:e:x:' + DID));
ok(j.type === 7 && /de ELO/.test(TX(j.data)) && /Vas 1\.º/.test(TX(j.data)), 'el botón ELO cambia el mismo mensaje', j.type);
ok(lecturas === 1 && !escrituras, 'dos pedidos seguidos leen y parsean el lobby una sola vez, y ninguno escribe en KV', [lecturas, escrituras]);
j = await pedir(clic('rk:t:x:' + DID), '100000000000000010');
ok(j.type === 4 && (j.data.flags & V.EFIMERO) && /lo pidió otra persona/.test(TX(j.data)), 'los botones de otra persona: un aviso', TX(j.data || {}));
j = await pedir({ type: 2, data: { name: 'help' } });
const ops = V.piezas(j.data, 3)[0].options.map((o) => o.value);
ok(ops.includes('ranking') && ops.length <= 25, '/help lo muestra y no pasa de 25', ops.length);

// 👥 /card con la tarjeta de su crew (27/12/2026, bot/cartas_crew.py): la quieta, la animada, y su Temporada si el sello no vale
const urlCard = async (cr, carta = 'temporada') => {
  P.k4 = { n: 'Rapero 4', sv: 'FFA', cs: ['temporada', 'servidor'], cp: carta, vs: {}, cr };
  return (JSON.stringify(await pedir({ type: 2, data: { name: 'card' } })).match(/"url":"([^"]*\.webp[^"]*)"/) || [])[1] || '';
};
const us = [await urlCard('0123456789i'), await urlCard('0123456789m'), await urlCard(undefined), await urlCard('../x'), await urlCard('0123456789', 'servidor')];
ok(/\/k4\/crew\.webp\?v=0123456789i$/.test(us[0]) && /\/k4\/crew-m\.webp\?v=0123456789m$/.test(us[1]) && /\/k4\/temporada\.webp/.test(us[2]) && /\/k4\/temporada\.webp/.test(us[3])
  && /\/k4\/servidor/.test(us[4]), '/card manda la de su crew en el lugar de la Temporada, y sólo ahí', us);

if (process.argv[2] === '--json') writeFileSync(process.argv[3], JSON.stringify(Object.fromEntries(todos)));
console.log(`\n${bien} bien, ${fallas} mal`);
process.exit(fallas ? 1 : 0);
