// 👥 La prueba de las crews (bot/crews.js): lo puro siempre, y las acciones sobre el objeto de verdad —SQLite de Node—
// cuando hay `node:sqlite` (Node 22.5+; CI usa el 20 y lo dice). node bot/crews_prueba.mjs
import * as CW from './crews.js';

let mal = 0, bien = 0;
const ok = (c, t) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t); } };

// ── lo puro ──
ok(CW.normCrew('Follombia') === CW.normCrew('  FOLLÓMBIA ') && CW.normCrew('Santa Trinidad') === 'santatrinidad',
  'el nombre se compara sin tildes, mayúsculas ni espacios');
ok(CW.nombreCrew('  Los   del Barrio ') === 'Los del Barrio' && CW.nombreCrew('ab') === null && CW.nombreCrew('**negrita**') === null
  && CW.nombreCrew('@everyone') === null && CW.nombreCrew('x'.repeat(25)) === null && CW.nombreCrew('Ржунимагу') === 'Ржунимагу',
'el nombre: 3 a 24, sin markdown ni menciones, cualquier alfabeto');
ok(CW.siglaCrew('ks') === 'KS' && CW.siglaCrew('') === '' && CW.siglaCrew('ABCDE') === null && CW.siglaCrew('A') === null,
  'la sigla: 2 a 4, en mayúsculas');
ok(CW.descCrew('La crew del barrio, desde 2020') === 'La crew del barrio, desde 2020' && CW.descCrew('corta') === null
  && CW.descCrew('Sumate en discord.gg/abcdef ya mismo') === null && CW.descCrew('Hablale a @everyone del barrio') === null
  && CW.descCrew('x'.repeat(161)) === null && CW.descCrew('Mirá https://algo.com para más') === null,
'la descripción: 10 a 160, sin menciones ni links');
ok(CW.siglaCrew('', true) === null && CW.siglaCrew('  ', true) === null && CW.siglaCrew('ks', true) === 'KS',
  'y obligatoria cuando se pide (al crear y al cambiar el nombre)');
ok(CW.puede('lider', 'borrar') && !CW.puede('colider', 'borrar') && CW.puede('colider', 'sacar', 'veterano')
  && !CW.puede('colider', 'sacar', 'colider') && CW.puede('veterano', 'invitar') && !CW.puede('veterano', 'decidir')
  && !CW.puede('miembro', 'invitar') && !CW.puede('lider', 'sacar', 'lider') && !CW.puede('colider', 'lider'),
'los rangos: el Colíder casi todo, el Veterano invita, el Miembro nada, sólo el Líder borra y pasa el liderazgo');
const pts = { a: 100, b: 50, c: 30, d: 10 };
ok(CW.puntosCrew(pts, 'todos', 5, []) === 190 && CW.puntosCrew(pts, 'mejores', 2, []) === 150
  && CW.puntosCrew(pts, 'reps', 2, ['c', 'd']) === 40 && CW.puntosCrew(pts, 'reps', 2, []) === 150,
'el ranking: todos, los N mejores, los representantes (y sin representantes, los mejores)');
ok(CW.rankingValido({ modo: 'mejores', n: 5 }).n === 5 && CW.rankingValido({ modo: 'x' }) === undefined
  && CW.rankingValido({ modo: 'todos', n: 99 }) === undefined && CW.precioValido(2500) === 2500 && CW.precioValido(-1) === undefined,
'los ajustes del Dashboard se validan');
ok(CW.validarCrew({ accion: 'crear', nombre: 'Los del Barrio', quien: '999', de: 'otro' }).quien === undefined
  && CW.validarCrew({ accion: 'nada' }).error && CW.validarCrew({ accion: 'invitar', a: 'a b' }).error
  && CW.validarCrew({ accion: 'reps', reps: ['ana', 'bea'] }).reps.length === 2,
'la forma: sólo las acciones que existen, y quién actúa NUNCA sale del pedido');

// 🏆 los números de los tiers del Dashboard: los de siempre (bot/crews_tiers.py) valen; uno que no crece o lo de quedarse por
// encima de lo de subir, no
const TD = { sube: [15000, 30000, 50000, 80000, 120000, 180000], baja: [5000, 15000, 25000, 40000, 60000, 90000], juegan: [0, 1, 2, 3, 4, 5, 6] };
ok(CW.tiersValidos(TD) && CW.tiersValidos(null) === null && CW.tiersValidos(Object.assign({}, TD, { sube: [1, 1, 3, 4, 5, 6] })) === undefined
  && CW.tiersValidos(Object.assign({}, TD, { baja: [5000, 15000, 25000, 40000, 60000, 190000] })) === undefined
  && CW.tiersValidos(Object.assign({}, TD, { juegan: [0, 1] })) === undefined && CW.tiersValidos('x') === undefined,
'los tiers del Dashboard: los de siempre valen; los que no crecen o piden más para quedarse que para subir, no');

// ── sobre el objeto ──
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): las acciones no se prueban sobre el objeto');
} else {
  const db = new DatabaseSync(':memory:');
  const sql = {
    exec(q, ...ps) {
      const st = db.prepare(String(q).trim());
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(q)) { const rows = st.all(...ps); return { toArray: () => rows }; }
      const r = st.run(...ps);
      return { toArray: () => [], rowsWritten: r.changes };
    },
  };
  const estado = {};
  const bandeja = [];
  const o = {
    sql,
    state: { storage: { transactionSync: (f) => f() } },
    ajustes: () => estado.ajustes || {},
    leer: (k) => estado[k],
    cuentaCambio: () => true,
    aBandeja: (quien, clave, tipo, titulo, cuerpo) => bandeja.push({ quien, clave, titulo, cuerpo }),
    saldo(quien, desde, inicial) {
      const r = db.prepare('SELECT COALESCE(SUM(monto), 0) AS n FROM tienda WHERE quien = ?').get(quien);
      return inicial + r.n;
    },
  };
  db.exec('CREATE TABLE tienda (id TEXT PRIMARY KEY, ref INTEGER NOT NULL, quien TEXT NOT NULL, monto INTEGER NOT NULL, t INTEGER NOT NULL)');
  db.exec('CREATE TABLE servidor (quien TEXT, temporada TEXT, sv TEXT, de TEXT, t INTEGER, fijo INTEGER)');
  db.exec('CREATE TABLE sigue (quien TEXT, a TEXT, t INTEGER, de TEXT)');
  db.exec('CREATE TABLE persona (k TEXT PRIMARY KEY, v TEXT NOT NULL, t INTEGER NOT NULL)');
  db.prepare('INSERT INTO persona (k, v, t) VALUES (?, ?, 0)').run('p:gus', JSON.stringify({ n: 'Gus 🇦🇷' }));
  db.prepare('INSERT INTO servidor VALUES (?, ?, ?, ?, ?, ?)').run('7000002002', 't1', 'FFA', 'fabi', 1, 0);
  CW.crewTablas(sql);
  // los que se invitan tienen que ser Miembros verificados: su fila en `persona`, sin `nv`
  const verif = (...ks) => ks.forEach((k) => db.prepare('INSERT OR IGNORE INTO persona (k, v, t) VALUES (?, ?, 0)').run('p:' + k, JSON.stringify({ n: k })));
  verif('fabi', 'hugo', 'max', 'noa', 'lia', 'lu', 'ruy', ...Array.from({ length: 25 }, (_, i) => 'p' + i));
  db.prepare('INSERT INTO persona (k, v, t) VALUES (?, ?, 0)').run('p:nover', JSON.stringify({ n: 'Nover', nv: 1 }));
  const id = (n) => String(7000000000 + n);
  // crear trae la descripción y el logo ya filtrado (`logo_url` y `logo_v` los pone el objeto después del filtro)
  const CREAR = { desc: 'La crew de la prueba, del barrio', logo_url: 'https://pub.r2.dev/logos-crews/a.webp', logo_v: 'ok' };
  const yo = (n, k, x) => CW.crewAccion(o, Object.assign({ quien: id(n), de: k, inicial: 5000, desde: 0 }, x.accion === 'crear' ? CREAR : {}, x));

  const s = CW.sembrar(o, { crews: [{ id: 'Follombia', gente: ['ana', 'bea', 'cid'] }, { id: 'KS', nombre: 'KS', gente: ['ana', 'zig'] }] });
  const pub0 = CW.crewsPublico(o);
  ok(s.nuevas === 2 && s.gente === 4 && pub0.crews.find((c) => c.id === 'Follombia').gente[0][1] === 'lider'
    && pub0.crews.find((c) => c.id === 'KS').gente.length === 1 && pub0.crews.every((c) => c.oficial),
  'las de antes: con su gente, el primero de líder, nadie en dos crews, oficiales');
  ok(CW.sembrar(o, { crews: [{ id: 'Follombia', gente: ['dora'] }] }).nuevas === 0, 'sembrar dos veces no toca lo que ya está');
  // 🔤 las siglas que pone la Liga (13/11/2026): sólo donde sigue la de antes; la segunda vez no toca nada
  const sg = CW.crewsSiglas(o, { siglas: [{ id: 'KS', antes: '', sigla: 'kws' }, { id: 'Follombia', antes: 'XX', sigla: 'FLB' },
    { id: 'Nadie', antes: '', sigla: 'NN' }, { id: 'Follombia', antes: '', sigla: 'demasiado' }] });
  const siglaDe = (id) => CW.crewsPublico(o).crews.find((c) => c.id === id).sigla;
  ok(sg.ok && sg.hechas.join() === 'KS' && siglaDe('KS') === 'KWS' && siglaDe('Follombia') === ''
    && CW.crewsSiglas(o, { siglas: [{ id: 'KS', antes: '', sigla: 'ZZZ' }] }).hechas.length === 0 && siglaDe('KS') === 'KWS',
  'siglas de la Liga: sólo si la de antes sigue igual, en mayúsculas, y una vez');

  const c1 = yo(1, 'dora', { accion: 'crear', nombre: 'Los del Barrio', sigla: 'ldb', entrada: 'pedido' });
  ok(c1.ok && c1.saldo === 2500 && c1.precio === CW.PRECIO_CREW, 'crear cuesta 2.500 Puntos de Tienda');
  ok(yo(1, 'dora', { accion: 'crear', nombre: 'Otra' }).error === 'ya_en_crew', 'una crew por persona');
  ok(yo(2, 'eli', { accion: 'crear', nombre: 'FOLLÓMBIA', sigla: 'FL' }).error === 'nombre_usado', 'el nombre no se repite (sin tildes ni mayúsculas)');
  ok(CW.crewAccion(o, { quien: id(3), de: '', accion: 'crear', nombre: 'Sin cuenta', inicial: 5000 }).error === 'verificate',
    'sin verificarse no se crea nada');
  ok(yo(4, 'pobre', { accion: 'crear', nombre: 'Pobres', sigla: 'PB', inicial: 1000 }).error === 'saldo', 'sin la plata, no');
  ok(yo(4, 'pobre', { accion: 'crear', nombre: 'Pobres', sigla: 'PB', desc: 'corta', inicial: 9000 }).error === 'desc'
    && yo(4, 'pobre', { accion: 'crear', nombre: 'Pobres', sigla: 'PB', logo_url: '', inicial: 9000 }).error === 'logo',
  'sin descripción o sin logo, no se crea');
  ok(CW.validarCrew({ accion: 'crear', logo_url: 'https://mal', logo_v: 'ok' }).logo_url === undefined
    && CW.validarCrew({ accion: 'crear', img: 'no es base64!' }).error === 'img', 'el logo filtrado NUNCA sale del pedido');
  ok(yo(4, 'pobre', { accion: 'crear', nombre: 'Pobres', inicial: 9000 }).error === 'sigla'
    && yo(4, 'pobre', { accion: 'crear', nombre: 'Pobres', sigla: ' ', inicial: 9000 }).error === 'sigla', 'sin sigla, no se crea');
  estado.ajustes = { crew_precio: 1000 };
  ok(yo(5, 'rico', { accion: 'crear', nombre: 'Ricos', sigla: 'RC' }).saldo === 4000, 'el precio sale del Dashboard');
  estado.ajustes = {};

  // 🔒 a quien te bloqueó no lo invitas; cuando te quita el bloqueo, sí (la tabla es la de bot/gustos.js)
  db.exec('CREATE TABLE IF NOT EXISTS bloqueo (quien TEXT NOT NULL, k TEXT NOT NULL, n TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (quien, k)) WITHOUT ROWID');
  { const antes = o.quienesDeClave; o.quienesDeClave = (k) => (k === 'fabi' ? ['7000002002'] : []);
    db.exec("INSERT INTO bloqueo VALUES ('7000002002', 'dora', 'Dora', 1)");
    ok(yo(1, 'dora', { accion: 'invitar', a: 'fabi' }).error === 'no_recibe', 'a quien te bloqueó no lo invitas');
    db.exec('DELETE FROM bloqueo'); o.quienesDeClave = antes; }
  ok(yo(1, 'dora', { accion: 'invitar', a: 'fabi' }).ok && bandeja.some((b) => b.quien === '7000002002' && /Los del Barrio/.test(b.titulo)),
    'invitar: le llega a la campana si se sabe su cuenta');
  ok(yo(6, 'fabi', { accion: 'responder', crew: 'Los del Barrio', si: true }).ok, 'aceptar la invitación: entra');
  ok(yo(6, 'fabi', { accion: 'invitar', a: 'hugo' }).error === 'rol', 'un Miembro no invita');
  ok(yo(6, 'fabi', { accion: 'portada', pt: 'ia-plaza' }).error === 'rol', 'un Miembro no cambia la portada');
  ok(yo(1, 'dora', { accion: 'rol', a: 'fabi', rol: 'veterano' }).ok && yo(6, 'fabi', { accion: 'invitar', a: 'hugo' }).ok,
    'el Líder lo hace Veterano, y el Veterano invita');
  ok(yo(7, 'gus', { accion: 'pedir', crew: 'Los del Barrio' }).pedido && bandeja.some((b) => b.quien === id(1) && /^Gus 🇦🇷 pidió entrar a Los del Barrio$/.test(b.titulo)),
    'con pedido: queda pedido, y al Líder le llega con el nombre (no la clave)');
  ok(yo(6, 'fabi', { accion: 'decidir', a: 'gus', si: true }).error === 'rol', 'un Veterano no acepta pedidos');
  ok(yo(1, 'dora', { accion: 'decidir', a: 'gus', si: true }).ok, 'el Líder acepta el pedido');
  ok(yo(1, 'dora', { accion: 'rol', a: 'gus', rol: 'colider' }).ok, 'el Líder hace Colíder');
  ok(yo(7, 'gus', { accion: 'rol', a: 'fabi', rol: 'colider' }).error === 'rol' && yo(7, 'gus', { accion: 'rol', a: 'fabi', rol: 'miembro' }).ok,
    'el Colíder baja a Miembro, pero no hace Colíder');
  ok(yo(7, 'gus', { accion: 'sacar', a: 'dora' }).error === 'rol', 'el Colíder no saca al Líder');
  ok(yo(1, 'dora', { accion: 'entrada', entrada: 'abierta' }).ok && yo(8, 'hugo', { accion: 'pedir', crew: 'Los del Barrio' }).ok
    && !yo(8, 'hugo', { accion: 'pedir', crew: 'Los del Barrio' }).pedido, 'abierta: se entra de una');
  ok(yo(7, 'gus', { accion: 'entrada', entrada: 'invitacion' }).error === 'rol', 'cómo se entra lo cambia sólo el Líder');

  // los 7 días
  ok(yo(6, 'fabi', { accion: 'salir' }).ok && yo(6, 'fabi', { accion: 'pedir', crew: 'Ricos' }).error === 'espera',
    'quien sale espera 7 días para entrar a otra');
  ok(yo(7, 'gus', { accion: 'sacar', a: 'hugo' }).ok && yo(8, 'hugo', { accion: 'crear', nombre: 'Hugos', sigla: 'HG' }).error === 'espera',
    'y quien sacan también (si no, «sacame y me meto en otra» saltea los 7 días)');

  // el líder
  ok(yo(1, 'dora', { accion: 'salir' }).error === 'lider_pasa_primero', 'el Líder no se va dejando la crew sin cabeza');
  ok(yo(1, 'dora', { accion: 'lider', a: 'gus' }).ok && CW.crewMia(o, { quien: id(1), de: 'dora' }).rol === 'colider'
    && CW.crewMia(o, { quien: id(7), de: 'gus' }).rol === 'lider', 'pasar el liderazgo: el viejo queda Colíder');

  // los representantes y el ranking
  estado.ajustes = { crews_ranking: { modo: 'reps', n: 2 } };
  ok(yo(7, 'gus', { accion: 'reps', reps: ['gus', 'dora', 'x'] }).error === 'reps' && yo(7, 'gus', { accion: 'reps', reps: ['gus', 'dora'] }).ok,
    'los representantes: hasta N y de la crew');
  estado.ajustes = {};

  // el tope de 20
  for (let i = 0; i < 25; i += 1) yo(1, 'dora', { accion: 'invitar', a: 'p' + i });
  for (let i = 0; i < 25; i += 1) yo(100 + i, 'p' + i, { accion: 'responder', crew: 'Los del Barrio', si: true });
  ok(CW.crewsPublico(o).crews.find((c) => c.id === 'Los del Barrio').gente.length === CW.CREW_MAX, 'nunca más de 20');

  // afuera, ningún Discord ID
  const pub = JSON.stringify(CW.crewsPublico(o));
  ok(!pub.includes(id(1)) && !pub.includes('7000002002') && !/"quien"/.test(pub), 'lo público no lleva ningún Discord ID');

  // el dueño elige el líder de las de antes; borrar
  ok(CW.crewDueno(o, { que: 'lider', crew: 'Follombia', a: 'cid' }).ok
    && CW.crewsPublico(o).crews.find((c) => c.id === 'Follombia').gente.find((g) => g[0] === 'cid')[1] === 'lider'
    && CW.crewsPublico(o).crews.find((c) => c.id === 'Follombia').gente.find((g) => g[0] === 'ana')[1] === 'colider',
  'Dlx elige el líder de una crew de antes');
  ok(CW.crewDueno(o, { que: 'borrar', crew: 'Ricos' }).ok && !CW.crewsPublico(o).crews.some((c) => c.id === 'Ricos')
    && yo(5, 'rico', { accion: 'crear', nombre: 'Ricos 2', sigla: 'RC2' }).ok, 'cerrar una crew deja a su gente libre, sin esperar');

  // borrar mis datos
  CW.crewOlvidar(o, 'cid');
  ok(CW.crewsPublico(o).crews.find((c) => c.id === 'Follombia').gente.find((g) => g[1] === 'lider')[0] === 'ana',
    'si el líder borra sus datos, la crew pasa al colíder');
  ok(yo(9, 'ana', { accion: 'nombre', nombre: 'Follombia' }).error === 'sigla' && yo(9, 'ana', { accion: 'nombre', nombre: 'Follombia', sigla: 'fol' }).ok
    && CW.crewsPublico(o).crews.find((c) => c.id === 'Follombia').sigla === 'FOL',
  'una de la Liga sin sigla la pone cuando su Líder toca el nombre');

  // 🖼️ el logo: dudoso espera, lo aprueba o lo quita quien revisa los fondos, y le llega al Líder
  const lr = yo(300, 'leo', { accion: 'crear', nombre: 'Logos', sigla: 'LG', logo_url: 'https://pub.r2.dev/logos-crews/b.webp', logo_v: 'revisar' });
  const pubLg = () => CW.crewsPublico(o).crews.find((c) => c.id === 'Logos');
  ok(lr.ok && lr.logo === 'revisar' && pubLg().logo === '' && pubLg().desc === CREAR.desc
    && CW.crewLogosDueno(o).pend.some((x) => x.id === 'Logos') && CW.crewMia(o, { quien: id(300), de: 'leo' }).logo_pend === true,
  'un logo dudoso: la crew se crea, el logo espera y no se ve');
  ok(CW.crewDueno(o, { que: 'logo', crew: 'Logos', si: true, url: 'https://pub.r2.dev/logos-crews/otro.webp' }).error === 'cambio',
    'el dueño decide sobre el logo que vio: si no es el que espera, «cambio»');
  ok(CW.crewDueno(o, { que: 'logo', crew: 'Logos', si: true, url: 'https://pub.r2.dev/logos-crews/b.webp' }).ok && pubLg().logo.endsWith('/b.webp')
    && !CW.crewLogosDueno(o).vistos.some((x) => x.id === 'Logos')
    && bandeja.some((b) => b.quien === id(300) && /ya se ve/.test(b.titulo)), 'aprobado: se ve, y al Líder le llega');
  const ql = CW.crewDueno(o, { que: 'logo', crew: 'Logos', si: false, motivo: 'no va', url: 'https://pub.r2.dev/logos-crews/b.webp' });
  ok(ql.ok && ql.viejos[0].endsWith('/b.webp') && pubLg().logo === '' && bandeja.some((b) => b.quien === id(300) && /se quitó/.test(b.titulo)),
    'y se puede quitar uno que ya se ve (lo que el filtro dejó pasar)');
  yo(301, 'lu', { accion: 'pedir', crew: 'Logos' });
  yo(300, 'leo', { accion: 'decidir', a: 'lu', si: true });
  ok(yo(301, 'lu', { accion: 'logo', logo_url: 'https://pub.r2.dev/logos-crews/c.webp', logo_v: 'ok' }).error === 'rol'
    && CW.chequeoLogo(o, { de: 'lu' }).error === 'rol' && CW.chequeoLogo(o, { de: 'leo', quien: id(300), inicial: 5000 }).ok, 'el logo lo cambia el Líder');
  const nl = yo(300, 'leo', { accion: 'logo', logo_url: 'https://pub.r2.dev/logos-crews/d.webp', logo_v: 'ok' });
  ok(nl.ok && pubLg().logo.endsWith('/d.webp') && yo(300, 'leo', { accion: 'desc', desc: 'Otra descripción, más larga' }).ok
    && pubLg().desc === 'Otra descripción, más larga' && yo(300, 'leo', { accion: 'desc', desc: 'no' }).error === 'desc',
  'el Líder cambia el logo y la descripción');
  ok(CW.chequeoCrear(o, Object.assign({ quien: id(302), de: 'mia', inicial: 5000, nombre: 'Logos', sigla: 'LG' }, CREAR)).error === 'nombre_usado'
    && CW.chequeoCrear(o, Object.assign({ quien: id(302), de: 'mia', inicial: 5000, nombre: 'Nueva', sigla: 'NV' }, CREAR)).ok,
  'el chequeo de crear, sin escribir nada (antes de gastar la IA en el logo)');
  // 🛡️ un logo nuevo esperando NO pone al viejo en «lo que aprobó el filtro», y «Quitar» sobre el viejo quita el viejo
  db.prepare("UPDATE crews SET logo_t = 1 WHERE id = 'Logos'").run(); // el logo que se ve es de hace mucho
  yo(300, 'leo', { accion: 'logo', logo_url: 'https://pub.r2.dev/logos-crews/e.webp', logo_v: 'revisar' });
  const ld = CW.crewLogosDueno(o);
  ok(ld.pend.some((x) => x.url.endsWith('/e.webp')) && !ld.vistos.some((x) => x.url.endsWith('/d.webp'))
    && CW.crewDueno(o, { que: 'logo', crew: 'Logos', si: false, url: 'https://pub.r2.dev/logos-crews/d.webp' }).ok
    && pubLg().logo === '' && CW.crewLogosDueno(o).pend.some((x) => x.url.endsWith('/e.webp')),
  'con un logo esperando, el viejo no aparece como aprobado por el filtro, y quitar el que se ve no toca el que espera');
  // 💸 cambiar el logo y el nombre cuesta; la descripción y los requisitos, no (Dlx, 19/10/2026)
  const saldoLeo = () => CW.crewMia(o, { quien: id(300), de: 'leo', inicial: 5000, desde: 0 }).saldo;
  ok(saldoLeo() === 5000 - 2500 - CW.PRECIO_LOGO * 2, 'crear 2.500 y cada logo nuevo ' + CW.PRECIO_LOGO);
  ok(CW.crewDueno(o, { que: 'logo', crew: 'Logos', si: false, url: 'https://pub.r2.dev/logos-crews/e.webp' }).ok
    && saldoLeo() === 5000 - 2500 - CW.PRECIO_LOGO && bandeja.some((b) => b.quien === id(300) && /Te devolvimos/.test(b.cuerpo)),
  'el logo que esperaba y no se aprobó no se vio nunca: lo pagado vuelve, y se lo dice');
  const s0 = saldoLeo();
  const nm = yo(300, 'leo', { accion: 'nombre', nombre: 'Logos', sigla: 'LGS' });
  ok(nm.ok && nm.precio === CW.PRECIO_NOMBRE && saldoLeo() === s0 - CW.PRECIO_NOMBRE && yo(300, 'leo', { accion: 'nombre', nombre: 'Logos', sigla: 'LGS' }).precio === 0,
    'cambiar la sigla (o el nombre) cuesta; dejarlos igual, no');
  ok(yo(300, 'leo', { accion: 'desc', desc: 'Otra más, gratis siempre' }).ok && yo(300, 'leo', { accion: 'req', req: { ev: 2 } }).ok
    && saldoLeo() === s0 - CW.PRECIO_NOMBRE, 'la descripción y los requisitos, gratis');
  ok(yo(300, 'leo', { accion: 'logo', logo_url: 'https://pub.r2.dev/logos-crews/f.webp', logo_v: 'ok', inicial: 0 }).error === 'saldo'
    && CW.chequeoLogo(o, { de: 'leo', quien: id(300), inicial: 0 }).error === 'saldo'
    && yo(300, 'leo', { accion: 'nombre', nombre: 'Logos', sigla: 'LGX', inicial: 0 }).error === 'saldo' && pubLg().sigla === 'LGS',
  'sin saldo no se cambia nada (y no se gasta la IA en el logo)');
  yo(300, 'leo', { accion: 'logo', logo_url: 'https://pub.r2.dev/logos-crews/g.webp', logo_v: 'revisar', inicial: 9000 });
  CW.crewDueno(o, { que: 'borrar', crew: 'Logos' });
  ok(CW.crewBasura(o).some((u) => u.endsWith('/g.webp')), 'borrar una crew manda sus logos a la basura (si no, quedaban en R2 para siempre)');
  CW.crewBasuraLista(o, CW.crewBasura(o));

  // 🛡️ invitar, sólo a Miembros verificados de DRA (Dlx, 19/10/2026)
  ok(yo(1, 'dora', { accion: 'invitar', a: 'nover' }).error === 'no_verificado' && yo(1, 'dora', { accion: 'invitar', a: 'nadie' }).error === 'no_verificado',
    'no se invita a quien juega sin verificarse ni a quien nunca se verificó');

  // 📨 invitar a quien ya está en otra crew, y cambiarse (Dlx, 19/10/2026: «por default que sí»)
  const cx = yo(400, 'lia', { accion: 'crear', nombre: 'Cambio Uno', sigla: 'CU', entrada: 'abierta' });
  yo(401, 'max', { accion: 'pedir', crew: 'Cambio Uno' });
  yo(402, 'noa', { accion: 'pedir', crew: 'Cambio Uno' });
  const cy = yo(403, 'oto', { accion: 'crear', nombre: 'Cambio Dos', sigla: 'CD', entrada: 'invitacion' });
  const pubC = (id) => CW.crewsPublico(o).crews.find((c) => c.id === id);
  ok(cx.ok && cy.ok && yo(403, 'oto', { accion: 'invitar', a: 'max' }).invitado === 'max'
    && bandeja.some((b) => b.quien === id(401) && /Te invitaron a Cambio Dos/.test(b.titulo)),
  'a quien ya está en otra crew se lo puede invitar, y le llega');
  ok(yo(402, 'noa', { accion: 'pref_inv', si: false }).ok && yo(403, 'oto', { accion: 'invitar', a: 'noa' }).error === 'no_recibe'
    && CW.crewMia(o, { quien: id(402), de: 'noa' }).recibe === false, 'quien apagó «recibir invitaciones» no recibe');
  ok(yo(403, 'oto', { accion: 'invitar', a: 'lia' }).ok && yo(400, 'lia', { accion: 'responder', crew: 'Cambio Dos', si: true }).error === 'lider_pasa_primero',
    'un Líder no se cambia sin pasar el liderazgo');
  const sw = yo(401, 'max', { accion: 'responder', crew: 'Cambio Dos', si: true });
  ok(sw.ok && sw.dejo === 'Cambio Uno' && pubC('Cambio Dos').gente.some((g) => g[0] === 'max') && !pubC('Cambio Uno').gente.some((g) => g[0] === 'max')
    && bandeja.some((b) => b.quien === id(400) && /max se fue a Cambio Dos|se fue a Cambio Dos/.test(b.titulo)),
  'aceptar estando en otra crew: se cambia en un paso, y a los de la vieja les llega');
  yo(400, 'lia', { accion: 'invitar', a: 'max' });
  ok(yo(401, 'max', { accion: 'responder', crew: 'Cambio Uno', si: true }).error === 'espera', 'cambiarse cuenta como salir: no se vuelve a mover en 7 días');
  ok(yo(403, 'oto', { accion: 'invitar', a: 'max' }).error === 'ya_en_crew', 'a alguien de tu propia crew no se lo invita');
  CW.crewDueno(o, { que: 'borrar', crew: 'Cambio Uno' });
  CW.crewDueno(o, { que: 'borrar', crew: 'Cambio Dos' });

  // 🎯 los requisitos (como los trofeos mínimos de un clan): letra y eventos, de lo que el ciclo deja en `persona`
  ok(CW.reqValido({ rg: 'b', ev: 5 }).rg === 'B' && CW.reqValido({ rg: 'Z' }) === null && CW.reqValido({ ev: 500 }) === null
    && CW.faltaReq({ rg: 'B', ev: 5 }, { rg: 'A', ev: 9 }).length === 0 && CW.faltaReq({ rg: 'B', ev: 5 }, { rg: 'C', ev: 2 }).length === 2
    && CW.faltaReq({ rg: 'B' }, {}).length === 1, 'los requisitos: la letra se compara por orden, los eventos por número');
  db.prepare('INSERT OR REPLACE INTO persona (k, v, t) VALUES (?, ?, 0)').run('p:ruy', JSON.stringify({ n: 'Ruy', rg: 'C', ev: 3 }));
  db.prepare('INSERT INTO persona (k, v, t) VALUES (?, ?, 0)').run('p:sol2', JSON.stringify({ n: 'Sol', rg: 'A', ev: 12 }));
  const rq = yo(500, 'reo', { accion: 'crear', nombre: 'Exigentes', sigla: 'EX', entrada: 'abierta' });
  ok(rq.ok && yo(500, 'reo', { accion: 'req', req: { rg: 'B', ev: 5 } }).ok && CW.crewsPublico(o).crews.find((c) => c.id === 'Exigentes').req.rg === 'B',
    'el Líder pone los requisitos, y se ven');
  const no = yo(501, 'ruy', { accion: 'pedir', crew: 'Exigentes' });
  ok(no.error === 'requisitos' && no.falta.length === 2 && yo(502, 'sol2', { accion: 'pedir', crew: 'Exigentes' }).ok,
    'quien no llega no entra (y se le dice qué le falta); quien llega, sí');
  ok(yo(500, 'reo', { accion: 'invitar', a: 'ruy' }).ok && yo(501, 'ruy', { accion: 'responder', crew: 'Exigentes', si: true }).ok,
    'con invitación entra igual: ya eligió el Líder');
  ok(yo(501, 'ruy', { accion: 'req', req: { rg: 'E' } }).error === 'rol', 'los requisitos los pone el Líder');
  CW.crewDueno(o, { que: 'borrar', crew: 'Exigentes' });

  // 🗑️ sin primera semana (15/11/2026, Dlx: «quita eso de que la crew se elimina si no encuentra a nadie»): la que nace
  // sola queda, pase el tiempo que pase, y nadie recibe el «se borra»
  const DIA = 86400000;
  CW.crewDueno(o, { que: 'borrar', crew: 'Ricos 2' });
  const t0 = Date.now();
  const sol = yo(200, 'sol', { accion: 'crear', nombre: 'Solos', sigla: 'SL', entrada: 'abierta' });
  const pubSol = () => CW.crewsPublico(o).crews.find((c) => c.id === 'Solos');
  ok(sol.ok && sol.vence === 0 && pubSol().vence === 0 && bandeja.some((b) => b.quien === id(200) && b.titulo === '🎉 Nació Solos')
    && !bandeja.some((b) => /tienes una semana/.test(b.titulo)), 'una crew nueva nace sin plazo, y al Líder le llega cómo invitar');
  ok(!('prueba' in CW.crewsPublico(o)) && !('prueba' in CW.crewMia(o, { quien: id(200), de: 'sol' })), 'ni la lista ni Mi crew hablan de una semana');
  ok(CW.crewVencer(o, t0 + 30 * DIA) === 0 && pubSol() && !bandeja.some((b) => /Solos/.test(b.titulo) && /(se borró|Último día|Quedan 2 días)/.test(b.titulo)),
    'a los 30 días, sola, sigue: nada se borra ni se avisa');
  // 🔁 las que ya tenían plazo (las de antes del cambio): la próxima lectura se lo saca
  o.sql.exec("UPDATE crews SET vence = ? WHERE id = 'Solos'", t0 + DIA);
  ok(CW.crewsPublico(o).crews.find((c) => c.id === 'Solos').vence === 0 && CW.crewVencer(o, t0 + 2 * DIA) === 0 && pubSol(),
    'una que todavía tenía plazo lo pierde y queda');
  const trio = yo(210, 'tri', { accion: 'crear', nombre: 'Trio', sigla: 'TR', entrada: 'abierta' });
  yo(211, 'u1', { accion: 'pedir', crew: 'Trio' });
  yo(212, 'u2', { accion: 'pedir', crew: 'Trio' });
  ok(trio.ok && yo(201, 'tom', { accion: 'crear', nombre: 'Tomas', sigla: 'TM' }).ok, 'cada uno arma la suya');
  // 📨 el Veterano ve a quién invitó y lo puede cancelar (15/11/2026)
  ok(yo(210, 'tri', { accion: 'rol', a: 'u1', rol: 'veterano' }).ok && yo(211, 'u1', { accion: 'invitar', a: 'hugo' }).ok
    && CW.crewMia(o, { quien: id(211), de: 'u1' }).invitados.some((x) => x.k === 'hugo')
    && yo(211, 'u1', { accion: 'desinvitar', a: 'hugo' }).ok && !CW.crewMia(o, { quien: id(211), de: 'u1' }).invitados.some((x) => x.k === 'hugo'),
  'el Veterano ve sus invitaciones y las puede cancelar');
  // ⚠️ pero las del Líder, no: ni las ve ni las cancela (revisión del 16/11/2026)
  ok(yo(210, 'tri', { accion: 'invitar', a: 'hugo' }).ok
    && !CW.crewMia(o, { quien: id(211), de: 'u1' }).invitados.some((x) => x.k === 'hugo')
    && CW.crewMia(o, { quien: id(210), de: 'tri' }).invitados.some((x) => x.k === 'hugo')
    && yo(211, 'u1', { accion: 'desinvitar', a: 'hugo' }).ok
    && CW.crewMia(o, { quien: id(210), de: 'tri' }).invitados.some((x) => x.k === 'hugo'),
  'el Veterano no ve ni cancela las invitaciones del Líder');
  ok(CW.crewDueno(o, { que: 'borrar', crew: 'Trio' }).ok && bandeja.some((b) => b.quien === id(211) && b.titulo === 'Trio se cerró'),
    'al cerrar una crew, a su gente le llega (las cuentas se buscan antes de borrar)');

  // ── 🔗 los links de invitación (19/10/2026, Dlx: «con ese link entrás sí o sí») ──
  yo(600, 'lk', { accion: 'crear', nombre: 'Links', sigla: 'LK', entrada: 'invitacion' });
  const ln = yo(600, 'lk', { accion: 'link_crear', max: 1 });
  ok(ln.ok && CW.codLinkOk(ln.cod) && ln.max === 1 && CW.crewMia(o, { quien: id(600), de: 'lk' }).links.length === 1, 'el Líder arma un link');
  const u1 = yo(601, 'lk1', { accion: 'link_unirse', cod: ln.cod });
  ok(u1.ok && u1.crew === 'Links' && pubC('Links').gente.some((x) => x[0] === 'lk1'), 'con el link se entra, aunque sea «sólo por invitación»');
  ok(yo(602, 'lk2', { accion: 'link_unirse', cod: ln.cod }).error === 'link_usado', 'el de un uso, se gasta');
  ok(yo(601, 'lk1', { accion: 'link_crear' }).error === 'rol', 'un Miembro no arma links');
  const ln2 = yo(600, 'lk', { accion: 'link_crear' });
  ok(yo(600, 'lk', { accion: 'link_borrar', cod: ln2.cod }).ok && yo(602, 'lk2', { accion: 'link_unirse', cod: ln2.cod }).error === 'link_vencido',
    'el link borrado ya no sirve');
  ok(CW.validarCrew({ accion: 'link_unirse', cod: 'ABC' }).error === 'cod' && CW.validarCrew({ accion: 'link_crear', max: 3 }).error === 'max',
    'un código o un tope raros no llegan al objeto');
  const ln3 = yo(600, 'lk', { accion: 'link_crear' });
  yo(610, 'otro', { accion: 'crear', nombre: 'Otra Crew', sigla: 'OC' });
  yo(611, 'mv', { accion: 'pedir', crew: 'Otra Crew' });
  yo(610, 'otro', { accion: 'decidir', a: 'mv', si: true });
  const sw2 = yo(611, 'mv', { accion: 'link_unirse', cod: ln3.cod });
  ok(sw2.ok && sw2.dejo === 'Otra Crew' && pubC('Links').gente.some((x) => x[0] === 'mv'), 'desde otra crew, el link es cambiarse');
  ok(yo(610, 'otro', { accion: 'link_unirse', cod: ln3.cod }).error === 'lider_pasa_primero', 'el Líder primero pasa el liderazgo');
  for (let i = 0; i < 5; i++) yo(600, 'lk', { accion: 'link_crear' });
  ok(yo(600, 'lk', { accion: 'link_crear' }).error === 'links_max', 'hasta ' + CW.LINKS_MAX + ' links abiertos por crew');

  // ── 🪪 los que no están verificados (19/10/2026): 7 días, la crew al primer verificado, una sola mención ──
  const tv = Date.now();
  CW.sembrar(o, { crews: [{ id: 'Viejas', gente: ['vlid', 'vmie', 'vok1', 'vok2'] }, { id: 'Nadie', gente: ['n1', 'n2'] }] });
  db.prepare('INSERT INTO servidor VALUES (?, ?, ?, ?, ?, ?)').run(id(900), 't1', 'FFA', 'vok1', 1, 0);
  const g = (c, k) => pubC(c).gente.find((x) => x[0] === k);
  const vr = CW.crewVerificar(o, { sin: [{ k: 'vlid', id: '8000000001', sv: 'FFA', n: 'Vlid' }, { k: 'vmie', n: 'Vmie' },
    { k: 'n1', id: '8000000003', sv: 'SR' }, { k: 'n2' }] }, tv);
  ok(vr.ok && vr.marcados === 4 && vr.lideres === 1 && vr.anunciar.length === 4
    && vr.anunciar.find((x) => x.k === 'vlid').id === '8000000001' && vr.anunciar.find((x) => x.k === 'vlid').crew === 'Viejas',
  'marca a los que no están verificados, con lo que hace falta para mencionarlos');
  ok(g('Viejas', 'vok1')[1] === 'lider' && g('Viejas', 'vlid')[1] === 'colider' && g('Viejas', 'vlid')[3] === tv + CW.PEND_MS
    && g('Viejas', 'vok1').length === 3 && bandeja.some((b) => b.quien === id(900) && b.titulo === '👑 Ahora eres Líder de Viejas'),
  'el Líder sin verificar pasa a Colíder, manda el primer verificado (y le llega), y lo público dice hasta cuándo');
  ok(g('Nadie', 'n1')[1] === 'lider', 'sin nadie verificado, la crew queda como está');
  ok(pubC('Viejas').fund === '' && CW.crewsPublico(o).crews.filter((c) => !c.oficial && c.gente.length).every((c) => c.fund),
    'quién la armó: las de la Liga no tienen; las de la gente, su clave (para 👥 FUNDADOR DE CREW)');
  CW.crewVerificarAnunciados(o, vr.anunciar.map((x) => x.k));
  const vr2 = CW.crewVerificar(o, { sin: [{ k: 'vlid', id: '8000000001' }, { k: 'n1' }, { k: 'n2' }] }, tv + 1000);
  ok(vr2.ok && vr2.marcados === 0 && vr2.verificados === 1 && !vr2.anunciar.length && g('Viejas', 'vmie').length === 3
    && g('Viejas', 'vlid')[3] === tv + CW.PEND_MS, 'una sola mención; quien se verificó pierde la marca y el plazo no se corre');
  const todos = CW.crewsPublico(o).crews.flatMap((c) => c.gente.map((x) => ({ k: x[0] })));
  ok(CW.crewVerificar(o, { sin: todos }, tv).error === 'demasiados' && g('Viejas', 'vok1').length === 3,
    'el seguro: si dice que casi nadie está verificado, no toca nada');
  const cuantosPend = () => bandeja.filter((b) => b.quien === id(900) && /de Viejas sale/.test(b.titulo)).length;
  CW.crewVencer(o, tv + CW.PEND_MS - 3 * DIA);
  ok(cuantosPend() === 0, 'a 3 días del plazo, todavía nada');
  CW.crewVencer(o, tv + CW.PEND_MS - DIA);
  CW.crewVencer(o, tv + CW.PEND_MS - DIA + 3600000);
  ok(cuantosPend() === 1 && bandeja.find((b) => /de Viejas sale/.test(b.titulo)).cuerpo.includes('vlid'),
    'a 2 días, a quien manda le llega UNA vez quién falta (los que no se verificaron no reciben campana)');
  CW.crewVencer(o, tv + CW.PEND_MS - 1000);
  ok(!!pubC('Nadie') && !!g('Viejas', 'vlid'), 'antes de los 7 días, nadie sale');
  CW.crewVencer(o, tv + CW.PEND_MS + 1);
  ok(!pubC('Nadie') && !g('Viejas', 'vlid') && pubC('Viejas').gente.length === 3
    && bandeja.some((b) => b.quien === id(900) && b.titulo === 'vlid salió de Viejas'),
  'a los 7 días salen, la crew sin nadie se borra, y a quien manda le llega');
  // 🏆 el cierre de los tiers, a la campana de la gente de cada crew que cambió
  const ta = CW.crewTiersAvisar(o, { sem: '2026-10-19', nombres: ['Bronce', 'Plata'], tarjeta: 4, cambios: [['Viejas', 0, 1], ['NoExiste', 0, 1]] });
  ok(ta.ok && ta.avisados === 3 && bandeja.some((b) => b.quien === id(900) && b.titulo === '🏆 Viejas sube a Plata')
    && CW.crewTiersAvisar(o, { sem: 'ayer', cambios: [] }).error === 'datos',
  'el cierre de los tiers le llega a la gente de la crew (la que no existe, nada)');
  // 🛡️ el escudo armado (29/10/2026): es el logo, sin filtro ni R2; sólo del catálogo; no va a «lo que aprobó el filtro»
  const ES = 'esc:escudo.micro.e41373.f6f6f6';
  const ce = yo(950, 'esca', { accion: 'crear', nombre: 'Con Escudo', sigla: 'CE', logo_url: undefined, logo_v: undefined, escudo: ES });
  const pubE = () => CW.crewsPublico(o).crews.find((c) => c.id === 'Con Escudo') || {};
  ok(ce.ok && ce.logo === 'ok' && pubE().logo === ES && !CW.crewLogosDueno(o).vistos.some((x) => x.id === 'Con Escudo')
    && !CW.crewLogosDueno(o).pend.some((x) => x.id === 'Con Escudo'), 'el escudo armado es el logo, sin revisión');
  // 🎨 desde el 26/12/2026 el color es libre (Dlx: «qué colores»), mientras el símbolo se distinga del fondo
  ok(CW.validarCrew({ accion: 'logo', escudo: 'esc:escudo.micro.123456.f6f6f6' }).escudo && CW.validarCrew({ accion: 'logo', escudo: 'esc:escudo.micro.123456.133556' }).error === 'escudo'
    && CW.validarCrew({ accion: 'logo', escudo: 'esc:escudo.micro.rojo.f6f6f6' }).error === 'escudo'
    && CW.validarCrew({ accion: 'logo', escudo: 'esc:escudo.micro.e41373.e41373' }).error === 'escudo'
    && CW.validarCrew({ accion: 'logo', escudo: 'https://x' }).error === 'escudo', 'el escudo, sólo con piezas del catálogo y colores que se distingan');
  const ES2 = 'esc:rombo.puno.0e0e10.f2b705';
  const le = yo(950, 'esca', { accion: 'logo', escudo: ES2, inicial: 9000 });
  ok(le.ok && pubE().logo === ES2 && !(le.viejos || []).some((u) => /^https:/.test(u)), 'cambiar al escudo: se ve ya');
  // 🛡️ guardar otra vez el escudo que ya tiene no cobra (31/12/2026: cobraba 1.000 más por tocar dos veces)
  const plata = (q) => db.prepare('SELECT COALESCE(SUM(monto), 0) AS n FROM tienda WHERE quien = ?').get(q).n;
  yo(955, 'escb', { accion: 'crear', nombre: 'Escudo Dos', sigla: 'ED', logo_url: undefined, logo_v: undefined, escudo: ES, inicial: 20000 });
  const pubF = () => CW.crewsPublico(o).crews.find((c) => c.id === 'Escudo Dos') || {};
  const le1 = yo(955, 'escb', { accion: 'logo', escudo: ES2, inicial: 20000 });
  const antes = plata(id(955));
  const le2 = yo(955, 'escb', { accion: 'logo', escudo: ES2, inicial: 20000 });
  ok(le1.precio > 0 && le2.ok && le2.precio === 0 && plata(id(955)) === antes && pubF().logo === ES2, 'el mismo escudo dos veces se paga una');
  // 💸 y cerrar la crew con una imagen pagada que nadie revisó la devuelve. ⏱️ Con el reloj quieto: dos cobros o dos
  // devoluciones en el mismo milisegundo son dos filas (el 31/12/2026 la segunda pisaba a la primera, y sólo en CI)
  const relojDe = Date.now, quieto = Date.now();
  Date.now = () => quieto;
  const lp = yo(955, 'escb', { accion: 'logo', logo_url: 'https://pub.r2.dev/logos-crews/pend.webp', logo_v: 'dudoso', inicial: 20000 });
  const le3 = yo(955, 'escb', { accion: 'logo', escudo: ES2, inicial: 20000 });
  ok(lp.logo === 'revisar' && le3.ok && le3.precio === 0 && plata(id(955)) === antes && !(le3.viejos || []).includes(ES2),
    'volver al escudo de siempre descarta la imagen que esperaba y devuelve lo que costó');
  yo(955, 'escb', { accion: 'logo', logo_url: 'https://pub.r2.dev/logos-crews/pend2.webp', logo_v: 'dudoso', inicial: 20000 });
  ok(plata(id(955)) === antes - lp.precio && yo(955, 'escb', { accion: 'borrar' }).cerrada && plata(id(955)) === antes,
    'cerrar la crew con un logo pagado en revisión devuelve lo que costó');
  Date.now = relojDe;

  // 🔀 quien cambia de nombre sigue en su crew (31/12/2026: dos personas salieron así, una era la Líder)
  CW.sembrar(o, { crews: [{ id: 'Renombres', gente: ['rviejo', 'rdos', 'rtres'] }] });
  db.prepare("UPDATE crew_miembros SET quien = ? WHERE k = 'rviejo'").run(id(970));
  db.prepare("UPDATE crews SET reps = ? WHERE id = 'Renombres'").run(JSON.stringify(['rviejo', 'rdos']));
  db.prepare("INSERT INTO crew_premios (sem, k, tipo, crew, monto, con, t) VALUES ('2026-12-21', 'rviejo', 'cofre', 'Renombres', 500, '', ?)").run(tv);
  db.prepare("INSERT INTO crew_respeto (sem, de, a, crew, t) VALUES ('2026-12-28', 'rdos', 'rviejo', 'Renombres', ?)").run(tv);
  const uno = (q, ...ps) => db.prepare(q).get(...ps);
  ok(CW.crewRenombrar(o, [['rviejo', 'rnuevo', '7999999999']]) === 0 && uno("SELECT k FROM crew_miembros WHERE k = 'rviejo'"),
    'si la cuenta no es la misma, no se le da la crew a otro');
  ok(CW.crewRenombrar(o, [['rviejo', 'rdos', id(970)], ['', 'x'], null, ['rno', 'rx', '']]) === 0, 'ni si el nombre nuevo ya está en una crew, ni con un par mal hecho');
  const vm = CW.crewVerificar(o, { sin: [], mudan: [['rviejo', 'rnuevo', id(970)]] }, tv + 5000);
  const rn = uno("SELECT * FROM crew_miembros WHERE k = 'rnuevo'");
  ok(vm.mudados === 1 && vm.marcados === 0 && vm.lideres === 0 && rn && rn.rol === 'lider' && rn.pend === 0 && rn.quien === id(970)
    && !uno("SELECT k FROM crew_miembros WHERE k = 'rviejo'") && uno("SELECT reps FROM crews WHERE id = 'Renombres'").reps === '["rnuevo","rdos"]'
    && uno("SELECT k FROM crew_premios WHERE sem = '2026-12-21' AND crew = 'Renombres'").k === 'rnuevo'
    && uno("SELECT a FROM crew_respeto WHERE de = 'rdos' AND crew = 'Renombres'").a === 'rnuevo',
  'con el nombre nuevo sigue de Líder, sin marca, con sus premios, su respeto y su lugar entre los representantes');
  // ↩️ y quien ya había salido por eso, de vuelta: el Líder de Colíder, porque hoy manda otro
  const tr = Date.now();
  CW.crewVerificar(o, { sin: [{ k: 'rnuevo' }] }, tr);
  CW.crewVencer(o, tr + CW.PEND_MS + 1);
  ok(!uno("SELECT k FROM crew_miembros WHERE k = 'rnuevo'") && uno("SELECT k FROM crew_miembros WHERE crew = 'Renombres' AND rol = 'lider'").k === 'rdos', 'así salía');
  const vv = CW.crewVerificar(o, { volver: [['rnuevo', 'rfinal', id(970)]] }, tr + CW.PEND_MS + 1000);
  const rf = uno("SELECT * FROM crew_miembros WHERE k = 'rfinal'");
  ok(vv.ok && vv.volvieron.join() === 'Renombres' && rf && rf.rol === 'colider' && rf.quien === id(970) && rf.pend === 0
    && uno("SELECT k FROM crew_miembros WHERE crew = 'Renombres' AND rol = 'lider'").k === 'rdos', 'vuelve a su crew');
  ok(CW.crewVerificar(o, { volver: [['rnuevo', 'rfinal', id(970)], ['nuncaestuvo', 'zz', '']] }, tr + CW.PEND_MS + 2000).volvieron.length === 0, 'una sola vez, y nadie que no haya salido así');
  // 🧩 las piezas del 16/11/2026: división, borde, tercer color y la sigla, que la pone el objeto y la sigue al cambiar
  const ES3 = 'esc:estandarte.sigla.1b2a4a.c9a227.partido.doble.7a1f3d';
  const l3 = yo(950, 'esca', { accion: 'logo', escudo: ES3 + '.ZZZ', inicial: 9000 });
  ok(l3.ok && pubE().logo === ES3 + '.CE', 'el escudo con la sigla lleva la de la crew, no la que manda la página');
  const ns = yo(950, 'esca', { accion: 'nombre', nombre: 'Con Escudo', sigla: 'cx', inicial: 9000 });
  ok(ns.ok && pubE().logo === ES3 + '.CX', 'cambiar la sigla cambia la del escudo');
  ok(CW.escudoOk('esc:escudo.micro.e41373.f6f6f6') && CW.escudoOk('esc:octagono.vinilo.0e0e10.ff8fc7.chevron.grueso.c9a227')
    && !CW.escudoOk('esc:escudo.corona.e41373.f6f6f6.cuadrado.fino.0e0e10')
    && !CW.escudoOk('esc:escudo.corona.e41373.f6f6f6.liso.fino.0e0e10.AB')
    && !CW.escudoOk('esc:escudo.corona.e41373.f6f6f6.liso.fino')
    && CW.conSigla('esc:escudo.corona.e41373.f6f6f6', 'AB') === 'esc:escudo.corona.e41373.f6f6f6',
  'las piezas nuevas valen; una división que no existe, la sigla sin su símbolo o el código a medias, no');
  // y al cerrarla, un escudo no va a la basura de R2
  ok(!CW.crewBasura(o, 500).some((u) => u.startsWith('esc:')), 'un escudo nunca va a la basura de R2');
  // 🆕 el relanzamiento: cerrar varias de una vez, con el aviso de cada una; las que no existen se dicen
  const antesC = CW.crewsPublico(o).crews.length;
  const rc = CW.crewsCerrar(o, { ids: ['Con Escudo', 'NoExiste'], aviso: ['🆕 Las crews se relanzan', '{nombre} se cerró: funda la tuya'] });
  ok(rc.ok && rc.cerradas.length === 1 && rc.no[0] === 'NoExiste' && CW.crewsPublico(o).crews.length === antesC - 1
    && bandeja.some((b) => b.quien === id(950) && b.cuerpo === 'Con Escudo se cerró: funda la tuya')
    && CW.crewsCerrar(o, { ids: [], aviso: ['a', 'b'] }).error === 'datos' && CW.crewsCerrar(o, { ids: ['x'] }).error === 'datos',
  'el relanzamiento cierra las de la lista y le avisa a su gente');
  // 🛠️ MODS (16/11/2026): Owner y Admin, como Líder de una crew ajena. Quién es mod lo dice el Worker (`mod_ok`)
  const FO = () => CW.crewsPublico(o).crews.find((c) => c.id === 'Follombia');
  const rolDe = (k) => (FO().gente.find((g) => g[0] === k) || [])[1];
  const comoMod = (x) => CW.crewAccion(o, Object.assign({ quien: id(990), de: 'moda', mod_ok: 'Follombia' }, x));
  const liderAntes = FO().gente.find((g) => g[1] === 'lider')[0];
  const otro = FO().gente.find((g) => g[1] !== 'lider')[0];
  ok(CW.validarCrew({ accion: 'entrada', entrada: 'abierta', mod_ok: 'Follombia' }).mod_ok === undefined,
    'la página no puede mandar `mod_ok`: lo pone el Worker');
  ok(comoMod({ accion: 'entrada', entrada: 'abierta' }).ok && FO().entrada === 'abierta' && !rolDe('moda'),
    'un mod cambia la entrada de una crew ajena sin entrar a ella');
  ok(comoMod({ accion: 'salir' }).error === 'accion' && comoMod({ accion: 'pedir', crew: 'KS' }).error === 'accion'
    && CW.crewAccion(o, { quien: id(990), de: 'moda', mod_ok: 'NoExiste', accion: 'desc', desc: 'Una descripción cualquiera' }).error === 'no_existe',
  'como mod no se sale ni se pide nada, y una crew que no existe no');
  ok(comoMod({ accion: 'desc', desc: 'Arreglada por la moderación de la Liga' }).ok && comoMod({ accion: 'nombre', nombre: 'Follombia', sigla: 'fmb', inicial: 0 }).precio === 0
    && FO().sigla === 'FMB', 'como mod el nombre y la descripción no cuestan nada');
  ok(comoMod({ accion: 'lider', a: otro }).ok && rolDe(otro) === 'lider' && rolDe(liderAntes) === 'colider'
    && FO().gente.filter((g) => g[1] === 'lider').length === 1, 'un mod pasa el liderazgo: el Líder de antes queda Colíder');
  const mm = CW.crewMia(o, { quien: id(990), de: 'moda', mod_ok: 'Follombia' });
  ok(mm.mod === true && mm.precio_nombre === 0 && mm.precio_logo === 0 && mm.rol === 'lider' && mm.crew.id === 'Follombia' && Array.isArray(mm.pedidos) && Array.isArray(mm.invitados)
    && CW.crewMia(o, { quien: id(990), de: 'moda' }).crew === null, 'crew-mia como mod: esa crew, con lo que ve su Líder');
  ok(db.prepare("SELECT COUNT(*) AS n FROM crew_log WHERE crew = 'Follombia' AND por = 'mod:moda'").get().n >= 3,
    'lo que hace un mod queda anotado con su nombre');
  // 🖼️ la portada: una escena nuestra, la cambia quien puede con el nombre, y queda anotada
  const ptDe = () => db.prepare("SELECT pt FROM crews WHERE id = 'Follombia'").get().pt;
  ok(comoMod({ accion: 'portada', pt: 'ia-luna' }).ok && ptDe() === 'ia-luna'
    && db.prepare("SELECT COUNT(*) AS n FROM crew_log WHERE crew = 'Follombia' AND que = 'portada' AND k = 'ia-luna' AND por = 'mod:moda'").get().n === 1, 'poner la portada: queda, y se sabe quién fue');
  ok(comoMod({ accion: 'portada', pt: 'no-existe' }).error && comoMod({ accion: 'portada' }).error && ptDe() === 'ia-luna', 'una escena inventada o vacía de datos no entra');
  ok(comoMod({ accion: 'portada', pt: '' }).ok && ptDe() === '', '«Sin portada» la quita de verdad');
  // 📊 los números del Dashboard: cuántos, de esta semana, sin nombres
  const nu = CW.crewNumeros(o);
  ok(nu.semana.creada >= 5 && nu.semana.link >= 2 && nu.semana.entro >= nu.semana.link && nu.hoy.crews >= 3 && nu.hoy.gente > 0
    && !JSON.stringify(nu).match(/[0-9]{15,}/), 'los números de las crews: armadas, entradas, links, y ningún ID');
}

console.log(mal ? `\n  🔴 ${mal} mal, ${bien} bien` : `  ✅ crews: ${bien} bien`);
if (mal) process.exit(1);
