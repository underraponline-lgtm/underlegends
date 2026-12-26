// 📈 LAS SEIS REDES EN UN SOLO LUGAR, en el Dashboard → Redes (26/12/2026). Dlx: «que tengamos la forma de ver las estadísticas de las
// redes sociales en el dashboard, o sea que tengamos acceso a las redes sociales en el dashboard también».
//
//   · ACÁ NO SE LEE NINGUNA RED y no hay ninguna llave. redes_panel.py del motor (privado) lee una vez por día y manda todo con la clave
//     del ciclo; el objeto lo guarda, junta la historia de cada día y contesta.
//   · QUIÉN: Dlx y los admins del Dashboard. No está en la tabla de permisos (`PERMISOS`) a propósito, igual que «Lanzar».
//   · SIN DATO NO ES CERO: viaja como null y la página lo dice con palabras.
//   · LAS VISTAS DE LA SEMANA son la resta entre dos días guardados. Mientras una red no tenga siete días de historia, se dice otra
//     cosa, con su nombre: las vistas de lo que SALIÓ esa semana (`modo: 'salio'`).
//   · CUPOS: todo en el SQLite del objeto. Seis filas por día, `DIAS_MAX` días. Ni una escritura de KV.
export const REDES = ['youtube', 'instagram', 'tiktok', 'facebook', 'x', 'threads'];
export const DIAS_MAX = 400, VIDEOS_MAX = 260, SERIE = 90;
//: cómo se anota cada una cuando alguien entra por su link: el de bot/paginas/_redirects, y el corto que quedó en links de antes
export const LINK = { youtube: ['youtube', 'yt'], instagram: ['instagram', 'ig'], tiktok: ['tiktok', 'tt'], facebook: ['facebook', 'fb'], x: ['twitter'], threads: ['threads', 'th'] };
const DIA = 86400000, ES_DIA = /^\d{4}-\d{2}-\d{2}$/;
const diaDe = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
const mas = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
const entre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DIA);
const num = (x) => (Number.isFinite(x) && x >= 0 ? Math.round(x) : null);
const tx = (x, n) => String(x == null ? '' : x).slice(0, n);
const link = (x) => (/^https:\/\/[^\s"'<>]+$/.test(String(x || '')) ? String(x).slice(0, 300) : '');

export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS redes_dia (dia TEXT NOT NULL, red TEXT NOT NULL, seg INTEGER, vistas INTEGER, PRIMARY KEY (dia, red)) WITHOUT ROWID');
}

/** ¿Quién lo ve? Dlx y los admins. Pura. */
export const puede = (roles) => (roles || []).some((r) => r === 'owner' || r === 'admin');

/** La lectura de ese día, o la más cercana a `cerca` días. Pura. */
function lectura(H, dia, campo, antes, despues) {
  return H.filter((h) => h[campo] != null && h.dia >= mas(dia, -antes) && h.dia <= mas(dia, despues))
    .sort((a, b) => Math.abs(entre(dia, a.dia)) - Math.abs(entre(dia, b.dia)) || (a.dia < b.dia ? -1 : 1))[0] || null;
}

/** Cuánto cambió la gente que sigue la red: contra hace 7 y 30 días, o contra la primera lectura si todavía no hay tanto. Pura. */
export function seguidores(H) {
  const S = H.filter((h) => h.seg != null), u = S[S.length - 1];
  if (!u) return { hoy: null };
  const contra = (n, tol) => { const b = lectura(S, mas(u.dia, -n), 'seg', tol, 0); return b ? { d: u.seg - b.seg, de: b.dia } : null; };
  const p = S[0];
  return { hoy: u.seg, dia: u.dia, s7: contra(7, 3), s30: contra(30, 7), primera: p.dia, desde: p.dia < u.dia ? { d: u.seg - p.seg, de: p.dia } : null };
}

/** Las vistas de los últimos 7 días contra los 7 de antes. `sale`: [[cuántas, vistas], [cuántas, vistas]] de lo publicado en cada semana. Pura. */
export function vistas(H, sale) {
  const V = H.filter((h) => h.vistas != null), u = V[V.length - 1];
  const b = u && lectura(V, mas(u.dia, -7), 'vistas', 1, 1), [a, z] = sale || [];
  if (b && b.dia < u.dia) {
    const c = lectura(V, mas(b.dia, -7), 'vistas', 1, 1);
    // una red que empezó de cero esa misma semana no tiene «semana anterior»: no es que tuvo cero
    return { modo: 'dias', n: Math.max(0, u.vistas - b.vistas), antes: c && c.dia < b.dia ? Math.max(0, b.vistas - c.vistas) : null, de: b.dia, a: u.dia,
      nueva: !c && V[0].vistas === 0 ? mas(V[0].dia, 1) : '' };
  }
  return { modo: 'salio', n: a ? num(a[1]) : null, antes: z && z[0] ? num(z[1]) : null, listo: V[0] ? mas(V[0].dia, 7) : '' };
}

const mal = (error, estado = 400) => ({ error, estado });

/** Un video, con lo suyo en cada red y nada más. */
function limpio(v) {
  if (!v || !v.v || !v.r) return null;
  const r = {};
  for (const red of REDES) {
    const m = v.r[red];
    if (!m || !num(m.t)) continue;
    r[red] = { t: num(m.t), v: num(m.v), l: num(m.l), c: num(m.c), s: num(m.s), r: Number.isFinite(m.r) && m.r > 0 ? m.r : null, k: link(m.k) };
  }
  if (!Object.keys(r).length) return null;
  return { v: tx(v.v, 130), n: tx(v.n, 120), q: tx(v.q, 160), f: ['animado', 'batalla', 'largo'].includes(v.f) ? v.f : 'batalla', d: num(v.d) || 0, dia: ES_DIA.test(v.dia) ? v.dia : '',
    p: link(v.p), t: num(v.t), r };
}

/** Lo del motor, con la clave del ciclo. */
export function ciclo(o, d, ahora = Date.now()) {
  if (d.op === 'antes') return { ok: true, mem: o.leer('redes_mem') || {} };
  if (d.op !== 'guardar') return { ok: false };
  const J = d.j || {}, M = d.mem || {};
  if (!J.redes || !Array.isArray(J.videos) || !Array.isArray(J.saber) || !REDES.some((r) => J.redes[r])) return { ok: false };
  const R = {}, hoy = diaDe(ahora);
  for (const red of REDES) {
    const x = J.redes[red];
    if (!x) continue;
    R[red] = { leido: num(x.leido), dia: ES_DIA.test(x.dia) ? x.dia : '', con: ['ok', 'mal'].includes(x.con) ? x.con : '', vence: ES_DIA.test(x.vence) ? x.vence : '',
      desde: ES_DIA.test(x.desde) ? x.desde : '', sale: (Array.isArray(x.sale) ? x.sale : []).slice(0, 2).map((s) => [num(s[0]) || 0, num(s[1])]) };
    for (const [dia, seg, v] of ((d.semillas || {})[red] || []).slice(0, 40)) {
      if (ES_DIA.test(dia) && dia < hoy) o.sql.exec('INSERT OR IGNORE INTO redes_dia (dia, red, seg, vistas) VALUES (?, ?, ?, ?)', dia, red, num(seg), num(v));
    }
    // sólo si se leyó ese día: una red que no contesta no repite el número de ayer como si fuera de hoy
    if (R[red].dia && R[red].dia <= hoy && (num(x.seg) != null || num(x.tot) != null)) {
      o.sql.exec('INSERT INTO redes_dia (dia, red, seg, vistas) VALUES (?, ?, ?, ?) ON CONFLICT(dia, red) DO UPDATE SET seg = COALESCE(excluded.seg, seg), vistas = COALESCE(excluded.vistas, vistas)',
        R[red].dia, red, num(x.seg), num(x.tot));
    }
  }
  o.sql.exec('DELETE FROM redes_dia WHERE dia < ?', mas(hoy, -DIAS_MAX));
  o.guardar('redes_mem', M);
  o.guardar('redes_j', { t: ahora, redes: R, videos: J.videos.slice(0, VIDEOS_MAX).map(limpio).filter(Boolean),
    saber: J.saber.slice(0, 12).map((s) => ({ ok: ['si', 'pocos', 'no'].includes(s.ok) ? s.ok : 'no', red: (s.red || []).filter((r) => REDES.includes(r)), n: num(s.n) || 0, t: tx(s.t, 120), x: tx(s.x, 420) })) });
  return { ok: true, videos: J.videos.length };
}

/** Lo que ve el Dashboard. */
export function panel(o, quien, dueno, ahora = Date.now()) {
  if (!puede(String(quien) === dueno ? ['owner'] : o.rolesPanelDe(String(quien || '')))) return mal('no', 403);
  const J = o.leer('redes_j');
  const hoy = diaDe(ahora), q = (s, ...p) => o.sql.exec(s, ...p).toArray();
  const L = {};
  for (const f of q('SELECT de, SUM(CASE WHEN dia > ? THEN n ELSE 0 END) AS a, SUM(n) AS b FROM llegadas WHERE dia > ? GROUP BY de', mas(hoy, -7), mas(hoy, -30))) L[f.de] = [f.a, f.b];
  const redes = REDES.map((red) => {
    const H = q('SELECT dia, seg, vistas FROM redes_dia WHERE red = ? ORDER BY dia', red), x = ((J || {}).redes || {})[red] || null;
    return { red, leido: x ? x.leido : null, con: x ? x.con : '', vence: x ? x.vence : '', desde: x ? x.desde : '', sale: x ? x.sale : [],
      seg: seguidores(H), vistas: vistas(H, x && x.sale), serie: H.slice(-SERIE).map((h) => [h.dia, h.seg, h.vistas]),
      llegan: LINK[red].reduce((a, de) => (L[de] ? [a[0] + L[de][0], a[1] + L[de][1]] : a), [0, 0]) };
  });
  return { t: J ? J.t : 0, hoy, redes, videos: J ? J.videos : [], saber: J ? J.saber : [] };
}
