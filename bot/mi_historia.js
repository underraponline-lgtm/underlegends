// 📷 «TU HISTORIA» (28/12/2026): una foto tuya o algo que ya pasó, con una línea, que dura 24 horas. Sale en tu perfil y arriba del
// Lobby de quien te sigue. Una sola lista para las dos cosas (`GET /avisos/historias-hoy`, pública y guardada un minuto en el borde).
// ⚠️ La foto pasa por el mismo filtro que los fondos ANTES de guardarse. Lo que el filtro duda no entra: dura un día, y una revisión a
// mano llegaría tarde. Las fotos viven en R2 bajo `historias/` y se borran al vencer (`vuelta()`), al borrarla o si la persona se va.
const HORA = 3600000, DIA = 24 * HORA;
export const MAX = 5, POR_DIA = 10, TOPE = 400000, CARPETA = 'historias/';
export const QUE = ['foto', 'titulo', 'noche', 'cruce', 'carta'];
export const TABLAS_QUIEN = ['mi_historia'];
const filas = (o, q, ...a) => o.sql.exec(q, ...a).toArray();
export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS mi_historia (id TEXT PRIMARY KEY, quien TEXT NOT NULL, k TEXT NOT NULL, q TEXT NOT NULL, sv TEXT NOT NULL DEFAULT '', " +
    "r TEXT NOT NULL DEFAULT '', x TEXT NOT NULL DEFAULT '', f TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL)");
}
const tira = async (o, L) => { for (const x of L) if (x.f) { try { await o.env.CARTAS.delete(x.f); } catch (e) { /* queda huérfana */ } } };
/** Lo que ve cualquiera: nunca la cuenta de Discord, sólo la clave del perfil */
export const lista = (o, base, ahora = Date.now()) => ({ h: filas(o, 'SELECT id, k, q, sv, r, x, f, t FROM mi_historia WHERE t > ? ORDER BY t DESC LIMIT 300', ahora - DIA)
  .map((h) => ({ id: h.id, k: h.k, q: h.q, sv: h.sv, r: h.r, x: h.x, u: h.f ? base + '/' + h.f : '', t: h.t })) });
/** Una línea: sin enlaces, sin menciones y sin saltos */
export const linea = (x) => String(x || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

/** `{quien, k, q, sv, r, x, img}` sube · `{quien, borra: id}` la borra (la suya; `dueno`, cualquiera). `H`: lo de las imágenes, de avisos.js */
export async function accion(o, d, H, ahora = Date.now()) {
  const quien = String(d.quien || ''), k = String(d.k || '');
  if (d.borra !== undefined) {
    const L = filas(o, 'SELECT id, f, quien FROM mi_historia WHERE id = ?', String(d.borra)).filter((x) => x.quien === quien || quien === H.dueno);
    if (!L.length) return { error: 'no_esta' };
    o.sql.exec('DELETE FROM mi_historia WHERE id = ?', L[0].id);
    await tira(o, L);
    return { ok: true, borrada: L[0].id };
  }
  if (!k) return { error: 'perfil' };
  const x = linea(d.x);
  if (!QUE.includes(d.q) || /https?:|www\.|discord\.gg|\.com\b|@/i.test(x)) return { error: QUE.includes(d.q) ? 'enlace' : 'faltan datos' };
  if (d.q !== 'foto' && !x) return { error: 'texto' };
  if (filas(o, 'SELECT COUNT(*) AS n FROM mi_historia WHERE quien = ? AND t > ?', quien, ahora - DIA)[0].n >= MAX) return { error: 'muchas' };
  if (!o.cuentaCambio(quien, 'historia', POR_DIA)) return { error: 'tope' };
  let f = '';
  if (d.q === 'foto') {
    let b = null;
    try { b = Uint8Array.from(atob(String(d.img || '')), (c) => c.charCodeAt(0)); } catch (e) { b = null; }
    const tipo = b && b.length ? H.tipoImagen(b) : '';
    if (!tipo) return { error: 'imagen' };
    if (b.length > TOPE) return { error: 'grande' };
    b = H.limpiarMetadatos(b);
    if (!b || H.tieneMetadatos(b)) return { error: 'imagen' };
    let v = { v: 'revisar', si: [], quizas: [], error: 'sin IA' };
    if (o.env.AI) { try { v = await H.filtrarImagen(o.env, d.img, tipo); } catch (e) { v = { v: 'revisar', si: [], quizas: [], error: String((e && e.message) || e).slice(0, 100) }; } }
    o.anotarFiltro(quien, k, v, ahora);
    if (v.v !== 'ok') return { error: v.v === 'no' ? 'filtro' : 'duda' };
    f = CARPETA + crypto.randomUUID() + '.' + ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[tipo]);
    try { await o.env.CARTAS.put(f, b, { httpMetadata: { contentType: tipo, cacheControl: 'public, max-age=86400' } }); } catch (e) { return { error: 'red' }; }
  }
  const id = crypto.randomUUID().slice(0, 13);
  o.sql.exec('INSERT INTO mi_historia (id, quien, k, q, sv, r, x, f, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', id, quien, k, d.q,
    /^[A-Z0-9]{2,6}$/.test(String(d.sv || '')) ? d.sv : '', d.q === 'cruce' ? String(d.r || '').slice(0, 80) : '', x, f, ahora);
  return { ok: true, mia: { id, k, q: d.q, sv: d.sv || '', r: d.r || '', x, u: f ? H.base + '/' + f : '', t: ahora } };
}
/** Cada 5 minutos: lo que pasó de las 24 horas se borra, con su foto */
export async function vuelta(o, ahora = Date.now()) {
  const L = filas(o, 'SELECT id, f FROM mi_historia WHERE t <= ? LIMIT 40', ahora - DIA);
  await tira(o, L);
  for (const x of L) o.sql.exec('DELETE FROM mi_historia WHERE id = ?', x.id);
  return L.length;
}
export async function olvidar(o, quien) {
  await tira(o, filas(o, 'SELECT f FROM mi_historia WHERE quien = ?', quien));
  o.sql.exec('DELETE FROM mi_historia WHERE quien = ?', quien);
}
