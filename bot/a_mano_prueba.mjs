// ✋ La prueba de «A mano» (01/12/2026, Dlx: «algo que añadamos manualmente cosas nuevas sin la necesidad de activar
// todo ese sistema»): lo que vale (`validarAMano()`), el objeto de verdad sobre SQLite de Node —crear, la lista,
// cancelar, lo que lee el ciclo y lo que avisa, los Puntos al toque y una sola vez, los topes— y las puertas del Worker:
// sólo el owner pide, y lo del ciclo sólo con su clave. node bot/a_mano_prueba.mjs
import * as A from './avisos.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 500) : '')); }
};

const ANA = '111111111111111111', BEA = '222222222222222222', OTRO = '999999999999999999';
const DIR = [{ id: ANA, k: 'ana', n: 'Ana 🇦🇷' }, { id: BEA, k: 'bea', n: 'Bea' }];

// ── lo puro ──
const v = (x, opc) => A.validarAMano(Object.assign({ id: ANA, motivo: 'por la gala' }, x), DIR, opc);
ok(v({ tipo: 'robar' }).error && A.validarAMano({ tipo: 'pdt', id: ANA, motivo: 'xxx', cantidad: 5 }, [], {}).error === 'el ciclo todavía no mandó la lista de la gente',
  'un tipo que no existe no vale; sin el directorio del ciclo, nada');
ok(v({ tipo: 'pdt', cantidad: 5, id: OTRO }).error && v({ tipo: 'pdt', cantidad: 5, id: 'abc' }).error,
  'sólo alguien de la Lista con Discord');
ok(v({ tipo: 'pdt', cantidad: 5, motivo: '  a ' }).error === 'escribe el motivo: queda anotado', 'el motivo es obligatorio');
ok(v({ tipo: 'pdt', cantidad: 0 }).error && v({ tipo: 'pdt', cantidad: 100001 }).error && v({ tipo: 'pdt', cantidad: 2.5 }).error
  && v({ tipo: 'pdt', cantidad: -50 }).error && v({ tipo: 'pdt', cantidad: 'mil' }).error,
  'los Puntos: de 1 a 100.000, enteros y nunca negativos');
const p1 = v({ tipo: 'pdt', cantidad: '100000', motivo: 'línea\u0007 uno\n\n dos' });
ok(p1.tipo === 'pdt' && p1.datos.cantidad === 100000 && p1.datos.k === 'ana' && p1.datos.n === 'Ana 🇦🇷' && p1.datos.motivo === 'línea uno dos',
  'un pedido que vale: la clave y el nombre salen del directorio, el motivo sin caracteres raros', JSON.stringify(p1));
ok(v({ tipo: 'insignia', insignia: 'Campeón!' }).error && v({ tipo: 'insignia', insignia: 'campeon' }).datos.insignia === 'campeon'
  && v({ tipo: 'insignia', insignia: 'inventada' }, { insignias: ['campeon'] }).error === 'esa insignia no está en el catálogo',
  'la insignia: con forma de id, y del catálogo cuando el ciclo ya lo mandó');
ok(v({ tipo: 'pais', cc: 'VE' }).datos.cc === 've' && v({ tipo: 'pais', cc: 'xyz' }).error
  && v({ tipo: 'pais', cc: 'zz' }, { paises: [['ve', 'Venezuela']] }).error,
  'el país: dos letras, y uno que la Lista conozca');
ok(v({ tipo: 'renombrar', nuevo: 'Ana 🇦🇷' }).error === 'ya se llama así' && v({ tipo: 'renombrar', nuevo: 'Anita 🇻🇪' }).datos.nuevo === 'Anita'
  && v({ tipo: 'renombrar', nuevo: '<@123>' }).error && v({ tipo: 'renombrar', nuevo: 'x' }).error,
  'renombrar: sin la bandera (la pone el ciclo, la de su país), sin menciones, y no al mismo nombre');
const opcM = { mes: [['2026-10', 'FRZ', ['rapero', 'staff']]] };
ok(v({ tipo: 'mes', mes: '2026-10', sv: 'FRZ', cat: 'rapero' }, opcM).datos.sv === 'FRZ'
  && v({ tipo: 'mes', mes: '2026-10', sv: 'FRZ', cat: 'revelacion' }, opcM).error === 'ese premio no existe o el mes todavía no cerró'
  && v({ tipo: 'mes', mes: '2026-13', sv: 'FRZ', cat: 'rapero' }).error && v({ tipo: 'mes', mes: '2026-10', sv: 'FRZ', cat: 'batalla' }).error,
  'los MES AWARDS: un premio de servidor que existe y cerró; la batalla no');
// ✋ los Puntos de Temporada (01/12/2026): un evento de la temporada y de -20.000 a 20.000, nunca 0
const opcE = { eventos: [[593, 'PANDILLAS', 'FFA', '08/11']] };
const pt = v({ tipo: 'puntos', ev: '593', puntos: '312', motivo: 'pasó con su equipo y no siguió (auditoría de pandillas)' }, opcE);
ok(pt.tipo === 'puntos' && pt.datos.ev === 593 && pt.datos.puntos === 312 && pt.datos.n === 'Ana 🇦🇷'
  && v({ tipo: 'puntos', ev: 593, puntos: -20000 }, opcE).datos.puntos === -20000 && v({ tipo: 'puntos', ev: 600, puntos: 5 }).datos.ev === 600,
'los Puntos de Temporada: el evento y los puntos como números, también para restar; sin la lista del ciclo, sólo la forma', JSON.stringify(pt));
ok(v({ tipo: 'puntos', ev: 593, puntos: 0 }, opcE).error && v({ tipo: 'puntos', ev: 593, puntos: 20001 }, opcE).error
  && v({ tipo: 'puntos', ev: 593, puntos: -20001 }, opcE).error && v({ tipo: 'puntos', ev: 593, puntos: 2.5 }, opcE).error
  && v({ tipo: 'puntos', ev: 593, puntos: '' }, opcE).error && v({ tipo: 'puntos', ev: 593 }, opcE).error
  && /^los puntos van de -20/.test(v({ tipo: 'puntos', ev: 593, puntos: 0 }, opcE).error),
'los puntos: enteros, nunca 0 y no más de ' + A.A_MANO_PUNTOS_MAX + ' para ningún lado');
ok(v({ tipo: 'puntos', ev: 594, puntos: 5 }, opcE).error === 'ese evento no está en la temporada' && v({ tipo: 'puntos', ev: 'x', puntos: 5 }).error
  && v({ tipo: 'puntos', ev: 0, puntos: 5 }).error && v({ tipo: 'puntos', ev: 593, puntos: 5, motivo: '' }, opcE).error === 'escribe el motivo: queda anotado',
'el evento tiene que existir (cuando el ciclo ya mandó la lista), y el motivo es obligatorio');
ok(!('roles' in A.PERMISOS && A.PERMISOS_EDITABLES.includes('a_mano')) && !A.PERMISOS.a_mano,
  '«A mano» no es un permiso de la tabla: no se le puede dar a nadie');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
} else {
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
    { KV: { get: async () => null } });
  await new Promise((r) => setTimeout(r, 5));
  const pedir = (x) => o.duenoAMano(Object.assign({ op: 'crear', por: A.DUENO, motivo: 'lo pidió Dlx' }, x));
  const tienda = (q) => sql.exec('SELECT id, monto FROM tienda WHERE quien = ?', q).toArray();
  const fila = (id) => sql.exec('SELECT * FROM a_mano WHERE id = ?', id).toArray()[0];

  ok(pedir({ tipo: 'pdt', id: ANA, cantidad: 500 }).error === 'el ciclo todavía no mandó la lista de la gente', 'sin el directorio, no se pide nada');
  o.rolesEstados({ dir: DIR });

  // 💰 los Puntos, al toque y una sola vez
  const antes = o.saldo(ANA, 0, 0);
  let r = pedir({ tipo: 'pdt', id: ANA, cantidad: 500, clave: 'clave0001' });
  const f1 = fila('am-clave0001');
  const camp = sql.exec("SELECT tipo, titulo, cuerpo, url FROM bandeja WHERE quien = ? AND clave = 'mano:am-clave0001'", ANA).toArray()[0];
  ok(r.ok && f1 && f1.estado === 'aplicado' && f1.aplicado > 0 && f1.quien === 'Dlx' && o.saldo(ANA, 0, 0) === antes + 500
    && tienda(ANA).length === 1 && tienda(ANA)[0].id === 'mano:am-clave0001',
  'los Puntos se suman al toque, con el id del pedido, y queda aplicado con quién lo pidió', JSON.stringify([r, f1]));
  ok(camp && camp.tipo === 'tienda' && /500 Puntos de Tienda/.test(camp.titulo) && camp.cuerpo === 'lo pidió Dlx' && camp.url === '#/tienda',
    'y le llega a la campana con el motivo', JSON.stringify(camp));
  r = pedir({ tipo: 'pdt', id: ANA, cantidad: 500, clave: 'clave0001' });
  ok(r.ok && r.ya && o.saldo(ANA, 0, 0) === antes + 500 && tienda(ANA).length === 1,
    'tocar «Guardar» dos veces (la misma clave) no da dos veces', JSON.stringify(r));
  ok(o.aManoCiclo().pedidos.length === 0, 'los Puntos no van al ciclo: ya se aplicaron');
  ok(o.duenoAMano({ op: 'cancelar', cual: 'am-clave0001' }).error, 'lo ya aplicado no se cancela');

  // 🕓 lo del ciclo: en cola, con lo que hace falta para aplicarlo
  r = pedir({ tipo: 'insignia', id: BEA, insignia: 'campeon', clave: 'clave0002' });
  pedir({ tipo: 'renombrar', id: ANA, nuevo: 'Anita 🇦🇷', clave: 'clave0003' });
  pedir({ tipo: 'pais', id: BEA, cc: 've', clave: 'clave0004' });
  const c = o.aManoCiclo().pedidos;
  ok(r.ok && c.length === 3 && c[0].id === 'am-clave0002' && c[0].tipo === 'insignia' && c[0].datos.insignia === 'campeon'
    && c[0].datos.n === 'Bea' && c[1].datos.nuevo === 'Anita' && fila('am-clave0002').estado === 'pendiente',
  'insignia, renombrar y país quedan pendientes y el ciclo los lee en orden, con sus datos', JSON.stringify(c));
  ok(o.duenoAMano({ op: 'cancelar', cual: 'am-clave0004' }).ok && fila('am-clave0004').estado === 'cancelado'
    && o.aManoCiclo().pedidos.length === 2, 'lo pendiente se cancela, y el ciclo ya no lo ve');

  // 📬 cómo le fue al ciclo
  r = o.aManoEstados({ estados: { 'am-clave0002': { estado: 'aplicado', t: 1 }, 'am-clave0003': { estado: 'error', error: 'no encontré a esa persona en la Lista' },
    'am-nada': { estado: 'aplicado' }, 'am-clave0001': { estado: 'error', error: 'x' } },
  opciones: { insignias: ['campeon', 'debut', 'MAL ID'], paises: [['ve', 'Venezuela'], ['zzz', 'x']], mes: [['2026-10', 'FRZ', ['rapero', 'batalla']]] } });
  ok(r.n === 2 && fila('am-clave0002').estado === 'aplicado' && fila('am-clave0002').aplicado === 1
    && fila('am-clave0003').estado === 'error' && fila('am-clave0003').error === 'no encontré a esa persona en la Lista'
    && fila('am-clave0001').estado === 'aplicado' && fila('am-clave0001').error === '',
  'el ciclo dice aplicado o error con el motivo; lo que no existe o ya estaba resuelto no se toca', JSON.stringify(r));
  ok(o.aManoEstados({ estados: { 'am-clave0002': { estado: 'error', error: 'otra vez' } } }).n === 0 && fila('am-clave0002').estado === 'aplicado',
    'reportar de nuevo no cambia lo ya resuelto');
  ok(o.aManoEstados({ estados: { 'am-clave0004': { estado: 'aplicado' } } }).n === 1 && fila('am-clave0004').estado === 'aplicado'
    && /cancelaste/.test(fila('am-clave0004').error), 'lo cancelado que el ciclo ya aplicó queda aplicado, y lo dice');
  const opc = o.aManoDueno();
  ok(opc.insignias.join() === 'campeon,debut' && opc.paises.length === 1 && opc.mes[0][2].join() === 'rapero' && opc.ciclo > 0,
    'lo que existe para elegir, limpio: ids que no son ids, países raros y la batalla, fuera', JSON.stringify(opc));
  ok(pedir({ tipo: 'insignia', id: BEA, insignia: 'tricampeon', clave: 'clave0005' }).error === 'esa insignia no está en el catálogo'
    && pedir({ tipo: 'pais', id: BEA, cc: 'ar', clave: 'clave0006' }).error === 'ese país no está en la Lista',
  'y desde ahí se valida contra lo que mandó el ciclo');
  ok(opc.pedidos[0].id === 'am-clave0004' && opc.pedidos.every((x) => x.datos && x.estado) && opc.topes.pdt === 100000,
    'la lista del Dashboard: lo más nuevo arriba, con su estado', JSON.stringify(opc.pedidos.map((x) => x.id)));

  // ✋ los Puntos de Temporada: los eventos que manda el ciclo, limpios; el pedido queda en cola y el ciclo lo lee
  o.aManoEstados({ estados: {}, opciones: { insignias: ['campeon', 'debut'], paises: [['ve', 'Venezuela']], mes: [],
    eventos: [[593, 'PANDILLAS VOL 3'.repeat(5), 'FFA', '08/11/2026'], ['x', 'malo'], [-4, 'neg'], 'nada'] } });
  const ev = o.aManoDueno().eventos;
  ok(ev.length === 1 && ev[0][0] === 593 && ev[0][1].length === 40 && ev[0][3] === '08/11' && o.aManoDueno().topes.puntos === A.A_MANO_PUNTOS_MAX,
    'los eventos del ciclo, limpios y cortos; y el tope de los puntos viaja al Dashboard', JSON.stringify(ev));
  const rp = pedir({ tipo: 'puntos', id: ANA, ev: 593, puntos: 312, motivo: 'pasó con su equipo y no siguió', clave: 'puntos001' });
  const cp = o.aManoCiclo().pedidos.find((x) => x.id === 'am-puntos001');
  ok(rp.ok && cp && cp.tipo === 'puntos' && cp.datos.ev === 593 && cp.datos.puntos === 312 && fila('am-puntos001').estado === 'pendiente'
    && pedir({ tipo: 'puntos', id: ANA, ev: 594, puntos: 312, clave: 'puntos002' }).error === 'ese evento no está en la temporada',
  'los Puntos de Temporada esperan al ciclo (no se aplican en el objeto), con el evento y los puntos', JSON.stringify([rp.error, cp]));

  // 📸 el Instagram a mano (23/12/2026): al momento, por cuenta de Discord, y sin salir de la tabla `ig_mano`
  const ig = (x) => o.duenoAMano(Object.assign({ op: 'ig', por: A.DUENO, id: ANA }, x));
  const igs = () => o.igManoCiclo().ig;
  const antesIg = sql.exec('SELECT COUNT(*) AS n FROM a_mano').toArray()[0].n;
  r = ig({ ig: '@Ana.Rapea' });
  ok(r.ok && igs()[ANA] === 'ana.rapea' && r.a_mano.ig[0][0] === ANA && r.a_mano.ig[0][1] === 'ana.rapea' && r.a_mano.ig[0][2] > 0,
    'se pone al momento: el motor ya lo lee y el Dashboard lo muestra', JSON.stringify(r.a_mano && r.a_mano.ig));
  ok(ig({ ig: 'https://www.instagram.com/ana_mc/?igsh=abc' }).ok && igs()[ANA] === 'ana_mc' && Object.keys(igs()).length === 1
    && ig({ ig: 'ana_mc' }).ok, 'vale el link o el usuario solo, y volver a ponerlo lo cambia', JSON.stringify(igs()));
  ok(['', '@', 'ana mc', 'https://www.instagram.com/p/ABC123/', 'https://www.instagram.com/reel/ABC/', 'https://tiktok.com/@ana', 'x'.repeat(31), '<b>']
    .every((x) => /no parece válida/.test(ig({ ig: x }).error || '')) && igs()[ANA] === 'ana_mc',
  'un post, otra red o algo que no es un usuario no vale, y no pisa lo que había');
  ok(ig({ id: BEA, ig: 'ANA_MC' }).error === 'esa cuenta ya se la pusiste a Ana 🇦🇷' && !igs()[BEA], 'una cuenta es de una sola persona');
  ok(ig({ id: OTRO, ig: 'otro' }).error && ig({ id: 'abc', ig: 'otro' }).error && Object.keys(igs()).length === 1, 'sólo alguien de la Lista con Discord');
  ok(sql.exec('SELECT COUNT(*) AS n FROM a_mano').toArray()[0].n === antesIg && !JSON.stringify(o.aManoCiclo()).includes('ana_mc'),
    'no pasa por la cola ni queda en el historial de «A mano»');
  // 🔒 lo público del objeto no lo nombra
  ok(!JSON.stringify([o.roles(), o.leer('roles_dir'), o.leer('a_mano_opc')]).includes('ana_mc'), 'no se cuela en los roles ni en lo que se guarda para la página');
  ig({ id: BEA, ig: 'bea.rap' });
  ok(o.duenoAMano({ op: 'ig_quitar', id: BEA }).ok && !igs()[BEA] && igs()[ANA] === 'ana_mc', 'quitarlo lo borra, y sólo ése');
  ig({ id: BEA, ig: 'bea.rap' });
  await o.olvidar({ quien: BEA, clave: 'bea' });
  ok(!igs()[BEA] && ig({ id: BEA, ig: 'bea.rap' }).error, 'quien pide salir de la Liga se va también de acá, y no se le vuelve a poner', JSON.stringify(igs()));

  // 🧱 los topes
  for (let i = 0; i < 40; i++) pedir({ tipo: 'insignia', id: BEA, insignia: 'debut', clave: 'cola' + String(i).padStart(5, '0') });
  const enCola = sql.exec("SELECT COUNT(*) AS n FROM a_mano WHERE estado = 'pendiente'").toArray()[0].n;
  ok(enCola === A.A_MANO_EN_COLA && /esperando al ciclo/.test(pedir({ tipo: 'insignia', id: BEA, insignia: 'debut', clave: 'colaxx001' }).error),
    'no más de ' + A.A_MANO_EN_COLA + ' esperando al ciclo', enCola);
  for (let i = 0; i < 40; i++) pedir({ tipo: 'pdt', id: BEA, cantidad: 1, clave: 'dia' + String(i).padStart(6, '0') });
  const hoy = sql.exec('SELECT COUNT(*) AS n FROM a_mano').toArray()[0].n;
  ok(hoy === A.A_MANO_DIA && /tope/.test(pedir({ tipo: 'pdt', id: BEA, cantidad: 1, clave: 'diaxx0001' }).error),
    'no más de ' + A.A_MANO_DIA + ' pedidos en 24 horas', hoy);
  // los viejos resueltos se van; lo pendiente se queda
  sql.exec('UPDATE a_mano SET creado = 1');
  o.aManoEstados({ estados: {} });
  ok(sql.exec("SELECT COUNT(*) AS n FROM a_mano WHERE estado != 'pendiente'").toArray()[0].n === 0
    && sql.exec("SELECT COUNT(*) AS n FROM a_mano WHERE estado = 'pendiente'").toArray()[0].n === A.A_MANO_EN_COLA,
  'a los ' + A.A_MANO_DIAS + ' días se borra lo resuelto, nunca lo pendiente');
  ok(o.duenoAMano({ op: 'otra' }).error && o.duenoAMano({ op: 'lista' }).a_mano.pedidos.length > 0, 'la lista, y nada que no sea crear, cancelar o lista');
}

// ── las puertas del Worker ──
{
  const llego = [];
  let quien = A.DUENO;
  const tok = 'x'.repeat(30);
  const env = { DISCORD_TOKEN: tok, AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, op) => {
    const s = String(u);
    if (s.endsWith('/sesion/quien')) return new Response(JSON.stringify({ quien }));
    if (s.endsWith('/uso')) return new Response('{"ok":true}');
    llego.push([s, op && op.body]);
    return new Response('{"ok":true}');
  } }) } };
  const puerta = (ruta, metodo, cuerpo, h) => A.rutaAvisos(new Request('https://x' + ruta, { method: metodo, body: cuerpo, headers: h || {} }), env, ruta);
  const ses = { 'x-lg-ses': 'b'.repeat(40) };
  const R = '/avisos/dueno/a-mano';
  const sin = await puerta(R, 'POST', '{"op":"lista"}');
  quien = BEA;
  const otro = await puerta(R, 'POST', '{"op":"lista"}', ses);
  quien = A.DUENO;
  const malOp = await puerta(R, 'POST', '{"op":"borrar_todo"}', ses);
  const grande = await puerta(R, 'POST', JSON.stringify({ op: 'crear', motivo: 'x'.repeat(5000) }), ses);
  ok(sin.status === 401 && otro.status === 403 && malOp.status === 400 && grande.status === 413 && llego.length === 0,
    'sin sesión 401; otra cuenta (aunque sea Admin) 403; lo raro y lo grande, ni llegan al objeto', [sin.status, otro.status, malOp.status, grande.status].join());
  const bien1 = await puerta(R, 'POST', JSON.stringify({ op: 'crear', tipo: 'pdt', id: ANA, cantidad: 50, motivo: 'm', por: BEA, quien: BEA,
    clave: 'abcdefgh1', raro: { a: 1 }, nuevo: ['x'], ev: 593, puntos: -5 }), ses);
  const cuerpo = llego[0] ? JSON.parse(llego[0][1]) : {};
  ok(bien1.status === 200 && llego.length === 1 && llego[0][0] === 'https://avisos/dueno-a-mano' && cuerpo.por === A.DUENO && !('quien' in cuerpo)
    && !('raro' in cuerpo) && !('nuevo' in cuerpo) && cuerpo.cantidad === 50 && cuerpo.clave === 'abcdefgh1' && cuerpo.ev === 593 && cuerpo.puntos === -5,
  'el owner pasa: quién pide lo dice la sesión (no el cuerpo), y sólo los campos que existen', llego[0] && llego[0][1]);
  llego.length = 0;
  const k = await A.claveCiclo(tok);
  const c1 = await puerta('/avisos/a-mano-ciclo', 'GET');
  const c2 = await puerta('/avisos/a-mano-estados', 'POST', '{}', { 'x-lg-ciclo': 'mal' });
  const c3 = await puerta('/avisos/a-mano-ciclo', 'GET', undefined, { 'x-lg-ciclo': k });
  const c4 = await puerta('/avisos/a-mano-estados', 'POST', '{"estados":{}}', { 'x-lg-ciclo': k });
  ok(c1.status === 404 && c2.status === 404 && c3.status === 200 && c4.status === 200 && llego.length === 2
    && llego[0][0] === 'https://avisos/a-mano-ciclo' && llego[1][0] === 'https://avisos/a-mano-estados',
  'lo del ciclo sólo con su clave: sin ella, «no existe»', JSON.stringify(llego));
  // 📸 el Instagram a mano: lo pone sólo el owner, y lo lee sólo quien tiene la clave del ciclo
  llego.length = 0;
  const i1 = await puerta('/avisos/ig-mano-ciclo', 'GET');
  const i2 = await puerta('/avisos/ig-mano-ciclo', 'GET', undefined, Object.assign({ 'x-lg-ciclo': 'mal' }, ses));
  quien = BEA;
  const i3 = await puerta(R, 'POST', JSON.stringify({ op: 'ig', id: ANA, ig: 'ana' }), ses);
  quien = A.DUENO;
  ok(i1.status === 404 && i2.status === 404 && i3.status === 403 && llego.length === 0,
    'el Instagram a mano: sin la clave «no existe» (ni con la sesión del owner), y otra cuenta no lo pone', [i1.status, i2.status, i3.status].join());
  const i4 = await puerta('/avisos/ig-mano-ciclo', 'GET', undefined, { 'x-lg-ciclo': k });
  const i5 = await puerta(R, 'POST', JSON.stringify({ op: 'ig', id: ANA, ig: 'ana' }), ses);
  ok(i4.status === 200 && i5.status === 200 && llego[0][0] === 'https://avisos/ig-mano-ciclo' && JSON.parse(llego[1][1]).ig === 'ana',
    'con la clave se lee, y el owner lo pone', JSON.stringify(llego));

  // 🌐 y el proxy de Pages deja pasar la del Dashboard, y no las del ciclo
  const { default: proxy } = await import('./paginas/_worker.js');
  const antes = globalThis.fetch;
  let fue = null;
  globalThis.fetch = async (u) => { fue = String(u); return new Response('{}', { status: 200 }); };
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/dueno/a-mano', { method: 'POST', body: '{}' }), envP);
  const pasa = fue && fue.startsWith('https://liga-global-bot');
  fue = null;
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/a-mano-ciclo', { method: 'GET' }), envP);
  let ciclo = fue && fue.startsWith('https://liga-global-bot');
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/ig-mano-ciclo', { method: 'GET' }), envP);
  ciclo = ciclo || (fue && fue.startsWith('https://liga-global-bot'));
  globalThis.fetch = antes;
  ok(pasa && !ciclo, 'el proxy de Pages deja pasar «A mano» del Dashboard y no lo del ciclo');
}

console.log('\n  ' + (fallas ? '🔴 ' + fallas + ' mal' : 'todo bien') + ' (' + bien + ' bien)');
process.exit(fallas ? 1 : 0);
