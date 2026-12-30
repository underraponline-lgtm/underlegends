// node bot/al_dia_prueba.mjs — el aviso de «esto cambió» del Dashboard a la página (bot/al_dia.js)
import * as A from './al_dia.js';
let mal = 0;
const ok = (b, t, x) => { if (!b) mal += 1; console.log((b ? '  ✅ ' : '  ❌ ') + t + (b || x === undefined ? '' : ' → ' + JSON.stringify(x))); };
const R2 = (falla = 0) => { const m = new Map(); let f = falla; return { m, get: async (k) => (m.has(k) ? { json: async () => JSON.parse(m.get(k)) } : null), put: async (k, v) => { if (f > 0) { f -= 1; throw new Error('429'); } m.set(k, v); } }; };
const pide = (ruta, d, grande) => new Request('https://x' + ruta, { method: 'POST', body: JSON.stringify(d || {}), headers: { 'content-type': 'application/json', 'content-length': String(grande || 20) } });
const bien = async (q) => new Response(JSON.stringify({ ok: true, leido: await q.json() }));
const corre = async (ruta, d, hace = bien, CARTAS = R2(), grande) => { const ps = [], r = await A.tras(pide(ruta, d, grande), { CARTAS }, { waitUntil: (p) => ps.push(p) }, ruta, hace); await Promise.all(ps); return { r, q: CARTAS.m.has(A.CLAVE) ? JSON.parse(CARTAS.m.get(A.CLAVE)).q : null, CARTAS }; };

const a = await corre('/avisos/dueno/ajuste', { cual: 'aviso_web', valor: { texto: 'hola' } });
ok(a.q && a.q.ajustes > 1e12 && Object.keys(a.q).length === 1, 'guardar un ajuste deja su tema y la hora', a.q);
ok((await a.r.json()).leido.cual === 'aviso_web', 'quien contesta sigue leyendo el cuerpo');
ok(!JSON.stringify(a.q).includes('hola'), 'no lleva nada de lo que cambió: es público');
const b = await corre('/avisos/dueno/sorteo', { accion: 'abrir' }, bien, a.CARTAS);
ok(b.q.sorteo && b.q.ajustes === a.q.ajustes, 'un tema no borra a los demás', b.q);
for (const [r, d, t] of [['/avisos/dueno/sorteo', { accion: 'ver' }, ''], ['/avisos/dueno/probadores', { op: 'ver' }, ''], ['/avisos/dueno/probadores', { op: 'publica', si: true }, 'ajustes'],
  ['/avisos/dueno-socios', {}, ''], ['/voto/dueno', { op: 'lista' }, ''], ['/voto/dueno', { op: 'pegar', texto: 'x' }, ''], ['/voto/dueno', { op: 'pegar', guardar: true }, 'voto'], ['/radio/mando', { accion: 'sacar' }, 'radio'],
  ['/avisos/dueno/decidir', { id: 1 }, ''], ['/avisos/racha', {}, '']]) ok(A.temaDe(r, d) === t, r + ' ' + JSON.stringify(d) + ' → ' + (t || 'nada'), A.temaDe(r, d));
ok((await corre('/avisos/dueno/ajuste', {}, async () => new Response('{}', { status: 400 }))).q === null, 'lo que no se guardó no avisa');
ok((await corre('/avisos/dueno/ajuste', {}, bien, R2(2))).q.ajustes, 'si R2 está ocupado, prueba otra vez');
ok((await corre('/avisos/dueno/vs-fondo', { x: 1 }, bien, R2(), 900000)).q.fondos, 'una imagen grande avisa sin leer el cuerpo');
ok((await A.tras(pide('/avisos/dueno/ajuste', {}), {}, null, '/avisos/dueno/ajuste', bien)).ok, 'sin R2 igual contesta');
// 🧯 el modo ahorro viaja en el mismo archivo y un tema nuevo no lo borra
const h = R2(), leeA = async () => (await (await h.get(A.CLAVE)).json());
await A.marcar({ CARTAS: h }, 'crews');
ok(await A.marcarAhorro({ CARTAS: h }, '2026-12-30', 1) && (await leeA()).a.n === 1 && (await leeA()).q.crews, 'el ahorro se suma sin borrar los temas');
ok(!(await A.marcarAhorro({ CARTAS: h }, '2026-12-30', 1)), 'el mismo nivel no se vuelve a escribir');
await A.marcar({ CARTAS: h }, 'radio');
ok((await leeA()).a.n === 1, 'un tema nuevo no borra el ahorro');
ok(await A.marcarAhorro({ CARTAS: h }, '2026-12-31', 0) === false && await A.marcarAhorro({ CARTAS: h }, '2026-12-30', 0) && !(await leeA()).a, 'y se apaga', await leeA());
console.log(mal ? '\n❌ ' + mal + ' mal' : '\n✅ al día');
process.exit(mal ? 1 : 0);
