// 🏠 LO QUE FALTABA EN «TU PANEL» (28/12/2026): abrir o cerrar las postulaciones de tu servidor, tu pregunta propia, y avisar que el
// evento de hoy se atrasa, está en pausa o se cancela sin escribirlo en el chat. El cambio entra por la misma puerta que un mensaje
// del organizador (`ponerEstado()` de avisos.js): el calendario, los anotados y las cancelaciones no saben la diferencia.
export const ATRASO_MIN = 30;
const TIPO = { a: 'atrasado', p: 'pausado', c: 'cancelado' }, SV = /^[A-Z]{2,6}$/, G = /^[0-9]{5,25}$/;

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS socio_po (sv TEXT PRIMARY KEY, g TEXT NOT NULL DEFAULT '', abre INTEGER NOT NULL DEFAULT 1, preg TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL)");
}
const fila = (o, sv) => o.sql.exec('SELECT abre, preg FROM socio_po WHERE sv = ?', sv).toArray()[0] || { abre: 1, preg: '' };
/** La pregunta: un renglón, sin enlaces ni menciones, hasta 90 letras. '' la saca; `null` si no vale */
export function preguntaBuena(x) {
  const s = String(x == null ? '' : x).normalize('NFKC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > 90 || /https?:|www\.|discord\.gg|@everyone|@here|<[@#]/i.test(s) ? null : s;
}
const ver = (o, sv, ahora) => ({ ok: true, abre: !!fila(o, sv).abre, preg: fila(o, sv).preg,
  cambios: Object.fromEntries(o.sql.exec("SELECT evento, tipo FROM estados WHERE sv = ? AND pub > ? AND evento != '' ORDER BY pub", sv, ahora - 36 * 3600e3).toArray().map((x) => [x.evento, x.tipo[0]])) });

/** `{sv}` lo lee · `{sv, abre}` · `{sv, preg}` · `{sv, evento: <id del anuncio>, que: 'a'|'p'|'c'|'x'}`. `puede(rol, que)`: socioPuede */
export function accion(o, d, puede, ahora = Date.now()) {
  const quien = String(d.quien || ''), sv = String(d.sv || '').toUpperCase();
  if (!G.test(quien) || !SV.test(sv)) return { error: 'faltan datos' };
  const x = o.sociosDe(quien).lista.find((s) => s.sv === sv);
  if (!x) return { error: 'no' };
  if (typeof d.abre === 'boolean' || typeof d.preg === 'string') {
    if (!puede(x.rol, 'ajustes')) return { error: 'no_rol' };
    const f = fila(o, sv), preg = typeof d.preg === 'string' ? preguntaBuena(d.preg) : f.preg, abre = typeof d.abre === 'boolean' ? d.abre : !!f.abre;
    if (preg === null) return { error: 'pregunta' };
    if (!o.cuentaCambio(quien, 'socio_po', 30)) return { error: 'espera' };
    o.sql.exec('INSERT OR REPLACE INTO socio_po (sv, g, abre, preg, t) VALUES (?, ?, ?, ?, ?)', sv, String(o.guildDe(sv) || ''), abre ? 1 : 0, preg, ahora);
    o.socioAnotar(sv, quien, x.rol, 'postulaciones', '', abre ? 'abiertas' : 'cerradas', o.nombreEquipo(sv, quien));
  } else if (d.evento !== undefined) {
    if (!puede(x.rol, 'eventos')) return { error: 'no_rol' };
    const ev = o.anunciosVistos(ahora, 36, 40).find((a) => a.sv === sv && a.id === String(d.evento)), id = 'pan:' + String(d.evento);
    if (!ev) return { error: 'no_existe' };
    if (d.que === 'x') {
      // lo cancelado ya le sonó a la gente: no se deshace desde aquí
      o.sql.exec("DELETE FROM estados WHERE id = ? AND tipo != 'cancelado'", id);
    } else {
      const tipo = TIPO[d.que];
      if (!tipo) return { error: 'faltan datos' };
      if (o.sql.exec("SELECT 1 AS x FROM estados WHERE evento = ? AND tipo = 'cancelado'", ev.id).toArray()[0]) return { error: 'cancelado' };
      if (!o.cuentaCambio(quien, 'socio_ev', 12)) return { error: 'espera' };
      const mas = tipo === 'atrasado' ? ATRASO_MIN * 60000 : 0;
      o.ponerEstado(id, sv, { tipo, nueva: 0, mas }, 'Desde Tu panel', ahora, ev, ahora);
      o.socioAnotar(sv, quien, x.rol, 'cambio de evento', '', tipo, o.nombreEquipo(sv, quien));
    }
  }
  return ver(o, sv, ahora);
}
/** Para Postulaciones: `{<g>: {abre, preg}}` de los que tocaron algo */
export const deServidores = (o) => ({ ok: true, s: Object.fromEntries(o.sql.exec("SELECT g, abre, preg FROM socio_po WHERE g != ''").toArray().map((x) => [x.g, { abre: !!x.abre, preg: x.preg }])) });

export function rutaObjeto(o, ruta, d, puede) {
  if (ruta === '/panelx-accion') return accion(o, d, puede);
  if (ruta === '/panelx-svs') return deServidores(o);
  return null;
}

// ═══ ⚡ EN EL WORKER ═══
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const alObjeto = (env, ruta, x) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, { method: 'POST',
  headers: { 'content-type': 'application/json' }, body: JSON.stringify(x || {}) }).then((r) => r.json()).catch(() => ({ error: 'red' }));
const CODIGO = { no: 403, no_rol: 403, espera: 429, red: 502, cancelado: 409, no_existe: 404 };
/** `POST /panel-extras {sv, …}`, con tu sesión */
export async function ruta(req, env, sesionDe) {
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  if (req.method !== 'POST') return json({ error: 'método' }, 405);
  const quien = await sesionDe(env, req);
  if (!quien) return json({ error: 'entrar' }, 401);
  const crudo = await req.text();
  let c = null;
  try { c = crudo.length > 1024 ? null : JSON.parse(crudo || '{}'); } catch (e) { c = null; }
  if (!c || typeof c !== 'object' || Array.isArray(c)) return json({ error: 'faltan datos' }, 400);
  const r = await alObjeto(env, 'panelx-accion', { quien, sv: c.sv, abre: c.abre, preg: c.preg, evento: c.evento, que: c.que });
  return json(r, r.error ? CODIGO[r.error] || 400 : 200);
}
export const preferencias = async (env) => { const r = await alObjeto(env, 'panelx-svs', {}); return (r && r.s) || {}; };
