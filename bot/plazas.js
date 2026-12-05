// 🗺️ «PLAZAS CERCA DE TI» (Dlx, 04/12/2026: «agreguemos esta página a la website»). Las plazas y los eventos presenciales
// de freestyle de cada país, sobre un mapa (web/src/plazas.jsx, detrás de `?prev=plazas`).
//
// De dónde sale: el motor (repo privado, `plazas_ig.py --publicar`) junta lo comprobado en Instagram y lo leído de los
// afiches, y lo deja en KV (`plazas:web`): `{v, t, plazas: [{ig, nombre, cc, ciudad, tipo, seguidores, ultimo, lat, lng,
// fija?}], eventos: [{ig, fecha, hora, lugar, link}]}`. Sólo plazas ACTIVAS (publicaron en los últimos 120 días).
//
// 💎 EL PREMIUM, DECIDIDO POR DLX: sin el Pase Premium ves UNA PARTE de las plazas de cada país, y la parte cambia con
// cuántas hay: `cupo(n)` = round(n/4) entre 3 y 8 (con 20 ves 5; con 3 o menos, todas). Con el Premium, todas. Cuáles: las
// de evento más próximo (desempate: más seguidores) y después las demás, en un orden que ROTA cada semana (la semilla es la
// semana ISO en hora del este). Las que no te tocan van como pin apagado: sólo país, ciudad y el punto, sin nombre ni
// cuenta ni fechas.
// ⚠️ EL RECORTE ES ACÁ Y NUNCA EN EL NAVEGADOR: si la página recibiera todo y escondiera, cualquiera las vería en la
// respuesta. Quién es Premium lo dice el objeto con `premiumObjeto()` de bot/grabados.js (el rol pago, el regalado, la
// prueba de 14 días y el dueño): la misma regla que los eventos grabados, no otra.
//
// ⚡ Barato (10 ms de CPU por pedido): una lectura de KV con caché del borde, el JSON parseado se guarda un minuto en la
// instancia, y el recorte es recorrer unas decenas de filas. Sin sesión, el proxy de la página lo guarda en el borde
// (`/api/plazas` en bot/paginas/_worker.js); con sesión, nunca (cada uno ve otra cosa).
import { premiumObjeto } from './grabados.js';

export const CLAVE_KV = 'plazas:web';
export const CUPO_MIN = 3;
export const CUPO_MAX = 8;
const MEMO_MS = 60000;

const json = (x, st = 200, cache = 'no-store') => new Response(JSON.stringify(x), { status: st, headers: {
  'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });

/** Cuántas plazas de un país ve quien no tiene el Premium: round(n/4) entre 3 y 8, y nunca más de las que hay. */
export function cupo(n) {
  n = Math.max(0, Number(n) || 0);
  return Math.min(n, Math.max(CUPO_MIN, Math.min(CUPO_MAX, Math.round(n / 4))));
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
 * Lo que ve quien mira. `d`: el payload de KV; `premium`: si tiene el Pase Premium. Devuelve `{v, t, premium, semana,
 * cupo: {cc: [visibles, total]}, plazas, bloqueadas, eventos}`. Los eventos son los de hoy en adelante y, sin Premium,
 * sólo los de las plazas que ve.
 */
export function recortar(d, premium, ahora = Date.now()) {
  const P = Array.isArray(d && d.plazas) ? d.plazas.filter((p) => p && p.ig && p.cc) : [];
  const hoy = hoyET(ahora);
  const semana = semanaISO(hoy);
  const E = (Array.isArray(d && d.eventos) ? d.eventos : []).filter((e) => e && e.ig && String(e.fecha || '') >= hoy);
  const por = {};
  for (const p of P) (por[p.cc] = por[p.cc] || []).push(p);
  const out = { v: 1, t: (d && d.t) || '', premium: !!premium, semana, cupo: {}, plazas: [], bloqueadas: [], eventos: [] };
  if (premium) {
    for (const cc of Object.keys(por)) out.cupo[cc] = [por[cc].length, por[cc].length];
    out.plazas = P;
    out.eventos = E;
    return out;
  }
  const prox = {};
  for (const e of E) if (!prox[e.ig] || e.fecha < prox[e.ig]) prox[e.ig] = e.fecha;
  for (const p of P) {
    const f = p.fija ? proximoDia(p.fija.dia, hoy) : '';
    if (f && (!prox[p.ig] || f < prox[p.ig])) prox[p.ig] = f;
  }
  const ven = new Set();
  for (const cc of Object.keys(por).sort()) {
    const L = por[cc];
    const con = L.filter((p) => prox[p.ig]).sort((a, b) => (prox[a.ig] < prox[b.ig] ? -1 : prox[a.ig] > prox[b.ig] ? 1 : 0)
      || (Number(b.seguidores) || 0) - (Number(a.seguidores) || 0) || (a.ig < b.ig ? -1 : 1));
    const sin = L.filter((p) => !prox[p.ig]).map((p) => [h32(semana + '|' + p.ig), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const n = cupo(L.length);
    const vis = con.concat(sin).slice(0, n);
    for (const p of vis) ven.add(p.ig);
    out.cupo[cc] = [vis.length, L.length];
  }
  for (const p of P) {
    if (ven.has(p.ig)) out.plazas.push(p);
    else out.bloqueadas.push({ cc: p.cc, ciudad: p.ciudad, lat: p.lat, lng: p.lng, bloqueada: true });
  }
  out.bloqueadas.sort((a, b) => (a.cc + '|' + a.ciudad < b.cc + '|' + b.ciudad ? -1 : 1));
  out.eventos = E.filter((e) => ven.has(e.ig));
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
  const R = recortar(d || {}, premium, ahora);
  R.cuenta = !!quien;
  return json(R, 200, quien ? 'private, no-store' : 'public, max-age=300');
}
