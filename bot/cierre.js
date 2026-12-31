/**
 * 🏁 LAS TARJETAS DEL CIERRE DE TEMPORADA (31/12/2026): las que se ganan una vez, cuando la temporada termina. Ganador, podio, premio o equipo.
 *
 * ⚠️ EL DIBUJO NO VIVE ACÁ NI EN EL REPO: son pocas, no cambian y quedan congeladas con su temporada. Se dibujan aparte, se suben a R2 y
 *    `/avisos/cierre-ciclo` recibe la lista: `{clave del perfil: [[id, archivo en R2, título], …]}`. No entran al ciclo, ni al sello, ni a `/card`.
 * 🔌 APAGADAS DE FÁBRICA (`bot/estreno.py --prender cierre`). Apagadas no salen en ningún lado: sólo el dueño las ve, en su Dashboard.
 * 🔒 Quién recibe cuál NO se escribe en el repo: antes del anuncio sería contar los ganadores. Vive en el objeto, y el archivo lleva un trozo al azar
 *    en el nombre para que nadie lo adivine desde afuera. Va en la carpeta de esa persona (`<clave>/cierre-<id>-<al azar>.webp`, y su `.chica.webp`):
 *    así «Borrar mis datos» se la lleva con las demás.
 *
 *   accion   'estado' · 'prender' · 'apagar' · 'poner' (`q`: la lista ENTERA, reemplaza a la de antes; vacía sólo con `vaciar: true`)
 */

export const ON = 'cierre_on', LISTA = 'cierre_lista';
/** Los tipos, en el orden en que sale primero si la persona no eligió: lo que ganó, el premio, el equipo y la nominación */
export const TIPOS = ['campeon', 'cinturon', 'temporada', 'competitivo', 'ganador', 'staff', 'nominado'];
export const MAX_GENTE = 400, MAX_POR = 12;
const ID = /^([a-z]{2,12})(-[a-z0-9]{1,20})?$/, ARCHIVO = /^cierre-[a-z0-9-]{2,40}-[a-z0-9]{12,40}\.webp$/;
//: la clave de un perfil, como `claveValida()` de avisos.js (que importa este archivo)
const claveValida = (k) => k.length <= 60 && /^[\p{L}\p{N}][\p{L}\p{N}-]*$/u.test(k);
const lugar = (id) => { const m = ID.exec(id); return m ? TIPOS.indexOf(m[1]) : -1; };

/** La lista, limpia y en orden, o el porqué no vale. Pura. Un renglón malo tumba la tanda: a medias sería una tarjeta que falta sin que nadie lo note */
export function limpia(q) {
  if (!q || typeof q !== 'object' || Array.isArray(q)) return { error: 'faltan datos' };
  const ks = Object.keys(q), out = {};
  if (ks.length > MAX_GENTE) return { error: 'demasiadas personas' };
  for (const k of ks) {
    if (!claveValida(k) || !Array.isArray(q[k]) || !q[k].length || q[k].length > MAX_POR) return { error: 'persona: ' + String(k).slice(0, 40) };
    const van = new Set(), fs = [];
    for (const x of q[k]) {
      const [id, a, t] = Array.isArray(x) ? x.map((y) => String(y == null ? '' : y)) : ['', '', ''];
      if (lugar(id) < 0 || van.has(id) || !a.startsWith(k + '/') || !ARCHIVO.test(a.slice(k.length + 1)) || !t.trim() || t.length > 60 || /[<>\u0000-\u001f]/.test(t)) return { error: 'tarjeta: ' + String(k).slice(0, 40) + ' ' + id.slice(0, 30) };
      van.add(id); fs.push([id, a, t.trim()]);
    }
    out[k] = fs.sort((a, b) => lugar(a[0]) - lugar(b[0]));
  }
  return { q: out, personas: ks.length, tarjetas: Object.values(out).reduce((n, x) => n + x.length, 0) };
}

export const prendidas = (o) => !!((o.leer(ON) || {}).on);
const lista = (o) => (o.leer(LISTA) || {}).q || {};
const tabla = (o) => o.sql.exec('CREATE TABLE IF NOT EXISTS cierre_elige (k TEXT PRIMARY KEY, id TEXT NOT NULL, t INTEGER NOT NULL)');
const elegida = (o, k) => { try { return (o.sql.exec('SELECT id FROM cierre_elige WHERE k = ?', k).toArray()[0] || {}).id || ''; } catch (e) { return ''; } };

/** Con la clave del ciclo */
export function ciclo(o, d) {
  const a = String((d && d.accion) || 'estado');
  if (a === 'prender' || a === 'apagar') {
    if (a === 'prender' && !Object.keys(lista(o)).length) return { error: 'no hay ninguna cargada', on: prendidas(o) };
    o.guardar(ON, { on: a === 'prender' });
    o._pex = null;
  } else if (a === 'poner') {
    const x = limpia(d.q);
    if (x.error) return x;
    if (!x.personas && d.vaciar !== true) return { error: 'lista vacía' };
    o.guardar(LISTA, { t: Date.now(), q: x.q });
    o._pex = null;
  } else if (a !== 'estado') return { error: 'faltan datos' };
  const q = lista(o);
  return { ok: true, on: prendidas(o), personas: Object.keys(q).length, tarjetas: Object.values(q).reduce((n, x) => n + x.length, 0), t: (o.leer(LISTA) || {}).t || 0 };
}

/**
 * Las de un perfil, para su página: `{c: [[id, archivo, título], …], p}` con la principal primero, o `null` si están apagadas o no tiene.
 * `p`: lo que eligió («normal»: que salga primero una de las de siempre). Sin elegir, la del cierre sale primera (Dlx, 30/12/2026).
 */
export function deAlguien(o, k) {
  if (!prendidas(o)) return null;
  const mias = lista(o)[k];
  if (!mias || !mias.length) return null;
  const e = elegida(o, k), p = e === 'normal' || mias.some((x) => x[0] === e) ? e : '';
  return { c: p && p !== 'normal' ? mias.slice().sort((a, b) => (b[0] === p) - (a[0] === p)) : mias, p };
}

/** Cuál sale primera (`quien`: la cuenta, la pone la sesión). `id`: una que tenga, `normal` o `''` (automático) */
export function elegir(o, d) {
  const quien = String((d && d.quien) || ''), id = String((d && d.id) || ''), k = /^[0-9]{5,25}$/.test(quien) ? o.claveDe(quien) : '';
  if (!prendidas(o) || !k || !lista(o)[k]) return { error: 'no_tienes' };
  if (id && id !== 'normal' && !lista(o)[k].some((x) => x[0] === id)) return { error: 'no_tienes' };
  tabla(o);
  if (id) o.sql.exec('INSERT INTO cierre_elige (k, id, t) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET id = excluded.id, t = excluded.t', k, id, Date.now());
  else o.sql.exec('DELETE FROM cierre_elige WHERE k = ?', k);
  if (o._pex && o._pex.m) o._pex.m.delete(k);
  return { ok: true, k, ci: deAlguien(o, k) };
}

/** «Borrar mis datos»: fuera de la lista y de lo que eligió (los archivos los borra el Worker con su carpeta) */
export function olvidar(o, k) {
  const L = o.leer(LISTA);
  if (L && L.q && L.q[k]) { const q = { ...L.q }; delete q[k]; o.guardar(LISTA, { ...L, q }); }
  tabla(o);
  o.sql.exec('DELETE FROM cierre_elige WHERE k = ?', k);
  o._pex = null;
}

/** Todas, para el dueño: también apagadas */
export function dueno(o) {
  const L = o.leer(LISTA) || {};
  return { ok: true, on: prendidas(o), t: L.t || 0, q: L.q || {} };
}
