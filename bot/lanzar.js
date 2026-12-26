// 🚀 LANZAR VIDEOS A LAS REDES A MANO, desde el Dashboard → Lanzar (26/12/2026). Dlx: «en el dashboard debería tener acceso, o sea
// esto para mí y a los admins, de cuándo lanzar los reels… quiero lanzarlo ya manualmente como lo hago, sin la necesidad de ti».
//
//   · EL WORKER NUNCA PUBLICA. Guarda el pedido y dispara lanzar.yml, que corre lanzar.py del motor (privado) con las llaves de cada
//     red. Acá no hay ninguna.
//   · QUIÉN: Dlx y los admins del Dashboard, nadie más. No está en la tabla de permisos (`PERMISOS`) a propósito: ahí se le podría
//     dar a un moderador. Dlx les quita el permiso a los admins con un interruptor (`lanzar_admins`).
//   · UN VIDEO SALE UNA SOLA VEZ EN CADA RED. Tres seguros, y los tres viven acá porque el objeto contesta de a uno:
//       1. el pedido trae su `id` desde la página: dos toques son el mismo pedido;
//       2. `crear` no acepta una red donde ese video ya salió, está en camino o lo tiene otro pedido;
//       3. justo antes de publicar, el motor pide cada red (`tomar`) y los robots también (`robot`): se la lleva uno solo.
//     Lo que se cortó a mitad queda en `mirar`: puede haber salido, así que no se repite hasta que alguien diga que no salió.
//   · LA HORA: el vigía mira cada minuto, también de madrugada, y dispara `ANTES` minutos antes; el motor deja todo listo y espera.
//   · CUPOS: todo en el SQLite del objeto. Ni una escritura de KV.
export const REDES = ['youtube', 'instagram', 'tiktok', 'facebook', 'x', 'threads'];
export const NOMBRE = { youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', x: 'X', threads: 'Threads' };
const MIN = 60000, DIA = 86400000;
export const ANTES = 6 * MIN, LIBRE = 60 * MIN, PREVIO = 20 * MIN, ROBOT_DURA = 40 * MIN, QUIETO = 10 * MIN, DIAS_MAX = 14;
// 📱 el video de alguien, en partes de 6 MB (R2 pide 5 o más en todas menos la última; Cloudflare corta un pedido en 100)
export const PARTE = 6 * 1048576, SUBE_MAX = 300 * 1000000, DURA_MAX = 180;
const VIVOS = "('espera','tomada','salio','mirar')";
const ID = /^[a-z0-9-]{8,40}$/, CLAVE = /^[A-Za-z0-9_.-]{1,60}\/[A-Za-z0-9_.-]{1,60}$/;
const letras = (t) => [...String(t)].reduce((a, c) => a + (c.codePointAt(0) > 0x10FF ? 2 : 1), 0);
const lista = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1] : xs[0] || '');
export const nombres = (rs) => lista(rs.map((r) => NOMBRE[r]));
const diaDe = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));

/** El instante de «2026-12-27» «18:30» en hora del este, o 0. Pura. */
export function momento(dia, hora) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dia)) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(hora))) return 0;
  const u = Date.parse(dia + 'T' + hora + ':00Z');
  if (!u) return 0;
  const enET = (t) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
  };
  for (const h of [5, 4]) if (enET(u + h * 3600000) === u) return u + h * 3600000;
  return 0;
}

export const TABLAS_QUIEN = ['lanzar', 'lanzar_frena', 'lanzar_sub'];
/** «Olvidarme»: el pedido queda (cuida que el video no salga dos veces), sin quién lo hizo */
export function olvidar(o, quien) { for (const t of TABLAS_QUIEN) o.sql.exec(`UPDATE ${t} SET quien = '' WHERE quien = ?`, String(quien)); }

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS lanzar (id TEXT PRIMARY KEY, v TEXT NOT NULL, tipo TEXT NOT NULL, datos TEXT NOT NULL DEFAULT '{}', cuando INTEGER NOT NULL, "
    + "ahora INTEGER NOT NULL DEFAULT 0, quien TEXT NOT NULL DEFAULT '', creado INTEGER NOT NULL, disparado INTEGER NOT NULL DEFAULT 0, veces INTEGER NOT NULL DEFAULT 0, "
    + "visto INTEGER NOT NULL DEFAULT 0, corrida TEXT NOT NULL DEFAULT '', fin INTEGER NOT NULL DEFAULT 0)");
  sql.exec('CREATE INDEX IF NOT EXISTS lanzar_fin ON lanzar (fin)');
  sql.exec("CREATE TABLE IF NOT EXISTS lanzar_red (id TEXT NOT NULL, red TEXT NOT NULL, v TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'espera', corrida TEXT NOT NULL DEFAULT '', "
    + "pid TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', error TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL, PRIMARY KEY (id, red))");
  sql.exec('CREATE INDEX IF NOT EXISTS lanzar_red_v ON lanzar_red (v, red)');
  sql.exec('CREATE TABLE IF NOT EXISTS lanzar_robot (v TEXT NOT NULL, red TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (v, red))');
  sql.exec("CREATE TABLE IF NOT EXISTS lanzar_frena (v TEXT NOT NULL, red TEXT NOT NULL, titulo TEXT NOT NULL DEFAULT '', quien TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL, PRIMARY KEY (v, red))");
  sql.exec("CREATE TABLE IF NOT EXISTS lanzar_sub (id TEXT PRIMARY KEY, clave TEXT NOT NULL, up TEXT NOT NULL, tam INTEGER NOT NULL, dura REAL NOT NULL, partes TEXT NOT NULL DEFAULT '{}', "
    + "estado TEXT NOT NULL DEFAULT 'subiendo', quien TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL)");
}

/** 'owner', 'admin' o '': quién puede lanzar. `roles`: los del Dashboard. Pura. */
export const nivel = (roles, admins) => (roles.includes('owner') ? 'owner' : roles.includes('admin') && admins !== false ? 'admin' : '');
const nivelDe = (o, quien, dueno) => nivel(String(quien) === dueno ? ['owner'] : o.rolesPanelDe(String(quien || '')), o.leer('lanzar_admins'));
export const puede = (o, quien, dueno) => !!nivelDe(o, quien, dueno);

const q = (o, s, ...p) => o.sql.exec(s, ...p).toArray();
const mal = (error, estado = 409) => ({ error, estado });
const catalogo = (o) => o.leer('lanzar_cat') || { t: 0, dia: '', redes: {}, videos: [], plan: [] };
const vivo = (o, v, red, menos = '') => q(o, `SELECT id, estado FROM lanzar_red WHERE v = ? AND red = ? AND id != ? AND estado IN ${VIVOS}`, v, red, menos)[0];

/** Cuántos salieron o van a salir ese día en esa red: los que contó el motor más los de acá que él todavía no vio. */
function delDia(o, C, red, dia) {
  const xs = q(o, `SELECT p.cuando, r.estado, r.t FROM lanzar_red r JOIN lanzar p ON p.id = r.id WHERE r.red = ? AND r.estado IN ${VIVOS} AND p.cuando > ?`, red, Date.now() - 2 * DIA)
    .filter((x) => diaDe(x.cuando) === dia && (x.estado !== 'salio' || x.t > C.t));
  return (C.dia === dia ? Number(((C.redes || {})[red] || {}).hoy) || 0 : 0) + xs.length;
}

/** El video de un pedido, con lo que hace falta para mostrarlo. */
function videoDe(o, v) {
  if (String(v).startsWith('propio/')) {
    const s = q(o, "SELECT * FROM lanzar_sub WHERE id = ? AND estado = 'lista'", String(v).slice(7))[0];
    return s ? { v, tipo: 'propio', t: 'Video subido', dura: s.dura, portada: '', ya: {}, no: {}, propio: { id: s.id, clave: s.clave } } : null;
  }
  return (catalogo(o).videos || []).find((x) => x.v === v) || null;
}

/** Por qué ese video no puede salir en esa red ahora, o ''. */
function traba(o, C, V, red, dia, menos = '') {
  const n = NOMBRE[red], T = (C.redes || {})[red] || {};
  if (red in (V.ya || {})) return 'Ese video ya salió en ' + n + '.';
  if ((V.no || {})[red]) return n + ': ' + V.no[red] + '.';
  if (V.dura > (T.tope || DURA_MAX) + 0.5) return n + ' toma videos de hasta ' + T.tope + ' segundos y éste dura ' + Math.round(V.dura) + '.';
  const w = vivo(o, V.v, red, menos);
  if (w) return w.estado === 'salio' ? 'Ese video ya salió en ' + n + '.' : 'Ese video ya está en camino en ' + n + '.';
  if (q(o, 'SELECT 1 FROM lanzar_robot WHERE v = ? AND red = ? AND t > ?', V.v, red, Date.now() - ROBOT_DURA)[0]) return 'Ese video está saliendo solo en ' + n + ' ahora mismo.';
  const tope = T.por_dia || 10;
  if (delDia(o, C, red, dia) >= tope) return n + ' ya llegó a su tope de ' + tope + ' videos ese día.';
  return '';
}

function textosDe(C, d, redes) {
  const out = {};
  for (const r of redes) {
    const t = String((d.textos || {})[r] || '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim(), tope = ((C.redes || {})[r] || {}).letras || (r === 'x' ? 275 : r === 'threads' ? 470 : r === 'youtube' ? 100 : 2000);
    if (!t) return mal('Falta ' + (r === 'youtube' ? 'el título' : 'el texto') + ' de ' + NOMBRE[r] + '.', 400);
    if (letras(t) > tope) return mal('El texto de ' + NOMBRE[r] + ' tiene ' + letras(t) + ' letras y entran ' + tope + '.', 400);
    if (r === 'youtube' && /[<>\n]/.test(t)) return mal('El título de YouTube va en una sola línea y sin < ni >.', 400);
    out[r] = t;
  }
  return { out };
}

function horaDe(d, ahora) {
  if (d.ahora === true) return { cuando: ahora };
  const t = momento(d.dia, d.hora);
  if (!t) return mal('Elige el día y la hora.', 400);
  if (t < ahora - MIN) return mal('Esa hora ya pasó.', 400);
  if (t > ahora + DIAS_MAX * DIA) return mal('Se puede programar hasta ' + DIAS_MAX + ' días adelante.', 400);
  return { cuando: t };
}

/** Dispara lanzar.yml. Lo que toca queda marcado antes de esperar a GitHub, para que el vigía no lo dispare otra vez. */
async function disparar(o, ahora) {
  const xs = q(o, "SELECT DISTINCT p.id FROM lanzar p JOIN lanzar_red r ON r.id = p.id WHERE r.estado = 'espera' AND p.cuando <= ?", ahora + ANTES).map((x) => x.id);
  if (!xs.length) return true;
  for (const id of xs) o.sql.exec('UPDATE lanzar SET disparado = ?, veces = veces + 1 WHERE id = ?', ahora, id);
  let e = 0;
  if (o.env.GH_TOKEN && o.env.GH_REPO) {
    try { e = (await o.gh('/actions/workflows/lanzar.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { que: 'cola' } }) })).status; } catch (x) { e = 0; }
  }
  if (e === 204) { if (o.leer('lanzar_gh')) o.guardar('lanzar_gh', null); return true; }
  // no arrancó: el minuto que viene se intenta otra vez, sin gastar uno de los tres intentos
  for (const id of xs) o.sql.exec('UPDATE lanzar SET disparado = 0, veces = MAX(0, veces - 1) WHERE id = ?', id);
  o.guardar('lanzar_gh', { t: ahora, estado: e });
  return false;
}

function crear(o, d, ahora) {
  if (!ID.test(String(d.id || ''))) return mal('faltan datos', 400);
  if (q(o, 'SELECT 1 FROM lanzar WHERE id = ?', d.id)[0]) return { repetido: true };            // el segundo toque
  const redes = REDES.filter((r) => Array.isArray(d.redes) && d.redes.includes(r));
  if (!redes.length) return mal('Elige por lo menos una red.', 400);
  const C = catalogo(o), V = CLAVE.test(String(d.v || '')) ? videoDe(o, d.v) : null;
  if (!V) return mal('Ese video ya no está en la lista. Actualízala y prueba otra vez.');
  const h = horaDe(d, ahora);
  if (h.error) return h;
  const tx = textosDe(C, d, redes);
  if (tx.error) return tx;
  for (const r of redes) { const p = traba(o, C, V, r, diaDe(h.cuando)); if (p) return mal(p); }
  const datos = { t: V.t, quien: V.quien || '', portada: V.portada || '', dura: V.dura || 0, textos: tx.out };
  if (V.cual) datos.cual = V.cual;
  if (V.propio) { datos.propio = V.propio; datos.t = (tx.out.youtube || Object.values(tx.out)[0]).split('\n')[0].slice(0, 90); }
  o.sql.exec('INSERT INTO lanzar (id, v, tipo, datos, cuando, ahora, quien, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', d.id, V.v, V.tipo, JSON.stringify(datos), h.cuando, d.ahora === true ? 1 : 0, String(d.por), ahora);
  for (const r of redes) {
    o.sql.exec('INSERT INTO lanzar_red (id, red, v, t) VALUES (?, ?, ?, ?)', d.id, r, V.v, ahora);
    o.sql.exec('DELETE FROM lanzar_frena WHERE v = ? AND red = ?', V.v, r);                      // lanzarlo a mano gana a haberlo frenado
  }
  return { ok: true };
}

const pedidoDe = (o, id) => (ID.test(String(id || '')) ? q(o, 'SELECT * FROM lanzar WHERE id = ?', id)[0] : null);
const redesDe = (o, id) => q(o, 'SELECT * FROM lanzar_red WHERE id = ?', id);
const cerrar = (o, id, ahora) => { if (!redesDe(o, id).some((r) => r.estado === 'espera' || r.estado === 'tomada')) o.sql.exec('UPDATE lanzar SET fin = ? WHERE id = ? AND fin = 0', ahora, id); };

function mover(o, d, ahora) {
  const p = pedidoDe(o, d.id), rs = p ? redesDe(o, p.id) : [];
  if (!rs.some((r) => r.estado === 'espera') || rs.some((r) => r.estado === 'tomada')) return mal('Ese ya salió o está saliendo: no se puede mover.');
  const h = horaDe(d, ahora);
  if (h.error) return h;
  const C = catalogo(o);
  if (diaDe(h.cuando) !== diaDe(p.cuando)) for (const r of rs.filter((x) => x.estado === 'espera')) {
    if (delDia(o, C, r.red, diaDe(h.cuando)) >= (((C.redes || {})[r.red] || {}).por_dia || 10)) return mal(NOMBRE[r.red] + ' ya llegó a su tope de videos ese día.');
  }
  o.sql.exec('UPDATE lanzar SET cuando = ?, disparado = 0, veces = 0, visto = 0 WHERE id = ?', h.cuando, p.id);
  return { ok: true };
}

function cancelar(o, d, ahora) {
  const p = pedidoDe(o, d.id);
  if (!p) return mal('Ese ya no está.', 404);
  const n = redesDe(o, p.id).filter((r) => r.estado === 'espera').length;
  if (!n) return mal('Ese ya salió o está saliendo: no se puede cancelar.');
  o.sql.exec("UPDATE lanzar_red SET estado = 'cancelado', t = ? WHERE id = ? AND estado = 'espera'", ahora, p.id);
  cerrar(o, p.id, ahora);
  return { ok: true };
}

/** Otra vez las que fallaron (o la que alguien miró y no había salido). Las que salieron no se tocan. */
function reintentar(o, p, redes, ahora) {
  const C = catalogo(o), D = JSON.parse(p.datos), V = videoDe(o, p.v) || { v: p.v, dura: D.dura, ya: {}, no: {} };
  for (const r of redes) { const e = traba(o, C, V, r, diaDe(ahora), p.id); if (e) return mal(e); }
  for (const r of redes) o.sql.exec("UPDATE lanzar_red SET estado = 'espera', corrida = '', pid = '', link = '', error = '', t = ? WHERE id = ? AND red = ?", ahora, p.id, r);
  // `ahora = 0`: un reintento no cuenta para medir cuánto tarda
  o.sql.exec('UPDATE lanzar SET cuando = ?, ahora = 0, disparado = 0, veces = 0, visto = 0, fin = 0 WHERE id = ?', ahora, p.id);
  return { ok: true };
}

// ── 📱 el video de alguien, en partes ──
async function subirInicio(o, d, ahora) {
  const tam = Number(d.tam), dura = Number(d.dura);
  if (!(tam > 10000 && Number.isInteger(tam))) return mal('Ese archivo está vacío.', 400);
  if (tam > SUBE_MAX) return mal('El video pesa ' + Math.round(tam / 1e6) + ' MB y entran hasta ' + SUBE_MAX / 1e6 + '.', 413);
  if (!(dura > 1)) return mal('No pude leer cuánto dura ese video. Prueba con un mp4.', 400);
  if (dura > DURA_MAX + 0.5) return mal('El video dura más de 3 minutos: ninguna red lo toma como corto.', 400);
  if (q(o, "SELECT 1 FROM lanzar_sub WHERE t > ? AND estado != 'borrada'", ahora - DIA).length >= 20) return mal('Hoy ya se subieron 20 videos. Prueba mañana.', 429);
  // 🔑 la dirección no se puede adivinar: el bucket es público
  const id = crypto.randomUUID(), clave = 'subidas/' + id + '.mp4';
  const m = await o.env.CARTAS.createMultipartUpload(clave, { httpMetadata: { contentType: 'video/mp4' } });
  o.sql.exec('INSERT INTO lanzar_sub (id, clave, up, tam, dura, quien, t) VALUES (?, ?, ?, ?, ?, ?, ?)', id, clave, m.uploadId, tam, dura, String(d.por), ahora);
  return { ok: true, id, parte: PARTE, partes: Math.ceil(tam / PARTE) };
}
/** Una parte: `buf` son sus bytes. Volver a mandar la misma la pisa. */
export async function parte(o, d, buf) {
  const s = ID.test(String(d.id)) ? q(o, "SELECT * FROM lanzar_sub WHERE id = ? AND estado = 'subiendo'", d.id)[0] : null, n = Number(d.n);
  if (!s || s.quien !== String(d.por)) return mal('Esa subida ya no está. Empieza otra vez.', 404);
  const total = Math.ceil(s.tam / PARTE);
  if (!(Number.isInteger(n) && n >= 1 && n <= total) || buf.byteLength !== (n < total ? PARTE : s.tam - PARTE * (total - 1))) return mal('Esa parte llegó cortada.', 400);
  if (n === 1 && String.fromCharCode(...new Uint8Array(buf, 4, 4)) !== 'ftyp') return mal('Ese archivo no es un video mp4 o mov.', 400);
  const u = await o.env.CARTAS.resumeMultipartUpload(s.clave, s.up).uploadPart(n, buf);
  // ⚠️ leer otra vez: mientras R2 guardaba, pudo entrar otra parte
  const P = JSON.parse(q(o, 'SELECT partes FROM lanzar_sub WHERE id = ?', s.id)[0].partes);
  P[n] = u.etag;
  o.sql.exec('UPDATE lanzar_sub SET partes = ? WHERE id = ?', JSON.stringify(P), s.id);
  return { ok: true, van: Object.keys(P).length };
}
async function subirFin(o, d) {
  const s = ID.test(String(d.subida || '')) ? q(o, 'SELECT * FROM lanzar_sub WHERE id = ?', d.subida)[0] : null;
  if (!s || s.quien !== String(d.por) || s.estado === 'borrada') return mal('Esa subida ya no está. Empieza otra vez.', 404);
  if (s.estado === 'lista') return { ok: true, v: 'propio/' + s.id };
  const P = JSON.parse(s.partes), total = Math.ceil(s.tam / PARTE);
  if (Object.keys(P).length !== total) return mal('Faltan partes del video: sigue subiendo.', 400);
  await o.env.CARTAS.resumeMultipartUpload(s.clave, s.up).complete(Object.entries(P).map(([n, etag]) => ({ partNumber: Number(n), etag })).sort((a, b) => a.partNumber - b.partNumber));
  o.sql.exec("UPDATE lanzar_sub SET estado = 'lista' WHERE id = ?", s.id);
  return { ok: true, v: 'propio/' + s.id };
}
/** Una vez por día: lo que se subió y no se usó. El de un pedido se queda una semana, por si hay que reintentar. */
async function limpiar(o, ahora) {
  const dia = diaDe(ahora);
  if (o.leer('lanzar_limpio') === dia) return;
  o.guardar('lanzar_limpio', dia);
  for (const s of q(o, "SELECT * FROM lanzar_sub WHERE estado != 'borrada' AND t < ? LIMIT 20", ahora - 2 * DIA)) {
    const p = q(o, 'SELECT MAX(p.cuando) AS c FROM lanzar p WHERE p.v = ?', 'propio/' + s.id)[0];
    if (p && p.c && p.c > ahora - 7 * DIA) continue;
    try { await (s.estado === 'lista' ? o.env.CARTAS.delete(s.clave) : o.env.CARTAS.resumeMultipartUpload(s.clave, s.up).abort()); } catch (e) { continue; }
    o.sql.exec("UPDATE lanzar_sub SET estado = 'borrada' WHERE id = ?", s.id);
  }
  o.sql.exec('DELETE FROM lanzar_robot WHERE t < ?', ahora - DIA);
}

// ── lo que se ve ──
/** Cuántos minutos tarda «ahora», medido en los últimos que salieron; sin ninguno, lo medido el 26/12/2026 en GitHub. */
function tarda(o, propio) {
  const xs = q(o, "SELECT fin - creado AS d FROM lanzar WHERE ahora = 1 AND veces = 1 AND fin > 0 AND (tipo = 'propio') = ? AND EXISTS (SELECT 1 FROM lanzar_red r WHERE r.id = lanzar.id AND r.estado = 'salio') "
    + 'ORDER BY creado DESC LIMIT 5', propio ? 1 : 0).map((x) => x.d).sort((a, b) => a - b);
  return xs.length ? Math.max(1, Math.round(xs[xs.length >> 1] / MIN)) : propio ? 6 : 4;
}

export function panel(o, quien, dueno, ahora = Date.now()) {
  const n = nivelDe(o, quien, dueno), C = catalogo(o), manos = {}, frenas = {};
  for (const r of q(o, `SELECT v, red, estado, id FROM lanzar_red WHERE estado IN ${VIVOS} AND t > ?`, ahora - 200 * DIA)) (manos[r.v] = manos[r.v] || {})[r.red] = r.estado;
  const fr = q(o, 'SELECT * FROM lanzar_frena ORDER BY t DESC LIMIT 60');
  for (const f of fr) (frenas[f.v] = frenas[f.v] || []).push(f.red);
  const pedidos = q(o, "SELECT * FROM lanzar p WHERE creado > ? OR EXISTS (SELECT 1 FROM lanzar_red r WHERE r.id = p.id AND r.estado IN ('espera','tomada')) ORDER BY creado DESC LIMIT 40", ahora - DIAS_MAX * DIA).map((p) => {
    const D = JSON.parse(p.datos);
    return { id: p.id, v: p.v, tipo: p.tipo, t: D.t, quien: D.quien, portada: D.portada, cuando: p.cuando, ahora: !!p.ahora, por: o.nombrePor(p.quien), creado: p.creado,
      redes: redesDe(o, p.id).sort((a, b) => REDES.indexOf(a.red) - REDES.indexOf(b.red)).map((r) => ({ red: r.red, estado: r.estado, link: r.link, error: r.error, t: r.t })) };
  });
  const suelto = (v, red) => !((manos[v] || {})[red] || (frenas[v] || []).includes(red));
  return { ok: true, nivel: n, admins: o.leer('lanzar_admins') !== false, t: C.t, redes: C.redes, ahora,
    videos: (C.videos || []).map((x) => Object.assign({}, x, { manos: manos[x.v] || {}, frenas: frenas[x.v] || [] })),
    plan: (C.plan || []).filter((x) => suelto(x.v, x.red)).map((x) => ({ v: x.v, red: x.red, cuando: momento(x.dia, String(Math.floor(x.min / 60)).padStart(2, '0') + ':' + String(x.min % 60).padStart(2, '0')) }))
      .filter((x) => x.cuando > ahora - MIN),
    frenados: fr.map((f) => ({ v: f.v, red: f.red, t: f.titulo, por: o.nombrePor(f.quien) })),
    pedidos, tarda: tarda(o, false), tarda_propio: tarda(o, true), github: (o.leer('lanzar_gh') || {}).t > ahora - 10 * MIN,
    sube: { mb: SUBE_MAX / 1e6, s: DURA_MAX } };
}

/** Lo que pide la página. `d.por`: quién, ya comprobado por el Worker con Discord o su sesión. */
export async function accion(o, d, dueno, ahora = Date.now()) {
  const n = nivelDe(o, d.por, dueno);
  if (!n) return mal('no', 403);
  const op = String(d.op || 'ver');
  let r = { ok: true };
  if (op === 'admins') {
    if (n !== 'owner') return mal('no', 403);
    o.guardar('lanzar_admins', d.si === true);
  } else if (op === 'crear') r = crear(o, d, ahora);
  else if (op === 'mover') r = mover(o, d, ahora);
  else if (op === 'cancelar') r = cancelar(o, d, ahora);
  else if (op === 'reintentar' || op === 'aclarar') {
    const p = pedidoDe(o, d.id), rs = p ? redesDe(o, p.id) : [];
    if (op === 'reintentar') {
      const f = rs.filter((x) => x.estado === 'fallo').map((x) => x.red);
      r = f.length ? reintentar(o, p, f, ahora) : mal('No hay nada para reintentar.');
    } else {
      const x = rs.find((y) => y.red === d.red && y.estado === 'mirar');
      if (!x) r = mal('Eso ya se resolvió.');
      else if (d.salio === true) { o.sql.exec("UPDATE lanzar_red SET estado = 'salio', error = '', t = ? WHERE id = ? AND red = ?", ahora, p.id, x.red); } else r = reintentar(o, p, [x.red], ahora);
    }
  } else if (op === 'frenar' || op === 'soltar') {
    const redes = REDES.filter((x) => Array.isArray(d.redes) && d.redes.includes(x));
    if (!CLAVE.test(String(d.v || '')) || !redes.length) return mal('faltan datos', 400);
    const V = videoDe(o, d.v);
    for (const x of redes) {
      if (op === 'soltar') o.sql.exec('DELETE FROM lanzar_frena WHERE v = ? AND red = ?', d.v, x);
      else if (q(o, 'SELECT 1 FROM lanzar_robot WHERE v = ? AND red = ? AND t > ?', d.v, x, ahora - ROBOT_DURA)[0]) return mal('Ese ya está saliendo en ' + NOMBRE[x] + '.');
      else o.sql.exec('INSERT OR REPLACE INTO lanzar_frena (v, red, titulo, quien, t) VALUES (?, ?, ?, ?, ?)', d.v, x, String((V || {}).t || '').slice(0, 120), String(d.por), ahora);
    }
  } else if (op === 'actualizar') {
    if (ahora - (o.leer('lanzar_pidio') || 0) > 3 * MIN && o.env.GH_TOKEN) {
      o.guardar('lanzar_pidio', ahora);
      try { await o.gh('/actions/workflows/lanzar.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { que: 'catalogo' } }) }); } catch (e) { /* la trae la vuelta de shorts.yml */ }
    }
  } else if (op === 'subir_inicio') return subirInicio(o, d, ahora);
  else if (op === 'subir_fin') return subirFin(o, d);
  else if (op !== 'ver') return mal('faltan datos', 400);
  if (r.error) return r;
  if (['crear', 'mover', 'reintentar', 'aclarar'].includes(op) && !r.repetido) await disparar(o, ahora);
  return panel(o, d.por, dueno, Date.now());
}

/** Lo del motor, con la clave del ciclo. */
export function ciclo(o, d, ahora = Date.now()) {
  const op = String(d.op || ''), c = String(d.corrida || '').slice(0, 40), red = REDES.includes(d.red) ? d.red : '';
  if (op === 'leer') {
    const ps = q(o, "SELECT DISTINCT p.* FROM lanzar p JOIN lanzar_red r ON r.id = p.id WHERE r.estado = 'espera' AND p.cuando <= ? ORDER BY p.cuando LIMIT 10", ahora + ANTES + MIN);
    for (const p of ps) o.sql.exec('UPDATE lanzar SET visto = ?, corrida = ? WHERE id = ?', ahora, c, p.id);
    return { ok: true, pedidos: ps.map((p) => {
      const D = JSON.parse(p.datos), redes = redesDe(o, p.id).filter((r) => r.estado === 'espera').map((r) => r.red);
      return { id: p.id, v: p.v, tipo: p.tipo, cuando: p.cuando, redes, textos: D.textos, cual: D.cual, propio: D.propio };
    }) };
  }
  if (op === 'late') { o.sql.exec('UPDATE lanzar SET visto = ? WHERE corrida = ? AND fin = 0', ahora, c); return { ok: true }; }
  if (op === 'tomar') {
    const p = pedidoDe(o, d.id), r = p && red ? redesDe(o, p.id).find((x) => x.red === red) : null;
    if (!r) return { ok: false, por: 'no está' };
    if (r.estado === 'tomada' && r.corrida === c) return { ok: true };
    if (r.estado !== 'espera') return { ok: false, por: r.estado };
    if (p.cuando > ahora + 90000) return { ok: false, por: 'movido' };
    if (q(o, 'SELECT 1 FROM lanzar_robot WHERE v = ? AND red = ? AND t > ?', p.v, red, ahora - ROBOT_DURA)[0]) {
      o.sql.exec("UPDATE lanzar_red SET estado = 'fallo', error = 'Justo lo estaba sacando el robot en esta red.', t = ? WHERE id = ? AND red = ?", ahora, p.id, red);
      cerrar(o, p.id, ahora);
      return { ok: false, por: 'robot' };
    }
    o.sql.exec("UPDATE lanzar_red SET estado = 'tomada', corrida = ?, t = ? WHERE id = ? AND red = ?", c, ahora, p.id, red);
    return { ok: true };
  }
  if (op === 'listo') {
    const p = pedidoDe(o, d.id), r = p && red ? redesDe(o, p.id).find((x) => x.red === red) : null, e = String(d.estado || '');
    if (!r || !['salio', 'fallo', 'mirar'].includes(e)) return { ok: false };
    // `salio` gana siempre; lo demás, sólo de la corrida que la tomó o de una que todavía no la tomó
    if (e !== 'salio' && !(r.estado === 'espera' || (['tomada', 'salio'].includes(r.estado) && r.corrida === c))) return { ok: false };
    const link = /^https:\/\/[^\s"'<>]{4,300}$/.test(String(d.link || '')) ? d.link : r.link;
    o.sql.exec('UPDATE lanzar_red SET estado = ?, corrida = ?, pid = ?, link = ?, error = ?, t = ? WHERE id = ? AND red = ?', e, c, String(d.pid || r.pid).slice(0, 80), e === 'salio' ? link : '',
      e === 'salio' ? '' : String(d.error || '').slice(0, 200), ahora, p.id, red);
    cerrar(o, p.id, ahora);
    return { ok: true };
  }
  if (op === 'robot') {
    if (!red || !CLAVE.test(String(d.v || ''))) return { ok: false };
    if (vivo(o, d.v, red) || q(o, 'SELECT 1 FROM lanzar_frena WHERE v = ? AND red = ?', d.v, red)[0]) return { ok: false };
    o.sql.exec('INSERT OR REPLACE INTO lanzar_robot (v, red, t) VALUES (?, ?, ?)', d.v, red, ahora);
    return { ok: true };
  }
  if (op === 'apartados') {
    const redes = {}, ratos = {};
    for (const x of q(o, `SELECT v, red FROM lanzar_red WHERE estado IN ${VIVOS} AND t > ? UNION SELECT v, red FROM lanzar_frena`, ahora - 200 * DIA)) (redes[x.red] = redes[x.red] || []).push(x.v);
    for (const x of q(o, `SELECT r.red, p.cuando FROM lanzar_red r JOIN lanzar p ON p.id = r.id WHERE r.estado IN ${VIVOS} AND p.cuando BETWEEN ? AND ?`, ahora - 3 * LIBRE, ahora + 3 * LIBRE)) {
      (ratos[x.red] = ratos[x.red] || []).push([x.cuando - PREVIO, x.cuando + LIBRE]);
    }
    return { ok: true, redes, ratos };
  }
  if (op === 'catalogo') {
    const C = d.c || {};
    if (!Array.isArray(C.videos) || !Array.isArray(C.plan) || !C.redes || C.videos.length > 200 || C.plan.length > 400) return { ok: false };
    o.guardar('lanzar_cat', { t: ahora, dia: String(C.dia || ''), redes: C.redes, plan: C.plan, videos: C.videos.filter((x) => x && CLAVE.test(String(x.v))) });
    return { ok: true };
  }
  return { ok: false };
}

/** Cada minuto, también de madrugada: dispara lo que toca y cierra lo que se quedó a mitad. Sin nada pendiente, una lectura. */
export async function vuelta(o, ahora = Date.now()) {
  let falta = false;
  for (const p of q(o, 'SELECT * FROM lanzar WHERE fin = 0')) {
    const rs = redesDe(o, p.id);
    for (const r of rs.filter((x) => x.estado === 'tomada' && ahora - Math.max(x.t, p.visto) > QUIETO)) {
      o.sql.exec("UPDATE lanzar_red SET estado = 'mirar', t = ? WHERE id = ? AND red = ?", ahora, p.id, r.red);
    }
    if (rs.some((r) => r.estado === 'espera') && p.cuando <= ahora + ANTES) {
      if (!p.disparado) {
        if (ahora - p.cuando < 60 * MIN) falta = true;
        else o.sql.exec("UPDATE lanzar_red SET estado = 'fallo', error = 'GitHub no contestó durante una hora. No se publicó.', t = ? WHERE id = ? AND estado = 'espera'", ahora, p.id);
      } else if (ahora - Math.max(p.disparado, p.visto, p.cuando) > QUIETO) {
        if (p.veces < 3) falta = true;
        else o.sql.exec("UPDATE lanzar_red SET estado = 'fallo', error = 'No arrancó después de tres intentos. No se publicó.', t = ? WHERE id = ? AND estado = 'espera'", ahora, p.id);
      }
    }
    cerrar(o, p.id, ahora);
  }
  if (falta) await disparar(o, ahora);
  await limpiar(o, ahora);
}
