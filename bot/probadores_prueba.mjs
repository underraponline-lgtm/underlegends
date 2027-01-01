// 🔎 La prueba de los probadores (26/12/2026, bot/probadores.js): vacío y cerrado de fábrica, aceptar es de cada uno, las tareas de a
// una, los topes de lo que se guarda, los resultados de peor a mejor, las sugerencias con su razón, «olvidarme», mudar de cuenta y las
// puertas del Worker: ni un usuario cualquiera ni un Moderador ven la lista ni lo que escribieron. node bot/probadores_prueba.mjs
import * as P from './probadores.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); } else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 700) : '')); }
};
const ANA = '700000000000000001', BEA = '700000000000000002', CIRO = '700000000000000003', DANI = '700000000000000004', EVA = '700000000000000005';
const DIA = 86400000;
const et = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));

// ── lo puro ──
ok(P.esDelPanel(['owner']) && P.esDelPanel(['admin']) && !P.esDelPanel(['moderador', 'asistente']) && !P.esDelPanel([]) && !P.esDelPanel(null), 'sólo Dlx y los admins');
ok(P.DE_FABRICA.length === 8 && new Set(P.DE_FABRICA.map((t) => t.id)).size === 8 && P.DE_FABRICA.every((t) => !t.s || P.SENALES.some((s) => s[0] === t.s)), 'ocho tareas de fábrica, y cada una se comprueba con algo que la página mide');
const publico = JSON.stringify(P.DE_FABRICA);
ok(!/\bjug|[—–]|beta|tester|fricci/i.test(publico) && !/\b(vos|tenés|podés|encontrá|buscá|abrí|mirá)(?![a-zá-ú])/i.test(publico), 'dichas de tú, sin jerga ni rayas largas, «competir» y no «jugar»');
ok(P.diceQueCuesta('la página está muy complicada') && P.diceQueCuesta('no entiendo la web') && !P.diceQueCuesta('la página está linda') && !P.diceQueCuesta('ese beat es difícil'),
  '«le cuesta» pide las dos cosas: que hable de la página y que diga que le cuesta');
const [v1, m1] = P.validarTareas([{ id: 'llave', t: 'Abre una llave cualquiera.', s: 'llave' }, { id: 'llave', t: 'Otra con el mismo id.' }, { t: 'Una tarea nueva <b>.' }], P.DE_FABRICA, 1e12);
ok(!m1 && v1[0].id === 'llave' && new Set(v1.map((x) => x.id)).size === 3 && v1[2].t === 'Una tarea nueva b.', 'el id lo pone el servidor: dos iguales no mezclan sus respuestas', v1);
ok(P.validarTareas([], [])[1] && P.validarTareas([{ t: 'corta' }], [])[1] && P.validarTareas([{ t: 'Una tarea que vale.', s: 'inventada' }], [])[1]
  && P.validarTareas(Array(13).fill({ t: 'Una tarea que vale.' }), [])[1], 'vacía, corta, con una comprobación que no existe o más de doce: no');
const res = P.resultados([{ id: 'a', t: 'A' }, { id: 'b', t: 'B' }, { id: 'c', t: 'C' }],
  [{ tarea: 'a', res: 'si', seg: 10 }, { tarea: 'a', res: 'si', seg: 30 }, { tarea: 'b', res: 'no', seg: 90, pag: 'inicio', quien: 'x' }, { tarea: 'b', res: 'si', seg: 50 }],
  [{ tarea: 'b', tipo: 'trabo', pag: 'inicio', t: 1, tx: 'x', quien: 'x' }, { tarea: 'b', tipo: 'trabo', pag: 'inicio', t: 2, tx: 'y', quien: 'z' }]);
ok(res.map((x) => x.id).join('') === 'bac' && res[0].si === 1 && res[0].no === 1 && res[0].seg === 50 && res[0].pags[0].join() === 'inicio,2' && res[1].seg === 20 && !('quien' in res[0].notas[0]), 'de peor a mejor, la que nadie hizo al final, y en cada página cuánta gente, no cuántas veces', res);

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
else {
  const A = await import('./avisos.js');
  const db = new DatabaseSync(':memory:');
  let escritas = 0, kv = 0;
  const sql = { exec(q, ...ps) {
    const t = String(q).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
    const r = st.run(...ps); escritas += Number(r.changes);
    return { toArray: () => [], rowsWritten: Number(r.changes) };
  } };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
    { KV: { get: async () => null, put: async () => { kv += 1; } } });
  await new Promise((r) => setTimeout(r, 5));
  const pedir = async (ruta, d) => { const r = await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d), headers: { 'content-type': 'application/json' } })); return r.json(); };
  const due = (d) => pedir('dueno-probadores', Object.assign({ roles: ['owner'] }, d));
  const yo = (quien, op, x) => pedir('probador', Object.assign({ quien, op }, x));
  const hoy = et(Date.now()), dia = (n) => et(Date.now() + n * DIA);
  const DIR = [[ANA, 'Ana'], [BEA, 'Bea'], [CIRO, 'Ciro'], [DANI, 'Dani'], [EVA, 'Eva']].map(([id, n]) => ({ k: n.toLowerCase(), n, id, a: {} }));
  o.guardar('roles_dir', { t: 'x', dir: DIR });

  // 🔌 de fábrica
  let r = await due({ op: 'ver' });
  ok(!r.prob.gente.length && r.prob.grupos.every((g) => !g.abierto && !g.desde) && r.prob.tareas.length === 8 && r.prob.fabrica === 1, 'de fábrica: nadie, los tres grupos cerrados y las ocho tareas', r);
  ok(Object.values(r.prob.sug).every((x) => !x.length), 'sin datos, no sugiere a nadie: no inventa', r.prob.sug);
  ok(P.tuyo(o, ANA) === undefined && !P.esProbador(o, ANA) && (await yo(ANA, 'aceptar')).error === 'no', 'quien no está en la lista no ve nada ni puede entrar solo');
  const racha = await pedir('racha', { quien: ANA });
  ok(racha.racha && !('prob' in racha), 'y a la página no le viaja nada de esto');

  // ➕ añadir, y las fechas
  ok((await due({ op: 'sumar', id: '700000000000000099', grupo: 1 })).error && (await due({ op: 'sumar', id: ANA, grupo: 4 })).error, 'sólo gente de la Lista, y un grupo que existe');
  await due({ op: 'sumar', id: ANA, grupo: 1 }); await due({ op: 'sumar', id: BEA, grupo: 1 }); r = await due({ op: 'sumar', id: CIRO, grupo: 2 });
  ok(r.prob.gente.length === 3 && r.prob.gente.every((x) => x.e === 'invitado'), 'añadir no activa nada: quedan como invitados', r.prob.gente);
  ok(P.tuyo(o, ANA).e === 'cerrado' && (await yo(ANA, 'aceptar')).error === 'cerrado', 'con el grupo sin fechas no se puede empezar');
  ok((await due({ op: 'fechas', grupo: 1, desde: hoy, hasta: '' })).error && (await due({ op: 'fechas', grupo: 1, desde: dia(3), hasta: hoy })).error
    && (await due({ op: 'fechas', grupo: 1, desde: '2027-02-31', hasta: '2027-03-02' })).error && (await due({ op: 'fechas', grupo: 1, desde: hoy, hasta: dia(60) })).error, 'fechas a medias, al revés, que no existen o de dos meses: no');
  await due({ op: 'fechas', grupo: 1, desde: hoy, hasta: hoy }); r = await due({ op: 'fechas', grupo: 2, desde: dia(5), hasta: dia(9) });
  ok(r.prob.grupos[0].abierto && !r.prob.grupos[1].abierto && P.tuyo(o, CIRO).d === dia(5), 'un grupo de un solo día está abierto ese día; al que espera se le dice cuándo', r.prob.grupos);

  // ✋ aceptar es de cada uno
  ok(P.tuyo(o, ANA).e === 'invitado' && !P.esProbador(o, ANA), 'abierto e invitado: todavía no es probador');
  r = await yo(ANA, 'aceptar');
  ok(r.prob.e === 'va' && r.prob.i === 1 && r.prob.n === 8 && r.prob.id === 'proximo' && P.esProbador(o, ANA) && !P.esProbador(o, BEA) && !P.esProbador(o, CIRO), 'al aceptar ve su primera tarea, y sólo entonces es probador', r);
  ok((await pedir('racha', { quien: ANA })).prob.t === P.DE_FABRICA[0].t, 'su tarea viaja en el pedido que la página ya hace');

  // 📋 las tareas, de a una
  ok((await yo(ANA, 'si', { tarea: 'llave' })).error === 'otra' && (await yo(ANA, 'trabo', { tarea: 'proximo', tx: ' ' })).error === 'texto', 'una pestaña vieja no contesta otra tarea, y «me trabó» pide texto');
  o.sql.exec('UPDATE prob_gente SET ini = ini - 60000 WHERE quien = ?', ANA);
  const e0 = escritas;
  await yo(ANA, 'trabo', { tarea: 'proximo', pag: 'inicio', tx: 'No sé cuál es <@' + ANA + '> mi servidor' });
  r = await yo(ANA, 'si', { tarea: 'proximo', seg: 9999, pag: 'eventos' });
  ok(r.prob.i === 2 && r.prob.id === 'anotarte', 'contesta y pasa a la siguiente', r);
  ok(escritas - e0 === 3, 'una nota y una respuesta son tres filas', escritas - e0);
  const f1 = o.sql.exec('SELECT * FROM prob_tarea WHERE quien = ?', ANA).toArray()[0];
  ok(f1.seg >= 60 && f1.seg <= 62 && f1.pag === 'eventos', 'el tiempo nunca pasa del que transcurrió de verdad', f1);
  await yo(ANA, 'no', { tarea: 'anotarte', seg: 20, pag: '../r/bea', tx: 'Lo busqué en Socios' });
  const notas = o.sql.exec('SELECT * FROM prob_nota ORDER BY i').toArray();
  ok(notas.length === 2 && notas[0].tx === 'No sé cuál es mi servidor' && notas[1].tipo === 'no' && notas[1].pag === '', 'lo escrito se limpia (ni menciones ni IDs) y una dirección entera no se guarda', notas);
  for (let k = 0; k < 12; k++) await yo(ANA, 'trabo', { tarea: 'llave', tx: 'otra nota ' + k });
  ok(o.sql.exec('SELECT COUNT(*) AS n FROM prob_nota').toArray()[0].n === P.NOTAS_DIA, 'no más de ' + P.NOTAS_DIA + ' notas por persona y día');

  // 👣 lo que la página comprobó sola
  await yo(BEA, 'aceptar');
  await yo(BEA, 'no', { tarea: 'proximo', pag: 'inicio' });
  r = (await due({ op: 'ver' })).prob;
  const t1 = r.res.find((x) => x.id === 'proximo');
  ok(t1.n === 2 && t1.si === 1 && t1.llego === 1 && t1.llego_de === 1 && t1.notas[0].n === 'Ana', 'los resultados: una de dos la logró, y la página vio que llegó', t1);
  ok(r.res[0].id === 'anotarte' && r.res[r.res.length - 1].n === 0, 'la peor arriba, las que nadie hizo abajo', r.res.map((x) => [x.id, x.n]));
  ok((await due({ op: 'ver', g_res: 2 })).prob.res.every((x) => !x.n && !x.notas.length), 'por grupo: el 2 todavía no contestó nada');

  // 🚪 salirse, volver, terminar
  r = await yo(BEA, 'salir');
  ok(r.prob.e === 'salio' && !P.esProbador(o, BEA), 'se sale cuando quiere, y deja de ver lo nuevo');
  r = await yo(BEA, 'aceptar');
  ok(r.prob.e === 'va' && r.prob.i === 2, 'si vuelve, sigue donde estaba');
  ok((await due({ op: 'premio', id: BEA, si: true })).error, 'el premio no se anota antes de terminar');
  o.probFreno.clear();
  for (let k = 0; k < 7; k++) r = await yo(BEA, k % 2 ? 'si' : 'no', { tarea: r.prob.id, seg: 5, pag: 'inicio' });
  ok(r.prob.e === 'listo' && P.esProbador(o, BEA), 'termina también quien no encontró algunas: se premia terminar', r);
  r = (await due({ op: 'ver' })).prob.gente.find((x) => x.id === BEA);
  ok(r.e === 'termino' && r.h === 8 && !r.premio, 'queda como «le toca»: nada se entrega solo', r);
  r = (await due({ op: 'premio', id: BEA, si: true })).prob.gente.find((x) => x.id === BEA);
  ok(r.premio > 0 && !(await due({ op: 'premio', id: BEA })).prob.gente.find((x) => x.id === BEA).premio, '«Ya se lo di» se marca y se deshace');
  const filas = o.sql.exec('SELECT COUNT(*) AS n FROM prob_tarea WHERE quien = ?', BEA).toArray()[0].n + 1;
  ok(filas === 9, 'un probador que hace las ocho en un día: una fila suya y ocho de tareas', filas);

  // ✍️ cambiar las tareas a mitad
  r = await due({ op: 'tareas', tareas: P.DE_FABRICA.slice(1).concat([{ t: 'Encuentra las reglas de la Liga.', s: 'guia' }]) });
  ok(r.prob.tareas.length === 8 && !r.prob.fabrica && P.tuyo(o, ANA).id === 'llave' && P.tuyo(o, BEA).e === 'listo', 'quien terminó, terminó; quien va, sigue en la suya', P.tuyo(o, ANA));
  r = await due({ op: 'fabrica' });
  ok(r.prob.fabrica === 1 && r.prob.res.find((x) => x.id === 'proximo').n === 2, 'volver a las de fábrica trae de nuevo sus respuestas');

  await due({ op: 'fechas', grupo: 1, desde: dia(-4), hasta: dia(-1) });
  ok(P.tuyo(o, ANA).e === 'paso' && !P.esProbador(o, ANA) && (await yo(ANA, 'si', { tarea: 'llave' })).error === 'cerrado' && (await yo(ANA, 'salir')).ok, 'cuando su turno pasa ya no ve nada nuevo ni contesta; salirse, siempre');
  await due({ op: 'fechas', grupo: 1, desde: hoy, hasta: hoy }); await yo(ANA, 'aceptar');

  // 🧯 freno
  o.probFreno.clear();
  for (let k = 0; k < P.TOPE; k++) r = await yo(ANA, 'si', { tarea: 'nada' });
  ok((await yo(ANA, 'si', { tarea: 'llave' })).error === 'espera', 'tocar sin parar tiene un freno');

  // 💡 las sugerencias, con su razón
  for (let k = 0; k < 11; k++) o.sql.exec("INSERT INTO uso (dia, quien, por) VALUES (?, ?, 'web')", dia(-k), DANI);
  for (let k = 0; k < 12; k++) for (const q of [ANA, '996162009412423782']) o.sql.exec("INSERT INTO uso (dia, quien, por) VALUES (?, ?, 'web')", dia(-k), q);
  o.sql.exec("INSERT INTO historia (quien, que, primera) VALUES (?, 'web', ?)", EVA, dia(-6));
  o.sql.exec("INSERT INTO historia (quien, que, primera) VALUES (?, 'web', ?)", DANI, dia(-40));
  o.guardar('chats', { marcados: [{ autor: DANI, t: Date.now() - DIA, texto: 'la página es complicada' }, { autor: EVA, t: Date.now(), texto: 'qué buen evento' }] });
  o.guardar('socio_repre', { FFA: [{ id: EVA, n: 'Eva' }], WOF: [{ id: EVA, n: 'Eva' }], DRA: [{ id: ANA, n: 'Ana' }] });
  let s = (await due({ op: 'ver' })).prob.sug;
  ok(!s.seguido.length && s.cuesta[0].id === DANI && s.cuesta[0].r.seguido === 11, 'cada persona una vez, con todas sus razones: «entró 11 de los últimos 14 días»; ni los que ya están ni los que no son de la Lista', s);
  ok(s.nuevo.length === 1 && s.nuevo[0].id === EVA && s.nuevo[0].r.nuevo === 6 && !s.repre.length && s.nuevo[0].r.repre.join() === 'FFA,WOF', 'quien entró por primera vez hace 6 días, y quien representa', s);
  ok(s.cuesta.length === 1 && s.cuesta[0].r.cuesta.tx, 'quien escribió que la página es complicada', s.cuesta);
  s = (await due({ op: 'ver', roles: ['admin'] })).prob.sug;
  ok(!JSON.stringify(s).match(/seguido":\d|nuevo":\d/) && s.repre.length === 1, 'cuánto entra alguien lo ve sólo Dlx: es lo que promete /privacidad', s);
  ok(s.cuesta.length === 1 && !('tx' in s.cuesta[0].r.cuesta), 'a un admin le llega la razón, no el mensaje');

  // 🗑️ olvidarme, mudar de cuenta, limpiar
  await due({ op: 'sumar', id: EVA, grupo: 1 });
  const mud = await pedir('mudar-cuenta', { viejo: BEA, nuevo: DANI });
  ok(mud.movidas && mud.movidas.prob_tarea === 8 && P.tuyo(o, DANI).e === 'listo' && P.tuyo(o, BEA) === undefined, 'al mudar de cuenta, sus tareas lo siguen', mud);
  await pedir('olvidar', { quien: ANA });
  ok(P.TABLAS_QUIEN.every((t) => !o.sql.exec(`SELECT 1 AS x FROM ${t} WHERE quien = ?`, ANA).toArray().length), 'al olvidar a alguien no queda ni una fila suya');
  P.limpiar(o, Date.now() + (P.GUARDA_DIAS + 1) * DIA);
  ok(P.TABLAS_QUIEN.every((t) => !o.sql.exec(`SELECT 1 AS x FROM ${t}`).toArray().length), 'y a los ' + P.GUARDA_DIAS + ' días se borra solo');
  ok(kv === 0, 'nada de esto toca KV', kv);
  ok((await pedir('dueno-probadores', { op: 'ver', roles: ['moderador'] })).error === 'no' && (await pedir('dueno-probadores', { op: 'ver' })).error === 'no', 'el objeto también mira el rol, no sólo la puerta');

  // 🚪 la versión aparte: cerrada de fábrica, se abre por turnos y sólo la abre Dlx
  const nv = (q, x) => P.veNueva(o, q, Object.assign({ dueno: DANI }, x));
  const abre = (puerta, si = true, rs = ['owner']) => pedir('dueno-probadores', { op: 'nueva', puerta, si, roles: rs });
  ok(nv(DANI) === undefined && nv(ANA, { roles: ['admin'] }) === undefined && !('nueva' in await pedir('racha', { quien: ANA })), 'la versión aparte: de fábrica no la ve nadie, ni Dlx, y no viaja nada');
  ok((await abre('yo', true, ['admin'])).error && (await abre('todos')).error && nv(DANI) === undefined, 'un admin no abre las puertas, y no hay una para todos');
  ok((await abre('yo')).prob.nueva.yo === 1 && nv(DANI) === 1 && nv(ANA, { roles: ['admin'] }) === undefined, 'primero, sólo Dlx');
  await abre('staff');
  ok(nv(ANA, { roles: ['asistente'] }) === 1 && nv(ANA, { roles: [] }) === undefined && nv(ANA) === undefined, 'después, quien tiene un rol del Dashboard');
  const rep = o.leer('socio_repre');
  const ti0 = o.leer('tiers'), eq0 = o.leer('socio_equipo');
  o.guardar('tiers', { servidores: [{ sv: 'FFA', tier: 1, dueno: BEA }] }); o.guardar('socio_equipo', { FFA: [{ id: CIRO, rol: 'asistente' }] });
  const so0 = [(await pedir('racha', { quien: BEA })).nueva, (await pedir('racha', { quien: CIRO })).nueva];
  o.guardar('socio_repre', { FFA: [{ id: EVA, n: 'Eva' }] });
  const ev0 = nv(EVA); await abre('socios');
  ok(ev0 === undefined && nv(EVA) === 1 && nv(CIRO) === undefined, 'al final, los representantes de los socios');
  const so1 = [(await pedir('racha', { quien: BEA })).nueva, (await pedir('racha', { quien: CIRO })).nueva];
  ok(!so0[0] && !so0[1] && so1[0] === 1 && so1[1] === 1, 'y el dueño de un servidor y su staff del panel', [so0, so1]);
  o.guardar('tiers', ti0 || {}); o.guardar('socio_equipo', eq0 || {});
  ok(!(await pedir('racha', { quien: BEA })).nueva, 'quien deja de manejar un servidor, deja de verla');
  await due({ op: 'sumar', id: CIRO, grupo: 3 }); await due({ op: 'fechas', grupo: 3, desde: hoy, hasta: dia(2) }); await abre('probadores');
  const ci0 = nv(CIRO); await yo(CIRO, 'aceptar');
  ok(ci0 === undefined && nv(CIRO) === 1 && (await pedir('racha', { quien: CIRO })).nueva === 1 && nv(CIRO, { ahora: Date.now() + 9 * DIA }) === undefined, 'un beta tester la ve si aceptó y mientras su grupo está abierto');
  // 🐞 lo que falla en la versión aparte
  const rep1 = (quien, x = {}) => pedir('reportar', Object.assign({ quien, llave: 'pagina:crews/manejar', que: 'pagina', texto: 'El botón <b>no</b> hace nada' }, x));
  const fa = await rep1(CIRO), fb = await rep1(CIRO), fc = await rep1(ANA);
  ok(fa.ok && fb.repetido && fb.id === fa.id && fc.error === 'no', 'quien ve la versión aparte cuenta qué falla; repetido es uno, y a quien no la ve no se le guarda', [fa, fb, fc]);
  ok(!o.sql.exec('SELECT 1 AS x FROM reportes').toArray().length && kv === 0, 'no se mezcla con los reportes de las llaves ni va a KV');
  let pasaron = 0, tope = null;
  for (let i = 0; i < 40; i++) { const r = await rep1(CIRO, { texto: 'falla número ' + i }); if (r.ok) pasaron++; else tope = r; }
  ok(pasaron === P.FALLAS_DIA - 1 && tope.error === 'tope', 'hasta ' + P.FALLAS_DIA + ' por día cada quien', [pasaron, tope]);
  const pf = (await due({ op: 'ver' })).prob.fallas, hecha = (await due({ op: 'falla', i: fa.id, si: true })).prob.fallas;
  ok(pf.length === 30 && pf.some((x) => x.ruta === 'crews/manejar' && x.tx === 'El botón bno/b hace nada' && x.n) && hecha[29].i === fa.id && hecha[29].listo > 0, 'salen en el Dashboard con quién, dónde y qué; las resueltas van al final', hecha[29]);
  const vr = (x, id = CIRO) => A.validarReporte(Object.assign({ llave: 'pagina:ligas', que: 'pagina', texto: 'no abre' }, x), id, Date.now());
  ok(vr({}).llave === 'pagina:ligas' && vr({ que: 'otro' }).error === 'que' && vr({ llave: '12' }).error === 'llave' && vr({ llave: 'pagina:<b>' }).error === 'llave'
    && vr({ llave: 'pagina:' + 'x'.repeat(61) }).error === 'llave' && vr({ texto: 'x' }).error === 'texto' && vr({ texto: 'x'.repeat(301) }).error === 'largo', 'la llave `pagina:` sólo vale con `que: pagina`, y al revés');
  await pedir('olvidar', { quien: CIRO });
  ok(!o.sql.exec('SELECT 1 AS x FROM prob_falla').toArray().length, 'y se van con quien pide que lo olviden');
  for (const k of P.PUERTAS) await abre(k, false);
  ok(![ANA, CIRO, DANI, EVA].some((q) => nv(q, { roles: ['owner'] })), 'y se cierran al momento');
  await due({ op: 'quitar', id: CIRO }); await due({ op: 'fechas', grupo: 3 }); o.guardar('socio_repre', rep || {});

  // 🎓 el examen (30/12/2026, bot/examen_probadores.js)
  await due({ op: 'sumar', id: DANI, grupo: 3 }); await due({ op: 'fechas', grupo: 3, desde: hoy, hasta: hoy });
  await yo(DANI, 'aceptar');
  for (const t of P.config(o).tareas) await yo(DANI, 'si', { tarea: t.id });
  ok(P.tuyo(o, DANI).e === 'listo' && !('ex' in P.tuyo(o, DANI)) && (await yo(DANI, 'examen')).error === 'no_va', 'apagado de fábrica: quien termina ve lo de siempre y no puede rendir');
  const PR = Array.from({ length: 14 }, (_, i) => ({ t: 'Pregunta de prueba ' + i, ops: ['buena ' + i, 'mala a', 'mala b', 'mala c'], b: 0 }));
  const exa = (examen, roles) => due({ op: 'examen', examen, roles: roles || ['owner'] });
  ok((await exa({ preguntas: PR.slice(0, 9), si: true })).error && (await exa({ preguntas: [{ t: 'Una sin buena', ops: ['a', 'b'] }] })).error && (await exa({ preguntas: [{ t: 'Dos iguales', ops: ['a', 'A'], b: 0 }] })).error
    && (await exa({ si: true }, ['admin'])).error && (await exa({ pasa: 11 })).error, 'no se prende con pocas preguntas ni lo prende un admin; sin respuesta buena, con opciones iguales o pidiendo más de las que toma, no');
  r = await exa({ preguntas: PR, si: true });
  ok(r.prob.examen.si === 1 && r.prob.examen.preguntas.length === 14 && P.tuyo(o, DANI).ex.e === 'rendir', 'prendido, a quien terminó le toca', r.prob && r.prob.examen);
  ok((await yo(ANA, 'examen')).error === 'no', 'quien no es probador, no');
  // de fábrica, 9 para el Pase y 5 para el Drop. Lo que sigue se prueba con 7, y sin Drop
  ok(r.prob.examen.pasa === 9 && r.prob.examen.drop === 5 && P.tuyo(o, DANI).ex.pasa === 9 && (await exa({ drop: 11 })).error && (await exa({ baul: -1 })).error && (await exa({ puntos: 5000 })).error
    && JSON.stringify(P.tuyo(o, DANI).ex.esc) === '[[9,"premium","baul"],[8,"baul"],[7,"nido"],[5,"star"]]' && P.tuyo(o, DANI).ex.pts === 500, 'con 9 el Pase y un Baúl, con 8 el Baúl, con 7 un Nido, desde 5 un Star Dragon, y 500 Puntos por entregarlo', P.tuyo(o, DANI).ex);
  await exa({ pasa: 7, drop: 0, nido: 0, baul: 0, puntos: 0 });
  ok(JSON.stringify(P.tuyo(o, DANI).ex.esc) === '[[7,"premium"]]', 'los que Dlx apaga no se prometen');
  // 📋 qué le pareció, antes de empezar
  const EN = { gusto: ['lobby', 'tienda'], costo: ['nada'], veloz: ['normal'], vuelve: ['si'], falta: 'Más <b>batallas</b>.' };
  const enc = (q, x) => { o.probFreno = null; return P.responder(o, { quien: q, op: 'encuesta', r: x }); };
  ok(P.tuyo(o, DANI).ex.enc.length === 5 && (await yo(DANI, 'examen')).error === 'encuesta', 'sin contestar qué le pareció, el examen no empieza');
  ok([{}, null, [], { ...EN, gusto: [] }, { ...EN, gusto: ['lobby', 'eventos', 'plazas', 'pase'] }, { ...EN, costo: ['nada', 'lobby'] }, { ...EN, veloz: ['otra'] }, { ...EN, vuelve: ['si', 'si'] }].every((x) => enc(DANI, x).error === 'faltan respuestas'), 'vacía, de más, repetida o con algo que no está: no entra');
  ok(enc(ANA, EN).error === 'no' && enc(DANI, EN).ok && !P.tuyo(o, DANI).ex.enc && enc(DANI, { ...EN, veloz: ['lenta'] }).ok, 'contestada, sigue el examen');
  r = (await due({ op: 'ver' })).prob.encuesta;
  ok(r.n === 1 && r.q.length === 4 && r.q[0].ops.find((x) => x[0] === 'tienda')[2] === 1 && r.q[2].ops.map((x) => x[2]).join() === '0,1,0' && r.tx[0].tx === 'Más bbatallas/b.' && r.tx[0].n === 'Dani', 'el Dashboard la suma, y la primera es la que vale', r);
  // el día que abre
  r = await exa({ abre: '2099-01-03' });
  ok(!r.error && P.tuyo(o, DANI).ex.e === 'pronto' && P.tuyo(o, DANI).ex.d === '2099-01-03' && (await yo(DANI, 'examen')).error === 'no_va' && (await exa({ abre: '2027-13-40' })).error, 'antes del día que abre se ve cuándo es y no se rinde; un día que no existe, no');
  await exa({ abre: '' });
  ok(JSON.stringify(P.tuyo(o, DANI).ex.s) === '[15,15]', 'y dice entre cuántos segundos tiene cada una', P.tuyo(o, DANI).ex);
  // ⏱️ una a la vez, con su reloj. `T` es la hora de la prueba: el mediodía de hoy. Con la hora de verdad, después de las 11 PM el examen
  // (dura más de una hora) terminaba al día siguiente y «mañana» era el mismo día (rojo en GitHub el 31/12/2026, 11:57 PM)
  const T0 = Date.parse(hoy + 'T17:00:00Z');
  let T = T0;
  const pide = (op, r2) => { const j = P.responder(o, { quien: DANI, op, r: r2 }, T); o.probFreno = null; return Object.assign({ er: j.error || '' }, (j.prob || {}).ex); };
  const cual = (e, bien) => { const b = e.x.ops.findIndex((y) => y.startsWith('buena')); return bien ? b : (b + 1) % 4; };
  let e = pide('examen');
  ok(e.e === 'va' && e.i === 0 && e.n === 10 && e.s === 15 && e.q === 15000 && e.x.ops.length === 4 && !/"b":|"id":|"xs":/.test(JSON.stringify(e)), 'empieza con una sola pregunta y su tiempo, sin decir cuál es la buena', e);
  const t0 = e.x.t; T += 5000; e = pide('examen');
  ok(e.x.t === t0 && e.q === 10000, 'cerrar y volver no para el reloj: la misma pregunta con lo que le queda', e);
  ok(pide('responder', [0]).er === 'faltan respuestas' && pide('responder', [0, 9]).er === 'faltan respuestas' && pide('responder', [3, 0]).er === 'otra' && P.tuyo(o, DANI, T).ex.i === 0, 'una opción que no existe o de otra pregunta no se anota');
  const vistas = new Set([t0]), donde = new Set([cual(e, 1)]);
  e = pide('responder', [0, cual(e, 1)]);
  ok(e.i === 1 && e.q === 15000 && !vistas.has(e.x.t), 'al contestar llega la siguiente con su reloj entero', e);
  T += 15000 + 7000; vistas.add(e.x.t);
  ok(P.tuyo(o, DANI, T).ex.tarde === 1 && P.tuyo(o, DANI, T).ex.i === 2 && !P.tuyo(o, DANI, T).ex.x && pide('responder', [1, 0]).er === 'otra', 'vencida: ya no se contesta, y la siguiente espera sin mostrarse');
  T += 3600000; e = pide('examen');
  ok(e.i === 2 && e.q === 15000 && e.x, 'y empieza recién cuando la pide', e);
  T += 15000; vistas.add(e.x.t); e = pide('responder', [2, cual(e, 1), 1]);
  ok(e.er === '' && e.i === 3 && e.tarde === 1 && !e.x, 'lo que mandó el reloj al llegar a cero cuenta, y espera', e);
  e = pide('examen'); vistas.add(e.x.t); e = pide('responder', [3, -1, 1]); e = pide('examen');
  // va 2 bien de 4: con cuatro más llega a seis
  for (let i = 4; i < 10; i++) { vistas.add(e.x.t); donde.add(cual(e, 1)); e = pide('responder', [i, cual(e, i < 8)]); }
  ok(e.e === 'manana' && e.bien === 6 && e.n === 10 && pide('examen').er === 'no_va' && pide('responder', [9, 0]).er === 'no_va', 'con seis no pasa, y ni repite hoy ni corrige lo ya contestado', e);
  ok(vistas.size === 10 && donde.size > 1, 'diez distintas y con las opciones mezcladas', [vistas.size, [...donde]]);
  const vales = () => o.sql.exec("SELECT * FROM premium_vale WHERE origen LIKE 'examen:%'").toArray();
  const man = T0 + DIA;
  ok(!vales().length && P.tuyo(o, DANI, man).ex.e === 'rendir' && P.tuyo(o, DANI, man + 6 * DIA).e === 'paso', 'mañana puede otra vez aunque su grupo ya cerró; una semana después, no');
  T = man; e = pide('examen'); const it = e.intento; let nuevas = 0;
  for (let i = 0; i < 9; i++) { if (!vistas.has(e.x.t)) nuevas += 1; e = pide('responder', [i, cual(e, i < 7)]); }
  if (!vistas.has(e.x.t)) nuevas += 1;
  // la última se vence con la página cerrada: se corrige cuando vuelve
  T += 60000;
  ok(P.tuyo(o, DANI, T).ex.i === 10 && P.tuyo(o, DANI, T).ex.tarde === 1, 'la última vencida: no hay más', P.tuyo(o, DANI, T).ex);
  const ex = pide('examen');
  ok(it === 2 && nuevas === 4, 'el segundo trae primero las que no le tocaron', nuevas);
  const v = vales();
  ok(ex.e === 'paso' && ex.bien === 7 && v.length === 1 && v[0].k === 'dani' && !v[0].usado_por, 'con siete pasa y el Premium queda en su Inventario, sin gastar', [ex, v]);
  const pe = (await due({ op: 'ver' })).prob, gd = pe.gente.find((x) => x.id === DANI);
  ok(gd.ex.paso === 1 && gd.ex.intento === 2 && gd.premio > 0 && pe.examen.preguntas.reduce((a, x) => a + x.mal, 0) === 7 && pe.examen.preguntas[0].s === 15, 'el Dashboard ve quién pasó, en qué pregunta falla la gente y cuánto tiempo tiene cada una', [gd, pe.examen.preguntas.map((x) => x.mal)]);
  await due({ op: 'quitar', id: DANI });
  ok(!o.sql.exec('SELECT 1 AS x FROM prob_examen').toArray().length && !o.sql.exec('SELECT 1 AS x FROM prob_encuesta').toArray().length && vales().length === 1, 'al quitarlo se va su examen y no su premio');
  await exa({ si: false }); await due({ op: 'fechas', grupo: 3 });

  // 📣 LA PRUEBA ABIERTA A TODOS (30/12/2026): entra solo quien está verificado, el Premium es para los primeros que pasan, y la prende Dlx
  {
  const GENTE = Array.from({ length: 4 }, (_, i) => ['71000000000000000' + i, 'Solo' + i]), SIN = '720000000000000001';
  o.guardar('roles_dir', { t: 'x', dir: DIR.concat(GENTE.map(([id, n]) => ({ k: n.toLowerCase(), n, id, a: {} }))) });
  const [G0, G1, G2, G3] = GENTE.map((x) => x[0]), pb = (x, roles) => due({ op: 'publica', publica: x, roles: roles || ['owner'] });
  ok(P.tuyo(o, G0) === undefined && (await yo(G0, 'aceptar')).error === 'no', 'abierta a todos: apagada de fábrica, no le viaja nada a nadie');
  ok((await pb({ si: true, hasta: hoy }, ['admin'])).error && (await pb({ si: true })).error && (await pb({ hasta: dia(-1) })).error && (await pb({ hasta: dia(80) })).error && (await pb({ premios: 99 })).error, 'no la abre un admin, ni sin último día, ni con uno pasado o de meses');
  await due({ op: 'nueva', puerta: 'probadores', si: false });
  r = await pb({ si: true, hasta: hoy, premios: 1 });
  ok(r.prob.nueva.probadores === 1 && r.prob.examen.cierra === hoy, 'y la página nueva para quien acepta; el examen cierra el mismo día', r.prob && r.prob.nueva);
  ok(!r.error && r.prob.publica.si === 1 && r.prob.publica.abierto && r.prob.publica.quedan === 1 && r.prob.examen.si === 1, 'al abrirla se prende también el examen: sin él no habría cómo ganarse el Premium', r.prob && r.prob.publica);
  ok(P.tuyo(o, G0).pub === 1 && P.tuyo(o, G0).quedan === 1 && P.tuyo(o, SIN).e === 'sinver' && (await yo(SIN, 'aceptar')).error === 'sinver', 'el verificado ve la invitación; quien no lo está, que falta eso');
  ok((await yo(G0, 'si')).error === 'no' && !o.sql.exec('SELECT 1 AS x FROM prob_gente WHERE quien = ?', G0).toArray().length, 'verla no anota a nadie: hasta que acepta no hay nada suyo');
  r = await yo(G0, 'aceptar');
  ok(r.ok && r.nueva === 1 && r.prob.e === 'va' && 's' in r.prob && P.esProbador(o, G0) && P.veNueva(o, G0) === 1, 'al aceptar entra solo y ya le toca la página nueva', r);
  await due({ op: 'nueva', puerta: 'probadores', si: false });
  const rinde = async (q, bien) => {
    for (const t of P.config(o).tareas) await yo(q, 'si', { tarea: t.id });
    const p2 = (op, r2) => { const j = P.responder(o, { quien: q, op, r: r2 }); o.probFreno = null; return (j.prob || {}).ex; };
    enc(q, EN);
    let f = p2('examen');
    for (let i = 0; i < 10; i++) f = p2('responder', [i, cual(f, i < bien)]);
    return f;
  };
  await yo(G1, 'aceptar'); await yo(G2, 'aceptar');
  // G1 lo tiene abierto cuando se reparte el último
  for (const t of P.config(o).tareas) await yo(G1, 'si', { tarea: t.id });
  enc(G1, EN); o.probFreno = null; await yo(G1, 'examen');
  const x0 = await rinde(G0, 7), nVal = vales().length;
  ok(x0.e === 'paso' && !x0.sin && P.publica(o).dados === 1 && P.publica(o).quedan === 0 && nVal === 2, 'el primero que pasa se lleva el Premium y se descuenta', [x0, P.publica(o), nVal]);
  ok(P.tuyo(o, G3) === undefined && (await yo(G3, 'aceptar')).error === 'cerrado', 'sin Premium por dar, no se invita a nadie más');
  let f1 = P.tuyo(o, G1).ex;
  for (let i = 0; i < 10; i++) { o.probFreno = null; f1 = (await yo(G1, 'responder', { r: [i, cual(f1, true)] })).prob.ex; }
  ok(f1.e === 'paso' && f1.sin === 1 && vales().length === 2, 'quien lo tenía empezado y pasa después: se le dice que ya se repartieron', f1);
  o.probFreno = null; for (const t of P.config(o).tareas) await yo(G2, 'si', { tarea: t.id });
  ok(P.tuyo(o, G2).ex.e === 'agotado' && (await yo(G2, 'examen')).ok !== true, 'y a quien termina las tareas tarde no se le promete uno', P.tuyo(o, G2));
  // a los que invitó Dlx se les da siempre, y a quien ya lo tiene no se le pide el examen
  await due({ op: 'fechas', grupo: 1, desde: hoy, hasta: hoy }); await due({ op: 'sumar', id: EVA, grupo: 1 }); await yo(EVA, 'aceptar');
  const x1 = await rinde(EVA, 8);
  ok(x1.e === 'paso' && !x1.sin && vales().length === 3 && P.publica(o).dados === 1, 'al invitado se le da igual, y no gasta de los de todos', [x1, P.publica(o)]);
  await due({ op: 'sumar', id: DANI, grupo: 1 }); await yo(DANI, 'aceptar'); o.probFreno = null;
  for (const t of P.config(o).tareas) await yo(DANI, 'si', { tarea: t.id });
  const antesP = P.tuyo(o, DANI).ex.e; await due({ op: 'premio', id: DANI, si: true });
  ok(antesP === 'rendir' && !('ex' in P.tuyo(o, DANI)), 'con el premio ya dado, no se le pide el examen');
  // 💬 el comentario del final: opcional, uno por persona, y sólo de quien terminó
  o.probFreno = null;
  ok((await yo(G0, 'comentar', { tx: 'a' })).error === 'texto' && (await yo(G0, 'comentar', { tx: 'Me costó encontrar la llave.' })).ok && (await yo(G0, 'comentar', { tx: 'La llave, más arriba.' })).ok, 'el comentario del final entra, y se puede cambiar');
  r = await due({ op: 'ver' });
  ok(r.prob.finales.length === 1 && r.prob.finales[0].tx === 'La llave, más arriba.' && r.prob.finales[0].n === 'Solo0' && r.prob.publica.n === 3, 'y se lee en el Dashboard, el último de cada uno', r.prob.finales);
  // 🪜 la escalera: uno por escalón, también a quien pasa
  const drops = (q) => o.sql.exec("SELECT origen, min FROM drops WHERE quien = ? AND origen LIKE '%examen%'", q).toArray();
  await pb({ premios: 0 });
  ok(P.tuyo(o, G3).pub === 1 && !('quedan' in P.tuyo(o, G3)) && P.tuyo(o, G3).hasta === hoy, 'sin tope: se vuelve a invitar, y no dice que queden', P.tuyo(o, G3));
  await exa({ pasa: 9, drop: 5, nido: 7, baul: 8, puntos: 500 }); o.probFreno = null; await yo(G3, 'aceptar');
  const d5 = await rinde(G3, 5);
  ok(d5.e === 'no' && d5.dio === 'star' && drops(G3).length === 1 && drops(G3)[0].min === 2 && drops(G3)[0].origen === 'star:examen' && !vales().some((x) => x.k === 'solo3'), 'con cinco: un Star Dragon y no el Pase', [d5, drops(G3)]);
  await exa({ cierra: '' });
  const m2 = Date.now() + 86400000, p3 = (op, r2) => { const j = P.responder(o, { quien: G3, op, r: r2 }, m2); o.probFreno = null; return (j.prob || {}).ex; };
  let g3 = p3('examen'); for (let i = 0; i < 10; i++) g3 = p3('responder', [i, cual(g3, i < 9)]);
  ok(g3.e === 'paso' && g3.bien === 9 && g3.dio === 'baul' && drops(G3).map((x) => x.origen).join() === 'star:examen,cofre5:2:examen' && vales().some((x) => x.k === 'solo3'), 'al otro día, con nueve: el Pase y el Baúl, que es de un escalón más alto', [g3, drops(G3)]);
  // 📅 el último día para rendirlo
  await due({ op: 'premio', id: DANI, si: false });
  ok((await exa({ abre: dia(2), cierra: hoy })).error, 'no puede cerrar antes de abrir');
  await exa({ cierra: hoy });
  const tarde = Date.now() + DIA + 30 * 60000;
  ok(P.tuyo(o, DANI).ex.e === 'rendir' && P.tuyo(o, DANI, tarde).e === 'paso' && P.responder(o, { quien: DANI, op: 'examen' }, tarde).error === 'no_va', 'el último día se rinde y al otro ya no', P.tuyo(o, DANI, tarde));
  o.probFreno = null; const x2 = await rinde(DANI, 3);
  const pdt = (q) => o.sql.exec("SELECT monto FROM tienda WHERE quien = ? AND id LIKE 'examen:%'", q).toArray().map((x) => x.monto).join();
  ok(x2.dio === 'puntos' && x2.pts === 500 && pdt(DANI) === '500' && !drops(DANI).length, 'con tres: los Puntos por entregarlo', [x2, pdt(DANI)]);
  // el segundo intento da otro sólo si sube de escalón
  await exa({ cierra: '' });
  const m3 = Date.now() + DIA, otro = (bien) => { const p4 = (op, r2) => { const j = P.responder(o, { quien: DANI, op, r: r2 }, m3); o.probFreno = null; return (j.prob || {}).ex; }; let f = p4('examen'); for (let i = 0; i < 10; i++) f = p4('responder', [i, cual(f, i < bien)]); return f; };
  const x3 = otro(2);
  ok(x3.e === 'no' && !x3.dio && pdt(DANI) === '500', 'otra vez con menos de cinco: no paga dos veces', [x3, pdt(DANI)]);
  o.sql.exec('DELETE FROM prob_examen WHERE quien = ? AND intento = 2', DANI);
  const x4 = otro(7);
  ok(x4.dio === 'nido' && drops(DANI).map((x) => x.origen).join() === 'nido:examen' && A.tipoDrop('nido:examen') === 'nido' && A.cofreDe('cofre5:2:examen') === 2, 'y con siete sube: un Nido', [x4, drops(DANI)]);
  ok(x2.e === 'no' && x2.ult === 1, 'si no pasa el último día, no se le promete uno mañana', x2);
  await exa({ cierra: '', si: false });
  await pb({ si: false });
  ok(P.tuyo(o, '710000000000000009') === undefined && P.tuyo(o, G2).e === 'listo', 'apagarla no saca a quien ya entró');
  for (const q of [G0, G1, G2, G3, DANI, EVA]) await due({ op: 'quitar', id: q });
  await due({ op: 'fechas', grupo: 1 }); o.guardar('roles_dir', { t: 'x', dir: DIR });
  }
  const pub = (await import('node:fs')).readFileSync(new URL('./examen_probadores.js', import.meta.url), 'utf8');
  ok(!/ops: \['/.test(pub), '🔒 ni una pregunta en el código: el repo es público');

  // 🌐 las puertas del Worker
  const llego = [];
  let quien = ANA, roles = [];
  const env = { DISCORD_TOKEN: 'x'.repeat(30), AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
    const x = String(u);
    if (x.endsWith('/sesion/quien')) return new Response(JSON.stringify({ quien }));
    if (x.endsWith('/rol-de')) return new Response(JSON.stringify({ roles, tabla: { probadores: ['moderador'], ajustes: ['moderador'] } }));
    if (x.endsWith('/uso')) return new Response('{"ok":true}');
    llego.push([x, JSON.parse(op.body)]);
    return new Response('{"ok":true}');
  } }) } };
  const puerta = async (ruta, cuerpo, h) => { const y = await A.rutaAvisos(new Request('https://x' + ruta, { method: 'POST', body: JSON.stringify(cuerpo), headers: h || {} }), env, ruta); return [y.status, await y.text()]; };
  const ses = { 'x-lg-ses': 'b'.repeat(40) }, D = '/avisos/dueno/probadores', U = '/avisos/probador';
  const e1 = [(await puerta(D, { op: 'ver' }))[0], (await puerta(D, { op: 'x' }, ses))[0]];
  for (const x of [[], ['asistente'], ['moderador']]) { roles = x; const y = await puerta(D, { op: 'ver', roles: ['owner'] }, ses); e1.push(y[0]); if (y[1] !== '{"error":"no"}') e1.push(y[1]); }
  ok(e1.join() === '401,400,403,403,403' && !llego.length, 'sin sesión 401; un usuario común, un Asistente y un Moderador, 403 aunque pidan ser owner: no llega nada al objeto', e1);
  roles = ['admin'];
  const e2 = await puerta(D, { op: 'ver', roles: ['owner'], por: 'yo' }, ses);
  ok(e2[0] === 200 && llego[0][1].roles.join() === 'admin', 'un admin pasa, con el rol que dice el servidor', llego);
  llego.length = 0; roles = [];
  const e3 = [(await puerta(U, { op: 'aceptar' }))[0], (await puerta(U, { op: 'ver' }, ses))[0], (await puerta(U, { op: 'sumar', id: ANA, grupo: 1 }, ses))[0], (await puerta(U, { op: 'si', quien: BEA, tarea: 'llave' }, ses))[0]];
  ok(e3.join() === '401,400,400,200' && llego.length === 1 && llego[0][1].quien === ANA, 'lo del probador: con sesión, sobre lo suyo, y sin nada del Dashboard', [e3, llego]);
  const fs = await import('node:fs');
  const w = fs.readFileSync(new URL('./paginas/_worker.js', import.meta.url), 'utf8'), dep = fs.readFileSync(new URL('./desplegar.py', import.meta.url), 'utf8');
  ok(/'\/api\/avisos\/dueno\/probadores': 'POST'/.test(w) && /'\/api\/avisos\/probador': 'POST'/.test(w) && /'probadores\.js'/.test(dep) && /'examen_probadores\.js'/.test(dep) && /'encuesta_probadores\.js'/.test(dep), 'la página llega a las dos rutas y el desplegador sube el módulo');
}
console.log(fallas ? '🔴 probadores_prueba: ' + fallas + ' mal, ' + bien + ' bien' : '✅ probadores_prueba: ' + bien + ' bien');
process.exit(fallas ? 1 : 0);
