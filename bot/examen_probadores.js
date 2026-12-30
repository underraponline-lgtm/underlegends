// 🎓 EL EXAMEN DE LOS PROBADORES (30/12/2026). Dlx: «al finalizar, para que obtengan el pase, la página les va a tomar como un examen…
// tienen que tener algunas respuestas acertadas, no todas… ahí sabremos si es que han estado viendo la página web o no… las personas que
// lo pasan obtienen el pase ahí mismo».
//
// 🔌 APAGADO DE FÁBRICA, y no se prende con menos preguntas de las que toma. Lo prende sólo Dlx: reparte Pases Premium.
// 🔒 ESTE REPO ES PÚBLICO: acá NO hay ni una pregunta. Viven en el objeto (`probadores.examen`) y se escriben desde el Dashboard. A quien
//    lo rinde le viajan las suyas con las opciones mezcladas, nunca cuál es la buena; al contestar sabe cuántas acertó, no cuáles.
// ♻️ `INTENTOS` intentos, uno por día: el segundo empieza por las preguntas que no le tocaron en el primero.
// 🎁 AL PASAR, un vale de Premium en su Inventario (origen `examen:<id>`, UNO por persona para siempre) que usa en la temporada que
//    elija: la T1 cierra a los pocos días, y abrírselo solo le gastaría el premio.

export const INTENTOS = 2;
export const N = 10;
export const PASA = 7;
export const MAX_PREGUNTAS = 60;
//: después de cerrar su grupo, cuántos días más se puede rendir
export const GRACIA = 5;

const todos = (o, sql, ...x) => o.sql.exec(sql, ...x).toArray();
const diaET = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const limpio = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n).trim();
const entre = (x, a, b, sino) => (Number.isInteger(x) && x >= a && x <= b ? x : sino);

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS prob_examen (quien TEXT NOT NULL, intento INTEGER NOT NULL, t INTEGER NOT NULL, fin INTEGER NOT NULL DEFAULT 0, hoja TEXT NOT NULL, "
    + "res TEXT NOT NULL DEFAULT '', bien INTEGER NOT NULL DEFAULT 0, pasa INTEGER NOT NULL, paso INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (quien, intento)) WITHOUT ROWID");
}

export function config(o) {
  const x = (o.leer('probadores') || {}).examen || {}, preguntas = Array.isArray(x.preguntas) ? x.preguntas : [];
  const n = entre(x.n, 3, 20, N);
  return { si: x.si && preguntas.length >= n ? 1 : 0, n, pasa: entre(x.pasa, 1, n, Math.min(PASA, n)), preguntas };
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

const azar = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const mezcla = (xs) => { const y = [...xs]; for (let i = y.length - 1; i > 0; i--) { const j = azar(i + 1); [y[i], y[j]] = [y[j], y[i]]; } return y; };
const suyos = (o, quien) => todos(o, 'SELECT * FROM prob_examen WHERE quien = ? ORDER BY intento', String(quien));

/**
 * 👤 Lo que ve quien terminó sus tareas (`prob.ex`), o `undefined` con el examen apagado:
 *   {e: 'rendir', n, pasa, intento, de}         todavía no lo empezó
 *   {e: 'va', n, pasa, intento, de, xs: [{t, ops}]}  lo empezó: las mismas preguntas aunque recargue
 *   {e: 'manana', bien, n, pasa}                no llegó, y puede otra vez desde mañana
 *   {e: 'no', bien, n, pasa}                    se le acabaron los intentos
 *   {e: 'paso', bien, n}                        pasó: su Premium está en el Inventario
 */
export function tuyo(o, quien, ahora = Date.now()) {
  const c = config(o), xs = suyos(o, quien), u = xs[xs.length - 1];
  if (u && u.paso) return { e: 'paso', bien: u.bien, n: JSON.parse(u.hoja).length };
  if (!c.si) return undefined;
  const de = INTENTOS;
  if (u && !u.fin) return { e: 'va', n: JSON.parse(u.hoja).length, pasa: u.pasa, intento: u.intento, de, xs: JSON.parse(u.hoja).map((p) => ({ t: p.t, ops: p.ops })) };
  if (u) {
    const n = JSON.parse(u.hoja).length;
    if (u.intento >= INTENTOS) return { e: 'no', bien: u.bien, n, pasa: u.pasa };
    if (diaET(u.fin) >= diaET(ahora)) return { e: 'manana', bien: u.bien, n, pasa: u.pasa };
  }
  return { e: 'rendir', n: c.n, pasa: c.pasa, intento: (u ? u.intento : 0) + 1, de };
}

/** ▶️ Empezar. La hoja se guarda ENTERA (con cuál es la buena): si Dlx corrige una pregunta en el medio, a nadie le cambia la suya. */
export function empezar(o, quien, ahora = Date.now()) {
  const yo = tuyo(o, quien, ahora);
  if (!yo || yo.e !== 'rendir') return { error: yo && yo.e === 'va' ? '' : 'no_va' };
  const c = config(o), vistas = new Set(suyos(o, quien).flatMap((x) => JSON.parse(x.hoja).map((p) => p.id)));
  const orden = [...mezcla(c.preguntas.filter((p) => !vistas.has(p.id))), ...mezcla(c.preguntas.filter((p) => vistas.has(p.id)))].slice(0, c.n);
  const hoja = mezcla(orden).map((p) => { const m = mezcla(p.ops.map((_, i) => i)); return { id: p.id, t: p.t, ops: m.map((i) => p.ops[i]), b: m.indexOf(p.b) }; });
  o.sql.exec('INSERT OR IGNORE INTO prob_examen (quien, intento, t, hoja, pasa) VALUES (?, ?, ?, ?, ?)', String(quien), yo.intento, ahora, JSON.stringify(hoja), c.pasa);
  return { error: '' };
}

/** ✅ Contestar: `r` es la opción que eligió en cada una. Se corrige una sola vez. `{error}` vacío si entró. */
export function contestar(o, quien, r, ahora = Date.now()) {
  const u = suyos(o, quien).pop();
  if (!u || u.fin) return { error: 'no_va' };
  const hoja = JSON.parse(u.hoja);
  if (!Array.isArray(r) || r.length !== hoja.length || !r.every((x, i) => Number.isInteger(x) && x >= 0 && x < hoja[i].ops.length)) return { error: 'faltan respuestas' };
  const res = hoja.map((p, i) => (r[i] === p.b ? 1 : 0)), bien = res.reduce((a, b) => a + b, 0), paso = bien >= u.pasa ? 1 : 0;
  o.sql.exec('UPDATE prob_examen SET fin = ?, res = ?, bien = ?, paso = ? WHERE quien = ? AND intento = ? AND fin = 0', ahora, res.join(''), bien, paso, String(quien), u.intento);
  if (paso) premiar(o, String(quien), ahora);
  return { error: '' };
}

function premiar(o, quien, ahora) {
  // quien nunca compitió no tiene clave por sus resultados: la de la Lista, que es de donde Dlx lo añadió
  const k = (o.claveDe && o.claveDe(quien)) || ((((o.leer('roles_dir') || {}).dir || []).find((x) => String(x.id) === quien) || {}).k) || '', origen = 'examen:' + quien;
  // sin su nombre en la Lista no hay a quién guardárselo: queda sin marcar y en el Dashboard se ve «pasó, le falta el premio»
  if (!k) return;
  if (!todos(o, 'SELECT 1 AS x FROM premium_vale WHERE origen = ?', origen).length) {
    o.sql.exec('INSERT OR IGNORE INTO premium_vale (origen, k, motivo, dado) VALUES (?, ?, ?, ?)', origen, k, 'Probaste la página y pasaste el examen', ahora);
    o.aBandeja(quien, 'examen-prem', 'pase', '🎓 Pasaste el examen: ganaste un Pase Premium', 'Está en tu Inventario. Úsalo en la temporada que elijas.',
      'https://underlegends.pages.dev/freestyle-rap/inventario', '', ahora);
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
  return { examen: { si: c.si, n: c.n, pasa: c.pasa, de: INTENTOS, max: MAX_PREGUNTAS, preguntas: c.preguntas.map((p) => Object.assign({}, p, { veces: (por.get(p.id) || [0])[0], mal: (por.get(p.id) || [0, 0])[1] })) }, gente };
}

/** ⚙️ Guardar desde el Dashboard: `{preguntas?, n?, pasa?, si?}`. `{x}` lo que se guarda, o `{error}`. */
export function guardar(o, d, ahora = Date.now()) {
  const x = Object.assign({}, (o.leer('probadores') || {}).examen);
  if (d.preguntas !== undefined) { const [ps, mal] = validar(d.preguntas, x.preguntas || [], ahora); if (mal) return { error: mal }; x.preguntas = ps; }
  if (d.n !== undefined) { if (entre(d.n, 3, 20, 0) !== d.n) return { error: 'toma entre 3 y 20 preguntas' }; x.n = d.n; }
  const n = entre(x.n, 3, 20, N);
  if (d.pasa !== undefined) { if (entre(d.pasa, 1, n, 0) !== d.pasa) return { error: 'para pasar, entre 1 y ' + n }; x.pasa = d.pasa; }
  if (d.si !== undefined) x.si = d.si ? 1 : 0;
  if (x.si && (x.preguntas || []).length < n) {
    if (d.si) return { error: 'para prenderlo hacen falta al menos ' + n + ' preguntas' };
    x.si = 0;
  }
  return { x };
}

export function limpiar(o, corte) { o.sql.exec('DELETE FROM prob_examen WHERE t < ?', corte); }
