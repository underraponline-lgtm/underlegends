// 🗳️ La prueba de la votación de las rimas (19/12/2026), sobre SQLite de Node con un R2 de mentira: la cuenta del promedio, quién
// vota, que sea en ciego de verdad (lo que viaja), sin autovoto, a medias y después, el cierre, y que «usar este orden» deje
// `decision.json` con lo demás intacto y sin el OK. node bot/voto_rimas_prueba.mjs
import * as RV from './voto_rimas.js';
import * as GR from './grabados.js';
import { firma } from './fotos_video.js';
import worker from './worker.js';

let mal = 0, bien = 0;
const ok = (c, t, extra) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 500) : '')); } };
const DLX = '739338101603696681', ANA = '111111111111111111', BEA = '222222222222222222', CAM = '333333333333333333', DIRE = '444444444444444444', NADIE = '555555555555555555', NUEVA = '666666666666666666';
const S = 'secreto', V = 'minutazos-1', T0 = Date.UTC(2026, 11, 20, 18);

// ── la cuenta ──
{
  const cs = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const vs = (quien, ns) => ns.map((nota, i) => ({ quien, c: cs[i].id, nota })).filter((x) => x.nota != null);
  const R = RV.ranking(cs, [...vs('exigente', [6, 5, 3, 1]), ...vs('generoso', [10, 9, 8, 7])]);
  ok(R.map((x) => x.id).join('') === 'abcd' && R[0].n === 2, 'dos que ordenan igual con escalas distintas: el mismo orden', R);
  const con = RV.ranking(cs, [...vs('exigente', [6, 5, 3, 1]), ...vs('todo10', [10, 10, 10, 10])]);
  const solo = RV.ranking(cs, vs('exigente', [6, 5, 3, 1]));
  ok(con.map((x) => x.id).join('') === solo.map((x) => x.id).join(''), 'el que pone todo 10 no mueve el orden');
  // sin ajustar, «b» gana por el que sólo reparte notas altas
  const A = RV.ranking(cs, [...vs('x', [5, 1, 3, 3]), ...vs('y', [5, 1, 3, 3]), ...vs('alto', [9, 10, 9, 9])]);
  ok(A[0].id === 'a' && A.find((x) => x.id === 'b').nota < A[0].nota, 'una nota vale contra las de esa persona', A);
  const N = RV.ranking(cs, [...vs('x', [0, 8, 7, 6]), ...vs('y', [0, 7, 8, 6]), ...vs('z', [10, 7, 7, 6])]);
  ok(N.find((x) => x.id === 'a').no === 2 && N.find((x) => x.id === 'a').dividida && !N.find((x) => x.id === 'b').dividida, 'las que la gente no se pone de acuerdo se marcan', N);
  ok(RV.ranking(cs, vs('poco', [10, 1])).every((x) => x.n === 0 && x.nota === null), 'con dos notas no se sabe cómo puntúa: no cuenta');
  ok(RV.ranking(cs, []).length === 4, 'sin votos no se rompe');
}
// ── ✍️ las notas pegadas de un mensaje ──
{
  const cs = ['Chico', 'Pancho', 'Six', 'Makmah', 'Six'].map((quien, i) => ({ id: 'c' + (i + 1), quien, num: i + 1 }));
  const lee = (t, al) => { const r = RV.leerNotas(t, cs, al); return cs.map((c) => (c.id in r.notas ? r.notas[c.id] : '-')).join(' ') + (r.sobra.length ? ' | ' + r.sobra.join(';') : ''); };
  for (const [t, va, al] of [
    ['1. 8\n2. 9\n3. 7.5\n4. 10\n5. 6', '8 9 7.5 10 6'], ['1.8\n2.9\n3.7\n4.10\n5.6', '8 9 7 10 6'], ['1) 8/10\n2) 9/10\n3) 7,5/10', '8 9 7.5 - -'],
    ['Minuto 1: 8\nMinuto 2: 9', '8 9 - - -'], ['#1 = 8\n#5 - 10', '8 - - - 10'], ['1: 8, 2: 9, 3: 7', '8 9 7 - -'], ['1 8\n2 9\n3 10\n4 5\n5 6', '8 9 10 5 6'],
    ['Chico 9\nPancho: 8,5\nmakmah - 10/10', '9 8.5 - 10 -'], ['1. Chico: 9\n2. Pancho 8', '9 8 - - -'], ['Six 9', '- - - - - | Six 9'], ['4: no la pondría\n1: 3', '3 - - 0 -'],
    ['8 9 7 10 6', '8 9 7 10 6'], ['8, 9, 7, 10, 6', '8 9 7 10 6'], ['8,9,7,10,6', '8 9 7 10 6'], ['8\n9.5\n7\n10\n6', '8 9.5 7 10 6'], ['8 9 7 10 6', '6 10 7 9 8', true], ['8/10 9/10 7/10', '8 9 7 - -'],
    ['Bro te mando las notas\n1: 8\nese estuvo durísimo\n2: 9', '8 9 - - - | Bro te mando las notas;ese estuvo durísimo'], ['1: 85\n2: 11', '- - - - - | 1: 85;2: 11'], ['9: 8', '- - - - - | 9: 8'], ['', '- - - - -'],
  ]) ok(lee(t, al) === va, 'leer «' + t.replace(/\n/g, ' / ') + '»', lee(t, al));
}
// ── el documento del motor ──
const aud = (x) => 'motor/tematico/voto/' + x.repeat(40).slice(0, 40) + '.m4a';
const cand = (id, quien, ids, l) => ({ id, quien, ids, ev: 'Final de prueba', letra: 'línea de ' + id, dur: 60.4, audio: aud(l), s: 1000, nota: 9.9 });
const DOC = { v: 1, id: V, nombre: 'Los mejores minutazos #1', t: 5, candidatas: [cand('ev1/a@1', 'Ana', [ANA], 'a'), cand('ev1/b@2', 'Rival', [], 'b'), cand('ev2/c@3', 'Camilo', [], 'c'), cand('ev3/d@4', 'Dante', [], 'd')] };
{
  const d = RV.limpiarDoc(DOC, V);
  ok(d.candidatas.length === 4 && !('nota' in d.candidatas[0]) && d.candidatas[0].dur === 60, 'la nota de la máquina no se guarda ni si viene');
  ok(RV.limpiarDoc(DOC, 'otro-1').error && RV.limpiarDoc({ v: 1, id: V, candidatas: [cand('x', 'x', [], 'x')] }, V).error === 'vacia'
    && RV.limpiarDoc(Object.assign({}, DOC, { candidatas: DOC.candidatas.map((c) => Object.assign({}, c, { audio: 'fotos/t1/ana.webp' })) }), V).error === 'vacia', 'lo que no es una votación, o apunta a otra cosa de R2, no entra');
}

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) { console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba'); process.exit(mal ? 1 : 0); }
async function objeto() {
  const db = new DatabaseSync(':memory:'), r2 = new Map();
  const sql = { exec(q, ...ps) {
    const st = db.prepare(String(q).trim());
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(q)) { const rows = st.all(...ps); return { toArray: () => rows }; }
    st.run(...ps);
    return { toArray: () => [] };
  } };
  RV.tablas(sql);
  const o = { sql, r2, roles: {}, datos: { staffweb: { miembros: [{ id: BEA, n: 'Bea' }] }, roles_dir: { dir: [{ id: CAM, k: 'camilo', n: 'Camilo 🇨🇴' }] } },
    leer(k) { return this.datos[k] || null; }, rolesPanelDe(q) { return this.roles[q] || []; }, nombrePor: (q) => 'n' + q.slice(0, 1), claveDe: () => '',
    env: { DISCORD_TOKEN: S, CARTAS: { get: async (k) => (r2.has(k) ? { text: async () => r2.get(k) } : null), put: async (k, x) => { r2.set(k, x); }, delete: async (k) => { r2.delete(k); } } } };
  r2.set(await RV.claveDoc(S, V), JSON.stringify(DOC));
  r2.set(await RV.claveIndice(S), JSON.stringify({ v: 1, videos: [{ id: V, nombre: DOC.nombre, n: 4, t: 5 }] }));
  return o;
}
const pon = async (o, quien, notas, ahora = T0) => { const x = await RV.ver(o, { v: V, quien }, ahora); for (let i = 0; i < x.rimas.length; i++) await RV.votar(o, { v: V, quien, c: x.rimas[i].c, nota: notas(x.rimas[i]) }, ahora); };

// ── quién vota ──
{
  const o = await objeto();
  o.roles[ANA] = ['moderador'];
  ok(RV.puede(o, DLX, false, DLX) && RV.puede(o, ANA, false, DLX) && RV.puede(o, BEA, false, DLX) && RV.puede(o, DIRE, true, DLX), 'el dueño, un rol del Dashboard, el Staff Web y la Directiva');
  ok(RV.puede(o, NADIE, false, DLX) === false && RV.puede(o, '', true, DLX) === false, 'nadie más');
  ok(RV.puede(o, NADIE, null, DLX) === null && RV.puede(o, BEA, null, DLX) === true, 'si Discord no contesta, se dice «prueba en un rato» (y al staff no le hace falta)');
}
// ── abrir, en ciego, sin autovoto, a medias ──
{
  const o = await objeto();
  ok((await RV.lista(o, DLX, T0)).sin_abrir[0].v === V, 'la que dejó el motor aparece para abrir');
  ok((await RV.abrir(o, { v: 'respuestas-9', dias: 3 }, T0)).error && (await RV.abrir(o, { v: V, dias: 0 }, T0)).error, 'sin candidatas o sin cierre no se abre');
  ok((await RV.abrir(o, { v: V, dias: 3 }, T0)).cierra === T0 + 3 * RV.DIA, 'se abre con su cierre');
  const b = await RV.ver(o, { v: V, quien: BEA }, T0), d = await RV.ver(o, { v: V, quien: DIRE }, T0);
  const texto = JSON.stringify(Object.assign({}, b, { rimas: b.rimas.map((x) => Object.assign({}, x, { a: 0, letra: '' })) }));
  ok(b.rimas.length === 4 && !b.resultado && !/ev1|ev2|Ana|Rival|Camilo|puesto|quien/.test(texto) && b.rimas.every((x) => Object.keys(x).sort().join() === 'a,c,dur,letra,nota'), 'no viaja de quién es, ni el id, ni puesto, ni nota, ni votos', texto);
  const orden = (x) => x.rimas.map((y) => y.letra).join('|');
  let distintos = 0;
  for (let i = 0; i < 12; i++) if (orden(await RV.ver(o, { v: V, quien: '70000000000000000' + i }, T0)) !== orden(b)) distintos += 1;
  ok(orden(await RV.ver(o, { v: V, quien: BEA }, T0)) === orden(b) && distintos >= 8, 'el orden es de cada uno, y para esa persona siempre el mismo', distintos);
  ok(!b.rimas.some((x) => d.rimas.some((y) => y.c === x.c)), 'la ficha de uno no le sirve a otro');
  const a = await RV.ver(o, { v: V, quien: ANA }, T0), c = await RV.ver(o, { v: V, quien: CAM }, T0);
  ok(a.rimas.length === 3 && a.tuyas === 1 && !a.rimas.some((x) => /ev1\/a/.test(x.letra)), 'la suya no se le muestra');
  ok(c.rimas.length === 3 && c.tuyas === 1, 'tampoco si el motor no supo su cuenta: por su nombre');
  ok((await RV.votar(o, { v: V, quien: ANA, c: await RV.ficha(S, V, ANA, 'ev1/a@1'), nota: 10 }, T0)).error === 'tuya' && !o.sql.exec('SELECT * FROM rv_voto').toArray().length, 'ni pidiéndola a mano se vota a sí mismo');
  ok((await RV.votar(o, { v: V, quien: BEA, c: d.rimas[0].c, nota: 5 }, T0)).error === 'no_existe' && (await RV.votar(o, { v: V, quien: BEA, c: b.rimas[0].c, nota: 11 }, T0)).error === 'nota'
    && (await RV.votar(o, { v: V, quien: BEA, c: b.rimas[0].c, nota: 4.5 }, T0)).error === 'nota', 'la nota: entera, de 1 a 10, o 0');
  await RV.votar(o, { v: V, quien: BEA, c: b.rimas[0].c, nota: 8 }, T0);
  await RV.votar(o, { v: V, quien: BEA, c: b.rimas[1].c, nota: 0 }, T0);
  ok((await RV.ver(o, { v: V, quien: BEA }, T0)).rimas.map((x) => x.nota).join() === '8,0,,', 'lo dejado a medias sigue ahí');
  const f = await RV.enviar(o, { v: V, quien: BEA }, T0);
  ok(f.error === 'faltan' && f.faltan === 2, 'sin todas no se envía');
  await RV.votar(o, { v: V, quien: BEA, c: b.rimas[2].c, nota: 5 }, T0);
  await RV.votar(o, { v: V, quien: BEA, c: b.rimas[3].c, nota: 6 }, T0);
  const r = await RV.enviar(o, { v: V, quien: BEA }, T0);
  ok(r.enviada && r.resultado.length === 4 && r.resultado.some((x) => x.quien === 'Ana') && r.votaron === 1, 'al enviar, se ve de quién es cada una y cómo van');
  ok((await RV.votar(o, { v: V, quien: BEA, c: b.rimas[0].c, nota: 1 }, T0)).error === 'enviada', 'y ya no se cambia');
  ok(!(await RV.ver(o, { v: V, quien: DIRE }, T0)).resultado, 'a quien no envió, nada');

  // ── el dueño ──
  ok(RV.resultado(o, { v: V }, DLX, T0).ciego === true && !RV.resultado(o, { v: V }, DLX, T0).filas, 'para Dlx también es en ciego');
  const L = await RV.lista(o, DLX, T0);
  ok(L.votaciones[0].votantes[0].envio && L.votaciones[0].votantes[0].hechas === 4 && !JSON.stringify(L.votaciones[0].votantes).includes('nota'), 've quién va por dónde, no qué puso');
  const X = RV.resultado(o, { v: V, ver: true }, DLX, T0);
  const dl = await RV.ver(o, { v: V, quien: DLX }, T0);
  ok(X.filas.length === 4 && dl.enviada && (await RV.votar(o, { v: V, quien: DLX, c: dl.rimas[0].c, nota: 1 }, T0)).error === 'enviada' && dl.votaron === 1, 'si elige verlo sin votar, ya no vota y no cuenta como voto');
  const no = X.filas.find((x) => x.no);
  ok(no && no.va === false && X.filas.filter((x) => x.va).length === 3, 'la que nadie pondría queda afuera de entrada');
  ok((await RV.ver(o, { v: V, quien: DIRE }, T0 + 4 * RV.DIA)).resultado && (await RV.votar(o, { v: V, quien: DIRE, c: d.rimas[0].c, nota: 3 }, T0 + 4 * RV.DIA)).error === 'cerrada', 'al cerrar se ve, y no se vota más');

  // ── usar este orden ──
  const K = 'motor/tematico/' + (await firma(S, 'tematico:minutazos-1:decision.json')) + '.json';
  ok(await RV.claveDecision(S, V) === K, 'la clave de decision.json es la de tematico.claves_r2()');
  o.r2.set(K, JSON.stringify({ orden: ['ev1/a@1'], letra: { 'ev1/a@1': 'corregida' }, caras: [1], ok_dlx: true, revisada: true }));
  const orden2 = ['ev3/d@4', 'ev1/a@1'];
  ok((await RV.usar(o, { v: V, orden: ['inventada'] }, T0)).error && (await RV.usar(o, { v: V, orden: [] }, T0)).error, 'sólo rimas de esa votación');
  const u = await RV.usar(o, { v: V, orden: orden2 }, T0), dec = JSON.parse(o.r2.get(K));
  ok(u.ok && u.tenia_ok && dec.orden.join() === orden2.join() && dec.letra['ev1/a@1'] === 'corregida' && dec.revisada && dec.caras.length === 1 && dec.ok_dlx === false, 'cambia el orden, deja lo demás y apaga el OK', dec);
  ok(RV.resultado(o, { v: V }, DLX, T0).filas.filter((x) => x.va).length === 2, 'y al volver se ve lo elegido');
  o.r2.set(K, 'roto{');
  ok((await RV.usar(o, { v: V, orden: orden2 }, T0)).error && o.r2.get(K) === 'roto{', 'si lo que hay no se puede leer, no se pisa');
  o.r2.set(K, JSON.stringify({ publicado: { id: 'x' } }));
  ok((await RV.usar(o, { v: V, orden: orden2 }, T0)).error && !JSON.parse(o.r2.get(K)).orden, 'uno ya publicado no se toca');

  // ── el motor cambió las candidatas con votos puestos ──
  o.r2.set(await RV.claveDoc(S, V), JSON.stringify(Object.assign({}, DOC, { t: 9, candidatas: DOC.candidatas.slice(1) })));
  o.r2.set(await RV.claveIndice(S), JSON.stringify({ v: 1, videos: [{ id: V, nombre: DOC.nombre, n: 3, t: 9 }] }));
  ok((await RV.lista(o, DLX, T0)).votaciones[0].nueva && (await RV.abrir(o, { v: V, dias: 2 }, T0)).error === 'cambiaron' && o.sql.exec('SELECT * FROM rv_voto').toArray().length, 'si cambiaron, avisa antes de borrar votos');
  ok((await RV.abrir(o, { v: V, dias: 2, denuevo: true }, T0)).ok && !o.sql.exec('SELECT * FROM rv_voto').toArray().length && !o.sql.exec('SELECT * FROM rv_listo').toArray().length, 'de nuevo: de cero');
}
// ── ✍️ a mano, y los que saben contra los que no ──
{
  const o = await objeto();
  await RV.abrir(o, { v: V, dias: 3 }, T0);
  await pon(o, BEA, (x) => ({ a: 9, b: 8, c: 3, d: 2 }[x.letra.slice(-3, -2)]));
  const t = '1: 10\n2: 8\n3: 4\n4: 3\nsaludos';
  const p = RV.aMano(o, { v: V, nombre: 'Amigo Rapero', texto: t }, T0);
  ok(p.ok && p.n === 4 && p.filas[0].quien === 'Ana' && p.sobra.join() === 'saludos' && !o.sql.exec("SELECT * FROM rv_voto WHERE quien LIKE 'm:%'").toArray().length, 'primero se ve cómo se leyó, sin guardar', p);
  ok(RV.aMano(o, { v: V, nombre: 'x', texto: t }, T0).error === 'nombre' && RV.aMano(o, { v: V, nombre: 'Uno', texto: '1: 8', guardar: true }, T0).error === 'pocas', 'sin nombre o con una nota sola, no');
  RV.aMano(o, { v: V, nombre: 'Amigo Rapero', texto: t, sabe: true, guardar: true }, T0);
  RV.aMano(o, { v: V, nombre: 'Primo', texto: '1 2\n2 3\n3 9.5\n4 10', sabe: false, guardar: true }, T0);
  RV.aMano(o, { v: V, nombre: 'Primo', texto: '1 2\n2 3\n3 9\n4 10', sabe: false, guardar: true }, T0);
  const R = RV.resultado(o, { v: V, ver: true }, DLX, T0), ana = R.filas.find((x) => x.quien === 'Ana'), dan = R.filas.find((x) => x.quien === 'Dante');
  ok(R.votaron === 3 && R.saben === 2 && R.no_saben === 1 && ana.sab.puesto === 1 && ana.nos.puesto === 4 && dan.nos.puesto === 1 && dan.sab.puesto === 4 && ana.n === 3, 'cuentan en el mismo ranking, y se separa a los que saben', R.filas);
  const L = (await RV.lista(o, DLX, T0)).votaciones[0].votantes;
  ok(L.length === 3 && L.filter((x) => x.mano).length === 2 && L.find((x) => x.n === 'Primo').sabe === false && L.every((x) => x.envio !== undefined && x.sabe !== undefined), 'en la lista se ve quién es quién', L);
  RV.votante(o, { v: V, q: BEA, sabe: false }, T0);
  ok(RV.resultado(o, { v: V }, DLX, T0).no_saben === 2, 'Dlx dice quién sabe, también de los que votaron en la página');
  RV.aMano(o, { v: V, nombre: 'Ana', texto: t, guardar: true }, T0);
  ok(!o.sql.exec("SELECT * FROM rv_voto WHERE quien = 'm:ana' AND c = 'ev1/a@1'").toArray().length && RV.resultado(o, { v: V }, DLX, T0).votaron === 4, 'a mano tampoco se vota a sí mismo');
  o.nombrePor = (q) => (q === BEA ? 'Primo 🇨🇱' : 'x');
  ok(RV.aMano(o, { v: V, nombre: 'primo', texto: t, guardar: true }, T0).error === 'ya_voto' && RV.resultado(o, { v: V }, DLX, T0).votaron === 3, 'quien votó en la página y las mandó a mano cuenta una vez');
  ok(RV.votante(o, { v: V, q: BEA, quitar: true }, T0).error && RV.votante(o, { v: V, q: 'm:amigorapero', quitar: true }, T0).ok && !o.sql.exec("SELECT * FROM rv_gente WHERE quien = 'm:amigorapero'").toArray().length, 'se pueden sacar sólo las cargadas a mano');
}
// ── sus datos ──
{
  const o = await objeto();
  await RV.abrir(o, { v: V, dias: 3 }, T0);
  o.r2.set(aud('a'), 'voz');
  await pon(o, ANA, () => 7); await pon(o, BEA, () => 8);
  RV.mudar(o, BEA, NUEVA);
  ok(o.sql.exec('SELECT COUNT(*) AS n FROM rv_voto WHERE quien = ?', NUEVA).toArray()[0].n === 4, 'pasar de cuenta se lleva los votos');
  RV.mudar(o, ANA, NADIE);
  ok((await RV.ver(o, { v: V, quien: NADIE }, T0)).tuyas === 1, 'y la suya sigue siendo suya');
  await RV.olvidar(o, NADIE);
  ok(!o.sql.exec('SELECT * FROM rv_voto WHERE quien = ?', NADIE).toArray().length && !o.r2.has(aud('a')) && (await RV.ver(o, { v: V, quien: DIRE }, T0)).rimas.length === 3
    && !o.r2.get(await RV.claveDoc(S, V)).includes('ev1/a@1') && !o.sql.exec("SELECT * FROM rv_voto WHERE c = 'ev1/a@1'").toArray().length, '/borrar-mis-datos: sus votos, su rima y su audio');
}
// ── 🎬 lo público, sin la letra ──
{
  ok(RV.enLaBatalla('ev/semifinales-monet-vs-last__2@30', 'Last') === true && RV.enLaBatalla('ev/semifinales-monet-vs-last@30', 'Monet') === true
    && RV.enLaBatalla('ev/semifinales-monet-vs-last@30', 'Ana') === false && RV.enLaBatalla('ev/final@3', 'Ana') === null, 'quién rapeó en esa batalla, por su id');
  const ID1 = 'ev1/final-ana-vs-rival@1', ID2 = 'ev2/cuartos-camilo-vs-otro@3', ID3 = 'ev3/semis-dante-vs-ana@4', ID4 = 'ev4/semis-bea-vs-zeta@9';
  const o = await objeto(), YT = 'SZOwnXKSbFI', kd = await RV.claveDecision(S, V);
  o.claveDe = (q) => ({ [ANA]: 'ana', [CAM]: 'camilo', [DIRE]: 'dante', [BEA]: 'bea' }[q] || '');
  o.guardar = function guardar(k, x) { this.datos[k] = x; };
  o.sql.exec('CREATE TABLE batallas_no (quien TEXT PRIMARY KEY, t INTEGER)');
  o.r2.set(await RV.claveDoc(S, V), JSON.stringify(Object.assign({}, DOC, { candidatas: [cand(ID1, 'Ana', [ANA], 'a'), cand(ID2, 'Camilo', [CAM], 'b'), cand(ID3, 'Dante', [DIRE], 'c'), cand(ID4, 'Bea', [BEA], 'd')] })));
  await RV.abrir(o, { v: V, dias: 1 }, T0);
  const vota = async (n) => { for (let i = 0; i < n; i++) await pon(o, '80000000000000000' + i, (x) => ({ a: 9, c: 7, d: 5 }[x.a.k.slice(-5, -4)] || 3), T0); };
  const T1 = T0 + 2 * RV.DIA, sale = async (t = T1) => RV.publicas(o, t);
  const deja = (x) => o.r2.set(kd, JSON.stringify(x)), seg = { [ID1]: 61.8, [ID2]: 0, [ID3]: 125, [ID4]: 200 };
  await vota(2);
  deja({ publicado: { id: YT }, segundos: seg });
  ok(JSON.stringify(await sale()) === '{"on":0}', 'apagado de fábrica: no dice nada', await sale());
  o.guardar(RV.PUB, { on: true });
  ok((await sale()).rimas.length === 0, 'con dos votos no hay nota: se sabría quién puso qué');
  await vota(3);
  const R = await sale();
  ok(R.on === 1 && R.rimas.map((x) => x.ks[0]).join() === 'ana,dante,bea,camilo' && R.rimas[0].v === YT && R.rimas[0].t === 61 && R.rimas[0].nota === 9 && R.rimas[3].t === 0, 'el video, el segundo, el perfil y la nota', R);
  ok(R.rimas.every((x) => Object.keys(x).join() === 'v,ks,t,nota') && !/línea|letra|ev1|motor|\d{15}/.test(JSON.stringify(R)), 'ni la letra, ni el evento, ni una cuenta de Discord', R);
  ok((await sale(T0)).rimas.length === 0, 'con la votación abierta no se adelanta nada');
  deja({ segundos: seg });
  ok((await sale()).rimas.length === 0, 'sin publicar el video, tampoco');
  deja({ publicado: { id: YT } });
  ok((await sale()).rimas.length === 0, 'sin el segundo no se inventa');
  deja({ publicado: { id: YT }, segundos: { [ID1]: 61, [ID2]: '7', [ID3]: null } });
  ok((await sale()).rimas.map((x) => x.ks[0]).join() === 'ana', 'y uno que no es un número tampoco');
  o.r2.set(kd, 'rota');
  ok((await sale()).rimas.length === 0, 'una decisión que no se lee no rompe la lista');
  deja({ publicado: { id: YT }, segundos: seg });
  o.sql.exec('INSERT INTO batallas_no (quien, t) VALUES (?, ?)', ANA, 1);
  ok((await sale()).rimas.map((x) => x.ks[0]).join() === 'bea,camilo', 'quien pidió no publicar sus batallas no sale, ni la rima de quien rapeó contra esa persona', await sale());
  await RV.olvidar(o, BEA);
  ok((await sale()).rimas.map((x) => x.ks[0]).join() === 'camilo', 'y quien se dio de baja, tampoco');
  // la puerta: leer es de todos; el interruptor, sólo con la clave del ciclo
  const env = { DISCORD_TOKEN: S, AVISOS: { idFromName: () => 1, get: () => ({ fetch: async (u, i) => RV.rutaObjeto(o, { json: async () => JSON.parse(i.body) }, new URL(u).pathname, DLX) }) } };
  const pide = (cuerpo, ciclo) => RV.rutaPublica(new Request('https://x/minutazos', cuerpo ? { method: 'POST', body: JSON.stringify(cuerpo) } : {}), env, ciclo);
  ok((await pide({ accion: 'apagar' }, false)).status === 403 && o.leer(RV.PUB).on === true, 'sin la clave no se toca');
  ok((await (await pide({ accion: 'estado' }, true)).json()).on === true && (await (await pide({ accion: 'apagar' }, true)).json()).on === false && (await pide({ accion: 'x' }, true)).status === 400, 'mirar, apagar, y nada más');
  const r = await pide(null, false);
  ok(r.status === 200 && (await r.text()) === '{"on":0}' && /max-age=300/.test(r.headers.get('cache-control')), 'leer es público');
  ok((await worker.fetch(new Request('https://x/minutazos', { method: 'POST', body: '{"accion":"prender"}' }), env, { waitUntil() {} })).status === 403
    && (await worker.fetch(new Request('https://x/minutazos'), env, { waitUntil() {} })).status === 200, 'y está enchufada en el Worker');
  const { default: proxy } = await import('./paginas/_worker.js'), f0 = globalThis.fetch;
  let llego = '';
  globalThis.fetch = async (u) => { llego = String(u); return new Response('{"on":0}', { status: 200 }); };
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  ok((await proxy.fetch(new Request('https://underlegends.pages.dev/api/minutazos'), envP, { waitUntil() {} })).status === 200 && llego.endsWith('/minutazos'), 'la página la pide por /api/minutazos', llego);
  llego = '';
  ok((await proxy.fetch(new Request('https://underlegends.pages.dev/api/minutazos', { method: 'POST', body: '{}' }), envP, { waitUntil() {} })).status === 405 && !llego, 'y desde la página nadie la prende');
  globalThis.fetch = f0;
}
// ── la puerta ──
{
  const o = await objeto();
  await RV.abrir(o, { v: V, dias: 3 });
  const env = { DISCORD_TOKEN: S, AVISOS: { idFromName: () => 1, get: () => ({ fetch: async (u, i) => RV.rutaObjeto(o, { json: async () => JSON.parse(i.body) }, new URL(u).pathname, DLX) }) },
    CARTAS: { get: async (k) => (k === aud('a') ? { body: 'mp4', size: 1000 } : null) } };
  let preguntas = 0, estado = 200;
  const dc = async () => { preguntas += 1; return new Response(JSON.stringify({ roles: estado === 200 ? ['858495852610715679'] : [] }), { status: estado }); };
  const va = (p, quien, cuerpo) => RV.ruta(new Request('https://x' + p, cuerpo ? { method: 'POST', body: JSON.stringify(cuerpo) } : {}), env, async () => quien, DLX, dc);
  ok((await va('/voto?v=' + V, '')).status === 401, 'sin sesión, nada');
  const r = await va('/voto?v=' + V, DIRE), j = await r.json();
  ok(r.status === 200 && j.rimas.length === 4 && j.rimas.every((x) => /^\/api\/voto\/a\/[\w-]+$/.test(x.audio) && !x.a) && !JSON.stringify(j).includes('motor/'), 'la Directiva entra, y el audio va sellado', j);
  await va('/voto?v=' + V, DIRE);
  ok(preguntas === 1, 'a Discord se le pregunta una vez cada cinco minutos');
  estado = 404; RV.olvidarMemo();
  ok((await va('/voto?v=' + V, NADIE)).status === 403, 'otra cuenta, 403');
  estado = 500; RV.olvidarMemo();
  ok((await va('/voto?v=' + V, NADIE)).status === 503, 'Discord caído, 503 y no un «no»');
  const warn = console.warn; console.warn = () => {};
  ok((await va('/voto/dueno', BEA, { op: 'resultado', v: V, ver: true })).status === 403 && (await va('/voto/dueno', DLX, { op: 'lista' })).status === 200, 'el resultado y el orden, sólo el dueño');
  console.warn = warn;
  ok((await va('/voto/votar', BEA, { v: V, c: j.rimas[0].c, nota: 5, quien: DIRE, dir: true })).status === 404, 'quién vota lo dice la sesión, no el cuerpo');
  const sello = await GR.sellar({ b: 'c', k: aud('a'), s: 1000, ct: 'audio/mp4' }, S), otro = await GR.sellar({ b: 'c', k: 'fotos/t1/ana.webp', s: 9 }, S);
  ok((await va('/voto/a/' + sello, '')).status === 200 && (await va('/voto/a/' + otro, '')).status === 404 && (await va('/voto/a/basura', '')).status === 410, 'el audio sólo con su sello, y sólo lo de la votación');
  ok((await worker.fetch(new Request('https://x/voto?v=' + V), env, { waitUntil() {} })).status === 401, 'y está enchufada en el Worker');
}

console.log((mal ? '🔴 ' : '✅ ') + 'votación de las rimas: ' + bien + ' bien, ' + mal + ' mal');
process.exit(mal ? 1 : 0);
