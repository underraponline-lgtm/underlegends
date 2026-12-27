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
const cae = await R.ruta(new Request('https://x/radio'), Object.assign({}, env, { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async () => { throw new Error('x'); } }) } }), false, async () => '', {});
ok(cae.status === 502, 'un tropiezo no se guarda como «apagada»', cae.status);
const w = readFileSync(new URL('./paginas/_worker.js', import.meta.url), 'utf8'), dep = readFileSync(new URL('./desplegar.py', import.meta.url), 'utf8');
ok(/'\/api\/radio'/.test(w) && /x-lg-ahora/.test(w) && /'radio\.js'/.test(dep), 'la página llega a la ruta con la hora buena y el desplegador sube el módulo');
console.log(fallas ? '🔴 radio_prueba: ' + fallas + ' mal, ' + bien + ' bien' : '✅ radio_prueba: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
