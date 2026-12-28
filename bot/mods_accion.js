/**
 * 🛠️ LO QUE QUEDABA DE MODS (22/12/2026; estaba en la maqueta del 20/11 y Dlx dijo «ok, hazlo»):
 *   · SILENCIAR a alguien por 1, 7 o 30 días: no comenta en Publicaciones ni cambia su frase. Todo lo demás le sigue igual;
 *   · PAUSAR EL AVISO DE UN EVENTO, desde el evento: sólo ése. Pausar la campana entera sigue en el Dashboard;
 *   · QUITAR UNA FOTO O UNA FRASE desde el perfil.
 *
 * Quién puede lo decide la ruta (`/avisos/mods` de bot/avisos.js): Dlx y los Admin y Moderadores de la página, el mismo
 * permiso que fijar una publicación (`reportes`). Cada cosa queda en el registro con el nombre de quien la hizo
 * (`socioAnotar()`) y se puede deshacer:
 *   · la foto se OCULTA, no se borra (la misma lista que «Ocultar mi foto», `foto_oculta`), así vuelve tal cual;
 *   · la frase se guarda antes de vaciarla (`frase_mods`);
 *   · el aviso en pausa vuelve a la cola si el evento todavía no pasó.
 *
 * ⚠️ A quien tiene un rol en la página sólo lo puede tocar Dlx: un Moderador no silencia a otro.
 */
const DIA_MS = 24 * 3600 * 1000;
const SNOW = /^[0-9]{5,25}$/;
export const DIAS = [1, 7, 30];
//: cuántas de estas puede hacer una persona por día
export const TOPE_DIA = 60;
//: el mismo que `NO_SALIO` de bot/avisos.js: un aviso que no sale, de un evento que sigue en pie
export const NO_SALIO = 4;

const filas = (o, q, ...p) => o.sql.exec(q, ...p).toArray();
const una = (o, q, ...p) => filas(o, q, ...p)[0] || null;

export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS silencio (quien TEXT PRIMARY KEY, hasta INTEGER NOT NULL, por TEXT NOT NULL, t INTEGER NOT NULL) WITHOUT ROWID');
  sql.exec("CREATE TABLE IF NOT EXISTS aviso_pausado (ev TEXT PRIMARY KEY, por TEXT NOT NULL, t INTEGER NOT NULL, ids TEXT NOT NULL DEFAULT '[]') WITHOUT ROWID");
  // `antes`: 1 si la persona ya la tenía oculta por su cuenta: deshacer no se la muestra
  sql.exec('CREATE TABLE IF NOT EXISTS foto_mods (quien TEXT PRIMARY KEY, por TEXT NOT NULL, t INTEGER NOT NULL, antes INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS frase_mods (quien TEXT PRIMARY KEY, k TEXT NOT NULL, frase TEXT NOT NULL, por TEXT NOT NULL, t INTEGER NOT NULL) WITHOUT ROWID');
}
//: para «mudar la cuenta»: el silencio y la foto quitada siguen a la persona
export const TABLAS_QUIEN = ['silencio', 'foto_mods', 'frase_mods'];
/** «Olvidarme»: lo suyo se va. ⚠️ Menos un silencio que sigue corriendo: si no, borrar los datos y volver lo levantaba */
export function olvidar(o, quien, ahora = Date.now()) {
  o.sql.exec('DELETE FROM silencio WHERE quien = ? AND hasta < ?', String(quien), ahora);
  for (const t of ['foto_mods', 'frase_mods']) o.sql.exec(`DELETE FROM ${t} WHERE quien = ?`, String(quien));
}
export function limpiar(o, ahora) {
  o.sql.exec('DELETE FROM silencio WHERE hasta < ?', ahora);
  o.sql.exec('DELETE FROM aviso_pausado WHERE t < ?', ahora - 3 * DIA_MS);
  o.sql.exec('DELETE FROM frase_mods WHERE t < ?', ahora - 90 * DIA_MS);
}

/** Hasta cuándo está en silencio (ms), o 0 */
export function silenciado(o, quien, ahora = Date.now()) {
  const f = una(o, 'SELECT hasta FROM silencio WHERE quien = ?', String(quien || ''));
  return f && f.hasta > ahora ? f.hasta : 0;
}
export const avisoPausado = (o, ev) => !!una(o, 'SELECT 1 AS x FROM aviso_pausado WHERE ev = ?', String(ev));
/** ¿La foto la quitó Mods? Entonces no se vuelve a mostrar desde «Tu cuenta» */
export const fotoDeMods = (o, quien) => !!una(o, 'SELECT 1 AS x FROM foto_mods WHERE quien = ?', String(quien));

// ═══ a quién ═════════════════════════════════════════════════════════════════
/** Las cuentas de `k` (un perfil) o de `com` (un comentario): `{ids, n}` */
async function aQuien(o, d, ahora) {
  if (Number.isInteger(d.com)) {
    const c = una(o, 'SELECT quien, k, n FROM comentario WHERE id = ?', d.com);
    return c && SNOW.test(c.quien) ? { ids: [c.quien], k: c.k, n: c.n || c.k } : { ids: [] };
  }
  const k = String(d.k || '');
  if (!k) return { ids: [] };
  let n = k, ids = o.cuentasDeClave(k);
  try { n = String((JSON.parse(o.persona('p:' + k) || '{}') || {}).n || k); } catch (e) { n = k; }
  if (!ids.length) {
    const id = await o.cuentaDe(k, ahora, await o.indiceNombres(ahora), n);
    ids = id ? [id] : [];
  }
  return { ids, k, n: n.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').trim().slice(0, 60) || k };
}
/** Cómo está esa persona, para el panel de su perfil */
function estadoDe(o, q, ahora) {
  const en = '(' + q.ids.map(() => '?').join(',') + ')';
  const s = una(o, 'SELECT hasta, por, t FROM silencio WHERE quien IN ' + en + ' AND hasta > ? ORDER BY hasta DESC LIMIT 1', ...q.ids, ahora);
  const f = una(o, 'SELECT por, t FROM foto_mods WHERE quien IN ' + en + ' LIMIT 1', ...q.ids);
  const oc = !!una(o, 'SELECT 1 AS x FROM foto_oculta WHERE quien IN ' + en + ' LIMIT 1', ...q.ids);
  const fr = una(o, "SELECT frase FROM perfil_mio WHERE quien IN " + en + " AND frase != '' ORDER BY t DESC LIMIT 1", ...q.ids);
  const fm = una(o, 'SELECT frase, por, t FROM frase_mods WHERE quien IN ' + en + ' ORDER BY t DESC LIMIT 1', ...q.ids);
  const por = (x) => o.nombrePor(x) || 'La Liga';
  return { silencio: s ? { hasta: s.hasta, por: por(s.por) } : null, foto: { mods: f ? { por: por(f.por), t: f.t } : null, oculta: oc },
    frase: { txt: (fr && fr.frase) || '', mods: fm && !fr ? { txt: fm.frase, por: por(fm.por), t: fm.t } : null } };
}

/**
 * Todo lo de Mods de este archivo. `d`: `{quien` quien lo hace, `rol` dlx · liga, `que`, `accion`, `k` | `com`, `dias`, `ids}`.
 * `H.despertar(ahora)`: volver a poner la alarma de los avisos.
 */
export async function hacer(o, d, H, ahora = Date.now()) {
  const quien = String((d && d.quien) || ''), que = String((d && d.que) || ''), accion = String((d && d.accion) || 'ver');
  const rol = d && d.rol === 'dlx' ? 'dlx' : 'liga';
  if (!SNOW.test(quien)) return { error: 'datos' };
  const nombre = rol === 'dlx' ? 'Dlx' : o.nombrePor(quien) || 'La Liga';
  const anotar = (q, a, b) => {
    o.socioAnotar('LG', quien, rol, q, a, b, nombre);
    // 🔔 y a Dlx, si no lo hizo Dlx: como al fijar una publicación
    if (rol !== 'dlx') o.aBandeja(H.DUENO, 'mods:' + ahora, 'socio', nombre + ' ' + q, [a, b].filter(Boolean).join(' → '), '#/mods', '', ahora);
  };
  // 🔔 el «¿Por qué?» de Mods (28/12/2026): le llega a esa persona a su campana. Sin motivo no le llega nada, como hasta ahora
  const motivo = String((d && d.por) || '').replace(/[<>@`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 140);
  const decirle = (ids, t, donde) => { if (motivo) for (const id of ids) o.aBandeja(id, 'mods:' + que, 'personal', t, motivo, donde, '', ahora); };
  if (que === 'aviso') return aviso(o, d, accion, { quien, anotar, H }, ahora);

  const q = await aQuien(o, d, ahora);
  if (!q.ids.length) return { error: 'sin_cuenta' };
  const staff = q.ids.some((id) => id === H.DUENO || (o.rolesPanelDe(id) || []).length > 0);
  const fin = (x) => Object.assign({ ok: true, k: q.k, n: q.n, staff: staff && rol !== 'dlx' }, estadoDe(o, q, ahora), x || {});
  if (accion === 'ver') return fin();
  if (q.ids.includes(quien)) return { error: 'tuyo' };
  if (q.ids.includes(H.DUENO) || (staff && rol !== 'dlx')) return { error: 'staff' };
  // ↩️ deshacer no cuenta para el tope: si no, quien llegó a los 60 no podía volver atrás lo último
  const deshace = que === 'silencio' ? accion === 'quitar' : accion === 'poner';
  if (!deshace && !o.cuentaCambio(quien, 'mods_accion', TOPE_DIA)) return { error: 'tope' };

  if (que === 'silencio') {
    if (accion === 'poner') {
      const dias = Number(d.dias);
      if (!DIAS.includes(dias)) return { error: 'datos' };
      const hasta = ahora + dias * DIA_MS;
      for (const id of q.ids) o.sql.exec('INSERT OR REPLACE INTO silencio (quien, hasta, por, t) VALUES (?, ?, ?, ?)', id, hasta, quien, ahora);
      anotar('silencia a ' + q.n, '', [dias === 1 ? '1 día' : dias + ' días', motivo].filter(Boolean).join('. '));
      decirle(q.ids, 'Estás en silencio ' + (dias === 1 ? 'un día' : dias + ' días'), '#/cuenta');
      return fin();
    }
    if (accion !== 'quitar') return { error: 'datos' };
    let n = 0;
    for (const id of q.ids) n += o.sql.exec('DELETE FROM silencio WHERE quien = ?', id).rowsWritten || 0;
    if (!n) return { error: 'ya_no' };
    anotar('levanta el silencio de ' + q.n, '', '');
    return fin();
  }

  if (que === 'foto') {
    if (accion === 'quitar') {
      if (q.ids.some((id) => fotoDeMods(o, id))) return { error: 'ya_no' };
      for (const id of q.ids) {
        const antes = una(o, 'SELECT 1 AS x FROM foto_oculta WHERE quien = ?', id) ? 1 : 0;
        o.sql.exec('INSERT OR REPLACE INTO foto_mods (quien, por, t, antes) VALUES (?, ?, ?, ?)', id, quien, ahora, antes);
        if (!antes) o.sql.exec('INSERT OR REPLACE INTO foto_oculta (quien, t) VALUES (?, ?)', id, ahora);
      }
    } else if (accion === 'poner') {
      const xs = q.ids.map((id) => una(o, 'SELECT quien, antes FROM foto_mods WHERE quien = ?', id)).filter(Boolean);
      if (!xs.length) return { error: 'ya_no' };
      for (const x of xs) {
        o.sql.exec('DELETE FROM foto_mods WHERE quien = ?', x.quien);
        if (!x.antes) o.sql.exec('DELETE FROM foto_oculta WHERE quien = ?', x.quien);
      }
    } else return { error: 'datos' };
    anotar(accion === 'quitar' ? 'quita la foto de ' + q.n : 'devuelve la foto de ' + q.n, '', accion === 'quitar' ? motivo : '');
    if (accion === 'quitar') decirle(q.ids, 'Se quitó tu foto', '#/cuenta');
    // la lista al ciclo y sus cartas, como «Ocultar mi foto»
    await o.espejarOcultas(true);
    for (const id of q.ids) await o.redibujarFoto(id);
    return fin();
  }

  if (que === 'frase') {
    if (accion === 'quitar') {
      const en = '(' + q.ids.map(() => '?').join(',') + ')';
      const xs = filas(o, "SELECT quien, k, frase FROM perfil_mio WHERE frase != '' AND (quien IN " + en + ' OR k = ?)', ...q.ids, q.k);
      if (!xs.length) return { error: 'ya_no' };
      for (const x of xs) o.sql.exec('INSERT OR REPLACE INTO frase_mods (quien, k, frase, por, t) VALUES (?, ?, ?, ?, ?)', x.quien, x.k, x.frase, quien, ahora);
      // la misma que usa el Dashboard con una frase reportada
      const r = o.duenoFrase({ k: q.k, por: quien });
      if (r.error) return r;
      anotar('quita la frase de ' + q.n, xs[0].frase, motivo);
      decirle(q.ids, 'Se quitó tu frase', '#/cuenta');
      return fin();
    }
    if (accion !== 'poner') return { error: 'datos' };
    let puesta = '', otra = false;
    for (const id of q.ids) {
      const x = una(o, 'SELECT frase FROM frase_mods WHERE quien = ?', id);
      if (!x) continue;
      // si después escribió otra, la suya de ahora no se pisa
      const r = o.sql.exec("UPDATE perfil_mio SET frase = ?, t = ? WHERE quien = ? AND frase = ''", x.frase, ahora, id);
      if (r.rowsWritten) puesta = x.frase; else otra = true;
      o.sql.exec('DELETE FROM frase_mods WHERE quien = ?', id);
    }
    if (!puesta) return { error: otra ? 'otra' : 'ya_no' };
    o._pex = null;
    anotar('devuelve la frase de ' + q.n, '', puesta);
    return fin();
  }
  return { error: 'datos' };
}

// ═══ el aviso de UN evento ═══════════════════════════════════════════════════
/** `ids`: las claves del evento en la página (`a:<id del anuncio>`). `ver` dice qué salió y qué falta */
async function aviso(o, d, accion, x, ahora) {
  const id = (Array.isArray(d.ids) ? d.ids : []).map((y) => (/^a:([0-9]{15,22})$/.exec(String(y)) || [])[1]).find(Boolean) || '';
  if (!id) return { error: 'datos' };
  const leer = (i) => una(o, "SELECT id, sv, cuerpo, estado, enviados, hasta FROM avisos WHERE id = ? AND estado != 2", i);
  let f = leer(id);
  // el anuncio borrado y vuelto a publicar: el aviso es el del primero (`repetidos`)
  if (!f) { const r = una(o, 'SELECT de FROM repetidos WHERE id = ?', id); f = r ? leer(r.de) : null; }
  let c = null;
  try { c = f ? JSON.parse(f.cuerpo) : null; } catch (e) { c = null; }
  if (!f || !c || c.tipo !== 'evento') return { error: 'no_esta' };
  const p = una(o, 'SELECT por, t, ids FROM aviso_pausado WHERE ev = ?', f.id);
  const suyos = [f.id, f.id + ':antes'];
  const estado = () => {
    const y = una(o, 'SELECT por, t FROM aviso_pausado WHERE ev = ?', f.id);
    const esperan = filas(o, 'SELECT id, desde FROM avisos WHERE id IN (?, ?) AND estado = 0 AND hasta > ? ORDER BY desde', ...suyos, ahora);
    return { ok: true, n: c.t, sv: f.sv, ini: c.ini || 0, enviados: f.enviados || 0, pausado: y ? { por: o.nombrePor(y.por) || 'La Liga', t: y.t } : null,
      esperan: esperan.map((z) => (/:antes$/.test(z.id) ? 'antes' : 'evento')), desde: esperan.length ? esperan[esperan.length - 1].desde : 0 };
  };
  if (accion === 'ver') return estado();
  if (accion !== 'reanudar' && !o.cuentaCambio(x.quien, 'mods_accion', TOPE_DIA)) return { error: 'tope' };
  if (accion === 'pausar') {
    if (p) return { error: 'ya_no' };
    if (c.ini && ahora > c.ini) return { error: 'empezo' };
    const ids = filas(o, 'SELECT id FROM avisos WHERE id IN (?, ?) AND estado = 0', ...suyos).map((y) => y.id);
    o.state.storage.transactionSync(() => {
      o.sql.exec('INSERT INTO aviso_pausado (ev, por, t, ids) VALUES (?, ?, ?, ?)', f.id, x.quien, ahora, JSON.stringify(ids));
      for (const y of ids) o.sql.exec('UPDATE avisos SET estado = ? WHERE id = ? AND estado = 0', NO_SALIO, y);
    });
    x.anotar('pausa el aviso de ' + String(c.t || '').slice(0, 40), '', f.sv);
    return estado();
  }
  if (accion !== 'reanudar') return { error: 'datos' };
  if (!p) return { error: 'ya_no' };
  let ids = [];
  try { ids = JSON.parse(p.ids) || []; } catch (e) { ids = []; }
  o.state.storage.transactionSync(() => {
    o.sql.exec('DELETE FROM aviso_pausado WHERE ev = ?', f.id);
    // sólo los que se frenaron acá, y si todavía sirven. Uno cancelado mientras tanto quedó en 2: no vuelve
    for (const y of ids) o.sql.exec('UPDATE avisos SET estado = 0 WHERE id = ? AND estado = ? AND hasta > ?', String(y), NO_SALIO, ahora);
  });
  await x.H.despertar(ahora);
  x.anotar('reanuda el aviso de ' + String(c.t || '').slice(0, 40), '', f.sv);
  return estado();
}
