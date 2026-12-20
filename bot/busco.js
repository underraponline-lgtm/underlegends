// 🎯 «BUSCO BATALLA», EN DISCORD Y EN LA PÁGINA (29/11/2026). Dlx, a «el buscar-batalla de DRA está muerto desde el 01/07»:
// «sí, eso de buscar batalla tiene que estar relacionado a buscar batalla en la página también». Es UNA sola cola: se entra
// desde el panel de 【🎯】buscar-batalla en DRA o desde Eventos en la página, y el bot junta solo a los dos de nivel más
// parecido.
//
// LO DECIDIDO, Y POR QUÉ ASÍ:
//   · DOS MODOS: 🎙️ DE VOZ (lo nuevo de acá: el bot abre un hilo en buscar-batalla con los dos y les dice a qué cypher ir,
//     según el nivel: primeros pasos, intermedio o avanzado) y ✍️ ESCRITA (la misma cola de las impoescritas, bot/escritas.js:
//     elegir «escrita» acá es tocar «Busco escrita» allá).
//   · LA DE VOZ ES AMISTOSA: no suma puntos ni da premios, porque el bot no puede saber quién ganó. Para quien juzga, el
//     hilo trae la hoja oficial de puntuación de Under Legends (la página de Krish, `HOJA`: seis patrones por ronda y réplica).
//   · 🤝 «SELECCIONA AUTOMÁTICAMENTE A LOS INTERESADOS», como las impoescritas: si alguien espera solo `AVISO_MS`, el bot les
//     avisa por su campana y su hilo 📬 a los que buscaron batalla en los últimos 14 días (a lo sumo `AVISOS` por espera y
//     uno por persona por día).
//   · TOPES: `DIA_MAX` entradas por día por persona y la cola dura `COLA_MS`. Desde la página, sólo con «Entrar con Discord».
//   · ⏸️ APAGADO HASTA LOS 3.000 (Dlx, 28/11: «hasta que tengamos 3k miembros, que es cuando abriremos todo»): `on`. Apagado,
//     la página no dibuja nada y el panel no se publica.
//   · ⚠️ Nunca DM. Las menciones que suenan van AFUERA del recuadro. En el estado sólo hay ids y nombres de la cola.
import * as V from './vista.js';
import * as ESC from './escritas.js';

export const CANAL = '1516367700648136814';              // 【🎯】buscar-batalla
export const GUILD = '841017460341604382';
export const VOZ = { primeros: '1575818727922999296', intermedio: '1516309437403500654', avanzado: '1575818733174136842', general: '1502947500779372745' };
export const HOJA = 'https://krishbjaswani-svg.github.io/under-legend-votaciones/';
export const PAGINA = 'https://underlegends.pages.dev/freestyle-rap/eventos';
export const ESTADO = 'busco_dc';                         // `{on, panel, n}`
export const COLA_MS = 45 * 60 * 1000;
export const AVISO_MS = 10 * 60 * 1000;
export const AVISOS = 5;
export const DIA_MAX = 6;
const SNOW = /^\d{15,22}$/;
const DIA = 24 * 3600 * 1000;
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const fila = (o, q, ...p) => o.sql.exec(q, ...p).toArray()[0] || null;
const esc = (s) => String(s == null ? '' : s).replace(/<(@[!&]?|#)\d{15,22}>/g, '').replace(/@(everyone|here)/gi, '@​$1')
  .replace(/([\\*_~|`>#])/g, '\\$1').trim();
const pedirDc = (o, ruta, metodo = 'GET', cuerpo) => fetch('https://discord.com/api/v10' + ruta, { method: metodo,
  headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' },
  body: cuerpo ? JSON.stringify(cuerpo) : undefined });
const jsonDe = async (r) => (r && r.ok ? r.json().catch(() => ({})) : {});

export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS busco_cola (quien TEXT PRIMARY KEY, nombre TEXT, nivel INTEGER, t INTEGER NOT NULL, desde TEXT, avisos INTEGER NOT NULL DEFAULT 0)');
  sql.exec('CREATE TABLE IF NOT EXISTS busco (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT NOT NULL, na TEXT, nb TEXT, hilo TEXT, voz TEXT, t INTEGER NOT NULL)');
  sql.exec('CREATE TABLE IF NOT EXISTS busco_log (quien TEXT NOT NULL, t INTEGER NOT NULL, aviso INTEGER NOT NULL DEFAULT 0)');
  sql.exec('CREATE INDEX IF NOT EXISTS busco_log_q ON busco_log (quien, t)');
}
export const TABLAS_QUIEN = ['busco_cola', 'busco_log'];
export const estadoDe = (o) => Object.assign({ on: false, panel: '', n: -1 }, o.leer(ESTADO) || {});

/** El cypher de voz que les toca a dos: por el ELO promedio, con los cortes de los Tiers de DRA (menos de 1000, de 1000 a 1099, 1100 o más). Pura. */
export function vozDe(a, b) {
  const xs = [a, b].map(Number).filter((x) => x > 0);
  if (!xs.length) return VOZ.general;
  const m = xs.reduce((s, x) => s + x, 0) / xs.length;
  return m < 1000 ? VOZ.primeros : m < 1100 ? VOZ.intermedio : VOZ.avanzado;
}
const nCola = (o) => Number((fila(o, 'SELECT COUNT(*) AS n FROM busco_cola') || {}).n || 0);
const nEscrita = (o) => { try { return Number((fila(o, 'SELECT COUNT(*) AS n FROM escrita_cola') || {}).n || 0); } catch (e) { return 0; } };

// ═══ 🤝 LA COLA ═══════════════════════════════════════════════════════════════════════════════════════════════════════
/** `/busco-entrar`: `{quien, nombre, nivel, modo: 'voz' | 'escrita', desde: 'dc' | 'web'}` → `{estado, n?, hilo?}` */
export function entrar(o, d, ahora = Date.now()) {
  const quien = String(d.quien || '');
  if (!SNOW.test(quien)) return { error: 'faltan datos' };
  if (!estadoDe(o).on) return { estado: 'apagado' };
  if (d.modo === 'escrita') return Object.assign({ modo: 'escrita' }, ESC.cola(o, { quien, nombre: d.nombre, elo: d.nivel, accion: 'busco' }, ahora));
  if (fila(o, 'SELECT 1 AS x FROM busco_cola WHERE quien = ?', quien)) return { estado: 'en_cola', modo: 'voz', n: nCola(o) };
  const hoy = Number((fila(o, 'SELECT COUNT(*) AS n FROM busco_log WHERE quien = ? AND t > ?', quien, ahora - DIA) || {}).n || 0);
  if (hoy >= DIA_MAX) return { estado: 'tope', modo: 'voz' };
  o.sql.exec('INSERT INTO busco_cola (quien, nombre, nivel, t, desde) VALUES (?, ?, ?, ?, ?)', quien, String(d.nombre || '').slice(0, 60),
    Number(d.nivel) || null, ahora, d.desde === 'web' ? 'web' : 'dc');
  o.sql.exec('INSERT INTO busco_log (quien, t) VALUES (?, ?)', quien, ahora);
  return { estado: 'en_cola', modo: 'voz', n: nCola(o) };
}
/** `/busco-salir`: sale de las dos colas */
export function salir(o, d) {
  const quien = String(d.quien || '');
  if (!SNOW.test(quien)) return { error: 'faltan datos' };
  const ya = fila(o, 'SELECT 1 AS x FROM busco_cola WHERE quien = ?', quien);
  o.sql.exec('DELETE FROM busco_cola WHERE quien = ?', quien);
  let enEsc = false;
  try { enEsc = (ESC.cola(o, { quien, accion: 'salir' }) || {}).estado === 'fuera'; } catch (e) { enEsc = false; }
  return { estado: ya || enEsc ? 'fuera' : 'no_estaba' };
}
/** `/busco-ver`: lo que ve la página. `{on, voz, escrita, yo: 'voz' | 'escrita' | '', ult: {hilo, rival, t} | null}` */
export function ver(o, quien, ahora = Date.now()) {
  const st = estadoDe(o);
  if (!st.on) return { ok: true, on: false };
  const q = String(quien || '');
  let yo = '';
  if (SNOW.test(q)) {
    if (fila(o, 'SELECT 1 AS x FROM busco_cola WHERE quien = ?', q)) yo = 'voz';
    else { try { if (fila(o, 'SELECT 1 AS x FROM escrita_cola WHERE quien = ?', q)) yo = 'escrita'; } catch (e) { /* sin la tabla */ } }
  }
  const u = SNOW.test(q) ? fila(o, 'SELECT * FROM busco WHERE (a = ? OR b = ?) AND t > ? ORDER BY id DESC LIMIT 1', q, q, ahora - 2 * 3600 * 1000) : null;
  return { ok: true, on: true, voz: nCola(o), escrita: nEscrita(o), escritaOn: !!ESC.estadoDe(o).on, yo, entro: SNOW.test(q),
    ult: u ? { hilo: u.hilo ? 'https://discord.com/channels/' + GUILD + '/' + u.hilo : '', rival: u.a === q ? u.nb : u.na, t: u.t } : null };
}

// ═══ 🎙️ LA BATALLA DE VOZ ═══════════════════════════════════════════════════════════════════════════════════════════
/** 📋 La hoja de Krish con los dos nombres ya puestos (30/11/2026, Dlx: «dale» a las 10 líneas que lee su página: `?a=` y
 *  `&b=`). Mientras Krish no las pegue, su hoja ignora lo que viene después del `?` y abre como siempre. Pura. */
export const hojaDe = (a, b) => HOJA + '?a=' + encodeURIComponent(String(a || 'MC 1').slice(0, 24)) + '&b=' + encodeURIComponent(String(b || 'MC 2').slice(0, 24));
export function hiloMsg(x, y, voz) {
  return { flags: V.V2, allowed_mentions: { users: [x.quien, y.quien] }, components: [
    V.T('<@' + x.quien + '> vs <@' + y.quien + '>'),
    V.caja(V.COLOR.mag, [V.T('### 🎙️ ¡Batalla encontrada!\n**' + esc(x.nombre || 'Alguien') + '** vs **' + esc(y.nombre || 'Alguien') + '**, de nivel parecido. '
      + 'Vayan a <#' + voz + '> y batallen. Pónganse de acuerdo acá: beat, rondas y quién arranca.\n'
      + '-# Es amistosa: no suma en la Liga. Si alguien juzga, que use la hoja oficial de puntuación de Under Legends.')]),
    V.fila(V.enlace('Ir al cypher', 'https://discord.com/channels/' + GUILD + '/' + voz, '🎙️'), V.enlace('Hoja de puntuación', hojaDe(x.nombre, y.nombre), '📋'))] };
}
async function armar(o, par, ahora) {
  const [x, y] = par;
  o.sql.exec('DELETE FROM busco_cola WHERE quien IN (?, ?)', x.quien, y.quien);
  const voz = vozDe(x.nivel, y.nivel);
  const h = await jsonDe(await pedirDc(o, `/channels/${CANAL}/threads`, 'POST', { name: ('🎙️ ' + (x.nombre || 'A') + ' vs ' + (y.nombre || 'B')).slice(0, 90),
    type: 11, auto_archive_duration: 1440 }));
  o.sql.exec('INSERT INTO busco (a, b, na, nb, hilo, voz, t) VALUES (?, ?, ?, ?, ?, ?, ?)', x.quien, y.quien, x.nombre || '', y.nombre || '',
    h.id ? String(h.id) : '', voz, ahora);
  if (h.id) {
    for (const q of [x.quien, y.quien]) await pedirDc(o, `/channels/${h.id}/thread-members/${q}`, 'PUT');
    await pedirDc(o, `/channels/${h.id}/messages`, 'POST', hiloMsg(x, y, voz));
  }
  // 🔔 la campana y el hilo 📬 de cada uno: también llega a quien buscó desde la página y ya cerró la pestaña
  const url = h.id ? 'https://discord.com/channels/' + GUILD + '/' + h.id : 'https://discord.com/channels/' + GUILD + '/' + CANAL;
  if (o.aBandeja) {
    for (const [a, b] of [[x, y], [y, x]]) {
      o.aBandeja(a.quien, 'busco:' + ahora, 'busco', '🎙️ Te encontramos rival', 'Contra **' + String(b.nombre || 'alguien').slice(0, 60)
        + '**, de nivel parecido. El bot abrió el hilo en buscar-batalla: vayan al cypher y batallen.', url, '', ahora);
    }
  }
  return h.id || '';
}
/** La vuelta de cada minuto: vence la cola, junta pares y avisa a los interesados si alguien espera solo */
export async function vuelta(o, ahora = Date.now()) {
  const st = estadoDe(o);
  const out = { armadas: 0, avisos: 0 };
  if (!st.on || !o.env || !o.env.DISCORD_TOKEN) return Object.assign({ ok: true, apagado: !st.on }, out);
  o.sql.exec('DELETE FROM busco_cola WHERE t < ?', ahora - COLA_MS);
  o.sql.exec('DELETE FROM busco_log WHERE t < ?', ahora - 30 * DIA);
  for (let i = 0; i < 5; i++) {
    const xs = o.sql.exec('SELECT quien, nombre, nivel, t FROM busco_cola').toArray().map((x) => Object.assign(x, { elo: x.nivel }));
    const par = ESC.elegirPar(xs);
    if (!par) break;
    await armar(o, par, ahora);
    out.armadas++;
  }
  const solo = o.sql.exec('SELECT quien, nombre, t, avisos FROM busco_cola').toArray();
  if (solo.length === 1 && ahora - solo[0].t > AVISO_MS && solo[0].avisos < AVISOS && o.aBandeja) {
    const cands = o.sql.exec('SELECT quien, MAX(t) AS u, MAX(aviso) AS av FROM busco_log WHERE t > ? AND quien <> ? GROUP BY quien '
      + 'HAVING av < ? ORDER BY u DESC LIMIT ?', ahora - 14 * DIA, solo[0].quien, ahora - DIA, AVISOS - solo[0].avisos).toArray();
    for (const c of cands) {
      o.aBandeja(c.quien, 'busco-alguien:' + Math.floor(ahora / DIA), 'busco', '🎙️ Alguien busca batalla de voz',
        (solo[0].nombre || 'Alguien') + ' busca rival ahora. Toca «Batalla de voz» en buscar-batalla (o en Eventos, en la página) y el bot los junta.',
        'https://discord.com/channels/' + GUILD + '/' + CANAL, '', ahora);
      o.sql.exec('UPDATE busco_log SET aviso = ? WHERE quien = ?', ahora, c.quien);
      out.avisos++;
    }
    o.sql.exec('UPDATE busco_cola SET avisos = avisos + ? WHERE quien = ?', cands.length, solo[0].quien);
  }
  await editarPanel(o);
  return Object.assign({ ok: true }, out);
}

// ═══ 📌 EL PANEL DE buscar-batalla ═════════════════════════════════════════════════════════════════════════════════
export function panelMsg(voz, escrita, escritaOn = true) {
  const ahora = voz + escrita ? '**' + voz + '** ' + (voz === 1 ? 'busca' : 'buscan') + ' batalla de voz' + (escritaOn ? ' · **' + escrita + '** escrita' : '')
    : 'Nadie en la cola ahora: sé el primero y el bot te avisa cuando aparezca alguien.';
  const botones = [V.boton('Batalla de voz', 'bb:voz', 3, { emoji: { name: '🎙️' } })];
  if (escritaOn) botones.push(V.boton('Escrita', 'bb:esc', 1, { emoji: { name: '✍️' } }));
  botones.push(V.boton('Salir de la cola', 'bb:salir', 2), V.enlace('En la página', PAGINA, '🌐'));
  return { flags: V.V2, allowed_mentions: { parse: [] }, components: [
    V.caja(V.COLOR.mag, [V.T('## 🎯 Busco batalla\nToca un botón y el bot te junta solo con alguien de tu nivel. Con la de voz abre un hilo y te dice a qué '
      + 'cypher ir; la escrita se juega por turnos, en el hilo.\n\n' + ahora + '\n-# También desde Eventos, en la página. Es amistosa: no suma en la Liga.')]),
    V.fila(...botones)] };
}
export async function editarPanel(o, forzar = false) {
  const st = estadoDe(o);
  if (!st.on || !o.env || !o.env.DISCORD_TOKEN) return false;
  const voz = nCola(o), escN = nEscrita(o), escOn = !!ESC.estadoDe(o).on;
  const n = voz * 1000 + escN + (escOn ? 0.5 : 0);
  if (!forzar && st.panel && st.n === n) return true;
  const m = panelMsg(voz, escN, escOn);
  if (st.panel) {
    const r = await pedirDc(o, `/channels/${CANAL}/messages/${st.panel}`, 'PATCH', m);
    if (r && r.ok) { o.guardar(ESTADO, Object.assign(estadoDe(o), { n })); return true; }
  }
  const j = await jsonDe(await pedirDc(o, `/channels/${CANAL}/messages`, 'POST', m));
  if (!j.id) return false;
  await pedirDc(o, `/channels/${CANAL}/pins/${j.id}`, 'PUT');
  o.guardar(ESTADO, Object.assign(estadoDe(o), { panel: String(j.id), n }));
  return true;
}

/** Las rutas del objeto */
export async function rutaObjeto(o, ruta, d, ahora = Date.now()) {
  if (ruta === '/busco-entrar') { const r = entrar(o, d, ahora); if (r.estado === 'en_cola') await editarPanel(o); return r; }
  if (ruta === '/busco-salir') { const r = salir(o, d); await editarPanel(o); return r; }
  if (ruta === '/busco-ver') return ver(o, d.quien, ahora);
  if (ruta === '/busco-vuelta') return vuelta(o, ahora);
  if (ruta === '/busco') {
    const st = estadoDe(o);
    if (d.accion === 'prender') { o.guardar(ESTADO, Object.assign(st, { on: true })); await editarPanel(o, true); }
    if (d.accion === 'apagar') o.guardar(ESTADO, Object.assign(st, { on: false }));
    if (d.accion === 'panel') await editarPanel(o, true);
    const s2 = estadoDe(o);
    return { ok: true, on: s2.on, panel: s2.panel, voz: nCola(o), escrita: nEscrita(o),
      batallas: Number((fila(o, 'SELECT COUNT(*) AS n FROM busco WHERE t > ?', ahora - 7 * DIA) || {}).n || 0) };
  }
  return null;
}
export function olvidar(o, quien) {
  for (const t of TABLAS_QUIEN) o.sql.exec('DELETE FROM ' + t + ' WHERE quien = ?', String(quien));
}

// ═══ ⚡ EN EL WORKER ═══════════════════════════════════════════════════════════════════════════════════════════════
const alObjeto = (env, ruta, cuerpo) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}),
}).then((r) => r.json()).catch(() => ({ error: 'red' }));
const responder = (tipo, data) => new Response(JSON.stringify({ type: tipo, data }), { headers: { 'content-type': 'application/json' } });
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const idDe = (i) => String((i.member && i.member.user && i.member.user.id) || (i.user && i.user.id) || '');
const nombreI = (i) => { const m = i.member || {}, u = m.user || i.user || {}; return String(m.nick || u.global_name || u.username || '').slice(0, 60); };
/** Lo que contesta la cola. Pura. */
export function txt(r) {
  const x = r || {};
  if (x.modo === 'escrita') return ESC.colaTxt(x);
  if (x.estado === 'apagado') return 'Buscar batalla todavía no arranca: abre con todo lo demás.';
  if (x.estado === 'tope') return 'Ya buscaste ' + DIA_MAX + ' veces hoy. Mañana de nuevo.';
  if (x.estado === 'en_cola') return '🎙️ Estás en la cola' + (x.n > 1 ? ' (' + x.n + ' buscando): el bot los junta en menos de un minuto.'
    : '. Apenas aparezca alguien, el bot abre el hilo y te avisa por la campana.');
  if (x.estado === 'fuera') return 'Saliste de la cola.';
  if (x.estado === 'no_estaba') return 'No estabas en la cola.';
  return 'No pude: prueba de nuevo en un rato.';
}
/** Los botones del panel: `bb:voz`, `bb:esc`, `bb:salir`. `H.persona(id)` → `{aka, rg}`, `H.nivel(id)` → su ELO o null */
export function componente(i, env, ctx, H = {}) {
  const p = String((i.data && i.data.custom_id) || '').split(':')[1] || '';
  const yo = idDe(i);
  if (!['voz', 'esc', 'salir'].includes(p)) return responder(4, V.avisoMsg('Ese botón ya no está.'));
  const hacer = async () => {
    if (p === 'salir') return txt(await alObjeto(env, 'busco-salir', { quien: yo }));
    let per = {};
    try { per = H.persona ? (await H.persona(yo)) || {} : {}; } catch (e) { per = {}; }
    const nivel = H.nivel ? await H.nivel(yo) : null;
    return txt(await alObjeto(env, 'busco-entrar', { quien: yo, nombre: per.aka || nombreI(i), nivel, modo: p === 'esc' ? 'escrita' : 'voz', desde: 'dc' }));
  };
  const pr = (async () => {
    let t = 'No pude: prueba de nuevo en un rato.';
    try { t = await hacer(); } catch (e) { /* el texto de siempre */ }
    await fetch('https://discord.com/api/v10/webhooks/' + i.application_id + '/' + i.token + '/messages/@original', { method: 'PATCH',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(V.avisoMsg(t)) }).catch(() => {});
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(pr);
  return responder(5, { flags: V.EFIMERO });
}
/** `/busco` (GET, con la sesión), `/busco/entrar` y `/busco/salir` (POST, con la sesión) y `/busco/ciclo` (la clave del ciclo) */
export async function ruta(req, env, esCiclo, sesionDe, H = {}) {
  const p = new URL(req.url).pathname;
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  if (p === '/busco') {
    if (req.method !== 'GET') return json({ error: 'método' }, 405);
    const quien = sesionDe ? await sesionDe(env, req) : '';
    return json(await alObjeto(env, 'busco-ver', { quien: quien || '' }));
  }
  if (p === '/busco/entrar' || p === '/busco/salir') {
    if (req.method !== 'POST') return json({ error: 'método' }, 405);
    const quien = sesionDe ? await sesionDe(env, req) : '';
    if (!quien) return json({ error: 'entrar' }, 401);
    if (p === '/busco/salir') return json(await alObjeto(env, 'busco-salir', { quien }));
    const d = await req.json().catch(() => ({}));
    let per = {};
    try { per = H.persona ? (await H.persona(quien)) || {} : {}; } catch (e) { per = {}; }
    if (!per.aka) return json({ error: 'verificate' }, 403);
    return json(await alObjeto(env, 'busco-entrar', { quien, nombre: per.aka, nivel: H.nivel ? await H.nivel(quien) : null,
      modo: d && d.modo === 'escrita' ? 'escrita' : 'voz', desde: 'web' }));
  }
  if (p === '/busco/ciclo') {
    if (req.method !== 'POST') return json({ error: 'método' }, 405);
    if (!esCiclo) return new Response('', { status: 403 });
    const d = await req.json().catch(() => ({}));
    return json(await alObjeto(env, 'busco', { accion: String((d && d.accion) || 'estado') }));
  }
  return json({ error: 'ruta' }, 404);
}
