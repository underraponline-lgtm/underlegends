// 📸 LAS FOTOS DE LOS RAPEROS PARA LOS VIDEOS (19/12/2026). Dlx: «quiero que agregues una opción en el dashboard para mí que me
// deje agregar caras o imágenes, fotos de los freestylers, y yo asignar de quiénes son esas personas».
//
// PARA QUÉ: es la cara que usan los videos, los shorts, los carruseles y las historias (en el motor, `cara.py` es el único lugar
// que la elige: primero ésta, después la foto de la Liga y al final su avatar de Discord). Sirve a quien hoy sale con silueta, o
// con un dibujo en vez de su cara. ⚠️ NO cambia la tarjeta de nadie: esa foto la elige cada uno. Hay una opción aparte, apagada.
//
// LAS REGLAS, TODAS EN EL SERVIDOR:
//   · 🔒 sólo el dueño, por su cuenta (`ruta()` mira la sesión; no es un permiso de la tabla de roles)
//   · 🙈 quien ocultó su foto, pidió borrar sus datos o quitó la que le pusieron no puede tener una. Al ocultarla, ésta se borra
//   · 🗑️ /borrar-mis-datos la borra (`olvidar()`); al pasar de cuenta, lo sigue (`mudar()`)
//   · 🛡️ el filtro de imágenes de la página (`filtrarImagen()`): un «sí» no entra nunca; un «quizás» lo mira Dlx y lo confirma él
//   · 🪣 vive en R2 con nombre firmado (`motor/fotos/<hmac>.jpg`), nunca en el repo, y queda anotado quién la subió y cuándo
//
// 🪪 DE QUIÉN ES (`p`): su Discord ID, o `n:<nombre plegado>` si es de la Lista y no tiene cuenta, que es justo quien más la
// necesita. `plegar()` y `claveR2()` dan lo mismo que `quienes.plegar()` y `mensual.firma()` del motor (los mismos casos en la
// prueba de acá y en el self-check de cara.py).

export const CARPETA = 'motor/fotos/';
export const TOPE = 700 * 1024;
export const POR_DIA = 80;
export const MIRAR_POR_VEZ = 6, MIRAR_POR_DIA = 60;
const ID = /^[0-9]{5,25}$/;
const MIN = 60000;
const uno = (o, q, ...p) => o.sql.exec(q, ...p).toArray()[0] || null;
const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/** «Sin límites 🇵🇪» → «sinlimites». La misma cuenta que `quienes.plegar()` del motor. Pura. */
export const plegar = (s) => String(s || '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^a-z0-9ñ]/g, '');
/** hmac-sha256 en hex, 40 letras: `mensual.firma()` del motor */
export async function firma(secreto, que) {
  const e = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', e.encode(String(secreto)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(String(que))));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 40);
}
export const claveR2 = async (secreto, p) => CARPETA + (await firma(secreto, 'foto-video:' + p)) + '.jpg';

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS foto_video (p TEXT PRIMARY KEY, quien TEXT NOT NULL DEFAULT '', n TEXT NOT NULL, k TEXT NOT NULL DEFAULT '', "
    + "r2 TEXT NOT NULL, por TEXT NOT NULL, t INTEGER NOT NULL, filtro TEXT NOT NULL DEFAULT '', cartas TEXT NOT NULL DEFAULT '')");
  // quién hizo qué y cuándo (sin la foto). `que`: subio · cambio · quito · tarjeta · sin_tarjeta · la_quito_el · la_oculto
  sql.exec('CREATE TABLE IF NOT EXISTS foto_video_log (p TEXT NOT NULL, que TEXT NOT NULL, por TEXT NOT NULL, t INTEGER NOT NULL)');
  // quien quitó la que le pusieron: no se le puede poner otra hasta que lo vuelva a permitir
  sql.exec('CREATE TABLE IF NOT EXISTS foto_video_no (quien TEXT PRIMARY KEY, t INTEGER NOT NULL)');
  // lo que R2 no pudo borrar, para intentarlo de nuevo
  sql.exec('CREATE TABLE IF NOT EXISTS foto_video_resto (r2 TEXT PRIMARY KEY)');
  // qué se ve en la foto de la Liga de cada perfil: foto · dibujo · otra (`huella`: el etag, así una nueva se vuelve a mirar)
  sql.exec('CREATE TABLE IF NOT EXISTS foto_video_tipo (k TEXT PRIMARY KEY, huella TEXT NOT NULL, tipo TEXT NOT NULL, t INTEGER NOT NULL)');
}
const anotar = (o, p, que, por, t) => {
  o.sql.exec('INSERT INTO foto_video_log (p, que, por, t) VALUES (?, ?, ?, ?)', p, que, por, t);
  o.sql.exec('DELETE FROM foto_video_log WHERE t < ?', t - 400 * 864e5);
};
async function borrarR2(o, k) {
  try { await o.env.CARTAS.delete(k); o.sql.exec('DELETE FROM foto_video_resto WHERE r2 = ?', k); } catch (e) {
    o.sql.exec('INSERT OR IGNORE INTO foto_video_resto (r2) VALUES (?)', k);
  }
}
async function barrer(o) { for (const x of o.sql.exec('SELECT r2 FROM foto_video_resto LIMIT 20').toArray()) await borrarR2(o, x.r2); }

// ── quién es quién ───────────────────────────────────────────────────────────────────────────────────────────────────────
const directorio = (o) => ((o.leer('roles_dir') || {}).dir || []);
const laLista = (o) => ((o.leer('decidir_lista') || {}).lista || []);
/** `{p, quien, n, k}` de lo que eligió Dlx, o null: alguien de la Lista, con o sin cuenta. El nombre y el perfil salen de acá. */
export function persona(o, p) {
  const s = String(p || '');
  if (ID.test(s)) {
    const x = directorio(o).find((y) => y.id === s);
    return x ? { p: s, quien: s, n: x.n, k: x.k } : null;
  }
  const f = s.startsWith('n:') ? s.slice(2) : '';
  if (!f || f !== plegar(f)) return null;
  const y = directorio(o).find((z) => plegar(z.n) === f);      // ya tiene cuenta: va con su ID
  if (y) return { p: y.id, quien: y.id, n: y.n, k: y.k };
  const l = laLista(o).find((z) => plegar(z[0]) === f);
  return l ? { p: 'n:' + f, quien: '', n: l[0], k: '' } : null;
}
/** Por qué esa persona no puede tener una (`oculta`, `la_quito`, `baja`, `no_se`), o `''`. */
export async function traba(o, x) {
  if (!x.quien) return '';
  if (uno(o, 'SELECT 1 AS x FROM foto_oculta WHERE quien = ?', x.quien)) return 'oculta';
  if (uno(o, 'SELECT 1 AS x FROM foto_video_no WHERE quien = ?', x.quien)) return 'la_quito';
  try { if (uno(o, 'SELECT 1 AS x FROM bajas WHERE quien = ?', x.quien)) return 'baja'; } catch (e) { /* sin la tabla */ }
  // si KV no contesta no se sabe si pidió salir: no se sube
  try { return (await o.env.KV.get('olvido:' + x.quien)) ? 'baja' : ''; } catch (e) { return 'no_se'; }
}

// ── quién la necesita más ────────────────────────────────────────────────────────────────────────────────────────────────
/** Cuántas batallas grabadas tiene cada uno (de ahí salen los videos): `[[persona, n]]`, el que más primero. */
export function seguido(o) {
  const porId = new Map(), porNombre = new Map();
  for (const x of directorio(o)) { porId.set(x.id, x); porNombre.set(plegar(x.n), x); }
  const lista = new Map(laLista(o).map((x) => [plegar(x[0]), x[0]]));
  const n = new Map();
  let bs = [];
  try { bs = o.sql.exec('SELECT ids, nombres FROM grab_b WHERE retirada = 0').toArray(); } catch (e) { bs = []; }
  for (const b of bs) {
    const ids = String(b.ids || '').split(',').filter((x) => ID.test(x));
    let ns = [];
    try { ns = JSON.parse(b.nombres || '[]') || []; } catch (e) { ns = []; }
    const ps = new Set(ids.filter((x) => porId.has(x)));
    for (const nom of ns) {
      const f = plegar(nom), y = porNombre.get(f);
      if (y) ps.add(y.id);
      // un nombre sin cuenta cuenta sólo si los IDs no cubren a todos: si no, es el AKA de alguien que ya está
      else if (lista.has(f) && ids.length < ns.length) ps.add('n:' + f);
    }
    for (const p of ps) n.set(p, (n.get(p) || 0) + 1);
  }
  return [...n].sort((a, b) => b[1] - a[1]).map(([p, c]) => {
    const y = porId.get(p);
    return [y ? { p, quien: p, n: y.n, k: y.k } : { p, quien: '', n: lista.get(p.slice(2)), k: '' }, c];
  });
}
/** Los que salen seguido y no tienen una cara de verdad: `[{p, n, k, veces, tipo}]`, `tipo`: silueta · dibujo · otra · '' (sin mirar). */
export async function faltan(o, H, ahora = Date.now()) {
  if (o._fvFaltan && ahora - o._fvFaltan.t < 5 * MIN) return o._fvFaltan.xs;
  const no = new Set([...o.sql.exec('SELECT quien AS p FROM foto_oculta').toArray(), ...o.sql.exec('SELECT quien AS p FROM foto_video_no').toArray(),
    ...o.sql.exec('SELECT p FROM foto_video').toArray()].map((x) => x.p));
  const xs = seguido(o).filter(([x]) => !no.has(x.p)).slice(0, 60);
  const out = (await Promise.all(xs.map(async ([x, veces]) => {
    const base = { p: x.p, n: x.n, k: x.k, veces, tipo: 'silueta' };
    if (!x.k) return base;
    let h = null;
    try { h = await o.env.CARTAS.head(H.claveFoto(o.env, x.k)); } catch (e) { return null; }      // no se sabe: no se inventa
    if (!h) return base;
    const t = uno(o, 'SELECT tipo FROM foto_video_tipo WHERE k = ? AND huella = ?', x.k, String(h.etag || h.size || ''));
    return Object.assign(base, { tipo: t ? t.tipo : '' });
  }))).filter((x) => x && x.tipo !== 'foto');
  o._fvFaltan = { t: ahora, xs: out };
  return out;
}
export const TIPO_PEDIDO = 'Look at this profile picture. Answer with ONE word only. PHOTO: a real photograph where a real person\'s face can be seen. '
  + 'DRAWING: a drawing, anime, cartoon, 3D render or video game character. OTHER: anything else (a logo, text, an object, a landscape, a real '
  + 'person whose face cannot be seen).';
export const leerTipo = (t) => ({ PHOTO: 'foto', DRAWING: 'dibujo', OTHER: 'otra' }[((/\b(PHOTO|DRAWING|OTHER)\b/i.exec(String(t || '')) || [])[1] || '').toUpperCase()] || '');
const enB64 = (b) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
};
/** 👁️ Mira hasta `MIRAR_POR_VEZ` fotos de la Liga que no se miraron: ¿es su cara o un dibujo? Cada foto se pregunta una vez. */
export async function mirar(o, H, por, ahora = Date.now()) {
  if (!o.env.AI) return 0;
  let n = 0;
  for (const x of (await faltan(o, H, ahora)).filter((y) => !y.tipo).slice(0, MIRAR_POR_VEZ)) {
    if (!o.cuentaCambio(por, 'foto_video_ia', MIRAR_POR_DIA)) break;
    try {
      const obj = await o.env.CARTAS.get(H.claveFoto(o.env, x.k));
      if (!obj) continue;
      const b = new Uint8Array(await obj.arrayBuffer());
      const sal = await o.env.AI.run(H.modelo, { max_tokens: 8, temperature: 0, messages: [{ role: 'user', content: [{ type: 'text', text: TIPO_PEDIDO },
        { type: 'image_url', image_url: { url: 'data:' + (H.tipoImagen(b) || 'image/webp') + ';base64,' + enB64(b) } }] }] });
      const tipo = leerTipo(sal && (sal.response != null ? sal.response : (sal.result || {}).response));
      if (!tipo) continue;
      o.sql.exec('INSERT OR REPLACE INTO foto_video_tipo (k, huella, tipo, t) VALUES (?, ?, ?, ?)', x.k, String(obj.etag || obj.size || ''), tipo, ahora);
      n += 1;
    } catch (e) { /* la próxima vez */ }
  }
  if (n) o._fvFaltan = null;
  return n;
}

// ── lo que hace Dlx ──────────────────────────────────────────────────────────────────────────────────────────────────────
export async function estado(o, H, ahora = Date.now()) {
  const xs = await faltan(o, H, ahora);
  return { ok: true,
    fotos: o.sql.exec('SELECT * FROM foto_video ORDER BY t DESC').toArray().map((f) => ({ p: f.p, n: f.n, k: f.k, url: H.pub + '/' + f.r2 + '?v=' + f.t, t: f.t,
      por: o.nombrePor ? o.nombrePor(f.por) : '', tarjeta: !!f.cartas, filtro: f.filtro })),
    faltan: xs.filter((x) => x.tipo).slice(0, 24), sin_mirar: o.env.AI ? xs.filter((x) => !x.tipo).length : 0 };
}

/** ⬆️ `{p, img, confirmo}`: la foto (cuadrada, ya recortada en la página) de esa persona. */
export async function guardar(o, d, H, ahora = Date.now()) {
  const x = persona(o, d.p);
  if (!x) return { error: 'nadie' };
  if (!o.env.CARTAS || !o.env.DISCORD_TOKEN) return { error: 'sin R2' };
  const no = await traba(o, x);
  if (no) return { error: no };
  let b = null;
  try { b = Uint8Array.from(atob(String(d.img || '')), (c) => c.charCodeAt(0)); } catch (e) { b = null; }
  const tipo = b ? H.tipoImagen(b) : '';
  if (!tipo) return { error: 'no es una imagen' };
  if (b.length > TOPE) return { error: 'demasiado grande' };
  b = H.limpiarMetadatos(b);
  if (!b || H.tieneMetadatos(b)) return { error: 'metadatos' };
  if (!o.cuentaCambio(String(d.por), 'foto_video', POR_DIA)) return { error: 'tope' };
  let f = { v: 'revisar', si: [], quizas: [] };
  if (o.env.AI) { try { f = await H.filtrarImagen(o.env, d.img, tipo); } catch (e) { f = { v: 'revisar', si: [], quizas: [] }; } }
  const dice = (ks) => (ks || []).map((k) => H.filtroTexto[k] || k).join(', ');
  if (f.v === 'no') return { error: 'filtro', texto: dice(f.si) };
  // 🤔 el filtro no está seguro, o no contestó: lo decide Dlx, que es quien la está mirando
  if (f.v !== 'ok' && d.confirmo !== true) return { error: 'confirmar', texto: dice([...(f.si || []), ...(f.quizas || [])]) };
  const r2 = await claveR2(o.env.DISCORD_TOKEN, x.p);
  try { await o.env.CARTAS.put(r2, b, { httpMetadata: { contentType: tipo, cacheControl: 'no-store' } }); } catch (e) { return { error: 'no pude guardarla' }; }
  // mientras esperaba a la IA y a R2 pudo ocultar su foto o borrar sus datos: se mira de nuevo antes de anotarla
  const ya = await traba(o, x);
  if (ya) { await borrarR2(o, r2); return { error: ya }; }
  o.sql.exec('DELETE FROM foto_video_resto WHERE r2 = ?', r2);
  const antes = uno(o, 'SELECT * FROM foto_video WHERE p = ?', x.p);
  if (antes && antes.r2 !== r2) await borrarR2(o, antes.r2);     // el token cambió: la de antes tenía otro nombre
  o.sql.exec('INSERT OR REPLACE INTO foto_video (p, quien, n, k, r2, por, t, filtro, cartas) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    x.p, x.quien, x.n, x.k, r2, String(d.por), ahora, f.v === 'ok' ? 'ok' : 'confirmada', antes ? antes.cartas : '');
  anotar(o, x.p, antes ? 'cambio' : 'subio', String(d.por), ahora);
  // la que tenía por su nombre, de cuando no tenía cuenta
  if (x.quien) await quitar(o, 'n:' + plegar(x.n), String(d.por), 'quito', H, ahora);
  if (antes && antes.cartas) await tarjeta(o, { p: x.p, si: true, por: d.por }, H, ahora);
  o._fvFaltan = null;
  return { ok: true, p: x.p, n: x.n };
}

/** 🗑️ La saca de R2 y de la lista (y de su tarjeta, si estaba). */
export async function quitar(o, p, por, que, H, ahora = Date.now(), redibujar = true) {
  const f = uno(o, 'SELECT * FROM foto_video WHERE p = ?', String(p));
  if (!f) return { error: 'no hay' };
  if (f.cartas) await tarjeta(o, { p: f.p, si: false, por }, H, ahora, redibujar);
  await borrarR2(o, f.r2);
  o.sql.exec('DELETE FROM foto_video WHERE p = ?', f.p);
  anotar(o, f.p, que, por, ahora);
  o._fvFaltan = null;
  return { ok: true, n: f.n };
}

/** 🃏 APARTE Y APAGADA: que también vaya en su tarjeta. Sólo donde él no eligió la suya, y al apagarla se saca. */
export async function tarjeta(o, d, H, ahora = Date.now(), redibujar = true) {
  const f = uno(o, 'SELECT * FROM foto_video WHERE p = ?', String(d.p));
  if (!f) return { error: 'no hay' };
  if (!f.quien || !f.k) return { error: 'sin_tarjeta' };
  const suyas = new Set(o.sql.exec("SELECT carta FROM fotos_carta WHERE quien = ? AND estado = 'ok'", f.quien).toArray().map((x) => x.carta));
  const cartas = [];
  if (d.si) {
    let b = null;
    try { b = new Uint8Array(await (await o.env.CARTAS.get(f.r2)).arrayBuffer()); } catch (e) { return { error: 'no pude leerla' }; }
    for (const c of H.cartas.filter((y) => !suyas.has(y))) {
      await o.env.CARTAS.put(H.claveFoto(o.env, f.k, c), b, { httpMetadata: { contentType: H.tipoImagen(b) || 'image/jpeg', cacheControl: 'public, max-age=300' } });
      cartas.push(c);
    }
    if (!cartas.length) return { error: 'eligio_la_suya' };
  } else {
    for (const c of f.cartas.split(',').filter((y) => y && !suyas.has(y))) await borrarR2(o, H.claveFoto(o.env, f.k, c));
  }
  o.sql.exec('UPDATE foto_video SET cartas = ? WHERE p = ?', cartas.join(','), f.p);
  anotar(o, f.p, d.si ? 'tarjeta' : 'sin_tarjeta', String(d.por), ahora);
  if (redibujar && o.redibujarFoto) await o.redibujarFoto(f.quien);
  return { ok: true, n: f.n };
}

// ── lo que puede hacer cada uno con la suya ──────────────────────────────────────────────────────────────────────────────
/** Para «Privacidad» de Mi cuenta: null (no hay ninguna), `{t}` (hay una) o `{no: true}` (la quitó y no se le pone otra). */
export function mia(o, quien) {
  tablas(o.sql);
  if (uno(o, 'SELECT 1 AS x FROM foto_video_no WHERE quien = ?', quien)) return { no: true };
  const f = uno(o, 'SELECT t FROM foto_video WHERE p = ?', quien);
  return f ? { t: f.t } : null;
}
/** `si: false` quita la que le pusieron y no deja poner otra; `si: true` lo vuelve a permitir. */
export async function permitir(o, quien, si, H, ahora = Date.now()) {
  tablas(o.sql);
  if (si) { o.sql.exec('DELETE FROM foto_video_no WHERE quien = ?', quien); return; }
  o.sql.exec('INSERT OR IGNORE INTO foto_video_no (quien, t) VALUES (?, ?)', quien, ahora);
  await quitar(o, quien, quien, 'la_quito_el', H, ahora);
}
/** 🙈 ocultó su foto: ésta tampoco se usa más */
export async function alOcultar(o, quien, H, ahora = Date.now()) {
  tablas(o.sql);
  await quitar(o, quien, quien, 'la_oculto', H, ahora);
}
/** 🗑️ /borrar-mis-datos: la suya por su cuenta y la que tuviera por su nombre, con su rastro */
export async function olvidar(o, quien, clave, H) {
  tablas(o.sql);
  const dir = directorio(o).find((x) => x.id === quien);
  const ps = new Set([quien, ...[clave, dir && dir.n, dir && dir.k].map(plegar).filter(Boolean).map((x) => 'n:' + x)]);
  for (const p of ps) {
    await quitar(o, p, '', 'quito', H, Date.now(), false);
    o.sql.exec('DELETE FROM foto_video_log WHERE p = ?', p);
  }
  o.sql.exec('DELETE FROM foto_video_log WHERE por = ?', quien);
  o.sql.exec('DELETE FROM foto_video_no WHERE quien = ?', quien);
  if (clave) o.sql.exec('DELETE FROM foto_video_tipo WHERE k = ?', clave);
}
/** 🔁 pasó a otra cuenta: la foto va con él (en R2 cambia de nombre, porque su ID está en la firma) */
export async function mudar(o, viejo, nuevo, H) {
  tablas(o.sql);
  o.sql.exec('UPDATE OR IGNORE foto_video_no SET quien = ? WHERE quien = ?', nuevo, viejo);
  o.sql.exec('DELETE FROM foto_video_no WHERE quien = ?', viejo);
  const f = uno(o, 'SELECT * FROM foto_video WHERE p = ?', viejo);
  if (!f) return;
  const obj = uno(o, 'SELECT 1 AS x FROM foto_video WHERE p = ?', nuevo) ? null : await o.env.CARTAS.get(f.r2);
  if (!obj) { await quitar(o, viejo, nuevo, 'quito', H); return; }
  const b = new Uint8Array(await obj.arrayBuffer()), r2 = await claveR2(o.env.DISCORD_TOKEN, nuevo);
  await o.env.CARTAS.put(r2, b, { httpMetadata: { contentType: H.tipoImagen(b) || 'image/jpeg', cacheControl: 'no-store' } });
  o.sql.exec('UPDATE foto_video SET p = ?, quien = ?, r2 = ? WHERE p = ?', nuevo, nuevo, r2, viejo);
  o.sql.exec('UPDATE foto_video_log SET p = ? WHERE p = ?', nuevo, viejo);
  await borrarR2(o, f.r2);
}

/** Lo del objeto (`/fotos-video`). Sólo le pega el Worker, con `por` ya comprobado. */
export async function rutaObjeto(o, req, H) {
  const d = await req.json().catch(() => null);
  if (!d || !ID.test(String(d.por || ''))) return json({ error: 'faltan datos' }, 400);
  tablas(o.sql);
  await barrer(o);
  let r = null;
  if (d.op === 'guardar') r = await guardar(o, d, H);
  else if (d.op === 'quitar') r = await quitar(o, String(d.p || ''), String(d.por), 'quito', H);
  else if (d.op === 'tarjeta') r = await tarjeta(o, { p: d.p, si: d.si === true, por: d.por }, H);
  else if (d.op === 'mirar') r = { ok: true, miradas: await mirar(o, H, String(d.por)) };
  else if (d.op !== 'ver') return json({ error: 'faltan datos' }, 400);
  return json(r && !r.ok ? r : Object.assign(await estado(o, H), r || {}));
}

/** 🚪 `POST /fotos-video`: la sesión dice quién es, y sólo pasa el dueño. Ni con la clave del ciclo. */
export async function ruta(req, env, sesionDe, dueno) {
  if (req.method !== 'POST') return json({ error: 'método' }, 405);
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  const quien = await sesionDe(env, req);
  if (!quien) return json({ error: 'sin_sesion' }, 401);
  if (quien !== dueno) {
    console.warn('[seguridad] las fotos de los videos las pidió alguien que no es el dueño');
    return json({ error: 'no' }, 403);
  }
  const crudo = await req.text();
  if (crudo.length > 1000000) return json({ error: 'demasiado grande' }, 413);
  let d = null;
  try { d = JSON.parse(crudo || '{}'); } catch (e) { d = null; }
  if (!d || typeof d !== 'object') return json({ error: 'faltan datos' }, 400);
  return env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/fotos-video', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op: String(d.op || 'ver'), p: String(d.p || '').slice(0, 90), img: typeof d.img === 'string' ? d.img : '', confirmo: d.confirmo === true,
      si: d.si === true, por: quien }) });
}
