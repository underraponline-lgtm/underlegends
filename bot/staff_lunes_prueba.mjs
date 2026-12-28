// 💼 La prueba del sueldo fijo del staff (25/12/2026), sobre el objeto de verdad (SQLite de Node), sin red: apagado no hace
// nada; se paga una vez por persona y lunes; el Premium con vencimiento no toca al que ya lo tiene, se renueva, vence y deja
// de valer; los avisos se reemplazan y el de «te queda una semana» se va si ayuda; el Staff de la página activo cobra una vez
// y conserva su Premium; la lista de Dlx sin Discord IDs; mudar la cuenta y «olvidarme».
//
//     node bot/staff_lunes_prueba.mjs
import * as SL from './staff_lunes.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + extra : '')); }
};
const H = 3600000, DIA = 24 * H, reloj = Date.now;
// lunes 28/12/2026, 11:30 AM ET
const LUN = Date.UTC(2026, 11, 28, 16, 30);
let AHORA = LUN;
Date.now = () => AHORA;

// ── lo puro ──
ok(SL.lunesDe(LUN) === '2026-12-28' && SL.lunesDe(Date.UTC(2027, 0, 4, 4, 0)) === '2026-12-28' && SL.lunesDe(Date.UTC(2027, 0, 4, 5, 0)) === '2027-01-04',
  'el lunes en hora del este: el domingo a las 11 PM todavía es la semana de antes');
ok(SL.medianoche('2027-01-05') === Date.UTC(2027, 0, 5, 5) && SL.medianoche('2027-07-05') === Date.UTC(2027, 6, 5, 4), 'la medianoche del este, en invierno y en verano');
const textos = [];
for (const primera of [true, false]) for (const premium of ['nuestro', 'suyo']) for (const miembro of [true, false]) for (const ult of ['2026-09-30', '']) {
  textos.push(SL.avisoPago({ puntos: 500, dias: 28, primera, premium, miembro, ult, hasta: '2027-01-04' }));
}
for (const premium of ['nuestro', 'suyo']) textos.push(SL.avisoOjo({ puntos: 500, ult: '2026-12-06', proximo: '2027-01-04', premium }));
ok(textos.every(([a, b]) => a.length <= 120 && b.length <= 240), 'los avisos entran enteros en la campana', JSON.stringify(textos.map((x) => x[1].length)));
ok(textos.every((x) => !/[—–]|\bjug|undefined|\bvos\b/i.test(x.join(' '))), 'sin rayas largas, sin «jugar» y con «tú»');
if (process.argv.includes('--textos')) for (const x of new Set(textos.map((y) => y.join('\n     ')))) console.log('   · ' + x);
ok(SL.limpio({ lunes: 'ayer', puntos: 500 }) === null && SL.limpio({ lunes: '2026-12-28', puntos: 9e9 }) === null, 'lo mal escrito no entra');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const A = await import('./avisos.js');
  const PRG = await import('./premium_regalos.js');
  const SW = await import('./staff_web.js');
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
  const id = (n) => '7000000000000001' + String(n).padStart(2, '0');
  const ANA = id(1), BEA = id(2), ROL = id(3), WEB = id(4), PRU = id(5), FUE = id(6), NUE = id(7), AFU = id(8), LOS2 = id(9);
  const CFG = { temp: 't1', niveles: 30, umbrales: Array.from({ length: 30 }, (_, i) => 100 * (i + 1)), cola: [1000, 300], diarias: [['entrar', 'Entra hoy', '', 'activo', 1, 150]],
    por_dia: 2, semanales: [], temporada: [], premios: [], publicar: [10], bienvenida: [], especiales: [], doble: [], boost: 20, premium: [] };
  let v = 0;
  const G = (q, x = {}) => Object.assign({ q, n: 'N' + q.slice(-1), ev: 2, ult: '2026-12-20', roles: ['org'], cobra: 1, pierde: 0 }, x);
  const paq = (lunes, gente, x = {}) => Object.assign({ activo: true, puntos: 500, dias: 28, lunes, gente, sin: [{ n: 'benja', ev: 1, ult: '2026-12-13', sv: ['FVS'] }], huecos: [{ n: 'PRUEBA <@1>', sv: 'WOF', dia: '2026-12-14', por: 'No se sabe quién ayudó.' }, { n: 'x' }] }, x);
  const ciclo = (staff_lunes, x = {}) => o.paseCiclo(Object.assign({ v: 'v' + (++v), cfg: CFG, sem: [['2026-12-21', LUN - 7 * DIA, LUN + 60 * DIA]],
    miembros: [ANA, BEA, ROL, WEB, PRU, FUE, NUE, LOS2], hechas: {}, premium: [ROL], staff_lunes }, x));
  const plata = (q) => sql.exec("SELECT COUNT(*) AS n, COALESCE(SUM(monto), 0) AS s FROM tienda WHERE quien = ? AND id LIKE 'sueldo:%'", q).toArray()[0];
  const campana = (q, k) => sql.exec('SELECT titulo, cuerpo, visto FROM bandeja WHERE quien = ? AND clave = ?', q, k).toArray()[0];
  const cuantas = (q) => sql.exec("SELECT COUNT(*) AS n FROM bandeja WHERE quien = ? AND clave LIKE 'sueldo%'", q).toArray()[0].n;
  const FIN = Date.UTC(2027, 0, 5, 5), FIN2 = FIN + 7 * DIA;

  // FUE tuvo el rol y lo perdió; PRU está en su prueba de 14 días; WEB y LOS2 ayudan en la página
  ciclo(null, { premium: [ROL, FUE] }); AHORA += H; ciclo(null);
  ok(PRG.reclamar(o, PRU, AHORA).ok, 'una prueba de 14 días corriendo');
  o.guardar(SW.ESTADO, { miembros: [{ id: WEB, n: 'Web' }, { id: LOS2, n: 'Los dos' }, { id: NUE, n: 'Quieto' }] });
  for (const q of [WEB, LOS2]) for (let i = 1; i <= 3; i++) SW.anotar(o, '/dueno-decidir', q, '', LUN - i * DIA);
  for (let i = 0; i < 5; i++) SW.anotar(o, '/dueno-decidir', NUE, '', LUN + i);     // el mismo lunes: para el próximo

  // ── apagado ──
  const GENTE = [G(ANA), G(BEA, { ult: '2026-12-06', pierde: 1 }), G(ROL), G(PRU), G(FUE), G(AFU), G(NUE, { cobra: 0, ult: '2026-12-28' }), G(LOS2, { pierde: 1, ult: '2026-12-03' })];
  let r = ciclo(paq('2026-12-28', GENTE, { activo: false }));
  ok(r.ok && r.sueldos.pagados === 0 && plata(ANA).n === 0 && cuantas(ANA) === 0 && o.pasePremium(ANA, 't1') === null, 'apagado: ni puntos, ni Premium, ni avisos', JSON.stringify(r));
  let p = SL.panel(o, AHORA);
  ok(p && !p.activo && p.gente.length === 9 && p.sin[0].n === 'benja' && p.huecos.length === 1 && p.huecos[0].n === 'PRUEBA 1' && p.huecos[0].por && !/7000000000/.test(JSON.stringify(p)), 'pero Dlx ve la lista, sin Discord IDs', JSON.stringify(p));

  // ── prendido ──
  r = ciclo(paq('2026-12-28', GENTE));
  ok(r.sueldos.pagados === 8 && r.sueldos.avisados === 1, 'cobran los 7 de los eventos y la del Staff de la página', JSON.stringify(r.sueldos));
  ciclo(paq('2026-12-28', GENTE)); AHORA += DIA; ciclo(paq('2026-12-28', GENTE.concat([G(id(10))])));
  ok([ANA, BEA, ROL, WEB, PRU, FUE, AFU, LOS2].every((q) => plata(q).n === 1 && plata(q).s === 500) && plata(NUE).n === 0,
    'una vez por persona y lunes aunque el ciclo lo repita; quien ayudó recién esta semana, el lunes que viene');
  ok(plata(id(10)).n === 1, 'alguien identificado el martes cobra el de esa semana');
  ok(o.pasePremium(ANA, 't1')[1] === FIN && o.pasePremium(ROL, 't1')[1] === null && o.pasePremium(PRU, 't1')[1] > FIN && o.pasePremium(FUE, 't1')[1] === FIN,
    'el Premium hasta el final del lunes que viene; el del rol y la prueba, que duran más, no se tocan');
  ok(o.premiumSigue(ANA, 't1') && !o.premiumTemporada(ANA, 't1') && PRG.estado(o, ANA, AHORA).por === 'ya_premium' && PRG.paraPagina(o, ANA, 't1', o.pasePremium(ANA, 't1'), AHORA).hasta === null,
    'mientras corre vale como Premium, pero no como el de la temporada: un vale se usa en vez de guardarse');
  ok(campana(ANA, 'sueldo').titulo.includes('ahora tiene sueldo') && cuantas(ANA) === 1 && campana(BEA, 'sueldo-ojo').cuerpo.includes('6 de diciembre')
    && campana(BEA, 'sueldo-ojo').cuerpo.includes('antes del lunes 4 de enero'), 'la primera vez explica qué es; a quien lo pierde, cuándo y qué hacer', JSON.stringify(campana(BEA, 'sueldo-ojo')));
  ok(!campana(LOS2, 'sueldo-ojo'), 'activo en la página no está por perderlo aunque no esté en eventos');
  ok(campana(AFU, 'sueldo').cuerpo.includes('verifícate en DRA'), 'a quien no está verificado en DRA se le dice cómo usar el Pase');
  AHORA += H; ciclo(paq('2026-12-28', GENTE));
  SW.premium(o, WEB, true, AHORA); ciclo(paq('2026-12-28', GENTE)); ciclo(paq('2026-12-28', GENTE));
  ok(o.pasePremium(WEB, 't1')[1] === null, 'el Premium del Staff de la página no se cierra en la vuelta siguiente del ciclo');

  // ayudó en la semana: el aviso se va
  ciclo(paq('2026-12-28', GENTE.map((x) => (x.q === BEA ? G(BEA, { ult: '2026-12-30' }) : x))));
  ok(!campana(BEA, 'sueldo-ojo') && campana(BEA, 'sueldo'), 'si ayuda esa semana, «te queda una semana» se va solo');
  // prenderlo o repetirlo con un lunes que no es el de ahora no paga
  ok(ciclo(paq('2026-12-21', GENTE)).sueldos.pagados === 0 && ciclo(paq('2027-01-04', GENTE)).sueldos.pagados === 0, 'sólo se paga el lunes de esta semana');

  // ── el lunes siguiente ──
  AHORA = LUN + 7 * DIA;
  sql.exec("UPDATE bandeja SET visto = 1 WHERE clave = 'sueldo'");
  r = ciclo(paq('2027-01-04', [G(ANA, { ult: '2027-01-02' }), G(NUE, { ult: '2026-12-28' }), G(PRU)]));
  ok(plata(ANA).s === 1000 && plata(NUE).s === 500 && o.pasePremium(ANA, 't1')[1] === FIN2 && o.pasePremium(BEA, 't1')[1] === FIN, 'el lunes que viene se paga otra vez y el Premium se corre una semana', JSON.stringify(r));
  ok(cuantas(ANA) === 1 && campana(ANA, 'sueldo').visto === 0 && campana(ANA, 'sueldo').titulo.startsWith('💼 Tu sueldo') && campana(ANA, 'sueldo').cuerpo.includes('2 de enero')
    && campana(ANA, 'sueldo').cuerpo.includes('hasta el lunes 11 de enero'), 'el aviso es el mismo, reemplazado', JSON.stringify(campana(ANA, 'sueldo')));
  ok(o.pasePremium(PRU, 't1')[1] === FIN2 && !PRG.esPrueba(o, PRU, 't1', o.pasePremium(PRU, 't1')), 'la prueba que terminaba antes pasa a durar lo del sueldo');

  // ── vencido ──
  AHORA = FIN + H;
  ok(!o.premiumSigue(BEA, 't1') && o.premiumSigue(FUE, 't1'), 'vencido deja de valer; quien ya lo había tenido por el rol queda como estaba');
  ok(PRG.estado(o, BEA, AHORA).puede && PRG.reclamar(o, BEA, AHORA).ok && o.pasePremium(BEA, 't1')[1] === AHORA + PRG.PRUEBA_DIAS * DIA, 'y no le gastó su prueba de 14 días');
  ciclo(null, { premium: [ROL, ANA] });
  ok(o.pasePremium(ANA, 't1')[1] === null && o.premiumTemporada(ANA, 't1'), 'si llega el rol, queda sin vencimiento');

  // ── mudar y olvidar ──
  p = SL.panel(o, AHORA);
  ok(p.lunes === '2027-01-04' && p.gente.find((x) => x.ult === '2027-01-02').pagado === 1 && p.gente.find((x) => x.ult === '2027-01-02').premium === 'suyo', 'la lista dice quién ya cobró y de dónde sale su Premium', JSON.stringify(p));
  // ── 🪪 lo de cada uno ──
  const pide = async (q) => (await (await o.fetch(new Request('https://avisos/racha', { method: 'POST', body: JSON.stringify({ quien: q, solo: 'staff' }) }))).json()).staff;
  const L4 = SL.lunesDe(AHORA), TJ = [[ANA, ['org', 'dj', 'rey'], 12, '2026-10-02', '2026-12-20'], [NUE, ['host'], 1, '2026-12-28', '2026-12-28'], ['x', [], 1, '', '']];
  ciclo(paq(L4, [G(ANA)], { tarjetas: TJ }));
  const tA = await pide(ANA), tW = await pide(WEB), tB = await pide(id(77));
  ok(tA.roles.join() === 'org,dj' && tA.ev === 12 && tA.desde === '2026-10-02' && tA.web === 0 && tA.sueldo.puntos === 500 && tA.sueldo.cobra === 1 && tA.sueldo.proximo === SL.masDias(L4, 7),
    'la tarjeta: sus cargos, sus eventos de la temporada y su sueldo', JSON.stringify(tA));
  ok(tW && tW.web === 1 && tB === null, 'el Staff de la página también tiene la suya, y quien no ayuda no recibe nada', JSON.stringify([tW, tB]));
  ciclo(paq(L4, [G(ANA)], { activo: false }));
  ok((await pide(ANA)).ev === 12 && !(await pide(ANA)).sueldo, 'con el pago apagado no se habla del sueldo');
  ok(!JSON.stringify(SL.panel(o, AHORA)).includes('tarjetas'), 'la lista de Dlx no cambia');

  SL.olvidar(o, NUE);
  ok(!sql.exec('SELECT 1 AS x FROM staff_lunes WHERE quien = ?', NUE).toArray().length && !o.leer(SL.ESTADO).gente.some((x) => x.q === NUE) && !o.leer(SL.TARJETAS).some((x) => x[0] === NUE), '«olvidarme» lo saca de las dos partes');
}
Date.now = reloj;
console.log(fallas ? `\n  🔴 staff_lunes: ${fallas} mal, ${bien} bien\n` : `\n  ✅ staff_lunes: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
