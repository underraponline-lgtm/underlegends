// 🎟️ La prueba de bot/sorteo_premios.js (28/12/2026): los premios, quién entra, la fila y sacar lo dado, con el objeto de verdad y sin red.
//     node bot/sorteo_premios_prueba.mjs
import { DatabaseSync } from 'node:sqlite';
import * as P from './sorteo_premios.js';
import * as A from './avisos.js';

let fallas = 0, bien = 0;
const ok = (c, t, x) => { if (c) bien += 1; else { fallas += 1; console.log('  🔴 ' + t + (x !== undefined ? '\n     ' + JSON.stringify(x) : '')); } };
const j = JSON.stringify;

ok(j(P.extras({ id: 'x' })) === '{}' && P.codigo({ id: 'x' }) === '' && P.dicho('') === 'Pase Premium', 'sin los campos nuevos, el de siempre');
ok(P.extras({ premio: 'puntos' }) === null && P.extras({ premio: 'puntos', n: 1e6 }) === null && P.extras({ premio: 'auto' }) === null && P.extras({ premio: 'drop', quien: 'sv:x y' }) === null, 'lo que está mal no pasa');
ok(j(P.extras({ premio: 'puntos', n: 2500, quien: 'sv:FFA', otra: 1 })) === '{"premio":"puntos","quien":"sv:FFA","n":2500}' && P.dicho('puntos:2500') === '2.500 Puntos de Tienda', 'puntos para los de un servidor');
ok(P.filaValida([]) === null && P.filaValida([{ premio: 'drop' }]) === undefined && P.filaValida([{ premio: 'drop', quien: 'todos', dias: 3 }]).length === 1, 'la fila');
ok(new Date(P.cierreEn(1, Date.parse('2026-12-28T20:00:00Z'))).toISOString() === '2026-12-30T03:00:00.000Z' && new Date(P.cierreEn(1, Date.parse('2027-07-01T20:00:00Z'))).toISOString() === '2027-07-03T02:00:00.000Z', 'cierra a las 10 PM del este, en invierno y en verano');

const db = new DatabaseSync(':memory:');
const sql = { exec(q, ...ps) {
  const t = String(q).trim();
  if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
  const st = db.prepare(t);
  if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
  const r = st.run(...ps);
  return { toArray: () => [], rowsWritten: Number(r.changes) || 0 };
} };
const ANA = '100000001', BEA = '100000002', CAM = '100000003';
const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
await new Promise((r) => setTimeout(r, 5));
const pidio = [];
globalThis.fetch = async (u, op = {}) => { pidio.push((op.method || 'GET') + ' ' + u); return new Response('{}', { status: 404 }); };
const T = Date.now(), H = 3600000, uno = (s, ...a) => sql.exec(s, ...a).toArray()[0];
o.guardar('pase_v', '1');
o.guardar('pase', { cfg: { temp: 't1', umbrales: [0, 100], niveles: 1, rol_regalo: '900000000000000001' }, sem: [], miembros: [ANA, BEA, CAM], hechas: {} });
sql.exec('INSERT INTO pase_premium (quien, temp, desde, hasta) VALUES (?, ?, ?, NULL)', BEA, 't1', T - H);
const pon = (id, x, abierto = true) => o.ajuste({ cual: 'pase_sorteo', valor: { id, cierra: new Date(abierto ? T + H : T - 2 * H).toISOString(), sorteo: new Date(abierto ? T + 2 * H : T - H).toISOString(), ...x } });

pon('p1', { premio: 'puntos', n: 1000, quien: 'todos' });
ok((await o.sorteoEntrar({ quien: BEA })).ok, 'a uno de «Todos» entra también quien ya tiene Premium');
ok(o.sorteoDe(BEA).sorteo.premio === '1.000 Puntos de Tienda' && o.sorteoDe('').sorteo.para === 'Todos', 'la página sabe qué se sortea y para quién');
pon('p1', { premio: 'puntos', n: 1000, quien: 'todos' }, false);
await o.sortear(T); await o.sorteoRol(T); await o.sorteoRol(T);
ok(uno('SELECT SUM(monto) AS n FROM tienda WHERE quien = ?', BEA).n === 1000 && uno('SELECT rol FROM sorteo_res').rol === 1 && !pidio.some((x) => /roles/.test(x)), 'se entrega una sola vez y sin tocar el rol');
ok((await o.sorteoDueno({ accion: 'sacar_rol', cual: 'ganador' })).error && (await o.sorteoDueno({ accion: 'ver' })).ganador.saca === false, 'los Puntos no se sacan');

pon('p2', { premio: 'premium', quien: 'free' });
ok((await o.sorteoEntrar({ quien: BEA })).error === 'premium' && (await o.sorteoEntrar({ quien: ANA })).ok, 'el de Premium es para quien no lo tiene');
pon('p2', { premio: 'premium', quien: 'free' }, false);
await o.sortear(T); await o.sorteoRol(T);
ok(uno('SELECT hasta FROM pase_premium WHERE quien = ?', ANA).hasta === T + 14 * 24 * H && uno("SELECT COUNT(*) AS n FROM bandeja WHERE quien = ? AND clave = 'sorteo:p2'", ANA).n === 1, 'catorce días de Premium y el aviso');
ok((await o.sorteoDueno({ accion: 'sacar_rol', cual: 'ganador' })).ok && !o.sorteoPremium(ANA, Date.now() + 1), 'y se le pueden sacar');

pon('p3', { premio: 'drop', quien: 'semana' });
ok((await o.sorteoEntrar({ quien: CAM })).error === 'quien', 'quien no compitió esta semana, no');
sql.exec("INSERT INTO confirmado (dia, que, quien) VALUES (?, 'compitio', ?)", P.diaET(T), CAM);
ok((await o.sorteoEntrar({ quien: CAM })).ok, 'quien compitió, sí');
pon('p3', { premio: 'drop', quien: 'semana' }, false);
await o.sortear(T); await o.sorteoRol(T);
ok(uno("SELECT COUNT(*) AS n FROM drops WHERE quien = ? AND origen = 'sorteo:p3'", CAM).n === 1 && (await o.sorteoDueno({ accion: 'sacar_rol', cual: 'ganador' })).ok && !uno('SELECT 1 AS x FROM drops WHERE quien = ?', CAM), 'el Drop llega, y sin abrir se puede sacar');

pon('p4', { premio: 'marco', quien: 'nuevos' });
sql.exec("INSERT INTO jugo_temp (quien, temp, k, eventos) VALUES (?, 't1', 'ana', 9)", ANA);
ok((await o.sorteoEntrar({ quien: ANA })).error === 'quien' && (await o.sorteoEntrar({ quien: CAM })).ok, 'el de los nuevos');
pon('p4', { premio: 'marco', quien: 'nuevos' }, false);
await o.sortear(T); await o.sorteoRol(T);
ok(uno('SELECT marco FROM marcos WHERE quien = ?', CAM).marco === 't1:plata', 'el marco Plata');

o.ajuste({ cual: P.FILA, valor: P.filaValida([{ premio: 'drop', quien: 'todos', dias: 3 }, { premio: 'puntos', n: 500, quien: 'sv:FFA', dias: 1 }]) });
ok(P.promover(o, (S) => o.sorteoQuedan(S, T) > 0, T) === '', 'el que sigue espera un día después de sortear');
const id = P.promover(o, (S) => o.sorteoQuedan(S, T) > 0, T + 25 * H), S = o.ajustes().pase_sorteo;
ok(id === S.id && S.premio === 'drop' && Date.parse(S.sorteo) - Date.parse(S.cierra) === H && o.ajustes()[P.FILA].length === 1, 'y se abre solo', S);
ok(P.promover(o, () => false, T + 26 * H) === '' && P.promover(o, () => false, Date.parse(S.sorteo) + 1) !== '' && !o.ajustes()[P.FILA], 'sin nadie adentro pasa al siguiente, y la fila se vacía');
ok((await o.sorteoEntrar({ quien: ANA })).error === 'quien', 'el de un servidor pide ser de ahí');

console.log(fallas ? '🔴 ' + fallas + ' mal' : '✅ los premios del sorteo: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
