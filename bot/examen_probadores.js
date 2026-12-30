// 🎓 EL EXAMEN DE LOS PROBADORES (30/12/2026). Dlx: «al finalizar, para que obtengan el pase, la página les va a tomar como un examen…
// tienen que tener algunas respuestas acertadas, no todas… ahí sabremos si es que han estado viendo la página web o no… las personas que
// lo pasan obtienen el pase ahí mismo».
//
// 🔌 APAGADO DE FÁBRICA, y no se prende con menos preguntas de las que toma. Lo prende sólo Dlx: reparte Pases Premium.
// 🔒 ESTE REPO ES PÚBLICO: acá NO hay ni una pregunta. Viven en el objeto (`probadores.examen`) y se escriben desde el Dashboard. A quien
//    lo rinde le viajan las suyas con las opciones mezcladas, nunca cuál es la buena; al contestar sabe cuántas acertó, no cuáles.
// ⏱️ UNA PREGUNTA A LA VEZ, CADA UNA CON SU RELOJ (Dlx, el mismo día): «que guarde su progreso si alguien cliquea X por accidente, pero
//    tampoco quiero que la gente haga trampa… que abra otra página, o sea que sea con tiempo, tiempo por pregunta». El reloj es de acá:
//    cerrar la ventana no lo para. Lo contestado queda, la pregunta que se dejó abierta se vence, y la siguiente no empieza hasta que la pide.
// ♻️ `INTENTOS` intentos, uno por día: el segundo empieza por las preguntas que no le tocaron en el primero.
// 🎁 AL PASAR, un vale de Premium en su Inventario (origen `examen:<id>`, UNO por persona para siempre) que usa en la temporada que
//    elija: la T1 cierra a los pocos días, y abrírselo solo le gastaría el premio.

//: 📣 el grupo de los que entran solos por la prueba abierta (bot/probadores.js), y cuántos Premium hay para ellos: 0, sin tope
// (Dlx, 30/12/2026: «que todos tengan la oportunidad»)
export const PUBLICO = 4;
export const PREMIOS = 0;
export const INTENTOS = 2;
export const N = 10;
//: Dlx, 30/12/2026: «si consiguen 9 de 10… 5 de 10 será un drop star»: con 9 el Pase Premium, y desde 5 un Star Dragon (de Épico para arriba)
export const PASA = 9;
export const DROP = 5;
//: 🪜 LA ESCALERA. Dlx, más tarde ese día: «si es que uno no alcanza el Pase Premium, que tenga otras recompensas, por ejemplo un tesoro, un
// nido… plata». Se gana UNA: la del escalón más alto al que llegó (con el Premium va también la primera). De más a menos por lo que valen:
// el Baúl son tres premios de Épico para arriba y 2.000 Puntos; el Nido empieza en Raro. Por entregarlo, Puntos: nadie se va sin nada.
export const BAUL = 8;
export const NIDO = 7;
export const PUNTOS = 500;
//: qué drop es cada uno: el origen (uno por persona, para siempre) y su rareza mínima. El `2` del cofre es el Baúl de los objetos (`COFRES`)
export const PREMIOS_DE = { baul: ['cofre5:2:examen', 0], nido: ['nido:examen', 1], star: ['star:examen', 2] };
const ORDEN = ['puntos', 'star', 'nido', 'baul'];
export const MAX_PREGUNTAS = 60;
//: después de cerrar su grupo, cuántos días más se puede rendir
export const GRACIA = 5;
//: lo que se perdona de red: el reloj de la pantalla arranca cuando llega la pregunta, y el de acá, cuando sale
export const MARGEN = 6000;

/** ⏱️ Los segundos de una pregunta: leerla con sus respuestas (3 palabras por segundo, sin apuro en un celular), 3 para decidir y 7 de más */
export const segundos = (p) => Math.min(45, Math.max(15, Math.ceil([p.t, ...p.ops].join(' ').split(/\s+/).length / 3) + 10));

const todos = (o, sql, ...x) => o.sql.exec(sql, ...x).toArray();
const diaET = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const limpio = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n).trim();
const entre = (x, a, b, sino) => (Number.isInteger(x) && x >= a && x <= b ? x : sino);

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS prob_examen (quien TEXT NOT NULL, intento INTEGER NOT NULL, t INTEGER NOT NULL, fin INTEGER NOT NULL DEFAULT 0, hoja TEXT NOT NULL, "
    + "res TEXT NOT NULL DEFAULT '', bien INTEGER NOT NULL DEFAULT 0, pasa INTEGER NOT NULL, paso INTEGER NOT NULL DEFAULT 0, "
    + "i INTEGER NOT NULL DEFAULT 0, desde INTEGER NOT NULL DEFAULT 0, gano TEXT NOT NULL DEFAULT '', PRIMARY KEY (quien, intento)) WITHOUT ROWID");
  // `i`: por cuál va · `desde`: cuándo empezó el reloj de ésa (0 = todavía no la pidió)
  for (const c of ['i', 'desde']) { try { sql.exec('ALTER TABLE prob_examen ADD COLUMN ' + c + ' INTEGER NOT NULL DEFAULT 0'); } catch (e) { /* ya estaba */ } }
  // `gano`: el premio que le dio ESE intento
  try { sql.exec("ALTER TABLE prob_examen ADD COLUMN gano TEXT NOT NULL DEFAULT ''"); } catch (e) { /* ya estaba */ }
}

export function config(o) {
  const x = (o.leer('probadores') || {}).examen || {}, preguntas = Array.isArray(x.preguntas) ? x.preguntas : [];
  const n = entre(x.n, 3, 20, N);
  return { si: x.si && preguntas.length >= n ? 1 : 0, n, pasa: entre(x.pasa, 1, n, Math.min(PASA, n)), drop: entre(x.drop, 0, n, Math.min(DROP, n)),
    baul: entre(x.baul, 0, n, Math.min(BAUL, n)), nido: entre(x.nido, 0, n, Math.min(NIDO, n)), puntos: entre(x.puntos, 0, 2000, PUNTOS), abre: String(x.abre || ''), cierra: String(x.cierra || ''), preguntas };
}

/** Las preguntas del Dashboard, revisadas: `[preguntas, '']` o `[null, por qué no]`. `b` es cuál de las opciones es la buena. */
export function validar(xs, antes = [], ahora = Date.now()) {
  if (!Array.isArray(xs)) return [null, 'faltan las preguntas'];
  if (xs.length > MAX_PREGUNTAS) return [null, 'no más de ' + MAX_PREGUNTAS + ' preguntas'];
  const ids = new Set(antes.map((p) => p.id)), usados = new Set(), out = [];
  for (const [i, x] of xs.entries()) {
    const t = limpio(x && x.t, 160), ops = (Array.isArray(x && x.ops) ? x.ops : []).map((y) => limpio(y, 90)), cual = 'la pregunta ' + (i + 1);
    if (t.length < 8) return [null, cual + ' está vacía o es muy corta'];
    if (ops.length < 2 || ops.length > 5 || ops.some((y) => !y)) return [null, cual + ' necesita de 2 a 5 opciones escritas'];
    if (new Set(ops.map((y) => y.toLowerCase())).size !== ops.length) return [null, cual + ' tiene dos opciones iguales'];
    if (!Number.isInteger(x.b) || x.b < 0 || x.b >= ops.length) return [null, cual + ' no dice cuál es la correcta'];
    const id = ids.has(x.id) && !usados.has(x.id) ? x.id : 'p' + ahora.toString(36) + i;
    usados.add(id);
    out.push({ id, t, ops, b: x.b });
  }
  return [out, ''];
}

/** Lo que ganan `n` bien, sin contar el Premium: 'baul', 'nido', 'star', 'puntos' o ''. */
const gana = (c, n) => (c.baul && n >= c.baul ? 'baul' : c.nido && n >= c.nido ? 'nido' : c.drop && n >= c.drop ? 'star' : c.puntos ? 'puntos' : '');
/** 🪜 Los escalones que ve quien lo rinde, de más a menos: `[[9, 'premium', 'baul'], [8, 'baul'], …]` (en el
 * primero, lo que va con el Pase). Un premio con menos aciertos que otro que vale más no se muestra: nadie lo ganaría. */
export function escala(c) {
  const con = gana(c, c.pasa), xs = [[c.pasa, 'premium'].concat(con && con !== 'puntos' ? [con] : [])];
  for (const [n, x] of [[c.baul, 'baul'], [c.nido, 'nido'], [c.drop, 'star']]) if (n && n < xs[xs.length - 1][0]) xs.push([n, x]);
  return xs;
}

const azar = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const mezcla = (xs) => { const y = [...xs]; for (let i = y.length - 1; i > 0; i--) { const j = azar(i + 1); [y[i], y[j]] = [y[j], y[i]]; } return y; };
const suyos = (o, quien) => todos(o, 'SELECT * FROM prob_examen WHERE quien = ? ORDER BY intento', String(quien));

/**
 * 👤 Lo que ve quien terminó sus tareas (`prob.ex`), o `undefined` con el examen apagado:
 *   {e: 'pronto', d}                            prendido, pero abre ese día
 *   {e: 'rendir', n, pasa, intento, de, s: [a, b]}  todavía no lo empezó; `s`, entre cuántos segundos tiene cada pregunta
 *   {e: 'va', n, pasa, intento, de, i, s, q, x: {t, ops}}  va por la `i`: `s` segundos en total y `q` milisegundos que le quedan
 *   {e: 'va', n, pasa, intento, de, i, tarde: 1}  a la anterior se le acabó el tiempo; la `i` empieza cuando la pida (`i` = `n`: ya no hay más)
 *   {e: 'manana', bien, n, pasa}                no llegó, y puede otra vez desde mañana
 *   {e: 'no', bien, n, pasa, ult}               se le acabaron los intentos (`ult`: le quedaba uno, y era el último día)
 *   {e: 'cerro'}                                 ya pasó el último día para rendirlo
 *   {e: 'paso', bien, n}                        pasó: su Premium está en el Inventario
 * `rendir`, `va` y `manana` traen además `esc` (`escala()`) y `pts`, los Puntos por entregarlo; `manana`, `no` y `paso`, `dio`: lo que ganó en
 * ese intento ('baul', 'nido', 'star' o 'puntos'; vacío si ya tenía algo igual o mejor del primero).
 */
export function tuyo(o, quien, ahora = Date.now()) {
  const c = config(o), xs = suyos(o, quien), u = xs[xs.length - 1];
  const dio = u && u.gano ? { dio: u.gano } : {}, esc = { esc: escala(c), pts: c.puntos };
  if (dio.dio === 'puntos') dio.pts = c.puntos;
  if (u && u.paso) return Object.assign({ e: 'paso', bien: u.bien, n: JSON.parse(u.hoja).length }, dio);
  if (!c.si) return undefined;
  const de = INTENTOS, cerro = !!c.cierra && diaET(ahora) > c.cierra;
  if (u && !u.fin) {
    const hoja = JSON.parse(u.hoja), p = hoja[u.i], va = Object.assign({ e: 'va', n: hoja.length, pasa: u.pasa, intento: u.intento, de }, esc);
    if (corre(u, p, ahora)) return Object.assign(va, { i: u.i, s: p.s, q: Math.max(0, p.s * 1000 - (ahora - u.desde)), x: { t: p.t, ops: p.ops } });
    if (cerro) return { e: 'cerro' };
    return Object.assign(va, { i: u.desde ? u.i + 1 : u.i, tarde: 1 });
  }
  if (u) {
    const n = JSON.parse(u.hoja).length;
    if (u.intento >= INTENTOS) return Object.assign({ e: 'no', bien: u.bien, n, pasa: u.pasa }, dio);
    if (c.cierra && diaET(u.fin) >= c.cierra) return Object.assign({ e: 'no', bien: u.bien, n, pasa: u.pasa, ult: 1 }, dio);
    if (diaET(u.fin) >= diaET(ahora)) return Object.assign({ e: 'manana', bien: u.bien, n, pasa: u.pasa }, esc, dio);
  }
  if (cerro) return { e: 'cerro' };
  if (c.abre && diaET(ahora) < c.abre) return { e: 'pronto', d: c.abre };
  const s = c.preguntas.map(segundos);
  return Object.assign({ e: 'rendir', n: c.n, pasa: c.pasa, intento: (u ? u.intento : 0) + 1, de, s: [Math.min(...s), Math.max(...s)] }, esc);
}

//: el reloj de la pregunta que tiene adelante sigue corriendo
const corre = (u, p, ahora) => !!(u.desde && p && ahora - u.desde <= p.s * 1000 + MARGEN);

/** Anotar una respuesta y pasar a la siguiente (`sigue`: con el reloj andando). En la última se corrige. */
function anota(o, u, bien, sigue, ahora) {
  const hoja = JSON.parse(u.hoja), res = u.res + (bien ? '1' : '0'), i = u.i + 1, q = [u.quien, u.intento];
  if (i < hoja.length) { o.sql.exec('UPDATE prob_examen SET res = ?, i = ?, desde = ? WHERE quien = ? AND intento = ? AND fin = 0', res, i, sigue ? ahora : 0, ...q); return; }
  const n = [...res].filter((x) => x === '1').length, paso = n >= u.pasa ? 1 : 0;
  o.sql.exec('UPDATE prob_examen SET res = ?, i = ?, desde = 0, fin = ?, bien = ?, paso = ? WHERE quien = ? AND intento = ? AND fin = 0', res, i, ahora, n, paso, ...q);
  // también a quien pasa: si no, convendría fallar el primero para llevarse los dos. Y el segundo intento da otro sólo si sube de escalón
  const c = config(o), g = gana(c, n), antes = Math.max(-1, ...suyos(o, u.quien).map((x) => ORDEN.indexOf(x.gano)));
  if (g && ORDEN.indexOf(g) > antes && entregar(o, u.quien, g, c, ahora)) o.sql.exec('UPDATE prob_examen SET gano = ? WHERE quien = ? AND intento = ?', g, ...q);
  if (paso) premiar(o, u.quien, ahora);
}

/** 🎁 El premio del escalón: un drop cerrado, o los Puntos. `false` si ya lo tenía. */
function entregar(o, quien, g, c, ahora) {
  if (g !== 'puntos') return !!(o.dropDar && o.dropDar(quien, PREMIOS_DE[g][0], PREMIOS_DE[g][1], ahora));
  const id = 'examen:' + quien;
  if (todos(o, 'SELECT 1 AS x FROM tienda WHERE id = ?', id).length) return false;
  o.sql.exec('INSERT OR IGNORE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)', id, quien, c.puntos, ahora);
  return true;
}

/**
 * ▶️ Empezar, o seguir donde quedó. La hoja se guarda ENTERA (con cuál es la buena): si Dlx corrige una pregunta en el medio, a nadie le
 * cambia la suya. Con el reloj andando no toca nada: devuelve la misma pregunta con lo que le queda.
 */
export function empezar(o, quien, ahora = Date.now()) {
  const yo = tuyo(o, quien, ahora);
  if (yo && yo.e === 'va') {
    const u = suyos(o, quien).pop();
    if (corre(u, JSON.parse(u.hoja)[u.i], ahora)) return { error: '' };
    // la que dejó abierta se venció: cuenta como fallada, y empieza la que sigue
    if (u.desde) anota(o, u, 0, true, ahora); else o.sql.exec('UPDATE prob_examen SET desde = ? WHERE quien = ? AND intento = ? AND fin = 0', ahora, u.quien, u.intento);
    return { error: '' };
  }
  if (!yo || yo.e !== 'rendir') return { error: 'no_va' };
  const c = config(o), vistas = new Set(suyos(o, quien).flatMap((x) => JSON.parse(x.hoja).map((p) => p.id)));
  const orden = [...mezcla(c.preguntas.filter((p) => !vistas.has(p.id))), ...mezcla(c.preguntas.filter((p) => vistas.has(p.id)))].slice(0, c.n);
  const hoja = mezcla(orden).map((p) => { const m = mezcla(p.ops.map((_, i) => i)); return { id: p.id, t: p.t, ops: m.map((i) => p.ops[i]), b: m.indexOf(p.b), s: segundos(p) }; });
  o.sql.exec('INSERT OR IGNORE INTO prob_examen (quien, intento, t, hoja, pasa, desde) VALUES (?, ?, ?, ?, ?, ?)', String(quien), yo.intento, ahora, JSON.stringify(hoja), c.pasa, ahora);
  return { error: '' };
}

/**
 * ✅ Contestar UNA: `r` es `[cuál pregunta, qué opción]`, y un tercer 1 si lo mandó el reloj al llegar a cero (con lo que tenía marcado, o -1
 * si nada): esa cuenta, y la siguiente espera a que la pida. Tarde o de otra pregunta no se anota. `{error}` vacío si entró.
 */
export function contestar(o, quien, r, ahora = Date.now()) {
  const u = suyos(o, quien).pop();
  if (!u || u.fin) return { error: 'no_va' };
  const p = JSON.parse(u.hoja)[u.i];
  if (!Array.isArray(r) || r.length < 2 || r.length > 3 || !r.every(Number.isInteger) || r[1] < -1 || r[1] >= p.ops.length) return { error: 'faltan respuestas' };
  // de una pestaña vieja, dos toques seguidos, o ya vencida: se le muestra por dónde va
  if (r[0] !== u.i || !corre(u, p, ahora)) return { error: 'otra' };
  anota(o, u, r[1] === p.b, r[1] >= 0 && !r[2], ahora);
  return { error: '' };
}

function premiar(o, quien, ahora) {
  // quien nunca compitió no tiene clave por sus resultados: la de la Lista, que es de donde Dlx lo añadió
  const k = (o.claveDe && o.claveDe(quien)) || ((((o.leer('roles_dir') || {}).dir || []).find((x) => String(x.id) === quien) || {}).k) || '', origen = 'examen:' + quien;
  // sin su nombre en la Lista no hay a quién guardárselo: queda sin marcar y en el Dashboard se ve «pasó, le falta el premio»
  if (!k) return;
  // 📣 quien entró solo por la prueba abierta, si Dlx le puso un tope: para los primeros que pasan. A quien invitó él se le da siempre
  const est = o.leer('probadores') || {}, P = est.publica || {}, tope = Number.isInteger(P.premios) ? P.premios : PREMIOS, solo = (todos(o, 'SELECT grupo FROM prob_gente WHERE quien = ?', quien)[0] || {}).grupo === PUBLICO;
  if (solo && tope && (Number(P.dados) || 0) >= tope) return;
  if (!todos(o, 'SELECT 1 AS x FROM premium_vale WHERE origen = ?', origen).length) {
    o.sql.exec('INSERT OR IGNORE INTO premium_vale (origen, k, motivo, dado) VALUES (?, ?, ?, ?)', origen, k, 'Probaste la página y pasaste el examen', ahora);
    o.aBandeja(quien, 'examen-prem', 'pase', '🎓 Pasaste el examen: ganaste un Pase Premium', 'Está en tu Inventario. Úsalo en la temporada que elijas.',
      'https://underlegends.pages.dev/freestyle-rap/inventario', '', ahora);
    if (solo) o.guardar('probadores', Object.assign(est, { publica: Object.assign(P, { dados: (Number(P.dados) || 0) + 1 }) }));
  }
  o.sql.exec('UPDATE prob_gente SET premio = ? WHERE quien = ? AND premio = 0', ahora, quien);
}

/** 🖥️ Para el Dashboard: las preguntas (con cuántos la erraron: la que nadie acierta está mal escrita o la página no lo deja claro) y cada quien. */
export function panel(o) {
  const c = config(o), fs = todos(o, 'SELECT * FROM prob_examen WHERE fin > 0'), por = new Map(), gente = {};
  for (const f of fs) {
    JSON.parse(f.hoja).forEach((p, i) => { const x = por.get(p.id) || [0, 0]; x[0] += 1; if (f.res[i] === '0') x[1] += 1; por.set(p.id, x); });
    if (!gente[f.quien] || f.intento > gente[f.quien].intento) gente[f.quien] = { intento: f.intento, bien: f.bien, n: f.res.length, paso: f.paso, t: f.fin };
  }
  return { examen: { si: c.si, n: c.n, pasa: c.pasa, drop: c.drop, baul: c.baul, nido: c.nido, puntos: c.puntos, esc: escala(c), abre: c.abre, cierra: c.cierra, de: INTENTOS, max: MAX_PREGUNTAS, preguntas: c.preguntas.map((p) => Object.assign({}, p, { s: segundos(p), veces: (por.get(p.id) || [0])[0], mal: (por.get(p.id) || [0, 0])[1] })) }, gente };
}

/** ⚙️ Guardar desde el Dashboard: `{preguntas?, n?, pasa?, drop?, nido?, baul?, puntos?, abre?, cierra?, si?}`. `{x}` lo que se guarda, o `{error}`. */
export function guardar(o, d, ahora = Date.now()) {
  const x = Object.assign({}, (o.leer('probadores') || {}).examen);
  if (d.preguntas !== undefined) { const [ps, mal] = validar(d.preguntas, x.preguntas || [], ahora); if (mal) return { error: mal }; x.preguntas = ps; }
  if (d.n !== undefined) { if (entre(d.n, 3, 20, 0) !== d.n) return { error: 'toma entre 3 y 20 preguntas' }; x.n = d.n; }
  const n = entre(x.n, 3, 20, N);
  if (d.pasa !== undefined) { if (entre(d.pasa, 1, n, 0) !== d.pasa) return { error: 'para pasar, entre 1 y ' + n }; x.pasa = d.pasa; }
  for (const [cual, dice] of [['drop', 'el Star Dragon'], ['nido', 'el Nido'], ['baul', 'el Baúl']]) {
    if (d[cual] === undefined) continue;
    if (entre(d[cual], 0, n, null) !== d[cual]) return { error: 'para ' + dice + ', entre 0 y ' + n };
    x[cual] = d[cual];
  }
  if (d.puntos !== undefined) { if (entre(d.puntos, 0, 2000, null) !== d.puntos) return { error: 'los Puntos por entregarlo, entre 0 y 2.000' }; x.puntos = d.puntos; }
  // el día que abre y el último para rendirlo, en hora del este: '' = apenas terminen sus tareas, y sin último día
  for (const cual of ['abre', 'cierra']) {
    if (d[cual] === undefined) continue;
    const f = String(d[cual] || '');
    const dia = new Date(f + 'T12:00:00Z');
    if (f && (!/^\d{4}-\d\d-\d\d$/.test(f) || Number.isNaN(dia.getTime()) || dia.toISOString().slice(0, 10) !== f)) return { error: 'ese día no existe' };
    x[cual] = f;
  }
  if (x.abre && x.cierra && x.cierra < x.abre) return { error: 'el último día es antes de que abra' };
  if (d.si !== undefined) x.si = d.si ? 1 : 0;
  if (x.si && (x.preguntas || []).length < n) {
    if (d.si) return { error: 'para prenderlo hacen falta al menos ' + n + ' preguntas' };
    x.si = 0;
  }
  return { x };
}

export function limpiar(o, corte) { o.sql.exec('DELETE FROM prob_examen WHERE t < ?', corte); }
