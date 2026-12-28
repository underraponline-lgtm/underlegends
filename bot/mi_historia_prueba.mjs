// 📷 La prueba de «Tu historia» (bot/mi_historia.js, 28/12/2026), sin Cloudflare y sin red.
//     node bot/mi_historia_prueba.mjs
import { DatabaseSync } from 'node:sqlite';
import * as MH from './mi_historia.js';

let fallas = 0, bien = 0;
const ok = (c, t, x) => { if (c) bien += 1; else { fallas += 1; console.log('  🔴 ' + t + (x !== undefined ? '\n     ' + JSON.stringify(x) : '')); } };
const db = new DatabaseSync(':memory:'), cubo = new Map();
const sql = { exec: (q, ...a) => { const s = db.prepare(q); const f = /^\s*select/i.test(q) ? s.all(...a) : (s.run(...a), []); return { toArray: () => f }; } };
let v = 'ok', cambios = 0;
const o = { sql, env: { AI: {}, CARTAS: { async put(k, b) { cubo.set(k, b); }, async delete(k) { cubo.delete(k); } } }, cuentaCambio: () => (cambios += 1) <= 99, anotarFiltro: () => {} };
const H = { dueno: '9', base: 'https://r2', tipoImagen: (b) => (b[0] === 1 ? 'image/jpeg' : ''), limpiarMetadatos: (b) => b, tieneMetadatos: () => false, filtrarImagen: async () => ({ v, si: [], quizas: [] }) };
MH.tablas(sql);
const T = 1.8e12, D = 86400000, img = btoa('\x01abc'), ac = (d, t = T) => MH.accion(o, Object.assign({ quien: '1', k: 'ana' }, d), H, t);
const a = await ac({ q: 'foto', img, x: '  Gané   hoy ' });
ok(a.ok && a.mia.x === 'Gané hoy' && cubo.size === 1 && a.mia.u.startsWith('https://r2/historias/'), 'sube una foto', a);
v = 'no'; ok((await ac({ q: 'foto', img })).error === 'filtro' && cubo.size === 1, 'lo que el filtro rechaza no se guarda');
v = 'revisar'; ok((await ac({ q: 'foto', img })).error === 'duda' && cubo.size === 1, 'lo dudoso tampoco');
o.env.AI = null; ok((await ac({ q: 'foto', img })).error === 'duda', 'sin filtro no entra nada'); o.env.AI = {};
v = 'ok'; ok((await ac({ q: 'foto', img: btoa('no') })).error === 'imagen', 'sólo imágenes');
ok((await ac({ q: 'titulo', sv: 'FFA', x: 'mira discord.gg/x' })).error === 'enlace' && (await ac({ q: 'titulo', x: '' })).error === 'texto' && (await ac({ q: 'otra', x: 'a' })).error === 'faltan datos', 'sin enlaces y con texto');
ok((await ac({ q: 'cruce', sv: 'FFA', r: 'beto', x: 'Le gané' })).ok, 'algo tuyo');
const L = MH.lista(o, 'https://r2', T);
ok(L.h.length === 2 && !JSON.stringify(L).includes('quien'), 'la lista no dice la cuenta', L);
for (let i = 0; i < 3; i += 1) await ac({ q: 'carta', x: 'a' + i });
ok((await ac({ q: 'carta', x: 'otra' })).error === 'muchas', 'cinco a la vez');
ok((await ac({ quien: '2', borra: a.mia.id })).error === 'no_esta' && (await ac({ quien: '9', borra: L.h[0].id })).ok, 'cada uno borra la suya; el dueño, cualquiera');
ok(!(await MH.vuelta(o, T + D - 1)) && (await MH.vuelta(o, T + D)) === 4 && !cubo.size && !MH.lista(o, '', T).h.length, 'a las 24 horas se va, con su foto');
await ac({ q: 'foto', img }); await MH.olvidar(o, '1');
ok(!cubo.size && !MH.lista(o, '', T).h.length, 'quien se va no deja nada');
console.log(fallas ? '🔴 ' + fallas + ' fallas' : '✅ tu historia: ' + bien + ' comprobaciones');
process.exit(fallas ? 1 : 0);
