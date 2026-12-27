// 🃏 La prueba de la tarjeta de crew: lo puro (bot/crew_carta.js) siempre, y el camino entero —borrador, revisión, aprobar,
// bajar de tier— sobre el objeto de verdad cuando hay `node:sqlite`. node bot/crew_carta_prueba.mjs
import * as C from './crew_carta.js';
import * as CW from './crews.js';

let mal = 0, bien = 0;
const ok = (c, t) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t); } };
const copia = (x) => JSON.parse(JSON.stringify(x));
const TODO = { t: 6, u: 99 };

// ── las plantillas y el azar: lo que se ofrece tiene que valer ──
const plan = Object.keys(C.PLANTILLAS), pal = Object.keys(C.PALETAS);
ok(plan.every((p) => pal.every((q) => { const c = C.desdePlantilla(p, q); c.frase = 'Rimas que pesan'; return C.cartaValida(c).carta && !C.cerradas(c, { t: 0, u: 0 }).length; })),
  'cada plantilla con cada paleta vale, y no trae nada cerrado para una crew en Bronce');
ok(plan.every((p) => C.abierto('silueta', C.PLANTILLAS[p].silueta, { t: 0, u: 0 })), 'ni una silueta cerrada');
let s = 7; const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
let azarMal = 0;
for (let i = 0; i < 500; i++) { const m = { t: i % 7, u: i % 14 }; const c = C.alAzar(m, azar); if (!C.cartaValida(c).carta || C.cerradas(c, m).length) azarMal += 1; }
ok(!azarMal, 'quinientas al azar: todas valen y ninguna usa algo que la crew no abrió (' + azarMal + ' mal)');

// ── la validación ──
// una guardada con el molde de antes (el del 27/12/2026 a la mañana): tiene que seguir valiendo aunque las plantillas cambien
const PZ = (x, y, t, lado) => (t ? { x, y, t, lado } : { x, y, lado });
const base = Object.assign(C.desdePlantilla('clasica', 'liga'), { piezas: { ovr: PZ(0, 0, 'm', 'izq'), logo: PZ(0, 3, 'c', 'izq'), pais: PZ(0, 6, 'm', 'izq'), foto: PZ(4, 0, 'g', 'der'), rapero: PZ(0, 8, 'g', 'centro'),
  suyas: PZ(0, 10, '', 'centro'), nombre: PZ(0, 12, 'm', 'izq'), tier: PZ(8, 12, 'm', 'der'), gente: PZ(0, 14, 'm', 'centro') } });
const cambia = (f) => { const c = copia(base); f(c); return C.cartaValida(c); };
ok(JSON.stringify(C.cartaValida(Object.assign(copia(base), { malo: '<script>', quien: 1 })).carta) === JSON.stringify(C.cartaValida(base).carta), 'lo que venga de más se pierde');
ok(cambia((c) => { c.silueta = 'constructor'; }).error && cambia((c) => { c.efecto = '__proto__'; }).error && cambia((c) => { c.a = 'red'; }).error === 'color'
  && cambia((c) => { c.piezas.logo.x = 1.5; }).error && cambia((c) => { c.piezas.logo.t = 'toString'; }).error && cambia((c) => { c.cifras.cuales = ['puntos', 'puntos']; }).error
  && cambia((c) => { c.piezas = null; }).error && C.cartaValida(null).error && C.cartaValida([]).error && cambia((c) => { c.fuerza = 9; }).error, 'lo que no está en el catálogo no pasa');
ok(C.OBLIGATORIAS.join() === 'foto,ovr,rapero,suyas,logo,nombre' && C.OBLIGATORIAS.every((q) => cambia((c) => { delete c.piezas[q]; }).error === 'falta_pieza' && C.sacar(base, q) === base), 'la foto, el OVR, el nombre y las cifras del rapero, y el logo y el nombre de la crew, van siempre');
ok(cambia((c) => { c.piezas.nombre.y = 5; }).error === 'mal_puesta' && cambia((c) => { c.piezas.gente.x = 3; }).cual === 'afuera', 'ni encimadas ni afuera');
ok(cambia((c) => { c.silueta = 'pico'; }).cual === 'corta' && !C.problemas(base).length, 'lo que la silueta corta no vale');
ok(cambia((c) => { c.texto = '202024'; }).error === 'no_se_lee' && cambia((c) => { c.fondo = 'partido'; c.b = 'f6f6f6'; }).error === 'no_se_lee' && cambia((c) => { c.fondo = 'liso'; c.b = 'f6f6f6'; }).carta,
  'la letra se lee en los dos fondos, si se ven los dos');
ok(C.fraseCarta('Entra a discord.gg/abc') === null && C.fraseCarta('mira algo.com ya') === null && C.fraseCarta('hola @everyone') === null && C.fraseCarta('x'.repeat(61)) === null
  && C.fraseCarta('  Del barrio   pa’l mundo ') === 'Del barrio pa’l mundo' && C.fraseCarta('') === '', 'la frase, sin links ni menciones');
ok(cambia((c) => { c.cifras = { cuales: ['puntos', 'gente', 'dias', 'letra', 'eventos'], forma: 'fila' }; }).error === 'cifras_fila', 'en una fila, hasta cuatro cifras');

// ── mover, poner y sacar ──
let c1 = C.sacar(base, 'gente');
ok(!c1.piezas.gente && C.sacar(c1, 'logo') === c1 && base.piezas.gente, 'sacar una pieza; el logo no se saca, y la de antes no cambia (deshacer)');
c1 = C.poner(c1, 'sigla', 'c');
ok(c1 && !C.problemas(c1).length, 'poner una pieza le busca lugar solo');
ok(C.poner(base, 'puesto', 'g') === null, 'si no entra en ningún lado, lo dice');
c1 = C.poner(base, 'logo', 'fondo');
ok(c1.piezas.logo.x === 0 && C.cartaValida(c1).carta && C.mover(c1, 'logo', 5, 5) === c1, 'el logo de fondo va detrás de todo y no choca');
ok(C.ponerCifras(base, ['puntos', 'gente', 'dias', 'letra', 'eventos'], 'fila') === null && C.cartaValida(C.ponerCifras(C.sacar(base, 'gente'), ['puntos', 'gente', 'dias', 'letra', 'eventos', 'podios'], 'fila') || C.ponerCifras(C.sacar(base, 'gente'), ['puntos'], 'fila')).carta
  && !C.ponerCifras(base, [], 'fila').piezas.cifras, 'cambiar las cifras las vuelve a acomodar');

// ── elegir, mover e intercambiar (27/12/2026) ──
const vale = (c) => !!c && !C.problemas(c).length, igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let pares = 0, cambian = 0, rotas = 0;
for (const p of plan) {
  const c = C.desdePlantilla(p, 'liga'), antes = JSON.stringify(c), qs = Object.keys(c.piezas).filter((q) => c.piezas[q].t !== 'fondo');
  qs.forEach((a, i) => qs.slice(i + 1).forEach((b) => { pares += 1; const n = C.intercambiar(c, a, b); if (!n) return; cambian += 1; if (!vale(n) || igual(n, c) || Object.keys(n.piezas).length !== Object.keys(c.piezas).length) rotas += 1; }));
  if (JSON.stringify(c) !== antes) rotas += 1;
}
ok(!rotas && cambian / pares > 0.95, 'intercambiar dos piezas cualquiera: casi siempre se puede y nunca queda mal (' + cambian + ' de ' + pares + ', ' + rotas + ' rotas)');
const sube = C.intercambiar(base, 'rapero', 'suyas');
ok(sube.piezas.suyas.y < sube.piezas.rapero.y && base.piezas.rapero.y < base.piezas.suyas.y && C.intercambiar(base, 'logo', 'logo') === null && C.intercambiar(base, 'logo', 'frase') === null, 'la de abajo sube y la de arriba baja');
let s1 = C.soltar(base, 'rapero', base.piezas.suyas.x, base.piezas.suyas.y);
ok(s1.hizo === 'cambio' && s1.con === 'suyas' && vale(s1.carta), 'soltarla encima de otra las cambia de lugar');
s1 = C.soltar(C.sacar(base, 'gente'), 'suyas', 0, 14);
ok(s1.hizo === 'movio' && s1.carta.piezas.suyas.y === 14 && C.soltar(base, 'logo', base.piezas.logo.x, base.piezas.logo.y).hizo === 'nada' && vale(C.soltar(base, 'nombre', 90, -40).carta), 'soltarla en un lugar libre la deja ahí, y afuera nunca queda');
ok(C.empujar(base, 'logo', 1, 0).carta.piezas.logo.x === 1 && C.empujar(base, 'suyas', 0, -1).con === 'rapero' && C.empujar(base, 'rapero', 1, 0).hizo === 'nada', 'las flechas: un cuadro, o cambia con la que está pegada');
let flechas = 0; { let c = C.desdePlantilla('retrato', 'mar'); const az = azar; for (let i = 0; i < 400; i++) { const qs = Object.keys(c.piezas), q = qs[Math.floor(az() * qs.length)], d = [[0, 1], [0, -1], [1, 0], [-1, 0]][Math.floor(az() * 4)]; c = az() < 0.5 ? C.empujar(c, q, ...d).carta : C.soltar(c, q, az() * 14 - 1, az() * 18 - 1).carta; if (!vale(c)) flechas += 1; } }
ok(!flechas, 'cuatrocientos movimientos seguidos sin dejar una pieza encima de otra ni cortada');
const l0 = C.caja(base, 'logo'), fon = C.poner(base, 'logo', 'fondo');
ok(C.queHay(base, l0.x + 1, l0.y + 1) === 'logo' && C.queHay(base, 3.5, 7.5) === '' && C.queHay(fon, 3.5, 7.5) === 'logo' && C.queHay(fon, 1, fon.piezas.nombre.y + 0.5) === 'nombre', 'qué pieza se está tocando');
let formas = 0; const noFormas = []; for (const p of plan) for (const k of Object.keys(C.SILUETAS)) { formas += 1; if (!vale(C.con1(C.desdePlantilla(p, 'liga'), 'silueta', k))) noFormas.push(p + '>' + k); }
ok(noFormas.length <= 3, 'cambiar la forma acomoda las piezas solo (' + noFormas.join(' ') + ' de ' + formas + ')');
ok(pal.every((q) => Object.keys(C.ESCENAS).every((e) => !C.noSeLee(C.con1(C.desdePlantilla('portada', q), 'escena', e)).length)), 'con cualquier escena y cualquier paleta la letra se lee');
ok(C.cartaValida(C.vestir(base, 'nombre', { piel: 'cinta', giro: -2, tinta: 'acento' })).carta.piezas.nombre.piel === 'cinta' && C.cartaValida(C.vestir(base, 'nombre', { piel: 'redondo' })).error && C.cartaValida(C.vestir(base, 'nombre', { giro: 90 })).error
  && C.cartaValida(C.vestir(base, 'logo', { piel: 'constructor' })).error && cambia((c) => { c.escena = 'https://x.com/a.png'; }).error && cambia((c) => { c.velo = 0; }).error && igual(C.cartaValida(C.vestir(base, 'nombre', { piel: 'suelta', giro: 0, tinta: 'texto' })).carta, C.cartaValida(base).carta), 'cómo va puesta cada pieza sale del catálogo, y lo de siempre no se guarda');

// ── es de cada rapero (27/12/2026) ──
ok(plan.every((p) => ['m', 'a', 'l', 'g', 'q', 'x', 'fondo'].includes(C.PLANTILLAS[p].piezas.foto.t) && C.desdePlantilla(p, 'liga').suyas.cuales.join() === C.SEIS.join()), 'en todas las plantillas están su foto y las seis de la Temporada');
const por = C.desdePlantilla('portada', 'liga'), enCara = C.mover(por, 'rol', 4, 4);
ok(C.cartaValida(enCara).cual === 'tapa' && C.soltar(por, 'rol', 4, 4).hizo !== 'movio' && vale(C.soltar(por, 'rol', 4, 4).carta) && !C.problemas(C.mover(base, 'pais', 0, 5)).some((z) => z[0] === 'tapa'), 'con la foto de fondo nada tapa la cara');
ok(C.poner(por, 'logo', 'fondo') === null && C.cartaValida(Object.assign(copia(por), { piezas: Object.assign(copia(por.piezas), { logo: { x: 0, y: 0, t: 'fondo', lado: 'centro' } }) })).error === 'mal_puesta', 'de fondo va una sola: la foto o el logo');
ok(plan.filter((p) => p !== 'mural').every((p) => { const n = C.poner(C.desdePlantilla(p, 'liga'), 'foto', 'fondo'); return !n || C.cartaValida(n).carta; }), 'llevar la foto al fondo acomoda lo demás, o avisa');
ok(cambia((c) => { c.suyas.cuales = ['gente']; }).cual === 'suyas' && cambia((c) => { c.suyas.cuales = C.SEIS.concat('duelos'); }).error === 'cifras_fila' && C.SEIS.every((k) => cambia((c) => { c.suyas.cuales = C.SEIS.filter((x) => x !== k); }).error === 'falta_pieza') && C.ponerCifras(base, ['duelos'], 'fila', 'suyas') === null, 'las seis de la Temporada no se sacan, y en un renglón no entra otra');
const dosB = C.ponerCifras(C.sacar(base, 'gente'), ['puntos', 'gente'], 'fila');
ok(C.rotulo(dosB, 'cifras', 'puntos') === 'Puntos crew' && C.rotulo(dosB, 'cifras', 'gente') === 'Gente' && C.rotulo(dosB, 'suyas', 'puntos') === 'PTS', 'los puntos de la crew y los suyos no se confunden');
ok(JSON.stringify(C.ROL_CARTA) === JSON.stringify(CW.ROL_NOMBRE) && C.DEL_RAPERO.every((q) => q in C.PIEZAS) && Object.keys(C.PIEZAS).every((q) => C.NOMBRE_PIEZA[q] && (C.PIEZAS[q] || C.BLOQUES[q])), 'los roles son los de la crew, y cada pieza tiene nombre y tamaño');
ok(pal.every((q) => plan.every((p) => !C.noSeLee(C.desdePlantilla(p, q)).length)), 'también sobre una foto cualquiera la letra se lee');

// ── las seis y los estilos, contra la Temporada de verdad (27/12/2026) ──
{ const fs = await import('node:fs'), lee = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
  const st = lee('../01_Temporada/normal_v3.py').match(/st\s*=\s*\[\(pts[\s\S]*?'MW'\)/)[0];
  ok([...st.matchAll(/'([A-Z]+)'\)/g)].map((m) => m[1]).join() === C.SEIS.map((k) => C.SUYAS[k][0]).join(), 'las mismas seis siglas que la Temporada, en su orden');
  const py = lee('../comun/estilos_juego.py'), jsx = lee('../web/src/crewcarta.jsx'), n = (re, t) => (t.match(re) || [])[1];
  const [a, z] = n(/^BANDA = \((.*?)\)/m, py).split(',').map(Number), alto = (z - a - 6) / 3, y = [0, 1, 2].map((i) => Math.round((a + alto / 2 + i * (alto + 3)) * 10) / 10);
  ok(n(/EST_X = ([\d.]+)/, jsx) === n(/'temporada':\s*\{'borde': 5, 'x': ([\d.]+)/, py) && n(/EST_Y = \[(.*?)\]/, jsx) === y.join(', ') && Number(n(/EST_LADO = (\d+)/, jsx)) === Number(n(/^LADO = ([\d.]+)/m, py)), 'los estilos de juego van en el mismo lugar que en la Temporada'); }

// ── lo que se gana ──
const listas = { silueta: C.SILUETAS, fondo: C.FONDOS, escena: C.ESCENAS, textura: C.TEXTURAS_CARTA, marco: C.MARCOS, letra: C.LETRAS, efecto: C.EFECTOS };
ok(Object.entries(C.ABRE).every(([l, g]) => Object.entries(g).every(([k, p]) => listas[l][k] && (p.t || p.u) && !(p.t < 4))) && C.QUE_LISTAS.every((l) => C.opciones(l, TODO).every((x) => x.abierta && x.nombre)),
  'todo lo que se gana existe, tiene nombre y se puede abrir');
ok(C.leFalta('efecto', 'llamas', { t: 4, u: 11 }) === '1 semana unida más' && C.leFalta('marco', 'fuego', { t: 4, u: 0 }) === 'llegar a Leyenda' && C.leFalta('efecto', 'brillo', { t: 4, u: 2 }) === '', 'lo que falta, en palabras');
ok(C.proximo({ t: 4, u: 0 }).faltan === 2 && C.proximo({ t: 6, u: 50 }) === null, 'lo próximo que se abre');
const deMaestro = Object.assign(copia(base), { efecto: 'aura', marco: 'metal' });
ok(C.comoSeVe(deMaestro, { t: 4, u: 0 }).efecto === 'ninguno' && C.comoSeVe(deMaestro, { t: 4 }).marco === 'metal' && C.comoSeVe(deMaestro, { t: 3 }).marco === 'fino' && C.comoSeVe(deMaestro, { t: 5 }).efecto === 'aura' && deMaestro.efecto === 'aura',
  'al bajar de Maestro se apaga lo de Maestro, y al volver vuelve');
ok(C.abreTier(4).join() === 'Marco: Metal' && [5, 6].every((x) => C.abreTier(x).length) && [0, 1, 2, 3].every((x) => !C.abreTier(x).length), 'cada tier de Diamante para arriba abre algo, y se dice qué');

// ── la Temporada, en edición crew: su medida, el OVR y los cinco (27/12/2026) ──
ok(C.ANCHO === 300 && C.ALTO === 438 && Object.values(C.SILUETAS).every((ps) => Math.abs(Math.max(...ps.map((p) => p[1])) - 438) < 4), 'mide lo mismo que la Temporada, y cada forma llega hasta abajo');
ok(plan.every((p) => C.PLANTILLAS[p].piezas.ovr) && ['foto', 'ovr', 'rapero'].every((q) => C.agrandar(C.vestir(base, q, { t: Object.keys(C.PIEZAS[q])[0] }), q, -1) === null) && cambia((c) => { c.piezas.ovr.t = 'c'; }).error && cambia((c) => { c.piezas.rapero.t = 'c'; }).error,
  'el OVR está en todas las plantillas, y él, la foto y el nombre tienen un mínimo que no se puede bajar');
{ const D = 86400000, g = (n, falta, ahora) => C.porGente(n, falta, ahora);
  ok(g(5, 0, 9 * D).prendida && g(5, 1, 99 * D).prendida && g(4, 0, 9 * D).prendida && g(4, D, 7 * D).prendida && !g(4, D, 8 * D).prendida && g(3, D, 2 * D).faltan === 2 && g(3, D, 2 * D).hasta === 8 * D, 'con cinco se ve; con menos, una semana, y se apaga'); }
{ const py = (await import('node:fs')).readFileSync(new URL('./crews_tiers.py', import.meta.url), 'utf8'); ok(Number((py.match(/^GENTE_TARJETA = (\d+)/m) || [])[1]) === C.MIN_GENTE, 'los cinco son los mismos en bot/crews_tiers.py'); }

// ── sobre el objeto ──
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el camino entero no se prueba');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...ps) { const st = db.prepare(String(q).trim()); if (/^\s*(SELECT|WITH)/i.test(q)) { const r = st.all(...ps); return { toArray: () => r }; } st.run(...ps); return { toArray: () => [] }; } };
  const campana = [];
  const o = { sql, state: { storage: { transactionSync: (f) => f() } }, ajustes: () => ({}), leer: () => null, cuentaCambio: () => true, saldo: () => 9000,
    aBandeja: (quien, clave, tipo, titulo, cuerpo) => campana.push({ quien, titulo, cuerpo }) };
  db.exec('CREATE TABLE tienda (id TEXT PRIMARY KEY, ref INTEGER, quien TEXT, monto INTEGER, t INTEGER)');
  db.exec('CREATE TABLE servidor (quien TEXT, temporada TEXT, sv TEXT, de TEXT, t INTEGER, fijo INTEGER)');
  db.exec('CREATE TABLE sigue (quien TEXT, a TEXT, t INTEGER, de TEXT)');
  db.exec('CREATE TABLE persona (k TEXT PRIMARY KEY, v TEXT NOT NULL, t INTEGER NOT NULL)');
  CW.crewTablas(sql); CW.crewTablas(sql);
  const id = (n) => String(7000000000 + n);
  const yo = (n, k, x) => CW.crewAccion(o, Object.assign({ quien: id(n), de: k, inicial: 9000, desde: 0 }, x.carta ? CW.validarCrew(x) : x));
  const pub = () => CW.crewsPublico(o).crews.find((c) => c.id === 'Los del Barrio');
  const tiers = (m, extra) => CW.crewTiersAvisar(o, Object.assign({ sem: '2026-12-21', nombres: [], cambios: [], meritos: m }, extra));
  const nueva = { accion: 'crear', nombre: 'Los del Barrio', sigla: 'LDB', desc: 'La crew de la prueba', entrada: 'abierta' };
  ok(yo(1, 'ana', Object.assign({ escudo: 'esc:escudo.micro.e41373.f6f6f6~o-corona' }, nueva)).error === 'adorno', 'una crew nueva no nace con adornos ganados');
  ok(yo(1, 'ana', Object.assign({ escudo: 'esc:placa.micro.0e0e10.f2b705~t-puntos,o-cinta' }, nueva)).ok && pub().logo === 'esc:placa.micro.0e0e10.f2b705.LDB~t-puntos,o-cinta', 'nace con textura y su sigla en la cinta');
  ok(yo(1, 'ana', { accion: 'nombre', nombre: 'Los del Barrio', sigla: 'DLB' }).ok && pub().logo.includes('.DLB~'), 'si cambia la sigla, cambia la de la cinta');
  db.prepare("INSERT INTO crew_miembros (k, crew, rol, quien, desde) VALUES ('bea', 'Los del Barrio', 'colider', ?, 1)").run(id(2));
  ok(yo(2, 'bea', { accion: 'carta_guardar', carta: base }).error === 'rol', 'sólo el Líder la diseña');
  const lujo = Object.assign(copia(base), { efecto: 'brillo' });
  const g = yo(1, 'ana', { accion: 'carta_guardar', carta: lujo });
  ok(g.ok && g.cerradas.length === 1 && CW.crewMia(o, { quien: id(1), de: 'ana' }).carta.borrador.efecto === 'brillo' && !pub().carta, 'el borrador se guarda desde Bronce, con cosas cerradas, y no lo ve nadie más');
  ok(CW.crewMia(o, { quien: id(2), de: 'bea' }).carta === undefined, 'ni el Colíder ve el borrador');
  const falta5 = yo(1, 'ana', { accion: 'carta_enviar' });
  ok(falta5.error === 'carta_gente' && falta5.faltan === 3, 'con menos de cinco no se manda, y dice cuántos faltan');
  const entra = (k, n, pend = 0) => db.prepare("INSERT INTO crew_miembros (k, crew, rol, quien, desde, pend) VALUES (?, 'Los del Barrio', 'miembro', ?, 2, ?)").run(k, id(n), pend);
  entra('caro', 3); entra('dani', 4); entra('eli', 5, Date.now() + 5 * 86400000);
  ok(yo(1, 'ana', { accion: 'carta_enviar' }).faltan === 1, 'quien no se verificó todavía no cuenta');
  db.exec("UPDATE crew_miembros SET pend = 0 WHERE k = 'eli'");
  ok(tiers({ 'Los del Barrio': [0, 0, 1], 'No Existe': [6, 6, 9], X: ['6', 1, 1] }).meritos === 1 && pub().mer.join() === '0,1', 'los méritos los manda el ciclo, sólo de crews que existen');
  ok(yo(1, 'ana', { accion: 'carta_enviar' }).error === 'carta_cerrada', 'con algo cerrado no se manda');
  tiers({ 'Los del Barrio': [0, 0, 2] });
  ok(yo(1, 'ana', { accion: 'carta_enviar' }).espera && !pub().carta, 'con dos semanas unidas, sí, aunque esté en Bronce: queda esperando y todavía no se ve');
  const enviada = CW.crewCartasDueno(o)[0];
  ok(enviada && enviada.carta.efecto === 'brillo' && !JSON.stringify(enviada).includes('70000000'), 'llega al Dashboard, sin ningún Discord ID');
  ok(CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', v: enviada.v - 1, si: true }).error === 'cambio', 'no se aprueba una que nadie vio');
  ok(CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', v: enviada.v }).error === 'motivo', 'para pedir un arreglo hay que decir cuál');
  ok(CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', v: enviada.v, motivo: 'Cambia la frase' }).ok && CW.crewMia(o, { quien: id(1), de: 'ana' }).carta.motivo === 'Cambia la frase'
    && CW.crewMia(o, { quien: id(1), de: 'ana' }).carta.borrador, 'el arreglo pedido le llega al Líder, con su borrador intacto');
  ok(yo(1, 'ana', { accion: 'carta_enviar' }).ok && yo(1, 'ana', { accion: 'carta_retirar' }).ok && !CW.crewCartasDueno(o).length && yo(1, 'ana', { accion: 'carta_enviar' }).ok, 'se puede retirar y volver a mandar: un arreglo no gasta el cambio');
  campana.length = 0;
  ok(CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', v: CW.crewCartasDueno(o)[0].v, si: true }).ok && pub().carta.efecto === 'brillo' && campana.length === 5, 'aprobada: se ve, y se entera toda la crew');
  ok(yo(1, 'ana', { accion: 'carta_enviar', carta: base }).error === 'carta_espera', 'cambiarla, una vez cada 30 días');
  // cuál muestra cada uno en el lugar de su Temporada
  const usa = (n, k, si) => yo(n, k, CW.validarCrew({ accion: 'carta_usar', si }));
  ok(pub().ed === undefined && usa(3, 'caro', true).usa === true && pub().ed.join() === 'caro', 'nadie la lleva hasta que la elige, y cada quien elige la suya');
  ok(usa(3, 'caro', false).usa === false && pub().ed === undefined && usa(9, 'zoe', true).error === 'sin_crew', 'se puede volver a la normal, y sin crew no hay cuál elegir');
  ok(CW.crewAccion(o, { accion: 'carta_usar', si: true, quien: id(9), de: 'zoe', mod_ok: 'Los del Barrio' }).error === 'accion' && !CW.MOD_ACCIONES.includes('carta_usar'), 'la moderación no elige por nadie');
  usa(3, 'caro', true); usa(5, 'eli', true);
  db.exec('UPDATE crews SET carta_t = carta_t - ' + (C.CAMBIO_MS + 1));
  ok(yo(1, 'ana', { accion: 'carta_enviar', carta: lujo }).error === 'carta_igual' && yo(1, 'ana', { accion: 'carta_enviar', carta: base }).ok && pub().carta.efecto === 'brillo', 'pasados los 30, sí; mientras se revisa se sigue viendo la de antes');
  const vigia = () => { campana.length = 0; CW.crewLimpiar(o); return campana; };
  // leer las crews también corre la pasada: se cuenta lo que avisó esa lectura
  const mira = () => { campana.length = 0; return pub(); };
  ok(!vigia().length && pub().carta, 'con cinco, el vigía no toca nada');
  db.exec("DELETE FROM crew_miembros WHERE k = 'eli'");
  ok(mira().carta && campana.length === 2 && campana[0].titulo.startsWith('⏳') && campana[0].cuerpo.includes('Falta 1 miembro') && pub().carta && !vigia().length, 'si bajan a cuatro se sigue viendo, y se le avisa una vez al Líder y al Colíder');
  const mia = CW.crewMia(o, { quien: id(1), de: 'ana' }).carta;
  ok(mia.faltan === 1 && mia.prendida && Math.abs(mia.hasta - Date.now() - C.PLAZO_MS) < 5000, 'el Líder ve cuántos faltan y hasta cuándo');
  ok(pub().ed.join() === 'caro', 'quien sale de la crew deja de mostrarla');
  db.exec('UPDATE crews SET carta_falta_t = carta_falta_t - ' + (C.PLAZO_MS + 1));
  ok(!mira().carta && campana.length === 2 && campana[0].titulo.includes('se apagó') && !vigia().length && db.prepare('SELECT carta FROM crews').get().carta, 'pasada la semana se apaga, avisa una vez y el diseño queda guardado');
  ok(pub().ed.join() === 'caro' && usa(4, 'dani', true).error === 'carta_apagada' && usa(4, 'dani', false).ok, 'apagada no se puede elegir, y a quien la llevaba se le guarda');
  entra('eli', 5);
  ok(mira().carta.efecto === 'brillo' && campana.length === 2 && campana[0].titulo.includes('volvió') && !vigia().length && db.prepare('SELECT carta_falta_t AS f, carta_apagada AS a FROM crews').get().f === 0, 'al volver a ser cinco se prende la misma');
  ok(pub().ed.join() === 'caro', 'quien la llevaba la vuelve a mostrar sola, y quien se fue y volvió empieza con la normal');
  campana.length = 0;
  tiers({ 'Los del Barrio': [4, 4, 2] }, { nombres: ['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante'], cambios: [['Los del Barrio', 3, 4]] });
  ok(campana.length === 5 && campana[0].cuerpo.startsWith('Abrieron para su tarjeta: marco metal.'), 'al subir a Diamante se dice qué se abrió');
  ok(yo(1, 'ana', { accion: 'logo', escudo: 'esc:escudo.micro.e41373.f6f6f6~o-corona' }).ok && yo(1, 'ana', { accion: 'logo', escudo: 'esc:escudo.micro.e41373.f6f6f6~o-llamas' }).error === 'adorno', 'la corona se gana en Diamante; las llamas, con cuatro semanas unidas');
  tiers({ 'Los del Barrio': [1, 4, 2] });
  ok(yo(1, 'ana', { accion: 'logo', escudo: 'esc:rombo.micro.e41373.f6f6f6~o-corona' }).ok, 'y la corona no se pierde al bajar');
  ok(CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', quitar: true, motivo: 'x' }).ok && !db.prepare('SELECT carta FROM crews').get().carta && CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', quitar: true }).error === 'cambio', 'la moderación la puede quitar');
  ok(yo(1, 'ana', { accion: 'borrar' }).ok && db.prepare('SELECT COUNT(*) AS n FROM crew_meritos').get().n === 0, 'al cerrar la crew se van sus méritos');
}
console.log(mal ? '  🔴 tarjeta de crew: ' + mal + ' mal, ' + bien + ' bien' : '  ✅ tarjeta de crew: ' + bien + ' bien');
process.exit(mal ? 1 : 0);
