// 📻 La prueba de la radio (27/12/2026, bot/radio.js): qué suena sale del reloj, quitar o saltar no corta a nadie, apagada no dice dónde están los
// audios, y sólo el dueño la maneja. node bot/radio_prueba.mjs
import * as R from './radio.js';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => { if (c) { bien += 1; console.log('  ✅ ' + t); } else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 600) : '')); } };
const L = [['aaaa', 'A', 'x', 100], ['bbbb', 'B', 'y', 50], ['cccc', 'C', 'z', 30]], T = 1800000000000;
const en = (s) => R.suena(L, T, T + s * 1000);
ok(en(0).id === 'aaaa' && en(120).id === 'bbbb' && en(120).va === 20 && en(180 + 5).id === 'aaaa' && en(-10).id === 'cccc' && en(-10).va === 20, 'el reloj dice qué suena y en qué segundo, también al dar la vuelta');
ok(R.suena([], T, T) === null, 'sin pistas no suena nada');
const t = T + 120000, sinA = L.slice(1), e1 = R.seguir(L, sinA, T, t), s1 = R.suena(sinA, e1, t);
ok(s1.id === 'bbbb' && Math.abs(s1.va - 20) < 0.01, 'quitar otra pista no mueve lo que está sonando', s1);
const sinB = [L[0], L[2]], s2 = R.suena(sinB, R.seguir(L, sinB, T, t), t);
ok(s2.id === 'cccc' && s2.va < 0.01, 'quitar la que suena pasa a la siguiente', s2);

let est = null;
const kv = { radio: JSON.stringify({ v: 1, canciones: L, beats: [['dddd', 'D', 'w', 10]], rimas: [['<x>', 'mala', '', 5], ['eeee', 'E', '', 0]] }) };
const o = { leer: () => est, guardar: (k, v) => { est = JSON.parse(JSON.stringify(v)); } };
const env = { DISCORD_TOKEN: 'tok', KV: { get: async (k) => kv[k] || null }, AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => new Response(JSON.stringify(R.rutaObjeto(o, '/radio-estado', JSON.parse(op.body)))) }) } };
const hit = async (p, met, c, ses, ciclo) => { const r = await R.ruta(new Request('https://x' + p, { method: met, body: c ? JSON.stringify(c) : undefined }), env, !!ciclo, async () => ses || '', { dueno: 'DUENO', base: 'https://r2.x' }); return [r.status, await r.json()]; };
const v0 = await hit('/radio', 'GET');
ok(v0[1].on === 0 && !/radio\/t1/.test(JSON.stringify(v0)), 'de fábrica está apagada y no dice dónde están los audios', v0);
ok([await hit('/radio/mando', 'POST', { accion: 'prender' }), await hit('/radio/mando', 'POST', { accion: 'prender' }, 'OTRO'), await hit('/radio', 'POST', {}), await hit('/radio/z', 'GET')].map((x) => x[0]).join() === '401,403,405,404' && !est, 'sólo la maneja el dueño');
await hit('/radio/mando', 'POST', { accion: 'prender' }, 'DUENO');
const v1 = (await hit('/radio', 'GET'))[1];
ok(v1.on === 1 && v1.canales.map((c) => c.c + c.l.length).join() === 'canciones3,beats1' && v1.base === 'https://r2.x/radio/t1-' + createHash('sha256').update('lg-radio:t1:tok').digest('hex').slice(0, 32) + '/', 'prendida: los canales con algo, sin lo mal formado, y la misma carpeta que usó quien los subió', v1);
const m0 = (await hit('/radio/mando', 'POST', {}, '', true))[1].canales[0].ahora;
const m1 = (await hit('/radio/mando', 'POST', { accion: 'pasar', canal: 'canciones' }, 'DUENO'))[1].canales[0].ahora;
ok(m1.n === (m0.n + 1) % 3 && m1.va < 1, '«pasar»: la siguiente, desde el principio y para todos', [m0, m1]);
const id = m1.id, m2 = (await hit('/radio/mando', 'POST', { accion: 'quitar', id }, 'DUENO'))[1];
ok(m2.fuera.length === 1 && m2.fuera[0][0] === id && m2.canales[0].l.length === 2 && m2.canales[0].ahora.va < 1 && !JSON.stringify((await hit('/radio', 'GET'))[1]).includes(id), 'quitar la saca de lo público y queda en la lista de quitadas', m2);
const m3 = (await hit('/radio/mando', 'POST', { accion: 'volver', id }, 'DUENO'))[1];
ok(m3.canales[0].l.length === 3 && !m3.fuera.length && m3.canales[0].ahora.id === m2.canales[0].ahora.id, 'y volver no corta la que suena', m3);
ok((await hit('/radio/mando', 'POST', { accion: 'quitar', id: 'zzzz' }, 'DUENO'))[0] === 404 && (await hit('/radio/mando', 'POST', { accion: 'pasar', canal: 'rimas' }, 'DUENO'))[0] === 400, 'lo que no existe se dice');
const ids = m3.canales[0].l.map((x) => x[0]);
await Promise.all([hit('/radio/mando', 'POST', { accion: 'quitar', id: ids[0] }, 'DUENO'), hit('/radio/mando', 'POST', { accion: 'quitar', id: ids[1] }, 'DUENO')]);
ok(est.fuera.slice().sort().join() === ids.slice(0, 2).sort().join(), 'dos «quitar» a la vez sacan las dos', est);
// 🎚️ lo del Dashboard (28/12/2026): cambiar de canal, sumar, las dudas, la cola, cuántas seguidas y lo que hace solo
est = { on: true, ep: {}, fuera: [] };
const arr = {}; env.CARTAS = { put: async (k, b, x) => { arr[k] = x; }, head: async (k) => arr[k] || null };
const man = async (c) => hit('/radio/mando', 'POST', c, 'DUENO'), can = (r, c) => r[1].canales.find((x) => x.c === c);
const antes = can(await man({}), 'canciones').ahora, otro = ['aaaa', 'bbbb', 'cccc'].find((x) => x !== antes.id), v2 = await man({ accion: 'mover', id: otro, va: 'beats' });
ok(can(v2, 'canciones').l.length === 2 && can(v2, 'canciones').ahora.id === antes.id && can(v2, 'beats').l.some((x) => x[0] === otro && x[4] === 'canciones'), 'cambiarla de canal no corta la que suena, y se sabe en qué carpeta está', v2);
ok(can(await man({ accion: 'mover', id: otro, va: 'canciones' }), 'canciones').l.every((x) => !x[4]) && !Object.keys(est.mueve).length, 'y volver a su canal no deja rastro');
const sube = async (c, h, ses) => { const r = await R.ruta(new Request('https://x/radio/subir?canal=' + c, { method: 'POST', body: 'x'.repeat(30000), headers: h }), env, false, async () => ses || '', { dueno: 'DUENO', base: 'https://r2.x' }); return [r.status, await r.json()]; };
ok((await sube('beats', { 'content-type': 'audio/mpeg', 'content-length': '30000' }, 'OTRO'))[0] === 403 && (await sube('beats', { 'content-type': 'text/html', 'content-length': '30000' }, 'DUENO'))[0] === 400 && (await sube('beats', { 'content-type': 'audio/mpeg', 'content-length': '99000000' }, 'DUENO'))[0] === 413, 'subir: sólo el dueño, sólo audio y con tope');
const nu = (await sube('beats', { 'content-type': 'audio/x-m4a', 'content-length': '30000' }, 'DUENO'))[1].id;
ok((await man({ accion: 'sumar', id: 'zzzzz', canal: 'beats', t: 'T', q: 'Q', s: 60 }))[0] === 404, 'lo que no está arriba no suena');
const v3 = await man({ accion: 'sumar', id: nu, canal: 'beats', t: 'Nuevo <b>', q: 'Q', s: 60, duda: 1 });
ok(can(v3, 'beats').l.length === 2 && v3[1].duda.length === 1 && !JSON.stringify(can(v3, 'beats').l).includes('<'), 'sumada, y ULAYA pregunta', v3);
const v4 = await man({ accion: 'duda', id: nu, va: 'no' }), v5 = await man({ accion: 'duda', id: nu, va: '' });
ok(v4[1].fuera.length === 1 && v4[1].duda[0][3] === 'no' && !v5[1].fuera.length && can(v5, 'beats').l.length === 2, 'contestar la duda, y deshacerlo');
const v6 = await man({ accion: 'encolar', u: 'https://y.x/1', t: 'T', q: 'Q' });
ok(v6[1].cola.length === 1 && (await man({ accion: 'encolar', u: 'javascript:1', t: 'T', q: 'Q' }))[0] === 400 && !(await man({ accion: 'desencolar', id: v6[1].cola[0].i }))[1].cola.length, 'un enlace espera en la cola');
const mz = (n) => R.mezcla(['A', 'A', 'A', 'A', 'B', 'B', 'C', 'C'].map((q, i) => ['id' + i, '', q, 1]), n).map((x) => x[2]).join('');
ok((await man({ accion: 'estado' }))[1].lista === true && (await man({ accion: 'solas', k: 'lista', va: false }))[1].lista === false && (await man({ accion: 'solas', k: 'on', va: true }))[0] === 400, 'lo que hace solo se prende y se apaga', '');
ok(!/AA|BB|CC/.test(mz(1)) && /AA/.test(mz(2)) && !/AAA/.test(mz(2)) && (await man({ accion: 'seguidas', n: 2 }))[1].seguidas === 2, 'cuántas seguidas de la misma persona', [mz(1), mz(2)]);
// 🏆 la mejor batalla de cada evento, en Rimas (31/12/2026)
{
  const caja = { radio: { on: true, ep: {}, fuera: [] } }, ob = { leer: (k) => caja[k], guardar: (k, v) => { caja[k] = JSON.parse(JSON.stringify(v)); } };
  const rimas = Array.from({ length: 12 }, (_, i) => ['rima' + i, 'R' + i, 'q', 30]), kvb = JSON.stringify({ v: 1, canciones: L, beats: [], rimas });
  const envb = Object.assign({}, env, { KV: { get: async () => kvb }, AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => new Response(JSON.stringify(R.rutaObjeto(ob, '/radio-estado', JSON.parse(op.body)))) }) } });
  const va = async (p, c) => (await R.ruta(new Request('https://x' + p, c ? { method: 'POST', body: JSON.stringify(c) } : {}), envb, false, async () => 'DUENO', { dueno: 'DUENO', base: 'https://r2.x' })).json();
  const rim = (j) => j.canales.find((c) => c.c === 'rimas'), bt = (n) => ({ i: 'g' + n + '-3', t: 'Ana vs Bea', q: 'COPA ' + n, s: 200, l: String(n), a: { b: 'c', k: 'grab/secreta-' + n + '/3.m4a', s: 5000 } });
  const a0 = rim(await va('/radio')), s0 = R.suena(a0.l, a0.ep, Date.now());
  caja.grab_radio = [bt(900), bt(901), bt(902)];
  const j1 = await va('/radio'), a1 = rim(j1), s1 = R.suena(a1.l, a1.ep, Date.now()), g = a1.l.map((x, i) => (x[4] === 'g' ? i : -1)).filter((i) => i >= 0);
  ok(g.length === 3 && g[1] - g[0] === 5 && a1.l.length === 15 && a1.l[g[0]][3] === 200 + R.AIRE && a1.l[g[0]][5] === '900', 'entran repartidas entre las rimas, con su segundo de aire y su llave', a1.l);
  ok(s1.id === s0.id && Math.abs(s1.va - s0.va) < 1 && caja.radio.rb.length === 3, 'y lo que sonaba no se corta', [s0, s1]);
  ok(!JSON.stringify(j1).includes('secreta') && g.some((i) => /^\/api\/grabados\/a\/[\w-]{40,}$/.test(a1.l[i][6] || '')), 'el enlace va sellado y dónde está el audio no sale', a1.l.filter((x) => x[4]));
  const m = await va('/radio/mando', { accion: 'quitar', id: 'g901-3' });
  ok(rim(m).l.filter((x) => x[4] === 'g').length === 2 && m.fuera[0][1] === 'Ana vs Bea' && !JSON.stringify(m).includes('secreta'), 'Dlx la quita desde el Dashboard', m.fuera);
  ok((await va('/radio/mando', { accion: 'mover', id: 'g900-3', va: 'beats' })).error === 'canal', 'una batalla no se cambia de canal');
  caja.grab_radio = [];
  ok(!rim(await va('/radio')).l.some((x) => x[4] === 'g') && !caja.radio.rb.length, 'si ya no puede sonar, sale en el próximo pedido');
}
const cae = await R.ruta(new Request('https://x/radio'), Object.assign({}, env, { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async () => { throw new Error('x'); } }) } }), false, async () => '', {});
ok(cae.status === 502, 'un tropiezo no se guarda como «apagada»', cae.status);
const w = readFileSync(new URL('./paginas/_worker.js', import.meta.url), 'utf8'), dep = readFileSync(new URL('./desplegar.py', import.meta.url), 'utf8');
ok(/'\/api\/radio'/.test(w) && /x-lg-ahora/.test(w) && /'radio\.js'/.test(dep), 'la página llega a la ruta con la hora buena y el desplegador sube el módulo');
console.log(fallas ? '🔴 radio_prueba: ' + fallas + ' mal, ' + bien + ' bien' : '✅ radio_prueba: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
