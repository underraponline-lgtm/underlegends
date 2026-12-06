// 🗺️ «PLAZAS CERCA DE TI» (Dlx, 04/12/2026: «agreguemos esta página a la website»). Las plazas y los eventos presenciales
// de freestyle de cada país, sobre un mapa (web/src/plazas.jsx, detrás de `?prev=plazas`).
//
// De dónde sale: el motor (repo privado, `plazas_ig.py --publicar`) junta lo comprobado en Instagram y lo leído de los
// afiches, y lo deja en KV (`plazas:web`): `{v, t, plazas: [{ig, nombre, cc, ciudad, tipo, seguidores, ultimo, lat, lng,
// fija?}], eventos: [{ig, fecha, hora, lugar, link}]}`. Sólo plazas ACTIVAS (publicaron en los últimos 120 días).
//
// 📏 EL PREMIUM, POR DISTANCIA (Dlx, 05/12/2026: «que sepa tu ubicación aproximada… un cierto límite de kilómetros, y entre
// más lejos, más premio, o sea, desbloqueado»; a las opciones, «150 km», «todo el mapa» y «aproximada sola + botón»). Sin el
// Pase Premium ves ABIERTAS las plazas a menos de `RADIO_KM` de ti, de cualquier país; si ahí no hay ninguna, las
// `MIN_ABIERTAS` más cercanas (nadie ve la página vacía). Las demás van como pin tapado: país, ciudad, el punto y a cuántos
// km, sin nombre ni cuenta ni fechas. Con el Premium, todas.
// DÓNDE ESTÁS: lo manda el proxy de la página (`x-lg-geo: lat,lng,origen`), redondeado a 0,1° (~11 km): la ciudad
// aproximada que Cloudflare saca de la conexión (`ip`), o la del botón «Usar mi ubicación» (`gps`). No se guarda en ningún
// lado. Sin ubicación, la capital de tu país (`x-lg-pais`); y sin país tampoco, las plazas con la fecha más próxima.
// (Hasta el 05/12 era otra regla: una parte de cada país, `round(n/4)` entre 3 y 8, que rotaba cada semana.)
// ⚠️ EL RECORTE ES ACÁ Y NUNCA EN EL NAVEGADOR: si la página recibiera todo y escondiera, cualquiera las vería en la
// respuesta. Quién es Premium lo dice el objeto con `premiumObjeto()` de bot/grabados.js (el rol pago, el regalado, la
// prueba de 14 días y el dueño): la misma regla que los eventos grabados, no otra.
//
// ⚡ Barato (10 ms de CPU por pedido): una lectura de KV con caché del borde, el JSON parseado se guarda un minuto en la
// instancia, y el recorte es una distancia por plaza (unas cien). Sin sesión, el proxy de la página lo guarda en el borde
// por cuadro de 0,1° (`/api/plazas` en bot/paginas/_worker.js); con sesión, nunca (cada uno ve otra cosa).
import { premiumObjeto } from './grabados.js';

export const CLAVE_KV = 'plazas:web';
export const RADIO_KM = 150;
export const MIN_ABIERTAS = 3;
const MEMO_MS = 60000;

const json = (x, st = 200, cache = 'no-store') => new Response(JSON.stringify(x), { status: st, headers: {
  'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });

/** La capital de cada país de la Liga: dónde estás si no se sabe más que el país. */
export const CAPITAL = { ar: [-34.6, -58.4], bo: [-16.5, -68.1], cl: [-33.4, -70.7], co: [4.7, -74.1], cr: [9.9, -84.1],
  cu: [23.1, -82.4], do: [18.5, -69.9], ec: [-0.2, -78.5], es: [40.4, -3.7], gt: [14.6, -90.5], hn: [14.1, -87.2],
  mx: [19.4, -99.1], ni: [12.1, -86.3], pa: [9.0, -79.5], pe: [-12.0, -77.0], pr: [18.5, -66.1], py: [-25.3, -57.6],
  sv: [13.7, -89.2], us: [38.9, -77.0], uy: [-34.9, -56.2], ve: [10.5, -66.9] };

/** La distancia entre dos puntos, en km (redonda: es para mostrar y para el radio). */
export function km(la1, lo1, la2, lo2) {
  const r = Math.PI / 180, dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}

/** `x-lg-geo` + `x-lg-pais` → `{lat, lng, origen}` (redondeado a 0,1°), o `null`. */
export function geoDe(cab, pais) {
  const [la, lo, org] = String(cab || '').split(',');
  const lat = Number(la), lng = Number(lo);
  const r1 = (x) => Math.round(x * 10) / 10;
  if (la && lo && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    return { lat: r1(lat), lng: r1(lng), origen: org === 'gps' ? 'gps' : 'ip' };
  }
  const c = CAPITAL[String(pais || '').toLowerCase()];
  return c ? { lat: c[0], lng: c[1], origen: 'pais' } : null;
}

/** El día de hoy en hora del este, `YYYY-MM-DD`. */
export function hoyET(ahora = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(ahora));
}

/** La semana ISO de un día `YYYY-MM-DD`: `2026-W49`. */
export function semanaISO(dia) {
  const [a, m, d] = String(dia).split('-').map(Number);
  const t = new Date(Date.UTC(a, m - 1, d));
  const ds = (t.getUTCDay() + 6) % 7;                     // lunes = 0
  t.setUTCDate(t.getUTCDate() - ds + 3);                  // el jueves de esa semana decide el año
  const a1 = t.getUTCFullYear();
  const j1 = new Date(Date.UTC(a1, 0, 4));
  const s = 1 + Math.round(((t - j1) / 864e5 - 3 + ((j1.getUTCDay() + 6) % 7)) / 7);
  return a1 + '-W' + String(s).padStart(2, '0');
}

const DIAS = { domingo: 0, lunes: 1, martes: 2, 'miércoles': 3, miercoles: 3, jueves: 4, viernes: 5, 'sábado': 6, sabado: 6 };
/** El próximo día `dia` (de la semana) desde `hoy`, inclusive: `YYYY-MM-DD`, o `''`. */
export function proximoDia(dia, hoy) {
  const w = DIAS[String(dia || '').toLowerCase()];
  if (w === undefined) return '';
  const [a, m, d] = hoy.split('-').map(Number);
  const t = new Date(Date.UTC(a, m - 1, d));
  t.setUTCDate(t.getUTCDate() + ((w - t.getUTCDay() + 7) % 7));
  return t.toISOString().slice(0, 10);
}

// FNV-1a: el orden de la semana, igual en todas las instancias
function h32(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/**
 * Lo que ve quien mira. `d`: el payload de KV; `premium`: si tiene el Pase Premium; `geo`: dónde está (`geoDe()`), o
 * `null`. Devuelve `{v, t, premium, radio, geo, cupo: {cc: [abiertas, total]}, plazas, bloqueadas, eventos}`. Cada plaza
 * lleva `km` (a cuánto de ti) si se sabe dónde estás. Los eventos son los de hoy en adelante y, sin Premium, sólo los de
 * las plazas abiertas.
 */
export function recortar(d, premium, ahora = Date.now(), geo = null) {
  const P = Array.isArray(d && d.plazas) ? d.plazas.filter((p) => p && p.ig && p.cc) : [];
  const hoy = hoyET(ahora);
  const E = (Array.isArray(d && d.eventos) ? d.eventos : []).filter((e) => e && e.ig && String(e.fecha || '') >= hoy);
  const out = { v: 2, t: (d && d.t) || '', premium: !!premium, radio: RADIO_KM, geo: geo || null, cupo: {}, plazas: [],
    bloqueadas: [], eventos: [] };
  const conKm = P.map((p) => (geo && Number.isFinite(Number(p.lat)) ? Object.assign({}, p, { km: km(geo.lat, geo.lng, Number(p.lat), Number(p.lng)) }) : p));
  const tot = {};
  for (const p of conKm) tot[p.cc] = (tot[p.cc] || 0) + 1;
  let abre;
  if (premium) abre = new Set(conKm.map((p) => p.ig));
  else if (geo) {
    abre = new Set(conKm.filter((p) => p.km <= RADIO_KM).map((p) => p.ig));
    if (abre.size < MIN_ABIERTAS) {
      for (const p of conKm.slice().sort((a, b) => a.km - b.km || (a.ig < b.ig ? -1 : 1))) {
        if (abre.size >= MIN_ABIERTAS) break;
        abre.add(p.ig);
      }
    }
  } else {
    // sin saber dónde estás: las plazas con la fecha más próxima (la fija cuenta su próximo día)
    const prox = {};
    for (const e of E) if (!prox[e.ig] || e.fecha < prox[e.ig]) prox[e.ig] = e.fecha;
    for (const p of conKm) {
      const f = p.fija ? proximoDia(p.fija.dia, hoy) : '';
      if (f && (!prox[p.ig] || f < prox[p.ig])) prox[p.ig] = f;
    }
    abre = new Set(conKm.filter((p) => prox[p.ig]).sort((a, b) => (prox[a.ig] < prox[b.ig] ? -1 : prox[a.ig] > prox[b.ig] ? 1 : 0)
      || (a.ig < b.ig ? -1 : 1)).slice(0, MIN_ABIERTAS).map((p) => p.ig));
  }
  const ab = {};
  for (const p of conKm) {
    if (abre.has(p.ig)) { out.plazas.push(p); ab[p.cc] = (ab[p.cc] || 0) + 1; } else {
      const b = { cc: p.cc, ciudad: p.ciudad, lat: p.lat, lng: p.lng, bloqueada: true };
      if (p.km !== undefined) b.km = p.km;
      out.bloqueadas.push(b);
    }
  }
  for (const cc of Object.keys(tot)) out.cupo[cc] = [ab[cc] || 0, tot[cc]];
  out.plazas.sort((a, b) => (a.km !== undefined && b.km !== undefined ? a.km - b.km : 0));
  out.bloqueadas.sort((a, b) => (a.km !== undefined && b.km !== undefined ? a.km - b.km : (a.cc + '|' + a.ciudad < b.cc + '|' + b.ciudad ? -1 : 1)));
  out.eventos = E.filter((e) => abre.has(e.ig));
  return out;
}

// ── el objeto: ¿es Premium? ────────────────────────────────────────────────────────────────────────────────────────────
/** `/plazas-premium` del objeto: `{premium}` de `quien`, con la regla de los eventos grabados. */
export async function rutaObjeto(o, req, ahora = Date.now()) {
  const d = await req.json().catch(() => null);
  return json({ premium: premiumObjeto(o, d && d.quien, ahora) });
}

// ── el Worker ─────────────────────────────────────────────────────────────────────────────────────────────────────────
let MEMO = { t: 0, d: null };
/** El payload de KV, parseado una vez por minuto en cada instancia. `null` si todavía no se publicó. */
async function leer(env, ahora) {
  if (MEMO.d && ahora - MEMO.t < MEMO_MS) return MEMO.d;
  let d = null;
  try { d = await env.KV.get(CLAVE_KV, { type: 'json', cacheTtl: 300 }); } catch (e) { d = null; }
  if (d && typeof d === 'object') MEMO = { t: ahora, d };
  return d && typeof d === 'object' ? d : null;
}
/** Para las pruebas: olvidar lo guardado en la instancia */
export function olvidarMemo() { MEMO = { t: 0, d: null }; }

/** `GET /plazas`: lo que ve quien mira, con su sesión (si la trae). */
export async function ruta(req, env, sesionDe) {
  if (req.method !== 'GET') return json({ error: 'método' }, 405);
  if (!env.KV) return json({ error: 'sin KV' }, 503);
  const ahora = Date.now();
  const quien = sesionDe ? await sesionDe(env, req) : '';
  let premium = false;
  if (quien && env.AVISOS) {
    try {
      const r = await env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/plazas-premium',
        { method: 'POST', body: JSON.stringify({ quien }), headers: { 'content-type': 'application/json' } });
      premium = !!(r.ok && (await r.json()).premium);
    } catch (e) { premium = false; }                       // si el objeto no contesta, se ve lo de todos (nunca de más)
  }
  const d = await leer(env, ahora);
  const R = recortar(d || {}, premium, ahora, geoDe(req.headers.get('x-lg-geo'), req.headers.get('x-lg-pais')));
  R.cuenta = !!quien;
  return json(R, 200, quien ? 'private, no-store' : 'public, max-age=300');
}
