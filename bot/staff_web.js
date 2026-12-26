// 🌐 EL STAFF DE LA PÁGINA: LO QUE HACE, LAS PRUEBAS Y EL PREMIUM (29/11/2026). Dlx: «necesitaré que añadas un sistema que
// vea y revise las acciones de estas personas… y también ponerlas a prueba: que ULAYA se haga la tonta y diga "¿quién
// ganó?"; ULAYA sabe realmente quién ganó» y «tener el premium sería una buena recompensa e incentivo para que la gente
// esté activa, ayudando».
//
// LO DECIDIDO, Y POR QUÉ ASÍ:
//   · QUIÉNES: los que tienen el rol 🌐﹒Staff Web de DRA (`ROL`). La lista la manda el ciclo (`bot/staff_web.py`), que ya
//     lee los miembros de DRA; el objeto no le pregunta a Discord.
//   · LO QUE HACEN: cada acción del Dashboard que el Worker firma con `por` (decidir, reportes, fondos, fotos, frases,
//     llaves que cuentan…, `RUTAS`) queda en `staff_log`. No hace falta tocar cada pantalla: el objeto lo anota al entrar
//     (`anotar()`, desde `atender()` de bot/avisos.js).
//   · LAS PRUEBAS: dos por semana a cada uno (`ENTRE_MS`), en su hilo 📬 de DRA (la campana única de bot/buzon.js), como
//     si ULAYA no se acordara: «¿quién ganó X vs Y en tal evento?», con los dos nombres y «No sé». La respuesta buena la
//     sabe el ciclo (las llaves de la temporada). Se anota si acertó; a la persona no se le dice que era una prueba.
//   · EL PREMIUM, MIENTRAS ESTÉ ACTIVO: cada lunes, quien hizo al menos `ACT_MIN` acciones en 14 días y no falló más de la
//     mitad de las pruebas tiene el Pase Premium de la temporada; si deja de estar activo, se le cierra el que le dio esto
//     (nunca uno comprado o regalado por otra cosa: `staffweb_prem` dice cuál fue nuestro).
//   · EL RESUMEN: los lunes, en reportes → STAFF WEB (un hilo que se crea una vez): acciones, pruebas y Premium de cada uno.
import * as V from './vista.js';

export const ROL = '1576498304693440562';               // 🌐﹒Staff Web de DRA
export const FORO_REPORTES = '1469848801362579529';
export const ESTADO = 'staffweb';                        // `{miembros: [{id, n}], banco: [...], hilo, lunes}`
export const DIA = 24 * 3600 * 1000;
export const ENTRE_MS = 3.5 * DIA;                       // dos pruebas por semana a cada uno
export const ACT_MIN = 3;                                // acciones en 14 días para seguir con el Premium
export const VENTANA_MS = 14 * DIA;
export const HORAS = [12, 22];                           // las pruebas, de 12 PM a 10 PM (hora del este)
//: las rutas del objeto que son ACCIONES del staff (el Worker les pone `por` después de mirar sus permisos)
export const RUTAS = new Set(['/ajuste', '/cm-permisos', '/crew-dueno', '/dueno-consejo', '/dueno-decidir', '/dueno-fondo',
  '/dueno-foto-carta', '/dueno-frase', '/dueno-llave-cuenta', '/dueno-pedido', '/dueno-reporte', '/dueno-sorteo', '/dueno-vs-fondo',
  '/dueno-vuelve']);
//: cómo se lee cada una en el resumen
export const NOMBRES = { '/dueno-decidir': 'quién es quién', '/dueno-reporte': 'reportes', '/dueno-fondo': 'fondos', '/dueno-foto-carta': 'fotos',
  '/dueno-frase': 'frases', '/dueno-llave-cuenta': 'llaves', '/dueno-pedido': 'pedidos', '/ajuste': 'ajustes', '/dueno-vs-fondo': 'fondos del VS' };

const SNOW = /^[0-9]{15,22}$/;
const fila = (o, q, ...p) => o.sql.exec(q, ...p).toArray()[0] || null;
const horaET = (ms) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', hour12: false }).format(new Date(ms))) % 24;
const diaET = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ms));
const lunesET = (ms) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(new Date(ms)) === 'Mon';

export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS staff_log (por TEXT NOT NULL, ruta TEXT NOT NULL, t INTEGER NOT NULL)');
  sql.exec('CREATE INDEX IF NOT EXISTS staff_log_por ON staff_log (por, t)');
  sql.exec('CREATE TABLE IF NOT EXISTS staffweb_prueba (id INTEGER PRIMARY KEY AUTOINCREMENT, quien TEXT NOT NULL, p TEXT NOT NULL, '
    + 'ok INTEGER NOT NULL, r INTEGER, t INTEGER NOT NULL, tr INTEGER)');
  sql.exec('CREATE INDEX IF NOT EXISTS staffweb_prueba_q ON staffweb_prueba (quien, t)');
  sql.exec('CREATE TABLE IF NOT EXISTS staffweb_prem (quien TEXT NOT NULL, temp TEXT NOT NULL, desde INTEGER NOT NULL, abierto INTEGER NOT NULL, '
    + 'PRIMARY KEY (quien, temp))');
}
export const TABLAS_QUIEN = [];   // `staff_log` es por `por`; las otras dos se borran a mano en `olvidar()`

/** Una acción del staff (desde `atender()`): sólo las rutas de `RUTAS`, con `por` y que no sea Dlx */
export function anotar(o, ruta, por, dueno = '', ahora = Date.now()) {
  if (!RUTAS.has(ruta) || !SNOW.test(String(por || '')) || String(por) === String(dueno)) return false;
  o.sql.exec('INSERT INTO staff_log (por, ruta, t) VALUES (?, ?, ?)', String(por), ruta, ahora);
  return true;
}
/** Lo de una persona en una ventana: `{acciones, porTipo, pruebas, bien, mal, sin}` */
export function resumenDe(o, quien, desde, hasta = 9e15) {
  const xs = o.sql.exec('SELECT ruta, COUNT(*) AS n FROM staff_log WHERE por = ? AND t > ? AND t < ? GROUP BY ruta', String(quien), desde, hasta).toArray();
  const pr = o.sql.exec('SELECT ok, r FROM staffweb_prueba WHERE quien = ? AND t > ? AND t < ?', String(quien), desde, hasta).toArray();
  const porTipo = {};
  for (const x of xs) porTipo[NOMBRES[x.ruta] || 'otras'] = (porTipo[NOMBRES[x.ruta] || 'otras'] || 0) + x.n;
  return { acciones: xs.reduce((a, x) => a + x.n, 0), porTipo, pruebas: pr.length, bien: pr.filter((x) => x.r != null && x.r === x.ok).length,
    mal: pr.filter((x) => x.r != null && x.r !== x.ok && x.r !== 9).length, sin: pr.filter((x) => x.r == null).length };
}
/** ¿Activo? Al menos `ACT_MIN` acciones en 14 días y no más fallas que aciertos en las pruebas contestadas. Pura. */
export const activo = (r) => r.acciones >= ACT_MIN && r.mal <= r.bien;

// ═══ 🧪 LAS PRUEBAS ═══════════════════════════════════════════════════════════════════════════════════════════════════
const ULAYA = ['Oye, ¿me ayudas? No me acuerdo', 'Una duda rápida, que se me borró', 'Estoy ordenando la llave y me perdí'];
/** El texto de la pregunta, como si ULAYA no se acordara. Pura. */
export function preguntaTxt(p, i = 0) {
  return ULAYA[i % ULAYA.length] + ': ¿quién ganó **' + p.a + '** vs **' + p.b + '** en ' + p.ev + (p.ll ? ' (#' + p.ll + ')' : '') + '?';
}
/** La próxima prueba de alguien, si toca: una pregunta del banco que no le hicimos, en horario. Devuelve la fila o null. */
export function quizasPrueba(o, quien, banco, ahora = Date.now()) {
  if (!Array.isArray(banco) || !banco.length) return null;
  const ult = fila(o, 'SELECT MAX(t) AS t FROM staffweb_prueba WHERE quien = ?', String(quien));
  if (ult && ult.t && ahora - ult.t < ENTRE_MS) return null;
  const hechas = new Set(o.sql.exec('SELECT p FROM staffweb_prueba WHERE quien = ?', String(quien)).toArray().map((x) => {
    try { return JSON.parse(x.p).k; } catch (e) { return ''; } }));
  const libres = banco.filter((p) => p && p.k && !hechas.has(p.k));
  if (!libres.length) return null;
  const p = libres[(Number(String(quien).slice(-4)) + Math.floor(ahora / DIA)) % libres.length];
  o.sql.exec('INSERT INTO staffweb_prueba (quien, p, ok, t) VALUES (?, ?, ?, ?)', String(quien), JSON.stringify(p), p.ok, ahora);
  const id = Number((fila(o, 'SELECT last_insert_rowid() AS id') || {}).id || 0);
  if (o.aBandeja) o.aBandeja(String(quien), 'swp:' + id, 'staffweb', '🐉 ULAYA te pregunta algo', preguntaTxt(p, id).slice(0, 240), '', '', ahora);
  return { id, p };
}
/** `/staffweb-resp`: `{quien, id, r}` (r = 0 · 1 el nombre, 9 «no sé») → `{ok, acerto}`. Una vez. */
export function responder(o, d, ahora = Date.now()) {
  const x = fila(o, 'SELECT quien, ok, r FROM staffweb_prueba WHERE id = ?', Number(d.id));
  if (!x || String(x.quien) !== String(d.quien || '')) return { error: 'no es tuya' };
  if (x.r != null) return { ok: true, ya: true };
  const r = Number(d.r);
  if (![0, 1, 9].includes(r)) return { error: 'faltan datos' };
  o.sql.exec('UPDATE staffweb_prueba SET r = ?, tr = ? WHERE id = ?', r, ahora, Number(d.id));
  try { o.sql.exec('UPDATE bandeja SET visto = 1 WHERE quien = ? AND clave = ?', String(d.quien), 'swp:' + d.id); } catch (e) { /* sin campana */ }
  return { ok: true, acerto: r === x.ok, nose: r === 9 };
}
/** Lo que contesta ULAYA (sin decir que era una prueba). Pura. */
export function respuestaTxt(j) {
  if (!j || j.error) return 'Esa pregunta no era para ti.';
  if (j.ya) return 'Ya me lo dijiste, ¡gracias!';
  if (j.nose) return 'Tranqui, lo busco en la llave. ¡Gracias igual!';
  return j.acerto ? '¡Eso! Me salvaste, gracias 🐉' : 'Mmm, lo voy a revisar en la llave. ¡Gracias!';
}
/** Los botones de la prueba en el hilo 📬 (bot/buzon_vista.js `accionDe()`): los dos nombres y «No sé». Pura. */
export function botonesPrueba(id, p) {
  return [V.boton(String(p.a).slice(0, 70), 'sw:' + id + ':0', 2), V.boton(String(p.b).slice(0, 70), 'sw:' + id + ':1', 2),
    V.boton('No sé', 'sw:' + id + ':9', 2, { emoji: { name: '🤷' } })];
}
/** La pregunta de una clave `swp:<id>` (para los botones del hilo) */
export function pruebaDe(o, id) {
  const x = fila(o, 'SELECT p FROM staffweb_prueba WHERE id = ?', Number(id));
  try { return x ? JSON.parse(x.p) : null; } catch (e) { return null; }
}

// ═══ 💎 EL PREMIUM, MIENTRAS ESTÉ ACTIVO ═══════════════════════════════════════════════════════════════════════════
const tempDe = (o) => { try { const P = o.paseDatos(); return P && P.cfg && P.cfg.temp ? String(P.cfg.temp) : ''; } catch (e) { return ''; } };
/** Le da o le cierra el Premium de la temporada a una persona según `activo`. Sólo cierra el que dio esto. */
export function premium(o, quien, si, ahora = Date.now()) {
  const temp = tempDe(o);
  if (!temp || typeof o.pasePremium !== 'function') return '';
  const nuestro = fila(o, 'SELECT desde, abierto FROM staffweb_prem WHERE quien = ? AND temp = ?', String(quien), temp);
  const pr = o.pasePremium(String(quien), temp);
  if (si) {
    if (pr && pr[1] == null) return 'ya';                      // ya es Premium sin vencimiento (comprado, regalado o nuestro)
    o.sql.exec('INSERT INTO pase_premium (quien, temp, desde, hasta) VALUES (?, ?, ?, NULL) ON CONFLICT(quien, temp) DO UPDATE SET hasta = NULL',
      String(quien), temp, ahora);
    o.sql.exec('INSERT INTO staffweb_prem (quien, temp, desde, abierto) VALUES (?, ?, ?, 1) ON CONFLICT(quien, temp) DO UPDATE SET abierto = 1',
      String(quien), temp, ahora);
    try { o.premiarPase(String(quien)); } catch (e) { /* lo cobra con su próxima Tarea */ }
    if (o.aBandeja) o.aBandeja(String(quien), 'sw-prem:' + temp, 'pase', '🌐 Por ayudar en la página: el Pase Premium es tuyo',
      'Lo tienes mientras sigas activo como Staff de la página. ¡Gracias por ayudar!', '/freestyle-rap/pase/premium', '', ahora);
    return 'dado';
  }
  if (!nuestro || !nuestro.abierto) return '';
  o.sql.exec('UPDATE pase_premium SET hasta = ? WHERE quien = ? AND temp = ? AND hasta IS NULL', ahora, String(quien), temp);
  o.sql.exec('UPDATE staffweb_prem SET abierto = 0 WHERE quien = ? AND temp = ?', String(quien), temp);
  if (o.aBandeja) o.aBandeja(String(quien), 'sw-prem:' + temp, 'pase', '🌐 Tu Premium de Staff de la página se pausó',
    'Vuelve a ayudar en la página y vuelve el lunes siguiente.', '/freestyle-rap/pase/premium', '', ahora);
  return 'cerrado';
}

// ═══ 🔁 LA VUELTA (cada hora, desde el objeto) ═════════════════════════════════════════════════════════════════════
/** Las pruebas que tocan (en horario) y, los lunes una vez, el Premium y el resumen para el staff. */
export async function vuelta(o, ahora = Date.now(), pedir = fetch) {
  const est = o.leer(ESTADO) || {};
  const miembros = (est.miembros || []).filter((m) => m && SNOW.test(String(m.id)));
  const h = horaET(ahora);
  let pruebas = 0;
  if (h >= HORAS[0] && h < HORAS[1]) for (const m of miembros) if (quizasPrueba(o, m.id, est.banco, ahora)) pruebas++;
  let resumen = false;
  const dia = diaET(ahora);
  if (lunesET(ahora) && h >= 12 && est.lunes !== dia && miembros.length) {
    const filas = [];
    for (const m of miembros) {
      const r14 = resumenDe(o, m.id, ahora - VENTANA_MS);
      const r7 = resumenDe(o, m.id, ahora - 7 * DIA);
      const pr = premium(o, m.id, activo(r14), ahora);
      filas.push({ m, r7, r14, pr });
    }
    o.guardar(ESTADO, Object.assign({}, est, { lunes: dia }));
    if (est.hilo && o.env && o.env.DISCORD_TOKEN) {
      try {
        await pedir('https://discord.com/api/v10/channels/' + est.hilo + '/messages', { method: 'POST',
          headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(resumenMsg(filas)) });
        resumen = true;
      } catch (e) { /* el lunes que viene */ }
    }
  }
  return { pruebas, resumen };
}
/** El resumen de los lunes para el staff (sin que suene nadie). Pura. */
export function resumenMsg(filas) {
  const ls = filas.map(({ m, r7, r14, pr }) => '**' + String(m.n || 'Alguien').replace(/[*_~`|>]/g, '') + '** · <@' + m.id + '>\n'
    + '- Esta semana: **' + r7.acciones + '** acciones' + (Object.keys(r7.porTipo).length ? ' (' + Object.entries(r7.porTipo).map(([k, n]) => k + ' ' + n).join(', ') + ')' : '')
    + '\n- Pruebas de ULAYA (14 días): ' + (r14.pruebas ? r14.bien + ' bien · ' + r14.mal + ' mal' + (r14.sin ? ' · ' + r14.sin + ' sin contestar' : '') : 'ninguna todavía')
    + '\n- ' + (activo(r14) ? '✅ Activo' + (pr === 'dado' ? ' · Premium dado hoy' : '') : '⏸️ Poco activo (' + r14.acciones + ' en 14 días)' + (pr === 'cerrado' ? ' · Premium pausado' : '')));
  return { flags: V.V2, allowed_mentions: { parse: [] }, components: [V.caja(V.COLOR.mag, [
    V.T('### 🌐 Staff de la página · la semana'), V.T(ls.join('\n\n') || 'Nadie tiene el rol Staff Web todavía.'),
    V.T('-# Activo = ' + ACT_MIN + ' acciones o más en 14 días y no más fallas que aciertos en las pruebas. El Premium sigue a eso.')])] };
}

/** Las rutas del objeto */
export function rutaObjeto(o, ruta, d, ahora = Date.now()) {
  if (ruta === '/staffweb-ciclo') {
    const est = o.leer(ESTADO) || {};
    if (d.solo_hilo) { o.guardar(ESTADO, Object.assign({}, est, { hilo: String(d.hilo || '') })); return { ok: true }; }
    const miembros = (Array.isArray(d.miembros) ? d.miembros : []).filter((m) => m && SNOW.test(String(m.id))).slice(0, 100)
      .map((m) => ({ id: String(m.id), n: String(m.n || '').slice(0, 60) }));
    const banco = (Array.isArray(d.banco) ? d.banco : []).filter((p) => p && p.k && p.a && p.b && [0, 1].includes(p.ok)).slice(0, 400);
    o.guardar(ESTADO, Object.assign({}, est, { miembros, banco }, d.hilo ? { hilo: String(d.hilo) } : {}));
    return { ok: true, miembros: miembros.length, banco: banco.length };
  }
  if (ruta === '/staffweb-resp') return responder(o, d, ahora);
  if (ruta === '/staffweb-estado') {
    const est = o.leer(ESTADO) || {};
    return { ok: true, miembros: (est.miembros || []).length, banco: (est.banco || []).length, hilo: est.hilo || '', lunes: est.lunes || '' };
  }
  return null;
}
export function olvidar(o, quien) {
  o.sql.exec('DELETE FROM staff_log WHERE por = ?', String(quien));
  o.sql.exec('DELETE FROM staffweb_prueba WHERE quien = ?', String(quien));
  o.sql.exec('DELETE FROM staffweb_prem WHERE quien = ?', String(quien));
}

// ═══ ⚡ EN EL WORKER ═══════════════════════════════════════════════════════════════════════════════════════════════
const API = 'https://discord.com/api/v10';
const alObjeto = (env, ruta, cuerpo) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}),
}).then((r) => r.json()).catch(() => ({ error: 'red' }));
/** `sw:<id>:<r>`: la respuesta a una pregunta de ULAYA (efímera, sólo quien la recibió) */
export async function boton(i, env) {
  const [, id, r] = String((i.data && i.data.custom_id) || '').split(':');
  const yo = String((i.member && i.member.user && i.member.user.id) || (i.user && i.user.id) || '');
  const j = await alObjeto(env, 'staffweb-resp', { quien: yo, id: Number(id), r: Number(r) });
  return new Response(JSON.stringify({ type: 4, data: V.avisoMsg(respuestaTxt(j)) }), { headers: { 'content-type': 'application/json' } });
}
/** 🔁 `/staffweb` (clave del ciclo: bot/staff_web.py): `{accion: 'ciclo', miembros, banco}` o `{accion: 'hilo'}` */
export async function ruta(req, env) {
  let d = {};
  try { d = await req.json(); } catch (e) { d = {}; }
  const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json; charset=utf-8' } });
  if (d.accion === 'ciclo') return json(await alObjeto(env, 'staffweb-ciclo', { miembros: d.miembros, banco: d.banco }));
  if (d.accion === 'hilo') {
    const est = await alObjeto(env, 'staffweb-estado', {});
    if (est && est.hilo) return json({ ok: true, hilo: est.hilo, ya: true });
    const H = { 'content-type': 'application/json', Authorization: 'Bot ' + env.DISCORD_TOKEN };
    const foro = await fetch(API + '/channels/' + FORO_REPORTES, { headers: H }).then((r) => r.json()).catch(() => ({}));
    const tag = ((foro && foro.available_tags) || []).find((x) => /registro fijo/i.test(String(x.name || '')));
    const t = await fetch(API + '/channels/' + FORO_REPORTES + '/threads', { method: 'POST', headers: H, body: JSON.stringify({ name: 'STAFF WEB',
      applied_tags: tag ? [tag.id] : [], message: { content: '📌 **El Staff de la página.** Cada lunes, lo que hizo cada uno en la semana, '
        + 'cómo le fue en las preguntas de ULAYA y si sigue con el Pase Premium.', allowed_mentions: { parse: [] } } }) })
      .then((r) => r.json()).catch(() => null);
    if (!t || !t.id) return json({ error: 'no pude crear el hilo' }, 502);
    await alObjeto(env, 'staffweb-ciclo', { solo_hilo: true, hilo: t.id });
    return json({ ok: true, hilo: t.id });
  }
  return json({ error: 'acción desconocida' }, 400);
}
