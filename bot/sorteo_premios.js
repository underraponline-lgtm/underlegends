// 🎟️ QUÉ SE SORTEA Y QUIÉN ENTRA (28/12/2026, de «Sorteos» del Dashboard nuevo). Hasta hoy el sorteo era siempre el Pase Premium
// y sólo para quien no lo tenía. Ahora el ajuste `pase_sorteo` puede traer dos campos más, los dos opcionales:
//   · `premio`: 'premium' (14 días) · 'puntos' (con `n`) · 'marco' · 'drop'. Sin él, el de siempre: el rol «Pase Premium».
//   · `quien`: 'free' (quien no tiene Premium, el de siempre) · 'todos' · 'semana' (compitió esta semana) · 'nuevos' · 'sv:XXX'.
// Y la FILA (`pase_sorteo_fila`): los que siguen. Cada uno se abre solo un día después de sortearse el de antes, para que se
// alcance a ver quién ganó, o enseguida si no entró nadie o no hay ninguno puesto.
// ⚠️ La cuenta del sorteo no cambia (`sortear()` de avisos.js): la semilla y los boletos son los mismos, con el premio que sea.
export const FILA = 'pase_sorteo_fila';
export const PREMIOS = ['premium', 'puntos', 'marco', 'drop'];
export const DIAS_PREMIUM = 14, NUEVO_HASTA = 2, FILA_MAX = 5, PUNTOS_MAX = 25000;
const DIA = 86400000, HUB = 'https://underlegends.pages.dev/freestyle-rap/';
const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** El día en la hora del este, `AAAA-MM-DD` */
export const diaET = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
/** Las 10 PM del este de dentro de `dias` días */
export function cierreEn(dias, ahora) {
  const d = diaET(ahora + dias * DIA);
  for (const h of ['-05:00', '-04:00']) {
    const t = Date.parse(d + 'T22:00:00' + h);
    if (new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(t) === '22') return t;
  }
  return Date.parse(d + 'T22:00:00-05:00');
}

/** Los dos campos nuevos, revisados: `{}` si no trae (el sorteo de siempre), `null` si están mal. Pura. */
export function extras(v) {
  if (!v || v.premio === undefined) return v && v.quien !== undefined ? null : {};
  if (!PREMIOS.includes(v.premio)) return null;
  const quien = v.quien === undefined ? 'free' : String(v.quien);
  if (!['free', 'todos', 'semana', 'nuevos'].includes(quien) && !/^sv:[A-Z0-9]{2,8}$/.test(quien)) return null;
  const out = { premio: v.premio, quien };
  if (v.premio === 'puntos') {
    if (!Number.isInteger(v.n) || v.n < 100 || v.n > PUNTOS_MAX) return null;
    out.n = v.n;
  }
  return out;
}
/** La fila, revisada (`undefined`: mal). Pura. */
export function filaValida(xs) {
  if (xs === null || (Array.isArray(xs) && !xs.length)) return null;
  if (!Array.isArray(xs) || xs.length > FILA_MAX) return undefined;
  const out = xs.map((x) => { const e = extras(x), d = x && x.dias; return e && e.premio && Number.isInteger(d) && d >= 1 && d <= 30 ? { ...e, dias: d } : null; });
  return out.every(Boolean) ? out : undefined;
}
/** El premio en una palabra, para guardarlo con el resultado: '' es el rol de siempre. Pura. */
export const codigo = (S) => (!S || !S.premio ? '' : S.premio === 'puntos' ? 'puntos:' + S.n : S.premio);
/** Cómo se dice. Pura. */
export function dicho(cod) {
  const c = String(cod || '');
  if (!c) return 'Pase Premium';
  if (c === 'premium') return 'Premium, ' + DIAS_PREMIUM + ' días';
  if (c.startsWith('puntos:')) return num(c.slice(7)) + ' Puntos de Tienda';
  return c === 'marco' ? 'Un marco' : 'Un Dragón Drop';
}
export const paraDicho = (S) => { const q = (S && S.quien) || 'free'; return q.startsWith('sv:') ? 'Los de ' + q.slice(3) : { free: 'Quien no tiene Premium', todos: 'Todos', semana: 'Los que compitieron esta semana', nuevos: 'Los nuevos' }[q]; };
/** ¿Quien ya tiene el Premium queda afuera? El de siempre, el que es «para quien no lo tiene» y cualquiera que lo regale. Pura. */
export const sinPremium = (S) => !S || !S.premio || S.premio === 'premium' || !S.quien || S.quien === 'free';

/** Por qué alguien no puede entrar, o ''. El Premium y ser Miembro los mira `sorteoEntrar()` */
export function noEntra(o, S, quien, ahora) {
  const q = (S && S.quien) || 'free', uno = (s, ...a) => o.sql.exec(s, ...a).toArray()[0];
  if (q === 'semana') {
    const hoy = diaET(ahora), sem = (new Date(hoy + 'T12:00:00Z').getUTCDay() + 6) % 7, lunes = diaET(Date.parse(hoy + 'T12:00:00Z') - sem * DIA);
    return uno("SELECT 1 AS x FROM confirmado WHERE dia >= ? AND que = 'compitio' AND quien = ? LIMIT 1", lunes, quien) ? '' : 'Este es para quien compitió esta semana.';
  }
  if (q === 'nuevos') return (uno('SELECT COALESCE(SUM(eventos), 0) AS n FROM jugo_temp WHERE quien = ?', quien) || {}).n <= NUEVO_HASTA ? '' : 'Este es para los nuevos: hasta ' + NUEVO_HASTA + ' eventos.';
  if (q.startsWith('sv:')) return (uno('SELECT sv FROM servidor WHERE quien = ? ORDER BY t DESC LIMIT 1', quien) || {}).sv === q.slice(3) ? '' : 'Este es para los de ' + q.slice(3) + '. Tu servidor se elige en Tu cuenta.';
  return '';
}

/** 🎁 Le entrega el premio a quien ganó. Devuelve lo que se le dio (para poder sacarlo), o '' si no se pudo. Una sola vez por sorteo */
export function entregar(o, r, ahora = Date.now()) {
  const c = String(r.premio || ''), q = String(r.ganador), id = 'sorteo:' + r.sorteo, pdt = (n) => o.sql.exec('INSERT OR IGNORE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)', id + ':' + q, q, n, ahora);
  let temp = '', dado = c, que = dicho(c), url = HUB + 'tienda';
  try { temp = String(o.paseDatos().cfg.temp || ''); } catch (e) { temp = ''; }
  if (c === 'premium') {
    if (!temp) return '';
    const pr = o.pasePremium(q, temp), hasta = Math.max(ahora, pr && pr[1] > ahora ? pr[1] : 0) + DIAS_PREMIUM * DIA;
    if (pr && pr[1] == null) return 'ya';
    o.sql.exec('INSERT INTO pase_premium (quien, temp, desde, hasta) VALUES (?, ?, ?, ?) ON CONFLICT(quien, temp) DO UPDATE SET hasta = excluded.hasta', q, temp, ahora, hasta);
    try { o.premiarPase(q); } catch (e) { /* lo cobra con su próxima Tarea */ }
    dado = 'premium:' + temp + ':' + hasta; url = HUB + 'pase';
  } else if (c.startsWith('puntos:')) pdt(Number(c.slice(7)));
  else if (c === 'marco') {
    // el Plata; quien ya lo tiene, el Oro; y quien tiene los dos, 1.000 Puntos: nunca se queda sin nada
    const mc = ['plata', 'oro'].find((m) => !o.sql.exec('SELECT 1 AS x FROM marcos WHERE quien = ? AND marco = ?', q, temp + ':' + m).toArray()[0]);
    if (mc && temp) { o.sql.exec('INSERT OR IGNORE INTO marcos (quien, marco, t) VALUES (?, ?, ?)', q, temp + ':' + mc, ahora); dado = 'marco:' + temp + ':' + mc; que = 'El marco ' + (mc === 'oro' ? 'Oro' : 'Plata'); url = HUB + 'cuenta/inventario'; }
    else { pdt(1000); dado = 'puntos:1000'; que = '1.000 Puntos de Tienda, porque los marcos ya los tienes'; }
  } else if (c === 'drop') { o.dropDar(q, id, 0, ahora); url = HUB + 'cuenta/inventario'; }
  else return '';
  o.aBandeja(q, id, 'pase', '🎟️ Ganaste el sorteo', que + '. Ya es tuyo.', url, '', ahora);
  return dado;
}
/** Se lo saca. `{error}` si ya no se puede: los Puntos ya son suyos, y un Drop abierto también */
export function quitar(o, r, ahora = Date.now()) {
  const [c, temp, x] = String(r.dado || '').split(':'), q = String(r.ganador);
  if (c === 'premium') o.sql.exec('UPDATE pase_premium SET hasta = ? WHERE quien = ? AND temp = ? AND hasta = ?', ahora, q, temp, Number(x));
  else if (c === 'marco') o.sql.exec('DELETE FROM marcos WHERE quien = ? AND marco = ?', q, temp + ':' + x);
  else if (c === 'drop') { if (!o.sql.exec('DELETE FROM drops WHERE quien = ? AND origen = ? AND abierto = 0', q, 'sorteo:' + r.sorteo).rowsWritten) return { error: 'ya abrió el Drop' }; }
  else return { error: 'los Puntos ya son suyos' };
  return { ok: true };
}

/** ⏭️ El vigía: si le toca, abre el primero de la fila. Devuelve el id del que abrió, o '' */
export function promover(o, puede, ahora = Date.now()) {
  const aj = o.ajustes(), xs = aj[FILA], S = aj.pase_sorteo;
  if (!Array.isArray(xs) || !xs.length) return '';
  if (S) {
    const r = o.sql.exec('SELECT t FROM sorteo_res WHERE sorteo = ?', S.id).toArray()[0];
    if (r ? ahora < r.t + DIA : ahora < Date.parse(S.sorteo) || puede(S)) return '';
  }
  const { dias, ...que } = xs[0], c = cierreEn(dias, ahora), base = 'sorteo-' + diaET(c).replace(/-/g, '');
  let id = base, i = 2;
  while ((S && S.id === id) || o.sql.exec('SELECT 1 AS x FROM sorteo_res WHERE sorteo = ? UNION SELECT 1 FROM sorteo_part WHERE sorteo = ?', id, id).toArray()[0]) id = base + '-' + i++;
  o.ajuste({ cual: 'pase_sorteo', valor: { id, cierra: new Date(c).toISOString(), sorteo: new Date(c + 3600000).toISOString(), ...que } });
  o.ajuste({ cual: FILA, valor: xs.length > 1 ? xs.slice(1) : null });
  return id;
}
