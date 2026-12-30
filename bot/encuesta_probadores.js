// 📋 LO QUE OPINA QUIEN PROBÓ LA PÁGINA, ANTES DEL EXAMEN. Dlx, 30/12/2026: «antes del examen que haya como un formulario de preguntas, o sea,
// qué te ha gustado, todo eso, y luego el examen al final». Cinco preguntas, casi todo tocando, una sola vez por persona.
//
// 🧾 LAS PREGUNTAS VIVEN SÓLO ACÁ: viajan con su examen (`prob.ex.enc`) y con el panel del Dashboard, que las dibujan tal cual. Cambiar una
//    es cambiarla en este archivo. No es el examen: acá no hay respuesta buena, no cuenta para el premio, y por eso sí puede estar en el repo.
const PARTES = [['lobby', 'El Lobby'], ['eventos', 'Eventos y llaves'], ['ranking', 'Los rankings'], ['perfiles', 'Perfiles y tarjetas'], ['videos', 'Videos e historias'],
  ['plazas', 'Las plazas'], ['crews', 'Crews y ligas'], ['tienda', 'La Tienda y los Drops'], ['pase', 'El Pase'], ['radio', 'La radio y ULAYA']];
//: `max`: cuántas se pueden marcar · `solo`: la que no va con otra · `txt`: para escribir, y es la única que se puede dejar vacía
export const PREGUNTAS = [
  { id: 'gusto', t: '¿Qué te gustó más?', p: 'Elige hasta tres.', max: 3, ops: PARTES },
  { id: 'costo', t: '¿Qué te costó encontrar o entender?', p: 'Elige hasta tres.', max: 3, ops: PARTES.concat([['nada', 'Nada, todo claro']]), solo: 'nada' },
  { id: 'veloz', t: '¿Cómo la sentiste de rápida?', p: 'Elige una.', max: 1, ops: [['rapida', 'Rápida'], ['normal', 'Normal'], ['lenta', 'Lenta, o se trababa']] },
  { id: 'vuelve', t: '¿Entrarías un día sin evento?', p: 'Elige una.', max: 1, ops: [['si', 'Sí, seguro'], ['quizas', 'A veces'], ['no', 'Sólo cuando hay evento']] },
  { id: 'falta', t: '¿Qué le cambiarías o le sumarías?', p: 'Si quieres. Con una cosa alcanza.', txt: 1 },
];
const MAX_TX = 400;
const todos = (o, sql, ...x) => o.sql.exec(sql, ...x).toArray();

export function tablas(sql) { sql.exec('CREATE TABLE IF NOT EXISTS prob_encuesta (quien TEXT PRIMARY KEY, t INTEGER NOT NULL, r TEXT NOT NULL) WITHOUT ROWID'); }
export const hecha = (o, quien) => !!todos(o, 'SELECT 1 AS x FROM prob_encuesta WHERE quien = ?', String(quien)).length;

/** Lo que mandó, revisado: `{gusto: [ids], …, falta: 'texto'}`, o `null` si falta alguna o no es de las de acá. `texto`, el limpiador de probadores.js */
export function revisa(r, texto) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const y = {};
  for (const p of PREGUNTAS) {
    if (p.txt) { y[p.id] = texto(r[p.id], MAX_TX); continue; }
    const xs = r[p.id], ids = p.ops.map((x) => x[0]);
    if (!Array.isArray(xs) || !xs.length || xs.length > p.max || new Set(xs).size !== xs.length || !xs.every((x) => ids.includes(x))) return null;
    if (p.solo && xs.includes(p.solo) && xs.length > 1) return null;
    y[p.id] = xs;
  }
  return y;
}

/** La primera es la que vale: mandarla otra vez no la cambia (dos toques seguidos, otra pestaña). */
export function guardar(o, quien, y, ahora) { o.sql.exec('INSERT OR IGNORE INTO prob_encuesta (quien, t, r) VALUES (?, ?, ?)', String(quien), ahora, JSON.stringify(y)); }

/** 🖥️ Para el Dashboard: cada pregunta con cuántos eligieron cada cosa, y lo que escribieron. `quien(id)` da `{n, g}`; quien ya no está no cuenta. */
export function panel(o, quien) {
  const fs = todos(o, 'SELECT * FROM prob_encuesta ORDER BY t DESC').map((f) => [quien(f.quien), f.t, JSON.parse(f.r)]).filter((f) => f[0]);
  return { n: fs.length,
    q: PREGUNTAS.filter((p) => !p.txt).map((p) => ({ id: p.id, t: p.t, ops: p.ops.map(([id, n]) => [id, n, fs.filter((f) => (f[2][p.id] || []).includes(id)).length]) })),
    tx: PREGUNTAS.filter((p) => p.txt).flatMap((p) => fs.filter((f) => f[2][p.id]).map(([x, t, r]) => ({ t, tx: r[p.id], n: x.n, g: x.g }))) };
}

export function limpiar(o, corte) { o.sql.exec('DELETE FROM prob_encuesta WHERE t < ?', corte); }
