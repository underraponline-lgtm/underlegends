// 🕖 «QUEDEN A UNA HORA» (28/12/2026): los dos de un cruce de la Liga de 10 acuerdan cuándo rapear, desde la página. Uno propone
// hasta tres horas, el otro toca una y queda; media hora antes les suena la campana a los dos. Nadie inventa un cruce: sale de
// `web:competencias` (lo que publica el ciclo), y el acuerdo muere con el cierre de la jornada.
// ⚠️ Acordar no decide quién gana: eso sigue siendo de `bot/competencias.py` (el resultado de un evento, o el pronóstico).
import { bloqueo } from './gustos.js';

const MIN = 60000, HORA = 60 * MIN, ANTES = 30 * MIN, SITIO = '/freestyle-rap/competencias';
const filas = (o, q, ...a) => o.sql.exec(q, ...a).toArray();

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS acuerdo (id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, de TEXT NOT NULL, hs TEXT NOT NULL DEFAULT '[]', " +
    'ok INTEGER NOT NULL DEFAULT 0, cierra INTEGER NOT NULL, avise INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL)');
}

/** Tus cruces por jugar de la jornada de ahora: `[{id, l, a, b, cierra}]`. `C`: `web:competencias` */
export function crucesDe(C, k, ahora = Date.now()) {
  const L = (C && C.ligas) || {}, n = L.jornada, cierra = Date.parse((L.cierres || [])[n - 1] || '');
  if (!k || !(cierra > ahora)) return [];
  const out = [];
  for (const g of (L.e ? [{ id: 'elite', j: L.e.j }] : []).concat(L.g || [])) {
    const m = (((g.j || []).find((j) => j.n === n) || {}).p || []).find((p) => (p[0] === k || p[1] === k) && p[0] && p[1] && !p[2]);
    if (m) out.push({ id: g.id + '|' + cierra + '|' + [m[0], m[1]].sort().join('|'), l: g.id, a: m[0], b: m[1], cierra });
  }
  return out;
}
const horas = (f) => { try { return JSON.parse(f.hs).filter(Number.isFinite); } catch (e) { return []; } };
const ver = (o, k, M) => ({ ok: true, m: M.map((x) => {
  const f = filas(o, 'SELECT * FROM acuerdo WHERE id = ?', x.id)[0];
  return { id: x.id, l: x.l, r: x.a === k ? x.b : x.a, cierra: x.cierra, de: f ? (f.de === k ? 'yo' : 'el') : '', hs: f ? horas(f) : [], ok: f ? f.ok : 0 };
}) });

/** `{quien, k, n, M, id, hs}` propone · `{…, id, si}` acepta una · sin `id`, sólo lee. `M` lo arma el Worker, nunca el navegador */
export function accion(o, d, ahora = Date.now()) {
  const k = String(d.k || ''), M = Array.isArray(d.M) ? d.M : [], x = M.find((m) => m.id === d.id);
  if (!k) return { error: 'perfil' };
  if (d.id === undefined) return ver(o, k, M);
  if (!x) return { error: 'no_esta' };
  const el = x.a === k ? x.b : x.a, n = String(d.n || k).slice(0, 60), suyas = o.quienesDeClave(el);
  // sin cuenta en la página no se entera: decirlo es mejor que dejarlo esperando
  if (!suyas.length) return { error: 'sin_cuenta' };
  if (suyas.some((q) => bloqueo(o, q, k)) || bloqueo(o, String(d.quien), el)) return { error: 'no_recibe' };
  const f = filas(o, 'SELECT * FROM acuerdo WHERE id = ?', x.id)[0];
  const ocupada = (t, quienes) => filas(o, 'SELECT a, b FROM acuerdo WHERE ok = ? AND id != ?', t, x.id).some((y) => quienes.includes(y.a) || quienes.includes(y.b));
  const suena = (id, tit, tx) => { for (const q of suyas) o.aBandeja(q, id, 'aviso', tit, tx, SITIO, k, ahora); o.alCelular(suyas, 'reto', 'ac' + String(ahora).slice(-8), tit, tx, SITIO, ahora); };
  if (d.si !== undefined) {
    if (!f || f.de === k || f.ok || !horas(f).includes(d.si)) return { error: 'cambio' };
    if (d.si < ahora) return { error: 'hora' };
    if (ocupada(d.si, [k, el])) return { error: 'ocupada' };
    o.sql.exec('UPDATE acuerdo SET ok = ?, avise = 0, t = ? WHERE id = ?', d.si, ahora, x.id);
    suena('acu:' + x.id, '🕖 Ya tienen hora', n + ' tocó una de tus horas para la batalla de esta jornada. Mira cuál.');
    return ver(o, k, M);
  }
  const hs = [...new Set(Array.isArray(d.hs) ? d.hs : [])].sort((p, q) => p - q);
  if (!hs.length || hs.length > 3 || hs.some((t) => !Number.isInteger(t) || t % (15 * MIN) || t < ahora + 5 * MIN || t >= x.cierra || t > ahora + 72 * HORA)) return { error: 'hora' };
  if (hs.some((t) => ocupada(t, [k]))) return { error: 'ocupada' };
  if (!o.cuentaCambio(String(d.quien), 'acuerdo', 20)) return { error: 'espera' };
  o.sql.exec('INSERT OR REPLACE INTO acuerdo (id, a, b, de, hs, ok, cierra, avise, t) VALUES (?, ?, ?, ?, ?, 0, ?, 0, ?)', x.id, x.a, x.b, k, JSON.stringify(hs), x.cierra, ahora);
  suena('acu:' + x.id, '🕖 Te proponen una hora', n + ' quiere quedar contigo para la batalla de esta jornada. Toca la hora que te sirva.');
  return ver(o, k, M);
}

/** Cada 5 minutos, con el recordatorio de los nuevos: media hora antes, a los dos. Y lo que ya cerró se borra */
export async function vuelta(o, ahora = Date.now()) {
  o.sql.exec('DELETE FROM acuerdo WHERE cierra < ?', ahora - HORA);
  const L = filas(o, 'SELECT * FROM acuerdo WHERE ok > ? AND ok <= ? AND avise = 0', ahora, ahora + ANTES);
  for (const f of L) {
    o.sql.exec('UPDATE acuerdo SET avise = 1 WHERE id = ?', f.id);
    const m = Math.max(1, Math.round((f.ok - ahora) / MIN)), tx = 'Faltan ' + m + ' minutos para tu batalla de la jornada.';
    for (const [yo, el] of [[f.a, f.b], [f.b, f.a]]) {
      const Q = o.quienesDeClave(yo);
      for (const q of Q) o.aBandeja(q, 'acr:' + f.id, 'aviso', '⏰ Tu batalla empieza pronto', tx, SITIO, el, ahora);
      await o.alCelular(Q, 'reto', 'acr' + String(f.ok).slice(-8), '⏰ Tu batalla empieza pronto', tx, SITIO, ahora);
    }
  }
  return L.length;
}
/** Quien se va: sus acuerdos también (van por la clave de su perfil) */
export const olvidar = (o, k) => { if (k) o.sql.exec('DELETE FROM acuerdo WHERE a = ? OR b = ?', k, k); };
export function rutaObjeto(o, ruta, d) { return ruta === '/acordar-accion' ? accion(o, d) : null; }

// ═══ ⚡ EN EL WORKER ═══
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const CODIGO = { red: 502, espera: 429, perfil: 403, no_recibe: 403, no_esta: 404, sin_cuenta: 409, cambio: 409, ocupada: 409 };
let COMP = { t: 0, C: null };
/** `POST /acordar`: `{}` lee, `{id, hs: [ms, …]}` propone, `{id, si: ms}` acepta */
export async function ruta(req, env, sesionDe) {
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  if (req.method !== 'POST') return json({ error: 'ruta' }, 404);
  const quien = await sesionDe(env, req);
  if (!quien) return json({ error: 'entrar' }, 401);
  let c = null;
  const crudo = await req.text();
  try { c = crudo.length > 512 ? null : JSON.parse(crudo || '{}'); } catch (e) { c = null; }
  if (!c || typeof c !== 'object' || Array.isArray(c)) return json({ error: 'faltan datos' }, 400);
  const k = (await env.KV.get('d:' + quien)) || '';
  if (!k) return json({ error: 'perfil' }, 403);
  // son 200 KB: se leen una vez cada 5 minutos por copia del Worker, no en cada toque
  if (!COMP.C || Date.now() - COMP.t > 5 * MIN) COMP = { t: Date.now(), C: await env.KV.get('web:competencias', { type: 'json', cacheTtl: 300 }) };
  const M = crucesDe(COMP.C, k);
  if (!M.length && c.id === undefined) return json({ ok: true, m: [] });
  let n = k;
  if (c.id !== undefined) n = ((COMP.C && COMP.C.n) || {})[k] || k;
  const r = await env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/acordar-accion', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ quien, k, n, M, id: c.id, hs: c.hs, si: c.si }) }).then((x) => x.json()).catch(() => ({ error: 'red' }));
  return json(r, r.error ? CODIGO[r.error] || 400 : 200);
}
