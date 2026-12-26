// 🏅 La prueba del extra de cada mes para el staff (26/12/2026), sobre el objeto de verdad (SQLite de Node), sin red: apagado
// no hace nada; no se paga antes del día 2 ni un mes que no es el pasado; una vez por mes y área aunque el ciclo lo repita,
// aunque cambie quién va primero y aunque quien ganó pida que lo olviden; un aviso por persona; la lista de Dlx sin Discord IDs.
//
//     node bot/staff_mes_prueba.mjs
import * as SM from './staff_mes.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + extra : '')); }
};
const H = 3600000, DIA = 24 * H, reloj = Date.now;
// sábado 2/1/2027, 11:30 AM ET
const DOS = Date.UTC(2027, 0, 2, 16, 30);
let AHORA = DOS;
Date.now = () => AHORA;

// ── lo puro ──
ok(SM.mesPasado(DOS) === '2026-12' && SM.mesPasado(Date.UTC(2027, 0, 1, 4, 30)) === '2026-11' && SM.mesPasado(Date.UTC(2027, 0, 1, 5)) === '2026-12'
  && SM.mesPasado(Date.UTC(2027, 9, 15)) === '2027-09', 'el mes se cierra a la medianoche del este: el 31 a las 11:30 PM todavía es diciembre');
const V = { constante: [5, 31, 60], llena: [121, 30, 23.4], vuelve: [33, 101, 30], jurado: [168, 30] };
const textos = [SM.aviso('2026-12', SM.AREAS.map((area) => ({ area, v: V[area], puntos: 1000 })))].concat(SM.AREAS.map((area) => SM.aviso('2026-09', [{ area, v: V[area], puntos: 1000 }])));
ok(textos.every(([a, b]) => a.length <= 120 && b.length <= 240) && textos[0][0].includes('+4.000'), 'los avisos entran enteros en la campana, y suman', JSON.stringify(textos.map((x) => x[1].length)));
ok(textos.concat([SM.AREAS.map((k) => SM.detalle(k, V[k]))]).every((x) => !/[—–]|\bjug|undefined|NaN|\bvos\b/i.test(x.join(' '))), 'sin rayas largas, sin «jugar» y con «tú»', JSON.stringify(textos));
if (process.argv.includes('--textos')) for (const x of textos) console.log('   · ' + x.join('\n     '));
ok(SM.limpio({ mes: 'ayer', puntos: 1000 }) === null && SM.limpio({ mes: '2026-12', puntos: 9e9 }) === null && SM.limpio({ mes: '2026-12', puntos: 1000 }).areas.length === 4, 'lo mal escrito no entra');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const A = await import('./avisos.js');
  const db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...ps) {
    const t = String(q).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const r = st.run(...ps);
    return { toArray: () => [], rowsWritten: Number(r.changes) };
  } };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() }, { KV: { get: async () => null } });
  await new Promise((r) => setTimeout(r, 5));
  const id = (n) => '7000000000000002' + String(n).padStart(2, '0');
  const ANA = id(1), BEA = id(2), CAR = id(3), DAN = id(4), DUENO = id(9);
  const CFG = { temp: 't1', niveles: 30, umbrales: Array.from({ length: 30 }, (_, i) => 100 * (i + 1)), cola: [1000, 300], diarias: [['entrar', 'Entra hoy', '', 'activo', 1, 150]],
    por_dia: 2, semanales: [], temporada: [], premios: [], publicar: [10], bienvenida: [], especiales: [], doble: [], boost: 20, premium: [] };
  let v = 0;
  const g = (q, k) => ({ q, n: 'N' + q.slice(-1) + ' <@' + 5 + '>', v: V[k] });
  const areas = (x) => SM.AREAS.filter((k) => x[k]).map((k) => ({ k, top: x[k].map((q) => g(q, k)), ojo: k === 'jurado' ? 'No sé qué cuenta es «Quien».' : '' }));
  const BASE = { constante: [ANA, BEA], llena: [BEA, ANA], vuelve: [ANA, BEA, CAR], jurado: [ANA] };
  const paq = (x = {}, a = BASE) => Object.assign({ activo: true, puntos: 1000, dia: 2, desde: '2026-12', mes: '2026-12', ev: 75, con_org: 69, areas: areas(a), min_eventos: 4, min_votos: 15,
    va: { mes: '2027-01', ev: 3, con_org: 3, areas: areas({ constante: [CAR] }) } }, x);
  const ciclo = (staff_mes) => o.paseCiclo({ v: 'v' + (++v), cfg: CFG, sem: [['2026-12-28', DOS - 7 * DIA, DOS + 60 * DIA]], miembros: [ANA, BEA], hechas: {}, premium: [], staff_mes });
  const plata = (q) => Number(sql.exec("SELECT COALESCE(SUM(monto), 0) AS s FROM tienda WHERE quien = ? AND id LIKE 'extra:%'", q).toArray()[0].s);
  const total = () => Number(sql.exec("SELECT COUNT(*) AS n FROM tienda WHERE id LIKE 'extra:%'").toArray()[0].n);
  const campana = (q) => sql.exec("SELECT clave, titulo, cuerpo, visto FROM bandeja WHERE quien = ? AND clave LIKE 'extra-staff:%'", q).toArray();

  // ── lo que no paga ──
  let r = ciclo(paq({ activo: false }));
  ok(r.ok && r.extras.pagados === 0 && total() === 0 && !campana(ANA).length, 'apagado: ni puntos ni avisos', JSON.stringify(r));
  let p = SM.panel(o);
  ok(p && !p.activo && p.meses.length === 2 && p.meses[0].areas[0].top[1].n === 'N2 5' && !p.meses[0].areas[0].pagado && p.meses[0].areas[3].ojo && p.meses[0].areas.map((x) => x.gana).join() === '0,0,2,-1' && p.meses[1].va === 1 && !/7000000000/.test(JSON.stringify(p)),
    'pero Dlx ve quién ganaría, quién va atrás y cómo va este mes, sin Discord IDs', JSON.stringify(p));
  AHORA = Date.UTC(2027, 0, 1, 18); ciclo(paq());
  ok(total() === 0, 'el día 1 todavía no: faltan las llaves del último día');
  AHORA = Date.UTC(2027, 0, 2, 4, 30); ciclo(paq());
  ok(total() === 0, 'ni el 1 a las 11:30 PM del este, que en UTC ya es 2');
  AHORA = DOS; ciclo(paq({ mes: '2026-11' })); ciclo(paq({ mes: '2027-01' }));
  ok(total() === 0, 'sólo se paga el mes que acaba de cerrar');

  // ── lo que paga ──
  r = ciclo(paq());
  ok(r.extras.pagados === 3 && plata(ANA) === 1000 && plata(BEA) === 1000 && plata(CAR) === 1000, 'uno por persona: «vuelve» pasa a la tercera, y el jurado, donde sólo está quien ya ganó, no se paga', JSON.stringify(r.extras));
  ok(campana(ANA).length === 1 && campana(ANA)[0].titulo.includes('diciembre: +1.000') && campana(ANA)[0].cuerpo.includes('más constancia') && campana(CAR)[0].cuerpo.includes('33 %')
    && campana(BEA).length === 1, 'un aviso por persona, con sus áreas y sus números', JSON.stringify(campana(ANA)));
  sql.exec('UPDATE bandeja SET visto = 1');
  ciclo(paq()); AHORA += DIA; r = ciclo(paq());
  ok(r.extras.pagados === 0 && total() === 3 && campana(ANA)[0].visto === 1, 'repetido, no paga ni avisa otra vez');
  r = ciclo(paq({}, { constante: [BEA], llena: [CAR], vuelve: [CAR], jurado: [BEA, DAN] }));
  ok(r.extras.pagados === 1 && plata(CAR) === 1000 && plata(BEA) === 1000 && plata(DAN) === 1000, 'una llave que entró tarde no mueve lo ya pagado; el área que faltaba sí se paga, y a quien todavía no ganó', JSON.stringify(r.extras));
  p = SM.panel(o);
  ok(p.meses[0].areas[0].pagado.n === 'N1 5' && p.meses[0].areas[0].top[0].n === 'N2 5', 'la lista dice quién cobró de verdad, aunque ahora vaya primero otra persona', JSON.stringify(p.meses[0].areas[0]));

  // ── olvidar ──
  sql.exec('DELETE FROM tienda WHERE quien = ?', ANA); SM.olvidar(o, ANA);
  r = ciclo(paq({}, { constante: [BEA], vuelve: [CAR] }));
  ok(r.extras.pagados === 0 && plata(CAR) === 1000 && !sql.exec('SELECT 1 AS x FROM staff_mes WHERE quien = ?', ANA).toArray().length, 'quien ganó pidió que lo olviden: su área no se paga de nuevo');
  ok(!JSON.stringify(o.leer(SM.ESTADO)).includes(ANA) && SM.panel(o).meses[0].areas[0].pagado.n === 'alguien que ya no está', 'y no queda en ninguna parte');

  // ── el mes siguiente ──
  AHORA = Date.UTC(2027, 1, 3, 16);
  r = ciclo(paq({ mes: '2027-01', areas: areas({ constante: [BEA] }), va: null }));
  ok(r.extras.pagados === 1 && plata(BEA) === 2000 && campana(BEA).length === 2, 'el mes siguiente se paga aparte, con su aviso', JSON.stringify(r.extras));
  SM.ciclo(o, paq({ mes: '2027-01', areas: areas({ llena: [DUENO, BEA], jurado: [DUENO] }), va: null }), AHORA, DUENO);
  ok(plata(DUENO) === 0 && plata(BEA) === 2000, 'Dlx nunca cobra, aunque el paquete lo traiga', plata(DUENO) + ' ' + plata(BEA));
}
Date.now = reloj;
console.log(fallas ? `\n  🔴 staff_mes: ${fallas} mal, ${bien} bien\n` : `\n  ✅ staff_mes: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
