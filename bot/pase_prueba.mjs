// 🎟️ La prueba de lo del Pase del 25/10/2026, sobre el objeto de verdad (SQLite de Node): la semana de gracia, la
// bienvenida, las especiales, la XP doble, la meta de la crew, el premium (+20 %, la fila que cobra de una vez) y el
// sorteo. Lo de antes del Pase lo prueba avisos_prueba.mjs. node bot/pase_prueba.mjs
import * as A from './avisos.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + extra : '')); }
};

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el Pase no se prueba sobre el objeto');
  process.exit(0);
}
const db = new DatabaseSync(':memory:');
const sql = {
  exec(q, ...ps) {
    const t = String(q).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const r = st.run(...ps);
    return { toArray: () => [], rowsWritten: Number(r.changes) };
  },
};
const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
  // 🔑 en KV, el perfil de cada cuenta (`d:<id>`, el Miembro de DRA): `perfilDe()` lo vuelve a pedir pasadas 6 horas
  { KV: { get: async (k) => ({ 'd:111111111111111111': 'ana', 'd:222222222222222222': 'bea' })[k] ?? null } });
await new Promise((r) => setTimeout(r, 5));

const H = 3600000, DIA = 24 * H;
const relojReal = Date.now;
// ⏱️ el miércoles 28/10/2026 a las 2 PM del este (UTC−4); la semana arrancó el lunes 26 a las 11 AM
let AHORA = Date.UTC(2026, 9, 28, 18, 0);
Date.now = () => AHORA;
const ANA = '111111111111111111', BEA = '222222222222222222', CAMI = '333333333333333333', DANI = '444444444444444444';
const W1 = '2026-10-19', W2 = '2026-10-26';
const i1 = Date.UTC(2026, 9, 19, 15, 0), i2 = i1 + 7 * DIA, f2 = i2 + 7 * DIA;
const UMB = Array.from({ length: 30 }, (_, i) => (i < 3 ? 300 * (i + 1) : 900 + 1000 * (i - 2)));
const DIARIAS = [['entrar', 'Entra hoy', '', 'activo', 1, 150], ['sigue1', 'Sigue a un rapero', '', 'sigue', 1, 150],
  ['felicitar1', 'Felicita a alguien', '', 'fel', 1, 150]];
const SEMANALES = [['dias', 'Entra 3 días', '', 'activo', 3, 500], ['felicitar', 'Felicita a 3', '', 'fel', 3, 500]];
const TEMPORADA = [['fel10', 'Felicita a 10', '', 'fel', 10, 1500]];
const BIENVENIDA = [['bfel', 'Felicita a alguien', '', 'fel', 1, 200], ['bsigue3', 'Sigue a 3', '', 'sigue', 3, 200],
  ['bvoto', 'Vota', '', 'voto', 1, 200]];
// la especial: el martes 27, de 6 PM a medianoche del este
const EI = Date.UTC(2026, 9, 27, 22, 0), EF = EI + 6 * H;
const PREMIOS = Array.from({ length: 30 }, (_, i) => [i + 1, 150, '', '']);
const PREMIUM = Array.from({ length: 30 }, (_, i) => [i + 1, 150].concat({ 1: ['marco', 'Premium'], 5: ['fondo', 'perfil'],
  7: ['color', 'elegir'], 10: ['titulo', 'Del Pase'] }[i + 1] || ['', '']));
const CFG = { temp: 'prueba', niveles: 30, umbrales: UMB, cola: [1000, 300], diarias: DIARIAS, por_dia: 2, semanales: SEMANALES,
  temporada: TEMPORADA, premios: PREMIOS, publicar: [10, 30], bienvenida: BIENVENIDA,
  especiales: [['halloween', 'Halloween', '', 'fel', 2, 1000, EI, EF]], doble: [[i2, f2, 2]], gracia_desde: W1,
  crew: [300, 5, 10, 60], boost: 20, premium: PREMIUM };
let v = 0;
const ciclo = (extra = {}) => o.paseCiclo(Object.assign({ v: 'v' + (++v), cfg: CFG, sem: [[W1, i1, i2], [W2, i2, f2]],
  miembros: [ANA, BEA, CAMI], hechas: {} }, extra));
const fel = (q, t, ref) => sql.exec("INSERT OR IGNORE INTO pase_log (quien, temp, que, ref, t) VALUES (?, 'prueba', 'fel', ?, ?)",
  q, ref, t);
const hechas = (q) => sql.exec('SELECT sem, tarea, t FROM pase_hecho WHERE quien = ? ORDER BY sem, tarea', q).toArray();
const tienda = (q) => sql.exec('SELECT id, monto FROM tienda WHERE quien = ? ORDER BY id', q).toArray();

try {
  // ── la configuración nueva entra entera, y lo raro se tira ──
  let r = ciclo();
  const C = o.paseDatos().cfg;
  ok(r.ok && C.bienvenida.length === 3 && C.especiales[0][6] === EI && C.especiales[0][7] === EF && C.doble[0][2] === 2
    && C.gracia_desde === W1 && C.crew.join() === '300,5,10,60' && C.boost === 20 && C.premium[0][2] === 'marco'
    && C.xp.bfel === 200 && C.xp.halloween === 1000 && C.xp.crew === 300,
  'la configuración del 25/10: bienvenida, especiales con su ventana, XP doble, gracia, crew, boost y fila premium', JSON.stringify(r));
  ok(o.paseCiclo({ v: 'x1', cfg: Object.assign({}, CFG, { bienvenida: BIENVENIDA.concat([SEMANALES[0]]) }), sem: [], miembros: [],
    hechas: {} }).error && o.paseCiclo({ v: 'x2', cfg: Object.assign({}, CFG, { especiales: [['crew', 'x', '', 'fel', 1, 1, EI, EF]] }),
    sem: [], miembros: [], hechas: {} }).error,
  'un id repetido entre la bienvenida y las semanales, o una Tarea que se llama «crew», no se toma');

  // ── la XP doble: lo cumplido esta semana vale el doble; lo de la anterior, lo de siempre ──
  sql.exec("INSERT INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, 'prueba', ?, 'dias', ?)", DANI, W1, i1 + DIA);
  sql.exec("INSERT INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, 'prueba', ?, 'dias', ?)", DANI, W2, i2 + DIA);
  ok(o.paseXP(DANI, o.paseDatos().cfg) === 500 + 1000, 'la XP doble: la semanal de la semana doble da 1.000, la otra 500');

  // ── la semana de gracia: Ana felicitó 1 la semana pasada y 2 esta; la semanal de la pasada se cumple ahora ──
  fel(ANA, i1 + 2 * DIA, 'a1');
  fel(ANA, EI + H, 'a2');
  fel(ANA, EI + 2 * H, 'a3');
  let p = o.paseDe(ANA);
  const hA = hechas(ANA);
  ok(hA.some((x) => x.sem === W1 && x.tarea === 'felicitar') && !hA.some((x) => x.sem === W2 && x.tarea === 'felicitar')
    && p.gracia && p.gracia.tareas.map((t) => t.id).join() === 'dias',
    'la gracia: lo que hizo esta semana completa la semanal que le faltó la pasada, y paga en SU semana', JSON.stringify(hA));
  // y la especial: dos felicitaciones el martes 27 entre las 6 PM y la medianoche
  ok(hA.some((x) => x.sem === 'e:halloween' && x.tarea === 'halloween') && p.especiales[0].hecha && p.especiales[0].ini === EI,
    'la especial: dos felicitaciones adentro de su ventana la cumplen');
  ok(hA.some((x) => x.sem === 'bien' && x.tarea === 'bfel') && !hA.some((x) => x.tarea === 'bsigue3')
    && p.bienvenida.find((t) => t.id === 'bfel').hecha && !p.bienvenida.find((t) => t.id === 'bvoto').hecha,
  'la bienvenida: «felicita a alguien» cumplida al aparecer; seguir y votar, todavía no');

  // Bea: le falta la semanal de la semana pasada y no hizo nada esta: la gracia se le muestra
  fel(BEA, i1 + DIA, 'b1');
  p = o.paseDe(BEA);
  ok(p.gracia && p.gracia.id === W1 && p.gracia.fin === i2 + 7 * DIA && p.gracia.tareas.some((t) => t.id === 'felicitar'),
    'la página le muestra a Bea la semanal que todavía puede salvar, y hasta cuándo', JSON.stringify(p.gracia));
  // lo de antes de `gracia_desde` no se paga para atrás
  ok(o.paseCiclo({ v: 'g' + v, cfg: Object.assign({}, CFG, { gracia_desde: W2 }), sem: [[W1, i1, i2], [W2, i2, f2]],
    miembros: [ANA, BEA, CAMI], hechas: {} }).ok && !o.paseDe(CAMI).gracia, 'una semana anterior a `gracia_desde`: sin gracia');
  ciclo();

  // ── el premium: Ana recibe el rol; cobra de una vez la fila premium de los niveles que ya pasó ──
  AHORA += 60000;
  const nivelA = o.paseDe(ANA).nivel;
  const antesXP = o.paseXP(ANA, o.paseDatos().cfg);
  r = ciclo({ premium: [ANA] });
  const pagosP = tienda(ANA).filter((x) => /:p\d+$/.test(x.id));
  const bP = sql.exec("SELECT titulo FROM bandeja WHERE quien = ? AND clave = 'pase-premium:prueba'", ANA).toArray();
  ok(nivelA >= 1 && pagosP.length === nivelA && bP.length === 1 && o.paseDe(ANA).premium && o.paseDe(ANA).premium.hasta === null,
    'desbloquear el premium paga ya los ' + nivelA + ' niveles de la fila premium y avisa por la campana',
    JSON.stringify({ nivelA, pagosP, bP }));
  ok(o.paseXP(ANA, o.paseDatos().cfg) === antesXP, 'el +20 % no es para atrás: lo cumplido antes del rol vale lo mismo');
  AHORA += H;
  fel(ANA, AHORA - 1000, 'a4');
  sql.exec("INSERT INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, 'prueba', 'd:2026-10-28', 'felicitar1', ?)", ANA, AHORA);
  ok(o.paseXP(ANA, o.paseDatos().cfg) === antesXP + Math.round(150 * 2 * 1.2),
    'con el premium y en la semana doble: 150 × 2 × 1,2 = 360', o.paseXP(ANA, o.paseDatos().cfg) - antesXP);
  ciclo({ premium: [ANA] });
  ok(tienda(ANA).filter((x) => /:p\d+$/.test(x.id)).length === pagosP.length, 'el mismo rol otra vez no cobra dos veces');
  // le sacan el rol: su XP de ese rato no cambia, pero lo nuevo ya no lleva el +20 %
  o.paseRevisar(ANA);
  const conRol = o.paseXP(ANA, o.paseDatos().cfg);
  AHORA += H;
  ciclo({ premium: [] });
  ok(o.paseDe(ANA).premium.hasta === AHORA && o.paseXP(ANA, o.paseDatos().cfg) === conRol, 'sin el rol: lo ganado se queda',
    JSON.stringify([o.paseDe(ANA).premium, AHORA, o.paseXP(ANA, o.paseDatos().cfg), conRol]));
  ciclo({ premium: [ANA] });
  ok(o.paseDe(ANA).premium.hasta === null && sql.exec("SELECT COUNT(*) AS n FROM bandeja WHERE quien = ? AND clave = 'pase-premium:prueba'",
    ANA).toArray()[0].n === 1, 'y si vuelve, vuelve el +20 % (sin otro aviso)');
  // 🖼️ los marcos: el del nivel 1 entró al inventario al cobrar la fila premium, y se queda aunque le saquen el rol
  sql.exec("INSERT OR IGNORE INTO idk (id, k, t) VALUES (?, 'ana', 1)", ANA);
  ok(o.marcosDe(ANA).tienes.map((x) => x[0]).join() === 'prueba:premium' && o.marcosPublicos().ana
    && o.marcosPublicos().ana[0] === 'prueba:premium' && o.marcosPublicos().ana[1] === 'camiseta' && o.marcosPublicos().ana[2] === 1,
  'el marco Premium entra al inventario de Ana, y su carta lo lleva (camiseta por defecto, serie 1)', JSON.stringify(o.marcosPublicos()));
  ok(o.marcoElige({ quien: ANA, marco: 'prueba:oro', estilo: 'cadena' }).error === 'no lo tienes'
    && o.marcoElige({ quien: ANA, marco: 'prueba:premium', estilo: 'cadena' }).ok && o.marcosPublicos().ana[1] === 'cadena'
    && o.marcoElige({ quien: ANA, marco: 'ninguno', estilo: 'cadena' }).ok && !o.marcosPublicos().ana
    && o.marcoElige({ quien: ANA, marco: '', estilo: 'cadena' }).ok && o.marcosPublicos().ana && A.mejorMarco(['t1:plata', 't1:oro', 't2:premium']) === 't1:oro',
  'elegir: sólo un marco que tengas, el estilo de la Servidor, o «ninguno»; sin elegir, el mejor');
  const pr = o.pasePremios(o.paseDatos().cfg, 8, ANA);
  ok(pr.premium && pr.marco === 'Premium' && !pr.titulo, 'en el nivel 8 con premium: el marco Premium, todavía sin el título');
  ok(A.PASE_COLORES.includes('#29B298') && o.paseColorPoner({ quien: BEA, color: '#29B298' }).error === 'premium',
    'el color premium: sin el premium, no');

  // ── los avisos del Pase: apagados de entrada, se prenden y se apagan ──
  ok(!o.paseDe(BEA).aviso && o.paseAvisoPoner({ quien: BEA, si: true }).si && o.paseDe(BEA).aviso
    && o.paseAvisoPoner({ quien: BEA, si: 'si' }).error, 'los avisos del Pase: apagados hasta que se prenden');

  // ── la crew: Ana, Bea y Cami en «Los del Barrio»; meta = máx(10, 5 × 3) = 15 Tareas en la semana ──
  sql.exec("INSERT INTO crews (id, nombre, norm, creada, t) VALUES ('c1', 'Los del Barrio', 'losdelbarrio', 1, 1)");
  for (const [k, q] of [['ana', ANA], ['bea', BEA], ['cami', CAMI]]) {
    sql.exec("INSERT INTO crew_miembros (k, crew, rol, quien, desde) VALUES (?, 'c1', 'miembro', ?, 1)", k, q);
  }
  const s2 = [W2, i2, f2];
  let c = o.paseCrew(ANA, s2, o.paseDatos());
  ok(c && c.meta === 15 && c.n === 3 && c.hechas < 15, 'la meta de la crew: 15 Tareas entre los tres', JSON.stringify(c));
  for (let j = 0; j < 15; j++) {
    o.sql.exec("INSERT OR IGNORE INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, 'prueba', ?, ?, ?)", CAMI, 'x' + j, 't' + j, i2 + H);
  }
  o.paseRevisar(BEA);
  c = o.paseCrew(ANA, s2, o.paseDatos());
  ok(c.hechas >= 15 && hechas(BEA).some((x) => x.sem === W2 && x.tarea === 'crew') && o.paseDe(BEA).crew.cobrada,
    'la crew llegó: Bea cobra sus 300 XP al aparecer (en la semana doble, 600)');
  ok(o.paseCrew(ANA, s2, o.paseDatos()).hechas === c.hechas, 'la Tarea de la crew no cuenta para la meta de la crew');

  // 💎 el sorteo es para quien todavía no tiene el Premium (01/12/2026): a Ana se le va el rol antes de entrar (lo ganado
  // se queda, pero ya no lo tiene: `hasta` cerrado, como lo lee la página del Pase)
  ciclo({ premium: [] });
  // Ana completa la semana pasada (las dos semanales), para el sorteo
  sql.exec("INSERT OR IGNORE INTO pase_hecho (quien, temp, sem, tarea, t) VALUES (?, 'prueba', ?, 'dias', ?)", ANA, W1, i1 + DIA);
  // ── el sorteo: Dlx lo programa; entrar da 1 + las semanas completas (máx 3); a la hora, uno solo y repetible ──
  o.guardar('ajustes_dueno', { pase_sorteo: A.ajusteValido('pase_sorteo', { id: 'premium-t1', cierra: '2026-10-30T22:00:00Z',
    sorteo: '2026-10-31T00:00:00Z' }) });
  ok(A.ajusteValido('pase_sorteo', { id: 'x y', cierra: '2026-10-30', sorteo: '2026-10-31' }) === undefined
    && A.ajusteValido('pase_sorteo', { id: 'abc', cierra: '2026-11-01', sorteo: '2026-10-31' }) === undefined
    && A.ajusteValido('pase_sorteo', null) === null, 'el ajuste del sorteo: id limpio y cierra antes de sortear');
  // los perfiles de Ana y Bea, como los deja `perfilDe()`: recién buscados (con más de 6 horas los vuelve a pedir a KV)
  sql.exec("INSERT OR IGNORE INTO idk (id, k, t) VALUES (?, 'ana', ?)", ANA, AHORA);
  sql.exec("INSERT INTO idk (id, k, t) VALUES (?, 'bea', ?)", BEA, AHORA);
  // (`sorteoEntrar()` es asíncrona desde el 21/11/2026: busca el perfil de quien entra, `perfilDe()`)
  const eA = await o.sorteoEntrar({ quien: ANA }), eB = await o.sorteoEntrar({ quien: BEA });
  ok(eA.ok && eA.mio === 2 && eB.mio === 1 && eB.sorteo.personas === 2 && eB.sorteo.boletos === 3
    && (await o.sorteoEntrar({ quien: DANI })).error === 'miembro',
  'entrar al sorteo: Ana con 2 boletos (completó la semana pasada), Bea con 1; quien no es del Pase, no', JSON.stringify([eA.mio, eB.mio]));
  ok(await o.sortear(AHORA) === null && !o.sorteoDe('').resultado, 'antes de la hora no se sortea');
  AHORA = Date.parse('2026-10-31T00:00:30Z');
  ok((await o.sorteoEntrar({ quien: CAMI })).error === 'cerrado', 'después del cierre no se entra');
  const g = await o.sortear(AHORA);
  const sd = o.sorteoDe(BEA);
  ok([ANA, BEA].includes(g) && sd.resultado && sd.resultado.personas === 2 && sd.resultado.boletos === 3
    && ['ana', 'bea'].includes(sd.resultado.k) && sd.resultado.yo === (g === BEA) && !JSON.stringify(sd).includes(ANA)
    && await o.sortear(AHORA + 60000) === null,
  'a la hora: un ganador, una sola vez, y lo público dice la clave del perfil, nunca un Discord ID', JSON.stringify(sd));
  // la cuenta es repetible: SHA-256 de «id:lista ordenada» módulo los boletos
  const { createHash } = await import('node:crypto');
  const lista = [ANA + 'x2', BEA + 'x1'].sort().join(',');
  const hex = createHash('sha256').update('premium-t1:' + lista).digest('hex');
  let i = Number(BigInt('0x' + hex) % 3n);
  const esperado = [[ANA, 2], [BEA, 1]].sort((a, b) => (a[0] < b[0] ? -1 : 1)).find(([, n]) => (i < n ? true : ((i -= n), false)))[0];
  ok(sd.resultado.semilla === hex && g === esperado, 'cualquiera puede repetir la cuenta con la semilla y la lista');

  // 🎟️ el rol al ganador lo pone el bot (`sorteoRol()`): sólo con `rol_regalo` en la configuración, una vez, y con
  // Discord caído se reintenta en la vuelta siguiente del vigía
  const antesF = globalThis.fetch;
  const pedidos = [];
  let estado = 500;
  globalThis.fetch = async (u, op = {}) => { pedidos.push([String(u), op.method]); return new Response(null, { status: estado }); };
  o.env.DISCORD_TOKEN = 'x';
  try {
    ok(await o.sorteoRol(AHORA) === 0 && !pedidos.length, 'sin `rol_regalo` en la configuración, no toca Discord');
    CFG.rol_regalo = '1563941336531607575';
    // el rol lo tiene el ganador (es su premio); el otro sigue free, así «Volver a sortear» tiene a quién
    ciclo({ premium: [g] });
    await o.sorteoRol(AHORA);
    const rol0 = o.sorteoDe('').resultado.rol;
    estado = 204;
    await o.sorteoRol(AHORA);
    const n = pedidos.length;
    await o.sorteoRol(AHORA);
    const bG = sql.exec("SELECT titulo FROM bandeja WHERE quien = ? AND clave = 'sorteo:premium-t1'", g).toArray();
    ok(rol0 === 0 && o.sorteoDe('').resultado.rol === 1 && n === 2 && pedidos.length === 2
      && pedidos[1][0].endsWith('/guilds/841017460341604382/members/' + g + '/roles/1563941336531607575') && pedidos[1][1] === 'PUT'
      && bG.length === 1,
    'el bot le pone el rol «Pase Premium» al ganador: reintenta si Discord falla, una sola vez si sale, y le avisa por la campana',
    JSON.stringify({ rol0, pedidos, bG }));
  } finally {
    globalThis.fetch = antesF;
  }

  // ── 🎟️ el sorteo en el Dashboard (12/11/2026): quién entró y los anteriores, por clave; volver a sortear sólo si el
  // ganador ya no está en DRA (`rol` -1), y entonces sale de la lista y el vigía sortea entre los demás ──
  const dv = await o.sorteoDueno({});
  ok(dv.ok && dv.partes.length === 2 && dv.partes.some((p) => p.k === 'ana' && p.b === 2) && dv.hist.length === 1
    && dv.hist[0].id === 'premium-t1' && !JSON.stringify(dv).includes(ANA) && !JSON.stringify(dv).includes(BEA),
  // (hasta el 21/11/2026, con el rol puesto no se rehacía; desde la 7.50 Dlx lo rehace él: ver avisos_prueba.mjs)
  'el Dashboard ve quién entró y con cuántos boletos, por clave y nunca por cuenta', JSON.stringify(dv));
  sql.exec("UPDATE sorteo_res SET rol = -1 WHERE sorteo = 'premium-t1'");
  const rh = await o.sorteoDueno({ accion: 'rehacer' });
  const g2 = await o.sortear(AHORA + 120000);
  ok(rh.rehecho && rh.partes.length === 1 && rh.hist.length === 0 && rh.rehechos.length === 1 && g2 && g2 !== g
    && (await o.sorteoDueno({})).hist[0].k === (g2 === ANA ? 'ana' : 'bea'),
  'si el ganador ya no está en DRA: su resultado va al historial, su boleto sale y el vigía sortea entre los demás',
  JSON.stringify({ rh, g2 }));
  ciclo({ premium: [ANA] });

  // ── 💎 EL SORTEO ES PARA QUIEN TODAVÍA NO TIENE EL PREMIUM (Dlx, 01/12/2026: «que no puedan participar ni ver los sorteos
  // las personas que ya tienen premium… las que sí pueden serían las de free tier»): ni entrar, ni verlo, ni ganarlo ──
  {
    const T2c = AHORA + 2 * DIA, T2s = T2c + H;
    const aj2 = { pase_sorteo: A.ajusteValido('pase_sorteo', { id: 'premium-t2', cierra: new Date(T2c).toISOString(), sorteo: new Date(T2s).toISOString() }) };
    o.guardar('ajustes_dueno', aj2);
    sql.exec("INSERT OR REPLACE INTO idk (id, k, t) VALUES (?, 'cami', ?)", CAMI, AHORA);
    // 🎁 la prueba de 14 días, como la deja `reclamar()` de bot/premium_regalos.js
    const darPrueba = (q, hasta) => {
      sql.exec("INSERT OR REPLACE INTO premium_prueba (quien, temp, desde, hasta, aviso) VALUES (?, 'prueba', ?, ?, 0)", q, AHORA, hasta);
      sql.exec("INSERT OR REPLACE INTO pase_premium (quien, temp, desde, hasta) VALUES (?, 'prueba', ?, ?)", q, AHORA, hasta);
    };
    const sacarPrueba = (q) => {
      sql.exec('DELETE FROM premium_prueba WHERE quien = ?', q);
      sql.exec("DELETE FROM pase_premium WHERE quien = ? AND temp = 'prueba'", q);
    };
    const enT2 = (q) => sql.exec("SELECT 1 AS x FROM sorteo_part WHERE sorteo = 'premium-t2' AND quien = ?", q).toArray().length;
    // con el rol: 403 y el porqué, por la ruta del objeto (la que llama el Worker)
    const rA = await o.fetch(new Request('https://avisos/sorteo-entrar', { method: 'POST', body: JSON.stringify({ quien: ANA }) }));
    const jA = await rA.json();
    ok(rA.status === 403 && jA.error === 'premium' && jA.mensaje === A.SORTEO_SOLO_FREE && /todavía no tiene el Premium/.test(jA.mensaje)
      && !enT2(ANA), 'con el Premium (el rol) no se entra: 403 con el porqué, y no queda anotada', JSON.stringify([rA.status, jA]));
    // la prueba de 14 días también es tener el Premium; vencida, vuelve a free
    darPrueba(CAMI, AHORA + 14 * DIA);
    const eCp = await o.sorteoEntrar({ quien: CAMI });
    const pC = o.paseDe(CAMI).premium;
    ok(pC && pC.prueba && eCp.error === 'premium' && !enT2(CAMI), 'la prueba de 14 días cuenta como Premium: tampoco entra',
      JSON.stringify({ pC, eCp }));
    darPrueba(CAMI, AHORA - 1000);
    const eC2 = await o.sorteoEntrar({ quien: CAMI }), eB2 = await o.sorteoEntrar({ quien: BEA });
    ok(eC2.ok && eB2.ok && eB2.sorteo.id === 'premium-t2' && eB2.sorteo.personas === 2 && enT2(CAMI) && enT2(BEA),
      'free entra: Bea, y Cami con la prueba ya vencida', JSON.stringify({ eC2, eB2 }));
    sacarPrueba(CAMI);
    // lo público: a quien tiene el Premium no se le muestra (la tarjeta, el cuadro del Inicio, el aviso de arriba salen
    // de acá); sin cuenta y free, sí; el dueño, igual (lo maneja desde el Dashboard)
    const pubA = await (await o.fetch(new Request('https://avisos/sorteo', { method: 'POST', body: JSON.stringify({ quien: ANA }) }))).json();
    const vB = o.sorteoDe(BEA), v0 = o.sorteoDe(''), vD = o.sorteoDe(A.DUENO);
    ok(pubA.sorteo === null && pubA.premium === true && vB.sorteo && vB.sorteo.id === 'premium-t2' && !vB.premium && v0.sorteo
      && v0.sorteo.personas === 2 && vD.sorteo && vD.premium === true,
    'lo público: quien tiene el Premium no ve el sorteo; sin cuenta y free sí; el dueño lo ve con su marca', JSON.stringify({ pubA, vB, vD }));
    // el aviso «está abierto» del Dashboard lleva su marca: la página no se lo muestra a quien tiene el Premium
    const av = A.ajusteValido('aviso_web', { texto: 'El sorteo está abierto', hasta: new Date(AHORA + H).toISOString(), sorteo: true });
    const av2 = A.ajusteValido('aviso_web', { texto: 'Otro aviso', hasta: new Date(AHORA + H).toISOString() });
    o.guardar('ajustes_dueno', Object.assign({}, aj2, { aviso_web: av }));
    ok(av.sorteo === true && !('sorteo' in av2) && o.avisoWeb().sorteo === true, 'el aviso del sorteo lleva `sorteo: true`; los demás, no',
      JSON.stringify([av, av2, o.avisoWeb()]));
    // a la hora: quien entró siendo free y ahora tiene el Premium no gana. Se hace que el sorteo lo saque a él primero
    // (la misma cuenta que repite cualquiera) y se lo saltea: queda en el historial con su motivo y su fila no se borra
    const filas2 = sql.exec("SELECT quien, boletos FROM sorteo_part WHERE sorteo = 'premium-t2' ORDER BY quien").toArray();
    const hex2 = createHash('sha256').update('premium-t2:' + filas2.map((p) => p.quien + 'x' + p.boletos).join(',')).digest('hex');
    let i2 = Number(BigInt('0x' + hex2) % BigInt(filas2.reduce((acc, p) => acc + p.boletos, 0)));
    const primero = filas2.find((p) => (i2 < p.boletos ? true : ((i2 -= p.boletos), false))).quien;
    const otro = filas2.find((p) => p.quien !== primero).quien;
    darPrueba(primero, AHORA + 14 * DIA);
    const dvp = await o.sorteoDueno({});
    AHORA = T2s + 30000;
    const g3 = await o.sortear(AHORA);
    const h3 = sql.exec("SELECT ganador, motivo FROM sorteo_hist WHERE sorteo = 'premium-t2'").toArray();
    const sd3 = o.sorteoDe(otro);
    ok(g3 === otro && h3.length === 1 && h3[0].ganador === primero && h3[0].motivo === A.SORTEO_MOTIVO_PREMIUM
      && sql.exec("SELECT COUNT(*) AS n FROM sorteo_part WHERE sorteo = 'premium-t2'").toArray()[0].n === 2
      && dvp.partes.filter((p) => p.prem).length === 1 && sd3.resultado && sd3.resultado.yo && o.sorteoDe(primero).sorteo === null
      && await o.sortear(AHORA + 60000) === null && sql.exec("SELECT COUNT(*) AS n FROM sorteo_hist WHERE sorteo = 'premium-t2'").toArray()[0].n === 1,
    'el sorteo saltea a quien se volvió Premium: gana el otro, el saltado queda en el historial con su motivo y su fila no se borra',
    JSON.stringify({ primero, otro, g3, h3, dvp: dvp.partes }));
    // y si TODOS los que entraron ya tienen el Premium, no se sortea ni se llena el historial minuto a minuto
    const aj3 = { pase_sorteo: A.ajusteValido('pase_sorteo', { id: 'premium-t3', cierra: new Date(AHORA + H).toISOString(), sorteo: new Date(AHORA + 2 * H).toISOString() }) };
    o.guardar('ajustes_dueno', aj3);
    sql.exec("INSERT INTO sorteo_part (sorteo, quien, boletos, t) VALUES ('premium-t3', ?, 1, ?)", primero, AHORA);
    ok(await o.sortear(AHORA + 3 * H) === null && await o.sortear(AHORA + 3 * H + 60000) === null
      && !sql.exec("SELECT 1 AS x FROM sorteo_hist WHERE sorteo = 'premium-t3'").toArray().length
      && !sql.exec("SELECT 1 AS x FROM sorteo_res WHERE sorteo = 'premium-t3'").toArray().length,
    'si todos los que entraron ya tienen el Premium, no se sortea y el historial no se llena');
    sacarPrueba(primero);
    o.guardar('ajustes_dueno', {});
  }

  // ── el fondo: el nivel 5 del perfil, el premium desde su 5, o quien ya lo tenía ──
  sql.exec("INSERT INTO fondos (quien, estado, t) VALUES (?, 'ok', 1)", CAMI);
  ok(A.FONDO_NIVEL === 5 && o.puedeFondo(CAMI).si && !o.puedeFondo(DANI).si, 'el fondo: quien ya lo tenía lo conserva; sin nada, no');

  // ── 👑 el dueño de UL, con todo desbloqueado (Dlx, 25/10/2026) ──
  const Cd = o.paseDatos().cfg;
  const md = o.marcosDe(A.DUENO);
  const elD = o.marcoElige({ quien: A.DUENO, marco: Cd.temp + ':oro', estilo: 'cadena' });
  const prD = o.pasePremios(Cd, 0, A.DUENO);
  ok(!!o.pasePremium(A.DUENO, Cd.temp) && md.tienes.length === A.MARCOS.length && elD.ok && prD.premium && prD.marco
    && prD.titulo === (Cd.premium.filter((p) => p[2] === 'titulo').pop() || [])[3],
  'el dueño: premium siempre, todos los marcos para elegir (también el Embajador de los referidos) y lo del nivel más alto', JSON.stringify({ md, elD, prD }));

  // ── ↩️ el Dashboard (25/10/2026): «Deshacer» vuelve a `null` en todos, y las siglas de 6 letras valen en todos ──
  ok(['campana_pausada', 'en_vivo', 'en_vivo_nivel', 'eventos_discord'].every((k) => A.ajusteValido(k, null) === null)
    && A.ajusteValido('en_vivo', { FVSUND: true }).FVSUND === true && A.ajusteValido('aviso_evento', { sv: { FVSUND: 'chat' } }).sv.FVSUND === 'chat'
    && A.ajusteValido('multiplicadores', { semana: '2026-10-26', sv: { FVSUND: 2 } }).sv.FVSUND === 2,
  'los ajustes del Dashboard: null vuelve a lo de siempre y una sigla de 6 letras no traba el guardado de todos');

  // ── 🏷️ los TAGs: el inventario del ciclo, elegir uno que tienes (o un título del Pase) y de vuelta al ciclo ──
  o.sql.exec("INSERT OR REPLACE INTO idk (id, k, t) VALUES (?, 'bea', 1)", BEA);
  o.tagsCiclo({ temp: 't1', ganados: { bea: { temporada: { '💀 REGICIDA': ['💀 REGICIDA', 't1', 1] } } } });
  const t1 = o.tagElige({ quien: BEA, carta: 'temporada', tag: '💀 REGICIDA' });
  const t2 = o.tagElige({ quien: BEA, carta: 'servidor', tag: '🏛️ PILAR' });
  const t3 = o.tagElige({ quien: BEA, carta: 'pais', tag: 'pase:Pilar de UL' });
  const t4 = o.tagElige({ quien: A.DUENO, carta: 'servidor', tag: '🏛️ PILAR' });
  const titD = o.titulosDe(A.DUENO);
  const t5 = o.tagElige({ quien: A.DUENO, carta: 'pais', tag: 'pase:' + titD[titD.length - 1] });
  const vuelta = o.tagsCiclo({ temp: 't1', ganados: {} });
  ok(t1.ok && t1.elegidos.temporada === '💀 REGICIDA' && t2.error && t3.error && t4.ok && titD.length && t5.ok
    && vuelta.elegidos.bea.temporada === '💀 REGICIDA' && vuelta.elegidos[A.DUENO_K].servidor === '🏛️ PILAR'
    && o.tagElige({ quien: BEA, carta: 'temporada', tag: 'auto' }).ok && !o.tagsMios(BEA).elegidos.temporada,
  'los TAGs: se elige uno que tienes, no uno que no; los títulos del Pase sólo si llegaste (el dueño, todos); «auto» lo saca',
  JSON.stringify({ t1, t2, t3, t4, t5, vuelta }));

  // ── 🔥 las reacciones del Pase premium (13/11/2026, Dlx: «se supone que tengo una de fueguito también pero no está»):
  // 👏 todos; 🔥 y 🎤 con el premium y su nivel; el dueño, todas. Una por persona y publicación: cambiarla la pisa ──
  const PREM_R = PREMIUM.map((p) => (p[0] === 3 ? [3, 150, 'reaccion', '🔥'] : p[0] === 12 ? [12, 150, 'reaccion', '🎤'] : p));
  ciclo({ cfg: Object.assign({}, CFG, { premium: PREM_R }), premium: [ANA] });
  const nA = o.paseNivel(ANA, o.paseDatos().cfg);
  const rD = o.reaccionesDe(A.DUENO), rN = o.reaccionesDe(DANI), rA = o.reaccionesDe(ANA);
  const pub = { id: 'abcdefabcdef', tipo: 'rango', quien: ['Ana'], ks: ['ana'], motivo: 'subir a rango B', t: '2026-10-28T10:00:00Z' };
  const r1 = await (o.aplaudir({ quien: DANI, pub, e: '🔥' })).json();
  const r2 = await (o.aplaudir({ quien: DANI, pub, e: '👏' })).json();
  const r3 = await (o.aplaudir({ quien: A.DUENO, pub, e: '🔥' })).json();
  const r4 = await (o.aplaudir({ quien: A.DUENO, pub, e: '🎤' })).json();
  const cu = o.aplausosCuenta();
  const ex = o.paseExtras(A.DUENO, o.paseDatos().cfg, o.paseDatos(), true, 30, () => new Set());
  ok(rD.join() === '👏,🔥,🎤' && rN.join() === '👏' && rA.join() === (nA >= 12 ? '👏,🔥,🎤' : nA >= 3 ? '👏,🔥' : '👏')
    && r1.error === 'reaccion' && r2.ok && r2.n === 1 && r3.ok && r3.n === 2 && r3.por['🔥'] === 1
    && r4.ok && r4.ya && r4.n === 2 && r4.por['🎤'] === 1 && !r4.por['🔥']
    && cu.n[pub.id] === 2 && cu.e[pub.id]['🎤'] === 1 && !cu.e[pub.id]['👏'] && ex.reacciones.join() === '👏,🔥,🎤',
  'las reacciones: 👏 todos, 🔥 y 🎤 con el premium y su nivel; cambiarla pisa la de antes y la cuenta las separa',
  JSON.stringify({ nA, rD, rN, rA, r1, r2, r3, r4, cu, ex: ex.reacciones }));

  // ── 🏆 el Pase premium de los campeones de liga (Dlx, 15/11/2026): uno por título, en el Inventario, y se usa cuando quiere
  sql.exec("INSERT OR REPLACE INTO idk (id, k, t) VALUES (?, 'cami', 1)", CAMI);
  sql.exec("INSERT OR REPLACE INTO idk (id, k, t) VALUES (?, 'dani', 1)", DANI);
  const VC = { o: 'liga:fmh-x:2026-10-20', k: 'cami', m: 'Campeón de FMH X' };
  const VC2 = { o: 'liga:fmh-x:2026-11-10', k: 'cami', m: 'Campeón de FMH X (temporada 2)' };
  const VD = { o: 'liga:fms-y:2026-10-21', k: 'dani', m: 'Campeón de FMS Y' };
  const bandejaVale = (q) => sql.exec("SELECT clave FROM bandeja WHERE quien = ? AND clave LIKE 'vale:%'", q).toArray().length;
  let rv = ciclo({ premium: [], vales: [VC, VD, { o: 'otra:cosa', k: 'cami' }, { o: 'liga:z:2026-01-01', k: 'NO VALE' }] });
  ok(rv.ok && rv.vales === 2 && o.valesDe(CAMI).vales.length === 1 && o.valesDe(CAMI).vales[0].m === 'Campeón de FMH X'
    && bandejaVale(CAMI) === 1 && bandejaVale(DANI) === 1,
  'cada campeón recibe su Pase en el Inventario y se entera por la campana; lo que no es de una liga, no', JSON.stringify(rv));
  rv = ciclo({ premium: [], vales: [VC, VD] });
  ok(o.valesDe(CAMI).vales.length === 1 && bandejaVale(CAMI) === 1, 'el mismo título no da dos Pases ni avisa dos veces');
  const sinP = o.valesDe(CAMI);
  ok(sinP.miembro && !sinP.premium && sinP.temp === 'prueba' && !sinP.vales[0].usado, 'Cami: miembro, sin premium, su Pase sin usar',
    JSON.stringify(sinP));
  ok(o.valeUsar({ quien: BEA, vale: VC.o }).error === 'no_es_tuyo', 'el Pase de otro no se puede usar');
  ok(o.valeUsar({ quien: DANI, vale: VD.o }).error === 'no_miembro', 'sin ser miembro de DRA (sin Pase) no se usa: se guarda');
  const pagosAntes = tienda(CAMI).length;
  const u = o.valeUsar({ quien: CAMI, vale: VC.o });
  ok(u.ok && u.premium && u.vales[0].usado === 'prueba' && o.paseDe(CAMI).premium && o.paseDe(CAMI).premium.hasta === null
    && tienda(CAMI).length >= pagosAntes,
  'usarlo le prende el premium de esta temporada y cobra la fila premium de los niveles que ya pasó', JSON.stringify(u));
  ciclo({ premium: [ANA], vales: [VC, VD] });
  ok(o.paseDe(CAMI).premium && o.paseDe(CAMI).premium.hasta === null,
    'la cuenta del rol no le cierra el premium que sacó de su Inventario', JSON.stringify(o.paseDe(CAMI).premium));
  ok(o.valeUsar({ quien: CAMI, vale: VC.o }).error === 'usado', 'un Pase usado no se usa dos veces');
  ciclo({ premium: [ANA], vales: [VC, VC2, VD] });
  ok(o.valesDe(CAMI).vales.length === 2 && o.valeUsar({ quien: CAMI, vale: VC2.o }).error === 'ya_premium'
    && !o.valesDe(CAMI).vales.find((x) => x.id === VC2.o).usado,
  'con el premium ya prendido, el segundo título se guarda para otra temporada');

  // ── 🐉 el drop del día del Pase (15/11/2026): uno por día, y el domingo Star si abriste de lunes a sábado ──
  ok(A.semanaDeDia('2026-11-15').join() === '2026-11-09,2026-11-10,2026-11-11,2026-11-12,2026-11-13,2026-11-14,2026-11-15'
    && A.semanaDeDia('2026-11-09')[0] === '2026-11-09', 'la semana de un día va de lunes a domingo', A.semanaDeDia('2026-11-15').join());
  ciclo();
  const lunD = Date.UTC(2026, 10, 9, 18, 0);
  AHORA = lunD;
  let dx1 = o.paseDiaAbrir(ANA);
  ok(dx1.ok && !dx1.star && dx1.rareza >= 0 && dx1.dia.semana[0] && dx1.dia.ya && o.paseDe(ANA).dia.ya, 'el lunes se abre un drop común',
    JSON.stringify(dx1));
  const dx1b = o.paseDiaAbrir(ANA);
  ok(dx1b.ya && dx1b.id === dx1.id && sql.exec("SELECT COUNT(*) AS n FROM drops WHERE quien = ? AND origen LIKE '%pdia:%'", ANA).toArray()[0].n === 1,
    'abrirlo otra vez el mismo día no da otro', JSON.stringify(dx1b));
  ok(o.paseDiaAbrir(DANI).error === 'no_miembro' && o.paseDe(DANI).dia === null, 'quien no es de DRA no lo abre');
  for (let k = 1; k <= 5; k++) { AHORA = lunD + k * DIA; o.paseDiaAbrir(ANA); if (k !== 3) { o.paseDiaAbrir(BEA); } }
  AHORA = lunD + 6 * DIA;
  const dA = o.paseDe(ANA).dia, dB = o.paseDe(BEA).dia;
  ok(dA.i === 6 && dA.star && !dA.ya && !dB.star && !dB.star_semana, 'el domingo: Star para quien abrió los seis, común para quien faltó',
    JSON.stringify([dA, dB]));
  const sx7 = o.paseDiaAbrir(ANA), cx7 = o.paseDiaAbrir(BEA);
  ok(sx7.star && sx7.rareza >= A.STAR_MIN && !cx7.star && sql.exec("SELECT COUNT(*) AS n FROM drops WHERE quien = ? AND origen LIKE 'star:pdia:%'",
    ANA).toArray()[0].n === 1, 'el Star del domingo sale de Vinilo para arriba', JSON.stringify([sx7, cx7]));
  AHORA = lunD + 7 * DIA;
  ok(o.paseDe(ANA).dia.semana.filter(Boolean).length === 0 && o.paseDe(ANA).dia.star_semana, 'el lunes siguiente la semana arranca vacía');

  // ── 🎁 los premios que promete la Liga (22/12/2026, La Apertura): una vez por persona, con su drop y su aviso ──
  const DADO = [{ q: ANA, o: 'prueba-campeon', p: 2300, k: 'star', ti: '🏆 Ganaste', tx: 'x' }, { q: BEA, o: 'prueba-compitio', p: 300, k: '', ti: '🎤 Gracias', tx: 'x' },
    { q: CAMI, o: 'prueba-mucho', p: 99999, k: '', ti: 'no', tx: '' }, { q: CAMI, o: 'prueba-raro', p: 5, k: 'oro', ti: 'no', tx: '' }];
  const plataDe = (q) => sql.exec("SELECT COUNT(*) AS n, COALESCE(SUM(monto), 0) AS s FROM tienda WHERE quien = ? AND id LIKE 'dado:%'", q).toArray()[0];
  ciclo({ dados: DADO }); AHORA += 60000; ciclo({ dados: DADO });
  ok(plataDe(ANA).n === 1 && plataDe(ANA).s === 2300 && plataDe(BEA).s === 300 && plataDe(CAMI).n === 0,
    'un premio especial se paga una vez aunque el ciclo lo repita, y lo mal escrito no se paga', JSON.stringify([plataDe(ANA), plataDe(BEA), plataDe(CAMI)]));
  ok(sql.exec("SELECT COUNT(*) AS n FROM drops WHERE quien = ? AND origen = 'star:merito:prueba-campeon' AND min = 2", ANA).toArray()[0].n === 1
    && sql.exec("SELECT COUNT(*) AS n FROM bandeja WHERE quien = ? AND clave = 'dado:prueba-campeon'", ANA).toArray()[0].n === 1,
  'el campeón recibe un drop épico o mejor, y un solo aviso en la campana');
} finally {
  Date.now = relojReal;
}

if (fallas) {
  console.log(`\n❌ ${fallas} prueba(s) del Pase fallaron (${bien} bien)`);
  process.exit(1);
}
console.log(`✅ el Pase del 25/10: ${bien} pruebas`);
