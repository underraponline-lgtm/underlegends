// 🏠 LAS DOS TARJETAS DEL LOBBY (26/12/2026). Dlx: «si dale, arma las tarjetas del lobby».
//   · 🐣 NUEVO (2 eventos o menos en la temporada, o sin cuenta): «Tu primera competencia», con la fecha y «Anotarme».
//   · 🔁 45 DÍAS O MÁS SIN COMPETIR: «Te guardamos un lugar», con la fecha del evento de regreso.
//   · Quien compite seguido no ve nada en el Lobby. En Eventos están las dos, para todos.
//
// ES LA MISMA AGENDA Y LA MISMA LISTA QUE LOS PANELES DE DISCORD (bot/nuevos.js: `nuevos_agenda`, `nuevos_anot`,
// `regreso_anot`): anotarse acá o allá es lo mismo, nadie queda dos veces y los contadores coinciden.
//
// CÓMO SE PRENDE CADA UNA: con un evento agendado en el futuro Y CON QUIÉN LO CONDUCE. Dlx no quiere anunciar uno sin host,
// así que sin host no sale para nadie (él sí la ve, marcada). `herramientas/evento_nuevos_panel.py --anunciar <id> "Quién"`
// pone el host y la prende. Pasada la hora se va sola: no hay nada que apagar.
//
// ⚡ SIN UN PEDIDO NUEVO POR VISITA: lo público viaja en `/api/ahora` (`pr`, que el Lobby ya pide y el borde guarda 30 s) y lo
// tuyo en `/api/avisos/racha` (`lob`, que la página ya pide si entraste). Sólo anotarse es un pedido aparte.
// 🔒 LO PÚBLICO SÓLO DICE CUÁNTOS: ni un ID ni un nombre de los anotados. Quién se anota lo dice la sesión, nunca el pedido.
import * as NU from './nuevos.js';

const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const TIPOS = ['nuevos', 'vuelve'];
const QUIEN = /^[0-9]{5,25}$/;
//: cuántas veces puede tocar una persona, y en cuánto (cada cambio edita un mensaje de Discord)
export const TOPE = 8;
export const VENTANA_MS = 10 * 60000;

const hostDe = (x) => String((x && x.hostn) || '').trim() || (QUIEN.test(String((x && x.host) || '')) ? '-' : '');

/** El próximo evento de ese panel que todavía no empezó; con `sinHost`, también el que no tiene quién lo conduzca. */
export function proximo(o, tipo, ahora = Date.now(), sinHost = false) {
  return NU.proximos(o, ahora, tipo).find((x) => Number(x.cuando) > ahora && (sinHost || hostDe(x))) || null;
}

/** Lo que ve la página de un evento: actividad, cuándo, dónde, quién conduce y cuántos. Nada de los anotados. */
function ficha(o, tipo, x) {
  const h = hostDe(x);
  const f = { a: String(x.act), c: Number(x.cuando), n: Number(NU.cuentas(o, tipo)[x.act]) || 0 };
  if (x.donde) f.d = String(x.donde).slice(0, 60);
  if (h && h !== '-') f.h = h.slice(0, 60);
  if (!h) f.falta = 1;
  return f;
}

/** 📤 Lo de todos: `{nuevos?, vuelve?}`, o `null` si no hay ninguno para mostrar. Va en `/api/ahora`. */
export function publico(o, ahora = Date.now()) {
  const out = {};
  for (const t of TIPOS) { const x = proximo(o, t, ahora); if (x) out[t] = ficha(o, t, x); }
  return Object.keys(out).length ? out : null;
}

/** ¿Esa persona puede ir a ése? La misma regla que el botón de Discord (`anotar()` de bot/nuevos.js). */
export const puede = (o, tipo, quien) => (tipo === 'vuelve' ? NU.inactivoDe(o, quien).estado === 'si' : NU.eventosDe(o, quien) <= NU.MAX_EVENTOS);

const estaEn = (o, tipo, quien, act) => !!o.sql.exec(`SELECT 1 AS x FROM ${tipo === 'vuelve' ? 'regreso_anot' : 'nuevos_anot'} WHERE quien = ? AND act = ?`,
  quien, act).toArray()[0];

/**
 * 👤 Lo tuyo: `{nuevos?: {p, an}, vuelve?: {p, an}, ev, ver?}` (`p`: es para ti; `an`: ya te anotaste; `ev`: tus eventos de
 * la temporada). `undefined` si no hay ninguno agendado, así no viaja nada. A Dlx, además, `ver` con los que no tienen host.
 */
export function tuyo(o, quien, ahora = Date.now(), dueno = '') {
  const q = String(quien || '');
  if (!QUIEN.test(q)) return undefined;
  const esDueno = !!dueno && q === String(dueno);
  const out = {};
  for (const t of TIPOS) {
    const x = proximo(o, t, ahora, esDueno);
    if (!x) continue;
    out[t] = { p: puede(o, t, q) ? 1 : 0, an: estaEn(o, t, q, x.act) ? 1 : 0 };
    if (esDueno && !hostDe(x)) out.ver = Object.assign(out.ver || {}, { [t]: ficha(o, t, x) });
  }
  if (!Object.keys(out).length) return undefined;
  out.ev = NU.eventosDe(o, q);
  return out;
}

/** 🧯 ¿Tocó demasiadas veces? En memoria: si el objeto se reinicia, empieza de cero. */
function deMas(o, quien, ahora) {
  const m = (o.lobbyFreno = o.lobbyFreno || new Map());
  if (m.size > 2000) m.clear();
  const xs = (m.get(quien) || []).filter((t) => ahora - t < VENTANA_MS);
  if (xs.length >= TOPE) return true;
  xs.push(ahora);
  m.set(quien, xs);
  return false;
}

/** El miembro de DRA con el token del bot: `[200, miembro]`, `[404]` si no está, u otro número si Discord no contestó. */
async function enDra(o, quien) {
  try {
    const r = await fetch(`${DC}/guilds/${NU.GUILD_DRA}/members/${quien}`, { headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA } });
    return [r.status, r.ok ? await r.json() : null];
  } catch (e) { return [0, null]; }
}

/**
 * ✋ `/lobby-evento` del objeto: `{quien, tipo, si}` (`quien` lo puso el Worker, de la sesión). Vuelve a mirar todo: que el
 * evento siga en pie y tenga host, que sea para esa persona y que esté en DRA, donde se compite. `{estado, an, n}`:
 * anotado · ya · quitado · no_estaba · no_esta (sin evento) · jugo · activo · sin_dato · entra_dra · espera · ocupado
 */
export async function apuntar(o, d, ahora = Date.now(), dueno = '') {
  const quien = String((d && d.quien) || ''), tipo = String((d && d.tipo) || '');
  if (!QUIEN.test(quien) || !TIPOS.includes(tipo) || typeof d.si !== 'boolean') return { error: 'faltan datos' };
  const x = proximo(o, tipo, ahora, !!dueno && quien === String(dueno));
  if (!x) return { estado: 'no_esta' };
  const accion = (tipo === 'vuelve' ? NU.PRE_VUELVE : '') + x.act;
  const con = (estado, extra) => Object.assign({ estado, an: estaEn(o, tipo, quien, x.act) ? 1 : 0, n: Number(NU.cuentas(o, tipo)[x.act]) || 0 }, extra);
  const esta = estaEn(o, tipo, quien, x.act);
  // lo que ya está como lo pidió no gasta nada: ni el freno, ni Discord
  if (esta === d.si) return con(esta ? 'ya' : 'no_estaba');
  if (d.si) {
    if (tipo === 'vuelve') { const i = NU.inactivoDe(o, quien).estado; if (i !== 'si') return con(i); }
    else if (!puede(o, tipo, quien)) return con('jugo', { ev: NU.eventosDe(o, quien) });
  }
  if (deMas(o, quien, ahora)) return con('espera');
  let nombre = '';
  if (d.si) {
    const [st, m] = await enDra(o, quien);
    if (st === 404) return con('entra_dra');
    if (st !== 200 || !m) return con('ocupado');
    nombre = NU.nombreDe({ member: m });
  }
  const r = await NU.anotar(o, { quien, nombre, accion, poner: d.si }, ahora, dueno);
  return r && !r.error ? con(r.estado) : { error: (r && r.error) || 'objeto' };
}

const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/** 🌐 `POST /avisos/lobby-evento` del Worker: `{t: 'nuevos'|'vuelve', si}` con tu sesión. Un `quien` en el pedido no se lee. */
export async function ruta(req, env, quienPide) {
  if (req.method !== 'POST') return json({ error: 'no existe' }, 404);
  const crudo = await req.text();
  let d = null;
  try { d = crudo.length > 256 ? null : JSON.parse(crudo || '{}'); } catch (e) { d = null; }
  if (!d || typeof d !== 'object' || !TIPOS.includes(d.t) || typeof d.si !== 'boolean') return json({ error: 'faltan datos' }, 400);
  const q = await quienPide(req, env, {});
  if (!q.id) return json({ error: q.error }, q.estado);
  try {
    return await env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/lobby-evento', { method: 'POST',
      body: JSON.stringify({ quien: q.id, tipo: d.t, si: d.si }), headers: { 'content-type': 'application/json' } });
  } catch (e) { return json({ error: 'objeto' }, 502); }
}
